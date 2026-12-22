// The kit to draw the pictures of the multi-station exercises (scripts/station-exercises.mjs) with each persona, for
// scripts/kit-draw.mjs: no stick drawing here (no drawing shows the machine), only a plain light background the model
// draws over, and a prompt that describes the machine and the pose. Each picture is checked on a board before it is used.
// Usage: node scripts/station-kit.mjs DIR
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { STATION_EXERCISES, STATION_LOOKS, MACHINE } from './station-exercises.mjs';
import { PEOPLE } from './pep-people.mjs';

const dir = process.argv[2];
if (!dir) {
  console.error('Usage: node scripts/station-kit.mjs DIR');
  process.exit(1);
}
mkdirSync(dir, { recursive: true });
// The canvas: 1024 px of very light grey.
writeFileSync(
  join(dir, 'fond.svg'),
  '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="#f1f2f4"/></svg>',
);
execFileSync('qlmanage', ['-t', '-s', '1024', '-o', dir, join(dir, 'fond.svg')], { stdio: 'ignore' });
execFileSync('mv', [join(dir, 'fond.svg.png'), join(dir, 'fond.png')]);
const prompt = (look, p) =>
  'A polished flat vector illustration in the style of a health app, seen from a three-quarter side view, of ' +
  p.who +
  ', ' +
  look.replace(/\{her\}/g, p.her) +
  ', on ' +
  MACHINE +
  '. The whole person and the whole machine are visible. Plain very light grey background, soft shadow, clean lines, gentle colours. No text, no logo.';
const jobs = STATION_EXERCISES.flatMap(e =>
  Object.entries(PEOPLE).map(([who, p]) => ({ exercise: e.key, person: who, image: 'fond.png', prompt: prompt(STATION_LOOKS[e.key], p) })),
);
writeFileSync(join(dir, 'jobs.json'), JSON.stringify(jobs, null, 1) + '\n');
console.log(`${dir}: ${jobs.length} jobs`);
