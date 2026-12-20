// Pep's migrations on an empty SQLite database, in order: the tables, their checks and what deleting removes.
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readdirSync, readFileSync } from 'node:fs';

const DIR = new URL('../migrations/', import.meta.url);
const files = readdirSync(DIR).filter(f => f.endsWith('.sql')).sort();
const fresh = (): DatabaseSync => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const f of files) db.exec(readFileSync(new URL(f, DIR), 'utf8'));
  return db;
};
const T = "'2026-12-20T00:00:00Z'";

test('the tables, with the rights confirmation placeholder on images, shares and copies', () => {
  const db = fresh();
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all().map(r => r.name);
  assert.deepEqual(tables, ['banks', 'checks', 'exercise_images', 'exercises', 'images', 'program_items', 'programs', 'push_subscriptions', 'result_shares', 'shares']);
  const prog = db.prepare('PRAGMA table_info(programs)').all().map(r => r.name);
  for (const c of ['parent', 'attribution']) assert.ok(prog.includes(c), c);
  assert.throws(() => db.exec(`INSERT INTO shares (item_kind, item_id, kind, target, group_id, created) VALUES ('bank','b','everyone','x','g',${T})`), /CHECK/);
  const cols = db.prepare('PRAGMA table_info(images)').all().map(r => r.name);
  for (const c of ['source_kind', 'source_title', 'source_publisher', 'source_url', 'source_note', 'public_rights_confirmed_by', 'public_rights_confirmed_at']) assert.ok(cols.includes(c), c);
});

test('checks refuse what is not a position, a slot or a visibility', () => {
  const db = fresh();
  assert.throws(() => db.exec(`INSERT INTO banks (id, owner, name, visibility, created, updated) VALUES ('b','a','B','everyone',${T},${T})`), /CHECK/);
  db.exec(`INSERT INTO banks (id, owner, name, created, updated) VALUES ('b','a','B',${T},${T})`);
  assert.throws(() => db.exec(`INSERT INTO exercises (id, bank_id, name, position, created, updated) VALUES ('e','b','E','upside-down',${T},${T})`), /CHECK/);
  db.exec(`INSERT INTO exercises (id, bank_id, name, created, updated) VALUES ('e','b','E',${T},${T})`);
  db.exec(`INSERT INTO programs (id, owner, name, created, updated) VALUES ('p','a','P',${T},${T}); INSERT INTO program_items (id, program_id, exercise_id) VALUES ('i','p','e')`);
  assert.throws(() => db.exec(`INSERT INTO checks (account, item_id, day, slot, done, at) VALUES ('a','i','2026-12-20','night',1,${T})`), /CHECK/);
  assert.throws(() => db.exec(`INSERT INTO program_items (id, program_id, exercise_id) VALUES ('i2','p','e')`), /UNIQUE/, 'an exercise once per program');
});

test('deleting a bank removes its exercises, their place in programs and their check-offs; the program stays', () => {
  const db = fresh();
  db.exec(`INSERT INTO banks (id, owner, name, created, updated) VALUES ('b','a','B',${T},${T});
    INSERT INTO exercises (id, bank_id, name, created, updated) VALUES ('e','b','E',${T},${T});
    INSERT INTO images (id, owner, type, data, created) VALUES ('img','a','image/png',x'89504e47',${T});
    INSERT INTO exercise_images (exercise_id, image_id) VALUES ('e','img');
    INSERT INTO programs (id, owner, name, created, updated) VALUES ('p','a','P',${T},${T});
    INSERT INTO program_items (id, program_id, exercise_id) VALUES ('i','p','e');
    INSERT INTO checks (account, item_id, day, slot, done, at) VALUES ('a','i','2026-12-20','morning',1,${T});`);
  db.exec(`DELETE FROM banks WHERE id='b'`);
  const n = (t: string) => db.prepare(`SELECT COUNT(*) n FROM ${t}`).get()!.n;
  assert.deepEqual([n('exercises'), n('exercise_images'), n('program_items'), n('checks'), n('programs'), n('images')], [0, 0, 0, 0, 1, 1]);
});

test('a device with reminders: one row per push subscription, times within the day', () => {
  const db = fresh();
  const add = (endpoint: string, morning = 480) => db.exec(`INSERT INTO push_subscriptions (endpoint, account, p256dh, auth, tz, morning, created, updated)
    VALUES ('${endpoint}','a','k','s','America/Toronto',${morning},${T},${T})`);
  add('https://push.example/1');
  assert.throws(() => add('https://push.example/1'), /UNIQUE|PRIMARY/);
  assert.throws(() => add('https://push.example/2', 1440), /CHECK/);
  const r = db.prepare('SELECT noon, evening, lang, sent_morning FROM push_subscriptions').get()!;
  assert.deepEqual({ ...r }, { noon: 720, evening: 1080, lang: 'fr', sent_morning: null });
});
