// Importing again a bank the account has: one exercise at a time, so that no request is too heavy for the server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { reimport } from '../src/ui/reimport.ts';
import { pictureKey } from '../shared/rules.ts';
import type { BankFile, Imported } from '../shared/api.ts';

const pic = (persona: string | undefined, data: string) => ({ data, persona });
const file = {
  format: 'pep-bank/1',
  origin: 'o',
  bank: { name: 'B' },
  exercises: [
    { name: 'A', extKey: 'a', images: [pic('woman-adult', 'a1'), pic('man-adult', 'a2'), pic(undefined, 'photo')] },
    { name: 'B', extKey: 'b', images: [pic('woman-adult', 'b1')] },
    { name: 'C', extKey: 'c', images: [pic(undefined, 'photo')] },
    { name: 'D', images: [pic('woman-adult', 'no key')] },
  ],
} as unknown as BankFile;

type Asked = { onlyIfImported: boolean; exercises: { extKey?: string; images: unknown[] }[]; addImages?: Record<string, string[]> };
/** Runs it against a made-up server, and says what was asked and which images were sent. */
async function run(answer: (b: Asked) => Partial<Imported>) {
  const asked: Asked[] = [],
    sent: string[] = [];
  let count = 0;
  const result = await reimport(file, {
    ask: async body => {
      asked.push(body as Asked);
      return { bank: 'bank', program: 'program', ...answer(body as Asked) };
    },
    sendImage: async img => {
      sent.push(img.data);
      return 'id-' + img.data;
    },
    hash: async data => 'hash-' + data,
    sent: () => count++,
  });
  assert.equal(count, sent.length);
  return { result, asked, sent };
}

test('sends only the pictures an exercise lacks, one exercise per request, and adds up what was done', async () => {
  const { result, asked, sent } = await run(b =>
    b.addImages
      ? { pictured: Object.values(b.addImages).flat().length }
      : {
          tagged: b.exercises.length,
          missing: b.exercises[0]?.extKey === 'a' ? { a: [pictureKey({ persona: 'man-adult' })] } : ({} as Record<string, string[]>),
        },
  );
  assert.deepEqual(sent, ['a2']);
  assert.deepEqual(
    asked.map(b => [b.exercises.map(e => e.extKey), b.addImages]),
    [
      [['c'], undefined],
      [['a'], undefined],
      [['a'], { a: ['id-a2'] }],
      [['b'], undefined],
      [['b'], { b: [] }],
    ],
  );
  assert.ok(asked.every(b => b.onlyIfImported && b.exercises.every(e => !e.images.length)));
  assert.deepEqual([result.bank, result.program, result.tagged, result.pictured], ['bank', 'program', 3, 1]);
});

test('a bank not imported yet: asked once, nothing sent', async () => {
  const { result, asked, sent } = await run(() => ({ bank: null }));
  assert.deepEqual([result.bank, asked.length, sent.length], [null, 1, 0]);
});
