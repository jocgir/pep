// Web Push (server/webpush.ts) and the reminders run (server/reminders.ts, the Worker's cron) on Pep's migrations in an
// in-memory SQLite database dressed as D1. Nothing leaves the machine: sending is a stand-in. Made-up data only.
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';
import { b64u, unb64u, encrypt, vapidAuth, readTarget, gone } from '../server/webpush.ts';
import { runReminders, reminderMessage } from '../server/reminders.ts';

const enc = new TextEncoder();
const hkdf = async (salt, ikm, info, n) =>
  new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'HKDF', hash: 'SHA-256', salt, info },
      await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']),
      n * 8,
    ),
  );
const ecdhPrivate = (d, pub) =>
  crypto.subtle.importKey(
    'jwk',
    { kty: 'EC', crv: 'P-256', d, x: b64u(unb64u(pub).slice(1, 33)), y: b64u(unb64u(pub).slice(33, 65)) },
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits'],
  );

/** What the browser does with a push message (RFC 8291): the payload, from its private key and auth secret. */
async function decrypt(body, uaPrivate, uaPublic, auth) {
  const salt = body.slice(0, 16),
    idlen = body[20],
    asPublic = body.slice(21, 21 + idlen);
  assert.equal(new DataView(body.buffer, body.byteOffset).getUint32(16), 4096);
  const as = await crypto.subtle.importKey('raw', asPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: as }, uaPrivate, 256));
  const ua = unb64u(uaPublic);
  const ikm = await hkdf(unb64u(auth), shared, new Uint8Array([...enc.encode('WebPush: info\0'), ...ua, ...asPublic]), 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const plain = new Uint8Array(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: nonce },
      await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['decrypt']),
      body.slice(21 + idlen),
    ),
  );
  assert.equal(plain[plain.length - 1], 2, 'the last record’s delimiter');
  return new TextDecoder().decode(plain.slice(0, -1));
}
/** A browser's subscription with fresh keys. */
async function browser(endpoint = 'https://fcm.googleapis.com/fcm/send/abc123') {
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const p256dh = b64u(await crypto.subtle.exportKey('raw', pair.publicKey)),
    auth = b64u(crypto.getRandomValues(new Uint8Array(16)));
  return { target: { endpoint, p256dh, auth }, json: { endpoint, keys: { p256dh, auth } }, privateKey: pair.privateKey };
}
async function vapidKeys() {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return {
    publicKey: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)),
    privateKey: (await crypto.subtle.exportKey('jwk', pair.privateKey)).d,
    verify: pair.publicKey,
  };
}

test('encryption gives RFC 8291’s example exactly', async () => {
  // RFC 8291, appendix A.
  const target = {
    endpoint: 'https://push.example.net/x',
    p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
    auth: 'BTBZMqHH6r4Tts7J_aSIgg',
  };
  const asPublic = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8';
  const keys = {
    privateKey: await ecdhPrivate('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', asPublic),
    publicKey: await crypto.subtle.importKey('raw', unb64u(asPublic), { name: 'ECDH', namedCurve: 'P-256' }, true, []),
  };
  const body = await encrypt(target, 'When I grow up, I want to be a watermelon', { salt: unb64u('DGv6ra1nlYgDCS1FRnbzlw'), keys });
  assert.equal(
    b64u(body),
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
  );
});

test('a message encrypted for a browser opens with its keys', async () => {
  const b = await browser();
  const text = JSON.stringify({ title: 'Exercices du matin', body: '2 exercices restent à cocher : Genou.', url: '/#today=p1' });
  assert.equal(await decrypt(await encrypt(b.target, text), b.privateKey, b.target.p256dh, b.target.auth), text);
});

test('the VAPID header: a JWT for the push service’s origin, signed with the private key', async () => {
  const v = await vapidKeys();
  const at = Date.UTC(2026, 11, 21, 13);
  const h = await vapidAuth('https://fcm.googleapis.com/fcm/send/abc', { ...v, subject: 'https://pep.example.test' }, at);
  const m = h.match(/^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=([\w-]+)$/);
  assert.ok(m, h);
  assert.equal(m[4], v.publicKey);
  assert.deepEqual(JSON.parse(new TextDecoder().decode(unb64u(m[1]))), { typ: 'JWT', alg: 'ES256' });
  assert.deepEqual(JSON.parse(new TextDecoder().decode(unb64u(m[2]))), {
    aud: 'https://fcm.googleapis.com',
    exp: at / 1000 + 12 * 3600,
    sub: 'https://pep.example.test',
  });
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, v.verify, unb64u(m[3]), enc.encode(m[1] + '.' + m[2])));
});

test('only subscriptions to the browsers’ push services are taken', async () => {
  const { json } = await browser();
  assert.deepEqual(readTarget(json), { endpoint: json.endpoint, ...json.keys });
  for (const endpoint of [
    'https://web.push.apple.com/QOx',
    'https://updates.push.services.mozilla.com/wpush/v2/gAAA',
    'https://wns2-par02p.notify.windows.com/w/?token=x',
  ])
    assert.ok(readTarget({ ...json, endpoint }), endpoint);
  for (const endpoint of [
    'http://fcm.googleapis.com/fcm/send/x',
    'https://evil.example/fcm.googleapis.com',
    'https://fcm.googleapis.com.evil.example/x',
    'https://fcm.googleapis.com:8443/x',
    'https://127.0.0.1/x',
    'not a url',
  ])
    assert.equal(readTarget({ ...json, endpoint }), null, endpoint);
  assert.equal(readTarget({ ...json, keys: { ...json.keys, auth: 'short' } }), null);
  assert.equal(readTarget({ ...json, keys: { p256dh: 'A'.repeat(87), auth: json.keys.auth } }), null, 'not an uncompressed point');
  assert.equal(readTarget(null), null);
  assert.ok(gone(404) && gone(410) && !gone(201) && !gone(429));
});

/** Pep's migrations on an in-memory SQLite database, with the part of D1's API the code uses. */
function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  const dir = new URL('../migrations/', import.meta.url);
  for (const f of readdirSync(dir)
    .filter(f => f.endsWith('.sql'))
    .sort())
    db.exec(readFileSync(new URL(f, dir), 'utf8'));
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    first: async col => {
      const r = db.prepare(sql).get(...args);
      return r ? (col ? r[col] : r) : null;
    },
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...args).changes) } }),
    runSync: () => db.prepare(sql).run(...args),
  });
  return {
    raw: db,
    prepare: sql => stmt(sql),
    batch: async list => {
      db.exec('BEGIN');
      try {
        for (const s of list) s.runSync();
        db.exec('COMMIT');
      } catch (e) {
        db.exec('ROLLBACK');
        throw e;
      }
      return [];
    },
  };
}
const T = "'2026-12-01T00:00:00Z'";
/** Ana (Montréal, French) has a knee program, mornings and evenings on weekdays, and two reminders: 8:00 on weekdays for
 *  all her programs, 18:00 every day for the knee. Ben (Paris, English) has a shoulder program every day at noon, a
 *  reminder at 12:00 for all, and an old device the push service no longer knows. */
async function world() {
  const DB = d1(),
    v = await vapidKeys();
  const ana = await browser('https://fcm.googleapis.com/fcm/send/ana'),
    ben = await browser('https://web.push.apple.com/ben'),
    old = await browser('https://web.push.apple.com/old');
  DB.raw.exec(`INSERT INTO banks (id, owner, name, created, updated) VALUES ('b','acc-ana','B',${T},${T}), ('b2','acc-ben','B2',${T},${T});
    INSERT INTO exercises (id, bank_id, name, position, created, updated) VALUES ('e1','b','Pont','lying',${T},${T}), ('e2','b','Squat','standing',${T},${T}), ('e3','b2','Pendule','standing',${T},${T});
    INSERT INTO programs (id, owner, name, slots, days, created, updated, lang, i18n) VALUES
      ('p-knee','acc-ana','Genou','["morning","evening"]','[1,2,3,4,5]',${T},${T},'fr',NULL),
      ('p-sh','acc-ben','Épaule','["noon"]','[0,1,2,3,4,5,6]',${T},${T},'fr','{"en":{"name":"Shoulder"}}');
    INSERT INTO program_items (id, program_id, exercise_id) VALUES ('i1','p-knee','e1'), ('i2','p-knee','e2'), ('i3','p-sh','e3');
    INSERT INTO reminders (id, account, time, days, program_id, created) VALUES ('r-ana-am','acc-ana',480,'[1,2,3,4,5]',NULL,${T}),
      ('r-ana-pm','acc-ana',1080,'[0,1,2,3,4,5,6]','p-knee',${T}), ('r-ben','acc-ben',720,'[0,1,2,3,4,5,6]',NULL,${T});`);
  const sub = (account, b, tz, lang) =>
    DB.raw
      .prepare(
        `INSERT INTO push_subscriptions (endpoint, account, p256dh, auth, tz, lang, created, updated) VALUES (?,?,?,?,?,?,${T},${T})`,
      )
      .run(b.target.endpoint, account, b.target.p256dh, b.target.auth, tz, lang);
  sub('acc-ana', ana, 'America/Toronto', 'fr');
  sub('acc-ben', ben, 'Europe/Paris', 'en');
  sub('acc-ben', old, 'Europe/Paris', 'en');
  const env = { DB, VAPID_PUBLIC_KEY: v.publicKey, VAPID_PRIVATE_KEY: v.privateKey, PEP_URL: 'https://pep.example.test' };
  const sent = [];
  const send = async (target, payload) => {
    sent.push({ endpoint: target.endpoint, ...JSON.parse(payload) });
    return target.endpoint.endsWith('/old') ? 410 : 201;
  };
  return { DB, env, sent, send };
}

test('the cron sends the reminders due, once per device and day, and only with exercises left', async () => {
  const { DB, env, sent, send } = await world();
  // Monday 21 December 2026, 8:00 in Montréal (14:00 in Paris).
  assert.deepEqual(await runReminders(env, new Date('2026-12-21T13:00:00Z'), send), { sent: 1, removed: 0 });
  assert.deepEqual(sent, [
    {
      endpoint: 'https://fcm.googleapis.com/fcm/send/ana',
      title: 'Vos exercices du jour',
      body: '4 exercices restent à cocher aujourd’hui : Genou.',
      url: '/#today=p-knee',
      tag: 'pep-2026-12-21',
    },
  ]);
  // A quarter hour later: already sent today.
  assert.deepEqual(await runReminders(env, new Date('2026-12-21T13:15:00Z'), send), { sent: 0, removed: 0 });
  assert.deepEqual(
    DB.raw
      .prepare('SELECT reminder_id, day FROM reminder_sends')
      .all()
      .map(x => ({ ...x })),
    [{ reminder_id: 'r-ana-am', day: '2026-12-21' }],
  );

  // Noon in Paris (6:00 in Montréal): Ben's shoulder, in English (its translated name); his old device is removed, with what was sent to it.
  sent.length = 0;
  assert.deepEqual(await runReminders(env, new Date('2026-12-21T11:00:00Z'), send), { sent: 1, removed: 1 });
  assert.deepEqual(
    sent.map(s => [s.endpoint, s.title, s.body]),
    [
      ['https://web.push.apple.com/ben', 'Your exercises for today', '1 exercise left to check off today: Shoulder.'],
      ['https://web.push.apple.com/old', 'Your exercises for today', '1 exercise left to check off today: Shoulder.'],
    ],
  );
  assert.deepEqual(
    DB.raw
      .prepare('SELECT endpoint FROM push_subscriptions ORDER BY endpoint')
      .all()
      .map(x => x.endpoint),
    ['https://fcm.googleapis.com/fcm/send/ana', 'https://web.push.apple.com/ben'],
  );
  assert.equal(DB.raw.prepare("SELECT COUNT(*) n FROM reminder_sends WHERE endpoint LIKE '%/old'").get().n, 0);
});

test('a reminder goes only on its days, about its program, and not once its program is done', async () => {
  const { DB, env, sent, send } = await world();
  // Saturday 26 December, 8:00: the weekday reminder does not go.
  await runReminders(env, new Date('2026-12-26T13:00:00Z'), send);
  assert.deepEqual(sent, []);
  // Saturday 18:00: the knee reminder goes every day, but the knee program rests on Saturday.
  await runReminders(env, new Date('2026-12-26T23:00:00Z'), send);
  assert.deepEqual(sent, []);
  // Monday 18:00, the knee's morning done: the evening's two boxes are left.
  DB.raw.exec(
    `INSERT INTO checks (account, item_id, day, slot, done, at) VALUES ('acc-ana','i1','2026-12-21','morning',1,${T}), ('acc-ana','i2','2026-12-21','morning',1,${T})`,
  );
  await runReminders(env, new Date('2026-12-21T23:00:00Z'), send);
  assert.equal(sent.at(-1).body, '2 exercices restent à cocher aujourd’hui : Genou.');
  // Tuesday, everything checked off by 18:00: no reminder.
  sent.length = 0;
  DB.raw.exec(`INSERT INTO checks (account, item_id, day, slot, done, at) VALUES ('acc-ana','i1','2026-12-22','morning',1,${T}), ('acc-ana','i2','2026-12-22','morning',1,${T}),
    ('acc-ana','i1','2026-12-22','evening',1,${T}), ('acc-ana','i2','2026-12-22','evening',1,${T})`);
  assert.deepEqual(await runReminders(env, new Date('2026-12-22T23:00:00Z'), send), { sent: 0, removed: 0 });
  // Deleting the program deletes the reminders about it.
  DB.raw.exec("DELETE FROM programs WHERE id='p-knee'");
  assert.deepEqual(
    DB.raw
      .prepare("SELECT id FROM reminders WHERE account='acc-ana'")
      .all()
      .map(x => x.id),
    ['r-ana-am'],
  );
  // Without the VAPID keys, nothing is sent.
  assert.deepEqual(await runReminders({ DB }, new Date('2026-12-23T13:00:00Z'), send), { sent: 0, removed: 0 });
});

test('the notification text in every case', () => {
  const r = {
    day: '2026-12-21',
    programs: [
      { id: 'a', name: 'Genou', left: 1 },
      { id: 'b', name: 'Dos', left: 2 },
    ],
  };
  assert.deepEqual(reminderMessage(r, 'fr'), {
    title: 'Vos exercices du jour',
    body: '3 exercices restent à cocher aujourd’hui : Genou, Dos.',
    url: '/',
    tag: 'pep-2026-12-21',
  });
  assert.equal(reminderMessage({ ...r, programs: [r.programs[0]] }, 'en').body, '1 exercise left to check off today: Genou.');
});
