// Pep's rules with no database, shared by the server and the page (tested in test/rules.test.ts): positions, slots,
// dosage (the program's own values over the exercise's), which exercises a day shows, and merging check-offs.

export const POSITIONS = ['lying', 'sitting', 'standing', 'floor', 'other'] as const;
export type Position = (typeof POSITIONS)[number];
export const isPosition = (x: unknown): x is Position => (POSITIONS as readonly unknown[]).includes(x);

/** The people the Banques Pep's pictures are drawn with (« personas »): a woman, a man or an androgynous person, each young,
 *  adult or senior, always in the same clothes (scripts/pep-banks.mjs). Each account picks the one it sees. */
export const GENDERS = ['woman', 'man', 'neutral'] as const;
export const AGES = ['young', 'adult', 'senior'] as const;
export const PERSONAS = GENDERS.flatMap(g => AGES.map(a => `${g}-${a}` as const));
export type Persona = (typeof PERSONAS)[number];
export const isPersona = (x: unknown): x is Persona => (PERSONAS as readonly unknown[]).includes(x);
/** Whom an account sees when it chose nobody. */
export const DEFAULT_PERSONA: Persona = 'neutral-adult';
/** The personas to show in place of one an exercise has no picture of: the same person at another age (adult first),
 *  then the same age for another person, then the others. */
export function personaOrder(p: Persona): Persona[] {
  const [g, a] = p.split('-') as [string, string];
  const near = (x: Persona): number => {
    const [xg, xa] = x.split('-');
    return x === p ? 0 : xg === g ? (xa === 'adult' ? 1 : 2) : xa === a ? 3 : 4;
  };
  return [...PERSONAS].sort((x, y) => near(x) - near(y));
}
/** A picture's step in its exercise's sequence (1 to 9), or null. */
export const readStep = (x: unknown): number | null =>
  Number.isInteger(x) && (x as number) >= 1 && (x as number) <= 9 ? (x as number) : null;
/** The side a picture shows (1, or 2 for the other side), or null. */
export const readSide = (x: unknown): 1 | 2 | null => (x === 1 || x === 2 ? x : null);
/** What tells a picture drawn once per person from the others of its exercise: whom, which step, which side. */
export const pictureKey = (p: { persona?: unknown; step?: unknown; side?: unknown }): string =>
  `${p.persona}|${readStep(p.step) ?? ''}|${readSide(p.side) ?? ''}`;

export const SLOTS = ['morning', 'noon', 'evening'] as const;
export type Slot = (typeof SLOTS)[number];
export const isSlot = (x: unknown): x is Slot => (SLOTS as readonly unknown[]).includes(x);

export const DOSAGE_FIELDS = ['reps', 'hold', 'rest', 'sets', 'setRest', 'duration', 'load'] as const;
export type DosageField = (typeof DOSAGE_FIELDS)[number];
/** Repetitions, seconds held, seconds of rest between repetitions, sets, seconds of rest between sets, or a duration in
 *  seconds, and the load lifted or pulled (grams: shown in kilograms or pounds, LOAD_UNITS). null: not given. */
export type Dosage = Record<DosageField, number | null>;
/** The largest value of each field. */
export const DOSAGE_MAX: Record<DosageField, number> = {
  reps: 200,
  hold: 600,
  rest: 600,
  sets: 20,
  setRest: 900,
  duration: 7200,
  load: 500_000,
};
/** When a timer needs a value the exercise does not give. */
export const DOSAGE_DEFAULT = { rest: 3, setRest: 30 };
export const emptyDosage = (): Dosage => ({ reps: null, hold: null, rest: null, sets: null, setRest: null, duration: null, load: null });

/** A dosage value: a whole number from 1 to the field's maximum, from a number or a text, else null. */
export function dosageValue(field: DosageField, raw: unknown): number | null {
  if (raw == null || raw === '') return null;
  const n = typeof raw === 'number' ? raw : Number(String(raw).trim().replace(',', '.'));
  if (!Number.isFinite(n) || n < 1) return null;
  return Math.min(Math.round(n), DOSAGE_MAX[field]);
}
/** A dosage from untrusted input: each field checked, the others null. */
export function readDosage(raw: unknown): Dosage {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = emptyDosage();
  for (const f of DOSAGE_FIELDS) d[f] = dosageValue(f, o[f]);
  return d;
}
// ---------- Loads ----------
/** How a load is shown: in kilograms, or in pounds (the United States, Liberia, Myanmar). Stored in grams either way. */
export const LOAD_UNITS = ['kg', 'lb'] as const;
export type LoadUnit = (typeof LOAD_UNITS)[number];
export const isLoadUnit = (x: unknown): x is LoadUnit => (LOAD_UNITS as readonly unknown[]).includes(x);
const GRAMS: Record<LoadUnit, number> = { kg: 1000, lb: 453.59237 };
/** The unit of a language tag's region (en-US → lb), else kilograms. */
export const unitOf = (locale: string | null | undefined): LoadUnit => (/-(US|LR|MM)\b/i.test(locale ?? '') ? 'lb' : 'kg');
/** A load in grams, in the unit, to the half unit (50 lb → 50; 22.5 kg → 22.5). */
export const inUnit = (grams: number, unit: LoadUnit): number => Math.round((grams / GRAMS[unit]) * 2) / 2;
/** A load typed in the unit (« 22,5 »), in grams, else null. */
export function fromUnit(raw: unknown, unit: LoadUnit): number | null {
  if (raw == null || raw === '') return null;
  const n = typeof raw === 'number' ? raw : Number(String(raw).trim().replace(',', '.'));
  return Number.isFinite(n) && n > 0 ? Math.min(Math.round(n * GRAMS[unit]), DOSAGE_MAX.load) : null;
}
/** A load after + (1) or − (-1), by steps. Without a load, + starts at one step. Under one step there is none left, unless
 *  the exercise gives one (`base`), which the program could then not take away: it stays as it was. */
export function stepLoad(load: number | null, dir: number, step: number, base: number | null): number | null {
  const v = (load ?? 0) + dir * step;
  if (v >= 1) return Math.min(v, DOSAGE_MAX.load);
  return base == null ? null : load;
}
/** A machine's ratio (percent): of the stack's weight, how much the person really moves (a pulley at 90 %). */
export function readRatio(raw: unknown): number | null {
  const n = Number(raw);
  return raw == null || raw === '' || !Number.isFinite(n) || n < 10 || n > 400 ? null : Math.round(n);
}
/** The resistance really felt: the load set on the machine, by its ratio. */
export const resistance = (load: number, ratio: number | null): number => (ratio ? Math.round((load * ratio) / 100) : load);

// ---------- Goals ----------
/** A program's dosage for a training goal (strength training): repetitions, sets and seconds of rest between sets.
 *  Power is for people already trained (intermediate, advanced). The ranges in words are in the catalogs (goal.<key>.hint). */
export const GOALS = {
  endurance: { reps: 15, sets: 3, setRest: 30 },
  strength: { reps: 10, sets: 3, setRest: 90 },
  power: { reps: 5, sets: 4, setRest: 180 },
} as const;
export type Goal = keyof typeof GOALS;
export const isGoal = (x: unknown): x is Goal => typeof x === 'string' && Object.hasOwn(GOALS, x);
/** A dosage set for a goal: its values, no time held nor duration; the load kept. */
export const goalDosage = (d: Dosage, g: Goal): Dosage => ({ ...d, ...GOALS[g], hold: null, rest: null, duration: null });

/** What is done: the program's own value for each field, else the exercise's. */
export function effective(exercise: Dosage, own: Dosage): Dosage {
  const d = emptyDosage();
  for (const f of DOSAGE_FIELDS) d[f] = own[f] ?? exercise[f];
  return d;
}
/** The program gives a value of its own. */
export const hasOwn = (own: Dosage): boolean => DOSAGE_FIELDS.some(f => own[f] != null);

/**
 * The timer's plan for a dosage:
 * - 'duration': a countdown of `duration` seconds, `sets` times, with `setRest` between them;
 * - 'hold': `reps` repetitions of `hold` seconds with `rest` between them, `sets` times, with `setRest` between sets;
 * - 'count': repetitions counted by hand (no time held), `sets` times, with `setRest` between sets.
 */
export interface TimerPlan {
  mode: 'duration' | 'hold' | 'count';
  reps: number;
  hold: number;
  rest: number;
  sets: number;
  setRest: number;
  duration: number;
}
export function timerPlan(d: Dosage): TimerPlan {
  const sets = d.sets ?? 1,
    setRest = d.setRest ?? DOSAGE_DEFAULT.setRest,
    rest = d.rest ?? DOSAGE_DEFAULT.rest;
  if (d.duration && !d.hold) return { mode: 'duration', reps: 1, hold: 0, rest, sets, setRest, duration: d.duration };
  if (d.hold) return { mode: 'hold', reps: d.reps ?? 10, hold: d.hold, rest, sets, setRest, duration: 0 };
  return { mode: 'count', reps: d.reps ?? 10, hold: 0, rest, sets, setRest, duration: 0 };
}

/** A local date as YYYY-MM-DD. */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
/** The day of the week of a YYYY-MM-DD date: 0 (Sunday) to 6. */
export function weekday(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay();
}
/** A YYYY-MM-DD date moved by some days. */
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  const t = new Date(Date.UTC(y!, m! - 1, d! + n));
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
}
export const isDay = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && addDays(x, 0) === x;

/** What a program's item needs for scheduling. */
export interface Schedulable {
  active: boolean;
  slots: Slot[] | null;
  days: number[] | null;
}
export interface ProgramSchedule {
  slots: Slot[];
  days: number[];
}
/** The slots an item is done in: its own (any of the day's, even one that is not the program's), else the program's. */
export function itemSlots(p: ProgramSchedule, it: Schedulable): Slot[] {
  return SLOTS.filter(s => (it.slots?.length ? it.slots : p.slots).includes(s));
}
/** The item is done on that day: chosen, and the day of the week is one of its days (its own, else the program's). */
export function scheduledOn(p: ProgramSchedule, it: Schedulable, day: string): boolean {
  return it.active && (it.days ?? p.days).includes(weekday(day));
}

/** A list of whole numbers 0–6, sorted, without repeats (the days of the week), or null when not a list. */
export function readDays(raw: unknown): number[] | null {
  if (!Array.isArray(raw)) return null;
  return [...new Set(raw.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 6))].sort();
}
/** Slots from untrusted input, in the day's order, or null when not a list. */
export function readSlots(raw: unknown): Slot[] | null {
  if (!Array.isArray(raw)) return null;
  return SLOTS.filter(s => raw.includes(s));
}
/** Positions from untrusted input: the ones given (each once), then the missing ones in their usual order. */
export function readPositionOrder(raw: unknown): Position[] {
  const given = Array.isArray(raw) ? [...new Set(raw.filter(isPosition))] : [];
  return [...given, ...POSITIONS.filter(p => !given.includes(p))];
}

/** A check-off, done or undone, at a time (ISO). */
export interface CheckLike {
  item: string;
  day: string;
  slot: Slot;
  done: boolean;
  at: string;
}
const checkKey = (c: CheckLike): string => `${c.item}|${c.day}|${c.slot}`;
/** Merges check-offs: for each item, day and slot, the latest wins (on a tie, the later in the list). */
export function mergeChecks<C extends CheckLike>(...lists: C[][]): C[] {
  const m = new Map<string, C>();
  for (const list of lists)
    for (const c of list) {
      const k = checkKey(c),
        old = m.get(k);
      if (!old || old.at <= c.at) m.set(k, c);
    }
  return [...m.values()];
}
/** The slots done on a day for an item, from merged check-offs. */
export function doneSlots(checks: CheckLike[], item: string, day: string): Set<Slot> {
  return new Set(checks.filter(c => c.item === item && c.day === day && c.done).map(c => c.slot));
}
