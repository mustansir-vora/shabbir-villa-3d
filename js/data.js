// ─────────────────────────────────────────────────────────────────────────────
// SHABBIR VILLA — site data
// World units are METRES.  +X = east, +Z = south (map "down"), +Y = up.
//
// The layout comes from the owner's hand-measured sketch (ft / m) — see README "Measurements used":
//   back boundary 23 m + 18.5 ft · north (driveway) boundary 48 m · road frontage 21 m · south boundary 136 ft
//   house: 37.5 ft wide at the front, 44 ft at the back, 36.5 ft / 11 m deep; 18.5 ft side yard (south)
//   parking strip 7 m × 14 m; concrete (PCC) rear platform 37.5 ft (south end) / 19.5 ft (north end) from the back wall.
// Angles between the boundaries come from the satellite map (the sketch gives lengths, not angles);
// the house rotation computed from the sketch (−6.7°) agrees with the satellite roof outline (−4.6°).
// ─────────────────────────────────────────────────────────────────────────────

export const DATA_VERSION = 5;   // bump when default positions change so stale autosaves are ignored
const D2R = Math.PI / 180;

export const SITE = {
  name: 'Shabbir Villa',
  lat: 19.986583, lon: 72.733833, tz: 5.5,
  // Plot boundary, clockwise on the map: A (NW back corner) → B (NE, road corner) → C (SE, road corner) → D (SW back corner)
  plot: [[-16.03, -20.34], [27.92, -1.05], [14.34, 14.97], [-26.23, 6.42]],
  // Edge i runs plot[i] → plot[i+1].  `len` = metres from the start of the edge, or 'rest'.
  edges: [
    { name: 'North boundary (driveway side)', parts: [
      { type: 'net',  len: 24,      h: 2.5 },
      { type: 'tin',  len: 'rest',  h: 3.0 },
      { type: 'wall', len: 6.5,     h: 2.1 } ] },
    { name: 'Road frontage (College Rd)', parts: [
      { type: 'wallplaque', len: 7.0, h: 2.1 },
      { type: 'pedgate',    len: 1.15 },
      { type: 'pillar',     len: 0.5 },
      { type: 'gate',       len: 3.7 },
      { type: 'pillar',     len: 0.5 },
      { type: 'ivywall',    len: 'rest', h: 2.1 } ] },
    { name: 'South boundary', parts: [{ type: 'wall', len: 'rest', h: 2.2 }] },
    { name: 'Back boundary',  parts: [{ type: 'wall', len: 'rest', h: 2.4 }] },
  ],
  // House frame: origin = north-front corner of the main walls, rotation about Y.
  // Local +X points out of the front (toward the road), local +Z points south.
  house: { x: 1.84, z: -5.34, rotDeg: -6.72 },
};

// House dimensions (metres) — from the sketch
export const HOUSE = {
  frontW: 11.43,      // 37.5 ft  (front)
  backW: 13.41,       // 44 ft    (back)
  depth: 11.13,       // 36.5 ft  (north wall; the south wall is ~11.3 m because it is slanted)
  platform: 3.7,      // concrete platform behind the house
  frontPlinth: 1.2,   // concrete strip in front
  stripW: 7.0,        // parking strip width (PCC)
  stripLen: 14.0,
};

// ── helpers for placing things relative to the house / the boundary ──────────────────────────
export function H(X, Z) {                     // house-local → world
  const a = SITE.house.rotDeg * D2R;
  return [SITE.house.x + X * Math.cos(a) + Z * Math.sin(a), SITE.house.z - X * Math.sin(a) + Z * Math.cos(a)];
}
export const RH = deg => deg + SITE.house.rotDeg;          // rotation relative to the house
const cx = SITE.plot.reduce((s, p) => s + p[0], 0) / SITE.plot.length, cz = SITE.plot.reduce((s, p) => s + p[1], 0) / SITE.plot.length;
export function edgeFrame(i) {
  const A = SITE.plot[i], B = SITE.plot[(i + 1) % SITE.plot.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
  let n = [-u[1], u[0]]; if ((cx - A[0]) * n[0] + (cz - A[1]) * n[1] < 0) n = [-n[0], -n[1]];       // inward
  return { A, B, L, u, n, yaw: Math.atan2(-u[1], u[0]) / D2R };
}
export function P(i, s, off = 0) {            // s metres along edge i from its start, `off` metres inside
  const f = edgeFrame(i); return [f.A[0] + f.u[0] * s + f.n[0] * off, f.A[1] + f.u[1] * s + f.n[1] * off];
}
export const RE = (i, deg = 0) => edgeFrame(i).yaw + deg;  // rotation along edge i

// Ground classes (index = splat layer)
export const GROUND = [
  { id: 'lawn',   label: 'Mown lawn',        tex: 'grass_lawn',  scale: 3.0, color: '#7a9a45' },
  { id: 'weedy',  label: 'Wild grass / weeds', tex: 'grass_weedy', scale: 3.4, color: '#5f7d3a' },
  { id: 'dirt',   label: 'Bare earth',       tex: 'dirt',        scale: 3.4, color: '#a38b68' },
  { id: 'gravel', label: 'Gravel',           tex: '#gravel',     scale: 2.0, color: '#b5ab9a' },
  { id: 'paver',  label: 'Stone slabs',      tex: 'paver',       scale: 2.4, color: '#a5a08f' },
  { id: 'litter', label: 'Leaf litter / mulch', tex: 'litter',   scale: 2.2, color: '#6d4a35' },
  { id: 'conc',   label: 'Concrete (PCC)',   tex: 'concrete',    scale: 3.5, color: '#9b9588' },
  { id: 'soil',   label: 'Planting bed soil', tex: '#soil',      scale: 1.6, color: '#3e2c20' },
];

// Base (existing-condition) ground painting, applied before the user's own edits.
const hp = (...pts) => pts.map(p => H(p[0], p[1]));
const hw = HOUSE;
export const BASE_GROUND = [
  { k: 'fill', l: 1 },
  // hand-mown front lawn
  { k: 'poly', l: 0, soft: 2.0, pts: hp([3, 1.5], [24, -1], [26, 14], [3, 12]) },
  // leaf litter under the back trees
  { k: 'poly', l: 5, soft: 2.0, pts: hp([-15.5, -9], [-24, -9], [-24, 5], [-15.5, 5]) },
  { k: 'poly', l: 5, soft: 2.0, pts: hp([-15.5, 7], [-22, 7], [-22, 18], [-15.5, 18]) },
  { k: 'poly', l: 5, soft: 1.5, pts: [P(0, 29, 1), P(0, 40, 1), P(0, 40, 6), P(0, 29, 6)] },
  // driveway: earth with two ruts, from the gate to the carport
  { k: 'stroke', l: 2, r: 1.6, pts: [P(1, 10.5, -1.2), P(1, 10.5, 2.2), P(0, 36, 3.4), P(0, 27, 3.2), H(4, -3.6)] },
  // concrete (PCC) parking strip & rear platform, stone floors under the carport and around the house
  { k: 'poly', l: 6, soft: .12, pts: hp([-8.8, -hw.stripW], [-8.8, 0.1], [-hw.depth - hw.platform, 0.1], [-hw.depth - hw.platform, -hw.stripW]) },
  { k: 'poly', l: 4, soft: .12, pts: hp([1.0, -6.0], [1.0, 0.1], [-8.8, 0.1], [-8.8, -6.0]) },
  { k: 'poly', l: 6, soft: .12, pts: hp([-hw.depth, 0.1], [-hw.depth - hw.platform, 0.1], [-hw.depth - hw.platform, hw.backW + 1.6], [-hw.depth, hw.backW + 1.6]) },
  { k: 'poly', l: 4, soft: .12, pts: hp([0, 0.1], [hw.frontPlinth, 0.1], [hw.frontPlinth, hw.frontW + .3], [0, hw.frontW + .3]) },
  { k: 'poly', l: 4, soft: .12, pts: hp([0, hw.frontW], [hw.frontPlinth, hw.frontW + .3], [-hw.depth, hw.backW + 2.0], [-hw.depth, hw.backW]) },
  // the raised bed beside the gate (left as you walk in): planting soil
  { k: 'poly', l: 7, soft: .35, pts: [P(1, 13.0, 0.4), P(1, 19.4, 0.4), P(1, 19.4, 2.8), P(1, 13.0, 2.8)] },
  // bare earth strip under the north hoarding & small bare patches
  { k: 'stroke', l: 2, r: 1.0, pts: [P(0, 44, 1.2), P(0, 36, 1.4), P(0, 30, 1.6)] },
  { k: 'poly', l: 2, soft: 1.5, pts: hp([-14, -8.5], [-12, -8.5], [-12, -2], [-14, -2]) },
];

// ─────────────────────────────────────────────────────────────────────────────
// Existing items (everything the model starts with).
// t = catalog type, x/z in metres, r = yaw degrees, s = scale, seed = variation
// ─────────────────────────────────────────────────────────────────────────────
let _id = 0;
const E = (t, pos, o = {}) => ({ id: 'e' + (++_id), t, x: +pos[0].toFixed(2), z: +pos[1].toFixed(2), r: 0, s: 1, seed: (_id * 7919) % 1000, existing: true, ...o });

export const EXISTING_ITEMS = [
  // ── the raised, stone-edged flower bed just inside the gate, on the left ──
  E('raised_bed', P(1, 16.2, 1.6), { r: RE(1), w: 6.4, d: 2.4 }),
  E('bougainvillea', P(1, 14.2, 2.2), { s: 0.95 }),
  E('hibiscus', P(1, 17.7, 2.0), { s: 0.8 }),
  E('ixora', P(1, 13.6, 1.0), { s: 0.7 }), E('ixora', P(1, 15.4, 0.9), { s: 0.75 }), E('ixora', P(1, 18.6, 1.1), { s: 0.7 }),
  E('agave', P(1, 16.5, 1.3), { s: 0.8 }), E('agave', P(1, 13.2, 2.0), { s: 0.7 }),
  E('flower_bed', P(1, 14.8, 1.55), { s: 0.55, color: 'pink' }), E('flower_bed', P(1, 17.0, 1.25), { s: 0.5, color: 'red' }), E('flower_bed', P(1, 15.9, 2.1), { s: 0.5, color: 'orange' }),
  E('plumeria', P(1, 19.4, 1.9), { s: 0.8 }),
  E('bicycle', P(1, 15.0, 3.4), { r: RE(1, 8) }),
  // ── palms in the south-east corner behind the bed ──
  E('coconut', P(1, 19.6, 4.6), { s: 1.0, lean: 12, leanAz: -135 }),
  E('coconut', P(2, 4.4, 3.2), { s: 1.12, lean: 9, leanAz: -80 }),
  E('areca', P(1, 20.1, 1.6), { s: 1.0 }), E('areca', P(2, 2.4, 2.0), { s: 1.1 }), E('areca', P(2, 7.8, 2.2), { s: 0.9 }),
  E('bougainvillea', P(2, 11.5, 2.0), { s: 1.0 }),
  E('water_drum', P(2, 16.5, 5.6)),
  // ── north (driveway) side, along the hoarding ──
  E('raintree', P(1, 5.2, 3.4), { s: 0.55, r: 20 }),
  E('gulmohar', P(0, 42.8, 2.6), { s: 0.72, r: 200 }),
  E('plumeria', P(0, 40.8, 1.9), { s: 1.1 }), E('plumeria', P(0, 35.4, 2.1), { s: 0.9 }), E('plumeria', P(0, 28.6, 2.0), { s: 0.95 }),
  E('ixora', P(0, 31.0, 1.3), { s: 0.9 }), E('ixora', P(0, 29.6, 1.4), { s: 0.8 }), E('ixora', P(0, 38.0, 1.3), { s: 0.7 }),
  E('shrub', P(0, 37.6, 1.5)), E('shrub', P(0, 25.6, 1.5), { s: 1.1 }), E('shrub', P(0, 45.6, 1.6), { s: 0.8 }),
  E('brick_stack', P(0, 33.6, 1.5), { r: RE(0, 4), len: 3.2, ht: 1.3 }),
  // ── front lawn ──
  E('brick_stack', H(5.2, 9.9), { r: RH(-3), len: 3.8, ht: 1.35 }),
  E('topiary', H(12.5, 9.0)),
  E('thuja', H(1.5, 5.8), { s: 1.15 }), E('thuja', H(1.3, 3.4), { s: 0.55 }),
  E('lamp_post', H(1.9, 10.0)),
  // ── carport & parking strip ──
  E('car', H(-5.0, -3.8), { r: RH(0) }),
  E('motorbike', H(-0.8, -4.7), { r: RH(-75) }), E('motorbike', H(-1.3, -5.6), { r: RH(-105), color: 'scooter' }),
  E('bench_colored', H(-1.6, -0.55), { r: RH(90) }), E('bench_colored', H(-3.6, -5.5), { r: RH(90), s: 0.95 }),
  E('pot_plants', H(-1.0, -5.9), { r: RH(0), n: 7 }),
  E('cabinet', H(-11.0, -5.2), { r: RH(0) }),
  E('birdhouse', H(-13.4, -5.6)),
  // ── rear concrete platform ──
  E('water_tank', H(-12.3, 2.6)),
  E('gas_cylinder', H(-12.4, 5.2)), E('gas_cylinder', H(-12.0, 12.2), { s: 0.9 }),
  E('rubble', H(-12.3, 6.6)),
  E('bench_colored', H(-12.9, 9.8), { r: RH(-90), s: 0.95 }),
  E('water_tank', H(-13.2, 11.8), { s: 0.75 }),
  // ── back garden ──
  E('karanj', P(3, 12.5, 3.4), { s: 1.05 }),
  E('raintree', P(3, 20.4, 4.2), { s: 0.95, r: 100 }),
  E('mango', P(3, 15.6, 6.0), { s: 0.55, seed: 41 }),
  E('guava', P(3, 8.2, 7.2), { s: 0.8 }),
  E('curry_tree', P(3, 5.0, 3.8)), E('curry_tree', P(3, 17.8, 6.2), { s: 0.7 }), E('curry_tree', P(3, 10.6, 6.6), { s: 0.8 }),
  E('banana', P(3, 24.0, 2.8)), E('banana', P(3, 26.1, 2.2), { s: 0.85 }), E('banana', P(3, 22.6, 4.2), { s: 0.9 }),
  E('areca', P(3, 2.4, 1.6), { s: 1.1 }), E('areca', P(3, 14.6, 1.5)), E('areca', P(3, 26.6, 1.8), { s: 1.1 }),
  E('coconut', P(3, 6.6, 1.5), { s: 1.1, lean: 11, leanAz: 8 }), E('coconut', P(3, 17.6, 1.6), { s: 1.0, lean: 9, leanAz: 12 }), E('coconut', P(3, 23.2, 1.5), { s: 1.0, lean: 8, leanAz: 10 }),
  E('shrub', P(3, 3.4, 8.2), { s: 0.9 }), E('shrub', P(3, 19.2, 4.8), { s: 0.8 }),
  E('woodpile', P(3, 24.6, 1.2), { r: RE(3) }), E('woodpile', P(3, 3.0, 1.2), { r: RE(3) }),
  // ── south yard ──
  E('areca', P(2, 37.6, 1.5), { s: 1.0 }), E('shrub', P(2, 15.0, 3.8), { s: 1.1 }), E('shrub', P(2, 12.0, 4.2)),
];

// ─────────────────────────────────────────────────────────────────────────────
// Camera viewpoints. Photo ones (📷) approximate where each photo was taken (ultra-wide lens, ~90° vertical FOV).
// ─────────────────────────────────────────────────────────────────────────────
const at = (xz, y) => [xz[0], y, xz[1]];          // [x,z] + height → [x,y,z]
const gateIn = P(1, 10.5, 0.9);
export const EYE_HEIGHT = 1.66;     // 5 ft 10 in person: 1.778 m tall → eyes ≈ 12 cm below the top of the head
export const VIEWPOINTS = [
  { id: 'overview',  label: 'Aerial overview', pos: [36, 30, 34], target: [0, 0, -2], fov: 45 },
  { id: 'top',       label: 'Top plan',        pos: [0, 80, 0.1], target: [0, 0, 0], fov: 38 },
  { id: 'p0287', label: '📷 Gate looking in', photo: 'IMG_0287', pos: at(gateIn, 1.45), target: [1.2, -0.5, -2.5], fov: 90 },
  { id: 'p0289', label: '📷 House front',     photo: 'IMG_0289', pos: at(H(9.0, 3.2), 1.5), target: at(H(0, 4.5), 2.2), fov: 90 },
  { id: 'p0290', label: '📷 Gate from road',  photo: 'IMG_0290', pos: at(P(1, 11.2, -3.2), 1.55), target: at(P(1, 11.0, 4), 1.6), fov: 90 },
  { id: 'p0293', label: '📷 Palm bed',        photo: 'IMG_0293', pos: at(H(8.5, 3.5), 1.6), target: at(P(2, 6, 2), 3.5), fov: 90 },
  { id: 'p0295', label: '📷 Carport',         photo: 'IMG_0295', pos: at(H(0.2, -4.4), 1.5), target: at(H(-9, -4.0), 1.6), fov: 90 },
  { id: 'p0298', label: '📷 Back garden',     photo: 'IMG_0298', pos: at(H(-20.5, 5.0), 1.6), target: at(H(-9, 4.5), 2.8), fov: 90 },
  { id: 'walk',      label: 'Start walkthrough at gate', pos: at(P(1, 10.5, 1.4), EYE_HEIGHT), target: at(H(0, 1), EYE_HEIGHT), fov: 70 },
];

// ─────────────────────────────────────────────────────────────────────────────
// Guided walkthrough: the camera glides at walking pace along this path at eye height.
// p = [x,z] on the ground, look = [x,y,z] point of interest, cap = on-screen caption
// ─────────────────────────────────────────────────────────────────────────────
export const TOUR = [
  { p: P(1, 10.5, 1.8),  look: at(H(-2, 3.0), 1.9),        cap: 'Through the main gate' },
  { p: P(0, 37, 4.7),    look: at(H(0, 4.5), 2.6),         cap: 'Up the driveway' },
  { p: P(0, 27, 5.0),    look: at(H(0, 5.5), 2.6),         cap: 'The villa comes into view' },
  { p: H(8.0, -1.2),     look: at(H(-6, -2.6), 1.4),       cap: 'The carport and parking strip' },
  { p: H(4.6, 1.8),      look: at(H(0, 3.2), 2.0),         cap: 'Front door, verandah and balcony above' },
  { p: H(7.0, 6.6),      look: at(H(0, 6.0), 3.4),         cap: 'The front of the house' },
  { p: H(8.5, 11.0),     look: at(H(0, 10.5), 2.4),        cap: 'Along the front lawn' },
  { p: P(1, 12.0, 8.6),  look: at(P(1, 16.4, 1.6), 0.7),   cap: 'The raised flower bed beside the gate' },
  { p: P(2, 9.0, 3.6),   look: at(P(2, 20, 2.5), 2.2),     cap: 'Palms and the south boundary wall' },
  { p: P(2, 21.0, 2.1),  look: at(P(2, 33, 1.6), 2.0),     cap: 'The south side yard' },
  { p: P(2, 33.5, 1.5),  look: at(H(-13, 11), 1.8),        cap: 'Round to the back of the house' },
  { p: H(-14.2, 11.8),   look: at(H(-11.1, 6.5), 3.4),     cap: 'The rear concrete platform and verandah' },
  { p: H(-14.8, 6.0),    look: at(H(-11.1, 4.5), 4.2),     cap: 'The back of the house' },
  { p: H(-17.0, 6.2),    look: at(P(3, 12.5, 4.0), 3.0),   cap: 'The back garden' },
  { p: P(3, 13.0, 7.2),  look: at(P(3, 20.5, 4.2), 3.2),   cap: 'Karanj, rain tree and coconut palms' },
  { p: P(3, 20.0, 7.0),  look: at(P(3, 25.0, 2.8), 2.0),   cap: 'Banana and curry-leaf corner' },
  { p: H(-13.6, -2.0),   look: at(H(-8, -1.9), 1.6),       cap: 'Behind the carport' },
  { p: H(-8.8, -1.8),    look: at(H(2, -1.9), 1.7),        cap: 'Through the carport' },
  { p: H(-0.4, -1.9),    look: at(P(0, 30, 4.4), 1.6),     cap: 'Out onto the driveway' },
  { p: P(0, 30.0, 4.8),  look: at(P(1, 10.5, 0.8), 1.7),   cap: 'Back along the driveway' },
  { p: P(1, 10.5, 1.8),  look: at(H(0, 3.0), 2.4),         cap: 'Back at the gate' },
];
