import * as THREE from 'three';
import { GeoBuilder, addTube, addFrond, v3 } from './geo.js';
import * as TX from './textures.js';
import { rng } from './textures.js';

const D2R = Math.PI / 180;
const cacheM = new Map();
function foliageMat(tex, { rough = .78, alpha = .5, emissive = 0 } = {}) {
  const k = tex.uuid + rough + alpha;
  if (!cacheM.has(k)) cacheM.set(k, new THREE.MeshStandardMaterial({ map: tex, alphaTest: alpha, alphaToCoverage: true, side: THREE.DoubleSide, vertexColors: true, roughness: rough, metalness: 0 }));
  return cacheM.get(k);
}
function barkMat(kind, tintHex) {
  const k = 'bark' + kind + tintHex; if (!cacheM.has(k)) cacheM.set(k, new THREE.MeshStandardMaterial({ map: TX.bark(kind), vertexColors: true, roughness: .95, color: tintHex ?? 0xffffff }));
  return cacheM.get(k);
}
const plain = (hex, rough = .8) => { const k = 'p' + hex + rough; if (!cacheM.has(k)) cacheM.set(k, new THREE.MeshStandardMaterial({ color: hex, roughness: rough })); return cacheM.get(k); };

function mesh(gb, mat, cast = true) { const m = new THREE.Mesh(gb.build(), mat); m.castShadow = cast; m.receiveShadow = true; return m; }

/** ellipsoid cluster of leaf cards */
function crown(gb, c, r, count, size, rnd, base = [1, 1, 1], opt = {}) {
  const n = v3(), right = v3(), up = v3(), p = v3(), tmp = v3();
  for (let i = 0; i < count; i++) {
    const th = rnd() * Math.PI * 2, ph = Math.acos(2 * rnd() - 1), rr = Math.pow(rnd(), opt.fill ?? .42);
    const sx = Math.sin(ph) * Math.cos(th), sy = Math.cos(ph), sz = Math.sin(ph) * Math.sin(th);
    p.set(c.x + r.x * rr * sx, c.y + r.y * rr * (sy < 0 ? sy * (opt.bottom ?? .8) : sy), c.z + r.z * rr * sz);
    n.set(sx / r.x * r.y, sy + .25, sz / r.z * r.y).normalize();
    tmp.set(rnd() - .5, rnd() - .5, rnd() - .5); n.addScaledVector(tmp, opt.chaos ?? .8).normalize();
    right.copy(n).cross(tmp.set(rnd() - .5, rnd() * .3 + .7, rnd() - .5)).normalize(); up.copy(right).cross(n).normalize();
    const s = size * (.7 + rnd() * .6) * .5, depth = .5 + .6 * rr, vr = .82 + rnd() * .36;
    const t = [base[0] * depth * vr * (opt.warm ? 1.08 : 1), base[1] * depth * vr, base[2] * depth * vr * (opt.warm ? .88 : 1)];
    gb.card(p, right.clone().multiplyScalar(s), up.clone().multiplyScalar(s), n.clone(), t);
  }
}

function sway(rnd, amt) { return (rnd() - .5) * 2 * amt; }

/** branching tree: trunk + primary + secondary branches, leaf clusters on the tips */
function branchTree(o, rnd, leafTex, { bark = 'rough', barkTint, leafAlpha = .5, leafBase = [1, 1, 1] } = {}) {
  const gBark = new GeoBuilder(), gLeaf = new GeoBuilder();
  const { h = 4, r0 = .3, nPrim = 7, len = 5, elev = 38, droop = .25, tipR = 2, tipCount = 55, size = 1.6, flat = .62, levels = 2, trunkSway = .25, fill = .42 } = o;
  // trunk
  const N = 7, tp = [], tr = [];
  for (let i = 0; i < N; i++) { const t = i / (N - 1); tp.push(v3(Math.sin(t * 3 + o.seed) * trunkSway * t + (o.lean ?? 0) * t * t * h, h * t, Math.cos(t * 2.4 + o.seed) * trunkSway * t)); tr.push(r0 * (1 - .42 * t) * (i === 0 ? 1.25 : 1)); }
  addTube(gBark, tp, tr, 12, .45);
  const top = tp[N - 1];
  const tips = [];
  const branch = (start, dir, L, r, depth) => {
    const pts = [], rad = []; const p = start.clone(), d = dir.clone();
    for (let i = 0; i <= 4; i++) { pts.push(p.clone()); rad.push(Math.max(.015, r * (1 - i / 5 * .7))); d.y -= droop * .12 + (i > 2 ? droop * .1 : 0); d.x += sway(rnd, .09); d.z += sway(rnd, .09); d.normalize(); p.addScaledVector(d, L / 4); }
    addTube(gBark, pts, rad, 7, .6);
    const end = pts[pts.length - 1];
    if (depth < levels) {
      const kids = depth === 1 ? 3 : 2;
      for (let k = 0; k < kids; k++) {
        const s = pts[Math.min(4, 2 + (k > 1 ? 1 : 0))].clone();
        const nd = d.clone().applyAxisAngle(v3(0, 1, 0), (k - (kids - 1) / 2) * (.9 + rnd() * .6)).add(v3(0, .15 + rnd() * .2, 0)).normalize();
        branch(s, nd, L * (.55 + rnd() * .15), r * .5, depth + 1);
      }
    } else tips.push(end.clone());
    if (depth === 1 && levels > 1) tips.push(end.clone().add(v3(0, .2, 0)));
  };
  for (let b = 0; b < nPrim; b++) {
    const az = (b / nPrim) * Math.PI * 2 + rnd() * .7, el = (elev * (.65 + rnd() * .7)) * D2R;
    const dir = v3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
    const t = .62 + rnd() * .38, idx = Math.floor(t * (N - 1)), s = tp[idx].clone().lerp(tp[Math.min(N - 1, idx + 1)], t * (N - 1) - idx);
    branch(s, dir, len * (.7 + rnd() * .5), r0 * .42, 1);
  }
  tips.push(top.clone().add(v3(0, .8, 0)));
  for (const t of tips) crown(gLeaf, t, v3(tipR, tipR * flat, tipR), tipCount, size, rnd, leafBase, { fill });
  const g = new THREE.Group();
  g.add(mesh(gBark, barkMat(bark, barkTint)), mesh(gLeaf, foliageMat(leafTex, { alpha: leafAlpha })));
  return g;
}

// ── trees ────────────────────────────────────────────────────────────────────
export const PLANTS = {
  raintree(it, rnd) {
    return branchTree({ seed: it.seed, h: 3.8, r0: .42, nPrim: 8, len: 6.2, elev: 34, droop: .3, tipR: 2.4, tipCount: 70, size: 1.45, flat: .5, levels: 2, trunkSway: .5, lean: .05 }, rnd, TX.featherTex('rain'), { bark: 'dark', leafBase: [1.05, 1.08, .92] });
  },
  gulmohar(it, rnd) {
    return branchTree({ seed: it.seed, h: 3.0, r0: .3, nPrim: 6, len: 5.4, elev: 30, droop: .3, tipR: 2.1, tipCount: 64, size: 1.4, flat: .45, levels: 2, trunkSway: .4, lean: -.08 }, rnd, TX.featherTex('gulmohar'), { bark: 'rough', leafBase: [1.08, 1.12, .9] });
  },
  neem(it, rnd) {
    return branchTree({ seed: it.seed, h: 2.6, r0: .26, nPrim: 6, len: 4.6, elev: 50, droop: .1, tipR: 1.9, tipCount: 50, size: 1.4, flat: .85, levels: 2 }, rnd, TX.featherTex('neem'), { bark: 'rough' });
  },
  mango(it, rnd) {
    const g = branchTree({ seed: it.seed, h: 2.2, r0: .3, nPrim: 6, len: 3.3, elev: 48, droop: .05, tipR: 2.1, tipCount: 56, size: 1.55, flat: .86, levels: 2, trunkSway: .12 }, rnd, TX.leafTex('mango'), { bark: 'dark', leafBase: [.85, .95, .75] });
    return g;
  },
  jamun(it, rnd) { return PLANTS.mango(it, rnd); },
  karanj(it, rnd) {
    return branchTree({ seed: it.seed, h: 2.6, r0: .26, nPrim: 6, len: 4.8, elev: 44, droop: .18, tipR: 1.9, tipCount: 48, size: 1.5, flat: .75, levels: 2, trunkSway: .5, lean: .12 }, rnd, TX.leafTex('karanj'), { bark: 'dark', leafBase: [1.05, 1.1, .95] });
  },
  guava(it, rnd) {
    return branchTree({ seed: it.seed, h: 1.4, r0: .1, nPrim: 5, len: 2.3, elev: 50, droop: .1, tipR: 1.2, tipCount: 34, size: .9, flat: .8, levels: 2 }, rnd, TX.leafTex('guava'), { bark: 'smooth' });
  },
  lemon(it, rnd) {
    return branchTree({ seed: it.seed, h: 1.0, r0: .07, nPrim: 5, len: 1.7, elev: 55, droop: .05, tipR: 1.0, tipCount: 30, size: .75, flat: .9, levels: 2 }, rnd, TX.leafTex('bright'), { bark: 'smooth' });
  },
  curry_tree(it, rnd) {
    return branchTree({ seed: it.seed, h: 1.5, r0: .08, nPrim: 6, len: 2.6, elev: 60, droop: 0, tipR: 1.15, tipCount: 40, size: .7, flat: .9, levels: 2, trunkSway: .1 }, rnd, TX.leafTex('curry'), { bark: 'smooth' });
  },
  ashoka(it, rnd) {  // tall narrow, Polyalthia-like
    const gB = new GeoBuilder(), gL = new GeoBuilder(); const H = 9;
    addTube(gB, [v3(0, 0, 0), v3(.05, H * .4, 0), v3(0, H * .8, .05), v3(0, H, 0)], [.17, .12, .07, .03], 7, .5);
    for (let i = 0; i < 70; i++) { const t = .12 + rnd() * .88, rad = (1 - t * .85) * 1.1 + .18, a = rnd() * 6.28; crown(gL, v3(Math.cos(a) * rad * .3, H * t, Math.sin(a) * rad * .3), v3(rad * .8, .7, rad * .8), 8, 1.05, rnd, [1, 1.05, .9], { fill: .8 }); }
    const g = new THREE.Group(); g.add(mesh(gB, barkMat('smooth')), mesh(gL, foliageMat(TX.leafTex('karanj')))); return g;
  },
  plumeria(it, rnd) {
    const gB = new GeoBuilder(), gL = new GeoBuilder(), gF = new GeoBuilder();
    for (let b = 0; b < 4; b++) {
      const az = b * 1.7 + rnd(), lean = .25 + rnd() * .3, H = 1.7 + rnd() * 1.4;
      const base = v3(Math.cos(az) * .12, 0, Math.sin(az) * .12), pts = [base.clone()];
      for (let i = 1; i <= 4; i++) pts.push(base.clone().add(v3(Math.cos(az) * lean * i * .38, H * i / 4, Math.sin(az) * lean * i * .38)));
      addTube(gB, pts, [.11, .09, .075, .06, .04], 6, .7);
      let p = pts[4].clone();
      for (let k = 0; k < 3; k++) {
        const a2 = az + (k - 1) * 1.1 + rnd() * .5, e = p.clone(), q = e.clone().add(v3(Math.cos(a2) * .75, .55 + rnd() * .3, Math.sin(a2) * .75));
        addTube(gB, [e, e.clone().lerp(q, .5).add(v3(0, .1, 0)), q], [.04, .035, .025], 5, 1);
        crown(gL, q.clone().add(v3(0, .25, 0)), v3(.85, .5, .85), 12, 1.5, rnd, [1.1, 1.1, .95], { fill: .6 });
        if (rnd() < .6) crown(gF, q.clone().add(v3(0, .35, 0)), v3(.5, .25, .5), 3, .55, rnd, [1, 1, 1], { fill: .8 });
      }
    }
    const g = new THREE.Group(); g.add(mesh(gB, barkMat('smooth')), mesh(gL, foliageMat(TX.leafTex('plumeria'))));
    if (!gF.empty) g.add(mesh(gF, foliageMat(TX.flowerTex('white')))); return g;
  },
  // ── palms ──
  coconut(it, rnd) {
    const H = 10.5 + rnd() * 2.5, lean = (it.lean ?? 8) * D2R, az = (it.leanAz ?? 0) * D2R, gB = new GeoBuilder(), gF = new GeoBuilder();
    const N = 11, pts = [], rad = [];
    for (let i = 0; i < N; i++) { const t = i / (N - 1), off = Math.sin(lean) * H * Math.pow(t, 1.45); pts.push(v3(Math.cos(az) * off, H * t * Math.cos(lean * .6), Math.sin(az) * off)); rad.push((.2 - .09 * t) * (i === 0 ? 1.3 : 1) + (i === 1 ? .02 : 0)); }
    addTube(gB, pts, rad, 14, .42);
    const top = pts[N - 1];
    const nf = 26, ph = (az + Math.PI) * 0 ;
    for (let i = 0; i < nf; i++) {
      const a = i * 2.39996 + rnd() * .2, t = i / nf, pitch = (74 - 80 * Math.pow(t, .9)) * D2R + (rnd() - .5) * .12;
      addFrond(gF, { origin: top.clone().add(v3(0, .1 * t, 0)), dirH: v3(Math.cos(a), 0, Math.sin(a)), pitch0: pitch, bend: (.5 + t * .95) , length: 3.5 + rnd() * 1.1 + (1 - t) * .5, width: 1.25, vAngle: .6 + t * .3, segs: 13, tint: [.9 + rnd() * .22, .95 + rnd() * .12, .85 + rnd() * .1], rand: rnd, sagFn: (u) => .55 + .45 * Math.sin(Math.min(1, u * 1.15) * Math.PI * .98 + .1) });
    }
    const g = new THREE.Group(); g.add(mesh(gB, barkMat('coconut')), mesh(gF, foliageMat(TX.frondTex('coconut'), { alpha: .42 })));
    for (let k = 0; k < 7; k++) { const a = k * .9 + rnd(), s = new THREE.Mesh(new THREE.SphereGeometry(.14, 8, 6), plain(0x6f8a3e)); s.position.copy(top).add(v3(Math.cos(a) * .3, -.25 - rnd() * .15, Math.sin(a) * .3)); s.castShadow = true; g.add(s); }
    return g;
  },
  royal_palm(it, rnd) {
    const H = 13, gB = new GeoBuilder(), gF = new GeoBuilder();
    addTube(gB, [v3(0, 0, 0), v3(.03, H * .5, 0), v3(0, H, .03)], [.3, .21, .17], 10, .4);
    const g = new THREE.Group(), top = v3(0, H, 0);
    const gT = new GeoBuilder(); addTube(gT, [v3(0, H - .1, 0), v3(0, H + 1.2, 0)], [.15, .12], 8, 1);
    for (let i = 0; i < 18; i++) { const a = i * 2.39996, t = i / 18; addFrond(gF, { origin: top.clone().add(v3(0, 1, 0)), dirH: v3(Math.cos(a), 0, Math.sin(a)), pitch0: (60 - 55 * t) * D2R, bend: .6 + t * .9, length: 3.6, width: 1.2, vAngle: .45, segs: 12, tint: [.95, 1, .9], sagFn: (u) => .6 + .4 * Math.sin(u * 3) }); }
    g.add(mesh(gB, barkMat('smooth')), mesh(gT, plain(0x6d8c3a)), mesh(gF, foliageMat(TX.frondTex('coconut'), { alpha: .42 }))); return g;
  },
  areca(it, rnd) {
    const gB = new GeoBuilder(), gF = new GeoBuilder(), n = 6 + Math.floor(rnd() * 4);
    for (let s = 0; s < n; s++) {
      const a = s * 2.4 + rnd(), H = 2.4 + rnd() * 3.2, lean = .1 + rnd() * .22, bx = Math.cos(a) * .22, bz = Math.sin(a) * .22;
      const pts = [v3(bx, 0, bz), v3(bx + Math.cos(a) * lean * H * .25, H * .5, bz + Math.sin(a) * lean * H * .25), v3(bx + Math.cos(a) * lean * H, H, bz + Math.sin(a) * lean * H)];
      addTube(gB, pts, [.045, .035, .028], 6, 1.2);
      const top = pts[2];
      for (let f = 0; f < 8; f++) { const fa = f * 2.4 + rnd() * .5; addFrond(gF, { origin: top.clone(), dirH: v3(Math.cos(fa), 0, Math.sin(fa)), pitch0: (52 - f * 4) * D2R, bend: .75 + f * .1, length: 1.55 + rnd() * .5, width: .6, vAngle: .5, segs: 6, tint: [.8 + rnd() * .25, .9 + rnd() * .15, .8], sagFn: (u) => .55 + .45 * Math.sin(Math.min(1, u * 1.2) * 3) }); }
    }
    const g = new THREE.Group(); g.add(mesh(gB, barkMat('bamboo')), mesh(gF, foliageMat(TX.frondTex('areca'), { alpha: .4 }))); return g;
  },
  banana(it, rnd) {
    const gB = new GeoBuilder(), gF = new GeoBuilder(), n = 1 + Math.floor(rnd() * 2);
    for (let s = 0; s < n; s++) {
      const ox = (rnd() - .5) * 1.0, oz = (rnd() - .5) * 1.0, H = 2.4 + rnd() * 1.1;
      addTube(gB, [v3(ox, 0, oz), v3(ox + .05, H * .5, oz), v3(ox, H, oz)], [.17, .14, .11], 8, .8);
      const nl = 7 + Math.floor(rnd() * 2);
      for (let l = 0; l < nl; l++) { const a = l * 2.4 + rnd() * .4; addFrond(gF, { origin: v3(ox, H, oz), dirH: v3(Math.cos(a), 0, Math.sin(a)), pitch0: (56 - l * 4 + rnd() * 10) * D2R, bend: .8 + rnd() * .5, length: 2.0 + rnd() * .6, width: .55, vAngle: .22, segs: 12, tint: [.9 + rnd() * .2, .95 + rnd() * .15, .8], sagFn: (u) => .35 + .65 * Math.sin(Math.min(1, u * 1.1) * Math.PI * .95 + .08) }); }
    }
    const g = new THREE.Group(); g.add(mesh(gB, barkMat('banana')), mesh(gF, foliageMat(TX.bananaLeafTex(), { alpha: .4, rough: .6 }))); return g;
  },
  bamboo(it, rnd) {
    const gB = new GeoBuilder(), gL = new GeoBuilder();
    for (let i = 0; i < 14; i++) {
      const a = rnd() * 6.28, d = rnd() * .5, H = 5 + rnd() * 4, lean = .08 + rnd() * .12, bx = Math.cos(a) * d, bz = Math.sin(a) * d;
      const pts = []; for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push(v3(bx + Math.cos(a) * lean * H * t * t, H * t, bz + Math.sin(a) * lean * H * t * t)); }
      addTube(gB, pts, [.03, .03, .027, .025, .02, .017, .012], 5, 2);
      const top = pts[6]; for (let k = 0; k < 4; k++) crown(gL, v3(top.x, H * (1 - k * .08), top.z), v3(.85, .5, .85), 9, 1, rnd, [1.05, 1.15, .8], { fill: .6 });
    }
    const g = new THREE.Group(); g.add(mesh(gB, barkMat('bamboo')), mesh(gL, foliageMat(TX.leafTex('curry')))); return g;
  },
  // ── conifers & shrubs ──
  thuja(it, rnd) {
    const gL = new GeoBuilder(), H = 2.4;
    for (let i = 0; i < 330; i++) { const t = Math.pow(rnd(), .9), y = .25 + t * H, rad = Math.pow(1 - t, .75) * .55 + .06, a = rnd() * 6.28, rr = Math.sqrt(rnd()) * rad; const c = v3(Math.cos(a) * rr, y, Math.sin(a) * rr); const n = v3(Math.cos(a), .3, Math.sin(a)).normalize(), right = n.clone().cross(v3(0, 1, 0)).normalize(), up = right.clone().cross(n); const s = .38 * (.8 + rnd() * .5); gL.card(c, right.multiplyScalar(s), up.multiplyScalar(s), n, [.55 + .5 * rr / (rad + .01) , .62 + .5 * rr / (rad + .01), .5]); }
    const g = new THREE.Group(); g.add(mesh(gL, foliageMat(TX.thujaTex()))); return g;
  },
  topiary(it, rnd) {
    const geo = new THREE.IcosahedronGeometry(.8, 4), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + (TX.pnoise(x * 3 + 5, z * 3 + y * 2, 64, 64, 5) - .5) * .18; p.setXYZ(i, x * n * 1.25, Math.max(y * n * .78, -.45) * 1, z * n * 1.1); }
    geo.computeVertexNormals(); const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: TX.hedgeTex('dark'), roughness: .9 })); m.position.y = .5; m.castShadow = m.receiveShadow = true;
    m.material.map.repeat.set(2, 2); const g = new THREE.Group(); g.add(m); return g;
  },
  shrub(it, rnd) {
    const gL = new GeoBuilder(); crown(gL, v3(0, .7, 0), v3(.95, .65, .95), 150, .62, rnd, [.95, 1.05, .85], { fill: .55 }); crown(gL, v3(.4, .5, .3), v3(.6, .45, .6), 50, .5, rnd, [1, 1.1, .9]);
    const g = new THREE.Group(); g.add(mesh(gL, foliageMat(TX.leafTex('plain')))); return g;
  },
  ixora(it, rnd) { return flowerShrub(rnd, 'red', 1.0); },
  hibiscus(it, rnd) { return flowerShrub(rnd, 'pink', 1.25, TX.leafTex('bright')); },
  bougainvillea(it, rnd) {
    const g = flowerShrub(rnd, 'magenta', 1.7); g.scale.set(1.2, 1.1, 1.2); return g;
  },
  marigold_bed(it, rnd) { return flowerBed(rnd, 'orange'); },
  flower_bed(it, rnd) { return flowerBed(rnd, it.color || 'pink'); },
  agave(it, rnd) {
    const gF = new GeoBuilder(), n = 20;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + rnd() * .3, up = (.15 + (i / n) * 1.1) , L = .85 + rnd() * .3;
      const base = v3(0, .1, 0), dir = v3(Math.cos(a), 0, Math.sin(a)), pts = [];
      let p = base.clone(), pitch = up * .9 + .25;
      const side = v3(-dir.z, 0, dir.x), strip = [];
      for (let k = 0; k <= 6; k++) { const t = k / 6; const ang = pitch - t * t * (.9 + rnd() * .1); p.addScaledVector(v3(dir.x * Math.cos(ang), Math.sin(ang), dir.z * Math.cos(ang)), L / 6); const w = .06 * (1 - Math.pow(t, 1.6)) + .003; const tone = .7 + .4 * t * rnd(); strip.push([p.clone().addScaledVector(side, w), p.clone().addScaledVector(side, -w), tone]); }
      const ids = strip.map(s => [gF.vert(s[0], v3(0, 1, 0), [0, 0], [s[2] * .45, s[2] * .85, s[2] * .6]), gF.vert(s[1], v3(0, 1, 0), [0, 0], [s[2] * .45, s[2] * .85, s[2] * .6])]);
      for (let k = 0; k < 6; k++) { gF.tri(ids[k][0], ids[k][1], ids[k + 1][0]); gF.tri(ids[k][1], ids[k + 1][1], ids[k + 1][0]); }
    }
    const m = new THREE.Mesh(gF.build(), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .6, color: 0xffffff })); m.castShadow = true; const g = new THREE.Group(); g.add(m); return g;
  },
  grass_clump(it, rnd) {
    const gL = new GeoBuilder(); crown(gL, v3(0, .4, 0), v3(.5, .4, .5), 26, .7, rnd, [1, 1.1, .85], { fill: .8 });
    const g = new THREE.Group(); g.add(mesh(gL, foliageMat(TX.tuftTex(), { alpha: .4 }), false)); return g;
  },
};

function flowerShrub(rnd, color, size, leafTex = TX.leafTex('plain')) {
  const gL = new GeoBuilder(), gF = new GeoBuilder();
  crown(gL, v3(0, .62 * size, 0), v3(.8 * size, .6 * size, .8 * size), 130, .55 * size, rnd, [.95, 1.05, .85], { fill: .55 });
  crown(gF, v3(0, .66 * size, 0), v3(.85 * size, .62 * size, .85 * size), 52, .58 * size, rnd, [1.1, 1.1, 1.1], { fill: .85 });
  const g = new THREE.Group(); g.add(mesh(gL, foliageMat(leafTex)), mesh(gF, foliageMat(TX.flowerTex(color)))); return g;
}
function flowerBed(rnd, color) {
  const gL = new GeoBuilder(), gF = new GeoBuilder();
  crown(gL, v3(0, .22, 0), v3(1.1, .22, 1.1), 90, .45, rnd, [.9, 1, .8], { fill: .9 });
  crown(gF, v3(0, .3, 0), v3(1.1, .18, 1.1), 55, .42, rnd, [1.1, 1.1, 1.1], { fill: .95 });
  const g = new THREE.Group(); const s = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.3, .12, 20), new THREE.MeshStandardMaterial({ map: TX.soil(), roughness: 1 })); s.position.y = .05; s.receiveShadow = true;
  g.add(s, mesh(gL, foliageMat(TX.leafTex('plain'))), mesh(gF, foliageMat(TX.flowerTex(color)))); return g;
}

export function buildPlant(it) {
  const f = PLANTS[it.t]; if (!f) return null;
  const rnd = rng((it.seed || 1) + 100);
  return f(it, rnd);
}
