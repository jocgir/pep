// Makes a private Pep bank file (format pep-bank/1) for one's own Body-Solid G3S home gym: the exercises of a
// multi-station machine in Pep's own words (scripts/station-exercises.mjs), each with the photo of its exercise chart
// (credited to it as an external source), the machine's ratios (high, mid pulley and vertical handles 90 %, horizontal
// handles 80 %, low pulley and leg station 100 %), and a strength dosage to adjust.
// The file holds the maker's photos: it goes to export/ (git-ignored), never into the repository, and is imported in
// Pep by the machine's owner (Banks → Import a bank from a file), where it stays private: a published bank asks to
// confirm the rights of its external pictures. None of the chart's text is used.
// Needs pdfimages (poppler) and sips (macOS).
// Usage: node scripts/g3s-bundle.mjs <ExerciseChart_G3S.pdf> [output file]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { STATION_EXERCISES } from './station-exercises.mjs';

const pdf = process.argv[2];
const out = process.argv[3] || new URL('../export/g3s.json', import.meta.url).pathname;
if (!pdf) {
  console.error('Usage: node scripts/g3s-bundle.mjs <ExerciseChart_G3S.pdf> [output]');
  process.exit(1);
}

/** The chart's photo of each exercise: the number pdfimages gives it in the 2005 chart. */
const PHOTO = {
  'developpe-couche': 13,
  'developpe-incline': 14,
  'ecarte-poulie': 15,
  'developpe-epaules': 16,
  'tirage-menton': 17,
  'elevation-laterale': 18,
  'tirage-poitrine': 19,
  'extension-dos': 20,
  'rowing-assis': 21,
  'flexion-biceps': 22,
  'extension-triceps': 23,
  'flexion-concentree': 24,
  'extension-jambes': 25,
  'flexion-jambe': 26,
  'abduction-hanche': 27,
  'presse-jambes': 28,
  'extension-hanche': 29,
  'mollets-presse': 30,
  'crunch-poulie': 31,
  'crunch-oblique': 32,
  'flexion-laterale-poulie': 33,
};
/** The G3S's ratios, by station (percent of the stack's weight really moved); the optional leg press station's is not given. */
const RATIO = { press: 80, vertical: 90, row: 90, high: 90, mid: 90, low: 100, legs: 100, legPress: null };
const SOURCE = {
  kind: 'external',
  title: 'Exercise Chart G3S',
  publisher: 'Body-Solid',
  url: 'https://www.bodysolid.com',
  note: 'Photo de la fiche d’exercices fournie avec l’appareil (© Body-Solid, 2005), pour l’usage personnel du propriétaire de l’appareil.',
};

const tmp = mkdtempSync(join(tmpdir(), 'g3s-'));
try {
  execFileSync('pdfimages', ['-f', '1', '-l', '1', '-png', pdf, join(tmp, 'img')]);
  const photo = n => {
    const png = join(tmp, `img-${String(n).padStart(3, '0')}.png`),
      jpg = join(tmp, `${n}.jpg`);
    execFileSync('sips', ['-Z', '1100', '-s', 'format', 'jpeg', '-s', 'formatOptions', '80', png, '--out', jpg], { stdio: 'ignore' });
    return 'data:image/jpeg;base64,' + readFileSync(jpg).toString('base64');
  };
  const exercises = STATION_EXERCISES.map(e => ({
    name: e.name,
    description: e.text,
    warning: null,
    caption: null,
    note: null,
    source: 'Body-Solid G3S',
    position: e.position,
    videoUrl: null,
    reps: 10,
    hold: null,
    rest: null,
    sets: 3,
    setRest: 90,
    duration: null,
    load: null,
    ratio: RATIO[e.station],
    doseNote:
      [e.sides ? 'de chaque côté' : null, e.station === 'legPress' ? 'avec la station de presse (en option)' : null]
        .filter(Boolean)
        .join(' · ') || null,
    doseTodo: false,
    extKey: `g3s:${e.key}`,
    tags: { ...e.tags, equipment: ['homeGym'] },
    images: [{ data: photo(PHOTO[e.key]), fit: 'contain', source: SOURCE }],
  }));
  const file = {
    format: 'pep-bank/1',
    origin: 'private:g3s',
    lang: 'fr',
    bank: {
      name: 'Ma station G3S',
      description:
        'Les exercices de ma station multifonction Body-Solid G3S, avec les photos de sa fiche. Les charges sont celles de la pile ; Pep montre la résistance réelle selon la poulie. Commencez léger, réchauffez-vous d’abord, et soufflez pendant l’effort.\n\nBanque privée : les photos appartiennent à Body-Solid.',
    },
    exercises,
    program: {
      name: 'Station – tout le corps',
      description:
        'Tout le corps un jour sur deux, jusqu’à trois fois par semaine : le jour de repos laisse les muscles récupérer. Plus tard, Pep pourra alterner le haut et le bas du corps.',
      slots: ['evening'],
      days: [1, 3, 5],
    },
  };
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(file) + '\n');
  console.log(`${out}: ${exercises.length} exercises, ${(JSON.stringify(file).length / 1e6).toFixed(1)} MB`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
