// Writes the « Banques Pep »: starter banks of general exercises, each a pep-bank/1 file in banks/, illustrated with
// original drawings (scripts/figures.mjs, source « own »). The app's owner imports them, then publishes each one as a
// Banque Pep from its page (« Publier comme banque Pep »): every signed-in account then reads it and may copy it.
//   node scripts/pep-banks.mjs            → banks/*.json
//   node scripts/pep-banks.mjs --sheet F  → also an SVG sheet of every drawing, to look at them at once
//   node scripts/pep-banks.mjs --check    → fails if a translation is missing or does not match its French text
//   node scripts/pep-banks.mjs --kit D B  → also, for bank B, each pose as an OpenPose skeleton and a prompt, in D (KIT.md)
// The texts are written in French here. banks/i18n/fr.json lists them (written by this script), and banks/i18n/<lang>.json
// holds their machine translations, made from it with a small model (see the README); each bank file carries them
// (i18n, marked mt), so the app shows a Banque Pep in its reader's language.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { figure, sameFrame, pose, skeleton } from './figures.mjs';
import { LOOKS } from './pep-looks.mjs';
import { PEOPLE } from './pep-people.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const HEALTH =
  'Ces exercices sont des suggestions générales, pas un avis médical. Avant de commencer, surtout si vous avez une ' +
  'condition médicale, une douleur, une blessure ou une chirurgie récente, vérifiez avec un professionnel de la santé qu’ils ' +
  'vous conviennent. Arrêtez en cas de douleur, d’étourdissement ou d’essoufflement inhabituel.';
const SOURCE = { kind: 'own', title: null, publisher: null, url: null, note: 'Dessin original fait pour Pep.' };
// A picture drawn from that drawing by a local image model (scripts/kit-draw.mjs), once per persona (PEOPLE): banks/images/<name>-<persona>.jpg.
const AI_SOURCE = {
  kind: 'own',
  title: null,
  publisher: null,
  url: null,
  note: 'Image générée localement (Draw Things, FLUX.3 [klein]) à partir d’un dessin original fait pour Pep.',
};
const DOSE = { reps: null, hold: null, rest: null, sets: null, setRest: null, duration: null };

// ---------- Poses ----------
const P = {
  stand: pose(),
  front: pose({ front: true, armR: [12, 6], armL: [-12, -6], legR: [4, 0, 90], legL: [-4, 0, -90] }),
  sit: pose({ armR: [10, 80], armL: [8, 78], legR: [90, 0, 90], legL: [88, 0, 90] }),
};
const front = o => pose({ ...P.front, ...o });
const sit = o => pose({ ...P.sit, ...o });
const sitFront = o => front({ thigh: 9, legR: [25, 0, 90], legL: [-25, 0, -90], ...o });
const SEAT = { anchor: 'hip', props: ['chair'] };

// Figures used by several banks, and lying on the back (head on the left).
const LIEP = o => pose({ torso: -90, head: -90, armR: [86, 92], armL: [84, 90], ...o });
const LIE = (o, more = {}) => ({ pose: LIEP(o), props: ['mat'], ...more });
const lieBent = LIEP({ legR: [130, -15, 90], legL: [128, -15, 90] });
const F = {
  lieBent,
  bridge: {
    pose: pose({ torso: -72, head: -86, armR: [88, 92], armL: [86, 90], legR: [98, -24, 90], legL: [96, -24, 90] }),
    from: lieBent,
    props: ['mat'],
  },
  catCow: {
    pose: pose({ torso: 95, head: 70, armR: [0, 0], armL: [-2, -2], legR: [0, -90, 180], legL: [-2, -90, 180] }),
    anchor: 'hands',
    props: ['mat'],
  },
  child: {
    pose: pose({ torso: 70, head: 70, armR: [80, 92], armL: [78, 90], legR: [45, -90, -90], legL: [43, -90, -90] }),
    anchor: 'hip',
    props: ['mat'],
  },
  sphinx: {
    pose: pose({ torso: 125, head: 140, armR: [0, 90], armL: [-2, 88], legR: [-90, -90, 0], legL: [-92, -92, 0] }),
    anchor: 'hip',
    props: ['mat'],
  },
  plank: {
    pose: pose({ torso: 98, head: 100, armR: [0, 90], armL: [0, 90], legR: [-82, -82, 0], legL: [-82, -82, 0] }),
    anchor: 'hands',
    props: ['mat'],
  },
  pushUp: {
    pose: pose({ torso: 98, head: 100, armR: [-35, 35], armL: [-37, 33], legR: [-82, -82, 0], legL: [-82, -82, 0] }),
    from: pose({ torso: 106, head: 108, armR: [3, 3], armL: [1, 1], legR: [-74, -74, 0], legL: [-74, -74, 0] }),
    anchor: 'hands',
    props: ['mat'],
  },
  squat: {
    pose: pose({ torso: 145, armR: [90, 90], armL: [88, 88], legR: [70, -20, 90], legL: [68, -22, 90] }),
    from: pose({ armR: [90, 90], armL: [88, 88] }),
  },
  lunge: {
    pose: pose({ armR: [0, 0], armL: [0, 0], legR: [80, -5, 90], legL: [-12, -90, -90] }),
    from: pose({ armR: [0, 0], armL: [0, 0] }),
  },
};

// An exercise: its text, where it is done, its dosage and its drawing.
const ex = (key, name, position, fig, text, dose = {}, more = {}) => ({ key, name, position, fig, text, dose, ...more });

// ---------- The banks ----------
const BANKS = [
  {
    file: 'poids-du-corps',
    name: 'Poids du corps – progression des pompes',
    about:
      'Quelques minutes par jour, sans matériel, pour gagner de la force pas à pas. Les pompes vont par niveaux : ' +
      'commencez au niveau 1 (au mur) et passez au suivant quand 3 séries de 12 à 15 se font bien, le dos droit. ' +
      'Ajoutez les squats, le pont et la planche selon votre forme.',
    program: {
      name: 'Poids du corps – 10 minutes',
      slots: ['morning'],
      days: [1, 2, 3, 4, 5, 6, 0],
      active: ['pompes-1', 'squat', 'pont', 'planche'],
      description:
        '- Prenez votre temps : la qualité du mouvement compte plus que le nombre.\n- Respirez : expirez dans l’effort, ne bloquez pas la respiration.\n- Changez de niveau de pompes dans « Configurer » quand le niveau actuel devient facile.',
    },
    exercises: [
      ex(
        'pompes-1',
        'Pompes – niveau 1 : au mur',
        'standing',
        {
          pose: pose({ torso: 158, armR: [25, 140], armL: [22, 137], legR: [-22, -22, 90], legL: [-22, -22, 90] }),
          from: pose({ torso: 160, armR: [80, 80], armL: [78, 78], legR: [-20, -20, 90], legL: [-20, -20, 90] }),
          props: ['wall'],
        },
        'Debout face à un mur, à un grand pas, les mains à plat sur le mur à la hauteur des épaules. Pliez les coudes pour approcher la poitrine du mur, puis poussez pour revenir. Le corps reste droit, des talons à la tête.',
        { reps: 12, sets: 3, setRest: 60 },
      ),
      ex(
        'pompes-2',
        'Pompes – niveau 2 : inclinées',
        'standing',
        {
          pose: pose({ torso: 125, head: 128, armR: [40, 40], armL: [38, 38], legR: [-55, -55, 90], legL: [-55, -55, 90] }),
          props: ['counter'],
        },
        'Les mains sur un comptoir ou une table solide, le corps droit et incliné. Descendez la poitrine vers le bord en pliant les coudes, puis poussez. Plus l’appui est bas, plus c’est difficile.',
        { reps: 12, sets: 3, setRest: 60 },
      ),
      ex(
        'pompes-3',
        'Pompes – niveau 3 : sur les genoux',
        'floor',
        {
          pose: pose({ torso: 120, head: 122, armR: [3, 3], armL: [1, 1], legR: [-36, -90, 180], legL: [-38, -90, 180] }),
          anchor: 'hands',
          props: ['mat'],
        },
        'Au sol, sur les mains et les genoux, les mains un peu plus larges que les épaules. Gardez une ligne droite des genoux à la tête, descendez la poitrine vers le sol, puis poussez.',
        { reps: 10, sets: 3, setRest: 60 },
      ),
      ex(
        'pompes-4',
        'Pompes – niveau 4 : complètes',
        'floor',
        {
          pose: pose({ torso: 98, head: 100, armR: [-35, 35], armL: [-37, 33], legR: [-82, -82, 0], legL: [-82, -82, 0] }),
          from: pose({ torso: 106, head: 108, armR: [3, 3], armL: [1, 1], legR: [-74, -74, 0], legL: [-74, -74, 0] }),
          anchor: 'hands',
          props: ['mat'],
        },
        'En appui sur les mains et la pointe des pieds, le corps gainé comme une planche. Descendez jusqu’à ce que la poitrine frôle le sol, puis poussez. Revenez au niveau 3 dès que le dos se creuse.',
        { reps: 8, sets: 3, setRest: 90 },
      ),
      ex(
        'squat',
        'Squats',
        'standing',
        {
          pose: pose({ torso: 145, armR: [90, 90], armL: [88, 88], legR: [70, -20, 90], legL: [68, -22, 90] }),
          from: pose({ armR: [90, 90], armL: [88, 88] }),
        },
        'Debout, les pieds à la largeur des épaules. Poussez les fesses vers l’arrière comme pour vous asseoir, les genoux dans l’axe des pieds, puis remontez. Descendez seulement aussi bas que c’est confortable ; une chaise derrière vous peut servir de repère.',
        { reps: 12, sets: 3, setRest: 60 },
      ),
      ex(
        'pont',
        'Pont fessier',
        'lying',
        {
          pose: pose({ torso: -72, head: -86, armR: [88, 92], armL: [86, 90], legR: [98, -24, 90], legL: [96, -24, 90] }),
          from: pose({ torso: -90, head: -90, armR: [-90, -90], armL: [-90, -90], legR: [130, -15, 90], legL: [128, -15, 90] }),
          props: ['mat'],
        },
        'Couché sur le dos, les genoux pliés, les pieds à plat. Serrez les fesses et soulevez le bassin jusqu’à former une ligne des épaules aux genoux. Tenez, puis redescendez lentement.',
        { reps: 10, hold: 3, sets: 2, setRest: 45 },
      ),
      ex(
        'planche',
        'Planche',
        'floor',
        {
          pose: pose({ torso: 98, head: 100, armR: [0, 90], armL: [0, 90], legR: [-82, -82, 0], legL: [-82, -82, 0] }),
          anchor: 'hands',
          props: ['mat'],
        },
        'Sur les avant-bras et la pointe des pieds (ou les genoux pour commencer), le corps droit. Rentrez légèrement le ventre et respirez normalement. Arrêtez dès que le bas du dos se creuse.',
        { hold: 20, sets: 3, setRest: 45 },
      ),
      ex(
        'fente',
        'Fentes arrière',
        'standing',
        {
          pose: pose({ armR: [0, 0], armL: [0, 0], legR: [80, -5, 90], legL: [-12, -90, -90] }),
          from: pose({ armR: [0, 0], armL: [0, 0] }),
        },
        'Debout, une main sur un appui si besoin. Faites un grand pas vers l’arrière et pliez les deux genoux, puis revenez. Le genou avant reste au-dessus du pied. Alternez les jambes.',
        { reps: 8, sets: 2, setRest: 60 },
        { doseNote: 'par jambe' },
      ),
    ],
  },
  {
    file: 'mobilite-du-matin',
    name: 'Mobilité du matin',
    about:
      'Une routine douce pour réveiller le corps : des mouvements lents, sans forcer, dans une amplitude confortable. Environ 8 minutes.',
    program: {
      name: 'Mobilité du matin',
      slots: ['morning'],
      days: [1, 2, 3, 4, 5, 6, 0],
      description: '- Bougez lentement, sans à-coups.\n- Restez dans une amplitude sans douleur.\n- Respirez calmement tout au long.',
    },
    exercises: [
      ex(
        'bras-ciel',
        'Bras au ciel',
        'standing',
        { pose: front({ armR: [160, 175], armL: [-160, -175] }), from: front({}) },
        'Debout, inspirez en montant les bras sur les côtés jusqu’au-dessus de la tête, expirez en les redescendant.',
        { reps: 8 },
      ),
      ex(
        'cercles-epaules',
        'Cercles des épaules',
        'standing',
        { pose: front({ armR: [90, 90], armL: [-90, -90] }), from: front({}) },
        'Les bras tendus sur les côtés, faites de petits cercles vers l’avant, puis vers l’arrière. Les épaules restent basses.',
        { reps: 10, sets: 2, setRest: 10 },
        { doseNote: 'dans chaque sens' },
      ),
      ex(
        'flexion-laterale',
        'Flexion latérale',
        'standing',
        { pose: front({ torso: 165, head: 160, armR: [8, 0], armL: [-175, 150] }), from: front({}) },
        'Debout, les pieds à la largeur des hanches. Montez un bras au-dessus de la tête et penchez-vous doucement du côté opposé. Revenez, puis changez de côté.',
        { reps: 5, hold: 5 },
        { doseNote: 'de chaque côté' },
      ),
      ex(
        'hanches',
        'Cercles des hanches',
        'standing',
        { pose: front({ armR: [40, -45], armL: [-40, 45] }) },
        'Les mains sur les hanches, faites de grands cercles lents avec le bassin, dans un sens puis dans l’autre.',
        { reps: 8 },
        { doseNote: 'dans chaque sens' },
      ),
      ex(
        'flexion-avant',
        'Flexion avant douce',
        'standing',
        { pose: pose({ torso: 50, head: 30, armR: [20, 10], armL: [18, 8], legR: [8, -4, 90], legL: [6, -4, 90] }), from: pose() },
        'Les genoux légèrement pliés, enroulez le dos vers l’avant, la tête relâchée, aussi loin que c’est confortable. Remontez lentement, vertèbre par vertèbre.',
        { reps: 4, hold: 10 },
      ),
      ex(
        'chat-vache',
        'Chat et vache',
        'floor',
        {
          pose: pose({ torso: 95, head: 70, armR: [0, 0], armL: [-2, -2], legR: [0, -90, 180], legL: [-2, -90, 180] }),
          anchor: 'hands',
          props: ['mat'],
        },
        'À quatre pattes, les mains sous les épaules et les genoux sous les hanches. Arrondissez le dos en rentrant le menton (le chat), puis creusez doucement en levant le regard (la vache).',
        { reps: 8 },
      ),
      ex(
        'mollet-mur',
        'Étirement du mollet',
        'standing',
        { pose: pose({ torso: 165, armR: [60, 100], armL: [58, 98], legR: [35, -5, 90], legL: [-25, -25, 90] }), props: ['wall'] },
        'Face au mur, les mains appuyées, une jambe en avant pliée et l’autre en arrière, tendue, le talon au sol. Penchez-vous vers le mur jusqu’à sentir l’étirement du mollet arrière.',
        { hold: 20, reps: 2 },
        { doseNote: 'de chaque côté' },
      ),
    ],
  },
  {
    file: 'tai-chi-qi-gong',
    name: 'Tai-chi et qi gong – courtes séquences',
    about:
      'Des mouvements lents et continus inspirés du tai-chi et du qi gong, à faire en suivant la minuterie : ' +
      'respirez lentement, gardez les genoux souples et laissez le mouvement suivre la respiration.',
    program: {
      name: 'Qi gong – 10 minutes',
      slots: ['morning', 'evening'],
      days: [1, 2, 3, 4, 5, 6, 0],
      description:
        '- Les genoux restent souples, jamais verrouillés.\n- Le mouvement suit la respiration : lent et continu.\n- Faites-le le matin, le soir, ou les deux.',
    },
    exercises: [
      ex(
        'arbre',
        'Posture de l’arbre',
        'standing',
        { pose: front({ armR: [58, -96], armL: [-58, 96], legR: [12, -8, 90], legL: [-12, 8, -90] }) },
        'Debout, les pieds à la largeur des épaules, les genoux légèrement pliés. Arrondissez les bras devant la poitrine comme pour tenir un gros ballon. Restez immobile, respirez par le ventre, relâchez les épaules.',
        { duration: 120 },
      ),
      ex(
        'soulever-ciel',
        'Soulever le ciel',
        'standing',
        { pose: front({ armR: [172, 178], armL: [-172, -178] }), from: front({ armR: [30, 60], armL: [-30, -60] }) },
        'Les mains devant le ventre, paumes vers le haut. Inspirez en les montant devant vous jusqu’au-dessus de la tête, paumes vers le ciel ; expirez en les redescendant sur les côtés.',
        { duration: 90 },
      ),
      ex(
        'ouvrir-fermer',
        'Ouvrir et fermer',
        'standing',
        {
          pose: front({ armR: [70, 100], armL: [-70, -100], legR: [10, -6, 90], legL: [-10, 6, -90] }),
          from: front({ armR: [30, 150], armL: [-30, -150], legR: [10, -6, 90], legL: [-10, 6, -90] }),
        },
        'Les mains devant la poitrine, paumes face à face. Inspirez en les écartant lentement, expirez en les rapprochant, comme si un ballon se gonflait et se dégonflait entre elles.',
        { duration: 90 },
      ),
      ex(
        'pousser',
        'Pousser la montagne',
        'standing',
        {
          pose: pose({ torso: 172, armR: [85, 92], armL: [83, 90], legR: [35, -8, 90], legL: [-25, -10, 90] }),
          from: pose({ torso: 182, armR: [10, 160], armL: [8, 158], legR: [35, -8, 90], legL: [-25, -10, 90] }),
        },
        'Un pied en avant, le poids sur la jambe arrière, les mains près des épaules. Expirez en transférant le poids vers l’avant et en poussant doucement les mains devant vous ; inspirez en revenant.',
        { duration: 90 },
        { doseNote: 'changez de pied à la moitié' },
      ),
      ex(
        'balancer',
        'Balancer les bras',
        'standing',
        {
          pose: pose({ armR: [-45, -40], armL: [-38, -32], legR: [10, -5, 90], legL: [8, -7, 90] }),
          from: pose({ armR: [65, 75], armL: [72, 82], legR: [10, -5, 90], legL: [8, -7, 90] }),
        },
        'Debout, les genoux souples. Laissez les bras se balancer librement d’avant en arrière, portés par un léger mouvement des genoux. Le haut du corps reste détendu.',
        { duration: 60 },
      ),
      ex(
        'transfert',
        'Transfert du poids',
        'standing',
        { pose: front({ torso: 174, head: 178, legR: [22, -12, 90], legL: [-12, -12, -90], armR: [30, 70], armL: [-30, -70] }) },
        'Les pieds plus larges que les hanches, les genoux pliés. Transférez lentement le poids d’une jambe à l’autre, sans bouger les pieds, le regard à l’horizon.',
        { duration: 90 },
      ),
      ex(
        'fermeture',
        'Fermeture',
        'standing',
        { pose: pose({ armR: [20, 120], armL: [18, 118] }) },
        'Debout, les mains posées l’une sur l’autre sur le bas du ventre. Fermez les yeux si vous êtes stable, respirez lentement et laissez le calme s’installer.',
        { duration: 60 },
      ),
    ],
  },
  {
    file: 'equilibre',
    name: 'Équilibre – prévenir les chutes',
    about:
      'Des exercices simples pour améliorer l’équilibre et la force des jambes, à faire près d’un comptoir ou d’une chaise solide. ' +
      'Tenez-vous d’abord à deux mains, puis à une main, puis du bout des doigts, à mesure que c’est facile.',
    program: {
      name: 'Équilibre au quotidien',
      slots: ['morning', 'evening'],
      days: [1, 2, 3, 4, 5, 6, 0],
      description:
        '- Toujours près d’un appui stable : comptoir, chaise solide, rampe.\n- Portez des chaussures fermées ou soyez pieds nus sur un sol non glissant.\n- Arrêtez si vous avez un étourdissement.',
    },
    exercises: [
      ex(
        'assis-debout',
        'Assis-debout',
        'sitting',
        { pose: pose(), from: P.sit, props: ['chair'] },
        'Assis sur une chaise solide, les pieds à plat. Penchez-vous un peu vers l’avant et levez-vous sans vous aider des mains si possible, puis rasseyez-vous lentement.',
        { reps: 8, sets: 2, setRest: 60 },
      ),
      ex(
        'une-jambe',
        'Debout sur une jambe',
        'standing',
        { pose: pose({ armR: [60, 90], armL: [58, 88], legR: [2, 0, 90], legL: [80, -10, 90] }), props: ['counter'] },
        'Face au comptoir, une main ou deux en appui. Levez un pied et tenez l’équilibre sur l’autre jambe, puis changez.',
        { hold: 15, reps: 3 },
        { doseNote: 'par jambe' },
      ),
      ex(
        'tandem',
        'Pieds en tandem',
        'standing',
        { pose: pose({ armR: [60, 90], armL: [-4, 0], legR: [14, 2, 90], legL: [-14, -2, 90] }), props: ['counter'] },
        'Près du comptoir, placez un pied juste devant l’autre, le talon contre les orteils, comme sur une ligne. Tenez, puis inversez les pieds.',
        { hold: 20, reps: 3 },
      ),
      ex(
        'pointes',
        'Sur la pointe des pieds',
        'standing',
        {
          pose: pose({ armR: [60, 90], armL: [58, 88], legR: [2, 0, 30], legL: [-2, 0, 30] }),
          from: pose({ armR: [60, 90], armL: [58, 88] }),
          props: ['counter'],
        },
        'Les mains sur le comptoir, montez lentement sur la pointe des pieds, tenez une seconde, puis redescendez en contrôlant.',
        { reps: 12, sets: 2, setRest: 45 },
      ),
      ex(
        'talons',
        'Sur les talons',
        'standing',
        {
          pose: pose({ torso: 178, armR: [60, 90], armL: [58, 88], legR: [0, 0, 120], legL: [10, 4, 120], foot: 16 }),
          from: pose({ armR: [60, 90], armL: [58, 88] }),
          props: ['counter'],
        },
        'Les mains sur le comptoir, soulevez les orteils pour vous tenir sur les talons, puis reposez les pieds.',
        { reps: 10, sets: 2, setRest: 45 },
      ),
      ex(
        'cote',
        'Jambe sur le côté',
        'standing',
        { pose: front({ armL: [-50, -20], legR: [30, 30, 90] }), from: front({ armL: [-50, -20] }), anchor: 'hip', props: ['chair-side'] },
        'Debout, une main sur le dossier d’une chaise. Levez lentement une jambe sur le côté, le pied pointé vers l’avant et le tronc droit, puis redescendez.',
        { reps: 8 },
        { doseNote: 'par jambe' },
      ),
      ex(
        'marche-sur-place',
        'Marche sur place',
        'standing',
        { pose: pose({ armR: [-30, -10], armL: [40, 70], legR: [2, 0, 90], legL: [85, 0, 90] }), props: ['counter'] },
        'Près du comptoir, marchez sur place en levant bien les genoux, à un rythme confortable.',
        { duration: 60 },
      ),
    ],
  },
  {
    file: 'pauses-au-bureau',
    name: 'Pauses au bureau',
    about:
      'De courtes pauses actives pour la journée devant l’écran : chacune prend une ou deux minutes, sur votre chaise ou debout à côté. ' +
      'Une pause toutes les heures vaut mieux qu’une longue pause en fin de journée.',
    program: {
      name: 'Pauses au bureau',
      slots: ['morning', 'noon', 'evening'],
      days: [1, 2, 3, 4, 5],
      description: '- Une pause à chaque moment de la journée de travail.\n- Les mouvements sont doux : aucun ne doit faire mal.',
    },
    exercises: [
      ex(
        'cou',
        'Inclinaison du cou',
        'sitting',
        { pose: front({ head: 160 }) },
        'Assis bien droit, inclinez doucement l’oreille vers l’épaule, sans lever l’épaule. Tenez, puis changez de côté.',
        { hold: 15, reps: 2 },
        { doseNote: 'de chaque côté' },
      ),
      ex(
        'epaules',
        'Haussements d’épaules',
        'sitting',
        { pose: sitFront({ shrug: 13 }), from: sitFront(), props: ['chair-front'] },
        'Montez les épaules vers les oreilles en inspirant, puis relâchez-les d’un coup en expirant.',
        { reps: 10 },
      ),
      ex(
        'dos-assis',
        'Grandir le dos',
        'sitting',
        { pose: sit({ torso: 186, head: 190, armR: [170, 176], armL: [168, 174] }), from: P.sit, ...SEAT },
        'Assis au bord de la chaise, entrecroisez les doigts et montez les bras au-dessus de la tête, paumes vers le plafond. Grandissez-vous, respirez, puis relâchez.',
        { hold: 10, reps: 3 },
      ),
      ex(
        'bras-avant',
        'Étirer les bras devant',
        'sitting',
        { pose: sit({ torso: 175, head: 165, armR: [90, 90], armL: [88, 88] }), ...SEAT },
        'Les doigts entrecroisés, poussez les mains loin devant vous en arrondissant le haut du dos et en rentrant le menton.',
        { hold: 10, reps: 3 },
      ),
      ex(
        'genoux',
        'Marche assise',
        'sitting',
        { pose: sit({ armR: [-12, 8], armL: [-14, 6], legR: [126, 4, 90] }), ...SEAT },
        'Assis bien droit, levez un genou puis l’autre, comme pour marcher, à un rythme régulier.',
        { duration: 45 },
      ),
      ex(
        'poitrine',
        'Ouvrir la poitrine',
        'standing',
        { pose: pose({ torso: 184, head: 188, armR: [-35, -25], armL: [-37, -27] }), from: pose() },
        'Debout, les mains jointes derrière le dos. Ouvrez la poitrine en rapprochant les omoplates et en éloignant doucement les mains du dos.',
        { hold: 15, reps: 2 },
      ),
      ex(
        'se-lever',
        'Se lever et marcher',
        'standing',
        { pose: pose({ armR: [-25, -10], armL: [30, 60], legR: [-20, -10, 90], legL: [25, 0, 90] }) },
        'Levez-vous et marchez une ou deux minutes : un verre d’eau, un escalier, une fenêtre. Laissez aussi les yeux regarder au loin.',
        { duration: 120 },
      ),
    ],
  },
  // ---------- V3: more illustrated banks ----------
  {
    file: 'dos',
    name: 'Dos – le bas du dos en douceur',
    about:
      'Des mouvements doux pour garder le bas du dos mobile et le renforcer petit à petit, la plupart couchés sur un tapis. ' +
      'Bougez lentement, dans une amplitude confortable : une légère tension est normale, une douleur ne l’est pas. Environ 10 minutes.',
    program: {
      name: 'Dos en douceur',
      slots: ['morning'],
      days: [1, 2, 3, 4, 5, 6, 0],
      description: '- Bougez lentement, sans à-coups.\n- Expirez pendant l’effort.\n- Arrêtez si une douleur descend dans la jambe.',
    },
    exercises: [
      ex(
        'genoux-poitrine',
        'Genoux à la poitrine',
        'lying',
        LIE({ armR: [166, 78], armL: [163, 75], legR: [-125, 100, 150], legL: [-121, 103, 150] }),
        'Couché sur le dos, ramenez les deux genoux vers la poitrine et tenez-les avec les mains. Respirez calmement et laissez le bas du dos s’allonger sur le sol.',
        { hold: 20, reps: 3 },
      ),
      ex(
        'bascule-bassin',
        'Bascule du bassin',
        'lying',
        LIE({ torso: -86, armR: [86, 92], armL: [84, 90], legR: [128, -14, 90], legL: [126, -14, 90] }, { from: F.lieBent }),
        'Couché sur le dos, les genoux pliés. Rentrez doucement le ventre pour plaquer le bas du dos au sol, en basculant le bassin, puis relâchez. Le mouvement est petit.',
        { reps: 10, hold: 3 },
      ),
      ex(
        'pont',
        'Pont fessier',
        'lying',
        F.bridge,
        'Couché sur le dos, les genoux pliés, les pieds à plat. Serrez les fesses et soulevez le bassin jusqu’à former une ligne des épaules aux genoux. Tenez, puis redescendez lentement.',
        { reps: 10, hold: 3, sets: 2, setRest: 45 },
      ),
      ex(
        'chat-vache',
        'Chat et vache',
        'floor',
        F.catCow,
        'À quatre pattes, les mains sous les épaules et les genoux sous les hanches. Arrondissez le dos en rentrant le menton, puis creusez doucement en levant le regard.',
        { reps: 8 },
      ),
      ex(
        'bird-dog',
        'Bras et jambe opposés',
        'floor',
        {
          pose: pose({ torso: 95, head: 92, armR: [100, 100], armL: [-2, -2], legR: [-88, -88, 0], legL: [-2, -90, 180] }),
          from: F.catCow.pose,
          anchor: 'hip',
          props: ['mat'],
        },
        'À quatre pattes, le dos plat. Allongez un bras vers l’avant et la jambe opposée vers l’arrière, sans creuser le dos ni tourner le bassin. Tenez, revenez, puis changez de côté.',
        { reps: 6, hold: 5, sets: 2, setRest: 30 },
        { doseNote: 'de chaque côté' },
      ),
      ex(
        'enfant',
        'Posture de l’enfant',
        'floor',
        F.child,
        'À genoux, assis sur les talons. Penchez-vous vers l’avant, le front vers le sol, les bras allongés devant vous. Respirez dans le dos.',
        { hold: 30, reps: 2 },
      ),
      ex(
        'sphinx',
        'Sphinx',
        'lying',
        F.sphinx,
        'Couché sur le ventre, appuyé sur les avant-bras, les coudes sous les épaules. Laissez le bas du dos se creuser doucement, les épaules basses, puis redescendez.',
        { hold: 20, reps: 3 },
      ),
    ],
  },
  {
    file: 'cou-epaules',
    name: 'Cou et épaules',
    about:
      'Pour détendre le cou et les épaules et redresser la posture, surtout après de longues heures assis ou devant un écran. ' +
      'Les mouvements sont lents et petits ; ne forcez jamais une position du cou. Environ 6 minutes.',
    program: {
      name: 'Cou et épaules – pause',
      slots: ['noon'],
      days: [1, 2, 3, 4, 5],
      description:
        '- Gardez les épaules basses, loin des oreilles.\n- Bougez le cou lentement, sans faire de grands cercles.\n- Arrêtez si vous sentez un engourdissement ou un étourdissement.',
    },
    exercises: [
      ex(
        'menton',
        'Rentrer le menton',
        'sitting',
        { pose: sit({ head: 182 }), from: sit({ head: 150 }), ...SEAT },
        'Assis bien droit, reculez doucement la tête comme pour faire un double menton, le regard à l’horizontale. Tenez, puis relâchez.',
        { reps: 10, hold: 3 },
      ),
      ex(
        'flexion-cou',
        'Menton vers la poitrine',
        'sitting',
        { pose: sit({ head: 120 }), from: sit(), ...SEAT },
        'Assis, laissez le menton descendre lentement vers la poitrine jusqu’à sentir l’étirement derrière le cou. Respirez, puis remontez lentement.',
        { hold: 15, reps: 3 },
      ),
      ex(
        'trapeze',
        'Étirement du trapèze',
        'standing',
        { pose: front({ head: 150, armR: [150, -110] }), from: front({}), anchor: 'hip' },
        'Debout ou assis, penchez la tête vers une épaule. La main du même côté peut poser un poids léger sur la tête, sans tirer. Tenez, puis changez de côté.',
        { hold: 20, reps: 2 },
        { doseNote: 'de chaque côté' },
      ),
      ex(
        'omoplates',
        'Serrer les omoplates',
        'standing',
        { pose: pose({ armR: [-35, 70], armL: [-37, 68] }), from: pose({ armR: [40, 90], armL: [38, 88] }) },
        'Debout, les coudes pliés à 90 degrés devant vous. Reculez les coudes en rapprochant les omoplates, sans monter les épaules. Tenez, puis relâchez.',
        { reps: 12, hold: 3 },
      ),
      ex(
        'ange-mur',
        'Ange au mur',
        'standing',
        { pose: front({ armR: [148, 170], armL: [-148, -170] }), from: front({ armR: [65, 165], armL: [-65, -165] }), anchor: 'hip' },
        'Le dos, la tête et les fesses contre un mur. Les bras en forme de W contre le mur, glissez-les lentement vers le haut sans les décoller, puis redescendez.',
        { reps: 8, sets: 2, setRest: 30 },
      ),
      ex(
        'porte',
        'Étirement dans le cadre de porte',
        'standing',
        { pose: pose({ torso: 172, armR: [88, 178], armL: [86, 176], legR: [20, 0, 90], legL: [-15, -10, 90] }), props: ['wall'] },
        'Dans un cadre de porte, les avant-bras appuyés de chaque côté, les coudes à la hauteur des épaules. Avancez d’un petit pas jusqu’à sentir l’étirement de la poitrine.',
        { hold: 20, reps: 3 },
      ),
      ex(
        'bras-croise',
        'Bras croisé devant',
        'standing',
        { pose: front({ armR: [-80, -95], armL: [-30, 60] }), from: front({}), anchor: 'hip' },
        'Amenez un bras tendu devant la poitrine et tenez-le avec l’autre main, au-dessus du coude. Gardez l’épaule basse. Tenez, puis changez de bras.',
        { hold: 20, reps: 2 },
        { doseNote: 'de chaque côté' },
      ),
    ],
  },
  {
    file: 'gainage',
    name: 'Tronc – gainage progressif',
    about:
      'Pour un tronc solide qui protège le dos : des exercices qui demandent de garder le corps stable plutôt que de faire des redressements. ' +
      'Commencez par les versions faciles (sur les genoux) et allongez les temps de maintien à mesure que c’est facile, le dos toujours droit.',
    program: {
      name: 'Gainage – 3 fois par semaine',
      slots: ['morning'],
      days: [1, 3, 5],
      active: ['dead-bug', 'planche-genoux', 'pont-marche', 'nageur'],
      description:
        '- Respirez normalement pendant les maintiens, ne bloquez pas l’air.\n- Arrêtez dès que le bas du dos se creuse.\n- Passez à la planche complète quand 30 secondes sur les genoux se font bien.',
    },
    exercises: [
      ex(
        'dead-bug',
        'Insecte mort',
        'lying',
        LIE({ armR: [178, 178], armL: [-112, -106], legR: [97, 97, 180], legL: [178, 90, 180] }),
        'Couché sur le dos, les bras vers le plafond et les genoux pliés au-dessus des hanches. Allongez lentement un bras vers l’arrière et la jambe opposée vers l’avant, le bas du dos collé au sol, puis revenez et changez.',
        { reps: 6, sets: 2, setRest: 45 },
        { doseNote: 'de chaque côté' },
      ),
      ex(
        'planche-genoux',
        'Planche sur les genoux',
        'floor',
        {
          pose: pose({ torso: 109, head: 109, armR: [0, 90], armL: [0, 90], legR: [-71, -135, -150], legL: [-71, -130, -145] }),
          anchor: 'hands',
          props: ['mat'],
        },
        'Sur les avant-bras et les genoux, le corps droit des genoux à la tête. Rentrez légèrement le ventre et respirez normalement.',
        { hold: 20, sets: 3, setRest: 45 },
      ),
      ex(
        'planche',
        'Planche',
        'floor',
        F.plank,
        'Sur les avant-bras et la pointe des pieds, le corps droit. Rentrez légèrement le ventre et respirez normalement. Arrêtez dès que le bas du dos se creuse.',
        { hold: 20, sets: 3, setRest: 45 },
      ),
      ex(
        'planche-cote',
        'Planche de côté',
        'floor',
        {
          pose: pose({ torso: 108, head: 110, armR: [0, 90], armL: [175, 175], legR: [-72, -72, 0], legL: [-74, -74, 0] }),
          anchor: 'hands',
          props: ['mat'],
        },
        'Couché sur le côté, en appui sur un avant-bras, le coude sous l’épaule. Soulevez le bassin pour former une ligne droite ; pliez les genoux pour commencer. Tenez, puis changez de côté.',
        { hold: 15, reps: 2 },
        { doseNote: 'de chaque côté' },
      ),
      ex(
        'pont-marche',
        'Pont en marche',
        'lying',
        {
          pose: pose({ torso: -72, head: -86, armR: [88, 92], armL: [86, 90], legR: [106, 106, 180], legL: [96, -24, 90] }),
          from: F.bridge.pose,
          props: ['mat'],
        },
        'En position de pont, le bassin levé. Allongez une jambe sans laisser le bassin descendre, reposez-la, puis l’autre.',
        { reps: 6, sets: 2, setRest: 45 },
        { doseNote: 'de chaque côté' },
      ),
      ex(
        'nageur',
        'Nageur',
        'lying',
        {
          pose: pose({ torso: 100, head: 98, armR: [104, 102], armL: [101, 99], legR: [-100, -100, -97], legL: [-98, -98, -95] }),
          anchor: 'hip',
          props: ['mat'],
        },
        'Couché sur le ventre, les bras allongés devant. Soulevez un peu les bras et les jambes du sol, le regard vers le sol, puis redescendez. Le mouvement reste petit.',
        { reps: 8, hold: 3, sets: 2, setRest: 45 },
      ),
      ex(
        'grimpeur',
        'Grimpeur lent',
        'floor',
        {
          pose: pose({ torso: 104, head: 106, armR: [3, 3], armL: [1, 1], legR: [30, -60, 0], legL: [-76, -76, 0] }),
          anchor: 'hands',
          props: ['mat'],
        },
        'En appui sur les mains, le corps droit. Amenez lentement un genou vers la poitrine sans lever les fesses, reposez le pied, puis l’autre.',
        { reps: 8, sets: 2, setRest: 45 },
        { doseNote: 'de chaque côté' },
      ),
    ],
  },
  {
    file: 'etirements-soir',
    name: 'Étirements du soir',
    about:
      'Une routine calme au sol pour relâcher les hanches, l’arrière des jambes et le dos avant de dormir. ' +
      'Entrez dans chaque étirement doucement, sans rebond, et respirez lentement. Environ 10 minutes.',
    program: {
      name: 'Étirements du soir',
      slots: ['evening'],
      days: [1, 2, 3, 4, 5, 6, 0],
      description:
        '- Jamais de rebond : tenez la position.\n- Une sensation d’étirement, jamais de douleur.\n- Expirez pour vous relâcher un peu plus.',
    },
    exercises: [
      ex(
        'ischios',
        'Arrière de la cuisse',
        'lying',
        LIE({ armR: [103, 131], armL: [101, 129], legR: [192, 192, -78], legL: [90, 90, 180] }),
        'Couché sur le dos, levez une jambe tendue et tenez-la derrière la cuisse (ou avec une serviette autour du pied). L’autre jambe reste au sol. Tenez, puis changez.',
        { hold: 30, reps: 2 },
        { doseNote: 'de chaque côté' },
      ),
      ex(
        'fessier',
        'Étirement du fessier',
        'lying',
        LIE({ armR: [103, 131], armL: [101, 129], legR: [195, 90, 180], legL: [134, -114, -160] }),
        'Couché sur le dos, les genoux pliés. Posez une cheville sur le genou opposé, puis ramenez les deux jambes vers vous en tenant la cuisse. Tenez, puis changez.',
        { hold: 30, reps: 2 },
        { doseNote: 'de chaque côté' },
      ),
      ex(
        'psoas',
        'Fente basse à genou',
        'floor',
        { pose: pose({ armR: [40, 40], armL: [38, 38], legR: [80, 0, 90], legL: [-35, -90, -90] }), anchor: 'hip', props: ['mat'] },
        'Un genou au sol, l’autre pied devant, le genou avant au-dessus du pied. Avancez doucement le bassin jusqu’à sentir l’étirement à l’avant de la hanche arrière. Tenez, puis changez.',
        { hold: 30, reps: 2 },
        { doseNote: 'de chaque côté' },
      ),
      ex(
        'papillon',
        'Papillon',
        'floor',
        {
          pose: front({ armR: [18, -28], armL: [-18, 28], legR: [78, -88, -90], legL: [-78, 88, 90] }),
          anchor: 'hip',
          props: ['mat'],
        },
        'Assis au sol, les plantes des pieds l’une contre l’autre, les genoux qui tombent sur les côtés. Tenez les pieds, le dos droit, et laissez les genoux descendre doucement.',
        { hold: 30, reps: 2 },
      ),
      ex(
        'flexion-assise',
        'Flexion assise',
        'floor',
        {
          pose: pose({ torso: 125, head: 115, armR: [95, 92], armL: [93, 90], legR: [90, 90, 180], legL: [88, 88, 180] }),
          from: pose({ armR: [10, 5], armL: [8, 3], legR: [90, 90, 180], legL: [88, 88, 180] }),
          anchor: 'hip',
          props: ['mat'],
        },
        'Assis au sol, les jambes allongées, les genoux un peu pliés si besoin. Penchez-vous vers l’avant à partir des hanches, le dos long, les mains vers les pieds.',
        { hold: 30, reps: 2 },
      ),
      ex(
        'enfant',
        'Posture de l’enfant',
        'floor',
        F.child,
        'À genoux, assis sur les talons. Penchez-vous vers l’avant, le front vers le sol, les bras allongés devant vous. Respirez dans le dos.',
        { hold: 30, reps: 2 },
      ),
      ex(
        'respiration',
        'Respiration couchée',
        'lying',
        LIE({ armR: [150, 60], armL: [148, 58], legR: [128, -12, 90], legL: [126, -12, 90] }),
        'Couché sur le dos, les genoux pliés, les mains sur le ventre. Inspirez lentement par le nez en gonflant le ventre, puis expirez encore plus lentement.',
        { duration: 120 },
      ),
    ],
  },
  {
    file: 'callisthenie-militaire',
    name: 'Callisthénie militaire – circuit',
    about:
      'Un circuit sans matériel inspiré de l’entraînement physique militaire : des mouvements simples, enchaînés, qui font monter le cœur et travaillent tout le corps. ' +
      'Faites les exercices l’un après l’autre, reposez-vous à la fin du circuit, puis recommencez. Pour des personnes déjà actives : ' +
      'réduisez les nombres ou faites les pompes sur les genoux au besoin.',
    program: {
      name: 'Circuit militaire – 15 minutes',
      slots: ['morning'],
      days: [1, 3, 5],
      description:
        '- Échauffez-vous d’abord : marche rapide ou sauts lents pendant 2 minutes.\n- La qualité d’abord : ralentissez plutôt que de mal faire un mouvement.\n- Buvez de l’eau et arrêtez si vous êtes étourdi.',
    },
    exercises: [
      ex(
        'sauts-etoile',
        'Sauts en étoile',
        'standing',
        {
          pose: front({ armR: [155, 170], armL: [-155, -170], legR: [18, 18, 90], legL: [-18, -18, -90] }),
          from: front({}),
          anchor: 'hip',
        },
        'Debout, sautez en écartant les pieds et en montant les bras au-dessus de la tête, puis revenez en sautant. Gardez un rythme régulier ; sans sauter, faites un pas de côté.',
        { reps: 30, sets: 3, setRest: 30 },
      ),
      ex(
        'pompes',
        'Pompes',
        'floor',
        F.pushUp,
        'En appui sur les mains et la pointe des pieds, le corps gainé. Descendez la poitrine près du sol, puis poussez. Sur les genoux si le dos se creuse.',
        { reps: 10, sets: 3, setRest: 30 },
      ),
      ex(
        'redressements',
        'Redressements assis',
        'lying',
        {
          pose: pose({ torso: -140, head: -150, armR: [55, -168], armL: [52, -171], legR: [150, 28, 90], legL: [148, 28, 90] }),
          from: LIEP({ armR: [105, -118], armL: [102, -121], legR: [150, 28, 90], legL: [148, 28, 90] }),
          anchor: 'hip',
          props: ['mat'],
        },
        'Couché sur le dos, les genoux pliés, les pieds au sol, les bras croisés sur la poitrine. Montez le haut du corps vers les genoux en expirant, puis redescendez lentement.',
        { reps: 15, sets: 3, setRest: 30 },
      ),
      ex(
        'squats',
        'Squats',
        'standing',
        F.squat,
        'Debout, les pieds à la largeur des épaules. Poussez les fesses vers l’arrière comme pour vous asseoir, les genoux dans l’axe des pieds, puis remontez.',
        { reps: 20, sets: 3, setRest: 30 },
      ),
      ex(
        'battements',
        'Battements de jambes',
        'lying',
        { pose: LIE({ armR: [88, 88], armL: [86, 86], legR: [108, 108, 180], legL: [96, 96, 180] }).pose, props: ['mat'] },
        'Couché sur le dos, les mains sous les fesses, les jambes tendues un peu au-dessus du sol. Battez des jambes en petits mouvements rapides, le bas du dos collé au sol.',
        { duration: 30, sets: 3, setRest: 30 },
      ),
      ex(
        'burpees',
        'Burpees',
        'floor',
        {
          pose: F.pushUp.from,
          from: pose({ torso: 125, head: 115, armR: [5, 5], armL: [3, 3], legR: [105, -35, 90], legL: [103, -37, 90] }),
          anchor: 'hands',
          props: ['mat'],
        },
        'Debout, accroupissez-vous et posez les mains au sol, lancez les pieds vers l’arrière en planche, ramenez-les, puis relevez-vous en sautant. Sans saut : reculez un pied à la fois.',
        { reps: 8, sets: 3, setRest: 45 },
      ),
      ex(
        'grimpeur',
        'Grimpeur',
        'floor',
        {
          pose: pose({ torso: 104, head: 106, armR: [3, 3], armL: [1, 1], legR: [30, -60, 0], legL: [-76, -76, 0] }),
          anchor: 'hands',
          props: ['mat'],
        },
        'En appui sur les mains, le corps droit. Ramenez les genoux vers la poitrine l’un après l’autre, en rythme, sans lever les fesses.',
        { duration: 30, sets: 3, setRest: 30 },
      ),
      ex(
        'fentes',
        'Fentes alternées',
        'standing',
        F.lunge,
        'Debout, faites un grand pas vers l’arrière et pliez les deux genoux, puis revenez et changez de jambe. Le genou avant reste au-dessus du pied.',
        { reps: 10, sets: 3, setRest: 30 },
        { doseNote: 'par jambe' },
      ),
    ],
  },
];

// ---------- What each exercise works (shared/tags.ts) ----------
// T(regions, main muscles, helping muscles, joints, types, movements): space-separated values of the vocabulary.
const T = (regions, primary, secondary, joints, types, patterns) =>
  Object.fromEntries(Object.entries({ regions, primary, secondary, joints, types, patterns }).map(([k, v]) => [k, v ? v.split(' ') : []]));
const TAGS = {
  'poids-du-corps': {
    'pompes-1': T('upper', 'chest triceps', 'shoulders abs', 'shoulder elbow wrist', 'strength', 'push'),
    'pompes-2': T('upper', 'chest triceps', 'shoulders abs', 'shoulder elbow wrist', 'strength', 'push'),
    'pompes-3': T('upper', 'chest triceps', 'shoulders abs', 'shoulder elbow wrist', 'strength', 'push'),
    'pompes-4': T('upper', 'chest triceps', 'shoulders abs glutes', 'shoulder elbow wrist', 'strength', 'push antiRotation'),
    squat: T('lower', 'quads glutes', 'hamstrings adductors lowerBack', 'hip knee ankle', 'strength', 'squat'),
    pont: T('lower', 'glutes hamstrings', 'lowerBack abs', 'hip', 'strength', 'hinge'),
    planche: T('core', 'abs', 'obliques shoulders glutes', 'shoulder spine', 'strength', 'antiRotation'),
    fente: T('lower', 'quads glutes', 'hamstrings adductors calves', 'hip knee ankle', 'strength balance', 'lunge'),
  },
  'mobilite-du-matin': {
    'bras-ciel': T('upper', 'shoulders', 'upperBack traps', 'shoulder', 'mobility breathing', ''),
    'cercles-epaules': T('upper', 'shoulders', 'traps upperBack', 'shoulder', 'mobility', 'rotation'),
    'flexion-laterale': T('core', 'obliques', 'upperBack lowerBack', 'spine', 'stretch mobility', ''),
    hanches: T('lower', 'glutes hipFlexors', 'lowerBack obliques', 'hip spine', 'mobility', 'rotation'),
    'flexion-avant': T('full', 'hamstrings lowerBack', 'calves glutes', 'spine hip', 'stretch', 'hinge'),
    'chat-vache': T('core', 'lowerBack abs', 'upperBack neck', 'spine', 'mobility', ''),
    'mollet-mur': T('lower', 'calves', 'hipFlexors', 'ankle knee', 'stretch', ''),
  },
  'tai-chi-qi-gong': {
    arbre: T('full', 'quads', 'glutes shoulders abs', 'knee hip', 'balance breathing strength', ''),
    'soulever-ciel': T('upper', 'shoulders', 'upperBack traps abs', 'shoulder spine', 'mobility breathing', ''),
    'ouvrir-fermer': T('upper', 'shoulders chest', 'upperBack', 'shoulder', 'mobility breathing', ''),
    pousser: T('full', 'quads shoulders', 'glutes triceps', 'knee hip shoulder elbow', 'balance breathing', 'push'),
    balancer: T('full', 'shoulders', 'obliques calves', 'shoulder knee', 'mobility cardio', 'rotation'),
    transfert: T('lower', 'quads glutes', 'adductors abductors', 'hip knee ankle', 'balance', ''),
    fermeture: T('core', '', '', '', 'breathing', ''),
  },
  equilibre: {
    'assis-debout': T('lower', 'quads glutes', 'hamstrings abs', 'hip knee', 'strength balance', 'squat'),
    'une-jambe': T('lower', 'glutes abductors', 'calves abs', 'hip ankle', 'balance', ''),
    tandem: T('lower', 'calves', 'abductors adductors abs', 'ankle hip', 'balance', ''),
    pointes: T('lower', 'calves', '', 'ankle', 'strength balance', ''),
    talons: T('lower', 'tibialis', '', 'ankle', 'strength balance', ''),
    cote: T('lower', 'abductors glutes', 'obliques', 'hip', 'strength balance', ''),
    'marche-sur-place': T('lower', 'hipFlexors quads', 'calves abs', 'hip knee ankle', 'cardio balance', 'gait'),
  },
  'pauses-au-bureau': {
    cou: T('upper', 'neck traps', '', 'neck', 'stretch', ''),
    epaules: T('upper', 'traps', 'neck', 'shoulder', 'mobility', ''),
    'dos-assis': T('upper', 'upperBack shoulders', 'abs', 'spine shoulder', 'stretch breathing', ''),
    'bras-avant': T('upper', 'upperBack', 'shoulders', 'spine shoulder', 'stretch', ''),
    genoux: T('lower', 'hipFlexors', 'abs quads', 'hip', 'mobility cardio', 'gait'),
    poitrine: T('upper', 'chest shoulders', 'upperBack', 'shoulder', 'stretch', ''),
    'se-lever': T('full', 'quads', 'calves glutes', 'hip knee ankle', 'cardio', 'gait'),
  },
  dos: {
    'genoux-poitrine': T('core', 'lowerBack glutes', '', 'hip spine', 'stretch', ''),
    'bascule-bassin': T('core', 'abs', 'lowerBack', 'hip spine', 'mobility strength', 'antiRotation'),
    pont: T('lower', 'glutes hamstrings', 'lowerBack abs', 'hip', 'strength', 'hinge'),
    'chat-vache': T('core', 'lowerBack upperBack', 'abs', 'spine', 'mobility', ''),
    'bird-dog': T('core', 'lowerBack glutes', 'abs shoulders hamstrings', 'shoulder spine hip', 'strength balance', 'antiRotation'),
    enfant: T('core', 'lowerBack', 'upperBack shoulders glutes', 'spine hip knee', 'stretch breathing', ''),
    sphinx: T('core', 'lowerBack abs', 'shoulders', 'spine', 'mobility stretch', ''),
  },
  'cou-epaules': {
    menton: T('upper', 'neck', 'upperBack', 'neck', 'mobility strength', ''),
    'flexion-cou': T('upper', 'neck traps', '', 'neck', 'stretch', ''),
    trapeze: T('upper', 'traps neck', '', 'neck', 'stretch', ''),
    omoplates: T('upper', 'upperBack', 'traps shoulders', 'shoulder', 'strength', 'pull'),
    'ange-mur': T('upper', 'upperBack shoulders', 'traps', 'shoulder spine', 'mobility', ''),
    porte: T('upper', 'chest shoulders', 'biceps', 'shoulder', 'stretch', ''),
    'bras-croise': T('upper', 'shoulders', 'upperBack', 'shoulder', 'stretch', ''),
  },
  gainage: {
    'dead-bug': T('core', 'abs', 'obliques hipFlexors shoulders', 'hip shoulder spine', 'strength', 'antiRotation'),
    'planche-genoux': T('core', 'abs', 'obliques shoulders', 'shoulder spine', 'strength', 'antiRotation'),
    planche: T('core', 'abs', 'obliques shoulders glutes', 'shoulder spine', 'strength', 'antiRotation'),
    'planche-cote': T('core', 'obliques', 'abs abductors shoulders', 'shoulder spine hip', 'strength', 'antiRotation'),
    'pont-marche': T('lower', 'glutes hamstrings', 'abs lowerBack', 'hip', 'strength balance', 'hinge antiRotation'),
    nageur: T('core', 'lowerBack glutes', 'upperBack shoulders hamstrings', 'spine shoulder hip', 'strength', ''),
    grimpeur: T('core', 'abs hipFlexors', 'shoulders obliques', 'shoulder hip', 'strength', 'antiRotation'),
  },
  'etirements-soir': {
    ischios: T('lower', 'hamstrings', 'calves', 'hip knee', 'stretch', ''),
    fessier: T('lower', 'glutes', 'lowerBack', 'hip', 'stretch', ''),
    psoas: T('lower', 'hipFlexors quads', 'abs', 'hip', 'stretch', 'lunge'),
    papillon: T('lower', 'adductors', 'lowerBack', 'hip', 'stretch', ''),
    'flexion-assise': T('lower', 'hamstrings lowerBack', 'calves', 'hip spine', 'stretch', 'hinge'),
    enfant: T('core', 'lowerBack', 'upperBack shoulders glutes', 'spine hip knee', 'stretch breathing', ''),
    respiration: T('core', 'abs', '', '', 'breathing', ''),
  },
  'callisthenie-militaire': {
    'sauts-etoile': T('full', 'calves shoulders', 'quads glutes abductors adductors', 'shoulder hip knee ankle', 'cardio', ''),
    pompes: T('upper', 'chest triceps', 'shoulders abs glutes', 'shoulder elbow wrist', 'strength', 'push antiRotation'),
    redressements: T('core', 'abs hipFlexors', 'obliques', 'spine hip', 'strength', ''),
    squats: T('lower', 'quads glutes', 'hamstrings adductors lowerBack', 'hip knee ankle', 'strength', 'squat'),
    battements: T('core', 'abs hipFlexors', 'quads', 'hip', 'strength', 'antiRotation'),
    burpees: T(
      'full',
      'quads chest',
      'glutes triceps shoulders abs',
      'shoulder elbow wrist hip knee ankle',
      'cardio strength',
      'squat push',
    ),
    grimpeur: T('core', 'abs hipFlexors', 'shoulders obliques quads', 'shoulder hip knee', 'cardio strength', 'antiRotation'),
    fentes: T('lower', 'quads glutes', 'hamstrings adductors calves', 'hip knee ankle', 'strength balance', 'lunge'),
  },
};
for (const b of BANKS) for (const e of b.exercises) if (!TAGS[b.file]?.[e.key]) throw new Error(`No tags for ${b.file}/${e.key}`);

// ---------- Texts and their translations ----------
const LANGS = ['en', 'es', 'pt', 'de', 'it', 'zh', 'ja', 'ru', 'ko', 'hi', 'ht'];
const texts = { health: HEALTH };
for (const b of BANKS) {
  Object.assign(texts, {
    [`${b.file}.name`]: b.name,
    [`${b.file}.about`]: b.about,
    [`${b.file}.program.name`]: b.program.name,
    [`${b.file}.program.description`]: b.program.description,
  });
  for (const e of b.exercises) {
    texts[`${b.file}.${e.key}.name`] = e.name;
    texts[`${b.file}.${e.key}.text`] = e.text;
    if (e.doseNote) texts[`${b.file}.${e.key}.doseNote`] = e.doseNote;
  }
}
mkdirSync(join(root, 'banks', 'i18n'), { recursive: true });
writeFileSync(join(root, 'banks', 'i18n', 'fr.json'), JSON.stringify(texts, null, 2) + '\n');
// A translation must have every text, and keep its numbers and its lines (the « - » lists).
const numbers = t => (t.match(/\d+/g) || []).sort().join(' ');
const lines = t =>
  t
    .split('\n')
    .map(l => l.startsWith('- '))
    .join();
const problems = [],
  tr = {};
for (const lang of LANGS) {
  const f = join(root, 'banks', 'i18n', lang + '.json');
  if (!existsSync(f)) {
    problems.push(`${lang}: no translation`);
    continue;
  }
  const d = JSON.parse(readFileSync(f, 'utf8'));
  for (const [k, v] of Object.entries(texts)) {
    const x = d[k];
    if (typeof x !== 'string' || !x.trim()) problems.push(`${lang}: ${k} missing`);
    else if (numbers(x) !== numbers(v)) problems.push(`${lang}: ${k} numbers ${numbers(v)} → ${numbers(x)}`);
    else if (lines(x) !== lines(v)) problems.push(`${lang}: ${k} lines differ`);
  }
  for (const k of Object.keys(d)) if (!(k in texts)) problems.push(`${lang}: ${k} unknown`);
  tr[lang] = d;
}
/** The translations of some texts, by language: { en: { name: …, mt: true } }. */
const i18n = fields =>
  Object.fromEntries(
    Object.entries(tr).map(([lang, d]) => [
      lang,
      {
        ...Object.fromEntries(
          Object.entries(fields)
            .map(([f, k]) => [f, Array.isArray(k) ? k.map(x => d[x]).join('\n\n') : d[k]])
            .filter(([, v]) => typeof v === 'string' && !v.includes('undefined')),
        ),
        mt: true,
      },
    ]),
  );

// The pictures of each exercise (banks/images/<name>-<persona>.jpg, names shared by every bank): its steps in order
// and whether it is done on each side (then each picture is also given mirrored, for the other side:
// <name>-<persona>-miroir.jpg). By default an exercise with a start pose has two steps, <key>-depart then <key>; one
// without, its own picture; it is done on each side when its dosage says so. STEPS changes that, for an exercise (by its
// key, or <bank>:<key> for that bank's only); its steps that are not an exercise's own are drawn from SHOTS.
const STEPS = {
  'genoux-poitrine': { steps: ['couche-plie', 'genoux-poitrine'] },
  'bascule-bassin': { steps: ['couche-plie', 'bascule-bassin'] },
  pont: { steps: ['couche-plie', 'pont'] },
  'chat-vache': { steps: ['quatre-pattes', 'chat', 'vache'] },
  'bird-dog': { steps: ['quatre-pattes', 'bird-dog'] },
  enfant: { steps: ['a-genoux', 'enfant'] },
  talons: { steps: ['pointes-depart', 'talons'] },
  sphinx: { steps: ['ventre', 'sphinx'] },
  // From one leg to the other.
  transfert: { steps: ['transfert'], sides: true },
  // The same positions as elsewhere, drawn once.
  'callisthenie-militaire:squats': { steps: ['squat-depart', 'squat'] },
  'callisthenie-militaire:pompes': { steps: ['pompes-4-depart', 'pompes-4'] },
  'callisthenie-militaire:grimpeur': { steps: ['grimpeur-rapide'], sides: true },
};
const SIDES = /chaque côté|par jambe|changez de pied/;
/** An exercise's pictures plan: { steps: [names], sides }. */
function planOf(bank, e) {
  const own = STEPS[`${bank}:${e.key}`] ?? STEPS[e.key];
  return { steps: own?.steps ?? (e.fig.from ? [`${e.key}-depart`, e.key] : [e.key]), sides: own?.sides ?? SIDES.test(e.doseNote ?? '') };
}
// ---------- Files ----------
const svgData = f => 'data:image/svg+xml;base64,' + Buffer.from(figure(f)).toString('base64');
/** The pictures of an exercise drawn once per persona, if there are: for each persona, its steps in order, then for an
 *  exercise done on each side the same mirrored. A persona with one missing has none (src/ui/show.ts shows the nearest
 *  persona). The stick drawing follows them, shown only where no persona was drawn yet. */
const drawn = (bank, e) =>
  Object.keys(PEOPLE).flatMap(persona => {
    const plan = planOf(bank, e),
      many = plan.steps.length > 1;
    const file = (name, mirror) => join(root, 'banks', 'images', `${name}-${persona}${mirror ? '-miroir' : ''}.jpg`);
    const all = (plan.sides ? [false, true] : [false]).flatMap(mirror =>
      plan.steps.map((name, i) => ({ path: file(name, mirror), step: many ? i + 1 : null, side: plan.sides ? (mirror ? 2 : 1) : null })),
    );
    if (!all.every(x => existsSync(x.path))) return [];
    return all.map(x => ({
      data: 'data:image/jpeg;base64,' + readFileSync(x.path).toString('base64'),
      fit: 'contain',
      source: AI_SOURCE,
      persona,
      step: x.step,
      side: x.side,
    }));
  });
const sheet = [];
mkdirSync(join(root, 'banks'), { recursive: true });
for (const b of BANKS) {
  const exercises = b.exercises.map(e => {
    sheet.push([`${b.file}/${e.key}`, figure(e.fig)]);
    return {
      name: e.name,
      description: e.text,
      warning: null,
      caption: null,
      note: null,
      source: null,
      position: e.position,
      videoUrl: null,
      ...DOSE,
      ...e.dose,
      doseNote: e.doseNote ?? null,
      doseTodo: false,
      extKey: `pep:${b.file}:${e.key}`,
      images: [...drawn(b.file, e), { data: svgData(e.fig), fit: 'contain', source: SOURCE }],
      tags: TAGS[b.file][e.key],
      i18n: i18n({
        name: `${b.file}.${e.key}.name`,
        description: `${b.file}.${e.key}.text`,
        ...(e.doseNote ? { doseNote: `${b.file}.${e.key}.doseNote` } : {}),
      }),
    };
  });
  const positionOrder = [...new Set(b.exercises.map(e => e.position))];
  const program = {
    name: b.program.name,
    description: b.program.description,
    slots: b.program.slots,
    days: b.program.days,
    positionOrder,
    ...(b.program.active ? { active: b.program.active.map(k => `pep:${b.file}:${k}`) } : {}),
    i18n: i18n({ name: `${b.file}.program.name`, description: `${b.file}.program.description` }),
  };
  const file = {
    format: 'pep-bank/1',
    origin: `pep:${b.file}`,
    lang: 'fr',
    bank: {
      name: b.name,
      description: `${b.about}\n\n${HEALTH}`,
      i18n: i18n({ name: `${b.file}.name`, description: [`${b.file}.about`, 'health'] }),
    },
    exercises,
    program,
  };
  writeFileSync(join(root, 'banks', b.file + '.json'), JSON.stringify(file, null, 1) + '\n');
}

// ---------- A kit to draw a bank with a local image model ----------
// Each exercise's drawing, given to a model that edits from a reference image (FLUX.3 [klein] in Draw Things), with one
// prompt: redraw this stick figure in the same pose, the same person and style for every picture, then what the exercise
// shows. Also its pose as an OpenPose skeleton, for a model with a pose control. In English: image models follow it best.
// The exercises whose hands or feet are off the mat: told that nothing floats, the model puts them down.
const LIFTED = new Set(['genoux-poitrine', 'talons', 'dead-bug', 'ischios', 'fessier', 'planche-genoux', 'nageur']);
const prompt = (look, p, front, lifted) =>
  'Redraw the stick figure from the reference image as a polished flat vector illustration in the style of a health app, ' +
  `keeping exactly the same pose, the same ${front ? 'front' : 'side'} view and the same position. The person is ` +
  p.who +
  ', ' +
  look.replace(/\{her\}/g, p.her) +
  '. ' +
  'Natural human proportions: arms of normal length, exactly two arms and two legs' +
  (lifted ? '. ' : ', hands and feet resting flat on the mat wherever they touch it, nothing floating. ') +
  'Plain very light grey background, soft shadow, clean lines, gentle colours. No text.';
// The steps that are no exercise's own position: their drawing (what the person does is in LOOKS, scripts/pep-looks.mjs).
const SHOTS = {
  'quatre-pattes': F.catCow,
  'couche-plie': { pose: lieBent, props: ['mat'] },
  chat: { ...F.catCow, pose: pose({ ...F.catCow.pose, head: 25 }) },
  vache: { ...F.catCow, pose: pose({ ...F.catCow.pose, head: 125 }) },
  'a-genoux': {
    pose: pose({ torso: 180, head: 180, armR: [20, 80], armL: [18, 78], legR: [90, -90, -90], legL: [88, -90, -90] }),
    anchor: 'hip',
    props: ['mat'],
  },
  ventre: {
    pose: pose({ torso: 90, head: 95, armR: [100, -80], armL: [98, -82], legR: [-90, -90, 0], legL: [-92, -92, 0] }),
    anchor: 'hip',
    props: ['mat'],
  },
};
/** Every picture to draw, by name: its drawing (no start ghost), what the person does, and which exercises use it. Two
 *  exercises naming the same picture with different drawings is an error (give one its own name in STEPS). */
function toDraw() {
  const out = new Map();
  for (const b of BANKS)
    for (const e of b.exercises) {
      const grimpe = e.key === 'grimpeur' && b.file === 'callisthenie-militaire';
      for (const name of planOf(b.file, e).steps) {
        const fig =
          SHOTS[name] ??
          (name === e.key || grimpe
            ? { ...e.fig, from: null }
            : name === `${e.key}-depart`
              ? { ...e.fig, pose: e.fig.from, from: null }
              : null);
        if (!fig) {
          if (!out.has(name)) out.set(name, { fig: null, look: LOOKS[name], uses: [] });
          out.get(name).uses.push(`${b.file}:${e.key}`);
          continue;
        }
        const had = out.get(name);
        if (had?.fig && JSON.stringify(had.fig) !== JSON.stringify(fig))
          problems.push(`picture ${name}: different drawings (${had.uses[0]}, ${b.file}:${e.key})`);
        if (!had?.fig) out.set(name, { fig, look: LOOKS[name], uses: [...(had?.uses ?? [])] });
        out.get(name).uses.push(`${b.file}:${e.key}`);
      }
    }
  for (const [name, p] of out) {
    if (!p.fig) problems.push(`picture ${name}: no drawing (${p.uses.join(', ')})`);
    if (!p.look) problems.push(`picture ${name}: no prompt in pep-looks.mjs`);
  }
  return out;
}
/** The frame of each picture (sameFrame): shared by an exercise's steps, and by every exercise that has one of them. */
function frames(pics) {
  const groups = [];
  for (const b of BANKS)
    for (const e of b.exercises) {
      const steps = planOf(b.file, e).steps.filter(name => pics.get(name)?.fig);
      const same = groups.filter(g => steps.some(name => g.includes(name)));
      for (const g of same) groups.splice(groups.indexOf(g), 1);
      groups.push([...new Set([...same.flat(), ...steps])]);
    }
  return Object.assign({}, ...groups.filter(g => g.length > 1).map(g => sameFrame(g.map(name => [name, pics.get(name).fig]))));
}
const ki = process.argv.indexOf('--kit');
if (ki > 0) {
  // --kit DIR [NAME…]: in DIR, each picture's drawing (-dessin.svg, to make a 1024 px PNG of) and OpenPose skeleton,
  // PROMPTS.md, and jobs.json (one job for each picture and persona) for scripts/kit-draw.mjs; all pictures, or those named.
  const dir = process.argv[ki + 1],
    only = process.argv.slice(ki + 2).filter(a => !a.startsWith('--'));
  const every = toDraw(),
    place = frames(every);
  const pics = [...every].filter(([name, p]) => p.fig && p.look && (!only.length || only.includes(name)));
  mkdirSync(dir, { recursive: true });
  const md = ['# Pictures of the Banques Pep', '', 'Put the drawing (`-dessin.png`) on the canvas, then paste its prompt.', ''];
  const jobs = [];
  for (const [name, p] of pics) {
    writeFileSync(join(dir, name + '-pose.svg'), skeleton(p.fig));
    writeFileSync(
      join(dir, name + '-dessin.svg'),
      figure(p.fig, place[name]).replace(/ width="\d+" height="\d+">/, ' width="1024" height="1024">'),
    );
    md.push(`## ${name} (${p.uses.join(', ')})`, '');
    for (const [who, person] of Object.entries(PEOPLE)) {
      const text = prompt(p.look, person, p.fig.pose.front, LIFTED.has(name));
      md.push(`**${who}**`, '', '```', text, '```', '');
      jobs.push({ exercise: name, person: who, image: name + '-dessin.png', prompt: text });
    }
  }
  writeFileSync(join(dir, 'PROMPTS.md'), md.join('\n'));
  writeFileSync(join(dir, 'jobs.json'), JSON.stringify(jobs, null, 1) + '\n');
  console.log(`kit: ${pics.length} pictures × ${Object.keys(PEOPLE).length} personas = ${jobs.length} jobs`);
}
// --pictures: the name of every persona picture the banks use, and whether it is also needed mirrored.
if (process.argv.includes('--pictures')) {
  const all = new Map();
  for (const b of BANKS)
    for (const e of b.exercises) {
      const { steps, sides } = planOf(b.file, e);
      for (const name of steps) all.set(name, all.get(name) || sides);
    }
  for (const [name, sides] of all) console.log('picture', name, sides ? 'mirrored' : '-');
}
// --list: each exercise, to write its pictures' prompts from (bank, key, name, position, start pose, per-side note, text).
if (process.argv.includes('--list'))
  for (const b of BANKS)
    for (const e of b.exercises)
      console.log([b.file, e.key, e.name, e.position, e.fig.from ? 'FROM' : '-', e.doseNote ?? '', e.text].join(' | '));
const at = process.argv.indexOf('--sheet');
if (at > 0) {
  const W = 220,
    H = 190,
    cols = 6;
  const cells = sheet.map(
    ([name, s], i) =>
      s.replace(
        /^<svg[^>]*?viewBox="([^"]+)"[^>]*>/,
        (m, vb) =>
          `<svg x="${(i % cols) * W + 5}" y="${Math.floor(i / cols) * H + 5}" width="${W - 10}" height="${H - 30}" viewBox="${vb}">`,
      ) + `<text x="${(i % cols) * W + 8}" y="${Math.floor(i / cols) * H + H - 10}" font-size="11" font-family="sans-serif">${name}</text>`,
  );
  writeFileSync(
    process.argv[at + 1],
    `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * W}" height="${Math.ceil(sheet.length / cols) * H}"><rect width="100%" height="100%" fill="#fff"/>${cells.join('')}</svg>`,
  );
}
console.log(
  BANKS.map(b => `${b.file}: ${b.exercises.length}`).join(', '),
  `· ${Object.keys(texts).length} texts, translated in ${Object.keys(tr).length} languages`,
);
if (problems.length) {
  console.log(problems.slice(0, 40).join('\n') + (problems.length > 40 ? `\n… ${problems.length - 40} more` : ''));
  if (process.argv.includes('--check')) process.exit(1);
}
