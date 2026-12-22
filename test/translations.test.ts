// Translations of bank, program and exercise texts (server/translations.ts): read from a file, shown, copied, dropped.
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readI18n, localize, forCopy, textsChanged } from '../server/translations.ts';

test('translations from a file: known languages and fields only, never the source language', () => {
  const raw = {
    en: { name: ' Squats ', description: 'Stand up.', secret: 'x', mt: true },
    xx: { name: 'no' },
    fr: { name: 'Squats' },
    de: { name: '' },
  };
  assert.deepEqual(JSON.parse(readI18n('exercise', raw, 'fr')!), { en: { name: 'Squats', description: 'Stand up.', mt: true } });
  assert.equal(readI18n('bank', 'nope', 'fr'), null);
  assert.equal(readI18n('bank', { de: { name: '  ' } }, 'fr'), null);
});

test('a reader sees their language when the row has it, else the text as written', () => {
  const row = {
    name: 'Planche',
    description: 'Gainé',
    dose_note: 'par côté',
    i18n: JSON.stringify({ en: { name: 'Plank', doseNote: 'each side', mt: true } }),
  };
  const en = localize('exercise', row, 'en', 'fr');
  assert.deepEqual([en.row.name, en.row.description, en.row.dose_note, en.machine], ['Plank', 'Gainé', 'each side', true]);
  assert.equal(localize('exercise', row, 'de', 'fr').row.name, 'Planche');
  assert.equal(localize('exercise', row, 'fr', 'fr').row.name, 'Planche');
});

test("a copy is in the reader's language, and keeps the source text among its translations", () => {
  const row = {
    name: 'Dos',
    description: 'Doux',
    i18n: JSON.stringify({ en: { name: 'Back', description: 'Gentle', mt: true }, de: { name: 'Rücken' } }),
  };
  const c = forCopy('bank', row, 'en', 'fr');
  assert.deepEqual(c.texts, { name: 'Back', description: 'Gentle' });
  assert.equal(c.lang, 'en');
  assert.deepEqual(JSON.parse(c.i18n!), { de: { name: 'Rücken' }, fr: { name: 'Dos', description: 'Doux' } });
  const same = forCopy('bank', row, 'ja', 'fr');
  assert.deepEqual([same.texts.name, same.lang, same.i18n], ['Dos', 'fr', row.i18n]);
});

test('a changed text is noticed; other changes are not', () => {
  const cur = { name: 'A', description: null, warning: null, caption: null, note: null, dose_note: 'x' };
  assert.equal(
    textsChanged('exercise', cur, {
      name: 'A',
      description: null,
      warning: null,
      caption: null,
      note: null,
      doseNote: 'x',
      position: 'floor',
    }),
    false,
  );
  assert.equal(textsChanged('exercise', cur, { name: 'A', doseNote: 'y' }), true);
});
