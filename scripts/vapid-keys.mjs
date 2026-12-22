// Makes a VAPID key pair for reminders (Web Push): the public key goes in wrangler.toml and worker/wrangler.toml
// (VAPID_PUBLIC_KEY), the private key is a secret (VAPID_PRIVATE_KEY): keep it in a password manager, never in git.
// Usage: node scripts/vapid-keys.mjs [file]  — with a file, the keys are written there (mode 600) instead of shown.
import { writeFileSync } from 'node:fs';

const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
const raw = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
const b64u = b => Buffer.from(b).toString('base64url');
const out = `VAPID_PUBLIC_KEY=${b64u(raw)}\nVAPID_PRIVATE_KEY=${jwk.d}\n`;
if (process.argv[2]) {
  writeFileSync(process.argv[2], out, { mode: 0o600 });
  console.log(`Keys written to ${process.argv[2]}`);
} else process.stdout.write(out);
