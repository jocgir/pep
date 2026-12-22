// Run before every deploy (npm run deploy, npm run deploy:reminders): it refuses to go on unless what is built is exactly
// the latest main. Several people and sessions share this checkout and merge in parallel: a deploy from another branch,
// from a main behind GitHub's or with uncommitted changes, would silently take back what they shipped.
// It checks: the branch is main; it is the same commit as origin/main (fetched first); no tracked file is changed; the
// packages installed are those of package-lock.json (after a pull that changed it: npm ci).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const problems = [];

const branch = git('rev-parse', '--abbrev-ref', 'HEAD');
if (branch !== 'main') problems.push(`the branch is « ${branch} », not main: git switch main && git pull --ff-only`);
else {
  git('fetch', '--quiet', 'origin', 'main');
  const here = git('rev-parse', 'HEAD'),
    there = git('rev-parse', 'origin/main');
  if (here !== there) {
    const behind = git('rev-list', '--count', 'HEAD..origin/main'),
      ahead = git('rev-list', '--count', 'origin/main..HEAD');
    problems.push(
      `main is not origin/main (${behind} commit(s) behind, ${ahead} ahead): git pull --ff-only, and merge local commits through a PR`,
    );
  }
}
const changed = git('status', '--porcelain', '--untracked-files=no');
if (changed)
  problems.push(
    `tracked files are changed:\n${changed
      .split('\n')
      .map(l => '    ' + l)
      .join('\n')}`,
  );

const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
const root = lock.packages?.[''] ?? {};
for (const name of Object.keys({ ...root.dependencies, ...root.devDependencies })) {
  const want = lock.packages?.[`node_modules/${name}`]?.version,
    file = join('node_modules', name, 'package.json');
  const have = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).version : null;
  if (want && have !== want)
    problems.push(`${name}: ${have ? have + ' is installed' : 'not installed'}, package-lock.json wants ${want}: npm ci`);
}

if (problems.length) {
  console.error('Not deploying:\n' + problems.map(p => '  - ' + p).join('\n'));
  process.exit(1);
}
console.log(`Deploying main at ${git('rev-parse', '--short', 'HEAD')} (the same as origin/main).`);
