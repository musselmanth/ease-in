import { env, exports } from 'cloudflare:workers';
import { runDurableObjectAlarm, runInDurableObject } from 'cloudflare:test';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { encrypt, fromBase64, isPushService, toBase64 } from '../worker/push';

const SITE = 'https://example.com';
const profile = {
  sex: 'male',
  age: 35,
  weightLb: 200,
  experience: 'new',
  week: Array(7)
    .fill('lift')
    .map((d, i) => (i % 2 ? 'rest' : d)),
};
const begin = { id: 'p', at: 1, type: 'profile', day: '2027-01-03', profile };
const event = (id: string, at = 2) => ({ id, at, type: 'skip', day: '2027-01-03', skipped: false });

/** One browser: keeps its own cookie. */
function browser() {
  let cookie = '';
  const ip = crypto.randomUUID();
  return {
    get cookie() {
      return cookie;
    },
    async post(path: string, body: unknown = {}, headers: Record<string, string> = {}) {
      const text = JSON.stringify(body);
      const response: Response = await (exports as any).default.fetch(`${SITE}/api/${path}`, {
        method: 'POST',
        body: text,
        headers: {
          Origin: SITE,
          'CF-Connecting-IP': ip,
          Cookie: cookie,
          'Content-Length': String(text.length),
          ...headers,
        },
      });
      const set = response.headers.get('Set-Cookie');
      if (set) cookie = set.split(';')[0]!;
      return { status: response.status, body: (await response.json()) as any, set };
    },
  };
}
async function saved(events: unknown[] = [begin]) {
  const b = browser();
  await b.post('account', { events, zone: 'America/Denver', device: 'Phone' });
  return b;
}
const account = (b: { cookie: string }) =>
  (env as any).ACCOUNTS.get((env as any).ACCOUNTS.idFromString(b.cookie.split('=')[1]!.split('.')[0]));
const ids = (events: { id: string }[]) => events.map((e) => e.id);

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('saving a plan', () => {
  it('sets a private cookie and gives back what was saved', async () => {
    const b = browser();
    const { status, body, set } = await b.post('account', { events: [begin], zone: 'America/Denver' });
    expect(status).toBe(200);
    expect(ids(body.events)).toEqual(['p']);
    expect(set).toMatch(/HttpOnly; Secure; SameSite=Strict/);
  });

  it('merges two devices without losing or doubling anything', async () => {
    const a = await saved();
    const { body } = await a.post('link');
    const b = browser();
    const joined = await b.post('join', { link: body.link.split('/join/')[1], device: 'Tablet' });
    expect(joined.status).toBe(200);
    const first = await b.post('sync', { generation: 0, cursor: 0, events: [] });
    expect(first.body).toMatchObject({ whole: true, generation: 1 });
    expect(ids(first.body.events)).toEqual(['p']);

    await a.post('sync', { generation: 1, cursor: 1, events: [event('x')] });
    const pulled = await b.post('sync', {
      generation: 1,
      cursor: first.body.cursor,
      events: [event('y'), event('y')],
    });
    expect(pulled.body.whole).toBe(false);
    expect(ids(pulled.body.events)).toEqual(['x', 'y']);
    expect(ids((await a.post('sync', { generation: 1, cursor: 2, events: [] })).body.events)).toEqual(['y']);
    expect((await a.post('me')).body.devices).toHaveLength(2);
  });

  it('replaces everything when a copy is restored', async () => {
    const a = await saved([begin, event('old')]);
    const { body } = await a.post('sync', {
      generation: 1,
      cursor: 2,
      events: [event('new')],
      replace: true,
    });
    expect(body).toMatchObject({ whole: true, generation: 2 });
    expect(ids(body.events)).toEqual(['new']);
    const other = await a.post('sync', { generation: 1, cursor: 2, events: [] });
    expect(other.body.whole).toBe(true);
    expect(ids(other.body.events)).toEqual(['new']);
  });

  it('refuses strangers, other sites and nonsense', async () => {
    const a = await saved();
    expect((await browser().post('sync')).status).toBe(401);
    const id = a.cookie.split('.')[0]!;
    expect((await browser().post('me', {}, { Cookie: `${id}.wrong` })).status).toBe(401);
    expect((await a.post('me', {}, { Origin: 'https://evil.example' })).status).toBe(403);
    expect((await a.post('sync', { events: [{ id: 'z' }] })).status).toBe(400);
    expect((await a.post('login', { response: {} })).status).toBe(401);
    expect((await a.post('nope')).status).toBe(404);
  });

  it('slows down anyone making lots of plans', async () => {
    const b = browser();
    const all = [];
    for (let i = 0; i < 12; i++) all.push((await b.post('account', { events: [] })).status);
    expect(all.filter((s) => s === 429).length).toBeGreaterThan(0);
  });

  it('uses each device link once', async () => {
    const a = await saved();
    const link = (await a.post('link')).body.link.split('/join/')[1];
    expect((await browser().post('join', { link })).status).toBe(200);
    expect((await browser().post('join', { link })).status).toBe(410);
    expect((await browser().post('join', { link: 'abc.def' })).status).toBe(400);
  });

  it('deletes everything for every device', async () => {
    const a = await saved();
    const link = (await a.post('link')).body.link.split('/join/')[1];
    const b = browser();
    await b.post('join', { link });
    expect((await a.post('delete')).status).toBe(200);
    expect((await b.post('sync', { generation: 1, cursor: 0, events: [] })).status).toBe(401);
  });

  it("doesn't keep a plan nobody can get back to", async () => {
    const a = await saved();
    const stub = account(a);
    await a.post('leave');
    expect(await (runInDurableObject as any)(stub, (o: any) => o.exists())).toBe(false);
  });
});

describe('reminders', () => {
  const subscribe = async (b: Awaited<ReturnType<typeof saved>>) => {
    const pair = (await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
      'deriveBits',
    ])) as CryptoKeyPair;
    const raw = (await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer;
    return b.post('push', {
      subscription: {
        endpoint: 'https://fcm.googleapis.com/fcm/send/abc',
        keys: { p256dh: toBase64(raw), auth: toBase64(crypto.getRandomValues(new Uint8Array(16))) },
      },
    });
  };

  it('sets an alarm for the next workout, and sends once', async () => {
    // Sunday, 5 AM in Denver.
    vi.useFakeTimers({ now: Date.parse('2027-01-03T12:00:00Z'), toFake: ['Date'] });
    const calls = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => new Response(null, { status: 201 }));
    const a = await saved();
    await a.post('prefs', { prefs: { day: { on: true, time: '05:30' } } });
    expect((await subscribe(a)).body.push).toBe(true);
    const stub = account(a);
    const next = () =>
      (runInDurableObject as any)(stub, (_: any, state: DurableObjectState) => state.storage.getAlarm());
    expect(await next()).toBe(Date.parse('2027-01-03T12:30:00Z'));

    vi.setSystemTime(Date.parse('2027-01-03T12:30:01Z'));
    await runDurableObjectAlarm(stub);
    expect(calls).toHaveBeenCalledTimes(1);
    const [url, init] = calls.mock.calls[0]! as [string, any];
    expect(url).toBe('https://fcm.googleapis.com/fcm/send/abc');
    expect(init.headers.Authorization).toMatch(/^vapid t=.+\..+\..+, k=.+/);
    // The next one is another day, not the same one again.
    expect(await next()).toBeGreaterThan(Date.parse('2027-01-04T12:00:00Z'));
  });

  it('follows the phone to a new time zone, and never repeats a morning', async () => {
    vi.useFakeTimers({ now: Date.parse('2027-01-03T11:00:00Z'), toFake: ['Date'] });
    const calls = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => new Response(null, { status: 201 }));
    const a = await saved();
    await a.post('prefs', { prefs: { day: { on: true, time: '05:00' } } });
    const link = (await a.post('link')).body.link.split('/join/')[1];
    const laptop = browser();
    await laptop.post('join', { link });
    await subscribe(a);
    const stub = account(a);
    const next = () =>
      (runInDurableObject as any)(stub, (_: any, state: DurableObjectState) => state.storage.getAlarm());
    expect(await next()).toBe(Date.parse('2027-01-03T12:00:00Z'));

    // 5 AM at home, but the phone is in Los Angeles, where it's 4.
    vi.setSystemTime(Date.parse('2027-01-03T12:00:01Z'));
    await runDurableObjectAlarm(stub);
    expect(calls).toHaveBeenCalledTimes(1);
    expect((await a.post('zone', { zone: 'America/Los_Angeles' })).status).toBe(200);
    // Nothing more today. A beginner's next workout is Thursday, at 5 in Los Angeles.
    expect(await next()).toBe(Date.parse('2027-01-07T13:00:00Z'));

    // A laptop at home doesn't get reminders, so it has no say.
    await laptop.post('sync', { generation: 1, cursor: 0, events: [], zone: 'America/Denver' });
    expect(await next()).toBe(Date.parse('2027-01-07T13:00:00Z'));
    await a.post('zone', { zone: 'Nowhere/Real' });
    expect(await next()).toBe(Date.parse('2027-01-07T13:00:00Z'));
  });

  it('forgets a browser that unsubscribed', async () => {
    vi.spyOn(globalThis as any, 'fetch').mockImplementation(async () => new Response(null, { status: 410 }));
    const a = await saved();
    await subscribe(a);
    await a.post('push/test');
    expect((await a.post('me')).body.push).toBe(false);
  });

  it('moves a workout from the notification', async () => {
    vi.useFakeTimers({ now: Date.parse('2027-01-03T18:00:00Z'), toFake: ['Date'] });
    const a = await saved();
    const { body } = await a.post('act', { action: 'move', day: '2027-01-03' });
    expect(body.title).toBe('Moved to tomorrow');
    const { events } = (await a.post('sync', { generation: 1, cursor: 1, events: [] })).body;
    expect(events[0]).toMatchObject({ type: 'move', day: '2027-01-03', to: '2027-01-04' });
    expect((await a.post('act', { action: 'move', day: '2027-01-03' })).body.title).toBe('Nothing to change');
  });

  it('only talks to real push services', () => {
    expect(isPushService('https://fcm.googleapis.com/fcm/send/x')).toBe(true);
    expect(isPushService('https://web.push.apple.com/x')).toBe(true);
    for (const bad of [
      'http://fcm.googleapis.com/x',
      'https://evil.com/fcm.googleapis.com',
      'https://fcm.googleapis.com.evil.com/',
      'https://fcm.googleapis.com:8080/',
      7,
    ])
      expect(isPushService(bad)).toBe(false);
  });

  it('encrypts exactly like the example in RFC 8291', async () => {
    const publicKey =
      'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8';
    const raw = fromBase64(publicKey);
    const jwk = { kty: 'EC', crv: 'P-256', x: toBase64(raw.slice(1, 33)), y: toBase64(raw.slice(33)) };
    const curve = { name: 'ECDH', namedCurve: 'P-256' };
    const keys = {
      publicKey: await crypto.subtle.importKey('jwk', jwk, curve, true, []),
      privateKey: await crypto.subtle.importKey(
        'jwk',
        { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' },
        curve,
        true,
        ['deriveBits'],
      ),
    };
    const out = await encrypt(
      'When I grow up, I want to be a watermelon',
      {
        p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
        auth: 'BTBZMqHH6r4Tts7J_aSIgg',
      },
      fromBase64('DGv6ra1nlYgDCS1FRnbzlw'),
      keys,
    );
    expect(toBase64(out)).toBe(
      'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
    );
  });
});
