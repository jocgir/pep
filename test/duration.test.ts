// How long a session takes (shared/duration.ts): an exercise from its dosage, a session with its transitions, a
// program's slots on a day and over a week. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PACE,
  daySeconds,
  exerciseSeconds,
  sessionSeconds,
  slotSteps,
  transitionSeconds,
  weekSeconds,
  type Estimable,
} from '../shared/duration.ts';
import { emptyDosage, type Dosage } from '../shared/rules.ts';

const dose = (d: Partial<Dosage>): Dosage => ({ ...emptyDosage(), ...d });

test('the pace is plausible: a few seconds per step, a longer pause to change position', () => {
  assert.equal(PACE.lead, 3, "the timer's lead-in (src/ui/timer.ts uses this one)");
  for (const v of Object.values(PACE)) assert.ok(v > 0 && v <= 60);
  assert.ok(PACE.positionChange > PACE.sideSwitch);
});

test('held repetitions: lead-in, then each repetition held and moved, rests between them and between sets', () => {
  // 10 × 5 s, rest 3 s, 2 sets, 30 s between: 3 + 2 × (10 × (5 + 2) + 9 × 3) + 30
  assert.equal(exerciseSeconds(dose({ reps: 10, hold: 5, sets: 2 })), 3 + 2 * (10 * 7 + 27) + 30);
  // Nothing but the hold: the timer's defaults (10 repetitions, 3 s of rest, one set).
  assert.equal(exerciseSeconds(dose({ hold: 5 })), 3 + 10 * 7 + 9 * 3);
});

test('a duration: the time, each set, with the rests between sets', () => {
  assert.equal(exerciseSeconds(dose({ duration: 45, sets: 3, setRest: 20 })), 3 + 3 * 45 + 2 * 20);
});

test('counted repetitions: a few seconds each', () => {
  assert.equal(exerciseSeconds(dose({ reps: 12, sets: 3, setRest: 60 })), 3 + 3 * 12 * PACE.countRep + 2 * 60);
  assert.equal(exerciseSeconds(emptyDosage()), 3 + 10 * PACE.countRep, 'nothing given: what the timer does');
});

test('both sides: everything twice, and a switch', () => {
  const one = exerciseSeconds(dose({ duration: 30 }));
  assert.equal(exerciseSeconds(dose({ duration: 30 }), 2), 2 * one + PACE.sideSwitch);
});

test('a session: its exercises, and a transition between them, longer when the position changes', () => {
  const d = dose({ duration: 60 }),
    ex = exerciseSeconds(d);
  assert.equal(sessionSeconds([]), 0);
  assert.equal(sessionSeconds([{ position: 'lying', dosage: d }]), ex, 'no transition before the first');
  assert.equal(transitionSeconds('lying', 'lying'), PACE.transition);
  assert.equal(transitionSeconds('lying', 'standing'), PACE.transition + PACE.positionChange);
  assert.equal(
    sessionSeconds([
      { position: 'lying', dosage: d },
      { position: 'lying', dosage: d },
      { position: 'standing', dosage: d, sides: 2 },
    ]),
    ex + PACE.transition + ex + PACE.transition + PACE.positionChange + 2 * ex + PACE.sideSwitch,
  );
});

test("a program's slots: the exercises of that day and slot, in the day's order, with the program's own dosage", () => {
  const ex = (id: string, position: 'lying' | 'standing', duration: number) => ({ id, position, dosage: dose({ duration }) });
  const item = (exerciseId: string, more: object = {}) => ({
    id: 'i' + exerciseId,
    exerciseId,
    active: true,
    dosage: emptyDosage(),
    note: null,
    slots: null,
    days: null,
    ...more,
  });
  const p = {
    slots: ['morning', 'evening'],
    days: [1, 3, 5],
    positionOrder: ['standing', 'lying', 'sitting', 'floor', 'other'],
    positionsOff: [],
    exercises: { a: ex('a', 'lying', 60), b: ex('b', 'standing', 30), c: ex('c', 'lying', 10) },
    items: [item('a'), item('b', { dosage: dose({ duration: 90 }) }), item('c', { slots: ['evening'] }), item('a2', { active: false })],
  } as unknown as Estimable;
  const monday = '2026-12-21',
    sunday = '2026-12-20';
  assert.deepEqual(
    slotSteps(p, monday, 'morning').map(s => [s.position, s.dosage.duration]),
    [
      ['standing', 90],
      ['lying', 60],
    ],
    "standing first (the program's order), its own 90 s; c is for the evening; a2 is not chosen",
  );
  assert.equal(slotSteps(p, monday, 'evening').length, 3);
  assert.equal(slotSteps(p, monday, 'noon').length, 0, 'not a slot of the program');
  assert.deepEqual(daySeconds(p, sunday), { morning: 0, noon: 0, evening: 0 }, 'not a day of the program');
  const day = daySeconds(p, monday);
  assert.equal(day.morning, sessionSeconds(slotSteps(p, monday, 'morning')));
  const week = weekSeconds(p, monday);
  assert.deepEqual(week.slots.morning, { min: day.morning, max: day.morning });
  assert.equal(week.slots.noon, undefined);
  assert.equal(week.total, 3 * (day.morning + day.evening), 'three days a week');
  const own = { ...p, items: p.items.map((it, i) => (i ? it : { ...it, slots: ['noon' as const] })) };
  assert.ok(daySeconds(own, monday).noon > 0, 'an exercise done at noon counts, though the program has no noon');
});
