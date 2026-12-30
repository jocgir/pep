// The kit to draw the pictures of the multi-station exercises (scripts/station-exercises.mjs) with each persona, for
// scripts/kit-draw.mjs: for each exercise, the drawing of the machine with the person on it (scripts/station-figures.mjs),
// that the model redraws, and a prompt that says the pose and where the cable goes. So every picture shows the same
// machine, rigged right. Each picture is checked on a board before it is used.
// --start: the same exercises where they start (the first picture of each pair), under the names <exercise>-depart.
// Usage: node scripts/station-kit.mjs DIR [--start]
import { execFileSync } from 'node:child_process';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { STATION_EXERCISES, STATION_LOOKS, STATION_STARTS, MACHINE } from './station-exercises.mjs';
import { scene } from './station-figures.mjs';
import { PEOPLE } from './pep-people.mjs';

const dir = process.argv[2];
if (!dir) {
  console.error('Usage: node scripts/station-kit.mjs DIR [--start]');
  process.exit(1);
}
mkdirSync(dir, { recursive: true });
const start = process.argv.includes('--start'),
  looks = start ? STATION_STARTS : STATION_LOOKS;
const keys = STATION_EXERCISES.map(e => e.key + (start ? '-depart' : '')),
  exercise = key => key.replace(/-depart$/, '');
for (const key of keys) writeFileSync(join(dir, key + '.svg'), scene(exercise(key), start));
execFileSync('qlmanage', ['-t', '-s', '1024', '-o', dir, ...keys.map(k => join(dir, k + '.svg'))], { stdio: 'ignore' });
for (const key of keys) renameSync(join(dir, key + '.svg.png'), join(dir, key + '.png'));
const prompt = (look, p) =>
  'Redraw the reference image as a polished flat vector illustration in the style of a health app, keeping exactly the same machine, the same side view, the same layout and every part at the same place. The machine is ' +
  (start
    ? MACHINE.replace('with its top plates lifted', 'with all its plates resting in one pile').replace(', thin black cables', '')
    : MACHINE) +
  '. Replace the dark blue stick figure by a person in exactly the same pose, position and size. The person is ' +
  p.who +
  ', ' +
  look.replace(/\{her\}/g, p.her) +
  '. Natural human proportions, exactly two arms and two legs. Do not add any other machine part, cable, bar or plate. Plain very light grey background, soft shadow, clean lines, gentle colours. No text, no logo.';
const jobs = keys.flatMap(key =>
  Object.entries(PEOPLE).map(([who, p]) => ({ exercise: key, person: who, image: key + '.png', prompt: prompt(looks[exercise(key)], p) })),
);
writeFileSync(join(dir, 'jobs.json'), JSON.stringify(jobs, null, 1) + '\n');
console.log(`${dir}: ${jobs.length} jobs`);
