import type { Account } from './account';

export { Account } from './account';

export interface Env {
  ACCOUNTS: DurableObjectNamespace<Account>;
  ASSETS: Fetcher;
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname === '/api/health' && request.method === 'GET') {
      try {
        return json({ ok: await env.ACCOUNTS.getByName('health-check').ping() });
      } catch (error) {
        console.error('Storage check failed', error);
        return json({ ok: false }, 503);
      }
    }

    if (pathname.startsWith('/api/')) return json({ error: 'Not found' }, 404);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
