// Puts the pictures drawn once per persona (scripts/kit-draw.mjs) into a private bank file, such as the one that
// scripts/g3s-bundle.mjs makes: DIR/<exercise>-<persona>.jpg goes to the exercise whose key ends with <exercise>. The
// file's other pictures stay, after them; its persona pictures are replaced, so it can run again when more are drawn.
// Import the file again in Pep to bring them to a bank already there.
// With a second folder, each exercise has two pictures per persona: START/<exercise>-<persona>.jpg is where it starts
// (step 1) and DIR's is where it ends (step 2). --out writes another file and leaves the first as it is.
// Usage: node scripts/bank-pictures.mjs <bank.json> <DIR> [START] [--out <file.json>]
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PEOPLE } from './pep-people.mjs';

const args = process.argv.slice(2),
  at = args.indexOf('--out'),
  out = at < 0 ? args[0] : args.splice(at, 2)[1];
const [file, dir, start] = args;
if (!file || !dir || !out) {
  console.error('Usage: node scripts/bank-pictures.mjs <bank.json> <DIR> [START] [--out <file.json>]');
  process.exit(1);
}
const SOURCE = {
  kind: 'own',
  title: null,
  publisher: null,
  url: null,
  note: 'Image générée localement (Draw Things, FLUX.3 [klein]) à partir d’un dessin original fait pour Pep.',
};
const bank = JSON.parse(readFileSync(file, 'utf8'));
const missing = [];
let count = 0;
for (const e of bank.exercises) {
  const key = e.extKey.split(':').pop();
  const drawn = Object.keys(PEOPLE).flatMap(persona =>
    (start ? [start, dir] : [dir]).flatMap((folder, i) => {
      const path = join(folder, `${key}-${persona}.jpg`);
      if (!existsSync(path)) {
        missing.push(path);
        return [];
      }
      const data = 'data:image/jpeg;base64,' + readFileSync(path).toString('base64');
      return [{ data, fit: 'contain', source: SOURCE, persona, step: start ? i + 1 : null, side: null }];
    }),
  );
  count += drawn.length;
  e.images = [...drawn, ...e.images.filter(i => !i.persona)];
}
const text = JSON.stringify(bank) + '\n';
writeFileSync(out, text);
console.log(`${out}: ${count} pictures, ${(text.length / 1e6).toFixed(1)} MB`);
if (missing.length) console.log(`missing: ${missing.join(', ')}`);
