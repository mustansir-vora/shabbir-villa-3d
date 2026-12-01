// What can be placed in the garden. `plant` types are built by plants.js, the rest by props.js.
export const CATEGORIES = ['Trees', 'Palms', 'Shrubs & flowers', 'Water & pools', 'Structures', 'Furniture & decor', 'Lighting', 'Existing items'];

const P = (label, min, max, step, def) => ({ label, min, max, step, def });

export const CATALOG = {
  // ── trees ──
  raintree:  { label: 'Rain tree',        cat: 'Trees', icon: '🌳', plant: true, note: 'Broad shade tree, ~11 m' },
  gulmohar:  { label: 'Gulmohar',         cat: 'Trees', icon: '🌳', plant: true, note: 'Flat-topped, ~8 m' },
  neem:      { label: 'Neem',             cat: 'Trees', icon: '🌳', plant: true, note: 'Dense shade, ~7 m' },
  mango:     { label: 'Mango',            cat: 'Trees', icon: '🥭', plant: true, note: 'Dome canopy, ~8 m' },
  jamun:     { label: 'Jamun',            cat: 'Trees', icon: '🌳', plant: true, note: 'Evergreen, ~8 m' },
  karanj:    { label: 'Karanj',           cat: 'Trees', icon: '🌳', plant: true, note: 'Glossy leaves, ~8 m' },
  ashoka:    { label: 'Ashoka (columnar)', cat: 'Trees', icon: '🌲', plant: true, note: 'Tall, narrow, 9 m' },
  guava:     { label: 'Guava',            cat: 'Trees', icon: '🍐', plant: true, note: 'Small fruit tree' },
  lemon:     { label: 'Lemon / citrus',   cat: 'Trees', icon: '🍋', plant: true, note: 'Small fruit tree' },
  curry_tree:{ label: 'Curry-leaf tree',  cat: 'Trees', icon: '🌿', plant: true, note: 'Kitchen-garden tree' },
  plumeria:  { label: 'Plumeria (champa)', cat: 'Trees', icon: '🌼', plant: true, note: 'Frangipani, ~3.5 m' },
  // ── palms ──
  coconut:   { label: 'Coconut palm',     cat: 'Palms', icon: '🌴', plant: true, note: 'Leaning, ~11 m', params: { lean: P('Lean (°)', 0, 25, 1, 10), leanAz: P('Lean direction (°)', -180, 180, 5, 0) } },
  royal_palm:{ label: 'Royal palm',       cat: 'Palms', icon: '🌴', plant: true, note: 'Straight, ~14 m' },
  areca:     { label: 'Areca palm cluster', cat: 'Palms', icon: '🌴', plant: true, note: 'Multi-stem, ~5 m' },
  banana:    { label: 'Banana plant',     cat: 'Palms', icon: '🍌', plant: true, note: '~3.5 m' },
  bamboo:    { label: 'Bamboo clump',     cat: 'Palms', icon: '🎋', plant: true, note: 'Screen, ~8 m' },
  // ── shrubs ──
  thuja:     { label: 'Thuja / cypress',  cat: 'Shrubs & flowers', icon: '🌲', plant: true, note: 'Conical, 2.5 m' },
  topiary:   { label: 'Clipped bush',     cat: 'Shrubs & flowers', icon: '🟢', plant: true, note: 'Boxwood-style ball' },
  shrub:     { label: 'Green shrub',      cat: 'Shrubs & flowers', icon: '🌿', plant: true, note: 'Foliage shrub' },
  ixora:     { label: 'Ixora (red)',      cat: 'Shrubs & flowers', icon: '🌺', plant: true, note: 'Flowering shrub' },
  hibiscus:  { label: 'Hibiscus',         cat: 'Shrubs & flowers', icon: '🌺', plant: true, note: 'Flowering shrub' },
  bougainvillea: { label: 'Bougainvillea', cat: 'Shrubs & flowers', icon: '💮', plant: true, note: 'Magenta, spreading' },
  agave:     { label: 'Agave / spiky',    cat: 'Shrubs & flowers', icon: '🪴', plant: true, note: 'Architectural' },
  flower_bed:{ label: 'Flower patch',     cat: 'Shrubs & flowers', icon: '🌸', plant: true, note: 'Seasonal colour', params: { color: { label: 'Colour', options: ['pink', 'red', 'orange', 'white', 'yellow', 'magenta'], def: 'pink' } } },
  grass_clump:{ label: 'Ornamental grass', cat: 'Shrubs & flowers', icon: '🌾', plant: true, note: 'Tall tuft' },
  planter_box:{ label: 'Planter box',     cat: 'Shrubs & flowers', icon: '🪴', params: { w: P('Length (m)', .8, 5, .1, 1.6) } },
  raised_bed:{ label: 'Stone-edged bed',  cat: 'Shrubs & flowers', icon: '🪨', params: { w: P('Width (m)', 1, 20, .25, 6), d: P('Depth (m)', 1, 12, .25, 3) } },
  hedge_row: { label: 'Hedge',            cat: 'Shrubs & flowers', icon: '🟩', params: { len: P('Length (m)', 1, 20, .25, 4), h: P('Height (m)', .4, 3, .1, 1) } },
  arch:      { label: 'Flower arch',      cat: 'Shrubs & flowers', icon: '⛩️', note: 'With bougainvillea' },
  // ── water ──
  pond:      { label: 'Pond',             cat: 'Water & pools', icon: '💧', params: { w: P('Width (m)', 1.5, 12, .25, 3.6), d: P('Depth (m)', 1.2, 10, .25, 2.6) } },
  pool:      { label: 'Swimming pool',    cat: 'Water & pools', icon: '🏊', params: { w: P('Length (m)', 3, 14, .5, 6), d: P('Width (m)', 2, 8, .5, 3) } },
  fountain:  { label: 'Fountain',         cat: 'Water & pools', icon: '⛲' },
  // ── structures ──
  pergola:   { label: 'Pergola',          cat: 'Structures', icon: '🏛️', params: { w: P('Width (m)', 2, 10, .2, 3.6), d: P('Depth (m)', 2, 10, .2, 3.6), h: P('Height (m)', 2.2, 3.5, .1, 2.7) } },
  gazebo:    { label: 'Gazebo',           cat: 'Structures', icon: '🛖', params: { w: P('Diameter (m)', 2.5, 7, .25, 3.6) } },
  deck:      { label: 'Timber deck',      cat: 'Structures', icon: '🟫', params: { w: P('Width (m)', 1.5, 12, .25, 4), d: P('Depth (m)', 1.5, 10, .25, 3) } },
  shed:      { label: 'Garden shed',      cat: 'Structures', icon: '🏠', params: { w: P('Width (m)', 1.5, 5, .1, 2.4), d: P('Depth (m)', 1.5, 5, .1, 2) } },
  wall_segment: { label: 'Low wall',      cat: 'Structures', icon: '🧱', params: { len: P('Length (m)', .5, 20, .25, 3), h: P('Height (m)', .3, 2, .1, .9) } },
  fence_panel:  { label: 'Fence panel',   cat: 'Structures', icon: '🪵', params: { len: P('Length (m)', 1, 10, .2, 2.4) } },
  stepping_stones: { label: 'Stepping stones', cat: 'Structures', icon: '⚪', params: { n: P('Count', 2, 20, 1, 6) } },
  // ── furniture ──
  table_set: { label: 'Table & chairs',   cat: 'Furniture & decor', icon: '🪑', note: 'With parasol' },
  bench_wood:{ label: 'Garden bench',     cat: 'Furniture & decor', icon: '🪑' },
  swing:     { label: 'Swing',            cat: 'Furniture & decor', icon: '🎠' },
  fire_pit:  { label: 'Fire pit',         cat: 'Furniture & decor', icon: '🔥' },
  pot_plants:{ label: 'Potted plants',    cat: 'Furniture & decor', icon: '🪴', params: { n: P('Pots', 2, 14, 1, 6) } },
  birdhouse: { label: 'Bird feeder',      cat: 'Furniture & decor', icon: '🐦' },
  // ── lighting ──
  garden_lamp:{ label: 'Garden bollard',  cat: 'Lighting', icon: '💡', note: 'Glows at night' },
  lamp_post: { label: 'Lamp post',        cat: 'Lighting', icon: '💡', note: 'Glows at night' },
  // ── existing things (so you can put them back) ──
  brick_stack:{ label: 'Brick stack',     cat: 'Existing items', icon: '🧱', params: { len: P('Length (m)', 1, 6, .1, 3.2), ht: P('Height (m)', .5, 2.5, .1, 1.3) } },
  car:       { label: 'Car (Ignis)',      cat: 'Existing items', icon: '🚗' },
  motorbike: { label: 'Motorbike',        cat: 'Existing items', icon: '🏍️' },
  bicycle:   { label: 'Bicycle',          cat: 'Existing items', icon: '🚲' },
  water_tank:{ label: 'Water tank',       cat: 'Existing items', icon: '🛢️' },
  water_drum:{ label: 'Water drum',       cat: 'Existing items', icon: '🛢️' },
  bench_colored: { label: 'Painted bench', cat: 'Existing items', icon: '🪑' },
  cabinet:   { label: 'Wood cabinet',     cat: 'Existing items', icon: '🗄️' },
  gas_cylinder: { label: 'Gas cylinder',  cat: 'Existing items', icon: '🧯' },
  rubble:    { label: 'Cement bags/tarp', cat: 'Existing items', icon: '📦' },
  woodpile:  { label: 'Firewood pile',    cat: 'Existing items', icon: '🪵' },
};

/** types whose picking proxy is a cylinder (organic things) rather than a box */
export const ROUND_TYPES = new Set(Object.entries(CATALOG).filter(([, v]) => v.plant && !['flower_bed'].includes(v)).map(([k]) => k));
export function defaultParams(t) {
  const out = {}; const p = CATALOG[t]?.params; if (!p) return out;
  for (const [k, v] of Object.entries(p)) out[k] = v.def; return out;
}

/** approximate canopy radius (m, at scale 1) — used to paint soft shade on the ground */
export const CANOPY = { raintree: 7, gulmohar: 5.5, neem: 4.6, mango: 4.4, jamun: 4.4, karanj: 5, ashoka: 1.6, guava: 2.4, lemon: 1.9, curry_tree: 2.2, plumeria: 3.0, coconut: 3.8, royal_palm: 3.8, areca: 1.9, banana: 2.0, bamboo: 1.6, thuja: 0.7, bougainvillea: 1.9, hibiscus: 1.2, ixora: 1.0, shrub: 1.1, topiary: 0.9, agave: 0.8 };
/** approximate trunk radius for walk-mode collisions */
export const TRUNK = { raintree: .5, gulmohar: .35, neem: .3, mango: .35, jamun: .35, karanj: .35, ashoka: .2, guava: .15, lemon: .12, curry_tree: .15, plumeria: .3, coconut: .22, royal_palm: .32, areca: .5, banana: .45, bamboo: .7, thuja: .5, bougainvillea: .8, hibiscus: .5, ixora: .5, shrub: .55, topiary: .6, agave: .5 };
