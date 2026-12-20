// Importing a bank file (format pep-bank/1): a bank, its exercises and, if the file has one, a program of them.
// The page sends the file's images first, one by one (POST /api/images, each with its source), and replaces them by
// their ids; so this request stays small. A file whose `origin` the account already imported is not imported twice:
// the answer names the bank already there. Importing it again brings the file's tags to the exercises already there
// (matched by their key in the file): that is how tags reach a bank imported before they existed. Nothing else changes.
import type { Imported } from '../shared/api.ts';
import { json, fail, clip, rid } from './util.ts';
import { needAccount } from './account.ts';
import { insertBank, exerciseStmts, LIMITS } from './library.ts';
import { insertProgram } from './programs.ts';
import type { Body, Env } from './types.ts';
import { langOf, readI18n } from './translations.ts';
import { readTags } from '../shared/tags.ts';

/** POST /api/import */
export async function importBank(env: Env, req: Request, b: Body): Promise<Response> {
  const owner = await needAccount(env, req);
  if (b.format !== 'pep-bank/1' || !b.bank || typeof b.bank !== 'object' || !Array.isArray(b.exercises)) fail(400, 'import.badFile');
  const origin = clip(b.origin, 120);
  if (origin) {
    const had = await env.DB.prepare('SELECT id FROM banks WHERE owner=? AND origin=?').bind(owner, origin).first<string>('id');
    if (had) {
      const program = await env.DB.prepare('SELECT id FROM programs WHERE owner=? AND origin=? ORDER BY created LIMIT 1').bind(owner, origin).first<string>('id');
      const tagged = Array.isArray(b.exercises) ? (b.exercises as Body[]).flatMap(e => {
        const key = clip(e?.extKey, 80), tags = readTags(e?.tags);
        return key && tags ? [env.DB.prepare('UPDATE exercises SET tags=? WHERE bank_id=? AND ext_key=?').bind(JSON.stringify(tags), had, key)] : [];
      }) : [];
      const changed = tagged.length ? (await env.DB.batch(tagged)).reduce((n, r) => n + (r.meta.changes ?? 0), 0) : 0;
      return json({ bank: had, program: program ?? null, existing: true, tagged: changed } satisfies Imported);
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
  const bank = await insertBank(env, owner, { name: clip(bankIn.name, 120) || fail(400, 'import.badFile'), description: clip(bankIn.description, 2000),
    lang, i18n: readI18n('bank', bankIn.i18n, lang) }, origin);
  const ids: string[] = [], stmts: D1PreparedStatement[] = [];
  for (const [i, e] of exercises.entries()) {
    const id = rid();
    ids.push(id);
    // Images already sent are ids; anything else is ignored here.
    stmts.push(...await exerciseStmts(env, owner, id, bank, { ...e, images: Array.isArray(e.images) ? e.images.filter(x => typeof x === 'string') : [] }, i));
  }
  try { await env.DB.batch(stmts); }
  catch (err) { await env.DB.prepare('DELETE FROM banks WHERE id=?').bind(bank).run(); throw err; }
  let program: string | null = null;
  if (b.program && typeof b.program === 'object') {
    const p = b.program as Body;
    // The exercises chosen at first: by their key in the file; without a list, all of them.
    const active = Array.isArray(p.active) ? new Set(p.active.map(String)) : null;
    const items = exercises.map((e, i) => ({ exerciseId: ids[i], active: !active || active.has(String(e.extKey ?? '')) }));
    program = await insertProgram(env, owner, { ...p, name: clip(p.name, 120) || clip(bankIn.name, 120), items }, origin, undefined, { lang, i18n: readI18n('program', p.i18n, lang) });
  }
  return json({ bank, program } satisfies Imported);
}
