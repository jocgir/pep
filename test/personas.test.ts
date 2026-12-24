// The exercise editor's filter by persona, and the personas it says are still to picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { personasMissing, showsPicture } from '../src/ui/personas.ts';
import { PERSONAS, type Persona } from '../shared/rules.ts';

const pic = (persona: Persona | null, step: number | null = null, side: 1 | 2 | null = null) => ({ persona, step, side });

test('a filter: everything, a gender, one persona, or nobody', () => {
  const all = [pic('woman-adult'), pic('man-adult'), pic('man-young'), pic(null)];
  const kept = (f: string) => all.filter(i => showsPicture(f, i)).map(i => i.persona);
  assert.equal(kept('all').length, 4);
  assert.deepEqual(kept('man'), ['man-adult', 'man-young']);
  assert.deepEqual(kept('woman'), ['woman-adult'], 'not the men, though « woman » ends with « man »');
  assert.deepEqual(kept('man-adult'), ['man-adult']);
  assert.deepEqual(kept('none'), [null]);
});

test('the personas missing: those without a picture, or without each step and side', () => {
  assert.deepEqual(personasMissing([pic(null)]), [], 'no persona at all: nothing to complete');
  assert.deepEqual(personasMissing(PERSONAS.filter(p => p !== 'man-adult').map(p => pic(p))), ['man-adult']);
  const steps = PERSONAS.flatMap(p => [pic(p, 1), pic(p, 2)]);
  assert.deepEqual(personasMissing(steps), []);
  assert.deepEqual(personasMissing(steps.slice(1)), [PERSONAS[0]], 'its start is missing');
});
