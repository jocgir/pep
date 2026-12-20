// Draws the figures of the Banques Pep: a simple person seen from the side (or the front), built from the angles of
// its limbs, as an SVG. Original drawings made for Pep (source « own »): no rights to confirm.
//
// An angle is a segment's absolute direction in degrees: 0 points down, 90 forward (right, where the person faces),
// 180 up, -90 backward. A pose gives the torso's angle (hip to neck), the head's, and for each arm (shoulder to elbow,
// elbow to hand) and each leg (hip to knee, knee to ankle, ankle to toe). R is the near side (dark), L the far side
// (lighter). A drawing may show a start position too (a ghost, in orange), and props: a wall, a chair, a table or
// counter, a mat.

const LEN = { torso: 46, neck: 13, head: 10, upper: 25, fore: 23, thigh: 31, shin: 31, foot: 9 };
const dir = a => [Math.sin(a * Math.PI / 180), Math.cos(a * Math.PI / 180)];
const at = (p, a, l) => { const [dx, dy] = dir(a); return [p[0] + dx * l, p[1] + dy * l]; };

/** The standing pose, facing right: every pose starts from it. */
export const STAND = { torso: 180, head: null, armR: [6, 4], armL: [-6, -4], legR: [2, 0, 90], legL: [-2, 0, 90] };
export const pose = (o = {}) => ({ ...STAND, ...o });

/** The joints of a pose, the hip at (0, 0). */
function joints(p) {
  const hip = [0, 0], neck = at(hip, p.torso, LEN.torso), head = at(neck, p.head ?? p.torso, LEN.neck + LEN.head);
  // Seen from the front, the shoulders and the hips are apart.
  const sh = p.front ? 11 : 0, hp = p.front ? 7 : 0;
  const arm = ([u, f], side) => { const s = [neck[0] + side * sh, neck[1] + (p.front ? 4 : 0)], e = at(s, u, LEN.upper); return [s, e, at(e, f, LEN.fore)]; };
  const leg = ([t, s, ft = 90], side) => { const h = [hip[0] + side * hp, hip[1]], k = at(h, t, LEN.thigh), an = at(k, s, LEN.shin); return [h, k, an, at(an, ft, LEN.foot)]; };
  return { hip, neck, head, armR: arm(p.armR, 1), armL: arm(p.armL, -1), legR: leg(p.legR, 1), legL: leg(p.legL, -1) };
}
const points = j => [j.hip, j.neck, ...j.armR, ...j.armL, ...j.legR, ...j.legL, [j.head[0], j.head[1] + LEN.head], [j.head[0], j.head[1] - LEN.head]];
/** Moves a pose so its lowest point is on the ground (y = 0) and its anchor (a joint) is at x = 0. */
function place(p, anchor) {
  const j = joints(p), low = Math.max(...points(j).map(q => q[1]));
  const ax = anchor === 'hands' ? j.armR[2][0] : anchor === 'hip' ? 0 : anchor === 'head' ? j.head[0] : j.legR[2][0];
  const mv = q => [q[0] - ax, q[1] - low];
  return { hip: mv(j.hip), neck: mv(j.neck), head: mv(j.head), armR: j.armR.map(mv), armL: j.armL.map(mv), legR: j.legR.map(mv), legL: j.legL.map(mv), front: !!p.front };
}

const NEAR = '#12355b', FAR = '#6d93bd', GHOST = '#ff7a3d', PROP = '#9aa7b4', BG = '#f4f7fa';
const line = (pts, color, w, op = 1) => `<polyline points="${pts.map(q => q.map(n => n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"${op < 1 ? ` opacity="${op}"` : ''}/>`;
function person(f, ghost) {
  const near = ghost ? GHOST : NEAR, far = ghost ? GHOST : f.front ? NEAR : FAR, op = ghost ? 0.45 : 1;
  const frame = f.front ? line([f.armL[0], f.armR[0]], near, 7, op) + line([f.legL[0], f.legR[0]], near, 7, op) : '';
  return [line(f.legL, far, 7, op), line(f.armL, far, 6.5, op), line([f.hip, f.neck], near, 8, op), frame, line(f.legR, near, 7, op), line(f.armR, near, 6.5, op),
    `<circle cx="${f.head[0].toFixed(1)}" cy="${f.head[1].toFixed(1)}" r="${LEN.head}" fill="${near}"${op < 1 ? ` opacity="${op}"` : ''}/>`].join('');
}

/** Props drawn from the main pose: where its hands or hips are. */
function props(f, list) {
  const out = [], box = [];
  for (const p of list) {
    if (p === 'wall') { const x = Math.max(f.armR[2][0], f.armL[2][0]) + 4; out.push(`<rect x="${x}" y="-150" width="8" height="150" fill="${PROP}"/>`); box.push([x + 8, -150]); }
    if (p === 'chair') { const x = f.hip[0], y = f.hip[1] + 6;
      out.push(line([[x - 16, y], [x + 16, y]], PROP, 6), line([[x - 14, y], [x - 14, 0]], PROP, 5), line([[x + 14, y], [x + 14, 0]], PROP, 5), line([[x - 16, y], [x - 20, y - 48]], PROP, 5));
      box.push([x - 22, y - 50], [x + 18, 0]); }
    if (p === 'table' || p === 'counter') { const hx = Math.max(f.armR[2][0], f.armL[2][0]), y = Math.min(f.armR[2][1], f.armL[2][1]) + 4;
      out.push(line([[hx - 8, y], [hx + 46, y]], PROP, 7), line([[hx + 40, y], [hx + 40, 0]], PROP, 5), line([[hx, y], [hx, 0]], PROP, 5));
      box.push([hx - 8, y - 4], [hx + 50, 0]); }
    if (p === 'mat') { const xs = points(f).map(q => q[0]); out.push(`<rect x="${Math.min(...xs) - 12}" y="-2" width="${Math.max(...xs) - Math.min(...xs) + 24}" height="5" rx="2" fill="#ffd2bd"/>`); }
  }
  return { svg: out.join(''), box };
}

/** An exercise's drawing: its pose, maybe its start position (ghost) and props, as an SVG document. */
export function figure({ pose: main, from = null, anchor = 'feet', props: list = [] }) {
  const f = place(main, anchor), g = from ? place(from, anchor) : null;
  const pr = props(f, list);
  const all = [...points(f), ...(g ? points(g) : []), ...pr.box];
  let x0 = Math.min(...all.map(q => q[0])) - 14, x1 = Math.max(...all.map(q => q[0])) + 14, y0 = Math.min(...all.map(q => q[1])) - 14, y1 = 12;
  // At least 4:3, the figure centred.
  let w = x1 - x0, h = y1 - y0;
  if (w < h * 4 / 3) { const d = h * 4 / 3 - w; x0 -= d / 2; w += d; } else if (h < w * 0.6) { const d = w * 0.6 - h; y0 -= d; h += d; }
  const vb = [x0, y0, w, h].map(n => n.toFixed(1)).join(' ');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${Math.round(w * 2)}" height="${Math.round(h * 2)}">`
    + `<rect x="${x0.toFixed(1)}" y="${y0.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="10" fill="${BG}"/>`
    + `<line x1="${x0.toFixed(1)}" y1="0" x2="${(x0 + w).toFixed(1)}" y2="0" stroke="${PROP}" stroke-width="2"/>`
    + pr.svg + (g ? person(g, true) : '') + person(f, false) + '</svg>';
}
