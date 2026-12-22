// The tag vocabulary (shared/tags.ts): only known values, each once.
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readTags, TAG_GROUPS } from '../shared/tags.ts';

test('tags keep known values only, each once; a main muscle is not also a helping one', () => {
  assert.deepEqual(
    readTags({
      regions: ['lower', 'legs', 'lower'],
      primary: ['quads'],
      secondary: ['quads', 'glutes'],
      joints: ['knee', 7],
      types: ['strength'],
      patterns: ['squat'],
      x: 1,
    }),
    {
      regions: ['lower'],
      primary: ['quads'],
      secondary: ['glutes'],
      joints: ['knee'],
      types: ['strength'],
      patterns: ['squat'],
      equipment: [],
    },
  );
  assert.equal(readTags({ regions: ['nope'] }), null);
  assert.equal(readTags('lower'), null);
});

test('the vocabulary has no value twice in a group', () => {
  for (const vs of Object.values(TAG_GROUPS)) assert.equal(new Set(vs).size, vs.length);
});
