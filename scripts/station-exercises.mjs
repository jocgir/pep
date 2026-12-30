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
/** The machine every picture shows, as scripts/station-figures.mjs draws it: the same generic one, no brand, no text. */
export const MACHINE =
  'a home gym multi-station seen exactly from the side: black steel frame with two uprights and a top beam, a grey weight stack on guide rods at the back with its top plates lifted, a vertical black back pad, a seat pad, a hanging press arm with a grip, a foam roller leg lever under the seat front, round cable pulleys at the top, behind the back pad and at the end of the base, thin black cables';
/** What the person does in each exercise's picture and where the cable goes, as its drawing shows it (for the local image
 *  model, in English: it follows it best). « Left » is toward the machine's frame. {her}: the person's possessive. */
export const STATION_LOOKS = {
  'developpe-couche':
    'sitting on the seat facing right, back against the back pad, pushing the press arm grips forward at chest height with both hands, feet flat on the floor',
  'developpe-incline':
    'sitting on the seat facing right, leaning back against the slightly reclined back pad, pushing the press arm grips forward and upward with both hands, arms almost straight, feet flat on the floor',
  'developpe-epaules':
    'sitting on the seat facing right, back against the back pad, pushing the press arm grips up above {her} head with both hands, arms almost straight, feet flat on the floor',
  'rowing-assis':
    'sitting on the seat facing left, chest against the back pad, pulling the press arm grips toward {her} waist with both hands, elbows bent far behind {her} back',
  'extension-dos':
    'sitting on the seat facing left, holding the press arm grips with both hands, arms straight, leaning {her} straight back far backward to the right from the hips',
  'tirage-poitrine':
    'sitting on the seat facing left toward the machine, pulling a wide bar down to the upper chest with both hands; the only cable in use goes straight up from the bar to the top pulley',
  'ecarte-poulie':
    'standing facing the viewer beside the machine, {her} arm nearest the machine almost straight and swept across the front of {her} chest, that hand holding a single handle, the other arm hanging down; the only cable in use goes horizontally from the handle to the pulley behind the back pad',
  'extension-triceps':
    'sitting on the seat facing right, leaning forward, both arms stretched forward above {her} head, both hands holding a rope; the only cable in use goes from the rope over {her} head to the pulley behind the back pad',
  'crunch-poulie':
    'sitting on the seat facing right, upper body curled forward with a rounded back, both hands holding a strap against {her} upper chest; the strap goes over the shoulder and the only cable in use goes from it back to the pulley behind the back pad',
  'crunch-oblique':
    'sitting on the seat, hips and legs facing right, upper body curled forward and clearly rotated toward the viewer: the chest, both shoulders and the face are seen from the front, both hands holding a strap against {her} upper chest; the strap goes over the shoulder and the only cable in use goes from it back to the pulley behind the back pad',
  'flexion-biceps':
    'standing facing left toward the machine, elbows at the sides, curling a short bar with both hands; the only cable in use goes from the bar down to the low pulley at the end of the base',
  'tirage-menton':
    'standing facing the viewer beside the machine, doing an upright row: both elbows raised wide out to the sides at shoulder height, the forearms sloping down and inward from the elbows, both hands close together in front of the chest holding a short horizontal bar with an overhand grip, the backs of the hands toward the viewer; the only cable in use goes from the middle of the bar down to the low pulley at the end of the base',
  'flexion-concentree':
    'standing facing left toward the machine, leaning slightly forward, one arm curling a single handle toward {her} chest with the elbow bent, the other arm hanging down; the only cable in use goes from the handle down to the low pulley at the end of the base',
  'elevation-laterale':
    'standing facing the viewer beside the machine, {her} arm farthest from the machine raised straight out to the side at shoulder height, that hand holding a single handle, the other arm hanging down; the only cable in use goes from the handle down across the front of {her} legs to the low pulley at the end of the base',
  'flexion-laterale-poulie':
    'standing facing the viewer beside the machine, bending {her} upper body sideways away from the machine, the arm nearest the machine straight down holding a single handle, the other arm hanging down; the only cable in use goes from the handle down to the low pulley at the end of the base',
  'abduction-hanche':
    'standing facing the viewer, one hand resting on the press arm grip, lifting one straight leg out to the side away from the machine, an ankle strap on the lifted leg; the only cable in use goes from the ankle strap along the floor to the low pulley at the end of the base, and no cable touches {her} hands',
  'extension-hanche':
    'standing facing left toward the machine, both hands resting halfway up the press arm, pushing one straight leg backward to the right, an ankle strap on that leg; the only cable in use goes from the ankle strap along the floor to the low pulley at the end of the base; no cable near {her} hands or hanging from the press arm',
  'extension-jambes':
    'sitting on the seat facing right, back against the back pad, hands holding the sides of the seat, both legs stretched straight forward horizontally, the foam roller of the raised leg lever resting on top of {her} ankles',
  'flexion-jambe':
    'standing facing left toward the machine, one hand on top of the back pad, one leg straight, the other knee bent with the heel lifted behind {her} body, the foam roller of the raised leg lever against the back of that ankle',
  'presse-jambes':
    'sitting on the seat facing right, back against the back pad, hands holding the sides of the seat, both legs stretched forward almost straight, the soles of both feet flat against the upright black foot plate of the leg press lever',
  'mollets-presse':
    'sitting on the seat facing right, back against the back pad, hands holding the sides of the seat, both legs stretched forward horizontally with completely straight knees, doing a calf raise: the feet pointed forward like a ballet dancer, in line with the straight legs, only the toes touching the upright black foot plate of the leg press lever, a clear gap between the heels and the plate',
};
/** The same, where each exercise starts: only what the exercise moves is elsewhere. */
export const STATION_STARTS = {
  'developpe-couche':
    'sitting on the seat facing right, back against the back pad, holding the press arm grips close to {her} chest with both hands, elbows bent and pointing down behind the hands, feet flat on the floor',
  'developpe-incline':
    'sitting on the seat facing right, leaning back against the slightly reclined back pad, holding the press arm grips close to {her} upper chest with both hands, elbows clearly bent, feet flat on the floor',
  'developpe-epaules':
    'sitting on the seat facing right, back against the back pad, holding the press arm grips just in front of {her} shoulders with both hands, elbows fully bent and pointing down, feet flat on the floor',
  'rowing-assis':
    'sitting on the seat facing left toward the weight stack, which is at the left edge of the picture, chest close to the back pad, which is in front of {her}, nothing behind {her} back, both arms stretched forward to the left almost straight, holding the grips of the press arm, which is swung to the left in front of {her}',
  'extension-dos':
    'sitting on the seat facing left toward the weight stack, which is at the left edge of the picture, back straight and upright, both arms stretched forward to the left and straight, holding the grips of the press arm, which is swung to the left in front of {her}',
  'tirage-poitrine':
    'sitting on the seat facing left toward the machine, both arms stretched up overhead, almost straight, both hands holding a wide bar just under the top pulley; the only cable in use goes straight up from the bar to the top pulley',
  'ecarte-poulie':
    'standing facing the viewer beside the machine, {her} arm nearest the machine straight and stretched out to the side toward the machine at shoulder height, that hand holding a single handle, the other arm hanging down; the only cable in use goes horizontally from the handle to the pulley behind the back pad',
  'extension-triceps':
    'sitting on the seat facing right, leaning forward, both upper arms raised beside {her} head with the elbows pointing forward and up, forearms folded back, both hands holding a rope just behind {her} head; the only cable in use goes from the rope back to the pulley behind the back pad',
  'crunch-poulie':
    'sitting on the seat facing right, sitting tall with a straight upright back near the back pad, both hands holding a strap against {her} upper chest; the strap goes over the shoulder and the only cable in use goes from it back to the pulley behind the back pad',
  'crunch-oblique':
    'sitting on the seat facing right, sitting tall with a straight upright back near the back pad, both hands holding a strap against {her} upper chest; the strap goes over the shoulder and the only cable in use goes from it back to the pulley behind the back pad',
  'flexion-biceps':
    'standing facing left toward the machine, both arms hanging straight down, both hands holding a short bar in front of {her} thighs; the only cable in use goes from the bar down to the low pulley at the end of the base',
  'tirage-menton':
    'standing facing the viewer beside the machine, both arms hanging straight down, both hands close together in front of {her} thighs holding a short horizontal bar with an overhand grip, the backs of the hands toward the viewer; the only cable in use goes from the middle of the bar down to the low pulley at the end of the base',
  'flexion-concentree':
    'standing facing left toward the machine, leaning slightly forward, both arms hanging straight down, one hand holding a single handle; the only cable in use goes from the handle down to the low pulley at the end of the base',
  'elevation-laterale':
    'standing facing the viewer beside the machine, both arms hanging down, {her} hand farthest from the machine in front of the thigh holding a single handle; the only cable in use goes from the handle down across the front of {her} legs to the low pulley at the end of the base',
  'flexion-laterale-poulie':
    'standing perfectly upright facing the viewer beside the machine, both arms hanging straight down, the hand nearest the machine holding a single handle; the only cable in use goes from the handle down to the low pulley at the end of the base',
  'abduction-hanche':
    'standing upright facing the viewer, one hand resting on the press arm grip, both legs straight and close together, both feet on the floor, the pulley near {her} feet, an ankle strap on the leg farthest from the machine; the only cable in use goes from the ankle strap along the floor to the low pulley at the end of the base, and no cable touches {her} hands',
  'extension-hanche':
    'standing facing left toward the machine, both hands resting halfway up the press arm, both legs straight, one foot flat on the floor and the other leg just slightly behind it with the toes on the floor, an ankle strap on that back ankle; one short cable goes from the ankle strap along the floor to the low pulley at the end of the base',
  'extension-jambes':
    'sitting on the seat facing right, back against the back pad, hands holding the sides of the seat, knees bent at a right angle, lower legs hanging straight down, the foam roller of the lowered leg lever just in front of {her} ankles',
  'flexion-jambe':
    'standing facing left toward the machine, one hand on top of the back pad, both legs straight, both feet on the floor, the foam roller of the lowered leg lever against the back of one ankle',
  'presse-jambes':
    'sitting on the seat facing right, back against the back pad, hands holding the sides of the seat, both knees bent at a right angle and raised, the soles of both feet flat against the upright black foot plate of the leg press lever, which is close to the seat',
  'mollets-presse':
    'sitting on the seat facing right, back against the back pad, hands holding the sides of the seat, both legs stretched forward horizontally with straight knees, the feet upright with the toes pointing up, the front of the soles flat against the upright black foot plate of the leg press lever',
};
