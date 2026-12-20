// Reminders, with no database (tested in test/reminders.test.ts): which reminders are due. A device that turned them on
// has a time per slot of the day (morning, noon, evening) and a timezone. The reminder of a slot is due once its time has
// come on the device's clock, for an hour (in case a run of the scheduled Worker is missed), once a day, and only when a
// program of the account still has exercises of that slot not checked off that day. The Worker runs every quarter hour
// (:00, :15, :30, :45) and the times are quarter hours too, so a reminder goes at the time the page shows.
import { SLOTS, itemSlots, scheduledOn, doneSlots, type CheckLike, type ProgramSchedule, type Schedulable, type Slot } from './rules.ts';

/** Minutes after midnight, per slot. */
export type ReminderTimes = Record<Slot, number>;
export const DEFAULT_TIMES: ReminderTimes = { morning: 8 * 60, noon: 12 * 60, evening: 18 * 60 };
/** How long after its time a reminder may still go (minutes). */
export const REMINDER_WINDOW = 60;
/** The step of the times, in minutes: the Worker's cron runs at each one (worker/wrangler.toml: every 15 minutes). */
export const REMINDER_STEP = 15;
/** A time moved to the nearest step (16:42 → 16:45), within the day. */
export const snapTime = (n: number): number => Math.min(Math.round(n / REMINDER_STEP) * REMINDER_STEP, 1440 - REMINDER_STEP);
/** The times a reminder can be set to: every step of the day. */
export const TIME_CHOICES: number[] = Array.from({ length: 1440 / REMINDER_STEP }, (_, i) => i * REMINDER_STEP);

/** 'HH:MM' (an <input type="time">) as minutes after midnight, or null. */
export function readTime(raw: unknown): number | null {
  if (typeof raw === 'number') return Number.isInteger(raw) && raw >= 0 && raw < 1440 ? raw : null;
  const m = typeof raw === 'string' ? raw.match(/^(\d{1,2}):(\d{2})$/) : null;
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}
/** Minutes after midnight as 'HH:MM'. */
export const timeText = (n: number): string => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
/** Times from untrusted input, each slot's checked and moved to the nearest step, the defaults for the others. */
export function readTimes(raw: unknown): ReminderTimes {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return Object.fromEntries(SLOTS.map(s => { const t = readTime(o[s]); return [s, t == null ? DEFAULT_TIMES[s] : snapTime(t)]; })) as ReminderTimes;
}

/** The date (YYYY-MM-DD) and the minutes after midnight in a timezone at an instant, or null for an unknown timezone. */
export function localClock(at: Date, tz: string): { day: string; minutes: number } | null {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at);
  } catch { return null; }
  const p = (t: string) => parts.find(x => x.type === t)?.value ?? '';
  return { day: `${p('year')}-${p('month')}-${p('day')}`, minutes: Number(p('hour')) % 24 * 60 + Number(p('minute')) };
}
/** A timezone the server knows (IANA name, as the browser gives it), or null. */
export const readTimezone = (raw: unknown): string | null =>
  typeof raw === 'string' && raw.length <= 64 && localClock(new Date(), raw) ? raw : null;

/** A device's reminders: its times, its timezone, and the day each slot's reminder was last considered. */
export interface ReminderDevice { tz: string; times: ReminderTimes; sent: Partial<Record<Slot, string | null>> }
/** The slots whose time has come on the device's clock, within the window, and not yet considered that day. */
export function slotsDue(d: ReminderDevice, at: Date): { day: string; slots: Slot[] } | null {
  const c = localClock(at, d.tz);
  if (!c) return null;
  const slots = SLOTS.filter(s => c.minutes >= d.times[s] && c.minutes < d.times[s] + REMINDER_WINDOW && d.sent[s] !== c.day);
  return slots.length ? { day: c.day, slots } : null;
}

/** A program, as reminders read it: its schedule, the positions it hides, and its items with their exercise's position. */
export interface ReminderProgram extends ProgramSchedule {
  id: string; name: string; positionsOff: string[];
  items: (Schedulable & { id: string; position: string })[];
}
/** How many exercises of a program, in a slot of a day, are not checked off (the boxes the day page shows empty). */
export function leftIn(p: ReminderProgram, checks: CheckLike[], day: string, slot: Slot): number {
  return p.items.filter(it => !p.positionsOff.includes(it.position) && scheduledOn(p, it, day) && itemSlots(p, it).includes(slot)
    && !doneSlots(checks, it.id, day).has(slot)).length;
}

/** A reminder to send: its slot and day, and the programs with exercises left, each with how many. */
export interface Reminder { day: string; slot: Slot; programs: { id: string; name: string; left: number }[] }
/** The reminder of a slot of a day, or null when every program is done (or has nothing) for it. */
export function reminderFor(programs: ReminderProgram[], checks: CheckLike[], day: string, slot: Slot): Reminder | null {
  const left = programs.map(p => ({ id: p.id, name: p.name, left: leftIn(p, checks, day, slot) })).filter(p => p.left > 0);
  return left.length ? { day, slot, programs: left } : null;
}
/** Where the notification leads: the day of the one program with exercises left, else the home page (the last program's day). */
export const reminderUrl = (r: Reminder): string => r.programs.length === 1 ? '/#today=' + encodeURIComponent(r.programs[0]!.id) : '/';
