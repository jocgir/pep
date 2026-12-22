// Makes a Pep bank file (format pep-bank/1) from the knee page that came before Pep (« Exercices – prothèse du
// genou »): its 20 exercises, their pictures (each with its source) and its drawings, and a program with the
// exercises it chose at first. Each exercise keeps the old page's id as « genou:<id> », so the settings that page left
// in a browser can be brought into the program (src/ui/legacy.ts).
// The file holds pictures from documents: it goes to export/ (git-ignored), never into the repository. Import it in
// Pep (Banks → Import a bank from a file): it stays private to the account.
// Usage: node scripts/genou-bundle.mjs <path to the exercices-genou folder> [output file]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import vm from 'node:vm';

const dir = process.argv[2];
const out = process.argv[3] || new URL('../export/genou.json', import.meta.url).pathname;
if (!dir) {
  console.error('Usage: node scripts/genou-bundle.mjs <exercices-genou folder> [output]');
  process.exit(1);
}
const html = readFileSync(join(dir, 'src/template.html'), 'utf8');
const build = readFileSync(join(dir, 'src/build.py'), 'utf8');

// The page's data: the part of its script that only defines values (no DOM), run apart.
const script = html.slice(html.indexOf('<script>') + 8);
const code = script.slice(script.indexOf('{') + 1, script.indexOf('const load ='));
const page = vm.runInNewContext(`${code};({ groups, SVG, IMG, DEFAULT_ON })`, {});

// Where each picture's file is: build.py's map (placeholder → file).
const files = {};
for (const [, k, p] of build.matchAll(/'(\w+)': '([\w/.-]+)'/g)) files[k] = p;
for (let i = 2; i < 12; i++) files[`c${i}`] = `fiche/c${i}.jpg`;

const GUIDE = {
  kind: 'external',
  title: 'Guide de chirurgie de remplacement du genou (programme RAAC), annexe 1',
  publisher: 'CISSS de la Montérégie-Centre',
  url: 'https://www.santemonteregie.qc.ca/centre/prothese-de-la-hanche-et-du-genou',
  note: null,
};
const SHEET = {
  kind: 'external',
  title: 'Fiche « Exercices PTG »',
  publisher: 'Fiche remise par la physiothérapeute',
  url: null,
  note: null,
};
const POS = { couche: 'lying', assis: 'sitting', debout: 'standing' };

function image(x) {
  if (x.img) {
    const key = page.IMG[x.img].replace(/^\{\{|\}\}$/g, '');
    const bytes = readFileSync(join(dir, 'src', files[key]));
    const fromSheet = x.img.startsWith('f');
    const note = x.id === 'g3r' ? 'Photo de l’exercice 3 du guide, modifiée pour montrer le rouleau sous la cheville.' : null;
    return {
      data: 'data:image/jpeg;base64,' + bytes.toString('base64'),
      fit: fromSheet ? 'contain' : 'cover',
      source: { ...(fromSheet ? SHEET : GUIDE), note },
    };
  }
  // A drawing of the page itself: dark lines on white, as a standalone SVG.
  const svg = page.SVG[x.svg]
    .replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" ')
    .replace(/currentColor/g, '#14212e');
  return {
    data: 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64'),
    fit: 'contain',
    source: { kind: 'own', title: null, publisher: null, url: null, note: 'Dessin simplifié : la jambe opérée en orange.' },
  };
}

// What each exercise works (shared/tags.ts): T(regions, main muscles, helping muscles, joints, types, movements).
// Importing the file again in Pep brings these tags to a knee bank imported before they existed.
const T = (regions, primary, secondary, joints, types, patterns) =>
  Object.fromEntries(Object.entries({ regions, primary, secondary, joints, types, patterns }).map(([k, v]) => [k, v ? v.split(' ') : []]));
const TAGS = {
  abd: T('lower', 'abductors', 'glutes', 'hip', 'strength mobility', ''),
  cou: T('lower', 'adductors', 'quads', 'hip knee', 'strength', ''),
  g2: T('lower', 'hamstrings hipFlexors', '', 'knee hip', 'mobility', ''),
  g3: T('lower', 'quads', 'tibialis', 'knee', 'strength', ''),
  g3r: T('lower', 'quads', 'hamstrings calves', 'knee', 'strength stretch', ''),
  g4a: T('lower', 'quads', 'tibialis', 'knee', 'strength', ''),
  g1: T('lower', 'hamstrings', '', 'knee', 'mobility', ''),
  f6: T('lower', 'hamstrings', '', 'knee', 'mobility stretch', ''),
  g4b: T('lower', 'quads', 'tibialis hipFlexors', 'knee', 'strength', ''),
  f10: T('lower', 'hamstrings calves', 'lowerBack', 'knee hip ankle', 'stretch', 'hinge'),
  f11: T('lower', 'hamstrings', 'calves', 'knee', 'stretch', ''),
  g5: T('upper', 'triceps shoulders', 'chest upperBack', 'shoulder elbow wrist', 'strength', 'push'),
  f1: T('lower', 'glutes abductors', 'quads adductors', 'hip knee ankle', 'balance', ''),
  f2: T('lower', 'quads', 'glutes calves', 'knee hip ankle', 'mobility strength', 'lunge'),
  f3: T('lower', 'quads glutes', 'hamstrings', 'hip knee ankle', 'strength', 'squat'),
  f4: T('lower', 'glutes abductors', 'calves abs', 'hip knee ankle', 'balance', ''),
  f5: T('lower', 'quads', 'glutes', 'knee', 'strength', ''),
  f7: T('lower', 'quads', 'glutes', 'knee', 'strength', ''),
  f8: T('lower', 'quads glutes', 'calves hamstrings', 'hip knee ankle', 'strength balance', 'gait'),
  f9: T('lower', 'quads', 'glutes calves', 'hip knee ankle', 'strength balance', 'gait'),
};

const exercises = page.groups.flatMap(g =>
  g.items.map(x => ({
    name: x.n,
    description: x.d,
    warning: x.warn || null,
    caption: x.cap && x.id !== 'g3r' ? x.cap : null,
    note: x.note || null,
    source: x.src,
    position: POS[g.k],
    videoUrl: x.v || null,
    reps: x.reps,
    hold: x.hold,
    rest: null,
    sets: null,
    setRest: null,
    duration: null,
    doseNote: x.dose.length ? x.dose.map(([l, v]) => (l ? `${l} : ${v}` : v)).join(' · ') : null,
    doseTodo: !!x.q,
    extKey: 'genou:' + x.id,
    images: [image(x)],
    tags: TAGS[x.id] ?? null,
  })),
);

const bank = {
  name: 'Genou – prothèse totale',
  description:
    'Les exercices du guide de chirurgie de remplacement du genou (CISSS de la Montérégie-Centre, annexe 1) et de la fiche « Exercices PTG » d’une physiothérapeute.',
};
const program = {
  name: 'Exercices du genou',
  description: [
    '- Un inconfort pendant les exercices est normal, mais il doit diminuer dans les 30 minutes après.',
    '- Si la douleur augmente : diminuer les répétitions ou l’amplitude du mouvement.',
    '- Respirer profondément, ne pas bloquer la respiration. Rester détendu.',
    '- Garder la jambe bien alignée : hanche, genou et pied dans la même ligne.',
    '- Pour les exercices debout : toujours avoir un appui stable (comptoir, chaise, rampe).',
    'Les intervalles (ex. 5 à 10) : commencer au bas et augmenter selon la tolérance.',
  ].join('\n'),
  slots: ['morning', 'noon', 'evening'],
  positionOrder: ['lying', 'sitting', 'standing'],
  active: page.DEFAULT_ON.map(id => 'genou:' + id),
};

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ format: 'pep-bank/1', origin: 'exercices-genou', bank, exercises, program }));
console.log(
  `${out}: ${exercises.length} exercises, ${exercises.filter(e => e.images[0].source.kind === 'external').length} pictures from documents`,
);
