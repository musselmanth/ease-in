import { applyD1Migrations, type D1Migration } from 'cloudflare:test';
import { env, exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import type { Env } from '../worker/index';

const { DB, MIGRATIONS } = env as unknown as Env & { MIGRATIONS: D1Migration[] };
const get = (path: string) =>
  (exports as any).default.fetch(`https://example.com${path}`) as Promise<Response>;

describe('worker', () => {
  it('reports unhealthy until the database is set up, then healthy', async () => {
    expect((await get('/api/health')).status).toBe(503);
    await applyD1Migrations(DB, MIGRATIONS);
    const response = await get('/api/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  it('returns JSON 404s for unknown API routes', async () => {
    const response = await get('/api/nope');
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Not found' });
  });
});
