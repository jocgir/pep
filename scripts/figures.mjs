// Draws the figures of the Banques Pep: a simple person seen from the side (or the front), built from the angles of
// its limbs, as an SVG. Original drawings made for Pep (source « own »): no rights to confirm.
//
// An angle is a segment's absolute direction in degrees: 0 points down, 90 forward (right, where the person faces),
// 180 up, -90 backward. A pose gives the torso's angle (hip to neck), the head's, and for each arm (shoulder to elbow,
// elbow to hand) and each leg (hip to knee, knee to ankle, ankle to toe). R is the near side (dark), L the far side
// (lighter). A drawing may show a start position too (a ghost, in orange), and props: a wall, a chair, a table or
// counter, a mat.

export const LEN = { torso: 46, neck: 13, head: 10, upper: 25, fore: 23, thigh: 31, shin: 31, foot: 9 };
const dir = a => [Math.sin((a * Math.PI) / 180), Math.cos((a * Math.PI) / 180)];
const at = (p, a, l) => {
  const [dx, dy] = dir(a);
  return [p[0] + dx * l, p[1] + dy * l];
};

/** The standing pose, facing right: every pose starts from it. */
export const STAND = { torso: 180, head: null, armR: [6, 4], armL: [-6, -4], legR: [2, 0, 90], legL: [-2, 0, 90] };
export const pose = (o = {}) => ({ ...STAND, ...o });

/** The joints of a pose, the hip at (0, 0). A pose may also give how high the shoulders are raised (shrug), and the drawn
 *  length of the thighs (short when seated and seen from the front) and of the feet. */
function joints(p) {
  const hip = [0, 0],
    neck = at(hip, p.torso, LEN.torso),
    head = at(neck, p.head ?? p.torso, LEN.neck + LEN.head);
  // Seen from the front, the shoulders and the hips are apart.
  const sh = p.front ? 11 : 0,
    hp = p.front ? 7 : 0;
  const arm = ([u, f], side) => {
    const s = [neck[0] + side * sh, neck[1] + (p.front ? 4 : 0) - (p.shrug ?? 0)],
      e = at(s, u, LEN.upper);
    return [s, e, at(e, f, LEN.fore)];
  };
  const leg = ([t, s, ft = 90], side) => {
    const h = [hip[0] + side * hp, hip[1]],
      k = at(h, t, p.thigh ?? LEN.thigh),
      an = at(k, s, LEN.shin);
    return [h, k, an, at(an, ft, p.foot ?? LEN.foot)];
  };
  return { hip, neck, head, armR: arm(p.armR, 1), armL: arm(p.armL, -1), legR: leg(p.legR, 1), legL: leg(p.legL, -1) };
}
const points = j => [
  j.hip,
  j.neck,
  ...j.armR,
  ...j.armL,
  ...j.legR,
  ...j.legL,
  [j.head[0], j.head[1] + LEN.head],
  [j.head[0], j.head[1] - LEN.head],
];
/** Moves a pose so its lowest point is on the ground (y = 0) and its anchor (a joint) is at x = 0. */
export function place(p, anchor) {
  const j = joints(p),
    low = Math.max(...points(j).map(q => q[1]));
  const ax = anchor === 'hands' ? j.armR[2][0] : anchor === 'hip' ? 0 : anchor === 'head' ? j.head[0] : j.legR[2][0];
  const mv = q => [q[0] - ax, q[1] - low];
  return {
    hip: mv(j.hip),
    neck: mv(j.neck),
    head: mv(j.head),
    armR: j.armR.map(mv),
    armL: j.armL.map(mv),
    legR: j.legR.map(mv),
    legL: j.legL.map(mv),
    front: !!p.front,
  };
}

const NEAR = '#12355b',
  FAR = '#6d93bd',
  GHOST = '#ff7a3d',
  PROP = '#9aa7b4',
  BG = '#f4f7fa';
export const line = (pts, color, w, op = 1) =>
  `<polyline points="${pts.map(q => q.map(n => n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op < 1 ? ` opacity="${op}"` : ''}/>`;
export function person(f, ghost) {
  const near = ghost ? GHOST : NEAR,
    far = ghost ? GHOST : f.front ? NEAR : FAR,
    op = ghost ? 0.45 : 1;
  const frame = f.front ? line([f.armL[0], f.armR[0]], near, 7, op) + line([f.legL[0], f.legR[0]], near, 7, op) : '';
  return [
    line(f.legL, far, 7, op),
    line(f.armL, far, 6.5, op),
    line([f.hip, f.neck], near, 8, op),
    frame,
    line(f.legR, near, 7, op),
    line(f.armR, near, 6.5, op),
    `<circle cx="${f.head[0].toFixed(1)}" cy="${f.head[1].toFixed(1)}" r="${LEN.head}" fill="${near}"${op < 1 ? ` opacity="${op}"` : ''}/>`,
  ].join('');
}

/** Props drawn from the main pose: where its hands or hips are. */
function props(f, list, mat = null) {
  const out = [],
    box = [];
  for (const p of list) {
    if (p === 'wall') {
      const x = Math.max(f.armR[2][0], f.armL[2][0]) + 4;
      out.push(`<rect x="${x}" y="-150" width="8" height="150" fill="${PROP}"/>`);
      box.push([x + 8, -150]);
    }
    if (p === 'chair') {
      const x = f.hip[0],
        y = f.hip[1] + 6;
      out.push(
        line(
          [
            [x - 16, y],
            [x + 16, y],
          ],
          PROP,
          6,
        ),
        line(
          [
            [x - 14, y],
            [x - 14, 0],
          ],
          PROP,
          5,
        ),
        line(
          [
            [x + 14, y],
            [x + 14, 0],
          ],
          PROP,
          5,
        ),
        line(
          [
            [x - 16, y],
            [x - 20, y - 48],
          ],
          PROP,
          5,
        ),
      );
      box.push([x - 22, y - 50], [x + 18, 0]);
    }
    // Seen from the front: the chair the person sits on, or the back of one beside them, held with the left hand.
    if (p === 'chair-front') {
      const x = f.hip[0],
        y = f.hip[1] + 6;
      const bar = (a, b, w) => out.push(line([a, b], PROP, w));
      for (const s of [-19, 19]) {
        bar([x + s, y - 50], [x + s, y], 5);
        bar([x + s, y], [x + s, 0], 5);
      }
      bar([x - 19, y - 46], [x + 19, y - 46], 6);
      bar([x - 21, y], [x + 21, y], 6);
      box.push([x - 24, y - 53], [x + 24, 0]);
    }
    if (p === 'chair-side') {
      const [x, y] = [f.armL[2][0] - 2, f.armL[2][1] + 5];
      const bar = (a, b, w) => out.push(line([a, b], PROP, w));
      bar([x, y], [x - 3, -34], 5);
      bar([x - 3, -34], [x - 36, -34], 6);
      bar([x - 3, -34], [x - 1, 0], 5);
      bar([x - 33, -34], [x - 35, 0], 5);
      box.push([x - 39, y], [x, 0]);
    }
    if (p === 'table' || p === 'counter') {
      const hx = Math.max(f.armR[2][0], f.armL[2][0]),
        y = Math.min(f.armR[2][1], f.armL[2][1]) + 4;
      out.push(
        line(
          [
            [hx - 8, y],
            [hx + 46, y],
          ],
          PROP,
          7,
        ),
        line(
          [
            [hx + 40, y],
            [hx + 40, 0],
          ],
          PROP,
          5,
        ),
        line(
          [
            [hx, y],
            [hx, 0],
          ],
          PROP,
          5,
        ),
      );
      box.push([hx - 8, y - 4], [hx + 50, 0]);
    }
    if (p === 'mat') {
      const xs = mat ?? points(f).map(q => q[0]);
      out.push(
        `<rect x="${Math.min(...xs) - 12}" y="-2" width="${Math.max(...xs) - Math.min(...xs) + 24}" height="5" rx="2" fill="#ffd2bd"/>`,
      );
    }
  }
  return { svg: out.join(''), box };
}

const JOINTS = ['armR', 'armL', 'legR', 'legL'];
/** How far to move a step's figure sideways so that what stays put from the first step does: the hands, knees and feet
 *  on the ground in both (only the hands when they are the figure's anchor), else the body as a whole. */
function shiftTo(first, f, anchor) {
  const by = (limbs, from) =>
    limbs.flatMap(l => f[l].slice(from).map((q, i) => ({ dx: first[l][i + from][0] - q[0], y: Math.max(-first[l][i + from][1], -q[1]) })));
  const low = xs => xs.filter(x => x.y < 5),
    hands = by(['armR', 'armL'], 2),
    all = [...hands, ...by(['legR', 'legL'], 1)],
    still = anchor === 'hands' && low(hands).length ? low(hands) : low(all);
  const dx = (still.length ? still : all).map(x => x.dx).sort((a, b) => a - b);
  return (dx[(dx.length - 1) >> 1] + dx[dx.length >> 1]) / 2;
}
const shifted = (f, dx) => {
  const mv = q => [q[0] + dx, q[1]];
  return { ...f, hip: mv(f.hip), neck: mv(f.neck), head: mv(f.head), ...Object.fromEntries(JOINTS.map(l => [l, f[l].map(mv)])) };
};
/** An arm bent so that its hand is at a point (or as near as it reaches), its elbow on the side it was. */
function reach([s, e, h], to) {
  const d = Math.min(Math.hypot(to[0] - s[0], to[1] - s[1]), LEN.upper + LEN.fore - 0.01),
    u = [(to[0] - s[0]) / d, (to[1] - s[1]) / d],
    a = (LEN.upper ** 2 - LEN.fore ** 2 + d * d) / (2 * d),
    b = Math.sqrt(Math.max(0, LEN.upper ** 2 - a * a)),
    side = Math.sign((h[0] - s[0]) * (e[1] - s[1]) - (h[1] - s[1]) * (e[0] - s[0])) || 1;
  return [s, [s[0] + u[0] * a - u[1] * b * side, s[1] + u[1] * a + u[0] * b * side], [s[0] + u[0] * d, s[1] + u[1] * d]];
}
const HOLDS = ['wall', 'table', 'counter'];
/** A step's figure among the others: moved sideways, its hands where the first step has them on a wall or a table. */
const stepOf = (f, at, list) => {
  const g = shifted(f, at.dx);
  return at.hands && list.some(p => HOLDS.includes(p)) ? { ...g, armR: reach(g.armR, at.hands[0]), armL: reach(g.armL, at.hands[1]) } : g;
};
/** The place of each step of an exercise, by name, for figure(): the same frame and the same mat for all, and what does
 *  not move at the same place, so that only the movement changes from one picture to the next. `steps`: [name, fig], the
 *  first one being what the others are set on. */
export function sameFrame(steps) {
  const first = place(steps[0][1].pose, steps[0][1].anchor ?? 'feet'),
    dx = new Map(),
    box = [];
  for (const [name, { pose: main, anchor = 'feet', props: list = [] }] of steps) {
    const f = place(main, anchor),
      d = shiftTo(first, f, anchor);
    dx.set(name, d);
    box.push(...points(shifted(f, d)), ...props(shifted(f, d), list).box);
  }
  const xs = box.map(q => q[0]);
  // What the person uses stays put too: a chair where they sit, a wall or a table where the first step has the hands.
  const seated = steps.map(([name, f]) => shifted(place(f.pose, f.anchor ?? 'feet'), dx.get(name))).sort((a, b) => b.hip[1] - a.hip[1])[0];
  const at = { box, mat: [Math.min(...xs), Math.max(...xs)], hands: [first.armR[2], first.armL[2]], first, seated };
  return Object.fromEntries(steps.map(([name]) => [name, { ...at, dx: dx.get(name) }]));
}

/** An exercise's drawing: its pose, maybe its start position (ghost) and props, as an SVG document. `at`: its place among
 *  the exercise's other steps (sameFrame); alone, it fills the drawing. */
export function figure({ pose: main, from = null, anchor = 'feet', props: list = [] }, at = null) {
  const f = at ? stepOf(place(main, anchor), at, list) : place(main, anchor),
    g = from ? place(from, anchor) : null;
  // Alone, a chair stays where the lower of the two positions sits.
  const seat = g && list.includes('chair') && g.hip[1] > f.hip[1] ? g : f;
  const pr = props(at ? (list.includes('chair') ? at.seated : at.first) : seat, list, at?.mat);
  const all = [...points(f), ...(g ? points(g) : []), ...pr.box, ...(at?.box ?? [])];
  let x0 = Math.min(...all.map(q => q[0])) - 14,
    x1 = Math.max(...all.map(q => q[0])) + 14,
    y0 = Math.min(...all.map(q => q[1])) - 14,
    y1 = 12;
  // At least 4:3, the figure centred.
  let w = x1 - x0,
    h = y1 - y0;
  if (w < (h * 4) / 3) {
    const d = (h * 4) / 3 - w;
    x0 -= d / 2;
    w += d;
  } else if (h < w * 0.6) {
    const d = w * 0.6 - h;
    y0 -= d;
    h += d;
  }
  const vb = [x0, y0, w, h].map(n => n.toFixed(1)).join(' ');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${Math.round(w * 2)}" height="${Math.round(h * 2)}">` +
    `<rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="10" fill="${BG}"/>` +
    `<line x1="${x0.toFixed(1)}" y1="0" x2="${(x0 + w).toFixed(1)}" y2="0" stroke="${PROP}" stroke-width="2"/>` +
    pr.svg +
    (g ? person(g, true) : '') +
    person(f, false) +
    '</svg>'
  );
}

// ---------- Pose skeletons, for an image generator ----------
// The same pose as an OpenPose skeleton (the 18 COCO keypoints, drawn with OpenPose's colours on black), so a local
// image model with a pose control (ControlNet OpenPose) draws a person in exactly this pose. R is the near side.
const OP_COLORS = [
  [255, 0, 0],
  [255, 85, 0],
  [255, 170, 0],
  [255, 255, 0],
  [170, 255, 0],
  [85, 255, 0],
  [0, 255, 0],
  [0, 255, 85],
  [0, 255, 170],
  [0, 255, 255],
  [0, 170, 255],
  [0, 85, 255],
  [0, 0, 255],
  [85, 0, 255],
  [170, 0, 255],
  [255, 0, 255],
  [255, 0, 170],
  [255, 0, 85],
];
const OP_LIMBS = [
  [1, 2],
  [1, 5],
  [2, 3],
  [3, 4],
  [5, 6],
  [6, 7],
  [1, 8],
  [8, 9],
  [9, 10],
  [1, 11],
  [11, 12],
  [12, 13],
  [1, 0],
  [0, 14],
  [14, 16],
  [0, 15],
  [15, 17],
];

/** An exercise's pose as an OpenPose skeleton, W × H pixels, as an SVG document. */
export function skeleton({ pose: main, anchor = 'feet' }, W = 1024, H = 1024) {
  const f = place(main, anchor),
    a = main.head ?? main.torso;
  const face = dir(f.front ? a : a - 90),
    up = dir(a);
  const plus = (p, d, l) => [p[0] + d[0] * l, p[1] + d[1] * l];
  const h = f.head;
  let nose, eyeR, eyeL, earR, earL;
  if (f.front) {
    nose = plus(h, [0, 1], 2);
    eyeR = [h[0] + 4, h[1] - 2];
    eyeL = [h[0] - 4, h[1] - 2];
    earR = [h[0] + 8, h[1]];
    earL = [h[0] - 8, h[1]];
  } else {
    nose = plus(h, face, 9);
    eyeR = plus(plus(h, face, 5), up, 3);
    earR = plus(h, face, -2);
    eyeL = null;
    earL = null;
  }
  // 0 nose, 1 neck, 2-4 right arm, 5-7 left arm, 8-10 right leg, 11-13 left leg, 14-17 eyes and ears.
  const k = [
    nose,
    f.neck,
    f.armR[0],
    f.armR[1],
    f.armR[2],
    f.armL[0],
    f.armL[1],
    f.armL[2],
    f.legR[0],
    f.legR[1],
    f.legR[2],
    f.legL[0],
    f.legL[1],
    f.legL[2],
    eyeR,
    eyeL,
    earR,
    earL,
  ];
  const pts = k.filter(Boolean),
    xs = pts.map(q => q[0]),
    ys = pts.map(q => q[1]);
  const s = Math.min((W * 0.8) / (Math.max(...xs) - Math.min(...xs) || 1), (H * 0.8) / (Math.max(...ys) - Math.min(...ys) || 1));
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2,
    cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const P = q => [W / 2 + (q[0] - cx) * s, H / 2 + (q[1] - cy) * s];
  const rgb = c => `rgb(${c.join(',')})`,
    w = Math.max(6, s * 2.2);
  const limbs = OP_LIMBS.map(([i, j], n) =>
    k[i] && k[j]
      ? `<line x1="${P(k[i])[0].toFixed(1)}" y1="${P(k[i])[1].toFixed(1)}" x2="${P(k[j])[0].toFixed(1)}" y2="${P(k[j])[1].toFixed(1)}" stroke="${rgb(OP_COLORS[n])}" stroke-width="${w.toFixed(1)}" stroke-linecap="round" opacity="0.6"/>`
      : '',
  ).join('');
  const dots = k
    .map((q, n) =>
      q ? `<circle cx="${P(q)[0].toFixed(1)}" cy="${P(q)[1].toFixed(1)}" r="${(w * 0.7).toFixed(1)}" fill="${rgb(OP_COLORS[n])}"/>` : '',
    )
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#000"/>${limbs}${dots}</svg>`;
}
