// The picture the timer shows follows the phase: the start, the position reached, or the movement in turn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { phaseFrames } from '../src/ui/frames.ts';

const f = (step: number | null, side: 1 | 2 | null = null) => ({ step, side });

test('a start and an end: the end while holding, the start while resting or getting ready, both when counting', () => {
  const [start, end] = [f(1), f(2)],
    imgs = [start, end];
  assert.deepEqual(phaseFrames(imgs, 'hold'), [end]);
  for (const p of ['lead', 'rest', 'setrest'] as const) assert.deepEqual(phaseFrames(imgs, p), [start]);
  for (const p of ['idle', 'count', 'run', 'done'] as const) assert.deepEqual(phaseFrames(imgs, p), imgs);
});

test('done on each side: that position of both sides', () => {
  const imgs = [f(1, 1), f(2, 1), f(3, 1), f(1, 2), f(2, 2), f(3, 2)];
  assert.deepEqual(phaseFrames(imgs, 'hold'), [f(3, 1), f(3, 2)]);
  assert.deepEqual(phaseFrames(imgs, 'rest'), [f(1, 1), f(1, 2)]);
});

test('without steps, every picture stays', () => {
  for (const imgs of [[], [f(null)], [f(null, 1), f(null, 2)]]) assert.equal(phaseFrames(imgs, 'hold'), imgs);
});
