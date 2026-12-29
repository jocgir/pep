// API tests: start the app with wrangler on throwaway local databases (Pep's migrations/, and the shared database's
// real schema from descaps-common for the accounts and sessions), then use it the way the page does.
// The app runs as a local run (DEV=1) with no mail key: codes are returned as devCode; OFFLINE=1 skips the
// breached-password check, so the tests need no network. Only made-up people and data.
// Run: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { addDays } from '../shared/rules.ts';

const PORT = 9101 + Math.floor(Math.random() * 100);
const BASE = `http://127.0.0.1:${PORT}`;
const DIR = mkdtempSync(join(tmpdir(), 'pep-test-'));
let server;
const wrangler = (...args) => execFileSync('npx', ['wrangler', ...args, '--local', '--persist-to', DIR], { stdio: 'pipe' });
const hash = t => createHash('sha256').update(t).digest('hex');
const C = `'${new Date().toISOString()}'`;
const ANA = 't-ana',
  BEN = 't-ben',
  DAN = 't-dan',
  EVE = 't-eve';
// Reminders: a VAPID key pair made for this run (made-up, thrown away).
const vapid = await (async () => {
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  return {
    publicKey: Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url'),
    privateKey: (await crypto.subtle.exportKey('jwk', pair.privateKey)).d,
  };
})();

before(async () => {
  wrangler('d1', 'migrations', 'apply', 'DB');
  wrangler('d1', 'execute', 'PL', '--file', 'node_modules/descaps-common/schema.sql');
  // Made-up people, each with a confirmed address and a session. Ana, Ben and Dan are in the group « Famille Test »
  // (Ana by her account, the others by their address); its sub-group « Les A » holds Ana and Ben. Eve is in no group.
  // Ana is an editor of Pep (PEP_EDITORS).
  const people = [
    ['ana', ANA],
    ['ben', BEN],
    ['dan', DAN],
    ['eve', EVE],
  ];
  wrangler(
    'd1',
    'execute',
    'PL',
    '--command',
    `INSERT INTO accounts (id,email,created) VALUES ${people.map(([n]) => `('acc-${n}','${n}@exemple.test',${C})`).join(',')};
    INSERT INTO account_emails (email,account_id,confirmed) VALUES ${people.map(([n]) => `('${n}@exemple.test','acc-${n}',${C})`).join(',')};
    INSERT INTO sessions (hash,account_id,created,seen,agent) VALUES ${people.map(([n, t]) => `('${hash(t)}','acc-${n}',${C},${C},NULL)`).join(',')};
    INSERT INTO groups (id,name,created) VALUES ('g-fam','Famille Test',${C}), ('g-other','Autre groupe',${C});
    INSERT INTO members (id,group_id,name,email,account_id,created) VALUES ('m-ana','g-fam','Ana',NULL,'acc-ana',${C}), ('m-ben','g-fam','Ben','ben@exemple.test',NULL,${C}),
      ('m-dan','g-fam','Dan','dan@exemple.test',NULL,${C}), ('m-x','g-other','Xavier','x@exemple.test',NULL,${C});
    INSERT INTO families (id,group_id,name) VALUES ('f-a','g-fam','Les A'), ('f-x','g-other','Les X');
    INSERT INTO member_families (member_id,family_id) VALUES ('m-ana','f-a'), ('m-ben','f-a'), ('m-x','f-x');`,
  );
  server = spawn(
    'npx',
    [
      'wrangler',
      'pages',
      'dev',
      'public',
      '--ip',
      '127.0.0.1',
      '--port',
      String(PORT),
      '--persist-to',
      DIR,
      '--binding',
      'DEV=1',
      '--binding',
      'OFFLINE=1',
      '--binding',
      'ACCOUNTS_SECRET=test-secret',
      '--binding',
      'PEP_EDITORS=acc-ana',
      '--binding',
      `VAPID_PUBLIC_KEY=${vapid.publicKey}`,
      '--binding',
      `VAPID_PRIVATE_KEY=${vapid.privateKey}`,
      '--show-interactive-dev-session=false',
    ],
    { stdio: 'ignore', detached: true },
  );
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(BASE + '/')).ok) return;
    } catch {}
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error('Test server did not start');
});
after(() => {
  try {
    process.kill(-server.pid);
  } catch {}
  rmSync(DIR, { recursive: true, force: true });
});

async function api(method, path, body, who, extra = {}) {
  const headers = { 'content-type': 'application/json', 'accept-language': 'fr', ...extra };
  if (who) headers.cookie = `pl_session=${who}`;
  const r = await fetch(BASE + '/api' + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
}
const ok = async (...args) => {
  const r = await api(...args);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body;
};
// A 1×1 PNG and a small SVG.
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==';
const SVG =
  'data:image/svg+xml;base64,' +
  Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4"/></svg>').toString('base64');
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const S = {};

test('the session: nobody, then a signed-in account; everything else needs one', async () => {
  const none = await ok('GET', '/session');
  assert.equal(none.signedIn, false);
  assert.equal(none.enabled, true);
  const ana = await ok('GET', '/session', null, ANA);
  assert.equal(ana.email, 'ana@exemple.test');
  assert.equal(ana.account, 'acc-ana');
  const r = await api('GET', '/home');
  assert.equal(r.status, 401);
  assert.equal(r.body.code, 'account.loginRequired');
  assert.equal(r.body.error, 'Connectez-vous pour continuer.');
});

test('signing up by emailed code, with the shared accounts', async () => {
  const start = await ok('POST', '/auth/start', { email: 'cleo@exemple.test' });
  assert.ok(start.devCode, 'locally, the code comes back');
  const r = await fetch(BASE + '/api/auth/code', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'cleo@exemple.test', code: start.devCode }),
  });
  assert.equal(r.status, 200);
  const cookie = r.headers.get('set-cookie').match(/pl_session=([^;]+)/)[1];
  assert.equal((await ok('GET', '/session', null, cookie)).email, 'cleo@exemple.test');
});

test('writes must be JSON', async () => {
  const r = await fetch(BASE + '/api/banks', {
    method: 'POST',
    headers: { cookie: `pl_session=${ANA}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: 'name=x',
  });
  assert.equal(r.status, 415);
});

test('a bank and its exercises, with images that carry their source', async () => {
  assert.equal((await api('POST', '/banks', { name: ' ' }, ANA)).body.code, 'bank.nameRequired');
  S.bank = (await ok('POST', '/banks', { name: 'Mobilité', description: 'Le matin' }, ANA)).id;
  assert.equal((await api('POST', '/images', { data: 'data:text/plain;base64,aGVsbG8=' }, ANA)).body.code, 'image.badType');
  S.photo = (
    await ok(
      'POST',
      '/images',
      { data: PNG, source: { title: 'Guide d’exercices', publisher: 'Clinique Exemple', url: 'exemple.test/guide', note: 'recadrée' } },
      ANA,
    )
  ).id;
  S.drawing = (await ok('POST', '/images', { data: SVG, fit: 'contain' }, ANA)).id;
  S.benImage = (await ok('POST', '/images', { data: PNG }, BEN)).id;
  S.ex1 = (
    await ok(
      'POST',
      `/banks/${S.bank}/exercises`,
      {
        name: 'Rotation des épaules',
        position: 'standing',
        reps: 10,
        hold: '5',
        doseNote: '10 fois',
        images: [S.photo, S.drawing, S.benImage],
      },
      ANA,
    )
  ).id;
  S.ex2 = (
    await ok(
      'POST',
      `/banks/${S.bank}/exercises`,
      { name: 'Planche', position: 'floor', duration: 30, sets: 3, doseTodo: true, videoUrl: 'javascript:alert(1)' },
      ANA,
    )
  ).id;
  const b = await ok('GET', `/banks/${S.bank}`, null, ANA);
  assert.deepEqual(
    b.exercises.map(e => e.name),
    ['Rotation des épaules', 'Planche'],
  );
  const [e1, e2] = b.exercises;
  assert.deepEqual(e1.dosage, { reps: 10, hold: 5, rest: null, sets: null, setRest: null, duration: null, load: null });
  assert.deepEqual(
    e1.images.map(i => i.id),
    [S.photo, S.drawing],
    "another account's image is not attached",
  );
  assert.deepEqual(e1.images[0].source, {
    kind: 'external',
    title: 'Guide d’exercices',
    publisher: 'Clinique Exemple',
    url: 'https://exemple.test/guide',
    note: 'recadrée',
  });
  assert.equal(e1.images[1].source.kind, 'own');
  assert.equal(e1.images[1].fit, 'contain');
  assert.equal(e2.videoUrl, null, 'only web addresses');
  assert.equal(e2.doseTodo, true);
  // The order of the bank.
  await ok('PUT', `/banks/${S.bank}`, { order: [S.ex2, S.ex1] }, ANA);
  assert.deepEqual(
    (await ok('GET', `/banks/${S.bank}`, null, ANA)).exercises.map(e => e.id),
    [S.ex2, S.ex1],
  );
  // An image's source can be changed by its owner only.
  await ok('PUT', `/images/${S.drawing}`, { fit: 'contain', source: { kind: 'own', note: 'Dessin fait main' } }, ANA);
  assert.equal((await api('PUT', `/images/${S.drawing}`, { source: {} }, BEN)).status, 404);
});

test('images are served by id without a session, cached for good; a drawing runs nothing', async () => {
  const r = await fetch(`${BASE}/api/images/${S.photo}`);
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'image/png');
  assert.match(r.headers.get('cache-control'), /immutable/);
  const s = await fetch(`${BASE}/api/images/${S.drawing}`);
  assert.equal(s.headers.get('content-type'), 'image/svg+xml');
  assert.match(s.headers.get('content-security-policy'), /default-src 'none'.*sandbox/);
  assert.equal((await fetch(`${BASE}/api/images/nope`)).status, 404);
});

test('banks are private: another account neither reads nor changes them', async () => {
  assert.equal((await api('GET', `/banks/${S.bank}`, null, BEN)).status, 404);
  assert.equal((await api('PUT', `/exercises/${S.ex1}`, { name: 'x' }, BEN)).status, 404);
  assert.equal((await api('POST', `/banks/${S.bank}/exercises`, { name: 'x' }, BEN)).status, 404);
  assert.deepEqual((await ok('GET', '/home', null, BEN)).banks, []);
});

test('a program: its settings, its items with their own dosage, slots and days', async () => {
  S.prog = (await ok('POST', '/programs', { name: 'Matin', items: [{ exerciseId: S.ex1 }, { exerciseId: S.ex2, active: false }] }, ANA)).id;
  let p = await ok('GET', `/programs/${S.prog}`, null, ANA);
  assert.deepEqual(p.slots, ['morning', 'noon', 'evening']);
  assert.deepEqual(p.days, [0, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(
    p.items.map(i => [i.exerciseId, i.active]),
    [
      [S.ex1, true],
      [S.ex2, false],
    ],
  );
  assert.equal(p.exercises[S.ex1].name, 'Rotation des épaules');
  S.item1 = p.items[0].id;
  // Saved whole: an exercise already there keeps its item; order, dosage, slots and days.
  await ok(
    'PUT',
    `/programs/${S.prog}`,
    {
      name: 'Matin et soir',
      slots: ['evening', 'morning'],
      days: [1, 3, 5],
      positionsOff: ['floor'],
      items: [
        { exerciseId: S.ex2, active: true, dosage: { duration: 45 } },
        { exerciseId: S.ex1, dosage: { reps: 12, hold: 'x' }, note: 'lentement', slots: ['morning'], days: [1] },
      ],
    },
    ANA,
  );
  p = await ok('GET', `/programs/${S.prog}`, null, ANA);
  assert.equal(p.name, 'Matin et soir');
  assert.deepEqual(p.slots, ['morning', 'evening']);
  assert.deepEqual(p.days, [1, 3, 5]);
  assert.deepEqual(p.positionsOff, ['floor']);
  assert.deepEqual(
    p.items.map(i => i.exerciseId),
    [S.ex2, S.ex1],
  );
  assert.equal(p.items[1].id, S.item1, 'the same item');
  assert.deepEqual(p.items[1].dosage, { reps: 12, hold: null, rest: null, sets: null, setRest: null, duration: null, load: null });
  assert.deepEqual([p.items[1].note, p.items[1].slots, p.items[1].days], ['lentement', ['morning'], [1]]);
  assert.equal((await api('PUT', `/programs/${S.prog}`, { slots: [] }, ANA)).body.code, 'program.noSlot');
  assert.equal((await api('PUT', `/programs/${S.prog}`, { days: [9] }, ANA)).body.code, 'program.noDay');
  // The timer saves one item's dosage.
  await ok('PUT', `/programs/${S.prog}/items/${S.item1}`, { dosage: { reps: 8, hold: 6 } }, ANA);
  p = await ok('GET', `/programs/${S.prog}`, null, ANA);
  assert.deepEqual([p.items[1].dosage.reps, p.items[1].dosage.hold], [8, 6]);
  // Another account's exercise cannot be put in a program; another account cannot read it.
  const benBank = (await ok('POST', '/banks', { name: 'Ben' }, BEN)).id;
  const benEx = (await ok('POST', `/banks/${benBank}/exercises`, { name: 'Squat' }, BEN)).id;
  await ok('PUT', `/programs/${S.prog}`, { items: [...p.items, { exerciseId: benEx }] }, ANA);
  assert.equal((await ok('GET', `/programs/${S.prog}`, null, ANA)).items.length, 2);
  assert.equal((await api('GET', `/programs/${S.prog}`, null, BEN)).status, 404);
});

test('check-offs: the latest wins for each item, day and slot, so two devices merge; others are ignored', async () => {
  const day = today(),
    t = n => new Date(Date.now() - n * 60_000).toISOString();
  // The phone, offline, checked morning 10 minutes ago; the computer unchecked it 5 minutes ago and checked evening.
  await ok(
    'POST',
    '/checks',
    {
      ops: [
        { item: S.item1, day, slot: 'morning', done: false, at: t(5) },
        { item: S.item1, day, slot: 'evening', done: true, at: t(5) },
      ],
    },
    ANA,
  );
  const r = await ok(
    'POST',
    '/checks',
    {
      ops: [
        { item: S.item1, day, slot: 'morning', done: true, at: t(10) },
        { item: S.item1, day, slot: 'evening', done: false, at: t(1) },
      ],
    },
    ANA,
  );
  assert.equal(r.saved, 2);
  let p = await ok('GET', `/programs/${S.prog}`, null, ANA);
  const state = () => Object.fromEntries(p.checks.filter(c => c.item === S.item1 && c.day === day).map(c => [c.slot, c.done]));
  assert.deepEqual(state(), { morning: false, evening: false }, 'the older morning check is ignored; the later evening uncheck wins');
  await ok('POST', '/checks', { ops: [{ item: S.item1, day, slot: 'morning', done: true, at: new Date().toISOString() }] }, ANA);
  p = await ok('GET', `/programs/${S.prog}`, null, ANA);
  assert.deepEqual(state(), { morning: true, evening: false });
  // Another account's item, a bad slot or day: ignored.
  const bad = await ok(
    'POST',
    '/checks',
    { ops: [{ item: S.item1, day, slot: 'morning', done: false, at: new Date().toISOString() }] },
    BEN,
  );
  assert.equal(bad.saved, 0);
  assert.equal(
    (
      await ok(
        'POST',
        '/checks',
        {
          ops: [
            { item: S.item1, day: '2026-02-30', slot: 'morning', done: true, at: t(0) },
            { item: S.item1, day, slot: 'night', done: true, at: t(0) },
          ],
        },
        ANA,
      )
    ).saved,
    0,
  );
});

test('loads: in grams on the exercise and the item, a machine ratio, kept with each check-off for the history', async () => {
  // 50 lb on a pulley at 90 %, the program lifts it to 55 lb.
  await ok('PUT', `/exercises/${S.ex1}`, { name: 'Rotation des épaules', position: 'standing', reps: 10, load: 22680, ratio: 90 }, ANA);
  let p = await ok('GET', `/programs/${S.prog}`, null, ANA);
  assert.deepEqual([p.exercises[S.ex1].dosage.load, p.exercises[S.ex1].ratio], [22680, 90]);
  await ok('PUT', `/programs/${S.prog}/items/${S.item1}`, { dosage: { reps: 8, load: 24948 } }, ANA);
  const day = today(),
    yesterday = addDays(day, -1);
  await ok(
    'POST',
    '/checks',
    {
      ops: [
        { item: S.item1, day: yesterday, slot: 'morning', done: true, at: new Date(Date.now() - 86_400_000).toISOString(), load: 22680 },
        { item: S.item1, day, slot: 'evening', done: true, at: new Date().toISOString(), load: 24948 },
      ],
    },
    ANA,
  );
  p = await ok('GET', `/programs/${S.prog}`, null, ANA);
  assert.equal(p.items.find(i => i.id === S.item1).dosage.load, 24948);
  assert.equal(p.checks.find(c => c.item === S.item1 && c.day === day && c.slot === 'evening').load, 24948);
  assert.deepEqual((await ok('GET', `/exercises/${S.ex1}/loads`, null, ANA)).loads, [
    { day, load: 24948 },
    { day: yesterday, load: 22680 },
  ]);
  assert.deepEqual((await ok('GET', `/exercises/${S.ex1}/loads`, null, BEN)).loads, [], 'another account sees none');
  // A box unchecked keeps no load; a bad ratio is none.
  await ok(
    'POST',
    '/checks',
    { ops: [{ item: S.item1, day, slot: 'evening', done: false, at: new Date().toISOString(), load: 24948 }] },
    ANA,
  );
  assert.deepEqual((await ok('GET', `/exercises/${S.ex1}/loads`, null, ANA)).loads, [{ day: yesterday, load: 22680 }]);
  await ok('PUT', `/exercises/${S.ex1}`, { name: 'Rotation des épaules', position: 'standing', reps: 10, hold: 5, ratio: 5000 }, ANA);
  assert.equal((await ok('GET', `/programs/${S.prog}`, null, ANA)).exercises[S.ex1].ratio, null);
});

test('importing a bank file: its exercises, images and program; the same file twice opens the first import', async () => {
  const img = (await ok('POST', '/images', { data: PNG, source: { title: 'Fiche', publisher: 'Physio Exemple' } }, ANA)).id;
  const file = {
    format: 'pep-bank/1',
    origin: 'test-origine',
    bank: { name: 'Genou' },
    program: { name: 'Genou', active: ['k:a'], positionOrder: ['sitting', 'lying'] },
    exercises: [
      { name: 'A', position: 'lying', extKey: 'k:a', images: [img], reps: 10, hold: 5, doseNote: 'Répétitions : 10 · 2×/jour' },
      { name: 'B', position: 'sitting', extKey: 'k:b', images: [] },
    ],
  };
  const r = await ok('POST', '/import', file, ANA);
  assert.ok(r.bank && r.program && !r.existing);
  const p = await ok('GET', `/programs/${r.program}`, null, ANA);
  assert.deepEqual(
    p.items.map(i => [p.exercises[i.exerciseId].extKey, i.active]),
    [
      ['k:a', true],
      ['k:b', false],
    ],
  );
  assert.deepEqual(p.positionOrder.slice(0, 2), ['sitting', 'lying']);
  assert.equal(p.exercises[p.items[0].exerciseId].images[0].source.publisher, 'Physio Exemple');
  const again = await ok('POST', '/import', file, ANA);
  assert.deepEqual(again, { bank: r.bank, program: r.program, existing: true, tagged: 0, missing: {}, pictured: 0 });
  assert.equal((await api('POST', '/import', { format: 'other' }, ANA)).body.code, 'import.badFile');
  assert.equal((await api('POST', '/import', { ...file, origin: 'autre', exercises: [{ name: '' }] }, ANA)).body.code, 'import.badFile');
});

test('deleting: an exercise leaves the programs, a bank takes its exercises, a program its check-offs', async () => {
  await ok('DELETE', `/exercises/${S.ex2}`, null, ANA);
  assert.deepEqual(
    (await ok('GET', `/programs/${S.prog}`, null, ANA)).items.map(i => i.exerciseId),
    [S.ex1],
  );
  await ok('DELETE', `/banks/${S.bank}`, null, ANA);
  const p = await ok('GET', `/programs/${S.prog}`, null, ANA);
  assert.deepEqual([p.items.length, p.checks.length], [0, 0]);
  await ok('DELETE', `/programs/${S.prog}`, null, ANA);
  assert.equal((await api('GET', `/programs/${S.prog}`, null, ANA)).status, 404);
});

test("sharing a bank with a sub-group: its members read it, nobody else; only one's own groups", async () => {
  const opts = await ok('GET', '/share-options', null, ANA);
  assert.deepEqual(
    opts.map(g => [g.id, g.families.map(f => f.id)]),
    [['g-fam', ['f-a']]],
  );
  assert.deepEqual(await ok('GET', '/share-options', null, EVE), []);
  S.sbank = (await ok('POST', '/banks', { name: 'Dos', description: 'Pour le dos' }, ANA)).id;
  S.ext = (await ok('POST', '/images', { data: PNG, source: { title: 'Guide du dos', publisher: 'Clinique Exemple' } }, ANA)).id;
  S.own = (await ok('POST', '/images', { data: SVG, fit: 'contain' }, ANA)).id;
  S.sex = (
    await ok('POST', `/banks/${S.sbank}/exercises`, { name: 'Chat et vache', position: 'floor', reps: 8, images: [S.ext, S.own] }, ANA)
  ).id;
  assert.equal(
    (await api('PUT', `/banks/${S.sbank}`, { shares: [{ kind: 'group', id: 'g-other' }] }, ANA)).body.code,
    'share.notYourGroup',
  );
  assert.equal((await api('PUT', `/banks/${S.sbank}`, { shares: [{ kind: 'family', id: 'f-x' }] }, ANA)).body.code, 'share.notYourGroup');
  assert.equal((await api('PUT', `/banks/${S.sbank}`, { shares: [{ kind: 'nope', id: 'x' }] }, ANA)).body.code, 'share.bad');
  await ok('PUT', `/banks/${S.sbank}`, { shares: [{ kind: 'family', id: 'f-a' }] }, ANA);
  const mine = await ok('GET', `/banks/${S.sbank}`, null, ANA);
  assert.equal(mine.mine, true);
  assert.deepEqual(
    mine.shares.map(x => [x.kind, x.id]),
    [['family', 'f-a']],
  );
  const b = await ok('GET', `/banks/${S.sbank}`, null, BEN);
  assert.equal(b.mine, false);
  assert.equal(b.author, 'Ana');
  assert.deepEqual(
    b.exercises[0].images.map(i => i.source.kind),
    ['external', 'own'],
  );
  assert.equal((await ok('GET', `/exercises/${S.sex}`, null, BEN)).mine, false);
  assert.deepEqual(
    (await ok('GET', '/home', null, BEN)).shared.banks.map(x => x.id),
    [S.sbank],
  );
  // Dan is in the group but not in the sub-group; Eve in neither.
  assert.equal((await api('GET', `/banks/${S.sbank}`, null, DAN)).status, 404);
  assert.equal((await api('GET', `/banks/${S.sbank}`, null, EVE)).status, 404);
  // Readers never change it.
  assert.equal((await api('PUT', `/banks/${S.sbank}`, { name: 'x' }, BEN)).status, 404);
  assert.equal((await api('PUT', `/exercises/${S.sex}`, { name: 'x' }, BEN)).status, 404);
  assert.equal((await api('POST', `/banks/${S.sbank}/exercises`, { name: 'x' }, BEN)).status, 404);
});

test("copying a shared bank: it becomes the reader's, with the author's credit and every image's source", async () => {
  const r = await ok('POST', `/banks/${S.sbank}/copy`, {}, BEN);
  assert.equal(r.program, null);
  const c = await ok('GET', `/banks/${r.bank}`, null, BEN);
  assert.equal(c.mine, true);
  assert.equal(c.name, 'Dos');
  assert.deepEqual(c.attribution, { name: 'Dos', author: 'Ana', official: false });
  const [img] = c.exercises[0].images;
  assert.notEqual(img.id, S.ext, 'the copy has its own images');
  assert.deepEqual([img.source.kind, img.source.title, img.source.publisher], ['external', 'Guide du dos', 'Clinique Exemple']);
  assert.equal(img.rightsConfirmed, false);
  // Ben changes his copy; Ana's bank stays as it was.
  await ok('PUT', `/exercises/${c.exercises[0].id}`, { name: 'Chat et vache, doucement' }, BEN);
  assert.equal((await ok('GET', `/banks/${S.sbank}`, null, ANA)).exercises[0].name, 'Chat et vache');
  // Dan cannot copy what he cannot read.
  assert.equal((await api('POST', `/banks/${S.sbank}/copy`, {}, DAN)).status, 404);
});

test("sharing a program with a group: read without the owner's check-offs, and copied whole", async () => {
  S.sprog = (await ok('POST', '/programs', { name: 'Dos du matin', items: [{ exerciseId: S.sex }] }, ANA)).id;
  const p0 = await ok('GET', `/programs/${S.sprog}`, null, ANA);
  await ok(
    'PUT',
    `/programs/${S.sprog}`,
    {
      slots: ['morning'],
      items: [{ exerciseId: S.sex, dosage: { reps: 12 }, note: 'lentement' }],
      shares: [{ kind: 'group', id: 'g-fam' }],
    },
    ANA,
  );
  await ok(
    'POST',
    '/checks',
    { ops: [{ item: p0.items[0].id, day: today(), slot: 'morning', done: true, at: new Date().toISOString() }] },
    ANA,
  );
  const p = await ok('GET', `/programs/${S.sprog}`, null, DAN);
  assert.equal(p.mine, false);
  assert.deepEqual(p.checks, [], "the owner's check-offs stay hers");
  assert.equal(p.exercises[S.sex].name, 'Chat et vache');
  assert.deepEqual(
    (await ok('GET', '/home', null, DAN)).shared.programs.map(x => x.id),
    [S.sprog],
  );
  assert.equal((await api('GET', `/programs/${S.sprog}`, null, EVE)).status, 404);
  assert.equal((await api('PUT', `/programs/${S.sprog}`, { name: 'x' }, DAN)).status, 404);
  const r = await ok('POST', `/programs/${S.sprog}/copy`, null, DAN);
  const c = await ok('GET', `/programs/${r.program}`, null, DAN);
  assert.equal(c.mine, true);
  assert.deepEqual(c.slots, ['morning']);
  assert.deepEqual([c.items[0].dosage.reps, c.items[0].note], [12, 'lentement']);
  assert.deepEqual(c.attribution, { name: 'Dos du matin', author: 'Ana', official: false });
  assert.equal((await ok('GET', `/banks/${r.bank}`, null, DAN)).name, 'Exercices de « Dos du matin »');
});

test('a Banque Pep: published by an editor only, never with an external image whose rights are not confirmed; read by all', async () => {
  assert.equal((await ok('GET', '/session', null, ANA)).editor, true);
  assert.equal((await ok('GET', '/session', null, BEN)).editor, false);
  const benBank = (await ok('POST', '/banks', { name: 'Ben publie' }, BEN)).id;
  assert.equal((await api('PUT', `/banks/${benBank}`, { official: true }, BEN)).body.code, 'bank.editorsOnly');
  const r = await api('PUT', `/banks/${S.sbank}`, { official: true }, ANA);
  assert.equal(r.body.code, 'bank.rightsNeeded');
  assert.equal((await api('GET', `/banks/${S.sbank}`, null, EVE)).status, 404);
  await ok(
    'PUT',
    `/images/${S.ext}`,
    { source: { kind: 'external', title: 'Guide du dos', publisher: 'Clinique Exemple' }, confirmRights: true },
    ANA,
  );
  assert.equal((await ok('GET', `/banks/${S.sbank}`, null, ANA)).exercises[0].images[0].rightsConfirmed, true);
  await ok('PUT', `/banks/${S.sbank}`, { official: true }, ANA);
  const e = await ok('GET', `/banks/${S.sbank}`, null, EVE);
  assert.deepEqual([e.mine, e.official], [false, true]);
  assert.deepEqual(
    (await ok('GET', '/home', null, EVE)).pepBanks.map(x => x.id),
    [S.sbank],
  );
  assert.deepEqual((await ok('GET', '/home', null, ANA)).pepBanks, [], 'her own banks are listed as hers');
  // Starting it: a copy and a program; the credit names the Banque Pep, not a person; the rights confirmation stays behind.
  const c = await ok('POST', `/banks/${S.sbank}/copy`, { program: true }, EVE);
  assert.ok(c.program);
  const cb = await ok('GET', `/banks/${c.bank}`, null, EVE);
  assert.deepEqual([cb.attribution.official, cb.official, cb.exercises[0].images[0].rightsConfirmed], [true, false, false]);
  // Back to private.
  await ok('PUT', `/banks/${S.sbank}`, { official: false }, ANA);
  assert.equal((await api('GET', `/banks/${S.sbank}`, null, EVE)).status, 404);
});

test("results shown to a group: opt-in, the group's members only, boxes done out of planned", async () => {
  let g = await ok('GET', `/groups?today=${today()}`, null, BEN);
  assert.deepEqual(
    g.map(x => [x.id, x.name, x.sharing, x.people.length]),
    [['g-fam', 'Famille Test', false, 0]],
  );
  assert.deepEqual(await ok('GET', '/groups', null, EVE), []);
  assert.equal((await api('PUT', '/groups/g-fam/results', { share: true }, EVE)).body.code, 'group.notFound');
  assert.equal((await api('PUT', '/groups/g-other/results', { share: true }, ANA)).body.code, 'group.notFound');
  await ok('PUT', '/groups/g-fam/results', { share: true }, ANA);
  g = await ok('GET', `/groups?today=${today()}`, null, BEN);
  const [ana] = g[0].people;
  assert.equal(ana.name, 'Ana');
  assert.equal(ana.me, false);
  assert.equal(ana.days.length, 14);
  const last = ana.days.at(-1);
  assert.equal(last.day, today());
  assert.ok(last.planned >= 1 && last.done >= 1, JSON.stringify(last));
  assert.deepEqual(Object.keys(last).sort(), ['day', 'done', 'planned'], 'nothing else is shown');
  assert.equal((await ok('GET', `/groups?today=${today()}`, null, ANA))[0].sharing, true);
  await ok('PUT', '/groups/g-fam/results', { share: false }, ANA);
  assert.deepEqual((await ok('GET', `/groups?today=${today()}`, null, BEN))[0].people, []);
});

test('the Banques Pep files import as the page does it: original drawings only', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const files = readdirSync('banks').filter(f => f.endsWith('.json'));
  assert.ok(files.length >= 10);
  for (const f of files) {
    const file = JSON.parse(readFileSync(join('banks', f), 'utf8'));
    assert.equal(file.format, 'pep-bank/1');
    assert.match(file.bank.description, /pas un avis médical/, `${f}: the health notice`);
    for (const e of file.exercises) for (const i of e.images) assert.equal(i.source.kind, 'own', `${f}: ${e.name}`);
    // Machine-translated in the 11 other languages.
    assert.equal(file.lang, 'fr');
    for (const x of [file.bank, file.program, ...file.exercises]) assert.equal(Object.keys(x.i18n).length, 11, `${f}: ${x.name}`);
    assert.ok(file.exercises.every(e => e.i18n.en.mt === true && e.i18n.en.name));
    assert.ok(
      file.exercises.every(e => e.tags?.types.length && e.tags.regions.length),
      `${f}: every exercise is tagged`,
    );
  }
  const file = JSON.parse(readFileSync('banks/equilibre.json', 'utf8'));
  const exercises = [];
  for (const e of file.exercises)
    exercises.push({ ...e, images: await Promise.all(e.images.map(async i => (await ok('POST', '/images', i, DAN)).id)) });
  const r = await ok('POST', '/import', { ...file, exercises }, DAN);
  const p = await ok('GET', `/programs/${r.program}`, null, DAN);
  assert.equal(p.items.length, file.exercises.length);
  assert.ok(
    Object.values(p.exercises).every(e => e.images.every(i => i.source.kind === 'own')),
    'saved as own drawings: publishable as is',
  );
  assert.ok(p.items.every(i => i.active));
  // Started by someone else once published: the suggested program comes along (its slots, its exercises chosen at first).
  const body = JSON.parse(readFileSync('banks/poids-du-corps.json', 'utf8'));
  const ex2 = [];
  for (const e of body.exercises)
    ex2.push({ ...e, images: await Promise.all(e.images.map(async i => (await ok('POST', '/images', i, ANA)).id)) });
  const pb = await ok('POST', '/import', { ...body, exercises: ex2 }, ANA);
  await ok('PUT', `/banks/${pb.bank}`, { official: true }, ANA);
  const started = await ok('POST', `/banks/${pb.bank}/copy`, { program: true }, EVE);
  const sp = await ok('GET', `/programs/${started.program}`, null, EVE);
  assert.equal(sp.name, body.program.name);
  assert.deepEqual(sp.slots, ['morning']);
  assert.deepEqual(
    sp.items
      .filter(i => i.active)
      .map(i => sp.exercises[i.exerciseId].extKey)
      .sort(),
    [...body.program.active].sort(),
  );
});

test("bank texts in the reader's language, its owner's too (her forms get the text as written); a copy is made in the reader's language", async () => {
  const EN = { 'accept-language': 'en' };
  const tr = (en, de) => ({ en: { ...en, mt: true }, ...(de ? { de } : {}) });
  const file = {
    format: 'pep-bank/1',
    origin: 'test-traduite',
    lang: 'fr',
    bank: { name: 'Équilibre', description: 'Près du comptoir.', i18n: tr({ name: 'Balance', description: 'Near the counter.' }) },
    exercises: [
      {
        name: 'Sur une jambe',
        description: 'Tenez.',
        doseNote: 'par jambe',
        extKey: 't:1',
        images: [],
        i18n: tr({ name: 'On one leg', description: 'Hold.', doseNote: 'each leg' }, { name: 'Auf einem Bein' }),
      },
    ],
    program: {
      name: 'Équilibre au quotidien',
      description: 'Chaque jour.',
      i18n: tr({ name: 'Daily balance', description: 'Every day.' }),
    },
  };
  const r = await ok('POST', '/import', file, ANA);
  await ok('PUT', `/banks/${r.bank}`, { shares: [{ kind: 'family', id: 'f-a' }] }, ANA);
  await ok('PUT', `/programs/${r.program}`, { shares: [{ kind: 'family', id: 'f-a' }] }, ANA);
  // The owner reads it in her language too, and gets the text as written for her forms; in French, as written.
  const own = (await api('GET', `/banks/${r.bank}`, null, ANA, EN)).body;
  assert.deepEqual([own.name, own.exercises[0].name, own.machine], ['Balance', 'On one leg', true]);
  assert.deepEqual(own.original, { lang: 'fr', texts: { name: 'Équilibre', description: 'Près du comptoir.' } });
  const ownFr = await ok('GET', `/banks/${r.bank}`, null, ANA);
  assert.deepEqual([ownFr.name, ownFr.machine, ownFr.original], ['Équilibre', false, undefined]);
  const ownEx = (await api('GET', `/exercises/${own.exercises[0].id}`, null, ANA, EN)).body;
  assert.deepEqual([ownEx.name, ownEx.original.texts.name, ownEx.original.texts.doseNote], ['On one leg', 'Sur une jambe', 'par jambe']);
  const ownP = (await api('GET', `/programs/${r.program}`, null, ANA, EN)).body;
  assert.deepEqual([ownP.name, ownP.original.texts.name], ['Daily balance', 'Équilibre au quotidien']);
  const ownHome = (await api('GET', '/home', null, ANA, EN)).body;
  assert.ok(ownHome.banks.some(x => x.name === 'Balance') && ownHome.programs.some(x => x.name === 'Daily balance'));
  // Ben reads it in English, marked as a machine translation; in French as written; in German, what exists.
  const b = (await api('GET', `/banks/${r.bank}`, null, BEN, EN)).body;
  assert.deepEqual(
    [b.name, b.description, b.exercises[0].name, b.exercises[0].doseNote, b.machine],
    ['Balance', 'Near the counter.', 'On one leg', 'each leg', true],
  );
  assert.equal((await ok('GET', `/banks/${r.bank}`, null, BEN)).name, 'Équilibre');
  const de = (await api('GET', `/banks/${r.bank}`, null, BEN, { 'accept-language': 'de' })).body;
  assert.deepEqual([de.name, de.exercises[0].name], ['Équilibre', 'Auf einem Bein']);
  const p = (await api('GET', `/programs/${r.program}`, null, BEN, EN)).body;
  assert.deepEqual([p.name, Object.values(p.exercises)[0].name, p.machine], ['Daily balance', 'On one leg', true]);
  const home = (await api('GET', '/home', null, BEN, EN)).body;
  assert.ok(home.shared.banks.some(x => x.name === 'Balance') && home.shared.programs.some(x => x.name === 'Daily balance'));
  const ex = (await api('GET', `/exercises/${b.exercises[0].id}`, null, BEN, EN)).body;
  assert.equal(ex.name, 'On one leg');
  // Ben copies it in English: the copy is his, in English, crediting the English name.
  const c = (await api('POST', `/banks/${r.bank}/copy`, { program: true }, BEN, EN)).body;
  const cb = (await api('GET', `/banks/${c.bank}`, null, BEN, EN)).body;
  assert.deepEqual(
    [cb.mine, cb.name, cb.exercises[0].name, cb.attribution.name, cb.original],
    [true, 'Balance', 'On one leg', 'Balance', undefined],
  );
  assert.equal((await api('GET', `/programs/${c.program}`, null, BEN, EN)).body.name, 'Daily balance');
  // Shared on with Dan, the copy shows the French text again for a French reader (the source joined the translations).
  await ok('PUT', `/banks/${c.bank}`, { shares: [{ kind: 'group', id: 'g-fam' }] }, BEN);
  assert.equal((await ok('GET', `/banks/${c.bank}`, null, DAN)).exercises[0].name, 'Sur une jambe');
  // Ben changes the exercise's text: its translations go, Dan now reads Ben's text.
  await ok('PUT', `/exercises/${cb.exercises[0].id}`, { name: 'On one leg, eyes closed', position: 'standing' }, BEN);
  assert.equal((await ok('GET', `/banks/${c.bank}`, null, DAN)).exercises[0].name, 'On one leg, eyes closed');
  // Changing only the bank's order keeps its translated name.
  await ok('PUT', `/banks/${c.bank}`, { order: [cb.exercises[0].id] }, BEN);
  assert.equal((await ok('GET', `/banks/${c.bank}`, null, DAN)).name, 'Équilibre');
});

test('exercise tags: from a file, kept by edits and copies; importing the file again brings new tags without sending anything else', async () => {
  const file = {
    format: 'pep-bank/1',
    origin: 'test-tags',
    bank: { name: 'Jambes' },
    program: null,
    exercises: [
      {
        name: 'Mini-squat',
        extKey: 'j:1',
        images: [],
        tags: { regions: ['lower'], primary: ['quads', 'glutes'], joints: ['knee'], types: ['strength'], patterns: ['squat', 'dance'] },
      },
      { name: 'Pont', extKey: 'j:2', images: [] },
    ],
  };
  const r = await ok('POST', '/import', file, BEN);
  let b = await ok('GET', `/banks/${r.bank}`, null, BEN);
  assert.deepEqual(b.exercises[0].tags, {
    regions: ['lower'],
    primary: ['quads', 'glutes'],
    secondary: [],
    joints: ['knee'],
    types: ['strength'],
    patterns: ['squat'],
    equipment: [],
  });
  assert.equal(b.exercises[1].tags, null);
  // The editor does not send tags: saving keeps them.
  await ok('PUT', `/exercises/${b.exercises[0].id}`, { name: 'Mini-squat lent', position: 'standing' }, BEN);
  assert.deepEqual((await ok('GET', `/exercises/${b.exercises[0].id}`, null, BEN)).tags.primary, ['quads', 'glutes']);
  // A copy keeps them.
  await ok('PUT', `/banks/${r.bank}`, { shares: [{ kind: 'family', id: 'f-a' }] }, BEN);
  const c = await ok('POST', `/banks/${r.bank}/copy`, {}, ANA);
  assert.deepEqual((await ok('GET', `/banks/${c.bank}`, null, ANA)).exercises[0].tags.joints, ['knee']);
  // The page asks first whether the file was imported (no images sent); a new file is not imported by that question.
  assert.deepEqual(await ok('POST', '/import', { ...file, origin: 'test-tags-new', onlyIfImported: true }, BEN), {
    bank: null,
    program: null,
  });
  assert.equal((await ok('GET', '/home', null, BEN)).banks.filter(x => x.name === 'Jambes').length, 1);
  // The same file again, now with tags on the second exercise: they reach the bank already there, nothing else changes.
  const again = await ok(
    'POST',
    '/import',
    {
      ...file,
      onlyIfImported: true,
      exercises: [
        file.exercises[0],
        {
          ...file.exercises[1],
          name: 'Autre nom',
          tags: { regions: ['lower'], primary: ['glutes'], types: ['strength'], patterns: ['hinge'] },
        },
      ],
    },
    BEN,
  );
  assert.deepEqual([again.bank, again.existing, again.tagged], [r.bank, true, 2]);
  b = await ok('GET', `/banks/${r.bank}`, null, BEN);
  assert.deepEqual([b.exercises[1].name, b.exercises[1].tags.patterns], ['Pont', ['hinge']]);
});

test('pictures drawn once per person: each account chooses whom it sees; importing the file again brings those its exercises lack', async () => {
  // The choice is the account's, kept by Pep: nobody at first, then a woman, then everyone again.
  assert.equal((await ok('GET', '/session', null, BEN)).persona, null);
  await ok('PUT', '/prefs', { persona: 'woman-adult' }, BEN);
  assert.equal((await ok('GET', '/session', null, BEN)).persona, 'woman-adult');
  assert.equal((await ok('GET', '/session', null, EVE)).persona, null);
  assert.equal((await api('PUT', '/prefs', { persona: 'robot' }, BEN)).body.code, 'prefs.bad');
  // The unit of loads: kept apart from the persona.
  await ok('PUT', '/prefs', { unit: 'lb' }, BEN);
  const s2 = await ok('GET', '/session', null, BEN);
  assert.deepEqual([s2.persona, s2.unit], ['woman-adult', 'lb']);
  assert.equal((await api('PUT', '/prefs', { unit: 'stone' }, BEN)).body.code, 'prefs.bad');
  assert.equal((await api('PUT', '/prefs', { persona: 'man-senior' })).status, 401);
  // A file imported before its pictures existed: only the drawing.
  const drawing = { data: SVG, fit: 'contain' };
  const file = {
    format: 'pep-bank/1',
    origin: 'test-pictures',
    bank: { name: 'Dos illustré' },
    program: null,
    exercises: [
      { name: 'Pont', extKey: 'd:1', images: [drawing] },
      { name: 'Sphinx', extKey: 'd:2', images: [drawing] },
    ],
  };
  const up = async (imgs, who) => Promise.all(imgs.map(async i => (await ok('POST', '/images', i, who)).id));
  const r = await ok(
    'POST',
    '/import',
    { ...file, exercises: await Promise.all(file.exercises.map(async e => ({ ...e, images: await up(e.images, BEN) }))) },
    BEN,
  );
  // The same file, now with a woman and a man on the first exercise: asked with the pictures it has, the answer names those lacking.
  const woman = { data: PNG, fit: 'contain', persona: 'woman-adult' },
    man = { data: PNG, fit: 'contain', persona: 'man-senior' };
  const asked = await ok(
    'POST',
    '/import',
    {
      ...file,
      onlyIfImported: true,
      exercises: [
        { ...file.exercises[0], images: [], pictures: ['woman-adult', 'man-senior'] },
        { ...file.exercises[1], images: [], pictures: [] },
      ],
    },
    BEN,
  );
  assert.deepEqual([asked.bank, asked.missing, asked.pictured], [r.bank, { 'd:1': ['woman-adult||', 'man-senior||'] }, 0]);
  const [w, m] = await up([woman, man], BEN);
  // Another account's image, or an image showing nobody, is not taken.
  const [other] = await up([man], EVE),
    [plain] = await up([drawing], BEN);
  const added = await ok(
    'POST',
    '/import',
    { ...file, onlyIfImported: true, exercises: [], addImages: { 'd:1': [other, plain, w, m], 'd:9': [w] } },
    BEN,
  );
  assert.equal(added.pictured, 2);
  const b = await ok('GET', '/banks/' + r.bank, null, BEN);
  assert.deepEqual(
    b.exercises[0].images.map(i => i.persona),
    ['woman-adult', 'man-senior', null],
    'the pictures first, in the file’s order, then the drawing',
  );
  assert.deepEqual(
    b.exercises[1].images.map(i => i.persona),
    [null],
  );
  // Asked again: nothing lacks any more.
  const once = await ok(
    'POST',
    '/import',
    { ...file, onlyIfImported: true, exercises: [{ ...file.exercises[0], images: [], pictures: ['woman-adult', 'man-senior'] }] },
    BEN,
  );
  assert.deepEqual(once.missing, {});
  // A new version of a picture (another hash): named as lacking, then put in the old one's place, which is deleted.
  const hashOf = d =>
    createHash('sha256')
      .update(Buffer.from(d.split(',')[1], 'base64'))
      .digest('hex');
  const same = await ok(
    'POST',
    '/import',
    {
      ...file,
      onlyIfImported: true,
      exercises: [
        {
          ...file.exercises[0],
          images: [],
          pictures: [
            { persona: 'woman-adult', hash: hashOf(PNG) },
            { persona: 'man-senior', hash: hashOf(PNG) },
          ],
        },
      ],
    },
    BEN,
  );
  assert.deepEqual(same.missing, {});
  const woman2 = { data: SVG, fit: 'contain', persona: 'woman-adult' };
  const changed = await ok(
    'POST',
    '/import',
    {
      ...file,
      onlyIfImported: true,
      exercises: [
        {
          ...file.exercises[0],
          images: [],
          pictures: [
            { persona: 'woman-adult', hash: hashOf(SVG) },
            { persona: 'man-senior', hash: hashOf(PNG) },
          ],
        },
      ],
    },
    BEN,
  );
  assert.deepEqual(changed.missing, { 'd:1': ['woman-adult||'] });
  const [w2] = await up([woman2], BEN);
  assert.equal(
    (await ok('POST', '/import', { ...file, onlyIfImported: true, exercises: [], addImages: { 'd:1': [w2] } }, BEN)).pictured,
    1,
  );
  assert.deepEqual(
    (await ok('GET', '/banks/' + r.bank, null, BEN)).exercises[0].images.map(i => [
      i.id === w2 ? 'new' : i.id === w ? 'old' : 'other',
      i.persona,
    ]),
    [
      ['new', 'woman-adult'],
      ['other', 'man-senior'],
      ['other', null],
    ],
  );
  assert.equal((await api('GET', '/images/' + w, null, BEN)).status, 404);
  // A copy keeps whom each picture shows.
  await ok('PUT', '/banks/' + r.bank, { shares: [{ kind: 'family', id: 'f-a' }] }, BEN);
  const copy = await ok('POST', '/banks/' + r.bank + '/copy', {}, ANA);
  assert.deepEqual(
    (await ok('GET', '/banks/' + copy.bank, null, ANA)).exercises[0].images.map(i => i.persona),
    ['woman-adult', 'man-senior', null],
  );
  // The file now draws the first exercise in two steps, on each side: those pictures are sent, the single ones leave.
  const shot = (persona, step, side) => ({
    data:
      'data:image/svg+xml;base64,' +
      Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg"><text>${persona}${step}${side}</text></svg>`).toString('base64'),
    fit: 'contain',
    persona,
    step,
    side,
  });
  const seq = [1, 2].flatMap(side => [1, 2].flatMap(step => [shot('woman-adult', step, side), shot('man-senior', step, side)]));
  const figs = seq.map(i => ({ persona: i.persona, step: i.step, side: i.side, hash: hashOf(i.data) }));
  const q = {
    ...file,
    onlyIfImported: true,
    exercises: [
      { ...file.exercises[0], images: [], pictures: figs },
      { ...file.exercises[1], images: [], pictures: [] },
    ],
  };
  const lacking = await ok('POST', '/import', q, BEN);
  assert.equal(lacking.missing['d:1'].length, 8);
  assert.ok(lacking.missing['d:1'].includes('man-senior|2|1'));
  const ids = await up(seq, BEN);
  assert.equal((await ok('POST', '/import', { ...q, addImages: { 'd:1': ids } }, BEN)).pictured, 8);
  const seen = (await ok('GET', '/banks/' + r.bank, null, BEN)).exercises[0].images;
  assert.deepEqual(
    seen
      .filter(i => i.persona)
      .map(i => `${i.persona}|${i.step}|${i.side}`)
      .sort(),
    seq.map(i => `${i.persona}|${i.step}|${i.side}`).sort(),
  );
  assert.equal(seen.filter(i => !i.persona).length, 1, 'the drawing stays');
  assert.equal((await api('GET', '/images/' + w2, null, BEN)).status, 404, 'the single picture left and was deleted');
  assert.deepEqual((await ok('POST', '/import', q, BEN)).missing, {}, 'asked again: nothing lacks');
  // A copy keeps each picture's step and side.
  const copy2 = await ok('POST', '/banks/' + r.bank + '/copy', {}, ANA);
  assert.ok(
    (await ok('GET', '/banks/' + copy2.bank, null, ANA)).exercises[0].images.some(
      i => i.persona === 'man-senior' && i.step === 2 && i.side === 2,
    ),
  );
  await ok('PUT', '/prefs', { persona: null }, BEN);
  assert.equal((await ok('GET', '/session', null, BEN)).persona, null);
});

test('a whole set of pictures (every persona, step and side) survives a first import, an edit and a second import', async () => {
  const people = ['woman', 'man', 'neutral'].flatMap(g => ['young', 'adult', 'senior'].map(a => `${g}-${a}`));
  const svg = text =>
    'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg"><text>${text}</text></svg>`).toString('base64');
  const set = v =>
    people.flatMap(persona =>
      [1, 2].flatMap(side => [1, 2].map(step => ({ data: svg(`${v}${persona}${step}${side}`), fit: 'contain', persona, step, side }))),
    );
  const up = list => Promise.all(list.map(async i => (await ok('POST', '/images', i, BEN)).id));
  const file = { format: 'pep-bank/1', origin: 'test-whole-set', bank: { name: 'Toutes les images' } };
  const keys = ['w:1', 'w:2', 'w:3'],
    first = await up([...set('a'), { data: svg('drawing'), fit: 'contain' }]);
  const r = await ok(
    'POST',
    '/import',
    { ...file, exercises: keys.map((extKey, i) => ({ name: extKey, extKey, images: i ? [] : first })) },
    BEN,
  );
  const read = async () => (await ok('GET', '/banks/' + r.bank, null, BEN)).exercises;
  const [e] = await read();
  assert.deepEqual(
    e.images.map(i => i.id),
    first,
    'the first import keeps all 37',
  );
  await ok('PUT', '/exercises/' + e.id, { ...e, ...e.dosage, name: 'Autre nom', images: e.images.map(i => i.id) }, BEN);
  assert.equal((await read())[0].images.length, 37, 'so does an edit');
  // More pictures than one query may name (100).
  const addImages = Object.fromEntries(await Promise.all(keys.map(async k => [k, await up(set('b' + k))])));
  assert.equal((await ok('POST', '/import', { ...file, onlyIfImported: true, exercises: [], addImages }, BEN)).pictured, 108);
  assert.deepEqual(
    (await read()).map(x => x.images.length),
    [37, 36, 36],
  );
  // One exercise at a time, as the page does: its other version is told by its hash, and the other exercises are left alone.
  const hashOf = data =>
    createHash('sha256')
      .update(Buffer.from(data.split(',')[1], 'base64'))
      .digest('hex');
  const one = v => ({
    ...file,
    onlyIfImported: true,
    exercises: [{ name: 'w:2', extKey: 'w:2', images: [], pictures: set(v).map(({ data, ...i }) => ({ ...i, hash: hashOf(data) })) }],
  });
  assert.deepEqual((await ok('POST', '/import', one('bw:2'), BEN)).missing, {}, 'the same version');
  assert.deepEqual(Object.keys((await ok('POST', '/import', one('c'), BEN)).missing), ['w:2']);
  const sent = { ...one('c'), addImages: { 'w:2': await up(set('c')) } };
  assert.equal((await ok('POST', '/import', sent, BEN)).pictured, 36);
  assert.equal((await ok('POST', '/import', sent, BEN)).pictured, 36, 'sent twice (a lost answer): no harm');
  assert.deepEqual((await ok('POST', '/import', one('c'), BEN)).missing, {});
  assert.deepEqual(
    (await read()).map(x => x.images.length),
    [37, 36, 36],
  );
});

test('whom a picture shows is chosen in the editor, and importing the bank again leaves that choice alone', async () => {
  const svg = text =>
    'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg"><text>${text}</text></svg>`).toString('base64');
  const up = async i => (await ok('POST', '/images', { fit: 'contain', ...i }, BEN)).id;
  const mine = await up({ data: svg('my own photo') }),
    woman = await up({ data: svg('woman'), persona: 'woman-adult' });
  const file = { format: 'pep-bank/1', origin: 'test-by-hand', bank: { name: 'Mes images' } };
  const r = await ok('POST', '/import', { ...file, exercises: [{ name: 'E', extKey: 'e:1', images: [mine, woman] }] }, BEN);
  const seen = async () => (await ok('GET', '/banks/' + r.bank, null, BEN)).exercises[0].images.map(i => [i.id, i.persona, i.step, i.side]);
  const own = { fit: 'contain', source: { kind: 'own' } };
  await ok('PUT', '/images/' + mine, { ...own, persona: 'man-adult', step: 2, side: 1 }, BEN);
  await ok('PUT', '/images/' + mine, own, BEN);
  assert.deepEqual((await seen())[0], [mine, 'man-adult', 2, 1], 'left out, it is kept');
  assert.equal((await api('PUT', '/images/' + mine, { ...own, persona: 'robot' }, BEN)).status, 400);
  assert.equal((await api('PUT', '/images/' + mine, { ...own, persona: null }, ANA)).status, 404, 'the owner only');
  await ok('PUT', '/images/' + mine, { ...own, persona: 'man-adult' }, BEN);
  // Sent back as it was, a picture of the file is still the file's.
  await ok('PUT', '/images/' + woman, { ...own, persona: 'woman-adult', step: null, side: null }, BEN);
  const ask = pictures => ({ ...file, onlyIfImported: true, exercises: [{ name: 'E', extKey: 'e:1', images: [], pictures }] });
  // The file has another man-adult: the owner's stays, and the file's is not asked for, nor taken if sent.
  const both = ask([
    { persona: 'man-adult', hash: 'a'.repeat(64) },
    { persona: 'woman-adult', hash: 'b'.repeat(64) },
  ]);
  assert.deepEqual((await ok('POST', '/import', both, BEN)).missing, { 'e:1': ['woman-adult||'] });
  const man2 = await up({ data: svg('man 2'), persona: 'man-adult' }),
    woman2 = await up({ data: svg('woman 2'), persona: 'woman-adult' });
  assert.equal((await ok('POST', '/import', { ...both, addImages: { 'e:1': [man2, woman2] } }, BEN)).pictured, 1);
  assert.deepEqual(await seen(), [
    [mine, 'man-adult', null, null],
    [woman2, 'woman-adult', null, null],
  ]);
  // The file no longer has one: the owner's stays too.
  await ok('POST', '/import', { ...ask([{ persona: 'woman-adult', hash: null }]), addImages: {} }, BEN);
  assert.equal((await seen()).length, 2);
  // Nobody any more: no step either.
  await ok('PUT', '/images/' + mine, { ...own, persona: null, step: 2, side: 1 }, BEN);
  assert.deepEqual((await seen())[0], [mine, null, null, null]);
});

test('reminders: a device turns them on with its subscription, renews and turns them off; nobody else sees them', async () => {
  // A browser's subscription to a push service (made-up endpoint, real keys).
  const pair = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const keys = {
    p256dh: Buffer.from(await crypto.subtle.exportKey('raw', pair.publicKey)).toString('base64url'),
    auth: Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url'),
  };
  const subscription = { endpoint: 'https://fcm.googleapis.com/fcm/send/test-ana-1', keys };
  assert.equal((await api('POST', '/reminders/status', {})).status, 401);
  const before = await ok('POST', '/reminders/status', {}, ANA);
  assert.deepEqual([before.available, before.publicKey, before.device, before.reminders], [true, vapid.publicKey, null, []]);
  // Refused: a server that is not a push service, an unknown timezone.
  assert.equal(
    (await api('PUT', '/reminders', { subscription: { ...subscription, endpoint: 'https://example.test/x' }, tz: 'America/Toronto' }, ANA))
      .body.code,
    'reminder.badSubscription',
  );
  assert.equal((await api('PUT', '/reminders', { subscription, tz: 'Mars/Olympus' }, ANA)).body.code, 'reminder.badTimezone');
  await ok('PUT', '/reminders', { subscription, tz: 'America/Toronto', lang: 'fr' }, ANA);
  // The first device of an account without reminders gets one: every day at 18:00, all programs.
  const on = await ok('POST', '/reminders/status', { endpoint: subscription.endpoint }, ANA);
  assert.deepEqual(on.device, { tz: 'America/Toronto' });
  assert.deepEqual(
    on.reminders.map(r => [r.time, r.days, r.program]),
    [['18:00', [0, 1, 2, 3, 4, 5, 6], null]],
  );
  // Another account does not see this device's settings, nor turns them off.
  assert.equal((await ok('POST', '/reminders/status', { endpoint: subscription.endpoint }, BEN)).device, null);
  await ok('POST', '/reminders/off', { endpoint: subscription.endpoint }, BEN);
  assert.ok((await ok('POST', '/reminders/status', { endpoint: subscription.endpoint }, ANA)).device);
  // The browser renews its subscription: the device follows.
  const renewed = { ...subscription, endpoint: 'https://fcm.googleapis.com/fcm/send/test-ana-2' };
  await ok('POST', '/reminders/renew', { oldEndpoint: subscription.endpoint, subscription: renewed }, ANA);
  assert.equal((await ok('POST', '/reminders/status', { endpoint: subscription.endpoint }, ANA)).device, null);
  assert.ok((await ok('POST', '/reminders/status', { endpoint: renewed.endpoint }, ANA)).device);
  assert.equal(
    (await api('POST', '/reminders/renew', { oldEndpoint: 'https://fcm.googleapis.com/fcm/send/none', subscription: renewed }, ANA)).status,
    404,
  );
  // A test reminder to a device without reminders is refused (none is sent: no network in the tests).
  assert.equal((await api('POST', '/reminders/test', { endpoint: subscription.endpoint }, ANA)).body.code, 'reminder.notFound');
  // Turned on again: no second first reminder.
  await ok('PUT', '/reminders', { subscription: renewed, tz: 'America/Toronto', lang: 'fr' }, ANA);
  assert.equal((await ok('POST', '/reminders/status', {}, ANA)).reminders.length, 1);
  await ok('POST', '/reminders/off', { endpoint: renewed.endpoint }, ANA);
  assert.equal((await ok('POST', '/reminders/status', { endpoint: renewed.endpoint }, ANA)).device, null);
});

test('reminders: the account’s list, each with a quarter-hour time, days and its own program; nobody else changes them', async () => {
  const mine = await ok('POST', '/programs', { name: 'Rappels test' }, EVE);
  const others = await ok('POST', '/programs', { name: 'Pas à Eve' }, DAN);
  const a = await ok('POST', '/reminders/rules', {}, EVE);
  assert.deepEqual([a.time, a.days, a.program], ['18:00', [0, 1, 2, 3, 4, 5, 6], null]);
  // 7:05 becomes 7:00; weekdays; one program.
  const b = await ok('POST', '/reminders/rules', { time: '07:05', days: [1, 2, 3, 4, 5], program: mine.id }, EVE);
  assert.deepEqual([b.time, b.days, b.program], ['07:00', [1, 2, 3, 4, 5], mine.id]);
  const st = await ok('POST', '/reminders/status', {}, EVE);
  assert.deepEqual(
    st.reminders.map(r => r.time),
    ['07:00', '18:00'],
    'by time',
  );
  assert.ok(st.programs.some(p => p.id === mine.id && p.name === 'Rappels test'));
  assert.ok(!st.programs.some(p => p.id === others.id), 'only her own programs');
  // Refused: no day, a bad time, someone else's program.
  for (const [body, code] of [
    [{ days: [] }, 'reminder.noDay'],
    [{ time: '25:00' }, 'reminder.badTime'],
    [{ program: others.id }, 'reminder.badProgram'],
  ])
    assert.equal((await api('PUT', `/reminders/rules/${a.id}`, body, EVE)).body.code, code);
  const c = await ok('PUT', `/reminders/rules/${a.id}`, { time: '16:42', days: [0, 6] }, EVE);
  assert.deepEqual([c.time, c.days, c.program], ['16:45', [0, 6], null]);
  assert.equal((await ok('PUT', `/reminders/rules/${b.id}`, { program: null }, EVE)).program, null);
  // Someone else: not found.
  assert.equal((await api('PUT', `/reminders/rules/${a.id}`, { time: '09:00' }, DAN)).status, 404);
  assert.equal((await api('DELETE', `/reminders/rules/${a.id}`, null, DAN)).status, 404);
  assert.deepEqual((await ok('POST', '/reminders/status', {}, DAN)).reminders, []);
  await ok('DELETE', `/reminders/rules/${a.id}`, null, EVE);
  // Deleting a program deletes the reminders about it.
  await ok('PUT', `/reminders/rules/${b.id}`, { program: mine.id }, EVE);
  await ok('DELETE', `/programs/${mine.id}`, null, EVE);
  assert.deepEqual((await ok('POST', '/reminders/status', {}, EVE)).reminders, []);
});

test('passkeys: the app’s router lets their routes through, signing in without a session and adding only with one', async () => {
  // Passkeys work on localhost, not on an IP address.
  const post = (path, body = {}) =>
    fetch(BASE.replace('127.0.0.1', 'localhost') + '/api/' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
  const start = await post('auth/passkey-start');
  assert.equal(start.status, 200);
  const asked = await start.json();
  assert.deepEqual([asked.rpId, asked.allowCredentials, asked.userVerification], ['localhost', [], 'required']);
  assert.equal((await post('auth/passkey', { response: {} })).status, 400);
  assert.equal((await post('account/passkeys/options')).status, 401);
});
