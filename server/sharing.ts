// Who reads a bank or a program, and the results shown to a group.
//
// A bank or a program is read by its owner, and by the members of the groups and sub-groups (Potluck's families) it
// is shared with; a « Banque Pep » (banks.visibility = 'public') by every signed-in account. Readers never change it:
// they may copy it (server/copies.ts). Pep keeps only the ids it is shared with (shares). Who is in a group or a
// sub-group is read in the shared database (binding PL, never written here) at each request, so someone who leaves a
// group loses access, and a newcomer gains it, without touching Pep's data. An account belongs to a group only
// through a confirmed address that is an active member's email (descaps-common's MINE).
//
// Results: an account may show the members of one of its groups how its days went (boxes ticked out of boxes
// planned, per day), opt-in, group by group (result_shares). Nothing else is shown: not its programs or exercises.
import type {
  Access,
  Attribution,
  BankSummary,
  DayResult,
  GroupResults,
  ProgramSummary,
  ShareGroup,
  ShareKind,
  ShareTarget,
  ShareView,
} from '../shared/api.ts';
import { POSITIONS, addDays, dayKey, isDay, itemSlots, readDays, readSlots, scheduledOn, SLOTS, type Position } from '../shared/rules.ts';
import { MINE, accountMembers, locale, type Lang } from 'descaps-common';
import { json, fail, now, parseJson } from './util.ts';
import { needAccount } from './account.ts';
import { localize } from './translations.ts';
import type { BankRow, Body, Env, ProgramRow } from './types.ts';

export type ItemKind = 'bank' | 'program';
/** Shares per bank or program: a few groups and their sub-groups, with room to spare. */
export const MAX_SHARES = 60;
/** How many days of results a group sees. */
export const RESULT_DAYS = 14;
/** `IN (…)` with one bound value, a JSON array: no limit on how many ids. */
const inJson = 'IN (SELECT value FROM json_each(?))';
const uniq = (xs: string[]): string[] => [...new Set(xs)];

/** Where the account stands in the shared database: its groups, and every id a share may name for it (those groups
 *  and the sub-groups of its member rows). Active members only. */
export interface Reach {
  groups: string[];
  targets: string[];
}
export async function reach(env: Env, account: string): Promise<Reach> {
  if (!env.PL) return { groups: [], targets: [] };
  const ms = (
    await env.PL.prepare(`SELECT m.id, m.group_id FROM members m WHERE m.active=1 AND ${MINE}`)
      .bind(account)
      .all<{ id: string; group_id: string }>()
  ).results;
  if (!ms.length) return { groups: [], targets: [] };
  const groups = uniq(ms.map(m => m.group_id));
  const families = (
    await env.PL.prepare(`SELECT family_id FROM member_families WHERE member_id ${inJson}`)
      .bind(JSON.stringify(ms.map(m => m.id)))
      .all<{ family_id: string }>()
  ).results.map(f => f.family_id);
  return { groups, targets: uniq([...groups, ...families]) };
}

/** The names of some groups, by id. */
export async function groupNames(env: Env, ids: string[]): Promise<Record<string, string>> {
  if (!ids.length || !env.PL) return {};
  const r = await env.PL.prepare(`SELECT id, name FROM groups WHERE id ${inJson}`)
    .bind(JSON.stringify(uniq(ids)))
    .all<{ id: string; name: string }>();
  return Object.fromEntries(r.results.map(g => [g.id, g.name]));
}

/** The SQL condition « the reader may read x » for a bank (alias b) or a program (alias p), and its values. */
function readable(kind: ItemKind, account: string, at: Reach): { where: string; binds: string[] } {
  const a = kind === 'bank' ? 'b' : 'p';
  const parts = [`${a}.owner=?`],
    binds = [account];
  if (kind === 'bank') parts.push(`b.visibility='public'`);
  if (at.targets.length) {
    parts.push(`${a}.id IN (SELECT item_id FROM shares WHERE item_kind='${kind}' AND target ${inJson})`);
    binds.push(JSON.stringify(at.targets));
  }
  return { where: `(${parts.join(' OR ')})`, binds };
}
/** A bank the account may read, or 404 (as if it did not exist). */
export async function readBank(env: Env, account: string, at: Reach, id: string): Promise<BankRow> {
  const { where, binds } = readable('bank', account, at);
  return (
    (await env.DB.prepare(`SELECT b.* FROM banks b WHERE b.id=? AND ${where}`)
      .bind(id, ...binds)
      .first<BankRow>()) || fail(404, 'bank.notFound')
  );
}
/** A program the account may read, or 404. */
export async function readProgram(env: Env, account: string, at: Reach, id: string): Promise<ProgramRow> {
  const { where, binds } = readable('program', account, at);
  return (
    (await env.DB.prepare(`SELECT p.* FROM programs p WHERE p.id=? AND ${where}`)
      .bind(id, ...binds)
      .first<ProgramRow>()) || fail(404, 'program.notFound')
  );
}

interface ShareRow {
  kind: ShareKind;
  target: string;
  group_id: string;
}
const shareRows = async (env: Env, kind: ItemKind, id: string): Promise<ShareRow[]> =>
  (await env.DB.prepare('SELECT kind, target, group_id FROM shares WHERE item_kind=? AND item_id=?').bind(kind, id).all<ShareRow>())
    .results;

/** The owner's name for a reader: their member name in a group both are in (the reader's groups), else null. */
export async function authorName(env: Env, owner: string, readerGroups: string[]): Promise<string | null> {
  if (!env.PL || !readerGroups.length) return null;
  const ms = await accountMembers(env.PL, owner);
  return ms.find(m => readerGroups.includes(m.group_id) && m.name?.trim())?.name.trim() ?? null;
}
/** The account's name in its groups (the most used), to credit it on a copy made by someone of a group. */
export async function ownName(env: Env, account: string): Promise<string | null> {
  if (!env.PL) return null;
  const counts = new Map<string, number>();
  for (const m of await accountMembers(env.PL, account))
    if (m.name?.trim()) counts.set(m.name.trim(), (counts.get(m.name.trim()) || 0) + 1);
  return [...counts].sort((x, y) => y[1] - x[1])[0]?.[0] ?? null;
}

/** Share views with their names (and ids, for the owner's picker). A sub-group gone from the shared database is left out. */
async function shareViews(env: Env, rows: ShareRow[], withIds: boolean, lang: Lang): Promise<ShareView[]> {
  if (!rows.length || !env.PL) return [];
  const groups = await groupNames(
    env,
    rows.map(r => r.group_id),
  );
  const fams = rows.filter(r => r.kind === 'family').map(r => r.target);
  const famNames: Record<string, string> = fams.length
    ? Object.fromEntries(
        (
          await env.PL.prepare(`SELECT id, name FROM families WHERE id ${inJson}`)
            .bind(JSON.stringify(fams))
            .all<{ id: string; name: string }>()
        ).results.map(f => [f.id, f.name]),
      )
    : {};
  const cmp = new Intl.Collator(locale(lang)).compare;
  return rows
    .filter(r => groups[r.group_id] && (r.kind === 'group' || famNames[r.target]))
    .map(r => ({
      kind: r.kind,
      name: r.kind === 'group' ? groups[r.group_id]! : famNames[r.target]!,
      group: groups[r.group_id]!,
      ...(withIds ? { id: r.target } : {}),
    }))
    .sort((a, b) => cmp(a.group, b.group) || (a.kind === b.kind ? cmp(a.name, b.name) : a.kind === 'group' ? -1 : 1));
}

/** How a bank or a program reaches the reader: theirs, a Banque Pep, or shared in some of their groups (by whom). */
export async function accessOf(
  env: Env,
  kind: ItemKind,
  row: BankRow | ProgramRow,
  account: string,
  at: Reach,
  lang: Lang,
): Promise<Access> {
  const official = kind === 'bank' && (row as BankRow).visibility === 'public';
  const attribution = parseJson<Attribution | null>(row.attribution, null);
  const rows = await shareRows(env, kind, row.id);
  if (row.owner === account)
    return { mine: true, official, author: null, sharedIn: [], shares: await shareViews(env, rows, true, lang), attribution };
  const mine = rows.filter(r => at.targets.includes(r.target));
  const groups = await groupNames(
    env,
    mine.map(r => r.group_id),
  );
  return {
    mine: false,
    official,
    author: official ? null : await authorName(env, row.owner, at.groups),
    sharedIn: uniq(Object.values(groups)),
    shares: [],
    attribution,
  };
}

/** The shares the owner chose, checked: each a group they belong to, or a sub-group of such a group. A sub-group gone
 *  from the shared database is dropped; a group or sub-group of a group not theirs is refused. */
export async function chosenShares(env: Env, account: string, raw: unknown): Promise<ShareRow[]> {
  if (!Array.isArray(raw)) fail(400, 'share.bad');
  if (raw.length > MAX_SHARES) fail(400, 'share.bad');
  const wanted = new Map<string, ShareKind>();
  for (const x of raw) {
    const t = x as Partial<ShareTarget> | null;
    if (!t || typeof t.id !== 'string' || !t.id || (t.kind !== 'group' && t.kind !== 'family')) fail(400, 'share.bad');
    wanted.set(t.id, t.kind);
  }
  if (!wanted.size) return [];
  const { groups } = await reach(env, account);
  const out: ShareRow[] = [];
  for (const [id, kind] of wanted)
    if (kind === 'group') {
      if (!groups.includes(id)) fail(403, 'share.notYourGroup');
      out.push({ kind, target: id, group_id: id });
    }
  const fams = [...wanted].filter(([, k]) => k === 'family').map(([id]) => id);
  if (fams.length) {
    if (!env.PL) fail(403, 'share.notYourGroup');
    const found = new Map(
      (
        await env.PL.prepare(`SELECT id, group_id FROM families WHERE id ${inJson}`)
          .bind(JSON.stringify(fams))
          .all<{ id: string; group_id: string }>()
      ).results.map(f => [f.id, f.group_id]),
    );
    for (const id of fams) {
      const g = found.get(id);
      if (g === undefined) continue;
      if (!groups.includes(g)) fail(403, 'share.notYourGroup');
      out.push({ kind: 'family', target: id, group_id: g });
    }
  }
  return out;
}
/** The statements that make a bank's or a program's shares exactly these. */
export const shareStmts = (env: Env, kind: ItemKind, id: string, rows: ShareRow[]): D1PreparedStatement[] => [
  env.DB.prepare('DELETE FROM shares WHERE item_kind=? AND item_id=?').bind(kind, id),
  ...rows.map(r =>
    env.DB.prepare('INSERT OR IGNORE INTO shares (item_kind, item_id, kind, target, group_id, created) VALUES (?,?,?,?,?,?)').bind(
      kind,
      id,
      r.kind,
      r.target,
      r.group_id,
      now(),
    ),
  ),
];
/** The statement that forgets a deleted bank's or program's shares. */
export const unshareStmt = (env: Env, kind: ItemKind, id: string): D1PreparedStatement =>
  env.DB.prepare('DELETE FROM shares WHERE item_kind=? AND item_id=?').bind(kind, id);

/** GET /api/share-options: the account's groups, each with its sub-groups, for the picker. */
export async function shareOptions(env: Env, req: Request, lang: Lang): Promise<Response> {
  const account = await needAccount(env, req);
  const { groups } = await reach(env, account);
  if (!groups.length || !env.PL) return json([] satisfies ShareGroup[]);
  const names = await groupNames(env, groups),
    cmp = new Intl.Collator(locale(lang)).compare;
  const fams = (
    await env.PL.prepare(`SELECT id, group_id, name FROM families WHERE group_id ${inJson} ORDER BY pos, name`)
      .bind(JSON.stringify(groups))
      .all<{ id: string; group_id: string; name: string }>()
  ).results;
  return json(
    groups
      .filter(g => names[g])
      .map(g => ({ id: g, name: names[g]!, families: fams.filter(f => f.group_id === g).map(f => ({ id: f.id, name: f.name })) }))
      .sort((a, b) => cmp(a.name, b.name)) satisfies ShareGroup[],
  );
}

/** What the account's groups share with it (not its own), and the Banques Pep, for the home page's lists. */
export async function sharedLists(
  env: Env,
  account: string,
  at: Reach,
  lang: Lang,
): Promise<{ pepBanks: BankSummary[]; banks: BankSummary[]; programs: ProgramSummary[] }> {
  // Others' banks and programs are named in the reader's language when they have it.
  type Texts = { name: string; description: string | null; lang?: string | null; i18n?: string | null };
  const local = <T extends Texts>(kind: 'bank' | 'program', x: T): Omit<T, 'lang' | 'i18n'> => {
    const { lang: src, i18n, ...rest } = localize(kind, x, lang, x.lang ?? null).row;
    return rest;
  };
  const cmp = new Intl.Collator(locale(lang)).compare;
  const pepBanks = (
    await env.DB.prepare(`SELECT b.id, b.name, b.description, b.updated, b.lang, b.i18n, (SELECT COUNT(*) FROM exercises e WHERE e.bank_id=b.id) count
    FROM banks b WHERE b.visibility='public'`).all<BankSummary & Texts>()
  ).results
    .map(b => ({ ...local('bank', b), official: true }))
    .sort((a, b) => cmp(a.name, b.name));
  if (!at.targets.length) return { pepBanks, banks: [], programs: [] };
  const t = JSON.stringify(at.targets);
  const banks = (
    await env.DB.prepare(`SELECT b.id, b.owner, b.name, b.description, b.updated, b.lang, b.i18n, (SELECT COUNT(*) FROM exercises e WHERE e.bank_id=b.id) count
    FROM banks b WHERE b.owner<>? AND b.visibility<>'public' AND b.id IN (SELECT item_id FROM shares WHERE item_kind='bank' AND target ${inJson}) ORDER BY b.name COLLATE NOCASE`)
      .bind(account, t)
      .all<BankSummary & Texts & { owner: string }>()
  ).results.map(b => local('bank', b));
  const programs = (
    await env.DB.prepare(`SELECT p.id, p.owner, p.name, p.description, p.updated, p.lang, p.i18n, (SELECT COUNT(*) FROM program_items i WHERE i.program_id=p.id AND i.active=1) count
    FROM programs p WHERE p.owner<>? AND p.id IN (SELECT item_id FROM shares WHERE item_kind='program' AND target ${inJson}) ORDER BY p.name COLLATE NOCASE`)
      .bind(account, t)
      .all<ProgramSummary & Texts & { owner: string }>()
  ).results.map(p => local('program', p));
  // The owners' names, and the groups each one is shared in, for the reader.
  const owners = uniq([...banks, ...programs].map(x => x.owner));
  const names = Object.fromEntries(await Promise.all(owners.map(async o => [o, await authorName(env, o, at.groups)] as const)));
  const ids = [...banks, ...programs].map(x => x.id);
  const rows = ids.length
    ? (
        await env.DB.prepare(`SELECT item_id, group_id FROM shares WHERE item_id ${inJson} AND target ${inJson}`)
          .bind(JSON.stringify(ids), t)
          .all<{ item_id: string; group_id: string }>()
      ).results
    : [];
  const gnames = await groupNames(
    env,
    rows.map(r => r.group_id),
  );
  const sharedIn = (id: string): string[] =>
    uniq(
      rows
        .filter(r => r.item_id === id)
        .map(r => gnames[r.group_id])
        .filter((x): x is string => !!x),
    );
  const strip = <T extends { owner: string; id: string }>(x: T) => {
    const { owner, ...rest } = x;
    return { ...rest, author: names[owner] ?? null, sharedIn: sharedIn(x.id) };
  };
  return { pepBanks, banks: banks.map(strip), programs: programs.map(strip) };
}

// ---------- Results shown to a group ----------

/** An account's results for some days: per day, boxes ticked out of boxes planned, over its programs. */
async function resultsOf(env: Env, account: string, days: string[]): Promise<DayResult[]> {
  const programs = (
    await env.DB.prepare('SELECT id, slots, days, positions_off FROM programs WHERE owner=?')
      .bind(account)
      .all<{ id: string; slots: string; days: string; positions_off: string }>()
  ).results;
  const items = (
    await env.DB.prepare(`SELECT i.id, i.program_id, i.active, i.slots, i.days, e.position FROM program_items i JOIN programs p ON p.id=i.program_id
    JOIN exercises e ON e.id=i.exercise_id WHERE p.owner=?`)
      .bind(account)
      .all<{ id: string; program_id: string; active: number; slots: string | null; days: string | null; position: string }>()
  ).results;
  const done = (
    await env.DB.prepare(`SELECT c.day, c.item_id FROM checks c WHERE c.account=? AND c.done=1 AND c.day>=? AND c.day<=?`)
      .bind(account, days[0], days[days.length - 1])
      .all<{ day: string; item_id: string }>()
  ).results;
  const byId = new Map(
    programs.map(p => [
      p.id,
      {
        slots: readSlots(parseJson(p.slots, [])) || [...SLOTS],
        days: readDays(parseJson(p.days, [])) || [0, 1, 2, 3, 4, 5, 6],
        off: POSITIONS.filter(x => parseJson<unknown[]>(p.positions_off, []).includes(x)) as Position[],
      },
    ]),
  );
  const shown = items.filter(i => i.active && byId.has(i.program_id) && !byId.get(i.program_id)!.off.includes(i.position as Position));
  const shownIds = new Set(shown.map(i => i.id));
  return days.map(day => {
    let planned = 0;
    for (const i of shown) {
      const p = byId.get(i.program_id)!,
        it = {
          active: true,
          slots: i.slots == null ? null : readSlots(parseJson(i.slots, [])),
          days: i.days == null ? null : readDays(parseJson(i.days, [])),
        };
      if (scheduledOn(p, it, day)) planned += itemSlots(p, it).length;
    }
    return { day, done: Math.min(planned, done.filter(d => d.day === day && shownIds.has(d.item_id)).length), planned };
  });
}

/** GET /api/groups?today=YYYY-MM-DD: the account's groups, whether it shows its results to each, and the results of
 *  the members who show theirs (the last two weeks, up to the reader's today). */
export async function groupsView(env: Env, req: Request, lang: Lang): Promise<Response> {
  const account = await needAccount(env, req);
  if (!env.PL) return json([] satisfies GroupResults[]);
  const mine = await accountMembers(env.PL, account);
  const groups = uniq(mine.map(m => m.group_id));
  if (!groups.length) return json([] satisfies GroupResults[]);
  const server = dayKey(new Date()),
    asked = new URL(req.url).searchParams.get('today');
  // The reader's date may be a day off the server's.
  const today = isDay(asked) && asked >= addDays(server, -1) && asked <= addDays(server, 1) ? asked : server;
  const days = Array.from({ length: RESULT_DAYS }, (_, i) => addDays(today, i - RESULT_DAYS + 1));
  const names = await groupNames(env, groups);
  const shares = (
    await env.DB.prepare(`SELECT account, group_id FROM result_shares WHERE group_id ${inJson}`)
      .bind(JSON.stringify(groups))
      .all<{ account: string; group_id: string }>()
  ).results;
  // Each account is counted once, whatever the number of groups it shows its results to.
  const results = new Map<string, DayResult[]>();
  for (const a of uniq(shares.map(s => s.account))) results.set(a, await resultsOf(env, a, days));
  const cmp = new Intl.Collator(locale(lang)).compare;
  const out: GroupResults[] = [];
  for (const g of groups.filter(g => names[g])) {
    const people: GroupResults['people'] = [];
    for (const s of shares.filter(s => s.group_id === g)) {
      // Still an active member of the group: their name there; someone who left is not shown.
      const ms = s.account === account ? mine : await accountMembers(env.PL, s.account);
      const m = ms.find(x => x.group_id === g);
      if (m) people.push({ name: m.name, me: s.account === account, days: results.get(s.account)! });
    }
    people.sort((a, b) => Number(b.me) - Number(a.me) || cmp(a.name, b.name));
    out.push({ id: g, name: names[g]!, sharing: shares.some(s => s.group_id === g && s.account === account), people });
  }
  return json(out.sort((a, b) => cmp(a.name, b.name)));
}

/** PUT /api/groups/:id/results { share }: shows (or stops showing) the account's results to one of its groups. */
export async function setResultShare(env: Env, req: Request, group: string, b: Body): Promise<Response> {
  const account = await needAccount(env, req);
  const { groups } = await reach(env, account);
  if (!groups.includes(group)) fail(404, 'group.notFound');
  if (b.share === true)
    await env.DB.prepare('INSERT OR IGNORE INTO result_shares (account, group_id, created) VALUES (?,?,?)')
      .bind(account, group, now())
      .run();
  else await env.DB.prepare('DELETE FROM result_shares WHERE account=? AND group_id=?').bind(account, group).run();
  return json({ ok: true });
}
