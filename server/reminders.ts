// Reminders: Web Push notifications at the times of the day a program uses (its slots), only on days and slots with
// exercises still to check off. A device turns them on from the « Reminders » page (#reminders): its subscription to
// its browser's push service is kept here with the account, the device's timezone and language, and a time per slot.
//
// Pages Functions cannot run on a schedule: the Worker in worker/ (a cron trigger every few minutes, bound to the same
// database) calls runReminders(). The routes below are the page's (and the service worker's, when the browser renews a
// subscription). The rules of what is due are in shared/reminders.ts, sending in server/webpush.ts.
import type { Lang } from 'descaps-common';
import { SLOTS, readDays, readSlots, type CheckLike, type Slot } from '../shared/rules.ts';
import { readTimes, readTimezone, reminderFor, reminderUrl, slotsDue, timeText, type Reminder, type ReminderProgram } from '../shared/reminders.ts';
import type { ReminderStatus } from '../shared/api.ts';
import { json, fail, now, parseJson } from './util.ts';
import { needAccount } from './account.ts';
import { t } from './i18n.ts';
import { langOf, localize } from './translations.ts';
import { gone, readTarget, sendPush, type PushTarget, type Vapid } from './webpush.ts';
import type { Body, Env, ProgramRow } from './types.ts';

/** The devices one account may have reminders on. */
export const MAX_DEVICES = 20;

export interface PushRow {
  endpoint: string; account: string; p256dh: string; auth: string; tz: string; lang: string;
  morning: number; noon: number; evening: number;
  sent_morning: string | null; sent_noon: string | null; sent_evening: string | null;
  created: string; updated: string;
}

/** The VAPID keys, when both are set (VAPID_PUBLIC_KEY a variable, VAPID_PRIVATE_KEY a secret). */
export function vapidOf(env: Env): Vapid | null {
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return null;
  return { publicKey: env.VAPID_PUBLIC_KEY, privateKey: env.VAPID_PRIVATE_KEY, subject: env.VAPID_SUBJECT || env.PEP_URL || 'https://pep.descaps.ca' };
}
const endpointOf = (b: Body): string => typeof b.endpoint === 'string' ? b.endpoint : '';
const targetOf = (r: PushRow): PushTarget => ({ endpoint: r.endpoint, p256dh: r.p256dh, auth: r.auth });

/** POST /api/reminders/status { endpoint? }: whether the server sends reminders, its public key, and this device's settings. */
export async function reminderStatus(env: Env, req: Request, b: Body): Promise<Response> {
  const account = await needAccount(env, req);
  const v = vapidOf(env), endpoint = endpointOf(b);
  const r = endpoint ? await env.DB.prepare('SELECT * FROM push_subscriptions WHERE endpoint=? AND account=?').bind(endpoint, account).first<PushRow>() : null;
  const out: ReminderStatus = {
    available: !!v, publicKey: v?.publicKey ?? null,
    device: r ? { tz: r.tz, times: { morning: timeText(r.morning), noon: timeText(r.noon), evening: timeText(r.evening) } } : null
  };
  return json(out);
}

/** PUT /api/reminders { subscription, tz, lang, times }: turns reminders on for this device, or changes its times. */
export async function saveReminders(env: Env, req: Request, b: Body): Promise<Response> {
  const account = await needAccount(env, req);
  if (!vapidOf(env)) fail(503, 'reminder.unavailable');
  const target = readTarget(b.subscription) || fail(400, 'reminder.badSubscription');
  const tz = readTimezone(b.tz) || fail(400, 'reminder.badTimezone');
  const times = readTimes(b.times), lang = langOf(b.lang) || 'fr', at = now();
  const n = await env.DB.prepare('SELECT COUNT(*) n FROM push_subscriptions WHERE account=? AND endpoint<>?').bind(account, target.endpoint).first<number>('n');
  if ((n ?? 0) >= MAX_DEVICES) fail(403, 'reminder.tooMany', { max: MAX_DEVICES });
  // The same device signed in to another account since: it now reminds this one.
  await env.DB.prepare(`INSERT INTO push_subscriptions (endpoint, account, p256dh, auth, tz, lang, morning, noon, evening, created, updated) VALUES (?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT (endpoint) DO UPDATE SET account=excluded.account, p256dh=excluded.p256dh, auth=excluded.auth, tz=excluded.tz, lang=excluded.lang,
      morning=excluded.morning, noon=excluded.noon, evening=excluded.evening, updated=excluded.updated`)
    .bind(target.endpoint, account, target.p256dh, target.auth, tz, lang, times.morning, times.noon, times.evening, at, at).run();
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
    AND NOT EXISTS (SELECT 1 FROM push_subscriptions WHERE endpoint=?)`).bind(target.endpoint, target.p256dh, target.auth, now(), old, account, target.endpoint).run();
  if (!r.meta.changes) fail(404, 'reminder.notFound');
  return json({ ok: true });
}

/** POST /api/reminders/test { endpoint }: a notification now, to see that reminders reach this device. */
export async function testReminder(env: Env, req: Request, b: Body): Promise<Response> {
  const account = await needAccount(env, req);
  const v = vapidOf(env) || fail(503, 'reminder.unavailable');
  const r = await env.DB.prepare('SELECT * FROM push_subscriptions WHERE endpoint=? AND account=?').bind(endpointOf(b), account).first<PushRow>() || fail(404, 'reminder.notFound');
  const lang = langOf(r.lang) || 'fr';
  const status = await sendPush(targetOf(r), JSON.stringify({ title: t(lang, 'reminder.testTitle'), body: t(lang, 'reminder.testBody'), url: '/#reminders', tag: 'pep-test' }), v, 600);
  if (gone(status)) { await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint=?').bind(r.endpoint).run(); fail(410, 'reminder.notFound'); }
  if (status >= 400) fail(502, 'reminder.testFailed');
  return json({ ok: true });
}

/** A reminder's notification, in the device's language. */
export function reminderMessage(r: Reminder, lang: Lang): { title: string; body: string; url: string; tag: string } {
  const n = r.programs.reduce((s, p) => s + p.left, 0);
  return {
    title: t(lang, 'reminder.title', { slot: r.slot }),
    body: t(lang, 'reminder.body', { n, programs: r.programs.map(p => p.name).join(', ') }),
    url: reminderUrl(r),
    // A later reminder of the same day replaces an earlier one left unread.
    tag: 'pep-' + r.day
  };
}

/** The account's programs as reminders read them, in a language (their names as the day page shows them). */
async function programsOf(env: Env, account: string, lang: Lang): Promise<ReminderProgram[]> {
  const programs = (await env.DB.prepare('SELECT * FROM programs WHERE owner=?').bind(account).all<ProgramRow>()).results;
  if (!programs.length) return [];
  const items = (await env.DB.prepare(`SELECT i.id, i.program_id, i.active, i.slots, i.days, e.position FROM program_items i
    JOIN programs p ON p.id=i.program_id JOIN exercises e ON e.id=i.exercise_id WHERE p.owner=?`).bind(account)
    .all<{ id: string; program_id: string; active: number; slots: string | null; days: string | null; position: string }>()).results;
  return programs.map(p => ({
    id: p.id, name: localize('program', p, lang, p.lang).row.name,
    slots: readSlots(parseJson(p.slots, [])) || [...SLOTS], days: readDays(parseJson(p.days, [])) || [0, 1, 2, 3, 4, 5, 6],
    positionsOff: parseJson<string[]>(p.positions_off, []),
    items: items.filter(i => i.program_id === p.id).map(i => ({
      id: i.id, active: !!i.active, position: i.position,
      slots: i.slots == null ? null : readSlots(parseJson(i.slots, [])), days: i.days == null ? null : readDays(parseJson(i.days, []))
    }))
  }));
}

/** Sends the reminders due at an instant (the Worker's cron). Each device's slot is considered once a day: marked first,
 *  then sent when exercises are left. A subscription the push service no longer knows (404, 410) is removed.
 *  `send`: sendPush, or a stand-in in the tests. */
export async function runReminders(env: Env, at: Date, send: typeof sendPush = sendPush): Promise<{ sent: number; removed: number }> {
  const v = vapidOf(env);
  if (!v) { console.log('Reminders: VAPID keys not set'); return { sent: 0, removed: 0 }; }
  const rows = (await env.DB.prepare('SELECT * FROM push_subscriptions').all<PushRow>()).results;
  const due = rows.map(r => ({ r, due: slotsDue({ tz: r.tz, times: { morning: r.morning, noon: r.noon, evening: r.evening },
    sent: { morning: r.sent_morning, noon: r.sent_noon, evening: r.sent_evening } }, at) }))
    .filter((x): x is { r: PushRow; due: { day: string; slots: Slot[] } } => !!x.due);
  if (!due.length) return { sent: 0, removed: 0 };
  // Marked before sending: a run that fails halfway never sends the same reminder twice.
  await env.DB.batch(due.flatMap(({ r, due: d }) => d.slots.map(s => env.DB.prepare(`UPDATE push_subscriptions SET sent_${s}=? WHERE endpoint=?`).bind(d.day, r.endpoint))));
  let sent = 0, removed = 0;
  const cache = new Map<string, ReminderProgram[]>();
  for (const { r, due: d } of due) {
    const lang = langOf(r.lang) || 'fr', key = r.account + '|' + lang;
    if (!cache.has(key)) cache.set(key, await programsOf(env, r.account, lang));
    const programs = cache.get(key)!;
    if (!programs.length) continue;
    const ids = programs.flatMap(p => p.items.map(i => i.id));
    const checks = ids.length ? (await env.DB.prepare(`SELECT item_id item, day, slot, done, at FROM checks WHERE account=? AND day=?`).bind(r.account, d.day)
      .all<{ item: string; day: string; slot: Slot; done: number; at: string }>()).results.map(c => ({ ...c, done: !!c.done }) satisfies CheckLike) : [];
    // Two slots due at once (times close together): only the later one.
    const slot = d.slots[d.slots.length - 1]!;
    const reminder = reminderFor(programs, checks, d.day, slot);
    if (!reminder) continue;
    try {
      const status = await send(targetOf(r), JSON.stringify(reminderMessage(reminder, lang)), v);
      if (gone(status)) { await env.DB.prepare('DELETE FROM push_subscriptions WHERE endpoint=?').bind(r.endpoint).run(); removed++; }
      else if (status < 400) sent++;
    } catch (e) { console.log('Reminders:', (e as Error).message); }
  }
  return { sent, removed };
}
