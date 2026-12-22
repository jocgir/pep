// Trying a program on any day (src/ui/trial.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import type { ProgramView } from '../shared/api.ts';
import { scheduledOn } from '../shared/rules.ts';
import { trialOf } from '../src/ui/trial.ts';

test('a trial has every chosen exercise on any day, no box checked, and leaves the program as it was', () => {
  const p = {
    days: [1, 3, 5],
    slots: ['evening'],
    items: [
      { id: 'a', active: true, slots: null, days: null },
      { id: 'b', active: true, slots: null, days: [0] },
      { id: 'c', active: false, slots: null, days: null },
    ],
    checks: [
      { item: 'a', day: '2026-12-22', slot: 'evening', done: true },
      { item: 'a', day: '2026-12-21', slot: 'evening', done: true },
    ],
  } as unknown as ProgramView;
  const before = structuredClone(p);
  const t = trialOf(p, '2026-12-22'); // a Tuesday
  assert.deepEqual(
    t.items.map(it => scheduledOn(t, it, '2026-12-22')),
    [true, true, false],
  );
  assert.deepEqual(
    t.checks.map(c => c.day),
    ['2026-12-21'],
  );
  t.items[0]!.dosage = { reps: 1 } as never;
  assert.deepEqual(p, before);
});
