import * as THREE from 'three';
import { GeoBuilder, box, v3 } from './geo.js';
import * as TX from './textures.js';
import { M, mesh } from './props.js';
import { rng } from './textures.js';
import { buildPlant } from './plants.js';
import { pointInPoly } from './ground.js';

const PI = Math.PI;

/** Build boundary walls / fences / gates from the plot polygon. Returns {group, colliders, gate:{pos,dir}} */
export function buildBoundary(SITE) {
  const group = new THREE.Group(); group.name = 'boundary';
  const colliders = [], plot = SITE.plot, n = plot.length;
  const wallTex = TX.photoTex('wall_stained'), plaqueTex = TX.photoTex('wall_plaque', { mirror: false, repeat: false });
  const wallM = M(0xffffff, .95, 0, { map: wallTex }), capM = M(0xb9b4a8, .85), postM = M(0x25282b, .5, .6);
  const tinM = new THREE.MeshStandardMaterial({ map: TX.photoTex('tinbay', { mirror: false }), roughness: .55, metalness: .35, side: THREE.DoubleSide });
  const netM = new THREE.MeshStandardMaterial({ map: TX.shadeNet(), transparent: true, opacity: .9, side: THREE.DoubleSide, roughness: 1, depthWrite: false });
  const ivyM = M(0x9fb48f, .98, 0, { map: TX.hedgeTex('dark') });
  const gateTexM = new THREE.MeshStandardMaterial({ map: TX.gateAlpha('gate_main'), alphaTest: .5, side: THREE.DoubleSide, roughness: .6, metalness: .3 });
  const pedTexM = new THREE.MeshStandardMaterial({ map: TX.gateAlpha('gate_ped'), alphaTest: .5, side: THREE.DoubleSide, roughness: .6, metalness: .3 });
  const plaqueM = M(0xffffff, .95, 0, { map: plaqueTex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const out = { gate: null, lamps: [] };
  const P = [new GeoBuilder(), new GeoBuilder(), new GeoBuilder(), new GeoBuilder(), new GeoBuilder()]; // wall, cap, post, tin(+per-geo), ivy
  const place = (geo, gb, cx, cy, cz, ry) => { const m = new THREE.Matrix4().compose(v3(cx, cy, cz), new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), ry), v3(1, 1, 1)); gb.merge(geo, m); geo.dispose(); };

  for (let i = 0; i < n; i++) {
    const A = plot[i], B = plot[(i + 1) % n], dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
    // outward normal
    let nx = uz, nz = -ux; if (pointInPoly((A[0] + B[0]) / 2 + nx * .6, (A[1] + B[1]) / 2 + nz * .6, plot)) { nx = -nx; nz = -nz; }
    const ang = Math.atan2(-uz, ux);              // yaw so local +X runs along the edge
    const parts = SITE.edges[i].parts; let fixed = 0; parts.forEach(p => { if (p.len !== 'rest') fixed += p.len; });
    let s = 0;
    for (const p of parts) {
      const len = p.len === 'rest' ? Math.max(.1, L - fixed) : p.len, s0 = s, s1 = s + len, mid = (s0 + s1) / 2; s = s1;
      const cx = A[0] + ux * mid, cz = A[1] + uz * mid, h = p.h ?? 2.2;
      const seg = [A[0] + ux * s0, A[1] + uz * s0, A[0] + ux * s1, A[1] + uz * s1];
      if (p.type === 'wall' || p.type === 'wallplaque' || p.type === 'ivywall') {
        const geo = box(len, h, .22, 3.3, 2.4, Math.random() * 2, 0);
        place(geo, p.type === 'ivywall' ? P[4] : P[0], cx, h / 2, cz, ang);
        place(new THREE.BoxGeometry(len + .02, .09, .32), P[1], cx, h + .045, cz, ang);
        if (p.type === 'ivywall') { // leafy hedge on top of the wall
          const hg = box(len, 1.0, .75, 1.1, 1.1); place(hg, P[4], cx, h + .45, cz, ang);
        }
        if (p.type === 'wallplaque') {
          const pw = Math.min(len - .2, 4.3), g = new THREE.PlaneGeometry(pw, pw * 380 / 570); const q = new THREE.Mesh(g, plaqueM);
          q.position.set(cx + ux * (len / 2 - pw / 2 - .1) + nx * .115, 1.2, cz + uz * (len / 2 - pw / 2 - .1) + nz * .115); q.rotation.y = Math.atan2(nx, nz); group.add(q);
          q.position.y = pw * 380 / 570 / 2 + .0;
        }
        colliders.push(seg);
      } else if (p.type === 'pillar') {
        place(box(.5, 2.45, .5, 2.4, 2.4), P[0], cx, 1.225, cz, ang); place(new THREE.BoxGeometry(.62, .1, .62), P[1], cx, 2.5, cz, ang);
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(.17, 12, 8), M(0xfff8e8, .3, 0, { emissive: 0xffe8b0, emissiveIntensity: 0 })); lamp.position.set(cx, 2.78, cz); lamp.name = 'lampglobe'; group.add(lamp);
        colliders.push(seg);
      } else if (p.type === 'tin') {
        const bay = 2.5, nb = Math.max(1, Math.round(len / bay)), bw = len / nb, hh = h;
        for (let b = 0; b < nb; b++) { const mx = A[0] + ux * (s0 + (b + .5) * bw), mz = A[1] + uz * (s0 + (b + .5) * bw); const g = new THREE.PlaneGeometry(bw, hh); const q = new THREE.Mesh(g, tinM); q.position.set(mx, hh / 2, mz); q.rotation.y = ang; q.castShadow = q.receiveShadow = true; group.add(q); }
        for (let b = 0; b <= nb; b++) { const px = A[0] + ux * (s0 + b * bw), pz = A[1] + uz * (s0 + b * bw); place(new THREE.BoxGeometry(.1, hh + .15, .1), P[2], px, (hh + .15) / 2, pz, ang); }
        for (const y of [.5, hh * .55, hh]) place(new THREE.BoxGeometry(len, .06, .06), P[2], cx + nx * .05, y, cz + nz * .05, ang);
        colliders.push(seg);
      } else if (p.type === 'net') {
        const g = new THREE.PlaneGeometry(len, h); const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * len / .6, uv.getY(k) * h / .6);
        const q = new THREE.Mesh(g, netM); q.position.set(cx, h / 2 + .15, cz); q.rotation.y = ang; q.renderOrder = 2; group.add(q);
        const nb = Math.max(2, Math.round(len / 2.4)); for (let b = 0; b <= nb; b++) { const px = A[0] + ux * (s0 + b * len / nb), pz = A[1] + uz * (s0 + b * len / nb); place(new THREE.CylinderGeometry(.04, .04, h + .4, 6), P[2], px, (h + .4) / 2, pz, 0); }
        colliders.push(seg);
      } else if (p.type === 'gate') {
        // two swinging leaves (photo ironwork). Viewed from the road, the left half is the C-side leaf (hinged at s1).
        const gh = len * 340 / 330, yawFor = (dx, dz) => Math.atan2(-dz, dx);
        const mkLeaf = (u0, u1) => { const g = new THREE.PlaneGeometry(len / 2, gh), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setX(k, u0 + uv.getX(k) * (u1 - u0)); const q = new THREE.Mesh(g, gateTexM); q.castShadow = true; return q; };
        const pivL = new THREE.Group(), pivR = new THREE.Group(), leafL = mkLeaf(0, .5), leafR = mkLeaf(.5, 1);
        leafL.position.set(len / 4, gh / 2 + .02, 0); leafR.position.set(-len / 4, gh / 2 + .02, 0); pivL.add(leafL); pivR.add(leafR);
        pivL.position.set(A[0] + ux * s1, 0, A[1] + uz * s1); pivR.position.set(A[0] + ux * s0, 0, A[1] + uz * s0);
        group.add(pivL, pivR);
        // open = leaves folded back flat against the inside of the road wall (as in the walkthrough photos)
        const setOpen = (open) => { const th = open ? 172 * PI / 180 : 0, c = Math.cos(th), sn = Math.sin(th), off = open ? .26 : 0;
          pivL.rotation.y = yawFor(-ux * c - nx * sn, -uz * c - nz * sn); const dRx = ux * c - nx * sn, dRz = uz * c - nz * sn; pivR.rotation.y = yawFor(-dRx, -dRz);
          pivL.position.set(A[0] + ux * s1 - nx * off, 0, A[1] + uz * s1 - nz * off); pivR.position.set(A[0] + ux * s0 - nx * off, 0, A[1] + uz * s0 - nz * off); };
        group.userData.setGateOpen = setOpen; setOpen(false);
        out.gate = { x: cx, z: cz, nx: -nx, nz: -nz, width: len, ux, uz, seg };
        place(new THREE.BoxGeometry(len, .06, .1), P[2], cx, .03, cz, ang);
      } else if (p.type === 'pedgate') {
        const gm = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.6), pedTexM); gm.position.set(cx, 1.32, cz); gm.rotation.y = Math.atan2(nx, nz) + .55; gm.castShadow = true; group.add(gm);
      }
    }
  }
  const mm = (gb, mat) => { if (gb.empty) return; const m = mesh(gb.build(), mat); group.add(m); };
  mm(P[0], wallM); mm(P[1], capM); mm(P[2], postM); mm(P[4], ivyM);
  group.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group, colliders, gate: out.gate, setGateOpen: group.userData.setGateOpen };
}

/** neighbouring buildings, trees, poles, wires — the surroundings that make the place feel real */
export function buildSurroundings() {
  const g = new THREE.Group(); g.name = 'surroundings';
  const rnd = rng(2024);
  // apartment blocks to the north
  const apt = (x, z, w, d, h, tone, ry = 0) => {
    const tex = TX.apartment(tone).clone(); tex.repeat.set(w / 10, h / 12); tex.needsUpdate = true; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const side = M(0xffffff, .9, 0, { map: tex }), roof = M(0xb0aa9e, .9);
    const geo = new THREE.BoxGeometry(w, h, d); const o = new THREE.Mesh(geo, [side, side, roof, roof, side, side]); o.position.set(x, h / 2, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; g.add(o);
    const tk = mesh(new THREE.CylinderGeometry(.9, .9, 1.5, 12), M(0x222, .6)); tk.position.set(x + w * .2, h + .75, z); g.add(tk);
  };
  apt(14, -42, 22, 12, 15, 'yellow', .12); apt(-18, -45, 16, 12, 13, 'cream', .05); apt(40, -30, 14, 10, 12, 'yellow', -.4);
  // low houses across the road
  const house = (x, z, w, d, h, tone, ry) => { const t = TX.plaster(tone).clone(); t.repeat.set(w / 4, h / 4); t.needsUpdate = true; const sm = M(0xffffff, .9, 0, { map: t, color: tone === 'cream' ? 0xe6d6b0 : 0xcfc2ae }); const o = mesh(new THREE.BoxGeometry(w, h, d), sm); o.position.set(x, h / 2, z); o.rotation.y = ry; g.add(o); const rf = mesh(new THREE.BoxGeometry(w + .4, .3, d + .4), M(0x8c8579, .9)); rf.position.set(x, h + .15, z); rf.rotation.y = ry; g.add(rf); };
  house(42, 6, 11, 12, 6.2, 'cream', -.7); house(40, 24, 10, 10, 5.5, 'grey', -.7); house(34, -20, 9, 9, 5, 'grey', -.6); house(-8, 34, 17, 9, 7, 'grey', .15); house(-44, 30, 10, 10, 5.5, 'cream', .1);
  // industrial shed to the west (plain corrugated)
  { const shed = mesh(new THREE.BoxGeometry(22, 7, 30), M(0x9a968c, .6, .35)); shed.position.set(-66, 3.5, -6); g.add(shed);
    const rf = mesh(new THREE.BoxGeometry(22.6, .4, 30.6), M(0x77706a, .6, .3)); rf.position.set(-66, 7.2, -6); g.add(rf); const s2 = mesh(new THREE.BoxGeometry(14, 5.5, 16), M(0x8e887e, .7, .2)); s2.position.set(-48, 2.75, -56); g.add(s2); }
  // utility poles with transformer + wires (across the road, as in the gate photo)
  const poles = [[27.5, 2], [30.5, -16], [24, 21], [34, 40]];
  const pm = M(0x6d6a63, .85), arm = M(0x3a3a3a, .6, .5);
  for (const [x, z] of poles) { const p = mesh(new THREE.CylinderGeometry(.1, .14, 9.5, 8), pm); p.position.set(x, 4.75, z); g.add(p); const a = mesh(new THREE.BoxGeometry(.1, .1, 2.6), arm); a.position.set(x, 8.6, z); a.rotation.y = -.7; g.add(a); const b = mesh(new THREE.BoxGeometry(.1, .1, 1.8), arm); b.position.set(x, 7.8, z); b.rotation.y = -.7; g.add(b); }
  { const [x, z] = poles[0]; const t1 = mesh(new THREE.CylinderGeometry(.3, .3, .7, 10), M(0x55606a, .5, .5)); t1.position.set(x + .6, 6.7, z + .5); g.add(t1); const t2 = t1.clone(); t2.position.set(x - .2, 6.7, z - .8); g.add(t2); }
  const wireMat = new THREE.LineBasicMaterial({ color: 0x15181a }), pts = [];
  for (let i = 0; i < poles.length - 1; i++) for (const off of [-1, -.2, .8]) {
    const a = v3(poles[i][0] + off * .5, 8.4, poles[i][1] + off * .8), b = v3(poles[i + 1][0] + off * .5, 8.4, poles[i + 1][1] + off * .8);
    let prev = a.clone(); for (let k = 1; k <= 12; k++) { const t = k / 12, p = a.clone().lerp(b, t); p.y -= Math.sin(t * PI) * .7; pts.push(prev.clone(), p.clone()); prev = p; }
  }
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), wireMat));
  // overhead wire coming over the gate (low) from the pole to the house
  { const a = v3(27.5, 8.2, 2), b = v3(-9, 4.9, -2); const pp = []; let prev = a.clone(); for (let k = 1; k <= 22; k++) { const t = k / 22, p = a.clone().lerp(b, t); p.y -= Math.sin(t * PI) * 1.6; pp.push(prev.clone(), p.clone()); prev = p; } g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pp), wireMat)); }

  // background tree belt (shared geometries, randomised transforms)
  const variants = ['raintree', 'mango', 'karanj', 'gulmohar'].map((t, i) => buildPlant({ t, seed: 70 + i * 11 }));
  const coco = [buildPlant({ t: 'coconut', seed: 5, lean: 6, leanAz: 40 }), buildPlant({ t: 'coconut', seed: 9, lean: 10, leanAz: 200 })];
  const placeTree = (src, x, z, s, r) => { const c = src.clone(); c.position.set(x, 0, z); c.scale.setScalar(s); c.rotation.y = r; g.add(c); };
  for (let i = 0; i < 46; i++) {
    const a = rnd() * PI * 2, rad = 62 + rnd() * 60, x = Math.cos(a) * rad - 5, z = Math.sin(a) * rad * .9 - 4;
    if (x > 18 && x < 34 && Math.abs(z) < 36) continue;       // keep the road corridor open
    placeTree(variants[Math.floor(rnd() * variants.length)], x, z, .55 + rnd() * .6, rnd() * 6);
  }
  for (let i = 0; i < 22; i++) { const a = rnd() * PI * 2, rad = 46 + rnd() * 70, x = Math.cos(a) * rad - 5, z = Math.sin(a) * rad * .9 - 4; if (x > 18 && x < 34 && Math.abs(z) < 36) continue; placeTree(coco[i % 2], x, z, .8 + rnd() * .5, rnd() * 6); }
  // trees right on the neighbour side of the walls (visible over the wall)
  for (const [x, z, s] of [[-37, -22, .7], [-39, -2, .6], [-38, 16, .7], [-14, 27, .65], [8, 31, .7], [-18, -33, .6], [-2, -31, .65], [30, -12, .7], [27, 38, .7], [33, 30, .6]]) placeTree(variants[Math.floor(rnd() * variants.length)], x, z, s, rnd() * 6);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
