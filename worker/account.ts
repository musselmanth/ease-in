import { DurableObject } from 'cloudflare:workers';
import {
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { isZone, localTime, momentOf } from '../src/plan/clock';
import { addDays } from '../src/plan/dates';
import { moveOptions, planDays, readLog } from '../src/plan/engine';
import { cleanPrefs, remindersFor, type Reminder, type ReminderPrefs } from '../src/plan/reminders';
import { workoutText } from '../src/plan/styles';
import type { LogEvent, NewEvent } from '../src/plan/types';
import type { Env } from './index';
import { fromBase64, isPushService, send, toBase64, type Subscription } from './push';

/** Something the person did that can't work, with a message they can read. */
export class Problem extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface Reply {
  status: number;
  body: any;
  /** A new sign-in for this device. */
  secret?: string;
}

interface Site {
  host: string;
  origin: string;
}

const MOST_EVENTS = 50_000;
const LONGEST_EVENT = 20_000;
const LINK_LASTS = 10 * 60_000;
/** A reminder this late isn't useful any more. */
const TOO_LATE = 2 * 60 * 60_000;

const random = (bytes = 32) => toBase64(crypto.getRandomValues(new Uint8Array(bytes)));
const hash = async (value: string) =>
  toBase64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));

const isEvent = (e: any): e is LogEvent =>
  !!e &&
  typeof e === 'object' &&
  typeof e.id === 'string' &&
  e.id.length > 0 &&
  e.id.length <= 64 &&
  Number.isFinite(e.at) &&
  typeof e.type === 'string' &&
  typeof e.day === 'string' &&
  /^\d{4}-\d\d-\d\d$/.test(e.day);

/** One person's saved plan: their log, their devices, their passkeys and their reminders. */
export class Account extends DurableObject<Env> {
  private get sql() {
    return this.ctx.storage.sql;
  }

  /** Confirms storage works, without saving anything. */
  ping() {
    return this.sql.exec<{ ok: number }>('SELECT 1 AS ok').one().ok === 1;
  }

  private exists() {
    return this.sql.exec("SELECT name FROM sqlite_master WHERE name = 'devices'").toArray().length > 0;
  }

  /** Every request ends here, so there's one place that turns problems into replies. */
  async handle(action: string, secret: string | null, body: any, site: Site): Promise<Reply> {
    try {
      return await this.run(action, secret, body ?? {}, site);
    } catch (error) {
      if (error instanceof Problem) return { status: error.status, body: { error: error.message } };
      console.error(action, error);
      return { status: 500, body: { error: 'Something went wrong. Try again in a minute.' } };
    }
  }

  private async run(action: string, secret: string | null, body: any, site: Site): Promise<Reply> {
    const ok = (value: unknown = {}, made?: string): Reply => ({ status: 200, body: value, secret: made });

    if (action === 'create') {
      this.sql.exec(`
        CREATE TABLE IF NOT EXISTS events (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE, body TEXT);
        CREATE TABLE IF NOT EXISTS devices (id TEXT PRIMARY KEY, hash TEXT, name TEXT, seen INTEGER);
        CREATE TABLE IF NOT EXISTS passkeys (id TEXT PRIMARY KEY, key TEXT, counter INTEGER, transports TEXT);
        CREATE TABLE IF NOT EXISTS links (hash TEXT PRIMARY KEY, until INTEGER);
        CREATE TABLE IF NOT EXISTS pushes (device TEXT PRIMARY KEY, endpoint TEXT, p256dh TEXT, auth TEXT);
      `);
      await this.ctx.storage.put({ generation: 1, site });
      const made = await this.addDevice(body.device);
      return ok(await this.sync({ ...body, generation: 1, cursor: 0 }), made);
    }
    if (!this.exists()) throw new Problem(401, 'This plan is no longer saved here.');

    if (action === 'login') return ok(await this.login(body, site), await this.addDevice(body.device));
    if (action === 'use-link') {
      const code = await hash(String(body.code));
      const link = this.sql
        .exec<{ until: number }>('DELETE FROM links WHERE hash = ? RETURNING until', code)
        .toArray();
      if (!link[0] || link[0].until < Date.now())
        throw new Problem(410, 'That code has expired. Make a new one on your other device.');
      return ok({}, await this.addDevice(body.device));
    }

    const device = secret && (await this.deviceFor(secret));
    if (!device) throw new Problem(401, 'This device was signed out.');

    switch (action) {
      case 'sync':
        return ok(await this.sync(body, device));
      case 'zone':
        await this.setZone(body.zone, device);
        await this.schedule();
        return ok();
      case 'me':
        return ok(await this.me(device));
      case 'passkey-options': {
        const options = await generateRegistrationOptions({
          rpName: 'Ease In',
          rpID: site.host,
          userID: Uint8Array.from(this.ctx.id.toString().match(/../g)!, (pair) => parseInt(pair, 16)),
          userName: 'My workout plan',
          userDisplayName: 'My workout plan',
          excludeCredentials: this.sql
            .exec<{ id: string }>('SELECT id FROM passkeys')
            .toArray()
            .map(({ id }) => ({ id })),
          authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        });
        await this.ctx.storage.put('registering', {
          challenge: options.challenge,
          until: Date.now() + 300_000,
        });
        return ok(options);
      }
      case 'passkey': {
        const waiting = await this.ctx.storage.get<{ challenge: string; until: number }>('registering');
        await this.ctx.storage.delete('registering');
        if (!waiting || waiting.until < Date.now()) throw new Problem(400, 'That took too long. Try again.');
        const { verified, registrationInfo } = await verifyRegistrationResponse({
          response: body.response as RegistrationResponseJSON,
          expectedChallenge: waiting.challenge,
          expectedOrigin: site.origin,
          expectedRPID: site.host,
        }).catch(() => ({ verified: false, registrationInfo: undefined }));
        if (!verified || !registrationInfo) throw new Problem(400, "That didn't work. Try again.");
        const { id, publicKey, counter, transports } = registrationInfo.credential;
        this.sql.exec(
          'INSERT OR REPLACE INTO passkeys VALUES (?, ?, ?, ?)',
          id,
          toBase64(publicKey),
          counter,
          JSON.stringify(transports ?? []),
        );
        return ok(await this.me(device));
      }
      case 'link': {
        this.sql.exec('DELETE FROM links WHERE until < ?', Date.now());
        const code = random(24);
        this.sql.exec('INSERT INTO links VALUES (?, ?)', await hash(code), Date.now() + LINK_LASTS);
        return ok({ link: `${site.origin}/#/join/${this.ctx.id}.${code}`, minutes: LINK_LASTS / 60_000 });
      }
      case 'prefs':
        // Only from now on, so turning something on doesn't send what it would have said earlier.
        await this.ctx.storage.put({ prefs: cleanPrefs(body.prefs), told: Date.now() });
        await this.ctx.storage.delete('heard');
        await this.schedule();
        return ok(await this.me(device));
      case 'push': {
        const { subscription: s } = body;
        this.sql.exec('DELETE FROM pushes WHERE device = ?', device);
        if (s) {
          if (
            !isPushService(s.endpoint) ||
            typeof s.keys?.p256dh !== 'string' ||
            typeof s.keys?.auth !== 'string'
          )
            throw new Problem(400, "This browser's notifications aren't supported.");
          if (fromBase64(s.keys.p256dh).length !== 65 || fromBase64(s.keys.auth).length !== 16)
            throw new Problem(400, "This browser's notifications aren't supported.");
          await this.ctx.storage.put('told', Date.now());
          this.sql.exec('DELETE FROM pushes WHERE endpoint = ?', s.endpoint);
          this.sql.exec(
            'INSERT INTO pushes VALUES (?, ?, ?, ?)',
            device,
            s.endpoint,
            s.keys.p256dh,
            s.keys.auth,
          );
        }
        await this.schedule();
        return ok(await this.me(device));
      }
      case 'test':
        await this.tell(
          {
            title: 'Reminders are on',
            body: 'This is what they look like. See you at your next workout.',
            url: '#/',
          },
          device,
        );
        return ok();
      case 'act':
        return ok(await this.act(String(body.action), String(body.day)));
      case 'leave':
        this.sql.exec('DELETE FROM devices WHERE id = ?', device);
        this.sql.exec('DELETE FROM pushes WHERE device = ?', device);
        // Nobody could ever get back in, so don't keep it.
        if (!this.count('devices') && !this.count('passkeys')) await this.forget();
        return ok();
      case 'delete':
        await this.forget();
        return ok();
    }
    throw new Problem(404, 'Not found');
  }

  private count(table: 'devices' | 'passkeys' | 'events' | 'pushes') {
    return this.sql.exec<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`).one().n;
  }

  private async forget() {
    await this.ctx.storage.deleteAlarm();
    await this.ctx.storage.deleteAll();
  }

  /* ---- Devices ---- */

  private async addDevice(name: unknown) {
    const secret = random();
    const label = typeof name === 'string' ? name.slice(0, 40) : 'A device';
    this.sql.exec(
      'INSERT INTO devices VALUES (?, ?, ?, ?)',
      random(9),
      await hash(secret),
      label,
      Date.now(),
    );
    return secret;
  }

  private async deviceFor(secret: string): Promise<string | null> {
    const [found] = this.sql
      .exec<{ id: string; seen: number }>('SELECT id, seen FROM devices WHERE hash = ?', await hash(secret))
      .toArray();
    if (!found) return null;
    // Once an hour is plenty, and saves writes.
    if (Date.now() - found.seen > 3_600_000)
      this.sql.exec('UPDATE devices SET seen = ? WHERE id = ?', Date.now(), found.id);
    return found.id;
  }

  private async me(device: string) {
    return {
      passkeys: this.count('passkeys'),
      devices: this.sql
        .exec<{ id: string; name: string; seen: number }>(
          'SELECT id, name, seen FROM devices ORDER BY seen DESC',
        )
        .toArray()
        .map(({ id, ...d }) => ({ ...d, here: id === device })),
      prefs: cleanPrefs(await this.ctx.storage.get('prefs')),
      push: this.sql.exec('SELECT 1 FROM pushes WHERE device = ?', device).toArray().length > 0,
    };
  }

  private async login({ response }: { response: AuthenticationResponseJSON }, site: Site) {
    const failed = () => new Problem(401, "That sign-in didn't work. Try again.");
    const [saved] = this.sql
      .exec<{ id: string; key: string; counter: number; transports: string }>(
        'SELECT * FROM passkeys WHERE id = ?',
        String(response?.id),
      )
      .toArray();
    if (!saved) throw failed();
    const keys = this.env.KEYS.getByName('keys');
    const result = await verifyAuthenticationResponse({
      response,
      expectedChallenge: (challenge) => keys.use(challenge),
      expectedOrigin: site.origin,
      expectedRPID: site.host,
      credential: {
        id: saved.id,
        publicKey: fromBase64(saved.key),
        counter: saved.counter,
        transports: JSON.parse(saved.transports),
      },
    }).catch(() => null);
    if (!result?.verified) throw failed();
    this.sql.exec(
      'UPDATE passkeys SET counter = ? WHERE id = ?',
      result.authenticationInfo.newCounter,
      saved.id,
    );
    return {};
  }

  /* ---- The log ---- */

  /**
   * The log only ever grows, so two devices are merged by keeping every event from both. A new generation means
   * everything was replaced, so devices start over from the server's copy.
   */
  private async sync(body: any, device?: string) {
    let generation = (await this.ctx.storage.get<number>('generation')) ?? 1;
    const events: unknown[] = Array.isArray(body.events) ? body.events : [];
    if (!events.every(isEvent)) throw new Problem(400, "That plan couldn't be read.");
    if (body.replace === true) {
      this.sql.exec('DELETE FROM events');
      await this.ctx.storage.put('generation', ++generation);
    }
    if (events.length + this.count('events') > MOST_EVENTS)
      throw new Problem(413, 'There is too much to save.');
    for (const event of events as LogEvent[]) {
      const text = JSON.stringify(event);
      if (text.length > LONGEST_EVENT) throw new Problem(413, 'There is too much to save.');
      this.sql.exec('INSERT OR IGNORE INTO events (id, body) VALUES (?, ?)', event.id, text);
    }
    await this.setZone(body.zone, device);

    const fresh = body.generation === generation && !body.replace;
    const cursor = fresh && Number.isInteger(body.cursor) ? body.cursor : 0;
    const rows = this.sql
      .exec<{ seq: number; body: string }>('SELECT seq, body FROM events WHERE seq > ? ORDER BY seq', cursor)
      .toArray();
    await this.schedule();
    return {
      generation,
      cursor: rows.at(-1)?.seq ?? cursor,
      /** Tells the device to use only these, not merge them. */
      whole: !fresh,
      events: rows.map((r) => JSON.parse(r.body) as LogEvent),
    };
  }

  /** Reminders follow the phone that gets them, not a computer left at home. */
  private async setZone(zone: unknown, device?: string) {
    if (!isZone(zone)) return;
    const pushes = this.sql.exec<{ device: string }>('SELECT device FROM pushes').toArray();
    if (!pushes.length || pushes.some((p) => p.device === device)) await this.ctx.storage.put('zone', zone);
  }

  private log() {
    return this.sql
      .exec<{ body: string }>('SELECT body FROM events')
      .toArray()
      .map((r) => JSON.parse(r.body) as LogEvent);
  }

  private add(event: NewEvent) {
    const at = Math.max(Date.now(), ...this.log().map((e) => e.at + 1));
    const full = { ...event, id: crypto.randomUUID(), at } as LogEvent;
    this.sql.exec('INSERT INTO events (id, body) VALUES (?, ?)', full.id, JSON.stringify(full));
  }

  /** A button on a notification, which works without opening the app. */
  private async act(action: string, day: string) {
    const zone = (await this.ctx.storage.get<string>('zone')) ?? 'UTC';
    const { day: today } = localTime(zone, Date.now());
    const state = readLog(this.log());
    const now = planDays(state, today, today).at(-1);
    if (day !== today || !now || now.type !== 'lift' || now.status !== 'planned')
      return { title: 'Nothing to change', body: 'That workout is already done or moved.' };
    const name = workoutText(now.workout!);
    const tomorrow = addDays(today, 1);
    if (action === 'move' && moveOptions(state, today, now).includes(tomorrow)) {
      this.add({ type: 'move', day: today, to: tomorrow });
      await this.schedule();
      return { title: 'Moved to tomorrow', body: `Your ${name} will be ready for you.` };
    }
    this.add({ type: 'skip', day: today, skipped: true });
    await this.schedule();
    return { title: 'Skipped for today', body: `No problem. Your ${name} moves to the next good day.` };
  }

  /* ---- Reminders ---- */

  private async upcoming() {
    if (!this.count('pushes')) return null;
    const zone = (await this.ctx.storage.get<string>('zone')) ?? 'UTC';
    const prefs: ReminderPrefs = cleanPrefs(await this.ctx.storage.get('prefs'));
    return { zone, prefs, state: readLog(this.log()), today: localTime(zone, Date.now()).day };
  }

  /** What was already sent on a day. Flying west makes the same morning come around twice. */
  private async heard(day: string): Promise<string[]> {
    const heard = await this.ctx.storage.get<{ day: string; kinds: string[] }>('heard');
    return heard?.day === day ? heard.kinds : [];
  }

  /** Sets the alarm for the next thing worth saying. */
  private async schedule() {
    const plan = await this.upcoming();
    if (!plan) return this.ctx.storage.deleteAlarm();
    const from = Math.max(Date.now(), (await this.ctx.storage.get<number>('told')) ?? 0);
    for (let i = 0; i <= 30; i++) {
      const day = addDays(plan.today, i);
      const heard = await this.heard(day);
      for (const reminder of remindersFor(plan.state, plan.prefs, plan.today, day)) {
        if (heard.includes(reminder.kind)) continue;
        const at = momentOf(plan.zone, day, reminder.time);
        if (at > from) return this.ctx.storage.setAlarm(at);
      }
    }
    await this.ctx.storage.deleteAlarm();
  }

  override async alarm() {
    if (!this.exists()) return;
    const plan = await this.upcoming();
    if (!plan) return;
    const now = Date.now();
    const told = (await this.ctx.storage.get<number>('told')) ?? 0;
    // Saved first, so a retry can never send the same thing twice.
    await this.ctx.storage.put('told', now);
    // Worked out again right now, so a workout that was just finished or moved isn't mentioned.
    for (const reminder of remindersFor(plan.state, plan.prefs, plan.today, plan.today)) {
      const at = momentOf(plan.zone, plan.today, reminder.time);
      const heard = await this.heard(plan.today);
      if (heard.includes(reminder.kind) || at <= told || at > now || now - at >= TOO_LATE) continue;
      await this.ctx.storage.put('heard', { day: plan.today, kinds: [...heard, reminder.kind] });
      await this.tell({ ...reminder, day: plan.today, zone: plan.zone });
    }
    await this.schedule();
  }

  private async tell(message: Partial<Reminder> & { day?: string; zone?: string }, only?: string) {
    const site = await this.ctx.storage.get<Site>('site');
    const vapid = await this.env.KEYS.getByName('keys').vapid();
    const rows = this.sql.exec('SELECT * FROM pushes').toArray() as unknown as (Subscription & {
      device: string;
    })[];
    await Promise.all(
      rows
        .filter((r) => !only || r.device === only)
        .map(async (row) => {
          const result = await send(
            row,
            message,
            vapid,
            site?.origin ?? 'https://workers.dev',
            4 * 3600,
          ).catch(() => 'failed' as const);
          if (result === 'gone') this.sql.exec('DELETE FROM pushes WHERE device = ?', row.device);
        }),
    );
  }
}
