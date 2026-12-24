// « Make a copy »: a bank or a program the account may read (its own, one shared in its groups, a Banque Pep) becomes
// the account's own, to change as it likes. A copy credits what it comes from (attribution: its name, its author, a
// Banque Pep or not): a copy of a copy keeps crediting the first one. Each image is copied with its source, so every
// picture keeps saying where it comes from; a rights confirmation is not copied (it was its owner's).
//
// A bank is copied with its exercises; with `program: true`, a program of all of them is made too (« Start this
// program »). A program is copied with the exercises it uses, into a new bank named after it, and its own dosage, notes,
// slots and days. A copy is made in the reader's language when what it copies has that translation
// (server/translations.ts).
import type { Attribution, Copied } from '../shared/api.ts';
import type { Lang } from 'descaps-common';
import { json, fail, rid, now, parseJson, placeholders } from './util.ts';
import { needAccount } from './account.ts';
import { insertBank, LIMITS } from './library.ts';
import { insertProgram, PROGRAM_LIMITS } from './programs.ts';
import { reach, readBank, readProgram, ownName, type Reach } from './sharing.ts';
import { t } from './i18n.ts';
import { forCopy } from './translations.ts';
import type { BankRow, Body, Env, ExerciseRow, ItemRow, ProgramRow } from './types.ts';

const COLS =
  'pos, name, description, warning, caption, note, source, position, video_url, reps, hold, rest, sets, set_rest, duration, load, ratio, dose_note, dose_todo, ext_key, i18n, tags';

/** What a copy of this bank or program credits: what it credits already, else itself and its author. */
async function creditOf(env: Env, row: BankRow | ProgramRow, official: boolean, account: string): Promise<string> {
  const had = parseJson<Attribution | null>(row.attribution, null);
  if (had) return JSON.stringify(had);
  const author = official || row.owner === account ? null : await ownName(env, row.owner);
  return JSON.stringify({ name: row.name, author, official } satisfies Attribution);
}

/** The statements that copy some exercises into a bank of the account, with their images, in the reader's language
 *  when they have it (`langs`: the language each one is written in); the new ids by old id, and the copies' languages. */
async function copyExercises(
  env: Env,
  account: string,
  bank: string,
  rows: ExerciseRow[],
  reader: Lang,
  langOf: (r: ExerciseRow) => string | null,
): Promise<{ stmts: D1PreparedStatement[]; ids: Map<string, string>; langs: Set<string | null> }> {
  const ids = new Map(rows.map(r => [r.id, rid()])),
    t0 = now(),
    stmts: D1PreparedStatement[] = [];
  const links: { exercise_id: string; image_id: string; pos: number }[] = [];
  for (let i = 0; i < rows.length; i += 90) {
    const part = rows.slice(i, i + 90).map(r => r.id);
    links.push(
      ...(
        await env.DB.prepare(`SELECT exercise_id, image_id, pos FROM exercise_images WHERE exercise_id IN (${placeholders(part.length)})`)
          .bind(...part)
          .all<{ exercise_id: string; image_id: string; pos: number }>()
      ).results,
    );
  }
  const images = [...new Set(links.map(l => l.image_id))];
  const n = await env.DB.prepare('SELECT COUNT(*) n FROM images WHERE owner=?').bind(account).first<number>('n');
  if ((n ?? 0) + images.length > LIMITS.images) fail(403, 'image.tooMany', { max: LIMITS.images });
  const newImage = new Map(images.map(id => [id, rid(16)]));
  // The bytes are copied in the database: nothing goes through this request.
  for (const [old, id] of newImage)
    stmts.push(
      env.DB.prepare(`INSERT INTO images (id, owner, type, data, fit, source_kind, source_title, source_publisher, source_url, source_note, persona, step, side, by_hand, created)
    SELECT ?, ?, type, data, fit, source_kind, source_title, source_publisher, source_url, source_note, persona, step, side, by_hand, ? FROM images WHERE id=?`).bind(
        id,
        account,
        t0,
        old,
      ),
    );
  for (const [i, r] of rows.entries())
    stmts.push(
      env.DB.prepare(`INSERT INTO exercises (id, bank_id, ${COLS}, created, updated)
    SELECT ?, ?, ?, name, description, warning, caption, note, source, position, video_url, reps, hold, rest, sets, set_rest, duration, load, ratio, dose_note, dose_todo, ext_key, i18n, tags, ?, ? FROM exercises WHERE id=?`).bind(
        ids.get(r.id),
        bank,
        i,
        t0,
        t0,
        r.id,
      ),
    );
  const langs = new Set<string | null>();
  for (const r of rows) {
    const c = forCopy('exercise', r, reader, langOf(r));
    langs.add(c.lang);
    if (c.lang !== langOf(r))
      stmts.push(
        env.DB.prepare('UPDATE exercises SET name=?, description=?, warning=?, caption=?, note=?, dose_note=?, i18n=? WHERE id=?').bind(
          c.texts.name,
          c.texts.description,
          c.texts.warning,
          c.texts.caption,
          c.texts.note,
          c.texts.dose_note,
          c.i18n,
          ids.get(r.id),
        ),
      );
  }
  for (const l of links)
    stmts.push(
      env.DB.prepare('INSERT INTO exercise_images (exercise_id, image_id, pos) VALUES (?,?,?)').bind(
        ids.get(l.exercise_id),
        newImage.get(l.image_id),
        l.pos,
      ),
    );
  return { stmts, ids, langs };
}

/** Runs the statements of a copy; on a failure, the new bank goes (its exercises with it) and so do its images. */
async function commit(env: Env, account: string, bank: string, stmts: D1PreparedStatement[]): Promise<void> {
  try {
    await env.DB.batch(stmts);
  } catch (e) {
    await env.DB.prepare('DELETE FROM banks WHERE id=?').bind(bank).run();
    await env.DB.prepare('DELETE FROM images WHERE owner=? AND id NOT IN (SELECT image_id FROM exercise_images)').bind(account).run();
    throw e;
  }
}

/** POST /api/banks/:id/copy { program? }: a copy of a bank the account may read, and with `program`, a program of it. */
export async function copyBank(env: Env, req: Request, id: string, b: Body, lang: Lang): Promise<Response> {
  const account = await needAccount(env, req);
  const at: Reach = await reach(env, account);
  const src = await readBank(env, account, at, id);
  const rows = (await env.DB.prepare('SELECT * FROM exercises WHERE bank_id=? ORDER BY pos, created').bind(id).all<ExerciseRow>()).results;
  const bt = forCopy('bank', src, lang, src.lang);
  const credit = await creditOf(env, { ...src, name: bt.texts.name! }, src.visibility === 'public', account);
  const bank = await insertBank(
    env,
    account,
    { name: bt.texts.name!, description: bt.texts.description, lang: bt.lang, i18n: bt.i18n },
    null,
    { parent: src.id, attribution: credit },
  );
  const { stmts, ids } = await copyExercises(env, account, bank, rows, lang, () => src.lang);
  await commit(env, account, bank, stmts);
  let program: string | null = null;
  if (b.program === true && rows.length) {
    // The program imported with the bank (same origin, same owner), if there is one, gives its settings: its name, notes,
    // slots, days, the exercises chosen at first and their dosage (a Banque Pep's suggested program). Else all of them.
    const model = src.origin
      ? await env.DB.prepare('SELECT * FROM programs WHERE owner=? AND origin=? ORDER BY created LIMIT 1')
          .bind(src.owner, src.origin)
          .first<ProgramRow>()
      : null;
    const its = model
      ? new Map(
          (await env.DB.prepare('SELECT * FROM program_items WHERE program_id=?').bind(model.id).all<ItemRow>()).results.map(it => [
            it.exercise_id,
            it,
          ]),
        )
      : null;
    const j = (s: string | null) => (s == null ? null : parseJson<unknown>(s, null));
    const pt = model ? forCopy('program', model, lang, model.lang) : bt;
    program = await insertProgram(
      env,
      account,
      {
        name: pt.texts.name,
        description: pt.texts.description,
        ...(model
          ? { slots: j(model.slots), days: j(model.days), positionOrder: j(model.position_order), positionsOff: j(model.positions_off) }
          : {}),
        items: rows.slice(0, PROGRAM_LIMITS.items).map(r => {
          const it = its?.get(r.id);
          return it
            ? {
                exerciseId: ids.get(r.id),
                active: !!it.active,
                note: it.note,
                slots: j(it.slots),
                days: j(it.days),
                dosage: {
                  reps: it.reps,
                  hold: it.hold,
                  rest: it.rest,
                  sets: it.sets,
                  setRest: it.set_rest,
                  duration: it.duration,
                  load: it.load,
                },
              }
            : { exerciseId: ids.get(r.id), active: !its };
        }),
      },
      null,
      { parent: src.id, attribution: credit },
      { lang: pt.lang, i18n: pt.i18n },
    );
  }
  return json({ bank, program } satisfies Copied);
}

/** POST /api/programs/:id/copy: a copy of a program the account may read, with copies of its exercises in a new bank. */
export async function copyProgram(env: Env, req: Request, id: string, lang: Lang): Promise<Response> {
  const account = await needAccount(env, req);
  const src = await readProgram(env, account, await reach(env, account), id);
  const items = (await env.DB.prepare('SELECT * FROM program_items WHERE program_id=? ORDER BY pos').bind(id).all<ItemRow>()).results;
  const rows = (
    await env.DB.prepare(
      'SELECT e.*, b.lang bank_lang FROM exercises e JOIN program_items i ON i.exercise_id=e.id JOIN banks b ON b.id=e.bank_id WHERE i.program_id=? ORDER BY i.pos',
    )
      .bind(id)
      .all<ExerciseRow & { bank_lang: string | null }>()
  ).results;
  if (rows.length > LIMITS.exercisesPerBank) fail(403, 'exercise.tooMany', { max: LIMITS.exercisesPerBank });
  const pt = forCopy('program', src, lang, src.lang);
  const credit = await creditOf(env, { ...src, name: pt.texts.name! }, false, account);
  const bank = await insertBank(
    env,
    account,
    { name: t(lang, 'copy.bankName', { name: pt.texts.name! }).slice(0, 120), description: null },
    null,
    { parent: null, attribution: credit },
  );
  const { stmts, ids, langs } = await copyExercises(
    env,
    account,
    bank,
    rows,
    lang,
    r => (r as ExerciseRow & { bank_lang: string | null }).bank_lang,
  );
  // The new bank is in its exercises' language, when they share one.
  if (langs.size === 1) stmts.push(env.DB.prepare('UPDATE banks SET lang=? WHERE id=?').bind([...langs][0] ?? null, bank));
  await commit(env, account, bank, stmts);
  const j = (s: string | null) => (s == null ? null : parseJson<unknown>(s, null));
  const program = await insertProgram(
    env,
    account,
    {
      name: pt.texts.name,
      description: pt.texts.description,
      slots: j(src.slots),
      days: j(src.days),
      positionOrder: j(src.position_order),
      positionsOff: j(src.positions_off),
      items: items.map(it => ({
        exerciseId: ids.get(it.exercise_id),
        active: !!it.active,
        note: it.note,
        slots: j(it.slots),
        days: j(it.days),
        dosage: { reps: it.reps, hold: it.hold, rest: it.rest, sets: it.sets, setRest: it.set_rest, duration: it.duration, load: it.load },
      })),
    },
    null,
    { parent: src.id, attribution: credit },
    { lang: pt.lang, i18n: pt.i18n },
  );
  return json({ bank, program } satisfies Copied);
}
