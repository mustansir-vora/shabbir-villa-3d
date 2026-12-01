import * as THREE from 'three';
import { GeoBuilder, addTube, box, v3 } from './geo.js';
import * as TX from './textures.js';
import { rng } from './textures.js';
import { buildPlant } from './plants.js';

const D2R = Math.PI / 180;
const matCache = new Map();
export function M(color, rough = .7, metal = 0, extra = {}) {
  const k = [color, rough, metal, JSON.stringify(extra, (kk, v) => (v && v.isTexture ? v.uuid : v))].join('|');
  if (!matCache.has(k)) matCache.set(k, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...extra }));
  return matCache.get(k);
}
export function mesh(geo, mat, { cast = true, recv = true } = {}) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; return m; }
const at = (o, x, y, z) => { o.position.set(x, y, z); return o; };

function brickMat() { return M(0xffffff, .95, 0, { map: TX.photoTex('brick') }); }

export const PROPS = {
  brick_stack(it) {
    const g = new THREE.Group(), len = it.len ?? 3.2, ht = it.ht ?? 1.3, dep = 1.0, tiers = 4;
    const rnd = rng((it.seed || 1) + 5), bm = brickMat();
    for (let i = 0; i < tiers; i++) {
      const L = len - i * (len * .09) - (i === tiers - 1 ? .25 : 0), h = ht / tiers, d = dep - i * .03;
      const geo = box(L, h, d, 1.2, .5, rnd(), rnd()); const m = mesh(geo, bm); m.position.set((rnd() - .5) * .12, h * (i + .5), (rnd() - .5) * .05); g.add(m);
    }
    // loose top bricks
    for (let k = 0; k < 7; k++) { const b = mesh(box(.23, .075, .11, .3), bm); b.position.set((rnd() - .5) * len * .6, ht + .04, (rnd() - .5) * .5); b.rotation.y = rnd() * 3; g.add(b); }
    return g;
  },
  bicycle() {
    const g = new THREE.Group(), tire = M(0x151515, .9), frame = M(0xdadde0, .35, .6);
    for (const x of [-.55, .55]) { const w = mesh(new THREE.TorusGeometry(.33, .022, 8, 28), tire); w.position.set(x, .35, 0); g.add(w); const sp = mesh(new THREE.TorusGeometry(.2, .004, 4, 20), M(0x888888, .4, .8)); sp.position.set(x, .35, 0); g.add(sp); }
    const tube = (a, b, r = .018, m = frame) => { const d = b.clone().sub(a), L = d.length(); const c = mesh(new THREE.CylinderGeometry(r, r, L, 6), m); c.position.copy(a).addScaledVector(d, .5); c.quaternion.setFromUnitVectors(v3(0, 1, 0), d.normalize()); g.add(c); };
    tube(v3(-.55, .35, 0), v3(-.1, .38, 0)); tube(v3(-.1, .38, 0), v3(.2, .85, 0)); tube(v3(.2, .85, 0), v3(.45, .78, 0)); tube(v3(.45, .78, 0), v3(.55, .35, 0)); tube(v3(-.1, .38, 0), v3(.15, .35, 0)); tube(v3(.15, .35, 0), v3(.45, .78, 0)); tube(v3(-.55, .35, 0), v3(-.1, .86, 0)); tube(v3(-.1, .86, 0), v3(.2, .85, 0));
    tube(v3(.45, .78, 0), v3(.5, .98, 0)); tube(v3(.5, .98, -.32), v3(.5, .98, .32), .016); tube(v3(-.1, .86, 0), v3(-.1, .96, 0), .014);
    const seat = mesh(new THREE.BoxGeometry(.24, .045, .09), M(0x111111, .8)); seat.position.set(-.1, .98, 0); g.add(seat);
    const rack = mesh(new THREE.BoxGeometry(.36, .02, .14), frame); rack.position.set(-.6, .72, 0); g.add(rack);
    return g;
  },
  car(it) {
    const g = new THREE.Group();
    const s = new THREE.Shape(); const P = [[1.85, .38], [1.93, .62], [1.84, .9], [.95, 1.0], [.18, 1.56], [-1.12, 1.58], [-1.66, 1.02], [-1.88, .84], [-1.9, .38], [-1.5, .3], [1.5, .3]];
    s.moveTo(P[0][0], P[0][1]); P.slice(1).forEach(p => s.lineTo(p[0], p[1])); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 4 }); geo.translate(0, 0, -.75);
    const paint = M(0x233d70, .3, .5, { envMapIntensity: 1.4 });
    g.add(mesh(geo, paint));
    const glass = M(0x0a0d12, .1, .7);
    const gs = new THREE.Shape(); [[.1, 1.04], [.28, 1.5], [-1.0, 1.52], [-1.5, 1.04]].forEach((p, i) => i ? gs.lineTo(p[0], p[1]) : gs.moveTo(p[0], p[1])); gs.closePath();
    for (const z of [-.86, .86]) { const w = mesh(new THREE.ShapeGeometry(gs), glass, { cast: false }); w.position.z = z; w.rotation.y = z < 0 ? Math.PI : 0; g.add(w); }
    const ws = mesh(new THREE.PlaneGeometry(1.3, .62), glass, { cast: false }); ws.position.set(.55, 1.28, 0); ws.rotation.set(0, Math.PI / 2, 0); ws.rotateX(-.0); ws.rotation.z = 0; g.add(ws); ws.rotation.set(0, Math.PI / 2, 0); ws.rotateOnWorldAxis(v3(0, 0, 1), -.9);
    const rear = mesh(new THREE.PlaneGeometry(1.3, .5), glass, { cast: false }); rear.position.set(-1.43, 1.27, 0); rear.rotation.set(0, -Math.PI / 2, 0); rear.rotateOnWorldAxis(v3(0, 0, 1), .88); g.add(rear);
    const tireM = M(0x101010, .9), rim = M(0xb5b8bd, .3, .7);
    for (const x of [-1.15, 1.15]) for (const z of [-.8, .8]) { const t = mesh(new THREE.CylinderGeometry(.32, .32, .22, 18), tireM); t.rotation.x = Math.PI / 2; t.position.set(x, .32, z); g.add(t); const r = mesh(new THREE.CylinderGeometry(.19, .19, .23, 12), rim); r.rotation.x = Math.PI / 2; r.position.set(x, .32, z * 1.001); g.add(r); }
    const bump = mesh(new THREE.BoxGeometry(.12, .2, 1.5), M(0xa9adb2, .5, .3)); bump.position.set(1.97, .5, 0); g.add(bump); const bump2 = bump.clone(); bump2.position.x = -1.97; g.add(bump2);
    for (const z of [-.55, .55]) { const l = mesh(new THREE.BoxGeometry(.05, .12, .22), M(0xc01a1a, .3, 0, { emissive: 0x330000 })); l.position.set(-1.95, .85, z); g.add(l); }
    g.rotation.y = Math.PI; const o = new THREE.Group(); o.add(g); return o;   // model points +X forward; flip so rear faces local +X
  },
  motorbike(it) {
    const g = new THREE.Group(), tireM = M(0x121212, .9), col = it.color === 'scooter' ? M(0x2f6f78, .35, .3) : M(0xe9edf2, .3, .4);
    for (const x of [-.55, .6]) { const w = mesh(new THREE.CylinderGeometry(.31, .31, .12, 16), tireM); w.rotation.x = Math.PI / 2; w.position.set(x, .31, 0); g.add(w); }
    const body = mesh(new THREE.BoxGeometry(1.0, .3, .26), col); body.position.set(0, .66, 0); g.add(body);
    const tank = mesh(new THREE.SphereGeometry(.2, 12, 8), M(0x1b3350, .3, .4)); tank.scale.set(1.3, .8, .9); tank.position.set(.12, .9, 0); g.add(tank);
    const seat = mesh(new THREE.BoxGeometry(.55, .1, .24), M(0x0e0e0e, .8)); seat.position.set(-.3, .86, 0); g.add(seat);
    const fork = mesh(new THREE.CylinderGeometry(.025, .025, .8, 6), M(0x999999, .3, .8)); fork.position.set(.58, .6, 0); fork.rotation.z = -.35; g.add(fork);
    const bar = mesh(new THREE.CylinderGeometry(.018, .018, .6, 6), M(0x222222, .4, .6)); bar.rotation.x = Math.PI / 2; bar.position.set(.5, 1.0, 0); g.add(bar);
    const lamp = mesh(new THREE.SphereGeometry(.09, 8, 6), M(0xffffff, .1, .3)); lamp.position.set(.68, .95, 0); g.add(lamp);
    const mirror = mesh(new THREE.CircleGeometry(.06, 10), M(0xdddddd, .1, .9)); mirror.position.set(.48, 1.18, .28); g.add(mirror);
    const ex = mesh(new THREE.CylinderGeometry(.05, .06, .8, 8), M(0x555555, .3, .8)); ex.rotation.z = Math.PI / 2; ex.position.set(-.3, .38, .2); g.add(ex);
    return g;
  },
  water_tank(it) {
    const g = new THREE.Group(), black = M(0x16191a, .45, .05);
    const prof = [[.0, 0], [.6, 0], [.62, .05], [.62, 1.05], [.55, 1.2], [.3, 1.28], [.0, 1.3]].map(p => new THREE.Vector2(p[0], p[1]));
    g.add(mesh(new THREE.LatheGeometry(prof, 28), black));
    for (const y of [.35, .72]) { const r = mesh(new THREE.TorusGeometry(.625, .018, 6, 28), black); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
    const lid = mesh(new THREE.CylinderGeometry(.14, .16, .07, 12), M(0x2a2e30, .5)); lid.position.y = 1.32; g.add(lid);
    const label = mesh(new THREE.PlaneGeometry(.45, .12), M(0xcccccc, .6, 0, { transparent: true, opacity: .8 })); label.position.set(0, .88, .625); g.add(label);
    return g;
  },
  water_drum() {
    const g = new THREE.Group(); const m = mesh(new THREE.CylinderGeometry(.46, .42, .5, 20, 1, true), M(0x15181a, .5, .2, { side: THREE.DoubleSide })); m.position.y = .25; g.add(m);
    const w = mesh(new THREE.CircleGeometry(.43, 20), M(0x23302a, .1, .3)); w.rotation.x = -Math.PI / 2; w.position.y = .4; g.add(w);
    const rim = mesh(new THREE.TorusGeometry(.46, .025, 6, 22), M(0x0c0e0f, .5)); rim.rotation.x = Math.PI / 2; rim.position.y = .5; g.add(rim); return g;
  },
  bench_colored(it) {
    const g = new THREE.Group(), cols = [0xe8c23a, 0x3d78b8, 0xc94a3a, 0x4d9a58, 0xe89ab0, 0x3a9ab0], rnd = rng((it.seed || 3));
    const iron = M(0xefece6, .45, .2);
    for (let i = 0; i < 7; i++) { const s = mesh(new THREE.BoxGeometry(.075, .035, 1.6), M(cols[i % cols.length], .75)); s.position.set(-.22 + i * .085, .47 + (i > 5 ? 0 : 0), 0); s.rotation.x = 0; g.add(s); }
    for (let i = 0; i < 5; i++) { const s = mesh(new THREE.BoxGeometry(.035, .075, 1.6), M(cols[(i + 2) % cols.length], .75)); s.position.set(-.31, .6 + i * .095, 0); s.rotation.z = -.2; g.add(s); }
    for (const z of [-.76, .76]) { const leg = mesh(new THREE.BoxGeometry(.5, .5, .04), iron); leg.position.set(-.1, .26, z); g.add(leg); const arm = mesh(new THREE.TorusGeometry(.12, .02, 5, 12, Math.PI * 1.4), iron); arm.position.set(.18, .6, z); g.add(arm); const back = mesh(new THREE.BoxGeometry(.04, .55, .04), iron); back.position.set(-.31, .75, z); back.rotation.z = -.2; g.add(back); }
    g.rotation.y = -Math.PI / 2; const o = new THREE.Group(); o.add(g); return o;
  },
  bench_wood(it) {
    const g = new THREE.Group(), w = M(0xffffff, .8, 0, { map: TX.wood('brown') }), iron = M(0x1c1c1c, .5, .6);
    for (let i = 0; i < 4; i++) { const s = mesh(box(1.6, .03, .09, 1, 1), w); s.position.set(0, .45, -.18 + i * .12); g.add(s); }
    for (let i = 0; i < 3; i++) { const s = mesh(box(1.6, .09, .03, 1, 1), w); s.position.set(0, .62 + i * .12, -.26); s.rotation.x = -.15; g.add(s); }
    for (const x of [-.7, .7]) { const l = mesh(new THREE.BoxGeometry(.04, .45, .5), iron); l.position.set(x, .22, -.05); g.add(l); const l2 = mesh(new THREE.BoxGeometry(.04, .5, .04), iron); l2.position.set(x, .6, -.26); g.add(l2); }
    return g;
  },
  cabinet() {
    const g = new THREE.Group(); const wd = M(0xb98a58, .8, 0, { map: TX.wood('light') });
    g.add(at(mesh(new THREE.BoxGeometry(1.1, 1.6, 1.4), wd), 0, .8, 0));
    const door = mesh(new THREE.BoxGeometry(.04, 1.3, .6), M(0xc9976a, .7)); door.position.set(.57, .8, .35); g.add(door);
    const roof = mesh(new THREE.BoxGeometry(1.7, .04, 2.0), M(0x7d8387, .45, .6)); roof.position.set(.0, 1.95, 0); roof.rotation.z = .12; g.add(roof);
    for (const z of [-.8, .8]) g.add(at(mesh(new THREE.BoxGeometry(.06, 1.95, .06), M(0x555555, .5, .6)), .72, .97, z));
    return g;
  },
  pot_plants(it) {
    const g = new THREE.Group(), n = it.n ?? 6, rnd = rng((it.seed || 2) + 9), terr = M(0xb4553a, .85);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * .62 + (rnd() - .5) * .1, z = (rnd() - .5) * .25, sz = .8 + rnd() * .5;
      const pot = mesh(new THREE.CylinderGeometry(.19 * sz, .13 * sz, .26 * sz, 12), terr); pot.position.set(x, .13 * sz, z); g.add(pot);
      const p = buildPlant({ t: rnd() < .5 ? 'shrub' : 'ixora', seed: i * 13 + 1 }); p.scale.setScalar(.2 * sz); p.position.set(x, .24 * sz, z); g.add(p);
    }
    return g;
  },
  birdhouse() {
    const g = new THREE.Group(); g.add(at(mesh(new THREE.CylinderGeometry(.04, .04, 1.9, 8), M(0x2f6a44, .6)), 0, .95, 0));
    const house = mesh(new THREE.BoxGeometry(.7, .4, .5), M(0x8a5a32, .8, 0, { map: TX.wood('dark') })); house.position.y = 2.0; g.add(house);
    const roof = mesh(new THREE.ConeGeometry(.55, .3, 4), M(0x44342a, .8)); roof.rotation.y = Math.PI / 4; roof.position.y = 2.35; g.add(roof);
    const base = mesh(new THREE.BoxGeometry(.9, .05, .7), M(0x6a4a2e, .8)); base.position.y = 1.78; g.add(base); return g;
  },
  lamp_post(it) {
    const g = new THREE.Group(); g.add(at(mesh(new THREE.CylinderGeometry(.045, .06, 1.6, 8), M(0xf0eee8, .5)), 0, .8, 0));
    g.add(at(mesh(new THREE.CylinderGeometry(.12, .12, .06, 10), M(0xe8e6e0, .5)), 0, .03, 0));
    const globe = mesh(new THREE.SphereGeometry(.15, 14, 10), M(0xfffaf0, .3, 0, { emissive: 0xffe9b0, emissiveIntensity: 0 }), { cast: false }); globe.position.y = 1.72; globe.name = 'lampglobe'; g.add(globe);
    const cap = mesh(new THREE.ConeGeometry(.17, .12, 12), M(0xdedcd6, .5)); cap.position.y = 1.9; g.add(cap);
    const pl = new THREE.PointLight(0xffd9a0, 0, 9, 1.6); pl.position.y = 1.72; pl.userData.lamp = true; g.add(pl); return g;
  },
  garden_lamp() {
    const g = new THREE.Group(); g.add(at(mesh(new THREE.CylinderGeometry(.03, .04, .75, 8), M(0x222428, .5, .6)), 0, .37, 0));
    const head = mesh(new THREE.CylinderGeometry(.1, .1, .16, 10), M(0xfff6dc, .3, 0, { emissive: 0xffe0a0, emissiveIntensity: 0 }), { cast: false }); head.position.y = .83; head.name = 'lampglobe'; g.add(head);
    const cap = mesh(new THREE.ConeGeometry(.14, .08, 10), M(0x222428, .5, .6)); cap.position.y = .95; g.add(cap);
    const pl = new THREE.PointLight(0xffd9a0, 0, 7, 1.7); pl.position.y = .85; pl.userData.lamp = true; g.add(pl); return g;
  },
  gas_cylinder(it) {
    const g = new THREE.Group(), red = M(0xb8402c, .45, .3);
    g.add(at(mesh(new THREE.CylinderGeometry(.15, .15, .5, 14), red), 0, .3, 0));
    const top = mesh(new THREE.SphereGeometry(.15, 14, 6, 0, 6.3, 0, 1.2), red); top.position.y = .55; g.add(top);
    g.add(at(mesh(new THREE.CylinderGeometry(.04, .04, .1, 8), M(0x888, .4, .6)), 0, .72, 0)); g.add(at(mesh(new THREE.CylinderGeometry(.14, .14, .05, 12), red), 0, .04, 0)); return g;
  },
  rubble(it) {
    const g = new THREE.Group(), rnd = rng(7);
    for (let i = 0; i < 4; i++) { const b = mesh(new THREE.BoxGeometry(.5, .14, .32), M(0xc8bea4, .95)); b.position.set(i % 2 * .35 - .1, .08 + Math.floor(i / 2) * .14, (i > 2 ? .3 : 0)); b.rotation.y = rnd() * .6; g.add(b); }
    const tarp = mesh(new THREE.BoxGeometry(1.5, .05, 1.1), M(0xe0c864, .8)); tarp.position.set(.5, .03, .6); tarp.rotation.y = .5; g.add(tarp);
    const tarp2 = mesh(new THREE.BoxGeometry(1.0, .12, .7), M(0xe6d17a, .85)); tarp2.position.set(.6, .09, .5); tarp2.rotation.set(.08, .3, .05); g.add(tarp2);
    const pipe = mesh(new THREE.CylinderGeometry(.04, .04, .7, 8), M(0xf0f0ec, .5)); pipe.rotation.set(0, .4, Math.PI / 2); pipe.position.set(.9, .06, 1.0); g.add(pipe); return g;
  },
  woodpile(it) {
    const g = new THREE.Group(), rnd = rng((it.seed || 1) + 4), bark = M(0xffffff, .95, 0, { map: TX.bark('rough') });
    for (let r = 0; r < 4; r++) for (let i = 0; i < 9 - r; i++) { const l = mesh(new THREE.CylinderGeometry(.06 + rnd() * .03, .06 + rnd() * .03, 1.2 + rnd() * .3, 7), bark); l.rotation.z = Math.PI / 2; l.rotation.y = (rnd() - .5) * .15; l.position.set(0, .07 + r * .11, -.45 + i * .11 + r * .055 + (rnd() - .5) * .02); g.add(l); }
    return g;
  },
  // ───────────────────────── redesign objects ─────────────────────────
  pergola(it) {
    const g = new THREE.Group(), w = it.w ?? 3.6, d = it.d ?? 3.6, h = it.h ?? 2.7, wd = M(0xffffff, .8, 0, { map: TX.wood('dark') });
    for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) { const p = mesh(box(.16, h, .16, .5), wd); p.position.set(x, h / 2, z); g.add(p); }
    for (const z of [-d / 2, d / 2]) { const b = mesh(box(w + .6, .2, .1, 1), wd); b.position.set(0, h - .05, z + (z < 0 ? -.09 : .09)); g.add(b); }
    for (let i = 0; i <= Math.round(d / .38); i++) { const r = mesh(box(.08, .14, w + .5, 1), wd); r.position.set(-w / 2 - .25 + 0, h + .1, 0); r.rotation.y = Math.PI / 2; r.position.set(0, h + .1, -d / 2 + i * (d / Math.round(d / .38))); r.scale.set(1, 1, 1); const rr = mesh(box(w + .5, .08, .1, 1), wd); rr.position.set(0, h + .12, -d / 2 + i * (d / Math.round(d / .38))); g.add(rr); }
    for (const z of [-d / 2 + .1, d / 2 - .1]) for (const x of [-w / 2 + .1, w / 2 - .1]) { }
    return g;
  },
  gazebo(it) {
    const g = new THREE.Group(), r = (it.w ?? 3.6) / 2, wd = M(0xf0ece2, .7), tile = M(0xffffff, .8, 0, { map: TX.roofTile() }); tile.map.repeat.set(3, 3);
    g.add(at(mesh(new THREE.CylinderGeometry(r + .15, r + .2, .22, 8), M(0xb0aaa0, .9)), 0, .11, 0));
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; const p = mesh(new THREE.CylinderGeometry(.06, .06, 2.5, 8), wd); p.position.set(Math.cos(a) * r, 1.45, Math.sin(a) * r); g.add(p); const bal = mesh(new THREE.BoxGeometry(.04, .8, 2 * r * Math.sin(Math.PI / 8) - .1), wd); bal.position.set(Math.cos(a + Math.PI / 8) * r * .98, .65, Math.sin(a + Math.PI / 8) * r * .98); bal.rotation.y = -(a + Math.PI / 8); if (i !== 0) g.add(bal); }
    const ring = mesh(new THREE.TorusGeometry(r, .05, 6, 8), wd); ring.rotation.x = Math.PI / 2; ring.rotation.z = Math.PI / 8; ring.position.y = 2.65; g.add(ring);
    const roof = mesh(new THREE.ConeGeometry(r + .5, 1.25, 8), tile); roof.position.y = 3.2; roof.rotation.y = Math.PI / 8; g.add(roof); return g;
  },
  pond(it) {
    const g = new THREE.Group(), w = it.w ?? 3.6, d = it.d ?? 2.6, rnd = rng((it.seed || 1) + 2), N = 26;
    const pts = []; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, n = 1 + (TX.pnoise(Math.cos(a) * 1.5 + 4, Math.sin(a) * 1.5 + 4, 64, 64, 3) - .5) * .34; pts.push(new THREE.Vector2(Math.cos(a) * w / 2 * n, Math.sin(a) * d / 2 * n)); }
    const shape = new THREE.Shape(pts); const geo = new THREE.ShapeGeometry(shape, 1); geo.rotateX(-Math.PI / 2);
    const water = mesh(geo, M(0x1f4a4a, .04, .1, { transparent: true, opacity: .93, envMapIntensity: 1.6 }), { cast: false }); water.position.y = .06; g.add(water);
    const bed = mesh(geo.clone(), M(0x2b2a22, 1), { cast: false }); bed.position.y = .02; g.add(bed);
    const stone = M(0xffffff, .95, 0, { map: TX.photoTex('paver'), color: 0xb0aca4 });
    for (let i = 0; i < N; i++) { const p = pts[i], q = pts[(i + 1) % N]; const s = mesh(new THREE.DodecahedronGeometry(.17 + rnd() * .1, 0), stone); s.scale.set(1.3, .62, 1); s.position.set((p.x + q.x) / 2 * 1.06, .1, -(-(p.y + q.y) / 2) * 1.06); s.position.z = (p.y + q.y) / 2 * 1.06; s.rotation.y = rnd() * 3; g.add(s); }
    return g;
  },
  pool(it) {
    const g = new THREE.Group(), w = it.w ?? 6, d = it.d ?? 3;
    const cope = M(0xe9e4d6, .6);
    for (const [sx, sz, px, pz] of [[w + .9, .45, 0, d / 2 + .22], [w + .9, .45, 0, -d / 2 - .22], [.45, d, w / 2 + .22, 0], [.45, d, -w / 2 - .22, 0]]) { const b = mesh(new THREE.BoxGeometry(sx, .14, sz), cope); b.position.set(px, .07, pz); g.add(b); }
    const water = mesh(new THREE.PlaneGeometry(w, d), M(0x2fa6b8, .04, .05, { transparent: true, opacity: .86, envMapIntensity: 1.8, emissive: 0x0a3a44, emissiveIntensity: .5 }), { cast: false }); water.rotation.x = -Math.PI / 2; water.position.y = .02; g.add(water);
    const floor = mesh(new THREE.PlaneGeometry(w, d), M(0x1b6a86, .8), { cast: false }); floor.rotation.x = -Math.PI / 2; floor.position.y = -.4; g.add(floor);
    for (const [sx, sz, px, pz] of [[w, .05, 0, d / 2], [w, .05, 0, -d / 2], [.05, d, w / 2, 0], [.05, d, -w / 2, 0]]) { const b = mesh(new THREE.BoxGeometry(sx, .45, sz), M(0x2a8aa0, .6)); b.position.set(px, -.18, pz); g.add(b); }
    return g;
  },
  fountain() {
    const g = new THREE.Group(), st = M(0xcfc8b8, .8);
    g.add(at(mesh(new THREE.CylinderGeometry(1.15, 1.2, .5, 20), st), 0, .25, 0));
    const w = mesh(new THREE.CircleGeometry(1.0, 20), M(0x2a6a70, .03, .1, { transparent: true, opacity: .9 }), { cast: false }); w.rotation.x = -Math.PI / 2; w.position.y = .45; g.add(w);
    g.add(at(mesh(new THREE.CylinderGeometry(.14, .2, .9, 12), st), 0, .9, 0));
    g.add(at(mesh(new THREE.CylinderGeometry(.55, .22, .2, 16), st), 0, 1.4, 0));
    const jet = mesh(new THREE.ConeGeometry(.1, .8, 8, 1, true), M(0xcfeefa, .1, 0, { transparent: true, opacity: .45 }), { cast: false }); jet.position.y = 1.9; g.add(jet);
    return g;
  },
  fire_pit() {
    const g = new THREE.Group(), st = M(0xffffff, .95, 0, { map: TX.photoTex('paver'), color: 0x8a867c }), rnd = rng(5);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const s = mesh(new THREE.BoxGeometry(.3, .26, .22), st); s.position.set(Math.cos(a) * .62, .13, Math.sin(a) * .62); s.rotation.y = -a; g.add(s); }
    for (let i = 0; i < 5; i++) { const l = mesh(new THREE.CylinderGeometry(.05, .05, .6, 6), M(0x2a1c12, 1)); l.rotation.set(Math.PI / 2 - .4, i * 1.2, 0); l.position.set(0, .15, 0); g.add(l); }
    g.add(at(mesh(new THREE.CircleGeometry(.5, 14), M(0x1c1815, 1), { cast: false }), 0, .02, 0)).rotation.x = 0; return g;
  },
  table_set(it) {
    const g = new THREE.Group(), wd = M(0xffffff, .75, 0, { map: TX.wood('light') }), iron = M(0xf1efe9, .45, .3);
    g.add(at(mesh(new THREE.CylinderGeometry(.55, .55, .04, 20), wd), 0, .74, 0)); g.add(at(mesh(new THREE.CylinderGeometry(.04, .07, .72, 10), iron), 0, .37, 0));
    for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + .4; const c = new THREE.Group(); c.add(at(mesh(new THREE.CylinderGeometry(.22, .22, .035, 14), wd), 0, .45, 0)); for (const [dx, dz] of [[.14, .14], [-.14, .14], [.14, -.14], [-.14, -.14]]) c.add(at(mesh(new THREE.CylinderGeometry(.016, .016, .45, 6), iron), dx, .22, dz)); const bk = mesh(new THREE.BoxGeometry(.4, .3, .03), iron); bk.position.set(0, .7, -.2); c.add(bk); c.position.set(Math.cos(a) * .85, 0, Math.sin(a) * .85); c.rotation.y = -a + Math.PI / 2 + Math.PI; g.add(c); }
    if (it.umbrella !== false) { g.add(at(mesh(new THREE.CylinderGeometry(.02, .02, 2.2, 6), iron), 0, 1.1, 0)); const u = mesh(new THREE.ConeGeometry(1.45, .4, 10, 1, true), M(0xe6d6a8, .85, 0, { side: THREE.DoubleSide })); u.position.y = 2.2; g.add(u); }
    return g;
  },
  swing() {
    const g = new THREE.Group(), wd = M(0xffffff, .8, 0, { map: TX.wood('dark') });
    for (const x of [-1.2, 1.2]) for (const s of [-1, 1]) { const p = mesh(new THREE.CylinderGeometry(.06, .06, 2.7, 8), wd); p.position.set(x, 1.3, s * .5); p.rotation.x = -s * .22; g.add(p); }
    const top = mesh(new THREE.CylinderGeometry(.07, .07, 2.6, 8), wd); top.rotation.z = Math.PI / 2; top.position.y = 2.55; g.add(top);
    for (const x of [-.3, .3]) { const r = mesh(new THREE.CylinderGeometry(.01, .01, 2.0, 4), M(0xc9b27a, .9)); r.position.set(x, 1.55, 0); g.add(r); }
    g.add(at(mesh(new THREE.BoxGeometry(.75, .04, .26), wd), 0, .52, 0)); return g;
  },
  planter_box(it) {
    const g = new THREE.Group(), w = it.w ?? 1.6; const wd = M(0xffffff, .85, 0, { map: TX.wood('dark') });
    g.add(at(mesh(box(w, .5, .5, 1), wd), 0, .25, 0)); const soil = mesh(new THREE.BoxGeometry(w - .08, .02, .42), M(0x2d2018, 1)); soil.position.y = .5; g.add(soil);
    const p = buildPlant({ t: 'flower_bed', seed: 4, color: 'orange' }); p.scale.set(w / 2.5, .6, .22); p.position.y = .42; g.add(p); return g;
  },
  raised_bed(it) {
    // stone-edged raised bed: two courses of dark, chunky volcanic stones around a mounded soil bed (as in the photos)
    const g = new THREE.Group(), w = it.w ?? 6, d = it.d ?? 3, rnd = rng((it.seed || 1) + 11);
    const st = M(0xffffff, .96, 0, { map: TX.photoTex('paver', { flat: true }), color: 0x4a4843, bumpMap: TX.photoTex('paver', { flat: true }), bumpScale: 3 });
    const soilTex = TX.soil().clone(); soilTex.repeat.set(w / 1.4, d / 1.4); soilTex.needsUpdate = true;
    const soil = mesh(new THREE.BoxGeometry(w - .25, .44, d - .25), M(0xffffff, 1, 0, { map: soilTex })); soil.position.y = .22; g.add(soil);
    const mound = mesh(new THREE.BoxGeometry(w - .5, .08, d - .5), M(0xffffff, 1, 0, { map: soilTex })); mound.position.y = .47; g.add(mound);
    const gb = new GeoBuilder(), stone = new THREE.DodecahedronGeometry(.25, 1), P = stone.attributes.position;
    for (let i = 0; i < P.count; i++) { const k = 1 + (TX.pnoise(P.getX(i) * 7 + 3, P.getZ(i) * 7 + P.getY(i) * 5, 64, 64, 8) - .5) * .35; P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k); }
    stone.computeVertexNormals();
    const course = (y, off) => {
      const edge = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(L / .36)); for (let i = 0; i < n; i++) { const t = (i + .5 + off) / n, m = new THREE.Matrix4(); m.compose(v3(ax + (bx - ax) * Math.min(1, t), y + rnd() * .05, az + (bz - az) * Math.min(1, t) + (rnd() - .5) * .06), new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 6, rnd() * 3)), v3(1.15 + rnd() * .6, .8 + rnd() * .35, 1.05 + rnd() * .35)); gb.merge(stone, m); } };
      edge(-w / 2, -d / 2, w / 2, -d / 2); edge(w / 2, -d / 2, w / 2, d / 2); edge(w / 2, d / 2, -w / 2, d / 2); edge(-w / 2, d / 2, -w / 2, -d / 2);
    };
    course(.2, 0); course(.42, .5);
    g.add(mesh(gb.build(), st)); return g;
  },
  stepping_stones(it) {
    const g = new THREE.Group(), n = it.n ?? 6, rnd = rng((it.seed || 3)), st = M(0xffffff, .95, 0, { map: TX.photoTex('paver'), color: 0xc2beb2 });
    for (let i = 0; i < n; i++) { const s = mesh(new THREE.CylinderGeometry(.3 + rnd() * .06, .32, .07, 9), st); s.position.set((i - (n - 1) / 2) * .78, .035, Math.sin(i * 1.3) * .16); s.rotation.y = rnd() * 3; s.scale.set(1, 1, .8 + rnd() * .3); g.add(s); }
    return g;
  },
  hedge_row(it) {
    const g = new THREE.Group(), L = it.len ?? 4, h = it.h ?? 1.0, geo = box(L, h, .7, 1.0, 1.0);
    const tex = TX.hedgeTex('dark'); const m = mesh(geo, M(0xffffff, .95, 0, { map: tex })); m.position.y = h / 2; g.add(m);
    const top = mesh(new THREE.BoxGeometry(L, .02, .7), M(0xffffff, 1, 0, { map: tex })); top.position.y = h; g.add(top); return g;
  },
  wall_segment(it) {
    const g = new THREE.Group(), L = it.len ?? 3, h = it.h ?? 0.9, p = M(0xffffff, .95, 0, { map: TX.plaster('grey') });
    g.add(at(mesh(box(L, h, .24, 3, 3), p), 0, h / 2, 0)); g.add(at(mesh(new THREE.BoxGeometry(L + .06, .06, .32), M(0xb9b4a8, .8)), 0, h + .03, 0)); return g;
  },
  fence_panel(it) {
    const g = new THREE.Group(), L = it.len ?? 2.4, wd = M(0xffffff, .8, 0, { map: TX.wood('light') }), n = Math.round(L / .14);
    for (let i = 0; i < n; i++) { const b = mesh(new THREE.BoxGeometry(.09, .95, .02), wd); b.position.set(-L / 2 + (i + .5) * L / n, .5, 0); g.add(b); }
    for (const y of [.25, .75]) g.add(at(mesh(new THREE.BoxGeometry(L, .06, .04), wd), 0, y, -.03));
    for (const x of [-L / 2, L / 2]) g.add(at(mesh(new THREE.BoxGeometry(.08, 1.1, .08), wd), x, .55, 0)); return g;
  },
  arch(it) {
    const g = new THREE.Group(), wd = M(0xffffff, .8, 0, { map: TX.wood('dark') });
    for (const x of [-.75, .75]) g.add(at(mesh(new THREE.BoxGeometry(.1, 2.3, .1), wd), x, 1.15, 0));
    const arc = mesh(new THREE.TorusGeometry(.75, .045, 6, 14, Math.PI), wd); arc.position.y = 2.3; g.add(arc);
    const rnd = rng(8), gL = new GeoBuilder(), gF = new GeoBuilder();
    for (let i = 0; i < 70; i++) { const t = rnd(), a = t * Math.PI, side = rnd() < .5; const base = v3(Math.cos(a) * .75, 2.3 + Math.sin(a) * .75, 0); const c = base.clone().add(v3((rnd() - .5) * .25, (rnd() - .5) * .25, (rnd() - .5) * .25)); const n = v3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); const right = n.clone().cross(v3(0, 1, .2)).normalize(), up = right.clone().cross(n); (rnd() < .55 ? gF : gL).card(c, right.multiplyScalar(.2), up.multiplyScalar(.2), n, [1, 1, 1]); }
    for (const x of [-.75, .75]) for (let i = 0; i < 40; i++) { const c = v3(x + (rnd() - .5) * .35, rnd() * 2.3, (rnd() - .5) * .3); const n = v3(rnd() - .5, rnd() - .5, rnd() - .5).normalize(); const right = n.clone().cross(v3(0, 1, .2)).normalize(), up = right.clone().cross(n); (rnd() < .4 ? gF : gL).card(c, right.multiplyScalar(.22), up.multiplyScalar(.22), n, [1, 1, 1]); }
    const lm = new THREE.MeshStandardMaterial({ map: TX.leafTex('plain'), alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: .8 }), fm = new THREE.MeshStandardMaterial({ map: TX.flowerTex('magenta'), alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: .8 });
    g.add(mesh(gL.build(), lm), mesh(gF.build(), fm)); return g;
  },
  deck(it) {
    const g = new THREE.Group(), w = it.w ?? 4, d = it.d ?? 3, tex = TX.wood('light').clone(); tex.repeat.set(w / .9, d / .9); tex.needsUpdate = true;
    const top = mesh(new THREE.BoxGeometry(w, .14, d), M(0xffffff, .8, 0, { map: tex })); top.position.y = .17; g.add(top);
    for (const [x, z] of [[-w / 2 + .1, -d / 2 + .1], [w / 2 - .1, -d / 2 + .1], [-w / 2 + .1, d / 2 - .1], [w / 2 - .1, d / 2 - .1]]) g.add(at(mesh(new THREE.BoxGeometry(.12, .12, .12), M(0x3a2c20, 1)), x, .06, z)); return g;
  },
  shed(it) {
    const g = new THREE.Group(), w = it.w ?? 2.4, d = it.d ?? 2, h = 2.2, wd = M(0xffffff, .85, 0, { map: TX.wood('light'), color: 0xa6b29a });
    g.add(at(mesh(box(w, h, d, 1.2), wd), 0, h / 2, 0));
    const roof = mesh(new THREE.BoxGeometry(w + .3, .06, d + .4), M(0x6d7377, .5, .5)); roof.position.y = h + .12; roof.rotation.z = .08; g.add(roof);
    const door = mesh(new THREE.BoxGeometry(.8, 1.7, .04), M(0x6a4a30, .8)); door.position.set(0, .85, d / 2 + .02); g.add(door); return g;
  },
  stone_wall_low(it) { return PROPS.wall_segment({ ...it, h: .5 }); },
};

export function buildProp(it) { const f = PROPS[it.t]; return f ? f(it) : null; }
