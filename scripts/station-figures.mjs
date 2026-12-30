// The multi-station gym of the station pictures: one generic machine, no brand, drawn from the side, always the same,
// with a person placed on it and the cable or the arm where the exercise needs them. Given to the image model as the
// drawing to redraw (scripts/station-kit.mjs), so every picture shows the same machine, rigged right. Same units and
// angles as scripts/figures.mjs. The machine faces right; its front is the seat's side.
import { LEN, line, person, place, pose } from './figures.mjs';

const STEEL = '#2f3944',
  PAD = '#11161c',
  IRON = '#6b7682',
  CABLE = '#1f6feb',
  GRIP = '#d43c2f',
  BG = '#f1f2f4';
/** Where the machine's parts are. */
const M = { upright: -14, seat: [16, -34], high: [22, -161], mid: [-6, -96], low: [66, -9], pivot: [10, -150], knee: [44, -30] };
const dot = ([x, y], r, fill) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const wheel = p => dot(p, 5.5, IRON) + dot(p, 2, BG);
const box = (x, y, w, h, fill, r = 1.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const rot = ([x, y], [cx, cy], a) => {
  const t = (a * Math.PI) / 180,
    dx = x - cx,
    dy = y - cy;
  return [cx + dx * Math.cos(t) - dy * Math.sin(t), cy + dx * Math.sin(t) + dy * Math.cos(t)];
};

/** The press arm turned by an angle (negative: pushed forward), its lower part slid up by `up`, and where its handle is. */
const pressArm = (a, up = 0) => [M.pivot, [36, -128], [40 - (up * 4) / 55, -73 - up]].map(p => rot(p, M.pivot, a));
export const handle = (a, up) => pressArm(a, up)[2];

/** What is behind the person: the frame, the stack, the seat, the pulleys. `leg`: the leg lever's angle (0 hangs);
 *  `recline`: the back pad's; `lift`: how high the plates in use are; `plate`: the foot plate of the leg press, there. */
function machine({ leg = 0, bar = null, recline = 0, lift = 0, plate = null } = {}) {
  const plates = Array.from({ length: 11 }, (_, i) => box(-58, -66 + i * 5.4 - (i < 4 ? lift : 0), 26, 4.6, IRON, 0.8)).join('');
  const roller = rot([M.knee[0], M.knee[1] + 24], M.knee, -leg);
  return [
    line(
      [
        [-64, -3],
        [74, -3],
      ],
      STEEL,
      6,
    ),
    line(
      [
        [-62, -3],
        [-62, -166],
      ],
      STEEL,
      5,
    ),
    line(
      [
        [M.upright, -3],
        [M.upright, -166],
      ],
      STEEL,
      7,
    ),
    line(
      [
        [-62, -166],
        [M.high[0], -166],
      ],
      STEEL,
      6,
    ),
    line([[M.pivot[0], -166], M.pivot], STEEL, 5),
    line(
      [
        [-52, -6],
        [-52, -160],
      ],
      IRON,
      1.6,
    ),
    line(
      [
        [-38, -6],
        [-38, -160],
      ],
      IRON,
      1.6,
    ),
    line(
      [
        [-45, -66 - lift],
        [-45, -160],
      ],
      PAD,
      1.2,
    ),
    plates,
    wheel([-45, -160]),
    wheel(M.high),
    wheel(M.mid),
    wheel(M.low),
    line(
      [
        [22, -3],
        [22, -24],
      ],
      STEEL,
      6,
    ),
    line(
      [
        [M.upright, -60],
        [3, -60],
      ],
      STEEL,
      4,
    ),
    `<g transform="rotate(${-recline} 3.5 -42)">${box(0, -90, 7, 52, PAD, 3)}</g>`,
    box(4, -29, 36, 6, PAD, 3),
    line([[36, -22], M.knee], STEEL, 4),
    line([M.knee, roller], STEEL, 4),
    dot(roller, 4.5, PAD),
    bar
      ? ''
      : line([M.high, [22, -150]], PAD, 1.4) +
        line(
          [
            [14, -148],
            [30, -148],
          ],
          STEEL,
          3.5,
        ),
    plate
      ? line([M.low, [72 + (plate[0] - 69) * 0.3, -3 + (plate[1] + 9) * 0.3]], PAD, 1.4) +
        line(
          [
            [72, -3],
            [plate[0] + 3, plate[1] + 6],
          ],
          STEEL,
          4.5,
        ) +
        line(
          [
            [plate[0], plate[1] - 15],
            [plate[0], plate[1] + 13],
          ],
          PAD,
          5,
        )
      : '',
  ].join('');
}

/** The two angles of a limb that goes from a to b; bend: which side its joint goes (1 or -1). */
function reach(a, b, l1, l2, bend) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.01),
    base = Math.atan2(dx, dy);
  const A = Math.acos((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)),
    t1 = base + bend * A;
  const e = [a[0] + Math.sin(t1) * l1, a[1] + Math.cos(t1) * l1];
  return [t1, Math.atan2(b[0] - e[0], b[1] - e[1])].map(t => (t * 180) / Math.PI);
}
/** A person at a place on the machine: hip at `hip` (or feet on the ground at x), facing the machine when `flip`. */
function put({ p, hip = null, x = 0, flip = false, handR = null, handL = null, bend = -1, bendL = bend }) {
  const go = q => {
    const f = place(pose(q), 'hip'),
      s = flip ? -1 : 1,
      dy = hip ? hip[1] - f.hip[1] : 0,
      dx = hip ? hip[0] : x;
    const mv = r => [r[0] * s + dx, r[1] + dy];
    return {
      ...f,
      hip: mv(f.hip),
      neck: mv(f.neck),
      head: mv(f.head),
      armR: f.armR.map(mv),
      armL: f.armL.map(mv),
      legR: f.legR.map(mv),
      legL: f.legL.map(mv),
    };
  };
  const f0 = go(p),
    s = flip ? -1 : 1,
    q = { ...p };
  const arm = (sh, h, b) => reach([sh[0] * s, sh[1]], [h[0] * s, h[1]], LEN.upper, LEN.fore, b);
  if (handR) q.armR = arm(f0.armR[0], handR, bend);
  if (handL) q.armL = arm(f0.armL[0], handL, bendL);
  return go(q);
}

const SIT = { torso: 180, legR: [90, 0, 90], legL: [88, 2, 90] },
  LIFT = 16;
const short = h => [
  [h[0] - 4, h[1] - 1],
  [h[0] + 4, h[1] + 1],
];
/** A cable from a pulley to a hand, and the handle in it. */
const pull = (from, h) => ({ lift: LIFT, cable: [from, h], grip: short(h) });
/** Sitting with the back to the machine, a strap from the mid pulley over the shoulders, held against the chest. */
const crunch = (twist, torso = 148) => {
  const p = { ...SIT, torso, head: torso - 20 * (torso < 170) },
    hip = [20, M.seat[1]],
    neck = put({ p, hip }).neck,
    h = [neck[0] + 9, neck[1] + 11];
  const f = put({ p, hip, handR: h, handL: h, bend: -1 });
  if (twist) {
    const by = (a, d) => [[a[0][0] + d[0], a[0][1] + d[1]], [a[1][0] + d[0] * 1.6, a[1][1] + 4], a[2]];
    f.armR = by(f.armR, [13, 7]);
    f.armL = by(f.armL, [-13, -3]);
  }
  return { lift: LIFT, f, cable: [M.mid, [neck[0] - 3, neck[1] - 5], h], grip: [h, h], shoulders: twist ? [f.armL[0], f.armR[0]] : null };
};
/** Each exercise: the person, then the cable and what is held. */
export const SCENES = {
  machine: () => ({}),
  // The press arm, pushed.
  'developpe-couche': () => {
    const h = handle(-19);
    return { lift: LIFT, arm: -19, f: put({ p: SIT, hip: M.seat, handR: h, handL: h }) };
  },
  'developpe-incline': () => {
    const h = handle(-12, 22);
    return { lift: LIFT, arm: -12, up: 22, recline: 12, f: put({ p: { ...SIT, torso: 192 }, hip: [19, M.seat[1]], handR: h, handL: h }) };
  },
  'developpe-epaules': () => {
    const h = handle(-5, 45);
    return { lift: LIFT, arm: -5, up: 45, f: put({ p: SIT, hip: M.seat, handR: h, handL: h }) };
  },
  // The press arm, pulled: the person faces the machine.
  'rowing-assis': () => {
    const h = handle(10, -10);
    return { lift: LIFT, arm: 10, up: -10, f: put({ p: SIT, hip: [18, M.seat[1]], flip: true, handR: h, handL: h }) };
  },
  'extension-dos': () => {
    const h = handle(17);
    return { lift: LIFT, arm: 17, f: put({ p: { ...SIT, torso: 215 }, hip: [38, M.seat[1]], flip: true, handR: h, handL: h }) };
  },
  // The high pulley.
  'tirage-poitrine': () => {
    const h = [17, -84];
    return { ...pull(M.high, h), bar: h, f: put({ p: { ...SIT, torso: 184 }, hip: [38, M.seat[1]], flip: true, handR: h, handL: h }) };
  },
  // The mid pulley.
  'ecarte-poulie': () => {
    const h = [112, -95];
    return {
      ...pull(M.mid, h),
      f: put({ p: { front: true, armR: [14, 6], legR: [6, 4, 60], legL: [-6, -4, -60] }, x: 86, handL: h, bendL: -1 }),
    };
  },
  'extension-triceps': () => {
    const h = [66, -112];
    return { ...pull(M.mid, h), f: put({ p: { ...SIT, torso: 160, head: 155 }, hip: [20, M.seat[1]], handR: h, handL: h }) };
  },
  'crunch-poulie': () => crunch(false),
  'crunch-oblique': () => crunch(true),
  // The low pulley.
  'flexion-biceps': () => {
    const h = [90, -86];
    return { ...pull(M.low, h), f: put({ p: {}, x: 106, flip: true, handR: h, handL: h }) };
  },
  // Seen from the front: from the side, the raised elbows do not show, and the model draws a biceps curl.
  'tirage-menton': () => {
    const x = 92,
      h = [x, -92],
      f = put({ p: { front: true, legR: [6, 4, 60], legL: [-6, -4, -60] }, x }),
      up = (a, side) => [a[0], [a[0][0] + side * 22, a[0][1] - 5], [x + side * 4, h[1]]];
    f.armR = up(f.armR, 1);
    f.armL = up(f.armL, -1);
    return {
      ...pull(M.low, h),
      f,
      grip: [
        [x - 11, h[1]],
        [x + 11, h[1]],
      ],
    };
  },
  'flexion-concentree': () => {
    const f = put({ p: { torso: 160, head: 155, armR: [8, 140], armL: [25, 5] }, x: 112, flip: true });
    return { ...pull(M.low, f.armR[2]), f };
  },
  'elevation-laterale': () => {
    const f = put({ p: { front: true, armR: [84, 94], armL: [-14, -6], legR: [6, 4, 60], legL: [-6, -4, -60] }, x: 84 });
    return { ...pull(M.low, f.armR[2]), f };
  },
  'flexion-laterale-poulie': () => {
    const h = [86, -54];
    return {
      ...pull(M.low, h),
      f: put({
        p: { front: true, torso: 153, head: 150, armR: [30, 5], legR: [6, 4, 60], legL: [-6, -4, -60] },
        x: 94,
        handL: h,
        bendL: 1,
      }),
    };
  },
  'abduction-hanche': () => {
    const f = put({ p: { front: true, armR: [18, 8], legR: [32, 32, 60], legL: [0, 0, -90] }, x: 80, handL: handle(0), bendL: 1 });
    return { lift: LIFT, f, cable: [M.low, f.legR[2]], grip: [f.legR[2], f.legR[2]] };
  },
  'extension-hanche': () => {
    const h = [39, -92],
      f = put({ p: { torso: 172, legR: [-30, -30, 50] }, x: 80, flip: true, handR: h, handL: h });
    return { lift: LIFT, f, cable: [M.low, f.legR[2]], grip: [f.legR[2], f.legR[2]] };
  },
  // The legs.
  'extension-jambes': () => ({
    lift: LIFT,
    leg: 113,
    f: put({ p: { ...SIT, armR: [-6, 6], armL: [-6, 6], legR: [90, 90, 165], legL: [90, 92, 165] }, hip: M.seat }),
  }),
  'flexion-jambe': () => {
    const h = [6, -90];
    return { lift: LIFT, leg: 97, f: put({ p: { torso: 172, legR: [0, -66, 10] }, x: 55, flip: true, handR: h, handL: h }) };
  },
  'presse-jambes': () => legPress(168),
  'mollets-presse': () => legPress(104, 91, 91),
};
/** How high the plates in use are at the start: nearly down on the others. */
const REST = 2;
const front = { front: true, legR: [6, 4, 60], legL: [-6, -4, -60] };
/** The same exercises where they start, the body at the same place: only what the exercise moves is elsewhere. */
export const STARTS = {
  'developpe-couche': () => {
    const h = handle(6);
    return { lift: REST, arm: 6, f: put({ p: SIT, hip: M.seat, handR: h, handL: h, bend: -1 }) };
  },
  'developpe-incline': () => {
    const h = handle(8, 22);
    return { lift: REST, arm: 8, up: 22, recline: 12, f: put({ p: { ...SIT, torso: 192 }, hip: [19, M.seat[1]], handR: h, handL: h }) };
  },
  'developpe-epaules': () => {
    const h = handle(4, 12);
    return { lift: REST, arm: 4, up: 12, f: put({ p: SIT, hip: M.seat, handR: h, handL: h }) };
  },
  'rowing-assis': () => {
    const h = handle(46, -10);
    return { lift: REST, arm: 46, up: -10, f: put({ p: SIT, hip: [18, M.seat[1]], flip: true, handR: h, handL: h }) };
  },
  'extension-dos': () => {
    const h = handle(38);
    return { lift: REST, arm: 38, f: put({ p: { ...SIT, torso: 176 }, hip: [38, M.seat[1]], flip: true, handR: h, handL: h }) };
  },
  'tirage-poitrine': () => {
    const h = [23, -126];
    return {
      ...pull(M.high, h),
      lift: REST,
      bar: h,
      f: put({ p: { ...SIT, torso: 184 }, hip: [38, M.seat[1]], flip: true, handR: h, handL: h }),
    };
  },
  'ecarte-poulie': () => {
    const h = [29, -104];
    return { ...pull(M.mid, h), lift: REST, f: put({ p: { ...front, armR: [14, 6] }, x: 86, handL: h, bendL: -1 }) };
  },
  'extension-triceps': () => {
    const p = { ...SIT, torso: 160, head: 155 },
      hip = [20, M.seat[1]],
      f = put({ p, hip }),
      h = [f.head[0] - 13, f.head[1] - 1];
    return { ...pull(M.mid, h), lift: REST, f: put({ p, hip, handR: h, handL: h, bend: -1 }) };
  },
  'crunch-poulie': () => ({ ...crunch(false, 178), lift: REST }),
  'crunch-oblique': () => ({ ...crunch(false, 178), lift: REST }),
  'flexion-biceps': () => {
    const h = [98, -53];
    return { ...pull(M.low, h), lift: REST, f: put({ p: {}, x: 106, flip: true, handR: h, handL: h }) };
  },
  'tirage-menton': () => {
    const x = 92,
      h = [x, -53],
      f = put({ p: front, x, handR: [x + 6, h[1]], handL: [x - 6, h[1]], bend: 1, bendL: -1 });
    return {
      ...pull(M.low, h),
      lift: REST,
      f,
      grip: [
        [x - 12, h[1]],
        [x + 12, h[1]],
      ],
    };
  },
  'flexion-concentree': () => {
    const f = put({ p: { torso: 160, head: 155, armR: [8, 12], armL: [25, 5] }, x: 112, flip: true });
    return { ...pull(M.low, f.armR[2]), lift: REST, f };
  },
  'elevation-laterale': () => {
    const f = put({ p: { ...front, armR: [8, -12], armL: [-14, -6] }, x: 84 });
    return { ...pull(M.low, f.armR[2]), lift: REST, f };
  },
  'flexion-laterale-poulie': () => {
    const f = put({ p: { ...front, armR: [14, 6], armL: [-10, -6] }, x: 94 });
    return { ...pull(M.low, f.armL[2]), lift: REST, f };
  },
  'abduction-hanche': () => {
    const f = put({
      p: { front: true, armR: [18, 8], legR: [9, 8, 60], legL: [0, 0, -90] },
      x: 80,
      handL: handle(0),
      bendL: 1,
    });
    return { lift: REST, f, cable: [M.low, f.legR[2]], grip: [f.legR[2], f.legR[2]] };
  },
  'extension-hanche': () => {
    const h = [39, -92],
      f = put({ p: { torso: 172, legR: [-9, -14, 70] }, x: 80, flip: true, handR: h, handL: h });
    return { lift: REST, f, cable: [M.low, f.legR[2]], grip: [f.legR[2], f.legR[2]] };
  },
  'extension-jambes': () => ({
    lift: REST,
    leg: 22,
    f: put({ p: { ...SIT, armR: [-6, 6], armL: [-6, 6], legR: [90, 0, 90], legL: [90, 2, 90] }, hip: M.seat }),
  }),
  'flexion-jambe': () => {
    const h = [6, -90];
    return { lift: REST, leg: 42, f: put({ p: { torso: 172, legR: [0, 0, 90] }, x: 55, flip: true, handR: h, handL: h }) };
  },
  'presse-jambes': () => ({ ...legPress(168, 132, 52), lift: REST }),
  'mollets-presse': () => ({ ...legPress(170, 91, 91), lift: REST }),
};
/** Pushing the foot plate: the legs almost straight, the foot at an angle. */
function legPress(foot, thigh = 98, shin = 84) {
  const f = put({ p: { ...SIT, armR: [-6, 6], armL: [-6, 6], legR: [thigh, shin, foot], legL: [thigh, shin, foot] }, hip: M.seat });
  const toe = f.legR[3];
  return { lift: LIFT, f, plate: [Math.max(toe[0], f.legR[2][0]) + 6, toe[1] + (foot < 150 ? -9 : 3)] };
}

/** A scene's drawing, 1024 px square, as an SVG document; `start`: where the exercise starts. */
export function scene(key, start = false) {
  const s = (start ? STARTS : SCENES)[key](),
    a = pressArm(s.arm ?? 0, s.up),
    arm = line(a, STEEL, 4.5) + dot(a[2], 3.6, s.arm === undefined ? PAD : GRIP),
    held = s.arm !== undefined;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="-74 -200 226 226"><rect x="-74" y="-200" width="226" height="226" fill="${BG}"/>` +
    machine(s) +
    (held ? '' : arm) +
    (s.f ? person(s.f, false) : '') +
    (s.shoulders ? line(s.shoulders, '#12355b', 7) : '') +
    (held ? arm : '') +
    (s.cable ? line(s.cable, CABLE, 1.6) : '') +
    (s.grip ? line(s.grip, GRIP, 5) : '') +
    '</svg>'
  );
}
