// Trying again when the server is only busy (src/ui/retry.ts).
import test from 'node:test';
import assert from 'node:assert/strict';
import { isPassing, patiently } from '../src/ui/retry.ts';

const busy = { status: 503, code: '' };
/** Fails with each error in turn, then answers. */
const failing = (...errors: unknown[]) => {
  const f = async () => {
    f.calls++;
    if (errors.length) throw errors.shift();
    return 'done';
  };
  f.calls = 0;
  return f;
};

test('a busy server or a lost connection passes; an error of the API does not', () => {
  assert.equal(isPassing(busy), true);
  assert.equal(isPassing({ status: 429, code: '' }), true);
  assert.equal(isPassing(new TypeError('Failed to fetch')), true);
  assert.equal(isPassing({ status: 503, code: 'some.code' }), false);
  assert.equal(isPassing({ status: 400, code: 'import.badFile' }), false);
  assert.equal(isPassing({ status: 500, code: '' }), false);
  assert.equal(isPassing(null), false);
});

test('only what failed for a passing reason is done again', async () => {
  const twice = failing(busy, busy);
  assert.equal(await patiently(twice, [0, 0, 0]), 'done');
  assert.equal(twice.calls, 3);
  const refused = failing({ status: 400, code: 'image.bad' });
  await assert.rejects(patiently(refused, [0, 0]), { status: 400 });
  assert.equal(refused.calls, 1);
});

test('it gives up after the last wait, with the last error', async () => {
  const always = failing(busy, busy, busy, busy);
  await assert.rejects(patiently(always, [0, 0]), { status: 503 });
  assert.equal(always.calls, 3);
});
