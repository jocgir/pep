// How long a session takes, estimated from the dosage (tested in test/duration.test.ts). It follows the timer's plan
// (shared/rules.ts's timerPlan) step by step, so the estimate is what the timer runs, plus what the timer does not
// count: moving in and out of a hold, the pace of counted repetitions, switching sides, and going from one exercise
// (and position) to the next. Every guess is in PACE, in seconds.
import type { ProgramView } from './api.ts';
import { SLOTS, addDays, effective, itemSlots, scheduledOn, timerPlan, type Dosage, type Position, type Slot } from './rules.ts';

export const PACE = {
  /** The timer's « get ready » before an exercise starts. */
  lead: 3,
  /** Getting into and out of each held repetition, on top of the time held. */
  holdMove: 2,
  /** One counted repetition (a squat, a push-up). */
  countRep: 3,
  /** Changing sides, for an exercise done on both. */
  sideSwitch: 5,
  /** From one exercise to the next, in the same position: reading it, getting in place, starting the timer. */
  transition: 15,
  /** More when the position changes (lying down, then sitting, then standing). */
  positionChange: 30,
} as const;

/** Seconds for one exercise at a dosage, on one side or on both (`sides` 2: everything twice, and a switch). */
export function exerciseSeconds(d: Dosage, sides: 1 | 2 = 1): number {
  const p = timerPlan(d);
  const rests = (p.sets - 1) * p.setRest;
  const work =
    p.mode === 'duration'
      ? p.sets * p.duration
      : p.mode === 'hold'
        ? p.sets * (p.reps * (p.hold + PACE.holdMove) + (p.reps - 1) * p.rest)
        : p.sets * p.reps * PACE.countRep;
  const one = PACE.lead + work + rests;
  return sides * one + (sides - 1) * PACE.sideSwitch;
}

/** An exercise of a session, in the order done. */
export interface SessionStep {
  position: Position;
  dosage: Dosage;
  sides?: 1 | 2;
}
/** Seconds between two exercises: a transition, longer when the position changes. */
export const transitionSeconds = (from: Position, to: Position): number => PACE.transition + (from === to ? 0 : PACE.positionChange);
/** Seconds for a session: its exercises, and the transitions between them. */
export function sessionSeconds(steps: SessionStep[]): number {
  return steps.reduce(
    (sum, s, i) => sum + exerciseSeconds(s.dosage, s.sides ?? 1) + (i ? transitionSeconds(steps[i - 1]!.position, s.position) : 0),
    0,
  );
}

/** What a program needs for an estimate (a ProgramView has it all). */
export type Estimable = Pick<ProgramView, 'items' | 'exercises' | 'positionOrder' | 'positionsOff' | 'slots' | 'days'>;
/** The exercises of a program done on a day in a slot, in the order the day shows them (positions in the program's
 *  order, hidden ones left out), each with its dosage (the program's own values over the exercise's). */
export function slotSteps(p: Estimable, day: string, slot: Slot): SessionStep[] {
  const items = p.items.filter(it => p.exercises[it.exerciseId] && scheduledOn(p, it, day) && itemSlots(p, it).includes(slot));
  return p.positionOrder
    .filter(pos => !p.positionsOff.includes(pos))
    .flatMap(position =>
      items
        .filter(it => p.exercises[it.exerciseId]!.position === position)
        .map(it => ({ position, dosage: effective(p.exercises[it.exerciseId]!.dosage, it.dosage) })),
    );
}
/** Seconds for each slot of the program on a day (0: nothing to do then). */
export function daySeconds(p: Estimable, day: string): Record<Slot, number> {
  const out = { morning: 0, noon: 0, evening: 0 } as Record<Slot, number>;
  for (const sl of SLOTS) out[sl] = sessionSeconds(slotSteps(p, day, sl));
  return out;
}
/** For the week starting on a day: each slot's shortest and longest session (on the days it has one), and the total. */
export function weekSeconds(p: Estimable, from: string): { slots: Partial<Record<Slot, { min: number; max: number }>>; total: number } {
  const slots: Partial<Record<Slot, { min: number; max: number }>> = {};
  let total = 0;
  for (let i = 0; i < 7; i++) {
    for (const [sl, sec] of Object.entries(daySeconds(p, addDays(from, i))) as [Slot, number][]) {
      if (!sec) continue;
      total += sec;
      const r = slots[sl];
      slots[sl] = r ? { min: Math.min(r.min, sec), max: Math.max(r.max, sec) } : { min: sec, max: sec };
    }
  }
  return { slots, total };
}
