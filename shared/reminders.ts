// Reminders, with no database (tested in test/reminders.test.ts): which reminders are due. An account has a list of
// reminders, each with a time, the days of the week it goes on, and the program it is about (or all its programs). Every
// device of the account with reminders on gets them, at that time on its own clock (its timezone). A reminder is due
// once its time has come on a day it goes on, for an hour (in case a run of the scheduled Worker is missed), once a day
// per device, and only when what it is about still has exercises to check off that day. The Worker runs every quarter
// hour (:00, :15, :30, :45) and the times are quarter hours too, so a reminder goes at the time the page shows.
import { itemSlots, scheduledOn, doneSlots, type CheckLike, type ProgramSchedule, type Schedulable } from './rules.ts';

/** How long after its time a reminder may still go (minutes). */
export const REMINDER_WINDOW = 60;
/** The step of the times, in minutes: the Worker's cron runs at each one (worker/wrangler.toml: every 15 minutes). */
export const REMINDER_STEP = 15;
/** The time of a new reminder (18:00). */
export const DEFAULT_REMINDER_TIME = 18 * 60;
/** The reminders one account may have. */
export const MAX_REMINDERS = 20;

/** 'HH:MM' as minutes after midnight, or null. */
export function readTime(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isInteger(raw) && raw >= 0 && raw < 1440 ? raw : null;
  const m = typeof raw === 'string' ? raw.match(/^(\d{1,2}):(\d{2})$/) : null;
  if (!m) return null;
  const h = Number(m[1]),
    min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}
/** Minutes after midnight as 'HH:MM'. */
export const timeText = (n: number): string => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
/** A time moved to the nearest step (16:42 → 16:45), within the day. */
export const snapTime = (n: number): number => Math.min(Math.round(n / REMINDER_STEP) * REMINDER_STEP, 1440 - REMINDER_STEP);
/** A reminder's time from untrusted input, on a step, or null. */
export const readReminderTime = (raw: unknown): number | null => {
  const t = readTime(raw);
  return t == null ? null : snapTime(t);
};
/** The times a reminder can be set to: every step of the day. */
export const TIME_CHOICES: number[] = Array.from({ length: 1440 / REMINDER_STEP }, (_, i) => i * REMINDER_STEP);

/** The date (YYYY-MM-DD), the day of the week (0 = Sunday) and the minutes after midnight in a timezone at an instant,
 *  or null for an unknown timezone. */
export function localClock(at: Date, tz: string): { day: string; weekday: number; minutes: number } | null {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(at);
  } catch {
    return null;
  }
  const p = (t: string) => parts.find(x => x.type === t)?.value ?? '';
  const day = `${p('year')}-${p('month')}-${p('day')}`;
  return { day, weekday: new Date(day + 'T12:00:00Z').getUTCDay(), minutes: (Number(p('hour')) % 24) * 60 + Number(p('minute')) };
}
/** A timezone the server knows (IANA name, as the browser gives it), or null. */
export const readTimezone = (raw: unknown): string | null =>
  typeof raw === 'string' && raw.length <= 64 && localClock(new Date(), raw) ? raw : null;

/** A reminder: its time (minutes after midnight), the days it goes on (0 = Sunday … 6), and its program (null: all). */
export interface ReminderRule {
  id: string;
  time: number;
  days: number[];
  program: string | null;
}
/** The reminders due for a device at an instant on its clock, not yet considered that day for it (`sent`: the day each
 *  reminder was last considered for this device, by id). */
export function rulesDue(
  rules: ReminderRule[],
  tz: string,
  sent: Record<string, string>,
  at: Date,
): { day: string; rules: ReminderRule[] } | null {
  const c = localClock(at, tz);
  if (!c) return null;
  const due = rules.filter(
    r => r.days.includes(c.weekday) && c.minutes >= r.time && c.minutes < r.time + REMINDER_WINDOW && sent[r.id] !== c.day,
  );
  return due.length ? { day: c.day, rules: due } : null;
}

/** A program, as reminders read it: its schedule, the positions it hides, and its items with their exercise's position. */
export interface ReminderProgram extends ProgramSchedule {
  id: string;
  name: string;
  positionsOff: string[];
  items: (Schedulable & { id: string; position: string })[];
}
/** The boxes of a program's day not checked off: each exercise shown that day, in each of its slots (what the day page
 *  shows empty). */
export function leftToday(p: ReminderProgram, checks: CheckLike[], day: string): number {
  let n = 0;
  for (const it of p.items) {
    if (p.positionsOff.includes(it.position) || !scheduledOn(p, it, day)) continue;
    const done = doneSlots(checks, it.id, day);
    n += itemSlots(p, it).filter(s => !done.has(s)).length;
  }
  return n;
}

/** A reminder to send: its day, and the programs it is about with boxes left, each with how many. */
export interface Reminder {
  day: string;
  programs: { id: string; name: string; left: number }[];
}
/** One notification for the reminders due together: the programs they are about (all of them when one is about all)
 *  that have boxes left that day; null when there are none. */
export function reminderFor(programs: ReminderProgram[], checks: CheckLike[], day: string, rules: ReminderRule[]): Reminder | null {
  const all = rules.some(r => r.program == null),
    ids = new Set(rules.map(r => r.program));
  const left = programs
    .filter(p => all || ids.has(p.id))
    .map(p => ({ id: p.id, name: p.name, left: leftToday(p, checks, day) }))
    .filter(p => p.left > 0);
  return left.length ? { day, programs: left } : null;
}
/** Where the notification leads: the day of the one program with exercises left, else the home page (the last program's day). */
export const reminderUrl = (r: Reminder): string => (r.programs.length === 1 ? '/#today=' + encodeURIComponent(r.programs[0]!.id) : '/');
