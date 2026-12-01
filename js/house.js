import * as THREE from 'three';
import { GeoBuilder, box, v3 } from './geo.js';
import * as TX from './textures.js';
import { M, mesh } from './props.js';
import { rng } from './textures.js';
import { HOUSE, H } from './data.js';

const PI = Math.PI;
// ── house-local frame: X → out of the front (toward the road), Z → south, Y up. Origin = north-front corner of the walls ──
const FW = HOUSE.frontW, BW = HOUSE.backW, DP = HOUSE.depth, PLAT = HOUSE.platform;
const X0 = -DP;                    // rear edge of the first-floor slab
const VX = -9.0;                   // rear wall of the ground floor (the 2 m verandah is open behind it)
const G = 3.3, SL = 3.55, FF = 6.3, RIDGE = 7.3, TWR = 8.9;      // wall top, slab top, first-floor wall top, ridge, tower top
const zS = X => FW + (-X / DP) * (BW - FW);                       // z of the slanted south wall at local X
const THS = Math.atan((BW - FW) / DP);                              // yaw of the south wall's outward normal

// ── geometry collector: merges everything per material so the villa costs a dozen draw calls ──
class Parts {
  constructor() { this.map = new Map(); this.stack = [new THREE.Matrix4()]; }
  get cur() { return this.stack[this.stack.length - 1]; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) { const m = new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), v3(1, 1, 1)); this.stack.push(this.cur.clone().multiply(m)); }
  pop() { this.stack.pop(); }
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const m = this.cur.clone().multiply(new THREE.Matrix4().compose(v3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), v3(1, 1, 1)));
    let gb = this.map.get(mat); if (!gb) { gb = new GeoBuilder(); this.map.set(mat, gb); } gb.merge(geo, m); geo.dispose();
  }
  B(mat, x0, x1, y0, y1, z0, z1, tw = 4, th = tw) { this.add(box(x1 - x0, y1 - y0, z1 - z0, tw, th), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
  /** vertical prism from a footprint polygon [[X,Z],…] between heights y0..y1 (UVs in metres / tile) */
  prism(mat, poly, y0, y1, tile = 4) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(poly.map(p => new THREE.Vector2(p[0], p[1]))), { depth: y1 - y0, bevelEnabled: false });
    g.rotateX(PI / 2); g.translate(0, y1, 0);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / tile, uv.getY(i) / tile);
    this.add(g, mat);
  }
  /** an arbitrary planar-ish quad (counter-clockwise seen from the front) */
  quad(mat, a, b, c, d, tile = 1) {
    const gb = new GeoBuilder(), n = v3().subVectors(b, a).cross(v3().subVectors(d, a)).normalize();
    const i0 = gb.vert(a, n, [0, 0]), i1 = gb.vert(b, n, [a.distanceTo(b) / tile, 0]), i2 = gb.vert(c, n, [a.distanceTo(b) / tile, a.distanceTo(d) / tile]), i3 = gb.vert(d, n, [0, a.distanceTo(d) / tile]);
    gb.tri(i0, i1, i2); gb.tri(i0, i2, i3);
    let t = this.map.get(mat); if (!t) { t = new GeoBuilder(); this.map.set(mat, t); } t.merge(gb.build(), this.cur);
  }
  build(group) { for (const [mat, gb] of this.map) group.add(mesh(gb.build(), mat)); }
}

function mats() {
  const pl = TX.plaster('white'), pg = TX.plaster('grey'), conc = TX.concreteGrey();
  const slab = TX.photoTex('paver', { flat: true });
  const bal = TX.balusters(), roof = TX.roofTile(), door = TX.photoTex('door', { mirror: false, repeat: false }), mural = TX.photoTex('mural', { mirror: false, repeat: false });
  return {
    PLASTER: M(0xffffff, .92, 0, { map: pl, bumpMap: pl, bumpScale: 1.2 }),
    PLASTER_D: M(0xd9d4c8, .94, 0, { map: pl, bumpMap: pl, bumpScale: 1.2 }),
    GREY: M(0xffffff, .95, 0, { map: pg, bumpMap: pg, bumpScale: 1.4 }),
    CONC: M(0x9d9b94, .95, 0, { map: conc, bumpMap: conc, bumpScale: 1.6 }),
    SLAB: M(0xffffff, .9, 0, { map: slab }),
    TILE: M(0xffd2b8, .72, 0, { map: roof, bumpMap: roof, bumpScale: 2.2 }),
    ROOFSHEET: M(0x8d867c, .9),
    WOOD: M(0x8a5530, .65), WOODL: M(0xb87a42, .7),
    GLASS: M(0x1d2a32, .05, .55, { envMapIntensity: 1.7, emissive: 0xffc46b, emissiveIntensity: 0 }),
    IRON: M(0x1c1c1e, .5, .6),
    BAL: new THREE.MeshStandardMaterial({ map: bal, alphaTest: .45, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .9 }),
    DOOR: M(0xffffff, .72, 0, { map: door }),
    MURAL: M(0xffffff, .85, 0, { map: mural }),
    RAIL: M(0x25282a, .5, .6),
    WHITE: M(0xf1efe8, .6), AC: M(0xe9e9e4, .5), BLACK: M(0x16181a, .5, .2),
    LOUVRE: M(0x7a6a58, .7),
  };
}

export function buildVilla() {
  const root = new THREE.Group(); root.name = 'villa';
  const P = new Parts(), m = mats();

  // ── concrete platform (PCC) around the house: 1.2 m in front, 1.6 m along the south, 3.7 m behind ──
  const XR = X0 - PLAT;
  const plinth = [[1.25, -0.4], [1.25, zS(1.25) + 1.6], [XR, zS(XR) + 1.6], [XR, -0.4]];
  P.prism(m.GREY, plinth, 0, 0.30, 3);
  P.prism(m.SLAB, plinth, 0.30, 0.306, 2.4);
  P.B(m.GREY, XR - 0.9, XR - 0.0, 0, 0.17, zS(XR) - 0.2, zS(XR) + 1.6, 2); P.B(m.GREY, XR - 1.8, XR - 0.9, 0, 0.0, zS(XR) - 0.2, zS(XR) + 1.6, 2);   // steps at the south-west corner

  // ── ground floor ──
  const gf = [[0, 0], [VX, 0], [VX, zS(VX)], [0, FW]];
  P.prism(m.PLASTER, gf, 0.30, G);
  // verandah: open behind VX, closed by short end walls and slim columns
  P.B(m.PLASTER, X0 + .2, VX, 0.3, G, 0, 0.28, 4); P.B(m.PLASTER, X0 + .2, VX, 0.3, G, zS(X0 + .2) - 0.28 + .22, zS(X0 + .2) + .22, 4);
  for (let z = 2.7; z < BW - 1; z += 2.7) P.B(m.PLASTER, X0 + .05, X0 + .43, 0.3, SL, z - .19, z + .19, 2);
  // first-floor slab (the balcony projects at the front)
  const slab = [[1.25, -0.25], [1.25, zS(1.25) + 0.25], [X0 - 0.3, zS(X0 - 0.3) + 0.25], [X0 - 0.3, -0.25]];
  P.prism(m.CONC, slab, G, SL, 3);
  P.B(m.PLASTER, 1.25, 1.31, G - .03, SL + .02, -0.25, zS(1.25) + .25, 3);

  // ── first floor ──
  const ff = [[-0.35, 0], [X0, 0], [X0, BW], [-0.35, zS(-0.35)]];
  P.prism(m.PLASTER, ff, SL, FF);
  P.prism(m.GREY, [[-0.45, -0.1], [X0 - 0.1, -0.1], [X0 - 0.1, BW + 0.1], [-0.45, zS(-0.45) + 0.1]], FF - 0.2, FF, 3);      // cornice band
  // gable ends + shallow roof
  const tri = (zA, zB, x, y0) => { const s = new THREE.Shape(); s.moveTo(zA, y0); s.lineTo(zB, y0); s.lineTo((zA + zB) / 2, RIDGE); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false }); g.rotateY(-PI / 2); g.translate(x + 0.25, 0, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 4, uv.getY(i) / 4); P.add(g, m.PLASTER); };
  tri(0, zS(-0.35), -0.35, FF); tri(0, BW, X0, FF);
  const zr = FW * 0.5;                      // ridge position
  const E0 = X0 - 0.55, E1 = 0.95;           // roof extent in X
  P.quad(m.ROOFSHEET, v3(E1, FF - 0.22, -0.9), v3(E0, FF - 0.22, -0.9), v3(E0, RIDGE + .02, zr), v3(E1, RIDGE + .02, zr), 1);
  P.quad(m.ROOFSHEET, v3(E1, RIDGE + .02, zr), v3(E0, RIDGE + .02, zr), v3(E0, FF - 0.22, zS(E0) + 0.9), v3(E1, FF - 0.22, zS(E1) + 0.9), 1);
  P.B(m.PLASTER, E0, E1, FF - 0.34, FF - 0.2, -1.0, -0.86, 3); P.add(box(E1 - E0, .14, .14, 3), m.PLASTER, (E0 + E1) / 2, FF - .27, zS(0) + .85 + 0.1);
  // louvred tower at the rear-north corner
  const TX1 = -5.4, TZ1 = 6.3; P.B(m.PLASTER, X0, TX1, FF - .1, TWR, 0.25, TZ1, 4);
  P.B(m.GREY, X0 - .2, TX1 + .2, TWR, TWR + .22, 0.05, TZ1 + .2, 3); P.B(m.PLASTER, X0 - .2, TX1 + .2, TWR + .22, TWR + .5, 0.05, 0.25, 3); P.B(m.PLASTER, X0 - .2, TX1 + .2, TWR + .22, TWR + .5, TZ1, TZ1 + .2, 3); P.B(m.PLASTER, X0 - .2, X0, TWR + .22, TWR + .5, 0.25, TZ1, 3); P.B(m.PLASTER, TX1, TX1 + .2, TWR + .22, TWR + .5, 0.25, TZ1, 3);
  P.add(new THREE.CylinderGeometry(.62, .62, 1.2, 24), m.BLACK, X0 + 1.4, TWR + 1.1, 3.2);

  // ── carport (north of the house) ──
  const CX1 = 0.6, CX0 = -8.8, CZ = -5.8, CU = 3.0, CT = 3.35;
  P.prism(m.CONC, [[CX1, CZ], [CX1, 0], [CX0, 0], [CX0, CZ]], CU, CT, 3);
  P.B(m.PLASTER, CX1, CX1 + .1, CU - .12, CT + .1, CZ, 0, 3); P.B(m.PLASTER, CX0 - .08, CX0, CU - .12, CT + .1, CZ, 0, 3); P.B(m.PLASTER, CX0, CX1 + .1, CU - .12, CT + .1, CZ - .1, CZ, 3);
  for (const [x, z, w] of [[CX1 - .25, CZ + .25, .46], [CX1 - .25, -2.9, .32], [-4.2, CZ + .25, .32], [-8.4, CZ + .25, .32], [-4.2, -2.9, .32]]) P.B(m.CONC, x - w / 2, x + w / 2, 0, CU, z - w / 2, z + w / 2, 2);
  const railY = CT + 1.0, rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / .9)), a = Math.atan2(x1 - x0, z1 - z0);
    P.add(new THREE.BoxGeometry(.04, .04, L), m.RAIL, (x0 + x1) / 2, railY, (z0 + z1) / 2, 0, a, 0); P.add(new THREE.BoxGeometry(.03, .03, L), m.RAIL, (x0 + x1) / 2, railY - .5, (z0 + z1) / 2, 0, a, 0);
    for (let i = 0; i <= n; i++) { const t = i / n; P.add(new THREE.BoxGeometry(.03, 1.0, .03), m.RAIL, x0 + (x1 - x0) * t, CT + .5, z0 + (z1 - z0) * t); } };
  rail(CX1 - .05, CZ + .05, CX1 - .05, -0.1); rail(CX1 - .05, CZ + .05, CX0 + .05, CZ + .05); rail(CX0 + .05, CZ + .05, CX0 + .05, -0.1);
  // carport-side north wall of the house: mural, entry door, window, meter board
  P.add(new THREE.PlaneGeometry(1.5, 2.9), m.MURAL, -4.9, 1.8, -0.012, 0, PI, 0); P.B(m.GREY, -5.7, -4.1, 0.3, 0.46, -0.5, 0, 2); P.B(m.SLAB, -5.7, -4.1, .46, .5, -0.5, 0, 2);
  P.add(box(1.0, 2.15, .06, 2), m.WOOD, -2.8, 1.38, -0.02); P.add(box(1.16, .12, .1, 2), m.WOODL, -2.8, 2.5, -0.03); P.add(box(.1, 2.2, .1, 1), m.WOODL, -3.36, 1.4, -0.03); P.add(box(.1, 2.2, .1, 1), m.WOODL, -2.24, 1.4, -0.03);
  windowAt(P, m, 'N', 0, -1.0, 1.6, { w: 1.3, h: 1.1, cols: 3, rows: 3 });
  P.add(box(.42, .75, .16, 1), m.WOOD, -6.7, 1.7, -0.1); P.add(box(.34, .6, .02, 1), m.GLASS, -6.7, 1.7, -0.19);
  windowAt(P, m, 'N', 0, -2.5, 4.9, { w: 1.5, h: 1.1, cols: 3, rows: 2 }); windowAt(P, m, 'N', 0, -6.0, 4.9, { w: 1.5, h: 1.1, cols: 3, rows: 2, grille: true });
  awningAt(P, m, 'N', 0, -2.5, 5.9, 1.9, .7); awningAt(P, m, 'N', 0, -6.0, 5.9, 1.9, .7);

  // ── FRONT (east) ground floor (positions measured from the photo, 77.9 px/m) ──
  P.add(new THREE.PlaneGeometry(2.4, 2.1), m.DOOR, 0.02, 1.35, 2.65, 0, PI / 2, 0);                                       // wooden double door (photo)
  P.B(m.PLASTER, -.05, .14, .3, 2.5, 1.38, 1.52, 2); P.B(m.PLASTER, -.05, .14, .3, 2.5, 3.78, 3.92, 2); P.B(m.PLASTER, -.05, .14, 2.4, 2.56, 1.38, 3.92, 2);
  awningAt(P, m, 'E', 0, 2.65, 2.85, 3.0, 1.0);
  windowAt(P, m, 'E', 0, 6.6, 1.62, { w: 2.0, h: 1.1, cols: 4, rows: 3, leaf: true, grille: true }); awningAt(P, m, 'E', 0, 6.6, 2.85, 2.4, .9);
  windowAt(P, m, 'E', 0, 9.05, 1.62, { w: 1.9, h: 1.1, cols: 3, rows: 3 }); awningAt(P, m, 'E', 0, 9.05, 2.85, 2.3, .9);
  P.B(m.GREY, 0, .4, .3, .46, 1.0, 4.2, 2);                                                                                  // door step
  P.add(new THREE.CylinderGeometry(.04, .04, 3.1, 10), m.WHITE, .2, 1.85, -0.1); P.add(new THREE.CylinderGeometry(.04, .04, 3.1, 10), m.WHITE, .2, 1.85, FW - .35);   // downpipes
  // ── FRONT first floor + balcony ──
  windowAt(P, m, 'E', -.35, 9.2, 4.9, { w: 1.4, h: 1.1, cols: 3, rows: 2 }); awningAt(P, m, 'E', -.35, 9.2, 5.85, 1.8, .75);
  windowAt(P, m, 'E', -.35, 6.9, 4.9, { w: 1.8, h: 1.1, cols: 4, rows: 2 }); awningAt(P, m, 'E', -.35, 6.9, 5.85, 2.2, .75);
  P.add(box(1.0, 2.1, .08, 2), m.WOOD, -.35, 4.6, 4.2); P.add(box(.7, 1.4, .02, 1), m.GLASS, -.31, 4.85, 4.2); awningAt(P, m, 'E', -.35, 4.2, 5.85, 1.5, .7);
  const balY = SL, balH = 0.95, rx = 1.2;
  const balPanel = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0); const g = new THREE.PlaneGeometry(L, .66); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * L / .8, uv.getY(i)); P.add(g, m.BAL, (x0 + x1) / 2, balY + .15 + .33 + .02, (z0 + z1) / 2, 0, a + PI / 2, 0);
    P.add(new THREE.BoxGeometry(.2, .1, L), m.GREY, (x0 + x1) / 2, balY + balH, (z0 + z1) / 2, 0, a, 0); P.add(new THREE.BoxGeometry(.18, .15, L), m.GREY, (x0 + x1) / 2, balY + .075, (z0 + z1) / 2, 0, a, 0); };
  const zE = zS(rx) + .25;
  balPanel(rx, -0.2, rx, zE); balPanel(rx, zE, X0 - .25, zS(X0 - .25) + .25);
  for (let z = -0.2; z < zE; z += 2.3) P.B(m.GREY, rx - .13, rx + .13, balY, balY + balH + .1, z - .13, z + .13, 2);
  P.B(m.GREY, rx - .13, rx + .13, balY, balY + balH + .1, zE - .13, zE + .13, 2);
  P.prism(m.SLAB, [[-.35, -0.2], [rx, -0.2], [rx, zE], [-.35, zS(-.35) + .25]], SL, SL + .02, 2.4);

  // ── SOUTH wall (slanted) ──
  windowAt(P, m, 'S', 0, -3.3, 1.62, { w: 1.9, h: 1.1, cols: 3, rows: 3, leaf: true }); awningAt(P, m, 'S', 0, -3.3, 2.85, 2.3, .9);
  windowAt(P, m, 'S', 0, -7.0, 1.62, { w: 1.2, h: 1.1, cols: 2, rows: 3 });
  windowAt(P, m, 'S', 0, -3.3, 4.9, { w: 1.6, h: 1.1, cols: 3, rows: 2, grille: true }); awningAt(P, m, 'S', 0, -3.3, 5.85, 2.0, .7);
  windowAt(P, m, 'S', 0, -8.0, 4.9, { w: 1.4, h: 1.1, cols: 3, rows: 2 });
  P.push(-1.8, 4.5, zS(-1.8) + .3, THS); P.add(new THREE.BoxGeometry(.9, .55, .35), m.AC, 0, 0, 0); P.add(new THREE.CylinderGeometry(.2, .2, .04, 16), m.BLACK, 0, 0, .19, PI / 2); P.pop();
  // ── tower louvres ──
  for (const al of [-9.4, -7.9]) windowAt(P, m, 'N', 0.25, al, 7.55, { w: .8, h: 1.5, louvre: true });
  for (const al of [1.5, 4.5]) windowAt(P, m, 'W', X0, al, 7.6, { w: .8, h: 1.5, louvre: true });
  // ── REAR (west) ──
  P.add(box(1.2, 2.3, .08, 2), m.WOOD, VX - .02, 1.45, 6.0, 0, PI / 2, 0);
  windowAt(P, m, 'W', VX, zS(VX) - 2.4, 1.62, { w: 1.9, h: 1.1, cols: 3, rows: 3, leaf: true }); windowAt(P, m, 'W', VX, 2.3, 1.62, { w: 1.3, h: 1.1, cols: 2, rows: 3, grille: true });
  awningAt(P, m, 'W', X0 + .35, 6.5, 2.85, 5.6, 1.3);
  P.add(new THREE.BoxGeometry(.6, .85, .6), m.WHITE, VX - .5, .75, 8.4); P.add(new THREE.BoxGeometry(.5, .1, .5), m.BLACK, VX - .5, 1.22, 8.4);
  windowAt(P, m, 'W', X0, 8.0, 4.9, { w: 1.5, h: 1.1, cols: 3, rows: 2 }); awningAt(P, m, 'W', X0, 8.0, 5.85, 1.9, .7);
  windowAt(P, m, 'W', X0, 11.6, 4.9, { w: 1.5, h: 1.1, cols: 3, rows: 2, leaf: true });
  P.add(new THREE.BoxGeometry(.4, .55, .8), m.AC, X0 - .35, 4.7, 10.2);
  for (const [x, z] of [[X0 - .3, 0.3], [X0 - .3, BW - .1], [VX + .1, 4.6]]) P.add(new THREE.CylinderGeometry(.04, .04, 6.0, 10), m.WHITE, x, 3.3, z);

  P.build(root);

  // ── money-plant ivy climbing the corner column between the carport and the front door ──
  const ivyGB = new GeoBuilder(), r = rng(5);
  for (let i = 0; i < 110; i++) {
    const y = .6 + r() * 3.0, a = r() * 6.28, rr = .2 + r() * .2, c = v3(.2 + Math.cos(a) * rr * .9, y, 0.15 + Math.sin(a) * rr);
    const n = v3(Math.cos(a), (r() - .5) * .3, Math.sin(a)).normalize(), right = n.clone().cross(v3(0, 1, 0)).normalize(), up = right.clone().cross(n).normalize(), s = .22 + r() * .16, k = .8 + r() * .4;
    ivyGB.card(c, right.multiplyScalar(s), up.multiplyScalar(s), n, [k * 1.1, k * 1.05, k * .6]);
  }
  const ivy = mesh(ivyGB.build(), new THREE.MeshStandardMaterial({ map: TX.leafTex('plumeria'), alphaTest: .45, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: .7 })); root.add(ivy);

  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return root;
}

/** top-down shapes (house-local) that darken the ground around/under the building: [{pts, a}] */
export function villaAO() {
  const XRr = X0 - PLAT;
  return [
    { a: 0.95, pts: [[0, 0], [VX, 0], [VX, zS(VX)], [0, FW]] },
    { a: 0.52, pts: [[1.25, -0.25], [1.25, zS(1.25) + 0.25], [X0 - 0.3, zS(X0 - 0.3) + 0.25], [X0 - 0.3, -0.25]] },   // balcony / first-floor overhang
    { a: 0.6, pts: [[0.6, -5.8], [0.6, 0], [-8.8, 0], [-8.8, -5.8]] },                                               // carport roof
    { a: 0.28, pts: [[1.5, -0.7], [1.5, zS(1.5) + 1.9], [XRr - 0.4, zS(XRr) + 2.0], [XRr - 0.4, -0.7]] },              // soft halo around the platform
  ];
}

/** footprint polygons in house-local coords, for walk-mode collisions: [[X,Z],…] each (closed) */
export function villaFootprints() {
  const col = (x, z, w = .2) => [[x - w, z - w], [x + w, z - w], [x + w, z + w], [x - w, z + w]];
  return [
    [[0, 0], [VX, 0], [VX, zS(VX)], [0, FW]],                                  // ground-floor walls
    col(0.35, -5.55, .23), col(0.35, -2.9, .17), col(-4.2, -5.55, .17), col(-8.4, -5.55, .17), col(-4.2, -2.9, .17),
  ];
}

// ── feature helpers (use the Parts stack) ──────────────────────────────────────
function faceFrame(face, plane, along, y) {
  switch (face) {
    case 'E': return [plane, y, along, PI / 2];
    case 'W': return [plane, y, along, -PI / 2];
    case 'N': return [along, y, plane, PI];
    case 'S': return [along, y, zS(along) + (plane || 0), THS];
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
  if (o.leaf) { const lw = w * .3; P.push(w / 2 - .02, 0, .08, -1.1); P.add(box(lw, h - .04, .05, 1), m.WOOD, -lw / 2, 0, 0); P.add(new THREE.PlaneGeometry(lw - .1, h - .14), m.GLASS, -lw / 2, 0, .03); P.pop(); }
  if (!o.noSill) { P.add(box(w + .36, .09, .26, 1), m.PLASTER, 0, -h / 2 - .06, .12); P.add(box(w + .22, .14, .3, 1), m.PLASTER_D, 0, -h / 2 - .18, .1); P.add(box(w + .16, .06, .12, 1), m.PLASTER, 0, h / 2 + .06, .06); }
  P.pop();
}
/** sloping clay-tile awning attached to a wall at height yTop, projecting `depth`, `w` wide */
function awningAt(P, m, face, plane, along, yTop, w, depth) {
  const [x, yy, z, ry] = faceFrame(face, plane, along, yTop); P.push(x, yy, z, ry);
  const drop = depth * .36, ang = Math.atan2(drop, depth), L = Math.hypot(depth, drop);
  P.add(box(w, .09, L, 1, 1), m.TILE, 0, -drop / 2, depth / 2, ang, 0, 0);
  P.add(box(w + .1, .17, .1, 1), m.PLASTER, 0, -drop - .06, depth);
  P.add(box(.1, drop + .18, depth, 1), m.PLASTER, -w / 2 - .02, -drop / 2 - .02, depth / 2); P.add(box(.1, drop + .18, depth, 1), m.PLASTER, w / 2 + .02, -drop / 2 - .02, depth / 2);
  P.add(box(w, .08, depth, 1), m.GREY, 0, -drop / 2 - .12, depth / 2, ang * .9, 0, 0);
  P.pop();
}
