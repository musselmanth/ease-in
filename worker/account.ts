import { DurableObject } from 'cloudflare:workers';

/** One person's data, stored in its own small SQLite database. */
export class Account extends DurableObject {
  /** Confirms storage works, without saving anything. */
  ping() {
    return this.ctx.storage.sql.exec<{ ok: number }>('SELECT 1 AS ok').one().ok === 1;
  }
}
