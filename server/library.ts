// The library: banks of exercises, their exercises and their images. A bank, its exercises and their images are
// changed by the account that made them only. They are read by it, by the members of the groups it shares the bank
// with, and by everyone signed in for a « Banque Pep » (server/sharing.ts); readers may copy them (server/copies.ts).
//
// Images are sent one by one (POST /api/images, a data URL with its source) and then named by id in an exercise.
// Each carries its source (own work, or a document's title, publisher and address), shown under it everywhere.
// An image is served by its random id, without a session (like the accounts' images): the id cannot be guessed and
// is never reused, so its address is cached for good. SVG drawings are served with a policy that runs nothing.
import type { BankSummary, BankView, ExerciseView, HomeView, ImageSource, ImageView } from '../shared/api.ts';
import type { Lang } from 'descaps-common';
import { locale } from 'descaps-common/i18n';
import { POSITIONS, isPosition, isPersona, readStep, readSide, readDosage, readRatio, type Dosage } from '../shared/rules.ts';
import { json, fail, clip, rid, now, safeUrl, placeholders, parseJson } from './util.ts';
import { needAccount, isEditor } from './account.ts';
import { reach, readBank as readableBank, accessOf, chosenShares, shareStmts, unshareStmt, sharedLists } from './sharing.ts';
import type { BankRow, Body, Env, ExerciseRow, ImageRow } from './types.ts';
import { localize, originalOf, readI18n, textsChanged } from './translations.ts';
import { readTags } from '../shared/tags.ts';

/** Limits: enough for any real use, small enough to keep one account from filling the database. */
/** imagesPerExercise: one picture for each persona, step and side (9 × 3 × 2), and a few others; under D1's 100 parameters. */
export const LIMITS = { banks: 100, exercisesPerBank: 300, images: 2000, imagesPerExercise: 60, imageBytes: 400_000 };
export const IMAGE_BASE = '/api/images';
export const imageUrl = (id: string): string => `${IMAGE_BASE}/${id}`;

// ---------- Images ----------

const TYPES: [string, (b: Uint8Array) => boolean][] = [
  ['image/jpeg', b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['image/png', b => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47],
  ['image/webp', b => String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP'],
  ['image/gif', b => String.fromCharCode(...b.slice(0, 4)) === 'GIF8'],
  ['image/svg+xml', b => /^\s*(<\?xml[^>]*>\s*)?<svg[\s>]/.test(new TextDecoder().decode(b.slice(0, 200)))],
];
/** The type of an image, from its bytes, or null. */
export const imageType = (b: Uint8Array): string | null => TYPES.find(([, is]) => is(b))?.[0] ?? null;

/** The source of an image from untrusted input: external when it names a document, a publisher or an address. */
export function readSource(raw: unknown): ImageSource {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const s: ImageSource = {
    kind: 'own',
    title: clip(o.title, 300),
    publisher: clip(o.publisher, 200),
    url: safeUrl(o.url),
    note: clip(o.note, 300),
  };
  if (o.kind === 'external' || s.title || s.publisher || s.url) s.kind = 'external';
  return s;
}
const sourceOf = (r: ImageRow): ImageSource => ({
  kind: r.source_kind === 'external' ? 'external' : 'own',
  title: r.source_title,
  publisher: r.source_publisher,
  url: r.source_url,
  note: r.source_note,
});
const imageView = (r: ImageRow): ImageView => ({
  id: r.id,
  url: imageUrl(r.id),
  fit: r.fit === 'contain' ? 'contain' : 'cover',
  source: sourceOf(r),
  rightsConfirmed: !!r.public_rights_confirmed_at,
  persona: isPersona(r.persona) ? r.persona : null,
  step: isPersona(r.persona) ? readStep(r.step) : null,
  side: isPersona(r.persona) ? readSide(r.side) : null,
});

/** POST /api/images: { data: a data URL, fit?, source?, persona?, step?, side? } → { id }. The type is read from the bytes. */
export async function createImage(env: Env, req: Request, b: Body): Promise<Response> {
  const owner = await needAccount(env, req);
  return json({ id: await saveImage(env, owner, b) });
}
export async function saveImage(env: Env, owner: string, b: Body): Promise<string> {
  const m = typeof b.data === 'string' ? b.data.match(/^data:[\w/+.-]+;base64,([A-Za-z0-9+/=\s]+)$/) : null;
  if (!m) fail(400, 'image.badType');
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(m[1]!.replace(/\s/g, '')), c => c.charCodeAt(0));
  } catch {
    fail(400, 'image.badType');
  }
  if (!bytes.length) fail(400, 'image.badType');
  if (bytes.length > LIMITS.imageBytes) fail(413, 'image.tooBig');
  const type = imageType(bytes) || fail(400, 'image.badType');
  const n = await env.DB.prepare('SELECT COUNT(*) n FROM images WHERE owner=?').bind(owner).first<number>('n');
  if ((n ?? 0) >= LIMITS.images) fail(403, 'image.tooMany', { max: LIMITS.images });
  const s = readSource(b.source),
    id = rid(16);
  await env.DB.prepare(`INSERT INTO images (id, owner, type, data, fit, source_kind, source_title, source_publisher, source_url, source_note, persona, step, side, created)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(
      id,
      owner,
      type,
      bytes,
      b.fit === 'contain' ? 'contain' : 'cover',
      s.kind,
      s.title,
      s.publisher,
      s.url,
      s.note,
      isPersona(b.persona) ? b.persona : null,
      isPersona(b.persona) ? readStep(b.step) : null,
      isPersona(b.persona) ? readSide(b.side) : null,
      now(),
    )
    .run();
  return id;
}
/** PUT /api/images/:id: its fit, its source, and whom it shows (persona, step, side; kept when `persona` is left out) (the
 *  owner only). Changing whom it shows makes it the owner's own choice, which importing the bank again leaves alone. `confirmRights: true` records that the owner confirms
 *  having the right to make this external image public (who and when), which a « Banque Pep » needs; false withdraws
 *  it. A change of source withdraws it too: the confirmation was for the source it had. */
export async function updateImage(env: Env, req: Request, id: string, b: Body): Promise<Response> {
  const owner = await needAccount(env, req);
  const s = readSource(b.source);
  const cur =
    (await env.DB.prepare('SELECT * FROM images WHERE id=? AND owner=?')
      .bind(id, owner)
      .first<ImageRow & { public_rights_confirmed_by: string | null; public_rights_confirmed_at: string | null }>()) ||
    fail(404, 'image.notFound');
  const same =
    cur.source_kind === s.kind && cur.source_title === s.title && cur.source_publisher === s.publisher && cur.source_url === s.url;
  let by = same ? cur.public_rights_confirmed_by : null,
    at = same ? cur.public_rights_confirmed_at : null;
  if (b.confirmRights === true) {
    by = owner;
    at = now();
  }
  if (b.confirmRights === false) {
    by = null;
    at = null;
  }
  let { persona = null, step = null, side = null, by_hand: hand = 0 } = cur;
  if (b.persona !== undefined) {
    if (b.persona !== null && !isPersona(b.persona)) fail(400, 'prefs.bad');
    const who = b.persona as string | null;
    const next = { persona: who, step: who ? readStep(b.step) : null, side: who ? readSide(b.side) : null };
    if (next.persona !== persona || next.step !== step || next.side !== side) hand = 1;
    ({ persona, step, side } = next);
  }
  await env.DB.prepare(
    `UPDATE images SET fit=?, source_kind=?, source_title=?, source_publisher=?, source_url=?, source_note=?, public_rights_confirmed_by=?, public_rights_confirmed_at=?, persona=?, step=?, side=?, by_hand=? WHERE id=?`,
  )
    .bind(b.fit === 'contain' ? 'contain' : 'cover', s.kind, s.title, s.publisher, s.url, s.note, by, at, persona, step, side, hand, id)
    .run();
  return json({ ok: true });
}
/** GET /api/images/:id: the image, cached for good. No session: the id is its secret and its version. */
export async function serveImage(env: Env, id: string): Promise<Response> {
  const r = await env.DB.prepare('SELECT type, data FROM images WHERE id=?')
    .bind(id)
    .first<{ type: string; data: ArrayBuffer | number[] }>();
  if (!r) fail(404, 'image.notFound');
  const headers: Record<string, string> = {
    'content-type': r.type,
    'cache-control': 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff',
  };
  // A drawing opened on its own runs nothing and loads nothing.
  if (r.type === 'image/svg+xml') headers['content-security-policy'] = "default-src 'none'; style-src 'unsafe-inline'; sandbox";
  return new Response(r.data instanceof ArrayBuffer ? r.data : new Uint8Array(r.data), { headers });
}
/** Removes the account's images no exercise shows any more. One sent in the last hour is kept: it may be for an
 *  exercise being written, or an import under way. */
async function dropUnusedImages(env: Env, owner: string): Promise<void> {
  const before = new Date(Date.now() - 3600_000).toISOString();
  await env.DB.prepare('DELETE FROM images WHERE owner=? AND created<? AND id NOT IN (SELECT image_id FROM exercise_images)')
    .bind(owner, before)
    .run();
}

// ---------- Banks ----------

/** A bank of the account, or 404. */
export async function ownBank(env: Env, owner: string, id: string): Promise<BankRow> {
  return (
    (await env.DB.prepare('SELECT * FROM banks WHERE id=? AND owner=?').bind(id, owner).first<BankRow>()) || fail(404, 'bank.notFound')
  );
}
/** GET /api/home: the account's banks and programs, the Banques Pep, and what its groups share with it. */
export async function homeView(env: Env, req: Request, lang: Lang): Promise<Response> {
  const owner = await needAccount(env, req);
  // Named in the account's language when they have it.
  type Texts = { name: string; description: string | null; lang: string | null; i18n: string | null };
  const local = <T extends Texts>(kind: 'bank' | 'program', x: T): Omit<T, 'lang' | 'i18n'> => {
    const { lang: src, i18n, ...rest } = localize(kind, x, lang, x.lang).row;
    return rest;
  };
  const cmp = new Intl.Collator(locale(lang)).compare;
  const banks = (
    await env.DB.prepare(`SELECT b.id, b.name, b.description, b.updated, b.lang, b.i18n, b.visibility='public' official, (SELECT COUNT(*) FROM exercises e WHERE e.bank_id=b.id) count
    FROM banks b WHERE owner=?`)
      .bind(owner)
      .all<BankSummary & Texts>()
  ).results
    .map(b => ({ ...local('bank', b), official: !!b.official }))
    .sort((a, b) => cmp(a.name, b.name));
  const programs = (
    await env.DB.prepare(`SELECT p.id, p.name, p.description, p.updated, p.lang, p.i18n, (SELECT COUNT(*) FROM program_items i WHERE i.program_id=p.id AND i.active=1) count
    FROM programs p WHERE owner=? ORDER BY updated DESC`)
      .bind(owner)
      .all<HomeView['programs'][number] & Texts>()
  ).results.map(p => local('program', p));
  const { pepBanks, banks: sharedBanks, programs: sharedPrograms } = await sharedLists(env, owner, await reach(env, owner), lang);
  return json({
    banks,
    programs,
    pepBanks: pepBanks.filter(b => !banks.some(x => x.id === b.id)),
    shared: { banks: sharedBanks, programs: sharedPrograms },
  } satisfies HomeView);
}
function readBank(b: Body): { name: string; description: string | null } {
  return { name: clip(b.name, 120) || fail(400, 'bank.nameRequired'), description: clip(b.description, 2000) };
}
/** POST /api/banks */
export async function createBank(env: Env, req: Request, b: Body): Promise<Response> {
  const owner = await needAccount(env, req);
  return json({ id: await insertBank(env, owner, readBank(b), null) });
}
export async function insertBank(
  env: Env,
  owner: string,
  bank: { name: string; description: string | null; lang?: string | null; i18n?: string | null },
  origin: string | null,
  copy?: { parent: string | null; attribution: string },
): Promise<string> {
  const n = await env.DB.prepare('SELECT COUNT(*) n FROM banks WHERE owner=?').bind(owner).first<number>('n');
  if ((n ?? 0) >= LIMITS.banks) fail(403, 'bank.tooMany', { max: LIMITS.banks });
  const id = rid(),
    t = now();
  await env.DB.prepare(
    'INSERT INTO banks (id, owner, name, description, origin, parent, attribution, lang, i18n, created, updated) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
  )
    .bind(
      id,
      owner,
      bank.name,
      bank.description,
      origin,
      copy?.parent ?? null,
      copy?.attribution ?? null,
      bank.lang ?? null,
      bank.i18n ?? null,
      t,
      t,
    )
    .run();
  return id;
}
/** PUT /api/banks/:id: its name and description; with `order` (exercise ids), its exercises' order; with `shares`, whom
 *  it is shared with; with `official`, whether it is a « Banque Pep » (editors only, and only if every image is the
 *  editor's own or has its rights confirmed). */
export async function updateBank(env: Env, req: Request, id: string, b: Body): Promise<Response> {
  const owner = await needAccount(env, req);
  const cur = await ownBank(env, owner, id);
  const stmts = [];
  if (b.shares !== undefined) stmts.push(...shareStmts(env, 'bank', id, await chosenShares(env, owner, b.shares)));
  if (b.official !== undefined) {
    if (!isEditor(env, owner)) fail(403, 'bank.editorsOnly');
    if (b.official === true) {
      const n =
        await env.DB.prepare(`SELECT COUNT(*) n FROM images i JOIN exercise_images x ON x.image_id=i.id JOIN exercises e ON e.id=x.exercise_id
        WHERE e.bank_id=? AND i.source_kind='external' AND i.public_rights_confirmed_at IS NULL`)
          .bind(id)
          .first<number>('n');
      if (n) fail(400, 'bank.rightsNeeded', { n });
    }
    stmts.push(env.DB.prepare('UPDATE banks SET visibility=? WHERE id=?').bind(b.official === true ? 'public' : 'private', id));
  }
  if (b.name !== undefined) {
    const v = readBank(b);
    // A changed text: its translations no longer say the same.
    stmts.push(
      env.DB.prepare('UPDATE banks SET name=?, description=?, i18n=? WHERE id=?').bind(
        v.name,
        v.description,
        textsChanged('bank', cur, v) ? null : cur.i18n,
        id,
      ),
    );
  }
  if (Array.isArray(b.order))
    b.order.forEach((x, i) => stmts.push(env.DB.prepare('UPDATE exercises SET pos=? WHERE id=? AND bank_id=?').bind(i, String(x), id)));
  stmts.push(env.DB.prepare('UPDATE banks SET updated=? WHERE id=?').bind(now(), id));
  await env.DB.batch(stmts);
  return json({ ok: true });
}
/** DELETE /api/banks/:id: the bank, its exercises (and so their place in programs) and their images. */
export async function deleteBank(env: Env, req: Request, id: string): Promise<Response> {
  const owner = await needAccount(env, req);
  await ownBank(env, owner, id);
  await env.DB.batch([env.DB.prepare('DELETE FROM banks WHERE id=?').bind(id), unshareStmt(env, 'bank', id)]);
  await dropUnusedImages(env, owner);
  return json({ ok: true });
}
/** GET /api/banks/:id: a bank the account may read, with how it reaches it. */
export async function bankView(env: Env, req: Request, id: string, lang: Lang): Promise<Response> {
  const account = await needAccount(env, req);
  const at = await reach(env, account);
  const bank = await readableBank(env, account, at, id);
  const rows = (await env.DB.prepare('SELECT * FROM exercises WHERE bank_id=? ORDER BY pos, created').bind(id).all<ExerciseRow>()).results;
  // Everyone reads it in their language when it has it; its owner also gets the texts as written, for its form.
  const mine = bank.owner === account,
    b = localize('bank', bank, lang, bank.lang);
  const exercises = rows.map(r => localize('exercise', r, lang, bank.lang).row);
  const original = mine ? originalOf('bank', bank, b.row, bank.lang) : null;
  return json({
    id: bank.id,
    name: b.row.name,
    description: b.row.description,
    origin: bank.origin,
    exercises: await exerciseViews(env, exercises),
    ...(await accessOf(env, 'bank', bank, account, at, lang)),
    machine: b.machine,
    ...(original ? { original } : {}),
  } satisfies BankView);
}

// ---------- Exercises ----------

const dosageOf = (r: {
  reps: number | null;
  hold: number | null;
  rest: number | null;
  sets: number | null;
  set_rest: number | null;
  duration: number | null;
  load: number | null;
}): Dosage => ({ reps: r.reps, hold: r.hold, rest: r.rest, sets: r.sets, setRest: r.set_rest, duration: r.duration, load: r.load ?? null });
export { dosageOf };
/** Exercises as the page shows them, with their images. */
export async function exerciseViews(env: Env, rows: ExerciseRow[]): Promise<ExerciseView[]> {
  const imgs = new Map<string, ImageView[]>();
  // D1 takes at most 100 bound values per statement.
  for (let i = 0; i < rows.length; i += 90) {
    const ids = rows.slice(i, i + 90).map(r => r.id);
    const r =
      await env.DB.prepare(`SELECT x.exercise_id, i.id, i.owner, i.type, i.fit, i.source_kind, i.source_title, i.source_publisher, i.source_url, i.source_note, i.public_rights_confirmed_at, i.persona, i.step, i.side
      FROM exercise_images x JOIN images i ON i.id=x.image_id WHERE x.exercise_id IN (${placeholders(ids.length)}) ORDER BY x.pos`)
        .bind(...ids)
        .all<ImageRow & { exercise_id: string }>();
    for (const row of r.results) imgs.set(row.exercise_id, [...(imgs.get(row.exercise_id) || []), imageView(row)]);
  }
  return rows.map(r => ({
    id: r.id,
    bankId: r.bank_id,
    name: r.name,
    description: r.description,
    warning: r.warning,
    caption: r.caption,
    note: r.note,
    source: r.source,
    position: isPosition(r.position) ? r.position : 'other',
    videoUrl: r.video_url,
    dosage: dosageOf(r),
    ratio: r.ratio ?? null,
    doseNote: r.dose_note,
    doseTodo: !!r.dose_todo,
    images: imgs.get(r.id) || [],
    extKey: r.ext_key,
    tags: readTags(parseJson(r.tags, null)),
  }));
}
/** An exercise of the account, with its bank's owner checked, or 404. */
async function ownExercise(env: Env, owner: string, id: string): Promise<ExerciseRow> {
  return (
    (await env.DB.prepare('SELECT e.* FROM exercises e JOIN banks b ON b.id=e.bank_id WHERE e.id=? AND b.owner=?')
      .bind(id, owner)
      .first<ExerciseRow>()) || fail(404, 'exercise.notFound')
  );
}
/** The exercise's fields from untrusted input. */
export function readExercise(b: Body) {
  const d = readDosage(b);
  return {
    name: clip(b.name, 160) || fail(400, 'exercise.nameRequired'),
    description: clip(b.description, 4000),
    warning: clip(b.warning, 600),
    caption: clip(b.caption, 600),
    note: clip(b.note, 600),
    source: clip(b.source, 200),
    position: isPosition(b.position) ? b.position : POSITIONS[4],
    videoUrl: safeUrl(b.videoUrl),
    dosage: d,
    ratio: readRatio(b.ratio),
    doseNote: clip(b.doseNote, 300),
    doseTodo: b.doseTodo === true,
    extKey: clip(b.extKey, 80),
  };
}
/** The image ids given that are the account's, in order, at most LIMITS.imagesPerExercise. */
async function ownImages(env: Env, owner: string, raw: unknown): Promise<string[]> {
  const ids = Array.isArray(raw) ? [...new Set(raw.map(String))].slice(0, LIMITS.imagesPerExercise) : [];
  if (!ids.length) return [];
  const mine = new Set(
    (
      await env.DB.prepare(`SELECT id FROM images WHERE owner=? AND id IN (${placeholders(ids.length)})`)
        .bind(owner, ...ids)
        .all<{ id: string }>()
    ).results.map(r => r.id),
  );
  return ids.filter(id => mine.has(id));
}
/** The statements that write an exercise and its images (a new one when `pos` is given). */
export async function exerciseStmts(
  env: Env,
  owner: string,
  id: string,
  bankId: string,
  b: Body,
  pos: number | null,
  cur?: ExerciseRow,
): Promise<D1PreparedStatement[]> {
  const e = readExercise(b),
    t = now(),
    d = e.dosage;
  // A new exercise may come with translations (a bank file); a changed text drops them.
  const i18n = pos != null ? readI18n('exercise', b.i18n, null) : cur && !textsChanged('exercise', cur, e) ? cur.i18n : null;
  // Its tags: given (a bank file), else kept.
  const tagsIn = b.tags !== undefined ? readTags(b.tags) : undefined;
  const tags = tagsIn !== undefined ? (tagsIn ? JSON.stringify(tagsIn) : null) : (cur?.tags ?? null);
  const vals = [
    e.name,
    e.description,
    e.warning,
    e.caption,
    e.note,
    e.source,
    e.position,
    e.videoUrl,
    d.reps,
    d.hold,
    d.rest,
    d.sets,
    d.setRest,
    d.duration,
    d.load,
    e.ratio,
    e.doseNote,
    e.doseTodo ? 1 : 0,
  ];
  const stmts: D1PreparedStatement[] = [
    pos != null
      ? env.DB.prepare(`INSERT INTO exercises (id, bank_id, pos, name, description, warning, caption, note, source, position, video_url, reps, hold, rest, sets, set_rest, duration, load, ratio, dose_note, dose_todo, ext_key, i18n, tags, created, updated)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, bankId, pos, ...vals, e.extKey, i18n, tags, t, t)
      : env.DB.prepare(
          `UPDATE exercises SET name=?, description=?, warning=?, caption=?, note=?, source=?, position=?, video_url=?, reps=?, hold=?, rest=?, sets=?, set_rest=?, duration=?, load=?, ratio=?, dose_note=?, dose_todo=?, i18n=?, tags=?, updated=? WHERE id=?`,
        ).bind(...vals, i18n, tags, t, id),
  ];
  if (b.images !== undefined) {
    const imgs = await ownImages(env, owner, b.images);
    stmts.push(env.DB.prepare('DELETE FROM exercise_images WHERE exercise_id=?').bind(id));
    imgs.forEach((img, i) =>
      stmts.push(env.DB.prepare('INSERT INTO exercise_images (exercise_id, image_id, pos) VALUES (?,?,?)').bind(id, img, i)),
    );
  }
  stmts.push(env.DB.prepare('UPDATE banks SET updated=? WHERE id=?').bind(t, bankId));
  return stmts;
}
/** POST /api/banks/:id/exercises: a new exercise at the end of the bank. */
export async function createExercise(env: Env, req: Request, bankId: string, b: Body): Promise<Response> {
  const owner = await needAccount(env, req);
  await ownBank(env, owner, bankId);
  const n = await env.DB.prepare('SELECT COUNT(*) n, COALESCE(MAX(pos), -1) last FROM exercises WHERE bank_id=?')
    .bind(bankId)
    .first<{ n: number; last: number }>();
  if ((n?.n ?? 0) >= LIMITS.exercisesPerBank) fail(403, 'exercise.tooMany', { max: LIMITS.exercisesPerBank });
  const id = rid();
  await env.DB.batch(await exerciseStmts(env, owner, id, bankId, b, (n?.last ?? -1) + 1));
  return json({ id });
}
/** GET /api/exercises/:id: an exercise of a bank the account may read; `mine` says whether it may change it. */
export async function exerciseView(env: Env, req: Request, id: string, lang: Lang): Promise<Response> {
  const account = await needAccount(env, req);
  const e = (await env.DB.prepare('SELECT * FROM exercises WHERE id=?').bind(id).first<ExerciseRow>()) || fail(404, 'exercise.notFound');
  const bank = await readableBank(env, account, await reach(env, account), e.bank_id).catch(() => fail(404, 'exercise.notFound'));
  const mine = bank.owner === account,
    shown = localize('exercise', e, lang, bank.lang).row;
  const original = mine ? originalOf('exercise', e, shown, bank.lang) : null;
  return json({ ...(await exerciseViews(env, [shown]))[0], mine, ...(original ? { original } : {}) });
}
/** PUT /api/exercises/:id */
export async function updateExercise(env: Env, req: Request, id: string, b: Body): Promise<Response> {
  const owner = await needAccount(env, req);
  const e = await ownExercise(env, owner, id);
  await env.DB.batch(await exerciseStmts(env, owner, id, e.bank_id, b, null, e));
  await dropUnusedImages(env, owner);
  return json({ ok: true });
}
/** DELETE /api/exercises/:id: also takes it out of the programs. */
export async function deleteExercise(env: Env, req: Request, id: string): Promise<Response> {
  const owner = await needAccount(env, req);
  const e = await ownExercise(env, owner, id);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM exercises WHERE id=?').bind(id),
    env.DB.prepare('UPDATE banks SET updated=? WHERE id=?').bind(now(), e.bank_id),
  ]);
  await dropUnusedImages(env, owner);
  return json({ ok: true });
}
