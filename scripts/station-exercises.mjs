// The exercises of a multi-station home gym (a weight stack with press arms, a high, a mid and a low pulley, a leg
// station): Pep's own words, for any such machine, no brand. The public bank « Station multifonction (poulies) »
// (scripts/pep-banks.mjs, with generated pictures) and a private bank for one's own machine (scripts/g3s-bundle.mjs,
// with its maker's pictures) are made from them.
// Each: key, name, position, where the cable or the arms are (the station: its ratio is the machine's), the text, the
// tags, and whether it is done on each side. In French; the translations come with the bank files.

/** Where an exercise is done on the machine: what its ratio depends on. */
export const STATIONS = ['press', 'vertical', 'row', 'high', 'mid', 'low', 'legs', 'legPress'];

const T = (regions, primary, secondary, joints, patterns) => ({
  regions,
  primary,
  secondary,
  joints,
  types: ['strength'],
  patterns,
  equipment: ['homeGym'],
});

export const STATION_EXERCISES = [
  // ---------- Chest ----------
  {
    key: 'developpe-couche',
    name: 'Développé assis (poitrine)',
    position: 'sitting',
    station: 'press',
    text: 'Bras de presse en position poitrine. Réglez le siège pour que les poignées arrivent à la hauteur du milieu de la poitrine. Le dos bien appuyé, poussez les poignées devant vous jusqu’à ce que les bras soient presque tendus, sans verrouiller les coudes, puis revenez lentement. Soufflez en poussant.',
    tags: T(['upper'], ['chest'], ['triceps', 'shoulders'], ['shoulder', 'elbow'], ['push']),
  },
  {
    key: 'developpe-incline',
    name: 'Développé incliné',
    position: 'sitting',
    station: 'press',
    text: 'Bras de presse en position inclinée. Le dos à plat contre le dossier, les poignées à la hauteur du haut de la poitrine. Poussez vers l’avant et légèrement vers le haut, les coudes un peu sous les épaules, puis revenez en contrôlant. Soufflez en poussant.',
    tags: T(['upper'], ['chest'], ['shoulders', 'triceps'], ['shoulder', 'elbow'], ['push']),
  },
  {
    key: 'ecarte-poulie',
    name: 'Écarté à la poulie du milieu',
    position: 'standing',
    station: 'mid',
    sides: true,
    text: 'Debout, de côté par rapport à l’appareil, une poignée à la poulie du milieu dans la main la plus proche. Le bras presque tendu, ramenez la poignée devant vous en arc de cercle jusqu’à l’épaule opposée, puis revenez lentement par le même chemin. Le tronc ne tourne pas. Faites l’autre côté.',
    tags: T(['upper'], ['chest'], ['shoulders'], ['shoulder'], ['push']),
  },
  // ---------- Shoulders ----------
  {
    key: 'developpe-epaules',
    name: 'Développé des épaules',
    position: 'sitting',
    station: 'vertical',
    text: 'Bras de presse en position épaules. Réglez le siège pour que les poignées soient à la hauteur des épaules. Le dos appuyé, poussez vers le haut jusqu’à ce que les bras soient presque tendus, puis redescendez lentement. Ne cambrez pas le bas du dos.',
    tags: T(['upper'], ['shoulders'], ['triceps', 'traps'], ['shoulder', 'elbow'], ['push']),
  },
  {
    key: 'tirage-menton',
    name: 'Tirage vertical (rowing debout)',
    position: 'standing',
    station: 'low',
    text: 'Une barre droite à la poulie du bas. Debout face à l’appareil, les mains rapprochées, paumes vers vous. Tirez la barre le long du corps jusqu’au bas de la poitrine, les coudes plus hauts que les mains, puis redescendez lentement. Arrêtez plus bas si l’épaule pince.',
    tags: T(['upper'], ['shoulders', 'traps'], ['biceps'], ['shoulder', 'elbow'], ['pull']),
  },
  {
    key: 'elevation-laterale',
    name: 'Élévation latérale',
    position: 'standing',
    station: 'low',
    sides: true,
    text: 'Une poignée à la poulie du bas. Debout, de côté par rapport à l’appareil, prenez la poignée avec la main la plus éloignée. Le bras presque tendu, montez-le sur le côté jusqu’à la hauteur de l’épaule, puis redescendez lentement. Gardez l’épaule basse. Faites l’autre côté.',
    tags: T(['upper'], ['shoulders'], ['traps'], ['shoulder'], ['pull']),
  },
  // ---------- Back ----------
  {
    key: 'tirage-poitrine',
    name: 'Tirage poitrine à la poulie haute',
    position: 'sitting',
    station: 'high',
    text: 'La barre longue à la poulie du haut. Assis face à l’appareil, les cuisses bloquées sous les rouleaux, les mains un peu plus larges que les épaules. Tirez la barre devant vous jusqu’au haut de la poitrine, la poitrine sortie, puis laissez-la remonter lentement. Jamais derrière la tête.',
    tags: T(['upper'], ['upperBack'], ['biceps', 'shoulders'], ['shoulder', 'elbow'], ['pull']),
  },
  {
    key: 'extension-dos',
    name: 'Extension du dos assis',
    position: 'sitting',
    station: 'row',
    text: 'Siège au plus haut, face à l’appareil, les mains sur les poignées de tirage. Le dos droit et les bras tendus, penchez-vous vers l’arrière en pivotant aux hanches, sans dépasser environ 45 degrés, puis revenez lentement. Un petit mouvement, sans élan.',
    tags: T(['core'], ['lowerBack'], ['glutes'], ['spine', 'hip'], ['hinge']),
  },
  {
    key: 'rowing-assis',
    name: 'Rowing assis, poitrine appuyée',
    position: 'sitting',
    station: 'row',
    text: 'Bras de presse en position tirage. La poitrine contre le coussin, les bras allongés devant. Tirez les poignées vers vous jusqu’à la taille en serrant les omoplates, puis laissez revenir lentement. La poitrine reste collée au coussin.',
    tags: T(['upper'], ['upperBack'], ['biceps', 'traps'], ['shoulder', 'elbow'], ['pull']),
  },
  // ---------- Arms ----------
  {
    key: 'flexion-biceps',
    name: 'Flexion des biceps',
    position: 'standing',
    station: 'low',
    text: 'Une barre droite à la poulie du bas. Debout face à l’appareil, à un ou deux pieds, paumes vers le haut. Les coudes collés au corps, montez la barre vers les épaules en pliant les coudes, puis redescendez lentement. Le tronc ne se balance pas.',
    tags: T(['upper'], ['biceps'], ['forearms'], ['elbow'], ['pull']),
  },
  {
    key: 'extension-triceps',
    name: 'Extension des triceps',
    position: 'sitting',
    station: 'mid',
    text: 'La corde ou la sangle à la poulie du milieu. Assis dos à l’appareil, penché vers l’avant, les mains derrière la tête et les coudes pointés vers l’avant. Sans bouger les bras, tendez les coudes pour amener les mains devant, puis revenez lentement.',
    tags: T(['upper'], ['triceps'], [], ['elbow'], ['push']),
  },
  {
    key: 'flexion-concentree',
    name: 'Flexion concentrée',
    position: 'standing',
    station: 'low',
    sides: true,
    text: 'Une poignée à la poulie du bas. Debout face à l’appareil, un peu penché vers l’avant, le haut du bras immobile. Pliez le coude pour amener la poignée vers la poitrine, puis redescendez lentement. Faites l’autre bras.',
    tags: T(['upper'], ['biceps'], ['forearms'], ['elbow'], ['pull']),
  },
  // ---------- Abs ----------
  {
    key: 'crunch-poulie',
    name: 'Redressement assis à la poulie',
    position: 'sitting',
    station: 'mid',
    text: 'La sangle à la poulie du milieu, passée sur les épaules et tenue contre le haut de la poitrine. Assis le dos contre le dossier, enroulez le haut du corps vers l’avant avec les abdominaux, aussi loin que c’est confortable, puis revenez lentement. Les mains ne tirent pas.',
    tags: T(['core'], ['abs'], ['obliques'], ['spine'], ['antiRotation']),
  },
  {
    key: 'crunch-oblique',
    name: 'Redressement en rotation',
    position: 'sitting',
    station: 'mid',
    sides: true,
    text: 'Comme le redressement à la poulie, la sangle sur les épaules. Enroulez-vous vers l’avant en tournant le haut du corps vers un côté, les hanches et les jambes immobiles, puis revenez. Alternez les côtés.',
    tags: T(['core'], ['obliques'], ['abs'], ['spine'], ['rotation']),
  },
  {
    key: 'flexion-laterale-poulie',
    name: 'Inclinaison latérale à la poulie',
    position: 'standing',
    station: 'low',
    sides: true,
    text: 'Une poignée à la poulie du bas, dans la main la plus proche. Debout de côté, à un ou deux pieds, le bras tendu. Penchez le tronc du côté opposé à l’appareil, puis revenez lentement, sans tourner ni pencher vers l’avant. Faites l’autre côté.',
    tags: T(['core'], ['obliques'], ['lowerBack'], ['spine'], ['antiRotation']),
  },
  // ---------- Hips and thighs ----------
  {
    key: 'abduction-hanche',
    name: 'Abduction de la hanche',
    position: 'standing',
    station: 'low',
    sides: true,
    text: 'La sangle de cheville à la poulie du bas, attachée à la cheville la plus éloignée. Debout de côté, une main sur l’appareil. La jambe tendue, écartez-la sur le côté, loin de l’appareil, aussi loin que c’est confortable, puis revenez lentement. Le tronc reste droit. Faites l’autre jambe.',
    tags: T(['lower'], ['abductors', 'glutes'], [], ['hip'], ['lunge']),
  },
  {
    key: 'extension-hanche',
    name: 'Extension de la hanche (fessiers)',
    position: 'standing',
    station: 'low',
    sides: true,
    text: 'La sangle de cheville à la poulie du bas. Debout face à l’appareil, les mains sur le dossier ou les bras de presse. La jambe tendue, poussez-la vers l’arrière avec les fessiers, sans creuser le bas du dos, puis revenez lentement. Faites l’autre jambe.',
    tags: T(['lower'], ['glutes'], ['hamstrings'], ['hip'], ['hinge']),
  },
  {
    key: 'presse-jambes',
    name: 'Presse à jambes',
    position: 'sitting',
    station: 'legPress',
    text: 'Sur la station de presse. Le dos à plat contre le dossier, les pieds sur la plaque, les genoux pliés à environ 90 degrés. Poussez jusqu’à ce que les jambes soient presque tendues, sans verrouiller les genoux, puis revenez lentement. Les genoux restent dans l’axe des pieds.',
    tags: T(['lower'], ['quads', 'glutes'], ['hamstrings'], ['hip', 'knee'], ['squat']),
  },
  // ---------- Legs ----------
  {
    key: 'flexion-jambe',
    name: 'Flexion de la jambe debout',
    position: 'standing',
    station: 'legs',
    sides: true,
    text: 'Debout face à l’appareil, une main sur le dossier, le talon sous le rouleau du bas et le genou juste sous le rouleau du haut. Pliez le genou pour monter le talon vers les fesses, aussi loin que c’est confortable, puis redescendez lentement. Faites l’autre jambe.',
    tags: T(['lower'], ['hamstrings'], ['calves'], ['knee'], ['hinge']),
  },
  {
    key: 'extension-jambes',
    name: 'Extension des jambes',
    position: 'sitting',
    station: 'legs',
    text: 'Assis, les genoux au bord du siège, les pieds sous les rouleaux du bas. Tendez les jambes jusqu’à l’horizontale, tenez un instant, puis redescendez lentement. Sans élan ; prenez moins lourd si le genou se plaint.',
    tags: T(['lower'], ['quads'], [], ['knee'], ['squat']),
  },
  {
    key: 'mollets-presse',
    name: 'Mollets à la presse',
    position: 'sitting',
    station: 'legPress',
    text: 'Sur la station de presse, l’avant des pieds sur le bas de la plaque, les jambes presque tendues sans verrouiller les genoux. Poussez avec les orteils pour allonger les chevilles, tenez un instant, puis revenez aussi loin que c’est confortable.',
    tags: T(['lower'], ['calves'], [], ['ankle'], ['push']),
  },
];

// ---------- Pictures ----------
/** The machine every picture shows: the same generic one, no brand, no text. */
export const MACHINE =
  'a generic unbranded black home gym multi-station with a tall frame, a weight stack behind a guard, padded seat and back pad, press arms, a high pulley with a long bar, a mid pulley and a low pulley with cables, and a leg station with foam rollers; no barbell, no loose weight plates';
/** What the person does in each exercise's picture (for the local image model, in English: it follows it best). */
export const STATION_LOOKS = {
  'developpe-couche':
    'sitting upright on the seat of the machine, back against the back pad, pushing the two horizontal press handles forward at chest height, arms almost straight',
  'developpe-incline':
    'sitting on the seat of the machine with the back pad reclined, pushing the press handles forward and slightly upward from the upper chest, arms almost straight',
  'ecarte-poulie':
    'standing sideways next to the machine, holding a single handle attached to the mid pulley cable, the arm almost straight and swept across the chest toward the opposite shoulder',
  'developpe-epaules':
    'sitting upright on the seat of the machine, back against the back pad, pushing the press handles overhead from shoulder height, arms almost straight',
  'tirage-menton':
    'standing facing the machine, holding a short straight bar attached to the low pulley cable with both hands close together, pulling it up to the lower chest with the elbows high',
  'elevation-laterale':
    'standing sideways next to the machine, holding a single handle attached to the low pulley cable in the far hand, raising the straight arm out to the side to shoulder height',
  'tirage-poitrine':
    'sitting on the seat of the machine facing it, thighs under the foam rollers, pulling the long lat bar from the high pulley down in front to the upper chest, hands wider than shoulders, chest up',
  'extension-dos':
    'sitting on the high seat of the machine facing it, holding the row handles with straight arms, leaning the straight back backward from the hips at about 45 degrees',
  'rowing-assis':
    'sitting on the seat of the machine facing it, chest against the chest pad, pulling the row handles toward the waist, elbows back, shoulder blades squeezed',
  'flexion-biceps':
    'standing facing the machine, holding a short straight bar attached to the low pulley cable with palms up, elbows at the sides, curling the bar up toward the shoulders',
  'extension-triceps':
    'sitting on the seat facing away from the machine, leaning forward, holding a rope attached to the mid pulley cable behind the head, extending the arms forward overhead',
  'flexion-concentree':
    'standing facing the machine, leaning slightly forward, holding a single handle attached to the low pulley cable in one hand, curling it toward the chest with the upper arm still',
  'crunch-poulie':
    'sitting on the seat facing away from the machine, holding a strap from the mid pulley over the shoulders against the upper chest, curling the upper body forward',
  'crunch-oblique':
    'sitting on the seat facing away from the machine, holding a strap from the mid pulley over the shoulders, curling forward while rotating the upper body to one side',
  'flexion-laterale-poulie':
    'standing sideways next to the machine, holding a single handle attached to the low pulley cable in the near hand with a straight arm, bending the torso sideways away from the machine',
  'abduction-hanche':
    'standing sideways next to the machine, one hand on the frame, an ankle strap attached to the low pulley cable on the far ankle, lifting the straight leg out to the side away from the machine',
  'extension-hanche':
    'standing facing the machine, both hands on the back pad, an ankle strap attached to the low pulley cable on one ankle, pushing the straight leg backward',
  'presse-jambes':
    'sitting on the leg press station attached to the machine, back flat against the pad, both feet on the foot plate, pushing it away with the legs almost straight',
  'flexion-jambe':
    'standing facing the machine, one hand on the back pad, one heel hooked under the low foam roller of the leg station, bending that knee to lift the heel toward the buttock',
  'extension-jambes':
    'sitting on the seat of the machine, knees at the edge, feet hooked under the foam rollers of the leg station, both legs extended straight forward horizontally',
  'mollets-presse':
    'sitting on the leg press station attached to the machine, legs almost straight, the balls of the feet on the bottom of the foot plate, pushing with the toes to point the ankles',
};
