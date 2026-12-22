// Reminders: Web Push notifications at the times an account chose, only on days when what a reminder is about still
// has exercises to check off. An account has a list of reminders (time, days of the week, one program or all of them);
// each device turns reminders on from the « Reminders » page (#reminders): its subscription to its browser's push
// service is kept here with the account, the device's timezone and language. Every device with reminders on gets the
// account's reminders, at their time on its own clock.
//
// Pages Functions cannot run on a schedule: the Worker in worker/ (a cron trigger every quarter hour, bound to the same
// database) calls runReminders(). The routes below are the page's (and the service worker's, when the browser renews a
// subscription). The rules of what is due are in shared/reminders.ts, sending in server/webpush.ts.
import type { Lang } from 'descaps-common';
import { SLOTS, readDays, readSlots, type CheckLike, type Slot } from '../shared/rules.ts';
import {
  DEFAULT_REMINDER_TIME,
  MAX_REMINDERS,
  readReminderTime,
  readTimezone,
  reminderFor,
  reminderUrl,
  rulesDue,
  timeText,
  type Reminder,
  type ReminderProgram,
  type ReminderRule,
} from '../shared/reminders.ts';
import type { ReminderStatus, ReminderView } from '../shared/api.ts';
import { json, fail, now, rid, parseJson } from './util.ts';
import { needAccount } from './account.ts';
import { t } from './i18n.ts';
import { langOf, localize } from './translations.ts';
import { gone, readTarget, sendPush, type PushTarget, type Vapid } from './webpush.ts';
import type { Body, Env, ProgramRow } from './types.ts';

/** The devices one account may have reminders on. */
export const MAX_DEVICES = 20;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

export interface PushRow {
  endpoint: string;
  account: string;
  p256dh: string;
  auth: string;
  tz: string;
  lang: string;
  created: string;
  updated: string;
}
export interface ReminderRow {
  id: string;
  account: string;
  time: number;
  days: string;
  program_id: string | null;
  created: string;
}
const ruleOf = (r: ReminderRow): ReminderRule => ({
  id: r.id,
  time: r.time,
  days: readDays(parseJson(r.days, [])) ?? EVERY_DAY,
  program: r.program_id,
});
const viewOf = (r: ReminderRow): ReminderView => {
  const x = ruleOf(r);
  return { id: x.id, time: timeText(x.time), days: x.days, program: x.program };
};

/** The VAPID keys, when both are set (VAPID_PUBLIC_KEY a variable, VAPID_PRIVATE_KEY a secret). */
export function vapidOf(env: Env): Vapid | null {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return null;
  return {
    publicKey: env.VAPID_PUBLIC_KEY,
    privateKey: env.VAPID_PRIVATE_KEY,
    subject: env.VAPID_SUBJECT || env.PEP_URL || 'https://pep.descaps.ca',
  };
}
const endpointOf = (b: Body): string => (typeof b.endpoint === 'string' ? b.endpoint : '');
const targetOf = (r: PushRow): PushTarget => ({ endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth });

/** POST /api/reminders/status { endpoint? }: whether the server sends reminders and its public key, this device's
 *  settings when it has reminders on, the account's reminders (by time) and its programs (to pick from). */
export async function reminderStatus(env: Env, req: Request, b: Body, lang: Lang): Promise<Response> {
  const account = await needAccount(env, req);
  const v = vapidOf(env),
    endpoint = endpointOf(b);
  const r = endpoint
    ? await env.DB.prepare('SELECT * FROM push_subscriptions WHERE endpoint=? AND account=?').bind(endpoint, account).first<PushRow>()
    : null;
  const rules = (await env.DB.prepare('SELECT * FROM reminders WHERE account=? ORDER BY time, created').bind(account).all<ReminderRow>())
    .results;
  const programs = (await env.DB.prepare('SELECT * FROM programs WHERE owner=? ORDER BY name').bind(account).all<ProgramRow>()).results;
  const out: ReminderStatus = {
    available: !!v,
    publicKey: v?.publicKey ?? null,
    device: r ? { tz: r.tz } : null,
    reminders: rules.map(viewOf),
    programs: programs.map(p => ({ id: p.id, name: localize('program', p, lang, p.lang).row.name })),
  };
  return json(out);
}

/** PUT /api/reminders { subscription, tz, lang }: turns reminders on for this device (again: its timezone and language
 *  are updated). An account without any reminder gets a first one, every day at 18:00, for all its programs. */
export async function saveReminders(env: Env, req: Request, b: Body): Promise<Response> {
  const account = await needAccount(env, req);
  if (!vapidOf(env)) fail(503, 'reminder.unavailable');
  const target = readTarget(b.subscription) || fail(400, 'reminder.badSubscription');
  const tz = readTimezone(b.tz) || fail(400, 'reminder.badTimezone');
  const lang = langOf(b.lang) || 'fr',
    at = now();
  const n = await env.DB.prepare('SELECT COUNT(*) n FROM push_subscriptions WHERE account=? AND endpoint<>?')
    .bind(account, target.endpoint)
    .first<number>('n');
  if ((n ?? 0) >= MAX_DEVICES) fail(403, 'reminder.tooMany', { max: MAX_DEVICES });
  const stmts = [
    // The same device signed in to another account since: it now reminds this one.
    env.DB.prepare(`INSERT INTO push_subscriptions (endpoint, account, p256dh, auth, tz, lang, created, updated) VALUES (?,?,?,?,?,?,?,?)
      ON CONFLICT (endpoint) DO UPDATE SET account=excluded.account, p256dh=excluded.p256dh, auth=excluded.auth, tz=excluded.tz, lang=excluded.lang, updated=excluded.updated`).bind(
      target.endpoint,
      account,
      target.p256dh,
      target.auth,
      tz,
      lang,
      at,
      at,
    ),
    env.DB.prepare(
      `INSERT INTO reminders (id, account, time, days, program_id, created) SELECT ?,?,?,?,NULL,? WHERE NOT EXISTS (SELECT 1 FROM reminders WHERE account=?)`,
    ).bind(rid(), account, DEFAULT_REMINDER_TIME, JSON.stringify(EVERY_DAY), at, account),
  ];
  await env.DB.batch(stmts);
  return json({ ok: true });
}

/** A reminder's settings from untrusted input, over the current ones: a quarter-hour time, at least one day, and the
 *  account's own program (or none: all of them). */
async function readRule(env: Env, account: string, b: Body, cur: { time: number; days: number[]; program: string | null }) {
  const time = b.time === undefined ? cur.time : (readReminderTime(b.time) ?? fail(400, 'reminder.badTime'));
  const days = b.days === undefined ? cur.days : readDays(b.days);
  if (!days?.length) fail(400, 'reminder.noDay');
  let program = cur.program;
  if (b.program !== undefined) {
    program = typeof b.program === 'string' && b.program ? b.program : null;
    if (program && !(await env.DB.prepare('SELECT 1 FROM programs WHERE id=? AND owner=?').bind(program, account).first()))
      fail(400, 'reminder.badProgram');
  }
  return { time, days, program };
}
/** POST /api/reminders/rules { time, days, program }: a new reminder for the account. */
export async function createRule(env: Env, req: Request, b: Body): Promise<Response> {
  const account = await needAccount(env, req);
  const n = await env.DB.prepare('SELECT COUNT(*) n FROM reminders WHERE account=?').bind(account).first<number>('n');
  if ((n ?? 0) >= MAX_REMINDERS) fail(403, 'reminder.tooManyRules', { max: MAX_REMINDERS });
  const r = await readRule(env, account, b, { time: DEFAULT_REMINDER_TIME, days: EVERY_DAY, program: null });
  const row: ReminderRow = { id: rid(), account, time: r.time, days: JSON.stringify(r.days), program_id: r.program, created: now() };
  await env.DB.prepare('INSERT INTO reminders (id, account, time, days, program_id, created) VALUES (?,?,?,?,?,?)')
    .bind(row.id, account, row.time, row.days, row.program_id, row.created)
    .run();
  return json(viewOf(row));
}
/** PUT /api/reminders/rules/:id { time?, days?, program? }: changes one of the account's reminders. */
export async function updateRule(env: Env, req: Request, id: string, b: Body): Promise<Response> {
  const account = await needAccount(env, req);
  const cur =
    (await env.DB.prepare('SELECT * FROM reminders WHERE id=? AND account=?').bind(id, account).first<ReminderRow>()) ||
    fail(404, 'reminder.ruleNotFound');
  const r = await readRule(env, account, b, ruleOf(cur));
  const row = { ...cur, time: r.time, days: JSON.stringify(r.days), program_id: r.program };
  await env.DB.prepare('UPDATE reminders SET time=?, days=?, program_id=? WHERE id=?').bind(row.time, row.days, row.program_id, id).run();
  return json(viewOf(row));
}
/** DELETE /api/reminders/rules/:id */
export async function deleteRule(env: Env, req: Request, id: string): Promise<Response> {
  const account = await needAccount(env, req);
  const r = await env.DB.prepare('DELETE FROM reminders WHERE id=? AND account=?').bind(id, account).run();
  if (!r.meta.changes) fail(404, 'reminder.ruleNotFound');
  return json({ ok: true });
}

/** POST /api/reminders/off { endpoint }: turns reminders off for this device. */
export async function reminderOff(env: Env, req: Request, b: Body): Promise<Response> {
  const account = await needAccount(env, req);
  await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint=? AND account=?').bind(endpointOf(b), account).run();
  return json({ ok: true });
}

/** POST /api/reminders/renew { oldEndpoint, subscription }: the browser replaced its subscription (the service worker's
 *  pushsubscriptionchange); the device keeps its settings. */
export async function renewReminders(env: Env, req: Request, b: Body): Promise<Response> {
  const account = await needAccount(env, req);
  const target = readTarget(b.subscription) || fail(400, 'reminder.badSubscription');
  const old = typeof b.oldEndpoint === 'string' ? b.oldEndpoint : '';
  const r = await env.DB.prepare(`UPDATE push_subscriptions SET endpoint=?, p256dh=?, auth=?, updated=? WHERE endpoint=? AND account=?
    AND NOT EXISTS (SELECT 1 FROM push_subscriptions WHERE endpoint=?)`)
    .bind(target.endpoint, target.p256dh, target.auth, now(), old, account, target.endpoint)
    .run();
  if (!r.meta.changes) fail(404, 'reminder.notFound');
  return json({ ok: true });
}

/** POST /api/reminders/test { endpoint }: a notification now, to see that reminders reach this device. */
export async function testReminder(env: Env, req: Request, b: Body): Promise<Response> {
  const account = await needAccount(env, req);
  const v = vapidOf(env) || fail(503, 'reminder.unavailable');
  const r =
    (await env.DB.prepare('SELECT * FROM push_subscriptions WHERE endpoint=? AND account=?')
      .bind(endpointOf(b), account)
      .first<PushRow>()) || fail(404, 'reminder.notFound');
  const lang = langOf(r.lang) || 'fr';
  const status = await sendPush(
    targetOf(r),
    JSON.stringify({ title: t(lang, 'reminder.testTitle'), body: t(lang, 'reminder.testBody'), url: '/#reminders', tag: 'pep-test' }),
    v,
    600,
  );
  if (gone(status)) {
    await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint=?').bind(r.endpoint).run();
    fail(410, 'reminder.notFound');
  }
  if (status >= 400) fail(502, 'reminder.testFailed');
  return json({ ok: true });
}

/** A reminder's notification, in the device's language. */
export function reminderMessage(r: Reminder, lang: Lang): { title: string; body: string; url: string; tag: string } {
  const n = r.programs.reduce((s, p) => s + p.left, 0);
  return {
    title: t(lang, 'reminder.title'),
    body: t(lang, 'reminder.body', { n, programs: r.programs.map(p => p.name).join(', ') }),
    url: reminderUrl(r),
    // A later reminder of the same day replaces an earlier one left unread.
    tag: 'pep-' + r.day,
  };
}

/** The account's programs as reminders read them, in a language (their names as the day page shows them). */
async function programsOf(env: Env, account: string, lang: Lang): Promise<ReminderProgram[]> {
  const programs = (await env.DB.prepare('SELECT * FROM programs WHERE owner=?').bind(account).all<ProgramRow>()).results;
  if (!programs.length) return [];
  const items = (
    await env.DB.prepare(`SELECT i.id, i.program_id, i.active, i.slots, i.days, e.position FROM program_items i
    JOIN programs p ON p.id=i.program_id JOIN exercises e ON e.id=i.exercise_id WHERE p.owner=?`)
      .bind(account)
      .all<{ id: string; program_id: string; active: number; slots: string | null; days: string | null; position: string }>()
  ).results;
  return programs.map(p => ({
    id: p.id,
    name: localize('program', p, lang, p.lang).row.name,
    slots: readSlots(parseJson(p.slots, [])) || [...SLOTS],
    days: readDays(parseJson(p.days, [])) || [0, 1, 2, 3, 4, 5, 6],
    positionsOff: parseJson<string[]>(p.positions_off, []),
    items: items
      .filter(i => i.program_id === p.id)
      .map(i => ({
        id: i.id,
        active: !!i.active,
        position: i.position,
        slots: i.slots == null ? null : readSlots(parseJson(i.slots, [])),
        days: i.days == null ? null : readDays(parseJson(i.days, [])),
      })),
  }));
}

/** Sends the reminders due at an instant (the Worker's cron). Each reminder is considered once a day per device: marked
 *  first, then sent when what it is about has exercises left; reminders due together make one notification. A
 *  subscription the push service no longer knows (404, 410) is removed. `send`: sendPush, or a stand-in in the tests. */
export async function runReminders(env: Env, at: Date, send: typeof sendPush = sendPush): Promise<{ sent: number; removed: number }> {
  const v = vapidOf(env);
  if (!v) {
    console.log('Reminders: VAPID keys not set');
    return { sent: 0, removed: 0 };
  }
  const subs = (await env.DB.prepare('SELECT * FROM push_subscriptions').all<PushRow>()).results;
  if (!subs.length) return { sent: 0, removed: 0 };
  const rules = new Map<string, ReminderRule[]>();
  for (const r of (await env.DB.prepare('SELECT * FROM reminders').all<ReminderRow>()).results)
    rules.set(r.account, [...(rules.get(r.account) ?? []), ruleOf(r)]);
  const sends = new Map<string, Record<string, string>>();
  for (const x of (
    await env.DB.prepare('SELECT endpoint, reminder_id, day FROM reminder_sends').all<{
      endpoint: string;
      reminder_id: string;
      day: string;
    }>()
  ).results)
    sends.set(x.endpoint, { ...sends.get(x.endpoint), [x.reminder_id]: x.day });
  const due = subs
    .map(r => ({ r, due: rulesDue(rules.get(r.account) ?? [], r.tz, sends.get(r.endpoint) ?? {}, at) }))
    .filter((x): x is { r: PushRow; due: { day: string; rules: ReminderRule[] } } => !!x.due);
  if (!due.length) return { sent: 0, removed: 0 };
  // Marked before sending: a run that fails halfway never sends the same reminder twice.
  await env.DB.batch(
    due.flatMap(({ r, due: d }) =>
      d.rules.map(x =>
        env.DB.prepare(`INSERT INTO reminder_sends (endpoint, reminder_id, day) VALUES (?,?,?)
    ON CONFLICT (endpoint, reminder_id) DO UPDATE SET day=excluded.day`).bind(r.endpoint, x.id, d.day),
      ),
    ),
  );
  let sent = 0,
    removed = 0;
  const cache = new Map<string, ReminderProgram[]>();
  for (const { r, due: d } of due) {
    const lang = langOf(r.lang) || 'fr',
      key = r.account + '|' + lang;
    if (!cache.has(key)) cache.set(key, await programsOf(env, r.account, lang));
    const programs = cache.get(key)!;
    if (!programs.length) continue;
    const checks = (
      await env.DB.prepare('SELECT item_id item, day, slot, done, at FROM checks WHERE account=? AND day=?')
        .bind(r.account, d.day)
        .all<{ item: string; day: string; slot: Slot; done: number; at: string }>()
    ).results.map(c => ({ ...c, done: !!c.done }) satisfies CheckLike);
    const reminder = reminderFor(programs, checks, d.day, d.rules);
    if (!reminder) continue;
    try {
      const status = await send(targetOf(r), JSON.stringify(reminderMessage(reminder, lang)), v);
      if (gone(status)) {
        await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint=?').bind(r.endpoint).run();
        removed++;
      } else if (status < 400) sent++;
    } catch (e) {
      console.log('Reminders:', (e as Error).message);
    }
  }
  return { sent, removed };
}
