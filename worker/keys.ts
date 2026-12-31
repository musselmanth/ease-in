import { DurableObject } from 'cloudflare:workers';
import { makeVapid, toBase64, type Vapid } from './push';

const FIVE_MINUTES = 5 * 60_000;

/** The app's own keys, made on first use and never shown to anyone, plus one-time sign-in challenges. */
export class Keys extends DurableObject {
  async vapid(): Promise<Vapid> {
    const saved = await this.ctx.storage.get<Vapid>('vapid');
    if (saved) return saved;
    const made = await makeVapid();
    await this.ctx.storage.put('vapid', made);
    return made;
  }

  /** A sign-in starts before the app knows who it is, so the challenge can't live in an account. */
  async challenge(): Promise<string> {
    const challenge = toBase64(crypto.getRandomValues(new Uint8Array(32)));
    await this.ctx.storage.put(`challenge:${challenge}`, Date.now() + FIVE_MINUTES);
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 2 * FIVE_MINUTES);
    return challenge;
  }

  /** True once for each challenge, and only while it's fresh. */
  async use(challenge: string): Promise<boolean> {
    const until = await this.ctx.storage.get<number>(`challenge:${challenge}`);
    await this.ctx.storage.delete(`challenge:${challenge}`);
    return until !== undefined && until > Date.now();
  }

  override async alarm() {
    const all = await this.ctx.storage.list<number>({ prefix: 'challenge:', limit: 1000 });
    const old = [...all].filter(([, until]) => until < Date.now()).map(([key]) => key);
    for (let i = 0; i < old.length; i += 128) await this.ctx.storage.delete(old.slice(i, i + 128));
    if (all.size > old.length || all.size === 1000)
      await this.ctx.storage.setAlarm(Date.now() + 2 * FIVE_MINUTES);
  }
}
