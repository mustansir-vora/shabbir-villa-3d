import * as THREE from 'three';
import { GeoBuilder, box, v3 } from './geo.js';
import * as TX from './textures.js';
import { M, mesh } from './props.js';
import { rng } from './textures.js';
import { pointInPoly } from './ground.js';

const PI = Math.PI;

/** Build boundary walls / fences / gates from the plot polygon. Returns {group, colliders, gate:{pos,dir}} */
export function buildBoundary(SITE) {
  const group = new THREE.Group(); group.name = 'boundary';
  const colliders = [], plot = SITE.plot, n = plot.length;
  const wallTex = TX.photoTex('wall_stained'), plaqueTex = TX.photoTex('wall_plaque', { mirror: false, repeat: false });
  const wallPl = TX.plaster('grey'), wallM = M(0xe9e6de, .95, 0, { map: wallPl, bumpMap: wallPl, bumpScale: 1.4 }), capM = M(0xb9b4a8, .85), postM = M(0x25282b, .5, .6);
  const tinM = new THREE.MeshStandardMaterial({ map: TX.photoTex('tinbay', { mirror: false }), roughness: .55, metalness: .35, side: THREE.DoubleSide });
  const netM = new THREE.MeshStandardMaterial({ map: TX.shadeNet(), transparent: true, opacity: .9, side: THREE.DoubleSide, roughness: 1, depthWrite: false });
  const ivyM = M(0x9fb48f, .98, 0, { map: TX.hedgeTex('dark') });
  const gateTexM = new THREE.MeshStandardMaterial({ map: TX.gateAlpha('gate_main'), alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .6, metalness: .3 });
  const pedTexM = new THREE.MeshStandardMaterial({ map: TX.gateAlpha('gate_ped'), alphaTest: .5, alphaToCoverage: true, side: THREE.DoubleSide, roughness: .6, metalness: .3 });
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
