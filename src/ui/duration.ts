// The estimated duration of a session (shared/duration.ts), as text: « ≈ 12 min » for a session, « ≈ 1 min 30 s » for
// an exercise, « Matin ≈ 12 min · Soir ≈ 8 à 12 min » for each slot of a day or of a week.
import { SLOTS, dayKey, type Slot } from '../../shared/rules.ts';
import { daySeconds, weekSeconds, type Estimable } from '../../shared/duration.ts';
import { tx } from './lang.ts';
import { slotName } from './show.ts';

/** Seconds as an estimate: by 5 s under a minute, by 15 s under 3 minutes, else by minutes, then hours and minutes. */
export function durationText(sec: number): string {
  if (sec < 58) return tx('duration.seconds', { n: Math.max(5, Math.round(sec / 5) * 5) });
  if (sec < 180) {
    const q = Math.round(sec / 15) * 15,
      m = Math.floor(q / 60),
      s = q % 60;
    return s ? tx('duration.minSec', { m, s }) : tx('duration.minutes', { n: m });
  }
  const min = Math.round(sec / 60);
  return min < 60
    ? tx('duration.minutes', { n: min })
    : min % 60
      ? tx('duration.hours', { h: Math.floor(min / 60), m: min % 60 })
      : tx('duration.wholeHours', { h: min / 60 });
}
/** A range of sessions: one estimate when the rounded minutes agree, else « ≈ 8 à 12 min » (under an hour). */
function rangeText(min: number, max: number): string {
  const a = Math.round(min / 60),
    b = Math.round(max / 60);
  return a !== b && a >= 1 && b < 60 ? tx('duration.range', { min: a, max: b }) : durationText(max);
}
const joinSlots = (parts: [Slot, string][]): string => parts.map(([sl, d]) => tx('duration.slot', { slot: slotName(sl), d })).join(' · ');

/** Each slot of the day with something to do, with its estimate; '' when the day has nothing. */
export function dayEstimate(p: Estimable, day = dayKey(new Date())): string {
  const sec = daySeconds(p, day);
  return joinSlots(SLOTS.filter(sl => sec[sl]).map(sl => [sl, durationText(sec[sl])]));
}
/** Over a week: each slot's estimate (a range when the days differ), and the week's total; '' when nothing is chosen. */
export function weekEstimate(p: Estimable): string {
  const w = weekSeconds(p, dayKey(new Date()));
  const slots = SLOTS.filter(sl => w.slots[sl]).map(sl => [sl, rangeText(w.slots[sl]!.min, w.slots[sl]!.max)] as [Slot, string]);
  return slots.length ? `${joinSlots(slots)} — ${tx('duration.perWeek', { d: durationText(w.total) })}` : '';
}
