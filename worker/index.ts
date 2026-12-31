import { generateAuthenticationOptions } from '@simplewebauthn/server';
import type { Account, Reply } from './account';
import type { Keys } from './keys';
import { fromBase64 } from './push';

export { Account } from './account';
export { Keys } from './keys';

export interface Env {
  ACCOUNTS: DurableObjectNamespace<Account>;
  KEYS: DurableObjectNamespace<Keys>;
  ASSETS: Fetcher;
  LIMITER: RateLimit;
}

const COOKIE = 'ease-in';
const YEAR = 60 * 60 * 24 * 365;
const LARGEST = 5_000_000;

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

const cookie = (value: string, age = YEAR) =>
  `${COOKIE}=${value}; Path=/api; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`;

/** Requests from a signed-in device, by path. */
const ACTIONS: Record<string, string> = {
  '/api/sync': 'sync',
  '/api/me': 'me',
  '/api/passkey/options': 'passkey-options',
  '/api/passkey': 'passkey',
  '/api/link': 'link',
  '/api/zone': 'zone',
  '/api/prefs': 'prefs',
  '/api/push': 'push',
  '/api/push/test': 'test',
  '/api/act': 'act',
  '/api/leave': 'leave',
  '/api/delete': 'delete',
};

type Door = { handle: (...args: Parameters<Account['handle']>) => Promise<Reply> };
const door = (env: Env, id: DurableObjectId) => env.ACCOUNTS.get(id) as unknown as Door;

/** Finds an account by ID. IDs are signed by Cloudflare, so a made-up one fails here. */
function find(env: Env, id: string): Door | null {
  try {
    return door(env, env.ACCOUNTS.idFromString(id));
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const { pathname, hostname: host, origin } = new URL(request.url);
    const site = { host, origin };

    if (pathname === '/api/health' && request.method === 'GET') {
      try {
        return json({ ok: await env.ACCOUNTS.getByName('health-check').ping() });
      } catch (error) {
        console.error('Storage check failed', error);
        return json({ ok: false }, 503);
      }
    }
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    if (request.method !== 'POST') return json({ error: 'Not found' }, 404);

    // Only the app itself may change anything.
    if (request.headers.get('Origin') !== origin) return json({ error: 'Not allowed' }, 403);
    if (Number(request.headers.get('Content-Length') ?? LARGEST + 1) > LARGEST)
      return json({ error: 'There is too much to save.' }, 413);
    let body: any;
    try {
      body = await request.json();
    } catch {
      return json({ error: 'Not readable' }, 400);
    }

    const reply = ({ status, body, secret }: Reply, id: string) =>
      json(body, status, secret ? { 'Set-Cookie': cookie(`${id}.${secret}`) } : {});

    if (['/api/account', '/api/login/options', '/api/login', '/api/join'].includes(pathname)) {
      const key = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (!(await env.LIMITER.limit({ key })).success)
        return json({ error: 'Too many tries. Wait a minute and try again.' }, 429);
    }
    if (pathname === '/api/account') {
      const id = env.ACCOUNTS.newUniqueId();
      return reply(await door(env, id).handle('create', null, body, site), id.toString());
    }
    if (pathname === '/api/push/key')
      return json({ key: (await env.KEYS.getByName('keys').vapid()).publicKey });
    if (pathname === '/api/login/options')
      return json(
        await generateAuthenticationOptions({
          rpID: host,
          userVerification: 'required',
          challenge: fromBase64(await env.KEYS.getByName('keys').challenge()),
        }),
      );
    if (pathname === '/api/login') {
      let id = '';
      try {
        id = [...fromBase64(String(body.response.response.userHandle))]
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('');
      } catch {
        // Handled below, the same as an unknown account.
      }
      const account = find(env, id);
      if (!account) return json({ error: "That sign-in didn't work. Try again." }, 401);
      return reply(await account.handle('login', null, body, site), id);
    }
    if (pathname === '/api/join') {
      const [id = '', code = ''] = String(body.link).split('.');
      const account = find(env, id);
      if (!account)
        return json({ error: "That code isn't right. Make a new one on your other device." }, 400);
      return reply(await account.handle('use-link', null, { ...body, code }, site), id);
    }

    const action = ACTIONS[pathname];
    if (!action) return json({ error: 'Not found' }, 404);
    const value = request.headers
      .get('Cookie')
      ?.split(/;\s*/)
      .find((c) => c.startsWith(`${COOKIE}=`))
      ?.slice(COOKIE.length + 1);
    const [id = '', secret = ''] = value?.split('.') ?? [];
    const account = find(env, id);
    if (!account || !secret) return json({ error: 'This device is not signed in.' }, 401);
    const result = await account.handle(action, secret, body, site);
    const over = action === 'leave' || action === 'delete' || result.status === 401;
    return json(
      result.body,
      result.status,
      // Kept fresh on every sync, so someone who uses the app is never signed out.
      over ? { 'Set-Cookie': cookie('', 0) } : action === 'sync' ? { 'Set-Cookie': cookie(value!) } : {},
    );
  },
} satisfies ExportedHandler<Env>;
