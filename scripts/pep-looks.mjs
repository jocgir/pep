// What the person does in each picture of the Banques Pep, for the local image model (scripts/pep-banks.mjs --kit, then
// scripts/kit-draw.mjs): one line for each picture, named as banks/images/<name>-<persona>.jpg. A picture is an
// exercise's own position (named after its key) or one of its steps: its start (<key>-depart, drawn from its start
// pose) or a step that STEPS (pep-banks.mjs) names. {her} becomes her, his or their. In English: the model follows it best.
// The props: a pink yoga mat on the floor, a plain light wall, a simple wooden chair, a kitchen counter.
const MAT = 'on a pink yoga mat';

export const LOOKS = {
  // ---------- Lower back (and the same exercises elsewhere) ----------
  'genoux-poitrine': `lying on {her} back ${MAT}, hugging both knees to {her} chest: both legs folded together side by side, both knees above {her} chest, both feet in the air, both arms wrapped around the front of both shins just below the knees, head resting on the mat, relaxed; no foot touches the mat`,
  'bascule-bassin': `lying on {her} back ${MAT}, knees bent, feet flat, arms along {her} body, lower back pressed to the mat`,
  pont: `doing a glute bridge ${MAT}: shoulders and head on the mat, knees bent, feet flat, hips lifted high so {her} shoulders, hips and knees form one straight line, arms resting on the mat beside {her} body`,
  'bird-dog': `on hands and knees ${MAT}, with only one hand on the mat under {her} shoulder while {her} other arm reaches straight forward at shoulder height, and the opposite leg straight back at hip height, flat back; exactly two arms and two legs`,
  enfant: `child pose: kneeling ${MAT}, sitting back on {her} heels, torso folded over {her} thighs, forehead down, arms stretched forward on the mat`,
  sphinx: `sphinx pose: lying on {her} belly ${MAT}, propped on {her} forearms, elbows under shoulders, chest lifted, legs long`,
  'quatre-pattes': `on hands and knees ${MAT}, hands under shoulders, knees under hips, back flat and long like a table, head in line with the spine, looking at the mat`,
  'couche-plie': `lying on {her} back ${MAT}, head resting on the mat, knees bent, feet flat on the mat, arms resting along {her} body, relaxed`,
  chat: `on hands and knees ${MAT}, hands under shoulders, knees under hips, back rounded high upward like an angry cat, head hanging down, chin tucked toward the chest, looking at {her} knees`,
  vache: `on hands and knees ${MAT}, hands under shoulders, knees under hips, belly sinking toward the mat so the back curves gently down, chest forward, head lifted, looking ahead and slightly up`,
  'a-genoux': `kneeling upright ${MAT}, sitting back on {her} heels, back straight, hands resting on {her} thighs, calm`,
  ventre: `lying face down on {her} belly ${MAT}, legs long, forehead resting on {her} stacked hands, relaxed`,

  // ---------- Body weight ----------
  'pompes-1':
    'doing a push-up against a plain light wall: standing one big step from the wall, body straight from heels to head and leaning in, elbows bent, hands flat on the wall at shoulder height, chest close to the wall',
  'pompes-1-depart':
    'standing one big step from a plain light wall, body straight from heels to head and leaning slightly forward, arms straight, hands flat on the wall at shoulder height',
  'pompes-2':
    'doing an incline push-up with {her} hands on the edge of a kitchen counter, body straight and inclined from heels to head, elbows bent, chest lowered toward the counter edge',
  'pompes-3': `doing a knee push-up ${MAT}: on hands and knees with hands a little wider than shoulders, body straight from knees to head, chest lowered toward the mat, elbows bent`,
  'pompes-4': `at the bottom of a full push-up ${MAT}: on hands and toes, body straight like a plank, elbows bent, chest just above the mat`,
  'pompes-4-depart': `in a high plank ${MAT}: on straight arms and toes, hands under shoulders, body straight from heels to head`,
  squat:
    'doing a bodyweight squat, standing with feet shoulder-width apart, hips pushed back and down as if sitting on a chair, knees over the toes, back straight, arms reaching forward for balance',
  'squat-depart': 'standing tall with feet shoulder-width apart, arms stretched straight forward at shoulder height, ready to squat',
  planche: `holding a forearm plank ${MAT}: on forearms and toes, elbows under shoulders, body straight from heels to head, looking at the mat`,
  fente:
    'doing a reverse lunge: one foot forward with the front knee bent above the ankle, the other leg stepped far back with its knee bent close to the floor, torso upright, hands on {her} hips',
  'fente-depart':
    'standing upright and still, seen from the side, both legs straight and close together, both feet flat side by side, hands on {her} hips',

  // ---------- Morning mobility ----------
  'bras-ciel':
    'standing tall, seen from the front, both arms raised overhead with palms facing each other, shoulders relaxed, feet hip-width apart',
  'bras-ciel-depart': 'standing tall, seen from the front, arms relaxed along {her} body, feet hip-width apart',
  'cercles-epaules':
    'standing tall, seen from the front, both arms stretched straight out to the sides at shoulder height, making small circles, shoulders low',
  'cercles-epaules-depart': 'standing tall, seen from the front, arms relaxed along {her} body, feet hip-width apart',
  'flexion-laterale':
    'standing, seen from the front, feet hip-width apart, one arm raised over {her} head and bending gently sideways to the opposite side, the other hand resting on {her} thigh',
  'flexion-laterale-depart':
    'standing tall, seen from the front, one arm raised straight overhead, the other along {her} body, feet hip-width apart',
  hanches:
    'standing, seen from the front, feet wider than hips, hands on {her} hips, pelvis shifted to one side as part of a slow hip circle, knees soft',
  'flexion-avant': 'standing with knees slightly bent, back rounded forward, head and arms hanging down relaxed toward the floor',
  'flexion-avant-depart': 'standing tall, knees soft, arms relaxed along {her} body, looking ahead',
  'mollet-mur':
    'doing a calf stretch facing a plain light wall: hands on the wall, front leg bent, back leg straight behind with the heel on the floor, leaning toward the wall',

  // ---------- Tai chi and qi gong ----------
  arbre:
    'standing, seen from the front, both feet flat on the floor and shoulder-width apart, both knees slightly bent, elbows out to the sides below the shoulders, forearms horizontal, both arms forming a round circle in front of the chest, the backs of the hands toward the viewer, the fingertips almost touching, empty hands, shoulders relaxed, calm face',
  'soulever-ciel':
    'doing the qi gong move lifting the sky: standing tall, feet shoulder-width apart, both arms raised straight overhead with palms facing up toward the sky',
  'soulever-ciel-depart':
    'standing, feet shoulder-width apart, knees soft, hands in front of the belly with palms facing up, fingers pointing toward each other',
  'ouvrir-fermer':
    'standing, seen from the front, knees soft, both arms open wide to the sides at chest height, elbows soft, the palms facing each other far apart, wider than the shoulders, empty hands, nothing between them',
  'ouvrir-fermer-depart': 'standing, knees soft, hands in front of the chest, palms facing each other close together',
  pousser:
    'doing the tai chi push: one foot forward, weight shifted onto the front leg with the knee bent, both arms extended forward at chest height with palms pushing gently away',
  'pousser-depart':
    'standing in a tai chi stance with one foot forward, weight on the back leg, hands raised near the shoulders with palms facing forward',
  balancer: 'standing with knees soft, both arms together swinging back behind {her} body, both hands behind the hips, relaxed upper body',
  'balancer-depart':
    'standing with knees soft, both arms together swinging forward, parallel, both hands in front of {her} at chest height, relaxed upper body',
  transfert:
    'standing, seen from the front, feet wider than hips, the whole body shifted sideways over one bent leg, the other leg almost straight out to the side, hands resting in front of the belly, looking at the horizon',
  fermeture: 'standing calmly, feet hip-width apart, both hands resting one on top of the other on the lower belly, eyes gently closed',

  // ---------- Balance ----------
  'assis-debout':
    'standing tall just in front of a simple wooden chair, having just stood up from it, the chair right behind {her} legs, both legs straight, feet flat, arms relaxed along {her} body',
  'assis-debout-depart': 'sitting upright on a simple wooden chair, back straight, feet flat on the floor, hands on {her} thighs',
  'une-jambe':
    'standing on one leg facing a kitchen counter, one hand resting on the counter for support, the other foot lifted off the floor with the knee bent',
  tandem:
    'standing in a tandem stance near a kitchen counter, as on a tightrope: the front foot placed directly ahead of the back foot on one line, the heel of the front foot touching the toes of the back foot, both feet flat on the floor, one hand lightly on the counter, the other arm relaxed at {her} side',
  pointes: 'standing up on tiptoes facing a kitchen counter, heels lifted high, hands resting on the counter',
  'pointes-depart': 'standing tall facing a kitchen counter, feet flat, hands resting on the counter',
  talons:
    'heel stand, facing a kitchen counter: both heels planted on the floor side by side, both soles tilted up like two ramps, all toes pointing up toward the ceiling, the balls of both feet well off the floor, both legs straight, hands resting on the counter; not on tiptoe, no heel is raised',
  cote: 'standing tall, seen from the front, one hand on the back of a simple wooden chair at the left of the picture, the leg next to the chair straight on the floor, the other leg, the one far from the chair, lifted straight out to the right side of the picture, away from the chair, its foot in the air, torso upright, the free arm relaxed',
  'cote-depart':
    'standing tall, seen from the front, one hand on the back of a simple wooden chair at the left of the picture, both feet together on the floor, the other arm relaxed along {her} body',
  'marche-sur-place': 'marching in place next to a kitchen counter, one knee lifted high, arms swinging naturally',

  // ---------- Desk breaks ----------
  cou: 'sitting upright on a simple wooden chair, seen from the front, head tilted gently so one ear moves toward the shoulder, shoulders relaxed and level, hands on {her} thighs',
  epaules:
    'sitting upright on a simple wooden chair, seen from the front, facing the viewer, shrugging: both shoulders pulled up as high as possible right under the ears so the neck disappears, both arms hanging straight down beside the chair, hands down, never behind the head',
  'epaules-depart':
    'sitting upright on a simple wooden chair, seen from the front, facing the viewer, shoulders relaxed and low, long neck, both arms hanging straight down beside the chair',
  'dos-assis':
    'sitting tall on the edge of a simple wooden chair, fingers interlaced and arms stretched overhead with palms facing the ceiling',
  'dos-assis-depart': 'sitting tall on the edge of a simple wooden chair, fingers interlaced in {her} lap',
  'bras-avant':
    'sitting on a simple wooden chair, fingers interlaced and arms pushed far forward at chest height, upper back rounded, chin tucked',
  genoux:
    'marching while seated upright on a simple wooden chair: one knee lifted high, well above the hip, its foot hanging in the air far above the floor, the other foot flat on the floor, hands holding the sides of the seat',
  poitrine:
    'standing tall, hands clasped behind {her} back, arms drawn slightly away from the back, chest open, shoulder blades squeezed together',
  'poitrine-depart': 'standing tall, hands clasped loosely behind {her} back, arms relaxed',
  'se-lever': 'walking briskly, mid-stride, holding a glass of water in one hand, relaxed and smiling',

  // ---------- Neck and shoulders ----------
  menton:
    'sitting upright on a simple wooden chair, head drawn straight back into a gentle double chin, eyes looking straight ahead, shoulders relaxed',
  'menton-depart':
    'sitting on a simple wooden chair with {her} head poking forward, chin pushed ahead of the chest, eyes looking straight ahead',
  'flexion-cou':
    'sitting upright on a simple wooden chair, chin lowered toward the chest, back of the neck gently stretched, hands on {her} thighs',
  'flexion-cou-depart': 'sitting upright on a simple wooden chair, head level, looking straight ahead, hands on {her} thighs',
  trapeze:
    'standing, seen from the front, head tilted toward one shoulder, the hand on that side resting lightly on top of the head, the other arm relaxed along the body',
  'trapeze-depart': 'standing tall, seen from the front, head level, arms relaxed along {her} body',
  omoplates: 'standing tall, elbows bent at 90 degrees and drawn back behind the body, shoulder blades squeezed together, shoulders low',
  'omoplates-depart': 'standing tall, elbows bent at 90 degrees in front of {her}, forearms pointing forward',
  'ange-mur':
    'standing with back, head and buttocks against a plain light wall, seen from the front, both arms slid up the wall overhead in a narrow V shape, almost straight, both hands high above {her} head',
  'ange-mur-depart':
    'standing with back, head and buttocks against a plain light wall, seen from the front, both arms bent in a W shape against the wall: elbows low and out at the sides near the ribs, forearms pointing up, both hands open at the height of {her} head, palms to the viewer',
  porte:
    'standing in a doorway, forearms resting on both sides of the door frame with elbows at shoulder height, one small step forward, chest stretched open',
  'bras-croise': 'standing, one straight arm brought across the chest and held above the elbow by the other hand, shoulder kept low',
  'bras-croise-depart': 'standing tall, arms relaxed along {her} body',

  // ---------- Core ----------
  'dead-bug': `doing the dead bug exercise lying on {her} back ${MAT}: the near arm points straight up to the ceiling, the far arm reaches back past {her} head, the near leg is stretched out straight just above the mat, the far knee is bent at a right angle above the hip; both arms are in the air and no arm lies on the mat beside the body`,
  'planche-genoux': `holding a kneeling plank ${MAT}: forearms flat on the mat with elbows under the shoulders, both knees pressed on the mat carrying {her} weight, lower legs bent up behind with the feet in the air, body in one straight sloping line from the knees to the head`,
  'planche-cote': `holding a side plank ${MAT}: lying on one side, propped on one forearm with the elbow under the shoulder, hips lifted so the body forms a straight line, the other hand on {her} hip`,
  'pont-marche': `doing a marching glute bridge ${MAT}: shoulders on the mat, hips lifted high, one foot flat with the knee bent, the other leg stretched out straight in line with the thigh`,
  'pont-marche-depart': `doing a glute bridge ${MAT}: shoulders and head on the mat, knees bent, both feet flat, hips lifted high, arms on the mat beside {her} body`,
  nageur: `doing the superman exercise face down ${MAT}: only the belly and hips touch the mat; both straight arms reach forward and are held up in the air, both straight legs and feet are held up in the air behind, chest and head lifted, with a clear empty gap visible between the mat and the arms and between the mat and the feet, looking down at the mat`,
  grimpeur: `in a high plank ${MAT} on straight arms and toes, one knee drawn toward the chest, hips level`,

  // ---------- Evening stretches ----------
  ischios: `lying on {her} back ${MAT}, one straight leg raised toward the ceiling, both hands clasped around the back of that raised thigh, fingers touching the leg just below the knee, the other leg resting straight on the mat`,
  fessier: `lying on {her} back ${MAT}, stretching the glutes: legs lifted off the mat, one shin laid sideways across the other thigh with its ankle resting on the opposite knee and its knee opened out to the side, both hands gripping the back of the thigh of the lower leg, fingers interlaced behind that thigh, pulling both legs toward the chest, both feet high in the air at knee height, head on the mat`,
  psoas: `in a low kneeling lunge ${MAT}: one knee on the mat, the other foot forward with the knee above the ankle, hips pushed gently forward, torso upright, hands on the front knee`,
  papillon: `doing the seated butterfly stretch ${MAT}, seen from the front, facing the viewer: the soles of the feet pressed together in front of {her}, both knees opened wide out to the left and right sides close to the mat, hands holding the feet, back straight`,
  'flexion-assise': `sitting ${MAT} with legs straight out in front, leaning forward from the hips with a long back, hands reaching toward the feet`,
  'flexion-assise-depart': `sitting upright ${MAT} with legs straight out in front, hands resting on {her} thighs`,
  respiration: `lying on {her} back ${MAT}, knees bent, feet flat, both hands resting on {her} belly, eyes closed, calm`,

  // ---------- Military-style calisthenics ----------
  'sauts-etoile': 'mid-air in a jumping jack, seen from the front, feet apart and arms raised overhead in a star shape',
  'sauts-etoile-depart': 'standing, seen from the front, feet together, arms along {her} body, ready to jump',
  pompes: `at the bottom of a push-up ${MAT}: on hands and toes, body straight, elbows bent, chest close to the mat`,
  'pompes-depart': `in a high plank ${MAT}: on straight arms and toes, hands under shoulders, body straight from heels to head`,
  redressements: `at the top of a sit-up ${MAT}: buttocks and both feet flat on the mat, knees bent, arms crossed over the chest, upper body curled up toward the knees, back off the mat`,
  'redressements-depart': `lying on {her} back ${MAT}, back, buttocks and head on the mat, knees bent, both feet flat on the mat, arms crossed over the chest`,
  squats:
    'doing a bodyweight squat, feet shoulder-width apart, hips pushed back and down, knees over the toes, back straight, arms reaching forward for balance',
  'squats-depart': 'standing tall with feet shoulder-width apart, arms stretched straight forward at shoulder height',
  battements: `lying on {her} back ${MAT}, hands tucked under the buttocks, both legs straight and lifted a little off the mat, one slightly higher than the other in a flutter kick`,
  burpees: `in a high plank ${MAT} during a burpee, on straight arms and toes, body straight`,
  'burpees-depart': `crouching low in a squat ${MAT} with both hands on the mat in front of the feet, about to jump the feet back`,
  'grimpeur-rapide': `in a high plank ${MAT} on straight arms and toes, one knee driven quickly toward the chest, the other leg straight back`,
  fentes:
    'doing a reverse lunge: one foot forward with the front knee bent above the ankle, the other leg stepped far back with its knee close to the floor, torso upright, arms along {her} body',
  'fentes-depart': 'standing tall with feet together, arms along {her} body, ready to step back into a lunge',
};
