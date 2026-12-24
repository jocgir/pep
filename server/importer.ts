// Importing a bank file (format pep-bank/1): a bank, its exercises and, if the file has one, a program of them.
// The page sends the file's images first, one by one (POST /api/images, each with its source), and replaces them by
// their ids; so this request stays small. A file whose `origin` the account already imported is not imported twice:
// the answer names the bank already there. Importing it again brings the file's tags to the exercises already there
// (matched by their key in the file): that is how tags reach a bank imported before they existed. So do its pictures drawn
// once per person (a woman, a man; each maybe a step, a side): asked first with those each exercise has in the file and their hashes
// (`pictures`), the answer says which the exercises lack or have in another version (`missing`); the page sends those
// pictures, then their ids (`addImages`): a new version takes the old one's place, a missing one goes first, and one
// the file no longer has leaves (morePictures). Nothing else changes.
import type { Imported } from '../shared/api.ts';
import { json, fail, clip, rid, placeholders } from './util.ts';
import { needAccount } from './account.ts';
import { insertBank, exerciseStmts, LIMITS } from './library.ts';
import { insertProgram } from './programs.ts';
import type { Body, Env } from './types.ts';
import { langOf, readI18n } from './translations.ts';
import { readTags } from '../shared/tags.ts';
import { isPersona, pictureKey } from '../shared/rules.ts';

/** POST /api/import */
export async function importBank(env: Env, req: Request, b: Body): Promise<Response> {
  const owner = await needAccount(env, req);
  if (b.format !== 'pep-bank/1' || !b.bank || typeof b.bank !== 'object' || !Array.isArray(b.exercises)) fail(400, 'import.badFile');
  const origin = clip(b.origin, 120);
  if (origin) {
    const had = await env.DB.prepare('SELECT id FROM banks WHERE owner=? AND origin=?').bind(owner, origin).first<string>('id');
    if (had) {
      const program = await env.DB.prepare('SELECT id FROM programs WHERE owner=? AND origin=? ORDER BY created LIMIT 1')
        .bind(owner, origin)
        .first<string>('id');
      const tagged = Array.isArray(b.exercises)
        ? (b.exercises as Body[]).flatMap(e => {
            const key = clip(e?.extKey, 80),
              tags = readTags(e?.tags);
            return key && tags
              ? [env.DB.prepare('UPDATE exercises SET tags=? WHERE bank_id=? AND ext_key=?').bind(JSON.stringify(tags), had, key)]
              : [];
          })
        : [];
      const changed = tagged.length ? (await env.DB.batch(tagged)).reduce((n, r) => n + (r.meta.changes ?? 0), 0) : 0;
      const { missing, pictured } = await morePictures(env, owner, had, b);
      return json({ bank: had, program: program ?? null, existing: true, tagged: changed, missing, pictured } satisfies Imported);
    }
  }
  // The page asks first, without the images, whether the file was imported already.
  if (b.onlyIfImported === true) return json({ bank: null, program: null } satisfies Imported);
  const bankIn = b.bank as Body;
  const exercises = (b.exercises as unknown[]).slice(0, LIMITS.exercisesPerBank).map(x => (x && typeof x === 'object' ? x : {}) as Body);
  // Check every exercise before writing anything.
  for (const e of exercises) if (!clip(e.name, 160)) fail(400, 'import.badFile');
  // Its texts' language (French unless the file says), and their translations.
  const lang = langOf(b.lang) ?? 'fr';
  const bank = await insertBank(
    env,
    owner,
    {
      name: clip(bankIn.name, 120) || fail(400, 'import.badFile'),
      description: clip(bankIn.description, 2000),
      lang,
      i18n: readI18n('bank', bankIn.i18n, lang),
    },
    origin,
  );
  const ids: string[] = [],
    stmts: D1PreparedStatement[] = [];
  for (const [i, e] of exercises.entries()) {
    const id = rid();
    ids.push(id);
    // Images already sent are ids; anything else is ignored here.
    stmts.push(
      ...(await exerciseStmts(
        env,
        owner,
        id,
        bank,
        { ...e, images: Array.isArray(e.images) ? e.images.filter(x => typeof x === 'string') : [] },
        i,
      )),
    );
  }
  try {
    await env.DB.batch(stmts);
  } catch (err) {
    await env.DB.prepare('DELETE FROM banks WHERE id=?').bind(bank).run();
    throw err;
  }
  let program: string | null = null;
  if (b.program && typeof b.program === 'object') {
    const p = b.program as Body;
    // The exercises chosen at first: by their key in the file; without a list, all of them.
    const active = Array.isArray(p.active) ? new Set(p.active.map(String)) : null;
    const items = exercises.map((e, i) => ({ exerciseId: ids[i], active: !active || active.has(String(e.extKey ?? '')) }));
    program = await insertProgram(env, owner, { ...p, name: clip(p.name, 120) || clip(bankIn.name, 120), items }, origin, undefined, {
      lang,
      i18n: readI18n('program', p.i18n, lang),
    });
  }
  return json({ bank, program } satisfies Imported);
}

/** The SHA-256 of some bytes, in hex: how a picture of a file is told from the one already there. */
export async function sha256(bytes: Uint8Array): Promise<string> {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
}
/** What a file says of an exercise's pictures drawn once per person: each one's key (whom, step, side) and hash when given. */
const wanted = (raw: unknown): { key: string; hash: string | null }[] =>
  (Array.isArray(raw) ? raw : []).flatMap(x => {
    const o = (x && typeof x === 'object' ? x : { persona: x }) as Body;
    return isPersona(o.persona)
      ? [{ key: pictureKey(o), hash: typeof o.hash === 'string' && /^[0-9a-f]{64}$/.test(o.hash) ? o.hash : null }]
      : [];
  });

/** A list in parts of `size` at most. */
const slices = <T>(all: T[], size: number): T[][] =>
  Array.from({ length: Math.ceil(all.length / size) }, (_, i) => all.slice(i * size, (i + 1) * size));

/** The hashes of some pictures, by id. */
async function hashesOf(env: Env, ids: string[]): Promise<Map<string, string>> {
  const hashes = new Map<string, string>();
  for (const part of slices(ids, 9))
    for (const r of (
      await env.DB.prepare(`SELECT id, data FROM images WHERE id IN (${placeholders(part.length)})`)
        .bind(...part)
        .all<{ id: string; data: ArrayBuffer | number[] }>()
    ).results)
      hashes.set(r.id, await sha256(new Uint8Array(r.data)));
  return hashes;
}

/** A bank imported already, and its exercises' pictures drawn once per person (a woman, a man; maybe a step of a
 *  sequence, a side). Asked with each exercise's `pictures` (each picture's persona, step, side and hash), the answer names
 *  those its exercises lack or have in another version (`missing`, by their key). Then sent the ids of those pictures
 *  (`addImages`: exercise key → image ids of the account), with the same `pictures`: a new version takes the old one's
 *  place, a picture the exercise lacked goes before the others, and a picture of that kind the file no longer has
 *  leaves the exercise; one the owner labelled in the editor is left alone. A picture left out is deleted if nothing else shows it. */
async function morePictures(
  env: Env,
  owner: string,
  bank: string,
  b: Body,
): Promise<{ missing: Record<string, string[]>; pictured: number }> {
  // Only the exercises the request names: a bank's pictures weigh megabytes, and reading them all is more than a Worker may do.
  const named = new Set([
    ...(b.exercises as Body[]).map(e => clip(e?.extKey, 80)),
    ...(b.addImages && typeof b.addImages === 'object' ? Object.keys(b.addImages) : []),
  ]);
  const byKey = new Map<string, { id: string; has: Map<string, string>; mine: Set<string>; first: number }>();
  for (const part of slices([...named].filter(Boolean), 90)) {
    const rows = (
      await env.DB.prepare(`SELECT e.id, e.ext_key, i.id image, i.persona, i.step, i.side, i.by_hand, x.pos
      FROM exercises e LEFT JOIN exercise_images x ON x.exercise_id=e.id LEFT JOIN images i ON i.id=x.image_id
      WHERE e.bank_id=? AND e.ext_key IN (${placeholders(part.length)})`)
        .bind(bank, ...part)
        .all<{
          id: string;
          ext_key: string;
          image: string | null;
          persona: string | null;
          step: number | null;
          side: number | null;
          by_hand: number | null;
          pos: number | null;
        }>()
    ).results;
    for (const r of rows) {
      const x = byKey.get(r.ext_key) ?? { id: r.id, has: new Map(), mine: new Set(), first: 0 };
      // One the owner labelled in the editor stays, and the file's own is not sent.
      if (isPersona(r.persona) && r.image) r.by_hand ? x.mine.add(pictureKey(r)) : x.has.set(pictureKey(r), r.image);
      if (r.pos !== null) x.first = Math.min(x.first, r.pos);
      byKey.set(r.ext_key, x);
    }
  }
  const files = new Map<string, { key: string; hash: string | null }[]>();
  for (const e of b.exercises as Body[]) {
    const key = clip(e?.extKey, 80);
    if (key && byKey.has(key) && Array.isArray(e?.pictures)) files.set(key, wanted(e.pictures));
  }
  // Only asked: compare the pictures, whose bytes are read a few at a time. Once they are sent, there is nothing to compare.
  if (!b.addImages || typeof b.addImages !== 'object') {
    const missing: Record<string, string[]> = {};
    for (const [key, want] of files) {
      const { has, mine } = byKey.get(key)!;
      const hashes = await hashesOf(env, [...new Set(want.flatMap(w => (w.hash ? (has.get(w.key) ?? []) : [])))]);
      const lack = want
        .filter(w => !mine.has(w.key) && (!has.has(w.key) || (w.hash && w.hash !== hashes.get(has.get(w.key)!))))
        .map(w => w.key);
      if (lack.length) missing[key] = [...new Set(lack)];
    }
    return { missing, pictured: 0 };
  }
  let pictured = 0;
  const stmts: D1PreparedStatement[] = [],
    dropped: string[] = [];
  const adds = Object.entries(b.addImages as Record<string, unknown>).flatMap(([key, ids]) =>
    byKey.has(key) && Array.isArray(ids)
      ? [{ key, ids: ids.filter((v): v is string => typeof v === 'string').slice(0, LIMITS.imagesPerExercise) }]
      : [],
  );
  // Read together: a bank brings hundreds of pictures, and a request may make only so many queries.
  const sent = new Map<string, { persona: string | null; step: number | null; side: number | null }>();
  const all = [...new Set(adds.flatMap(a => a.ids))];
  for (let i = 0; i < all.length; i += 90) {
    const part = all.slice(i, i + 90);
    for (const r of (
      await env.DB.prepare(`SELECT id, persona, step, side FROM images WHERE owner=? AND id IN (${placeholders(part.length)})`)
        .bind(owner, ...part)
        .all<{ id: string; persona: string | null; step: number | null; side: number | null }>()
    ).results)
      sent.set(r.id, r);
  }
  for (const { key, ids } of adds) {
    const x = byKey.get(key)!;
    const take: string[] = [],
      done = new Set<string>();
    for (const id of ids) {
      const r = sent.get(id);
      if (!r || !isPersona(r.persona)) continue;
      const k = pictureKey(r);
      if (done.has(k) || x.mine.has(k)) continue;
      done.add(k);
      const had = x.has.get(k);
      if (had) {
        // In its place.
        stmts.push(env.DB.prepare('UPDATE exercise_images SET image_id=? WHERE exercise_id=? AND image_id=?').bind(id, x.id, had));
        dropped.push(had);
      } else take.push(id);
      x.has.set(k, id);
      pictured++;
    }
    // In the file's order, before the pictures already there.
    take.forEach((id, i) =>
      stmts.push(
        env.DB.prepare('INSERT OR IGNORE INTO exercise_images (exercise_id, image_id, pos) VALUES (?,?,?)').bind(
          x.id,
          id,
          x.first - take.length + i,
        ),
      ),
    );
    x.first -= take.length;
  }
  // The pictures drawn once per person that the file no longer has (a single picture that became a sequence…).
  for (const [key, want] of files) {
    const x = byKey.get(key)!,
      keep = new Set(want.map(w => w.key));
    if (!keep.size) continue;
    for (const [k, had] of x.has)
      if (!keep.has(k)) {
        stmts.push(env.DB.prepare('DELETE FROM exercise_images WHERE exercise_id=? AND image_id=?').bind(x.id, had));
        dropped.push(had);
      }
  }
  for (const id of dropped)
    stmts.push(
      env.DB.prepare('DELETE FROM images WHERE id=? AND owner=? AND NOT EXISTS (SELECT 1 FROM exercise_images WHERE image_id=?)').bind(
        id,
        owner,
        id,
      ),
    );
  if (stmts.length) await env.DB.batch(stmts);
  return { missing: {}, pictured };
}
