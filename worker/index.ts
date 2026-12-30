export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
}

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    if (pathname === '/api/health' && request.method === 'GET') {
      try {
        await env.DB.prepare('SELECT id FROM accounts LIMIT 1').all();
        return json({ ok: true });
      } catch (error) {
        console.error('Database check failed', error);
        return json({ ok: false }, 503);
      }
    }

    if (pathname.startsWith('/api/')) return json({ error: 'Not found' }, 404);
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
