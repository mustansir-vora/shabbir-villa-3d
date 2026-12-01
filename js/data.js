// ─────────────────────────────────────────────────────────────────────────────
// SHABBIR VILLA — site data
// World units are METRES.  +X = east, +Z = south (map "down"), +Y = up.
// Everything here was estimated from the annotated Google-Maps screenshot
// (scale bar: 20 m ≈ 218 px ⇒ 10.9 px/m) plus the photos and walkthrough video.
// Every number is editable in the app (Calibrate tab) — see README.
// ─────────────────────────────────────────────────────────────────────────────

export const DATA_VERSION = 4;   // bump when default positions change so stale autosaves are ignored

export const SITE = {
  name: 'Shabbir Villa',
  lat: 19.986583, lon: 72.733833, tz: 5.5,           // sun maths (Palghar district, Maharashtra)
  // Plot boundary (red line on the map), clockwise on the map: A(NW) → B(NE, road corner) → C(SE, road corner) → N(notch) → D(SW)
  plot: [[-21.2, -21.3], [21.9, -2.4], [5.8, 16.6], [-12.5, 9.2], [-26.7, 8.2]],
  // Which boundary edge carries what (edge i runs plot[i] → plot[i+1]).
  // `len` in metres from the start of the edge, or 'rest' for whatever is left.
  edges: [
    { name: 'North boundary (neighbour hoarding)', parts: [
      { type: 'net',  len: 11,    h: 2.5 },
      { type: 'tin',  len: 'rest', h: 3.0 },
      { type: 'wall', len: 6.5,   h: 2.1 } ] },
    { name: 'Road frontage (College Rd)', parts: [
      { type: 'wallplaque', len: 7.0, h: 2.1 },
      { type: 'pedgate',    len: 1.15 },
      { type: 'pillar',     len: 0.5 },
      { type: 'gate',       len: 3.7 },
      { type: 'pillar',     len: 0.5 },
      { type: 'ivywall',    len: 'rest', h: 2.1 } ] },
    { name: 'South boundary (east)', parts: [{ type: 'wall', len: 'rest', h: 2.2 }] },
    { name: 'South boundary (west)', parts: [{ type: 'wall', len: 'rest', h: 2.2 }] },
    { name: 'West boundary',         parts: [{ type: 'wall', len: 'rest', h: 2.4 }] },
  ],
  roadWidth: 7.0,
  house: { x: -9.0, z: -12.2, rotDeg: -4.6 },   // front-wall / north-end corner of the carport, rotation about Y
};

// Ground classes (index = splat layer)
export const GROUND = [
  { id: 'lawn',   label: 'Mown lawn',        tex: 'grass_lawn',  scale: 3.4, color: '#7a9a45' },
  { id: 'weedy',  label: 'Wild grass / weeds', tex: 'grass_weedy', scale: 3.8, color: '#5f7d3a' },
  { id: 'dirt',   label: 'Bare earth',       tex: 'dirt',        scale: 3.8, color: '#a38b68' },
  { id: 'gravel', label: 'Gravel',           tex: '#gravel',     scale: 2.0, color: '#b5ab9a' },
  { id: 'paver',  label: 'Stone slabs',      tex: 'paver',       scale: 2.4, color: '#a5a08f' },
  { id: 'litter', label: 'Leaf litter / mulch', tex: 'litter',   scale: 2.2, color: '#6d4a35' },
  { id: 'conc',   label: 'Concrete',         tex: 'concrete',    scale: 3.5, color: '#9b9588' },
  { id: 'soil',   label: 'Planting bed soil', tex: '#soil',      scale: 1.6, color: '#3e2c20' },
];

// Base (existing-condition) ground painting, applied before the user's own edits.
// k: 'fill' whole map | 'poly' | 'stroke' (centreline with radius)
const R = (x, z) => [x, z];
export const BASE_GROUND = [
  { k: 'fill', l: 1 },
  // long lawn in front of the house is somewhat drier / mown by hand
  { k: 'poly', l: 0, pts: [R(-8, -6), R(14, 2), R(14, 14), R(-6, 11), R(-9, 4)] },
  // leaf-litter under the back trees
  { k: 'poly', l: 5, soft: 2.5, pts: [R(-25, -16), R(-17, -18), R(-14, -2), R(-17, 8), R(-25, 7)] },
  { k: 'poly', l: 5, soft: 2.0, pts: [R(2, -10), R(10, -8), R(13, -2), R(9, 0), R(3, -4)] },
  // road outside the gate (concrete) — a wide band along the frontage
  { k: 'poly', l: 6, soft: .5, pts: [R(26, -16), R(48, 8), R(34, 34), R(2, 30), R(12, 18), R(21, 9), R(24.5, 1)] },
  // gate apron + sandy verge
  { k: 'poly', l: 2, soft: 1.2, pts: [R(19, 6.5), R(15.3, 11), R(14, 8), R(14, 2)] },
  // driveway – two tyre ruts + earth between (soft stroke)
  { k: 'stroke', l: 2, r: 1.55, pts: [R(17.5, 5.6), R(12, 2.6), R(6, -0.8), R(0.5, -3.8), R(-5, -6.4), R(-8.5, -7.6)] },
  // carport floor – diamond-patterned stone (reads as stone slab)
  { k: 'poly', l: 4, soft: .15, pts: [R(-9.2, -12.7), R(-1.8, -11.9), R(-1.5, -6.4), R(-9.3, -6.2)] },
  // stone slab pathway & plinth around the house (south & west)
  { k: 'poly', l: 4, soft: .2, pts: [R(-19.6, -14), R(-17.2, -14.2), R(-17.6, 8.6), R(-8.0, 9.2), R(-7.4, 7.2), R(-19.7, 7)] },
  { k: 'poly', l: 4, soft: .2, pts: [R(-9.0, 7.4), R(-7.3, 7.6), R(-7.8, 9.6), R(-9.4, 9.4)] },
  { k: 'poly', l: 4, soft: .2, pts: [R(-8.2, -6.2), R(-6.7, -6.0), R(-6.6, 7.3), R(-8.0, 7.3)] },   // front plinth
  // stone-edged palm bed (south-east)
  { k: 'poly', l: 7, soft: 0.6, pts: [R(-6.5, 10), R(0, 9.2), R(9.5, 8.4), R(9.5, 13.4), R(2, 14.6), R(-5, 13)] },
  // earth strip under the tin fence & general bare patches
  { k: 'stroke', l: 2, r: 1.1, pts: [R(14, -4.5), R(5, -8.2), R(-3, -11.7)] },
  { k: 'poly', l: 2, soft: 1.5, pts: [R(-16, -19), R(-9, -17), R(-8, -13.5), R(-17, -14)] },
  // the area behind the carport where the bird feeder stands
  { k: 'poly', l: 4, soft: .3, pts: [R(-15, -14), R(-11, -13.6), R(-11, -8.5), R(-15, -8.5)] },
];

// ─────────────────────────────────────────────────────────────────────────────
// Existing items (everything the model starts with). All can be moved/deleted.
// t = catalog type, x/z in metres, r = yaw degrees, s = scale, seed = variation
// ─────────────────────────────────────────────────────────────────────────────
let _id = 0;
const E = (t, x, z, o = {}) => ({ id: 'e' + (++_id), t, x, z, r: 0, s: 1, seed: (_id * 7919) % 1000, existing: true, ...o });

export const EXISTING_ITEMS = [
  // ── gate zone ──
  E('raintree', 12.6, -4.6, { s: .72, r: 20 }),
  E('gulmohar', 8.4, -8.6, { s: 1.0, r: 200 }),
  E('plumeria', 5.0, -8.6, { s: 1.1 }),
  E('plumeria', 11.3, -5.6, { s: 0.9 }),
  E('plumeria', -0.6, -10.4, { s: 0.95 }),
  E('ixora', 0.6, -9.4, { s: 0.9 }), E('ixora', -2.6, -10.2, { s: 0.8 }), E('ixora', 3.6, -8.2, { s: 0.7 }),
  E('shrub', 8.2, -6.4, { s: 1.0 }), E('shrub', -5.5, -11.4, { s: 1.1 }), E('shrub', 12.5, -4.0, { s: 0.8 }),
  E('brick_stack', 5.9, -6.2, { r: 24, len: 3.2, ht: 1.3 }),
  E('brick_stack', -1.1, 3.8, { r: -4, len: 3.8, ht: 1.35 }),
  E('bicycle', 9.2, 5.0, { r: 100 }),
  // ── front lawn ──
  E('topiary', 3.4, 4.2, { s: 1.0 }),
  E('thuja', -6.0, 2.6, { s: 1.15 }),
  E('thuja', -6.6, 10.8, { s: 0.8 }),
  E('lamp_post', -6.2, 0.5),
  // ── south-east palm bed ──
  E('raised_bed', 2.2, 11.4, { r: -9, w: 12.5, d: 4.6 }),
  E('coconut', 4.8, 12.4, { s: 1.0, lean: 13, leanAz: -30 }),
  E('coconut', -1.4, 12.6, { s: 1.15, lean: 9, leanAz: 10 }),
  E('areca', -4.4, 12.0, { s: 1.0 }), E('areca', 8.0, 12.6, { s: 0.9 }), E('areca', 1.8, 13.4, { s: 1.15 }),
  E('agave', 7.0, 8.9, { s: 0.9 }), E('agave', 3.6, 8.6, { s: 0.75 }),
  E('ixora', 0.2, 9.8, { s: 1.0 }), E('ixora', 5.4, 9.2, { s: 0.85 }),
  E('bougainvillea', -6.8, 11.0, { s: 1.1 }),
  E('water_drum', -3.4, 8.2, { s: 1.0 }),
  // ── carport ──
  E('car', -5.2, -9.0, { r: 3 }),
  E('motorbike', -1.8, -7.3, { r: -80 }), E('motorbike', -1.9, -9.6, { r: -95, color: 'scooter' }),
  E('bench_colored', -3.5, -5.6, { r: 90 }),
  E('bench_colored', -8.9, 8.0, { r: 0, s: 0.95 }),
  E('cabinet', -11.8, -12.6, { r: 4 }),
  E('pot_plants', -1.0, -12.2, { r: 20, n: 7 }),
  E('birdhouse', -13.6, -9.6),
  // ── side & rear (west) garden ──
  E('water_tank', -17.5, -3.2, { s: 1.0 }),
  E('water_tank', -19.0, 6.6, { s: 0.75 }),
  E('rubble', -17.2, -2.0),
  E('gas_cylinder', -17.7, 2.4), E('gas_cylinder', -16.9, 6.8, { s: 0.9 }),
  E('mango', -13.0, 4.6, { s: 0.5, seed: 41 }),
  E('raintree', -21.8, -5.4, { s: 1.0, r: 100 }),
  E('karanj', -23.6, 1.8, { s: 1.0 }),
  E('banana', -20.6, -9.4, { s: 1.0 }), E('banana', -22.2, -10.8, { s: 0.85 }), E('banana', -19.8, -11.4, { s: 0.9 }),
  E('curry_tree', -22.4, 4.6, { s: 1.0 }), E('curry_tree', -19.4, -8.8, { s: 0.7 }),
  E('areca', -24.2, 5.8, { s: 1.1 }), E('areca', -25.0, -2.0, { s: 1.0 }), E('areca', -22.8, -16.5, { s: 1.1 }),
  E('coconut', -24.4, -6.4, { s: 1.1, lean: 11, leanAz: 60 }), E('coconut', -23.2, -13.8, { s: 1.0, lean: 8, leanAz: 90 }),
  E('coconut', -17.4, 11.5, { s: 1.05, lean: 10, leanAz: 160 }),
  E('guava', -11.4, 2.0, { s: 0.8 }),
  E('shrub', -18.8, 8.8, { s: 0.9 }), E('shrub', -14.0, 7.8, { s: 0.8 }),
  E('woodpile', -22.2, 7.8), E('woodpile', -13.2, -17.0, { r: 8 }),
  // ── stuff over the back/north wall ──
  E('banana', -15.2, -14.8, { s: 0.9 }), E('curry_tree', -12.0, -16.6, { s: 0.8 }),
];

// Photo viewpoints (used for "compare with photo")
export const VIEWPOINTS = [
  { id: 'overview',  label: 'Aerial overview', pos: [24, 34, 34], target: [-6, 0, -2], fov: 45 },
  { id: 'top',       label: 'Top plan',        pos: [-3, 78, 0.1], target: [-3, 0, 0], fov: 38 },
  { id: 'p0287', label: '📷 Gate looking in', photo: 'IMG_0287', pos: [16.1, 1.45, 6.1], target: [-9.8, -1.2, -3.0], fov: 90 },
  { id: 'p0289', label: '📷 House front',     photo: 'IMG_0289', pos: [-1.8, 1.5, -1.6], target: [-9.8, 2.2, -2.2], fov: 90 },
  { id: 'p0290', label: '📷 Gate from road',  photo: 'IMG_0290', pos: [22.8, 1.6, 12.2], target: [15, 1.6, 5.5], fov: 90 },
  { id: 'p0292', label: '📷 Lawn to gate',    photo: 'IMG_0292', pos: [-1.5, 1.5, -2.5], target: [16, 1.4, 4.5], fov: 90 },
  { id: 'p0293', label: '📷 Palm bed',        photo: 'IMG_0293', pos: [6.4, 1.6, 4.4], target: [-3.5, 4, 12.5], fov: 90 },
  { id: 'p0295', label: '📷 Carport',         photo: 'IMG_0295', pos: [-1.5, 1.5, -9.6], target: [-10, 1.6, -10.4], fov: 90 },
  { id: 'p0296', label: '📷 Back path',       photo: 'IMG_0296', pos: [-18.4, 1.6, -9.2], target: [-17.6, 1.7, 8], fov: 90 },
  { id: 'p0298', label: '📷 Back garden',     photo: 'IMG_0298', pos: [-23.8, 1.6, 2.8], target: [-12, 2.8, -2.5], fov: 90 },
  { id: 'walk',      label: 'Start walk at gate', pos: [15.6, 1.65, 5.0], target: [-8, 1.7, -6.5], fov: 70 },
];
