// Web Push with nothing but WebCrypto (Workers, Node): a message encrypted for one browser (RFC 8291, aes128gcm) and
// signed for the push service with the app's VAPID key (RFC 8292). No paid service: the browser's own push service
// (Google's, Mozilla's, Apple's, Microsoft's) delivers it. Tested in test/webpush.test.ts.

/** The app's VAPID keys: the public key (65 bytes, uncompressed point) and the private key (32 bytes), base64url;
 *  `subject`: how a push service may reach the app's operator (an https: or mailto: address). */
export interface Vapid {
  publicKey: string;
  privateKey: string;
  subject: string;
}
/** A browser's subscription: where to send, and its keys (base64url), as PushSubscription.toJSON() gives them. */
export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

const enc = new TextEncoder();
export function b64u(bytes: Uint8Array | ArrayBuffer): string {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = '';
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unb64u(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
const concat = (...parts: Uint8Array[]): Uint8Array<ArrayBuffer> => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parts) {
    out.set(p, i);
    i += p.length;
  }
  return out;
};
async function hkdf(
  salt: Uint8Array<ArrayBuffer>,
  ikm: Uint8Array<ArrayBuffer>,
  info: Uint8Array<ArrayBuffer>,
  bytes: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8));
}

/** The push services browsers use: a subscription elsewhere is refused (the server would send requests anywhere). */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /^android\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/,
  /^push\.services\.mozilla\.com$/,
  /^web\.push\.apple\.com$/,
  /(^|\.)push\.apple\.com$/,
  /\.notify\.windows\.com$/,
];
/** A subscription from untrusted input (PushSubscription.toJSON()), or null. */
export function readTarget(raw: unknown): PushTarget | null {
  const o = (raw && typeof raw === 'object' ? raw : {}) as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } };
  const { endpoint } = o,
    p256dh = o.keys?.p256dh,
    auth = o.keys?.auth;
  if (typeof endpoint !== 'string' || endpoint.length > 1000 || typeof p256dh !== 'string' || typeof auth !== 'string') return null;
  if (!/^[\w-]{80,100}$/.test(p256dh) || !/^[\w-]{16,32}$/.test(auth)) return null;
  try {
    const u = new URL(endpoint);
    if (u.protocol !== 'https:' || u.port || !PUSH_HOSTS.some(re => re.test(u.hostname))) return null;
  } catch {
    return null;
  }
  const pub = unb64u(p256dh);
  // An uncompressed point of P-256: 0x04, then x and y.
  if (pub.length !== 65 || pub[0] !== 4 || unb64u(auth).length !== 16) return null;
  return { endpoint, p256dh, auth };
}

/** The body of a push message for a browser: `payload` encrypted with its keys (aes128gcm, one record). `fixed`: the salt
 *  and the sender's key pair, random otherwise (the tests use RFC 8291's example). */
export async function encrypt(
  t: PushTarget,
  payload: string,
  fixed?: { salt: Uint8Array<ArrayBuffer>; keys: CryptoKeyPair },
): Promise<Uint8Array<ArrayBuffer>> {
  const uaPublic = unb64u(t.p256dh),
    authSecret = unb64u(t.auth);
  const ua = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const mine =
    fixed?.keys ?? ((await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits'])) as CryptoKeyPair);
  const asPublic = new Uint8Array((await crypto.subtle.exportKey('raw', mine.publicKey)) as ArrayBuffer);
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits({ name: 'ECDH', public: ua } as unknown as SubtleCryptoDeriveKeyAlgorithm, mine.privateKey, 256),
  );
  const ikm = await hkdf(authSecret, shared, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  // The last (and only) record ends with 0x02, without padding.
  const sealed = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, concat(enc.encode(payload), new Uint8Array([2]))),
  );
  const header = new Uint8Array(21);
  new DataView(header.buffer).setUint32(16, 4096);
  header.set(salt, 0);
  header[20] = asPublic.length;
  return concat(header, asPublic, sealed);
}

/** The Authorization header for a push service: a JWT for its origin, signed with the VAPID private key (ES256). */
export async function vapidAuth(endpoint: string, v: Vapid, at = Date.now()): Promise<string> {
  const pub = unb64u(v.publicKey);
  const key = await crypto.subtle.importKey(
    'jwk',
    { kty: 'EC', crv: 'P-256', d: v.privateKey, x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), ext: true },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );
  const part = (o: object) => b64u(enc.encode(JSON.stringify(o)));
  const unsigned =
    part({ typ: 'JWT', alg: 'ES256' }) +
    '.' +
    part({ aud: new URL(endpoint).origin, exp: Math.floor(at / 1000) + 12 * 3600, sub: v.subject });
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(unsigned));
  return `vapid t=${unsigned}.${b64u(sig)}, k=${v.publicKey}`;
}

/** Sends a message to a browser; the push service's status: 201 delivered or queued, 404 or 410 the subscription is gone. */
export async function sendPush(t: PushTarget, payload: string, v: Vapid, ttl = 3600): Promise<number> {
  const r = await fetch(t.endpoint, {
    method: 'POST',
    headers: {
      authorization: await vapidAuth(t.endpoint, v),
      'content-encoding': 'aes128gcm',
      'content-type': 'application/octet-stream',
      ttl: String(ttl),
      urgency: 'normal',
    },
    body: await encrypt(t, payload),
  });
  if (r.status >= 400 && r.status !== 404 && r.status !== 410)
    console.log('Push refused:', r.status, (await r.text().catch(() => '')).slice(0, 200));
  return r.status;
}
/** The subscription no longer exists: forget it. */
export const gone = (status: number): boolean => status === 404 || status === 410;
