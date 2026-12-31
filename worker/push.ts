// Sends notifications: RFC 8291 encryption and RFC 8292 (VAPID) signing, with the platform's own crypto.
export interface Subscription {
  endpoint: string;
  p256dh: string;
  auth: string;
}
export interface Vapid {
  publicKey: string;
  privateKey: JsonWebKey;
}

export const toBase64 = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
export const fromBase64 = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

const text = (value: string) => new TextEncoder().encode(value);
const join = (...parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
};

/** Only the browsers' own push services, so a made-up address can't make the server call somewhere else. */
export function isPushService(endpoint: unknown): endpoint is string {
  if (typeof endpoint !== 'string' || endpoint.length > 1000) return false;
  try {
    const { protocol, hostname, port } = new URL(endpoint);
    return (
      protocol === 'https:' &&
      !port &&
      /^(fcm\.googleapis\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*notify\.windows\.com)$/.test(
        hostname,
      )
    );
  } catch {
    return false;
  }
}

export async function makeVapid(): Promise<Vapid> {
  const pair = (await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, [
    'sign',
    'verify',
  ])) as CryptoKeyPair;
  return {
    publicKey: toBase64((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer),
    privateKey: (await crypto.subtle.exportKey('jwk', pair.privateKey)) as JsonWebKey,
  };
}

async function derive(
  secret: Uint8Array<ArrayBuffer>,
  salt: Uint8Array<ArrayBuffer>,
  info: Uint8Array,
  bytes: number,
) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'HKDF', hash: 'SHA-256', salt, info: info as Uint8Array<ArrayBuffer> },
    key,
    bytes * 8,
  );
  return new Uint8Array(bits);
}

/** Encrypts a message so only the subscribed browser can read it. The last two arguments are for tests. */
export async function encrypt(
  message: string,
  to: Pick<Subscription, 'p256dh' | 'auth'>,
  salt = crypto.getRandomValues(new Uint8Array(16)),
  keys?: CryptoKeyPair,
): Promise<Uint8Array<ArrayBuffer>> {
  const pair =
    keys ??
    ((await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, [
      'deriveBits',
    ])) as CryptoKeyPair);
  const mine = new Uint8Array((await crypto.subtle.exportKey('raw', pair.publicKey)) as ArrayBuffer);
  const theirs = fromBase64(to.p256dh);
  const theirKey = await crypto.subtle.importKey(
    'raw',
    theirs,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey } as any, pair.privateKey, 256),
  );
  const secret = await derive(shared, fromBase64(to.auth), join(text('WebPush: info\0'), theirs, mine), 32);
  const contentKey = await derive(secret, salt, text('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await derive(secret, salt, text('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', contentKey, 'AES-GCM', false, ['encrypt']);
  // 2 marks the last (and only) record.
  const body = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce },
    key,
    join(text(message), new Uint8Array([2])),
  );
  const size = new Uint8Array([0, 0, 16, 0, mine.length]);
  return join(salt, size, mine, new Uint8Array(body)) as Uint8Array<ArrayBuffer>;
}

export async function authorization(endpoint: string, vapid: Vapid, contact: string, now = Date.now()) {
  const part = (value: object) => toBase64(text(JSON.stringify(value)));
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({
    aud: new URL(endpoint).origin,
    exp: Math.floor(now / 1000) + 12 * 60 * 60,
    sub: contact,
  })}`;
  const key = await crypto.subtle.importKey(
    'jwk',
    vapid.privateKey,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text(unsigned));
  return `vapid t=${unsigned}.${toBase64(signature)}, k=${vapid.publicKey}`;
}

/** Returns 'gone' when the browser has unsubscribed, so it can be forgotten. */
export async function send(
  to: Subscription,
  message: object,
  vapid: Vapid,
  contact: string,
  /** How long it's still worth delivering, in seconds. */
  ttl: number,
): Promise<'sent' | 'gone' | 'failed'> {
  const response = await fetch(to.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await authorization(to.endpoint, vapid, contact),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(ttl),
      Urgency: 'high',
    },
    body: await encrypt(JSON.stringify(message), to),
  });
  await response.body?.cancel();
  if (response.ok) return 'sent';
  if (response.status === 404 || response.status === 410) return 'gone';
  console.error('Push failed', response.status, new URL(to.endpoint).hostname);
  return 'failed';
}
