// Programs: exercises picked from the account's banks (or copies of shared ones), in order, with a dosage of their own, done in some slots of
// some days; and the daily check-offs.
//
// A program is saved whole by the « Configure » page (PUT with its settings and all its items): an exercise already in
// it keeps its item (and so its check-offs), a new one gets an item, one left out loses it. The timer saves one item's
// dosage (PUT …/items/:id). Check-offs come from the page as a list of operations (done or undone, with the device's
// time), maybe made offline and sent later: for each item, day and slot, the latest wins.
import type { Check, LoadHistory, LoadPoint, ProgramView, ItemView } from '../shared/api.ts';
import {
  POSITIONS,
  SLOTS,
  dosageValue,
  isDay,
  isSlot,
  readDays,
  readDosage,
  readPositionOrder,
  readSlots,
  addDays,
  dayKey,
  type Dosage,
  type Position,
  type Slot,
} from '../shared/rules.ts';
import { json, fail, clip, rid, now, parseJson, placeholders } from './util.ts';
import { needAccount } from './account.ts';
import { reach, readProgram, accessOf, chosenShares, shareStmts, unshareStmt } from './sharing.ts';
import type { Lang } from 'descaps-common';
import { exerciseViews, dosageOf } from './library.ts';
import type { Body, Env, ExerciseRow, ItemRow, ProgramRow } from './types.ts';
import { localize, originalOf, textsChanged } from './translations.ts';

export const PROGRAM_LIMITS = { programs: 50, items: 200, ops: 500 };
/** How far back the page gets check-offs (days), and how far a check-off may be from today. */
export const CHECK_DAYS = 28;

async function ownProgram(env: Env, owner: string, id: string): Promise<ProgramRow> {
  return (
    (await env.DB.prepare('SELECT * FROM programs WHERE id=? AND owner=?').bind(id, owner).first<ProgramRow>()) ||
    fail(404, 'program.notFound')
  );
}
const slotsOf = (s: string | null): Slot[] | null => (s == null ? null : (readSlots(parseJson(s, [])) ?? null));
const daysOf = (s: string | null): number[] | null => (s == null ? null : (readDays(parseJson(s, [])) ?? null));

/** The settings from untrusted input, over the current ones. */
function readSettings(
  b: Body,
  cur: { name: string; description: string | null; slots: Slot[]; days: number[]; positionOrder: Position[]; positionsOff: Position[] },
) {
  const slots = b.slots === undefined ? cur.slots : readSlots(b.slots);
  const days = b.days === undefined ? cur.days : readDays(b.days);
  if (!slots?.length) fail(400, 'program.noSlot');
  if (!days?.length) fail(400, 'program.noDay');
  return {
    name: b.name === undefined ? cur.name : clip(b.name, 120) || fail(400, 'program.nameRequired'),
    description: b.description === undefined ? cur.description : clip(b.description, 2000),
    slots,
    days,
    positionOrder: b.positionOrder === undefined ? cur.positionOrder : readPositionOrder(b.positionOrder),
    positionsOff:
      b.positionsOff === undefined ? cur.positionsOff : POSITIONS.filter(p => Array.isArray(b.positionsOff) && b.positionsOff.includes(p)),
  };
}
const defaults = () => ({
  name: '',
  description: null,
  slots: [...SLOTS],
  days: [0, 1, 2, 3, 4, 5, 6],
  positionOrder: [...POSITIONS],
  positionsOff: [] as Position[],
});

/** POST /api/programs: { name, …settings, items? } */
export async function createProgram(env: Env, req: Request, b: Body): Promise<Response> {
  const owner = await needAccount(env, req);
  return json({ id: await insertProgram(env, owner, b, null) });
}
export async function insertProgram(
  env: Env,
  owner: string,
  b: Body,
  origin: string | null,
  copy?: { parent: string; attribution: string },
  texts?: { lang: string | null; i18n: string | null },
): Promise<string> {
  const n = await env.DB.prepare('SELECT COUNT(*) n FROM programs WHERE owner=?').bind(owner).first<number>('n');
  if ((n ?? 0) >= PROGRAM_LIMITS.programs) fail(403, 'program.tooMany', { max: PROGRAM_LIMITS.programs });
  const s = readSettings(b, defaults()),
    id = rid(),
    t = now();
  const stmts = [
    env.DB.prepare(
      `INSERT INTO programs (id, owner, name, description, slots, days, position_order, positions_off, origin, parent, attribution, lang, i18n, created, updated) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    ).bind(
      id,
      owner,
      s.name,
      s.description,
      JSON.stringify(s.slots),
      JSON.stringify(s.days),
      JSON.stringify(s.positionOrder),
      JSON.stringify(s.positionsOff),
      origin,
      copy?.parent ?? null,
      copy?.attribution ?? null,
      texts?.lang ?? null,
      texts?.i18n ?? null,
      t,
      t,
    ),
  ];
  if (Array.isArray(b.items)) stmts.push(...(await itemStmts(env, owner, id, b.items, new Map())));
  await env.DB.batch(stmts);
  return id;
}

/** The statements that make the program's items exactly the ones given, in order. */
async function itemStmts(
  env: Env,
  owner: string,
  programId: string,
  raw: unknown[],
  current: Map<string, string>,
): Promise<D1PreparedStatement[]> {
  const items = raw.slice(0, PROGRAM_LIMITS.items).map(x => (x && typeof x === 'object' ? x : {}) as Record<string, unknown>);
  const exIds = [...new Set(items.map(i => String(i.exerciseId ?? '')))].filter(Boolean);
  // Only exercises of the account's own banks.
  const mine = new Set<string>();
  for (let i = 0; i < exIds.length; i += 90) {
    const ids = exIds.slice(i, i + 90);
    for (const r of (
      await env.DB.prepare(
        `SELECT e.id FROM exercises e JOIN banks b ON b.id=e.bank_id WHERE b.owner=? AND e.id IN (${placeholders(ids.length)})`,
      )
        .bind(owner, ...ids)
        .all<{ id: string }>()
    ).results)
      mine.add(r.id);
  }
  const seen = new Set<string>(),
    stmts: D1PreparedStatement[] = [];
  let pos = 0;
  for (const it of items) {
    const ex = String(it.exerciseId ?? '');
    if (!mine.has(ex) || seen.has(ex)) continue;
    seen.add(ex);
    const d = readDosage(it.dosage),
      slots = it.slots == null ? null : readSlots(it.slots),
      days = it.days == null ? null : readDays(it.days);
    const vals = [
      pos++,
      it.active === false ? 0 : 1,
      d.reps,
      d.hold,
      d.rest,
      d.sets,
      d.setRest,
      d.duration,
      d.load,
      clip(it.note, 200),
      slots?.length ? JSON.stringify(slots) : null,
      days?.length ? JSON.stringify(days) : null,
    ];
    const id = current.get(ex);
    stmts.push(
      id
        ? env.DB.prepare(
            'UPDATE program_items SET pos=?, active=?, reps=?, hold=?, rest=?, sets=?, set_rest=?, duration=?, load=?, note=?, slots=?, days=? WHERE id=?',
          ).bind(...vals, id)
        : env.DB.prepare(
            'INSERT INTO program_items (pos, active, reps, hold, rest, sets, set_rest, duration, load, note, slots, days, id, program_id, exercise_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
          ).bind(...vals, rid(), programId, ex),
    );
  }
  const gone = [...current].filter(([ex]) => !seen.has(ex)).map(([, id]) => id);
  for (const id of gone) stmts.push(env.DB.prepare('DELETE FROM program_items WHERE id=?').bind(id));
  return stmts;
}

/** PUT /api/programs/:id: its settings, and with `items`, all its items in order. */
export async function updateProgram(env: Env, req: Request, id: string, b: Body): Promise<Response> {
  const owner = await needAccount(env, req);
  const p = await ownProgram(env, owner, id);
  const s = readSettings(b, settingsOf(p));
  // A changed name or note: its translations no longer say the same.
  const stmts = [
    env.DB.prepare(
      'UPDATE programs SET name=?, description=?, slots=?, days=?, position_order=?, positions_off=?, i18n=?, updated=? WHERE id=?',
    ).bind(
      s.name,
      s.description,
      JSON.stringify(s.slots),
      JSON.stringify(s.days),
      JSON.stringify(s.positionOrder),
      JSON.stringify(s.positionsOff),
      textsChanged('program', p, s) ? null : p.i18n,
      now(),
      id,
    ),
  ];
  if (b.shares !== undefined) stmts.push(...shareStmts(env, 'program', id, await chosenShares(env, owner, b.shares)));
  if (Array.isArray(b.items)) {
    const current = new Map(
      (
        await env.DB.prepare('SELECT exercise_id, id FROM program_items WHERE program_id=?')
          .bind(id)
          .all<{ exercise_id: string; id: string }>()
      ).results.map(r => [r.exercise_id, r.id]),
    );
    stmts.push(...(await itemStmts(env, owner, id, b.items, current)));
  }
  await env.DB.batch(stmts);
  return json({ ok: true });
}
/** PUT /api/programs/:id/items/:item: one item's dosage and note (the timer's + and −). */
export async function updateItem(env: Env, req: Request, id: string, item: string, b: Body): Promise<Response> {
  const owner = await needAccount(env, req);
  await ownProgram(env, owner, id);
  const d = readDosage(b.dosage);
  const r = await env.DB.prepare(
    'UPDATE program_items SET reps=?, hold=?, rest=?, sets=?, set_rest=?, duration=?, load=? WHERE id=? AND program_id=?',
  )
    .bind(d.reps, d.hold, d.rest, d.sets, d.setRest, d.duration, d.load, item, id)
    .run();
  if (!r.meta.changes) fail(404, 'program.notFound');
  await env.DB.prepare('UPDATE programs SET updated=? WHERE id=?').bind(now(), id).run();
  return json({ ok: true });
}
/** DELETE /api/programs/:id: the program, its items and their check-offs. */
export async function deleteProgram(env: Env, req: Request, id: string): Promise<Response> {
  const owner = await needAccount(env, req);
  await ownProgram(env, owner, id);
  await env.DB.batch([env.DB.prepare('DELETE FROM programs WHERE id=?').bind(id), unshareStmt(env, 'program', id)]);
  return json({ ok: true });
}

const settingsOf = (p: ProgramRow) => ({
  name: p.name,
  description: p.description,
  slots: readSlots(parseJson(p.slots, [])) || [...SLOTS],
  days: readDays(parseJson(p.days, [])) || [0, 1, 2, 3, 4, 5, 6],
  positionOrder: readPositionOrder(parseJson(p.position_order, [])),
  positionsOff: POSITIONS.filter(x => parseJson<unknown[]>(p.positions_off, []).includes(x)),
});
const itemView = (r: ItemRow): ItemView => ({
  id: r.id,
  exerciseId: r.exercise_id,
  active: !!r.active,
  dosage: dosageOf(r) as Dosage,
  note: r.note,
  slots: slotsOf(r.slots),
  days: daysOf(r.days),
});

/** GET /api/programs/:id: the program, its items and their exercises, and the account's check-offs of the last weeks.
 *  A program shared with the account is read the same way, without check-offs. */
export async function programView(env: Env, req: Request, id: string, lang: Lang): Promise<Response> {
  const owner = await needAccount(env, req);
  const at = await reach(env, owner);
  const p = await readProgram(env, owner, at, id);
  const items = (await env.DB.prepare('SELECT * FROM program_items WHERE program_id=? ORDER BY pos').bind(id).all<ItemRow>()).results;
  const exRows = (
    await env.DB.prepare(
      'SELECT e.*, b.lang bank_lang FROM exercises e JOIN program_items i ON i.exercise_id=e.id JOIN banks b ON b.id=e.bank_id WHERE i.program_id=?',
    )
      .bind(id)
      .all<ExerciseRow & { bank_lang: string | null }>()
  ).results;
  // Everyone reads it in their language when it has it; its owner also gets the texts as written, for its settings.
  const mine = p.owner === owner,
    pt = localize('program', p, lang, p.lang);
  const exs = exRows.map(r => localize('exercise', r, lang, r.bank_lang).row);
  const original = mine ? originalOf('program', p, pt.row, p.lang) : null;
  const since = addDays(dayKey(new Date()), -CHECK_DAYS - 1);
  const checks = (
    await env.DB.prepare(`SELECT c.item_id item, c.day, c.slot, c.done, c.at, c.load FROM checks c JOIN program_items i ON i.id=c.item_id
    WHERE c.account=? AND i.program_id=? AND c.day>=?`)
      .bind(owner, id, since)
      .all<{ item: string; day: string; slot: Slot; done: number; at: string; load: number | null }>()
  ).results;
  const out: ProgramView = {
    id: p.id,
    ...settingsOf(pt.row),
    updated: p.updated,
    items: items.map(itemView),
    exercises: Object.fromEntries((await exerciseViews(env, exs)).map(e => [e.id, e])),
    checks: p.owner === owner ? checks.map(c => ({ ...c, done: !!c.done, load: c.load ?? null })) : [],
    ...(await accessOf(env, 'program', p, owner, at, lang)),
    machine: pt.machine,
    ...(original ? { original } : {}),
  };
  return json(out);
}

/** POST /api/checks: { ops: [{ item, day, slot, done, at }] } from this device, maybe made offline. For each item, day
 *  and slot, an operation older than the one saved is ignored. Items not the account's are ignored too (deleted since). */
export async function saveChecks(env: Env, req: Request, b: Body): Promise<Response> {
  const owner = await needAccount(env, req);
  const today = dayKey(new Date());
  const ops = (Array.isArray(b.ops) ? b.ops : [])
    .slice(0, PROGRAM_LIMITS.ops)
    .map(o => (o && typeof o === 'object' ? o : {}) as Record<string, unknown>)
    .filter(
      o =>
        typeof o.item === 'string' &&
        isDay(o.day) &&
        isSlot(o.slot) &&
        typeof o.at === 'string' &&
        !Number.isNaN(Date.parse(o.at as string)) &&
        // The device's date may be a day off the server's; older check-offs may be synced late.
        (o.day as string) <= addDays(today, 1) &&
        (o.day as string) >= addDays(today, -CHECK_DAYS * 2),
    )
    .map(
      o =>
        ({
          item: o.item as string,
          day: o.day as string,
          slot: o.slot as Slot,
          done: o.done === true,
          at: new Date(o.at as string).toISOString(),
          load: o.done === true ? dosageValue('load', o.load) : null,
        }) satisfies Check,
    );
  if (!ops.length) return json({ ok: true, saved: 0 });
  const items = [...new Set(ops.map(o => o.item))],
    mine = new Set<string>();
  for (let i = 0; i < items.length; i += 90) {
    const ids = items.slice(i, i + 90);
    for (const r of (
      await env.DB.prepare(
        `SELECT i.id FROM program_items i JOIN programs p ON p.id=i.program_id WHERE p.owner=? AND i.id IN (${placeholders(ids.length)})`,
      )
        .bind(owner, ...ids)
        .all<{ id: string }>()
    ).results)
      mine.add(r.id);
  }
  const stmts = ops
    .filter(o => mine.has(o.item))
    .map(o =>
      env.DB.prepare(`INSERT INTO checks (account, item_id, day, slot, done, at, load) VALUES (?,?,?,?,?,?,?)
    ON CONFLICT (account, item_id, day, slot) DO UPDATE SET done=excluded.done, at=excluded.at, load=excluded.load WHERE excluded.at >= checks.at`).bind(
        owner,
        o.item,
        o.day,
        o.slot,
        o.done ? 1 : 0,
        o.at,
        o.load,
      ),
    );
  if (stmts.length) await env.DB.batch(stmts);
  return json({ ok: true, saved: stmts.length });
}

/** GET /api/exercises/:id/loads: the loads the account used for the exercise, in any of its programs: for each day it
 *  was done with a load, the heaviest, the latest days first (at most LOAD_DAYS). */
export const LOAD_DAYS = 30;
export async function loadHistory(env: Env, req: Request, id: string): Promise<Response> {
  const owner = await needAccount(env, req);
  const rows = (
    await env.DB.prepare(`SELECT c.day, MAX(c.load) load FROM checks c JOIN program_items i ON i.id=c.item_id JOIN programs p ON p.id=i.program_id
    WHERE c.account=? AND p.owner=? AND i.exercise_id=? AND c.done=1 AND c.load IS NOT NULL GROUP BY c.day ORDER BY c.day DESC LIMIT ?`)
      .bind(owner, owner, id, LOAD_DAYS)
      .all<LoadPoint>()
  ).results;
  return json({ loads: rows } satisfies LoadHistory);
}
