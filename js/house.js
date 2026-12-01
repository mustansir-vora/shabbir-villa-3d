import * as THREE from 'three';
import { GeoBuilder, box, v3 } from './geo.js';
import * as TX from './textures.js';
import { M, mesh } from './props.js';
import { rng } from './textures.js';

const PI = Math.PI;

// ── geometry collector: merges everything per material so the villa costs ~12 draw calls ──
class Parts {
  constructor() { this.map = new Map(); this.stack = [new THREE.Matrix4()]; this.tmp = new THREE.Matrix4(); }
  get cur() { return this.stack[this.stack.length - 1]; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { const m = new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), v3(1, 1, 1)); this.stack.push(this.cur.clone().multiply(m)); }
  pop() { this.stack.pop(); }
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = this.cur.clone().multiply(new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), v3(1, 1, 1)));
    let gb = this.map.get(mat); if (!gb) { gb = new GeoBuilder(); this.map.set(mat, gb); } gb.merge(geo, m); geo.dispose();
  }
  /** axis-aligned box from min/max extents */
  B(mat, x0, x1, y0, y1, z0, z1, tw = 4, th = tw) { this.add(box(x1 - x0, y1 - y0, z1 - z0, tw, th), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
  build(group) { for (const [mat, gb] of this.map) { const m = mesh(gb.build(), mat); group.add(m); } }
}

// ── materials ───────────────────────────────────────────────────────────────
function mats() {
  const pl = TX.plaster('white'), pg = TX.plaster('grey');
  const slab = TX.photoTex('paver', { flat: true });
  const bal = TX.balusters(), roof = TX.roofTile(), door = TX.photoTex('door', { mirror: false, repeat: false }), mural = TX.photoTex('mural', { mirror: false, repeat: false });
  const net = TX.shadeNet();
  return {
    PLASTER: M(0xffffff, .93, 0, { map: pl }),
    PLASTER_D: M(0xd9d4c8, .95, 0, { map: pl }),
    GREY: M(0xffffff, .95, 0, { map: pg }),
    CONC: M(0x9d9b94, .95, 0, { map: TX.concreteGrey() }),
    SLAB: M(0xffffff, .9, 0, { map: slab }),
    TILE: M(0xffd2b8, .78, 0, { map: roof }),
    ROOFSHEET: M(0x8d867c, .9),
    WOOD: M(0x8a5530, .7), WOODL: M(0xb87a42, .72),
    GLASS: M(0x1d2a32, .06, .55, { envMapIntensity: 1.6, emissive: 0xffc46b, emissiveIntensity: 0 }),
    IRON: M(0x1c1c1e, .5, .6),
    BAL: new THREE.MeshStandardMaterial({ map: bal, alphaTest: .5, side: THREE.DoubleSide, roughness: .9 }),
    DOOR: M(0xffffff, .78, 0, { map: door }),
    MURAL: M(0xffffff, .85, 0, { map: mural }),
    RAIL: M(0x25282a, .5, .6),
    WHITE: M(0xf1efe8, .6), AC: M(0xe9e9e4, .5), BLACK: M(0x16181a, .5, .2),
    LOUVRE: M(0x7a6a58, .7),
    FLOOR: M(0xffffff, .88, 0, { map: slab }),
    GREEN: M(0x2f7a54, .75),
  };
}

export function buildVilla(cfg) {
  const root = new THREE.Group(); root.name = 'villa';
  const P = new Parts(), m = mats(), rnd = rng(42);
  const X0 = -8.4, Z0 = 6.0, Z1 = 19.2, G = 3.9, SL = 4.2, FF = 6.9, VX = -6.4;      // key extents (house-local metres)

  // ── plinth / platform ───────────────────────────────────────────────────────
  P.B(m.GREY, -11.2, 1.7, 0, .34, 5.2, 21.6, 3);                                    // side faces
  const topTex = m.SLAB;                                                              // stone top
  { const g = new THREE.PlaneGeometry(12.9, 16.4); g.rotateX(-PI / 2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 12.9 / 2.4, uv.getY(i) * 16.4 / 2.4); P.add(g, topTex, -4.75, .345, 13.4); }
  // SW corner steps
  P.B(m.GREY, -12.3, -11.2, 0, .17, 17.4, 19.8, 3); P.B(m.GREY, -13.2, -12.3, 0, .0, 17.4, 19.8, 3);

  // ── ground-floor main block ─────────────────────────────────────────────────
  P.B(m.PLASTER, VX, 0, .34, G, Z0, Z1, 4);                                          // solid ground-floor walls
  P.B(m.PLASTER, X0, VX + .01, .34, G, Z0, Z0 + .3, 4); P.B(m.PLASTER, X0, VX, .34, G, Z1 - .3, Z1, 4);   // verandah end walls
  // verandah columns (rear, west)
  for (const z of [Z0 + .25, 9.8, 13.4, 16.6, Z1 - .25]) P.B(m.PLASTER, X0 - .0, X0 + .38, .34, SL - .02, z - .19, z + .19, 2);
  // verandah soffit / floor stone
  // first-floor slab (with balcony in front)
  P.B(m.CONC, X0 - .3, 1.5, G, SL, Z0 - .2, Z1 + .3, 3);
  P.B(m.PLASTER, 1.5, 1.56, G - .02, SL + .02, Z0 - .2, Z1 + .3, 3);

  // ── first floor ─────────────────────────────────────────────────────────────
  P.B(m.PLASTER, X0, -.3, SL, FF, Z0, Z1, 4);
  // gable triangle (front & rear) + shallow roof planes
  const tri = new THREE.Shape(); tri.moveTo(Z0, FF); tri.lineTo(12.0, FF + 1.15); tri.lineTo(Z1, FF); tri.closePath();
  { const gg = new THREE.ExtrudeGeometry(tri, { depth: -X0 - .3 - .02, bevelEnabled: false }); gg.rotateY(-PI / 2); gg.translate(-.3, 0, 0);
    const uv = gg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4); P.add(gg, m.PLASTER); }
  // roof sheets (two slopes) with deep fascia
  { const run1 = 12.0 - Z0 + .8, ang1 = Math.atan2(1.15 + .25, run1); const w = 9.9;
    for (const [z0, z1, y0, y1] of [[Z0 - .8, 12.0, FF - .25, FF + 1.15], [12.0, Z1 + .9, FF + 1.15, FF - .25]]) {
      const L = Math.hypot(z1 - z0, y1 - y0), ang = Math.atan2(y1 - y0, z1 - z0);
      const g = box(w, .12, L, 1, 1); P.add(g, m.ROOFSHEET, -3.95, ((y0 + y1) / 2), ((z0 + z1) / 2), -ang, 0, 0);
    }
    P.B(m.PLASTER, X0 - .5, 1.0, FF - .28, FF - .02, Z0 - .8, Z0 + .02, 3); P.B(m.PLASTER, X0 - .5, 1.0, FF - .28, FF - .02, Z1 - .02, Z1 + .9, 3);
  }
  // rear tower (3rd level, louvred)
  const TX0 = X0, TX1 = -4.1, TZ0 = Z0 + .2, TZ1 = 11.6, TY1 = 9.8;
  P.B(m.PLASTER, TX0, TX1, FF - .1, TY1, TZ0, TZ1, 4);
  P.B(m.GREY, TX0 - .2, TX1 + .2, TY1, TY1 + .22, TZ0 - .2, TZ1 + .2, 3); P.B(m.PLASTER, TX0 - .2, TX1 + .2, TY1 + .22, TY1 + .5, TZ0 - .2, TZ0, 3); P.B(m.PLASTER, TX0 - .2, TX1 + .2, TY1 + .22, TY1 + .5, TZ1, TZ1 + .2, 3); P.B(m.PLASTER, TX0 - .2, TX0, TY1 + .22, TY1 + .5, TZ0, TZ1, 3); P.B(m.PLASTER, TX1, TX1 + .2, TY1 + .22, TY1 + .5, TZ0, TZ1, 3);

  // ── CARPORT (north end) ────────────────────────────────────────────────────
  const CX0 = -7.8, CT = 3.7, CU = 3.3;
  P.B(m.CONC, CX0, 1.1, CU, CT, -.4, Z0, 3);                                         // roof slab
  P.B(m.GREY, CX0, 1.1, CT, CT + .03, -.4, Z0, 3);                                   // (terrace screed)
  P.B(m.PLASTER, 1.1, 1.18, CU - .12, CT + .1, -.4, Z0, 3);                         // front fascia
  P.B(m.PLASTER, CX0 - .08, CX0, CU - .12, CT + .1, -.4, Z0, 3);
  P.B(m.PLASTER, CX0, 1.18, CU - .12, CT + .1, -.48, -.4, 3);
  for (const [x, z] of [[.55, .0], [.55, 3.05], [.55, 5.7], [-3.6, .0], [-7.4, .0], [-3.6, 5.7]]) {
    const w = (x === .55 && z === 0) ? .5 : .34; P.B(m.CONC, x - w / 2, x + w / 2, 0, CU, z - w / 2, z + w / 2, 2);
  }
  // roof-terrace steel railing
  const railY = CT + 1.05; const rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / .9)); const a = Math.atan2(x1 - x0, z1 - z0);
    P.add(new THREE.BoxGeometry(.04, .04, L), m.RAIL, (x0 + x1) / 2, railY, (z0 + z1) / 2, 0, a - 0, 0); P.add(new THREE.BoxGeometry(.03, .03, L), m.RAIL, (x0 + x1) / 2, railY - .5, (z0 + z1) / 2, 0, a, 0);
    for (let i = 0; i <= n; i++) { const t = i / n; P.add(new THREE.BoxGeometry(.03, 1.05, .03), m.RAIL, x0 + (x1 - x0) * t, CT + .52, z0 + (z1 - z0) * t); } };
  rail(1.0, -.3, 1.0, Z0 - .1); rail(1.0, -.3, CX0, -.3); rail(CX0, -.3, CX0, Z0 - .1);
  // carport back-wall of house (north face of main block gets mural) + entry door + window
  // mural panel
  { const g = new THREE.PlaneGeometry(1.5, 3.0); P.add(g, m.MURAL, -4.65, 1.82, Z0 - .015, 0, PI, 0); P.B(m.GREY, -5.7, -3.55, 0, .3, Z0 - .5, Z0, 2); P.B(m.SLAB, -5.7, -3.55, .3, .34, Z0 - .5, Z0, 2); }
  // entry door (wood, with lamp) beside the mural
  P.add(box(1.0, 2.35, .06, 2), m.WOOD, -2.7, 1.52, Z0 - .02); P.add(box(1.14, .12, .1, 2), m.WOODL, -2.7, 2.74, Z0 - .02); P.add(box(.1, 2.4, .1, 1), m.WOODL, -3.27, 1.52, Z0 - .03); P.add(box(.1, 2.4, .1, 1), m.WOODL, -2.13, 1.52, Z0 - .03);
  // wooden window beside it (carport wall)
  windowAt(P, m, 'N', Z0, -1.2, 1.6, { w: 1.4, h: 1.3, cols: 3, rows: 3 });
  // meter board / cabinet on the carport wall
  P.add(box(.4, .75, .16, 1), m.WOOD, -5.9 - .35, 1.6, Z0 - .1); P.add(box(.34, .6, .02, 1), m.GLASS, -5.9 - .35, 1.6, Z0 - .19);

  // ── FRONT (east) ground floor ──────────────────────────────────────────────
  // main double door (photo) + frame + awning
  { P.add(new THREE.PlaneGeometry(2.8, 2.6), m.DOOR, 0.02, 1.64, 9.2, 0, PI / 2, 0); P.B(m.PLASTER, -.1, .14, .34, 3.0, 7.7, 7.85, 2); P.B(m.PLASTER, -.1, .14, .34, 3.0, 10.55, 10.7, 2); P.B(m.PLASTER, -.1, .14, 2.94, 3.1, 7.7, 10.7, 2);
    // (door plane faces +X: rotate plane about Y by +90deg; placed slightly proud of the wall)
    P.B(m.GREY, 0, .9, .34, .46, 7.5, 10.9, 2); }
  awningAt(P, m, 'E', 0, 9.2, 3.1, 3.4, 1.1, 3.3);
  windowAt(P, m, 'E', 0, 13.9, 1.8, { w: 2.5, h: 1.5, cols: 4, rows: 3, leaf: true, grille: true }); awningAt(P, m, 'E', 0, 13.9, 3.05, 2.9, 1.0, 3.0);
  windowAt(P, m, 'E', 0, 16.75, 1.8, { w: 2.3, h: 1.5, cols: 3, rows: 3 }); awningAt(P, m, 'E', 0, 16.75, 3.05, 2.7, 1.0, 3.0);
  // plinth lip / step in front
  P.B(m.GREY, 0, .5, .34, .5, 7.3, 11.1, 2); P.B(m.GREY, .5, 1.0, .34, .4, 7.3, 11.1, 2);
  // downpipe at carport corner & house corner
  P.add(new THREE.CylinderGeometry(.045, .045, 4.2, 8), m.WHITE, .2, 2.2, Z0 + .1); P.add(new THREE.CylinderGeometry(.045, .045, 4.2, 8), m.WHITE, .2, 2.2, Z1 - .2);
  // CCTV
  P.add(new THREE.CylinderGeometry(.05, .05, .16, 8), m.WHITE, .08, 2.95, 7.4, 0, 0, PI / 2);

  // ── FRONT first floor + balcony ────────────────────────────────────────────
  windowAt(P, m, 'E', -.3, 17.05, 5.45, { w: 1.7, h: 1.2, cols: 3, rows: 2, noSill: false }); awningAt(P, m, 'E', -.3, 17.05, 6.55, 2.1, .8, 6.5);
  windowAt(P, m, 'E', -.3, 14.3, 5.45, { w: 2.2, h: 1.2, cols: 4, rows: 2 }); awningAt(P, m, 'E', -.3, 14.3, 6.55, 2.6, .8, 6.5);
  windowAt(P, m, 'E', -.3, 11.2, 5.45, { w: 1.3, h: 1.2, cols: 2, rows: 2 }); awningAt(P, m, 'E', -.3, 11.2, 6.55, 1.7, .7, 6.5);
  // upper door onto balcony
  P.add(box(1.2, 2.3, .08, 2), m.WOOD, -.3, 5.3, 9.0); P.add(box(.9, 1.6, .02, 1), m.GLASS, -.26, 5.55, 9.0);
  // balcony balustrade (baluster cut-outs on a plane) – front and both ends
  const balY = SL, balH = 1.0, rx = 1.42;
  const balPanel = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0); const g = new THREE.PlaneGeometry(L, .72); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / .8, uv.getY(i)); P.add(g, m.BAL, (x0 + x1) / 2, balY + .15 + .36 + .02, (z0 + z1) / 2, 0, a + PI / 2, 0);
    P.add(new THREE.BoxGeometry(.2, .1, L), m.GREY, (x0 + x1) / 2, balY + balH, (z0 + z1) / 2, 0, a, 0); P.add(new THREE.BoxGeometry(.18, .15, L), m.GREY, (x0 + x1) / 2, balY + .075, (z0 + z1) / 2, 0, a, 0); };
  balPanel(rx, Z0 - .15, rx, Z1 + .25); balPanel(rx, Z1 + .25, X0 - .2, Z1 + .25);
  for (let z = Z0 - .15; z <= Z1 + .3; z += 2.8) P.B(m.GREY, rx - .13, rx + .13, balY, balY + balH + .12, z - .13, z + .13, 2);
  P.B(m.GREY, rx - .13, rx + .13, balY, balY + balH + .12, Z1 + .25 - .13, Z1 + .25 + .13, 2);
  // balcony floor tint
  P.B(m.SLAB, -.3, rx, SL, SL + .02, Z0 - .15, Z1 + .25, 2.4);

  // ── SOUTH end ──────────────────────────────────────────────────────────────
  windowAt(P, m, 'S', Z1, -3.2, 1.8, { w: 1.9, h: 1.5, cols: 3, rows: 3, leaf: true }); awningAt(P, m, 'S', Z1, -3.2, 3.05, 2.3, 1.0, 3.0);
  windowAt(P, m, 'S', Z1, -3.2, 5.45, { w: 1.7, h: 1.2, cols: 3, rows: 2, grille: true }); awningAt(P, m, 'S', Z1, -3.2, 6.55, 2.1, .7, 6.5);
  windowAt(P, m, 'S', Z1, -6.9, 1.8, { w: 1.2, h: 1.5, cols: 2, rows: 3 });
  // AC unit
  P.add(new THREE.BoxGeometry(.9, .55, .35), m.AC, -1.5, 4.9 - 0, Z1 + .2); P.add(new THREE.CylinderGeometry(.2, .2, .04, 14), m.BLACK, -1.5, 4.9, Z1 + .4, PI / 2);

  // ── NORTH face of main block (above carport roof) first floor ──────────────
  windowAt(P, m, 'N', Z0, -2.5, 5.5, { w: 1.6, h: 1.2, cols: 3, rows: 2 }); windowAt(P, m, 'N', Z0, -6.0, 5.5, { w: 1.6, h: 1.2, cols: 3, rows: 2, grille: true });
  awningAt(P, m, 'N', Z0, -2.5, 6.55, 2.0, .7, 6.5); awningAt(P, m, 'N', Z0, -6.0, 6.55, 2.0, .7, 6.5);
  // tower louvres (north + west + south)
  for (const [face, plane, along] of [['N', TZ0, -6.3], ['N', TZ0, -4.9]]) windowAt(P, m, face, plane, along, 8.25, { w: .9, h: 1.7, louvre: true, noSill: false });
  for (const al of [7.6, 9.6]) windowAt(P, m, 'W', TX0, al, 8.3, { w: .9, h: 1.7, louvre: true });
  for (const al of [-6.9, -5.4]) windowAt(P, m, 'S', TZ1, al, 8.3, { w: .9, h: 1.7, louvre: true });
  // water tank on tower roof
  const tankGeo = new THREE.CylinderGeometry(.62, .62, 1.2, 20); P.add(tankGeo, m.BLACK, -6.2, TY1 + .22 + .6, 8.9);

  // ── REAR (west) ────────────────────────────────────────────────────────────
  // ground floor rear wall (x = VX) inside the verandah
  P.add(box(1.2, 2.5, .08, 2), m.WOOD, VX - .02, 1.6, 11.0, 0, PI / 2, 0);                                // rear door
  windowAt(P, m, 'W', VX, 15.4, 1.8, { w: 2.0, h: 1.5, cols: 3, rows: 3, leaf: true });
  windowAt(P, m, 'W', VX, 7.6, 1.8, { w: 1.4, h: 1.4, cols: 2, rows: 3, grille: true });
  // verandah ceiling beam & awning at slab edge
  awningAt(P, m, 'W', X0 + .2, 12.6, 3.05, 6.6, 1.5, 3.0);
  P.B(m.PLASTER, VX - .01, VX + .01, G - .1, G, Z0, Z1, 2);
  // washing machine + clothes-rack hints under the verandah
  P.add(new THREE.BoxGeometry(.6, .85, .6), m.WHITE, VX - .5, .78, 12.2); P.add(new THREE.BoxGeometry(.5, .1, .5), m.BLACK, VX - .5, 1.25, 12.2);
  // first-floor rear windows
  windowAt(P, m, 'W', X0, 17.4, 5.45, { w: 1.7, h: 1.2, cols: 3, rows: 2 }); awningAt(P, m, 'W', X0, 17.4, 6.55, 2.1, .8, 6.5);
  windowAt(P, m, 'W', X0, 14.0, 5.45, { w: 1.7, h: 1.2, cols: 3, rows: 2, leaf: true });
  // AC compressor
  P.add(new THREE.BoxGeometry(.4, .55, .8), m.AC, X0 - .35, 5.0, 12.4);

  // ── pipes ──────────────────────────────────────────────────────────────────
  for (const [x, z] of [[X0 - .35, Z0 + .4], [X0 - .35, Z1 - .2], [-8.1, 12.2]]) P.add(new THREE.CylinderGeometry(.04, .04, 6.5, 8), m.WHITE, x, 3.4, z);

  P.build(root);

  // ── ivy / money-plant on the corner column (front, carport side) ───────────
  const ivyGB = new GeoBuilder(), ivyRnd = rng(5);
  for (let i = 0; i < 90; i++) { const y = .6 + ivyRnd() * 3.8, a = ivyRnd() * 6.28, r = .24 + ivyRnd() * .22, c = v3(.2 + Math.cos(a) * r * .8, y, Z0 - .05 + Math.sin(a) * r * 1.1 + .0);
    const n = v3(Math.cos(a), (ivyRnd() - .5) * .3, Math.sin(a)).normalize(), right = n.clone().cross(v3(0, 1, 0)).normalize(), up = right.clone().cross(n).normalize(), s = .22 + ivyRnd() * .16; const k = .8 + ivyRnd() * .4; ivyGB.card(c, right.multiplyScalar(s), up.multiplyScalar(s), n, [k * 1.1, k * 1.05, k * .6]); }
  const ivy = mesh(ivyGB.build(), new THREE.MeshStandardMaterial({ map: TX.leafTex('plumeria'), alphaTest: .5, side: THREE.DoubleSide, vertexColors: true, roughness: .7 })); root.add(ivy);

  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

// ── feature helpers (use the Parts stack) ──────────────────────────────────────
function faceFrame(face, plane, along, y) {
  switch (face) {
    case 'E': return [plane, y, along, PI / 2];
    case 'W': return [plane, y, along, -PI / 2];
    case 'S': return [along, y, plane, 0];
    case 'N': return [along, y, plane, PI];
  }
}
function windowAt(P, m, face, plane, along, y, o) {
  const [x, yy, z, ry] = faceFrame(face, plane, along, y); P.push(x, yy, z, ry);
  const { w, h, cols = 3, rows = 3 } = o, t = .07, dpt = .1;
  if (o.louvre) {
    P.add(new THREE.PlaneGeometry(w, h), m.GLASS, 0, 0, .02);
    const n = Math.round(h / .1); for (let i = 0; i < n; i++) P.add(new THREE.BoxGeometry(w - .06, .035, .1), m.LOUVRE, 0, -h / 2 + (i + .5) * (h / n), .05, -.5, 0, 0);
    P.add(box(w + .16, .08, .1, 1), m.PLASTER, 0, h / 2 + .04, .05); P.add(box(w + .16, .08, .1, 1), m.PLASTER, 0, -h / 2 - .04, .05);
    P.add(box(.08, h, .1, 1), m.PLASTER, -w / 2 - .04, 0, .05); P.add(box(.08, h, .1, 1), m.PLASTER, w / 2 + .04, 0, .05);
    P.pop(); return;
  }
  P.add(new THREE.PlaneGeometry(w, h), m.GLASS, 0, 0, .025);
  for (const [bw, bh, bx, by] of [[w, t, 0, h / 2 - t / 2], [w, t, 0, -h / 2 + t / 2], [t, h, -w / 2 + t / 2, 0], [t, h, w / 2 - t / 2, 0]]) P.add(box(bw, bh, dpt, 1), m.WOOD, bx, by, dpt / 2);
  for (let i = 1; i < cols; i++) P.add(box(.035, h - t, dpt * .7, 1), m.WOOD, -w / 2 + w * i / cols, 0, dpt * .4);
  for (let j = 1; j < rows; j++) P.add(box(w - t, .03, dpt * .7, 1), m.WOOD, 0, -h / 2 + h * j / rows, dpt * .4);
  if (o.grille) for (let i = 0; i < 6; i++) P.add(new THREE.BoxGeometry(.015, h - .1, .015), m.IRON, -w / 2 + .1 + i * (w - .2) / 5, 0, .02);
  if (o.leaf) { const lw = w * .3; P.push(w / 2 - .02, 0, .08, -1.1); P.add(box(lw, h - .04, .05, 1), m.WOOD, -lw / 2 + .0, 0, 0); P.add(new THREE.PlaneGeometry(lw - .1, h - .14), m.GLASS, -lw / 2, 0, .03); P.pop(); }
  if (!o.noSill) { P.add(box(w + .36, .09, .26, 1), m.PLASTER, 0, -h / 2 - .06, .12); P.add(box(w + .22, .14, .3, 1), m.PLASTER_D, 0, -h / 2 - .18, .1); P.add(box(w + .16, .06, .12, 1), m.PLASTER, 0, h / 2 + .06, .06); }
  P.pop();
}
/** sloping clay-tile awning attached to a wall at height yTop, projecting `depth`, `w` wide */
function awningAt(P, m, face, plane, along, yTop, w, depth, _unused) {
  const [x, yy, z, ry] = faceFrame(face, plane, along, yTop); P.push(x, yy, z, ry);
  const drop = depth * .36, ang = Math.atan2(drop, depth), L = Math.hypot(depth, drop);
  P.add(box(w, .09, L, 1, 1), m.TILE, 0, -drop / 2, depth / 2, ang, 0, 0);
  P.add(box(w + .1, .17, .1, 1), m.PLASTER, 0, -drop - .06, depth);
  P.add(box(.1, drop + .18, depth, 1), m.PLASTER, -w / 2 - .02, -drop / 2 - .02, depth / 2); P.add(box(.1, drop + .18, depth, 1), m.PLASTER, w / 2 + .02, -drop / 2 - .02, depth / 2);
  P.add(box(w, .08, depth, 1), m.GREY, 0, -drop / 2 - .12, depth / 2, ang * .9, 0, 0);
  P.pop();
}

/** Colliders (oriented footprint rects in house-local coords) for walk mode */
export const HOUSE_COLLIDERS = [
  [-8.9, 1.55, 5.6, 19.7],     // main block incl. balcony overhang (blocks the walls)
  [-8.0, -3.0 - 0, -0.5, 6.0],  // placeholder: carport interior is walkable → not used
];
