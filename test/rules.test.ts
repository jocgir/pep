// Pep's rules with no database (shared/rules.ts): dosage, the timer's plan, scheduling, merging check-offs.
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  dayKey,
  doneSlots,
  dosageValue,
  effective,
  emptyDosage,
  hasOwn,
  isDay,
  itemSlots,
  mergeChecks,
  readDays,
  readDosage,
  readPositionOrder,
  readSlots,
  scheduledOn,
  timerPlan,
  weekday,
  unitOf,
  fromUnit,
  inUnit,
  readRatio,
  resistance,
  stepLoad,
  goalDosage,
  isGoal,
  DOSAGE_MAX,
  type CheckLike,
} from '../shared/rules.ts';

test('dosage values: whole numbers from 1 to a maximum, from numbers or text', () => {
  assert.equal(dosageValue('reps', '10'), 10);
  assert.equal(dosageValue('hold', ' 7,6 '), 8);
  assert.equal(dosageValue('sets', 0), null);
  assert.equal(dosageValue('reps', ''), null);
  assert.equal(dosageValue('reps', 'beaucoup'), null);
  assert.equal(dosageValue('sets', 999), 20);
  assert.deepEqual(readDosage({ reps: 10, hold: '5', bogus: 3, rest: -1 }), { ...emptyDosage(), reps: 10, hold: 5 });
  assert.deepEqual(readDosage(null), emptyDosage());
});

test("the program's own values win over the exercise's, field by field", () => {
  const ex = { ...emptyDosage(), reps: 10, hold: 5 },
    own = { ...emptyDosage(), hold: 8, sets: 2 };
  assert.deepEqual(effective(ex, own), { ...emptyDosage(), reps: 10, hold: 8, sets: 2 });
  assert.equal(hasOwn(own), true);
  assert.equal(hasOwn(emptyDosage()), false);
});

test("the timer's plan: held repetitions, a duration, or counted repetitions", () => {
  assert.deepEqual(timerPlan({ ...emptyDosage(), reps: 10, hold: 5 }), {
    mode: 'hold',
    reps: 10,
    hold: 5,
    rest: 3,
    sets: 1,
    setRest: 30,
    duration: 0,
  });
  assert.deepEqual(timerPlan({ ...emptyDosage(), duration: 45, sets: 3, setRest: 20 }), {
    mode: 'duration',
    reps: 1,
    hold: 0,
    rest: 3,
    sets: 3,
    setRest: 20,
    duration: 45,
  });
  assert.equal(timerPlan({ ...emptyDosage(), reps: 12, sets: 3 }).mode, 'count');
  assert.equal(timerPlan(emptyDosage()).reps, 10, 'nothing given: 10 counted repetitions');
  assert.equal(timerPlan({ ...emptyDosage(), hold: 5, duration: 60 }).mode, 'hold', 'a hold wins over a duration');
});

test('days: local keys, weekdays, moving across months and years', () => {
  assert.equal(dayKey(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(weekday('2026-12-20'), 0, 'a Sunday');
  assert.equal(weekday('2026-12-21'), 1);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(isDay('2026-02-30'), false);
  assert.equal(isDay('2026-02-28'), true);
  assert.equal(isDay('hier'), false);
});

test("scheduling: the item is done on its days (or the program's), in its slots (or the program's)", () => {
  const p = { slots: ['morning', 'evening'] as const, days: [1, 3, 5] };
  const prog = { slots: [...p.slots], days: p.days };
  const it = { active: true, slots: null, days: null };
  assert.deepEqual(itemSlots(prog, it), ['morning', 'evening']);
  assert.deepEqual(itemSlots(prog, { ...it, slots: ['noon', 'evening'] }), ['noon', 'evening'], 'its own, even one the program has not');
  assert.deepEqual(itemSlots(prog, { ...it, slots: [] }), ['morning', 'evening'], "none of its own: the program's");
  assert.equal(scheduledOn(prog, it, '2026-12-21'), true, 'Monday');
  assert.equal(scheduledOn(prog, it, '2026-12-20'), false, 'Sunday');
  assert.equal(scheduledOn(prog, { ...it, days: [0] }, '2026-12-20'), true, 'its own days');
  assert.equal(scheduledOn(prog, { ...it, active: false }, '2026-12-21'), false, 'not chosen');
});

test('reading lists from untrusted input', () => {
  assert.deepEqual(readDays([5, '1', 1, 9, -1, 2.5]), [1, 5]);
  assert.equal(readDays('lundi'), null);
  assert.deepEqual(readSlots(['evening', 'morning', 'night']), ['morning', 'evening']);
  assert.deepEqual(readPositionOrder(['standing', 'standing', 'bogus', 'lying']), ['standing', 'lying', 'sitting', 'floor', 'other']);
});

test('check-offs merge: for each item, day and slot, the latest wins, wherever it was made', () => {
  const c = (slot: 'morning' | 'noon', done: boolean, at: string): CheckLike => ({ item: 'i1', day: '2026-12-20', slot, done, at });
  const phone = [c('morning', true, '2026-12-20T08:00:00Z'), c('noon', true, '2026-12-20T12:00:00Z')];
  const computer = [c('morning', false, '2026-12-20T09:00:00Z'), c('noon', false, '2026-12-20T11:00:00Z')];
  const merged = mergeChecks(phone, computer);
  assert.deepEqual([...doneSlots(merged, 'i1', '2026-12-20')], ['noon'], 'morning undone later; noon done later');
  assert.deepEqual([...doneSlots(mergeChecks(computer, phone), 'i1', '2026-12-20')], ['noon']);
});

test('loads: grams shown in kilograms or pounds by region, to the half unit; a machine ratio; goals', () => {
  assert.deepEqual([unitOf('en-US'), unitOf('fr-CA'), unitOf('en'), unitOf(null)], ['lb', 'kg', 'kg', 'kg']);
  assert.equal(fromUnit('50', 'lb'), 22680);
  assert.equal(inUnit(22680, 'lb'), 50);
  assert.equal(fromUnit('22,5', 'kg'), 22500);
  assert.equal(inUnit(22680, 'kg'), 22.5);
  assert.deepEqual([fromUnit('', 'kg'), fromUnit('-3', 'kg'), fromUnit('abc', 'lb')], [null, null, null]);
  assert.equal(fromUnit(9999, 'kg'), DOSAGE_MAX.load);
  assert.deepEqual([readRatio(90), readRatio('80'), readRatio(''), readRatio(5), readRatio(1000)], [90, 80, null, null, null]);
  assert.equal(resistance(22680, 90), 20412);
  assert.equal(resistance(22680, null), 22680);
  const d = goalDosage({ ...emptyDosage(), hold: 5, duration: 30, load: 1000 }, 'strength');
  assert.deepEqual(d, { reps: 10, hold: null, rest: null, sets: 3, setRest: 90, duration: null, load: 1000 });
  assert.ok(isGoal('power') && !isGoal('toString'));
});

test('+ and − on a load: from none, down to none, and never past what the exercise gives', () => {
  assert.equal(stepLoad(null, 1, 2500, null), 2500);
  assert.equal(stepLoad(null, -1, 2500, null), null);
  assert.equal(stepLoad(5000, -1, 2500, null), 2500);
  assert.equal(stepLoad(2500, -1, 2500, null), null);
  assert.equal(stepLoad(2500, -1, 2500, 10_000), 2500);
  assert.equal(stepLoad(DOSAGE_MAX.load, 1, 2500, null), DOSAGE_MAX.load);
});
