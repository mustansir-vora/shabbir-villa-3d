import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** Accumulates quads / triangles into one BufferGeometry (tints in vertex colours). */
export class GeoBuilder {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.idx = []; this.n = 0; }
  /** quad from centre + half-axes. n = shading normal. tint = [r,g,b]. uvr = [u0,v0,u1,v1] */
  card(c, rx, ry, n, tint = [1, 1, 1], uvr = [0, 0, 1, 1]) {
    const p = [
      [c.x - rx.x - ry.x, c.y - rx.y - ry.y, c.z - rx.z - ry.z], [c.x + rx.x - ry.x, c.y + rx.y - ry.y, c.z + rx.z - ry.z],
      [c.x + rx.x + ry.x, c.y + rx.y + ry.y, c.z + rx.z + ry.z], [c.x - rx.x + ry.x, c.y - rx.y + ry.y, c.z - rx.z + ry.z]];
    const t = [[uvr[0], uvr[1]], [uvr[2], uvr[1]], [uvr[2], uvr[3]], [uvr[0], uvr[3]]];
    for (let i = 0; i < 4; i++) { this.pos.push(...p[i]); this.nor.push(n.x, n.y, n.z); this.uv.push(...t[i]); this.col.push(...tint); }
    this.idx.push(this.n, this.n + 1, this.n + 2, this.n, this.n + 2, this.n + 3); this.n += 4;
  }
  /** raw vertex */
  vert(p, n, uv, tint = [1, 1, 1]) { this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.uv.push(uv[0], uv[1]); this.col.push(...tint); return this.n++; }
  tri(a, b, c) { this.idx.push(a, b, c); }
  merge(geo, matrix) {
    const g = matrix ? geo.clone().applyMatrix4(matrix) : geo; const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { this.pos.push(p.getX(i), p.getY(i), p.getZ(i)); this.nor.push(n.getX(i), n.getY(i), n.getZ(i)); this.uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0); this.col.push(1, 1, 1); }
    if (g.index) for (const i of g.index.array) this.idx.push(i + this.n); else for (let i = 0; i < p.count; i++) this.idx.push(i + this.n);
    this.n += p.count;
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
  get empty() { return this.n === 0; }
}

/** Swept tube along a polyline with per-point radius. UV.v scales with length (barkScale per metre). */
export function addTube(gb, pts, radii, seg = 6, barkScale = 1, tint = [1, 1, 1]) {
  const frames = []; let T = pts[1].clone().sub(pts[0]).normalize();
  let N = Math.abs(T.y) < .95 ? V(0, 1, 0).cross(T).normalize() : V(1, 0, 0).cross(T).normalize();
  let len = 0; const ls = [0];
  for (let i = 0; i < pts.length; i++) {
    const t = i < pts.length - 1 ? pts[i + 1].clone().sub(pts[i]).normalize() : pts[i].clone().sub(pts[i - 1]).normalize();
    if (i > 0) { const ax = T.clone().cross(t); if (ax.lengthSq() > 1e-8) { ax.normalize(); const ang = Math.acos(Math.min(1, Math.max(-1, T.dot(t)))); N.applyAxisAngle(ax, ang); } T = t; }
    else T = t;
    frames.push({ T: T.clone(), N: N.clone(), B: T.clone().cross(N).normalize() });
    if (i > 0) { len += pts[i].distanceTo(pts[i - 1]); ls.push(len); }
  }
  const base = gb.n;
  for (let i = 0; i < pts.length; i++) {
    const f = frames[i];
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a), nrm = f.N.clone().multiplyScalar(c).addScaledVector(f.B, sn);
      const p = pts[i].clone().addScaledVector(nrm, radii[i]);
      gb.vert(p, nrm, [s / seg, ls[i] * barkScale], tint);
    }
  }
  for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < seg; s++) {
    const a = base + i * (seg + 1) + s, b = a + 1, c = a + seg + 1, d = c + 1; gb.tri(a, c, b); gb.tri(b, c, d);
  }
}

/** A frond / big leaf: bent strip along `pathFn(t)`, as two wings in a V. Texture: midrib along +X at v=.5 */
export function addFrond(gb, { origin, dirH, pitch0, bend, length, width, vAngle = .6, segs = 9, tint = [1, 1, 1], wob = 0, rand = Math.random, sagFn }) {
  // dirH: horizontal unit vector (x,z). pitch0: starting elevation (rad); bend: total drop in pitch along the length
  const pts = [origin.clone()], tans = [];
  let p = origin.clone(); const step = length / segs;
  for (let i = 0; i < segs; i++) {
    const t = (i + .5) / segs, pitch = pitch0 - bend * Math.pow(t, 1.4);
    const dir = V(dirH.x * Math.cos(pitch), Math.sin(pitch), dirH.z * Math.cos(pitch)); tans.push(dir);
    p = p.clone().addScaledVector(dir, step); pts.push(p);
  }
  tans.push(tans[tans.length - 1]);
  const side = V(-dirH.z, 0, dirH.x);
  for (const sgn of [-1, 1]) {
    const ids = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, w = width * (sagFn ? sagFn(t) : 1);
      const wing = side.clone().multiplyScalar(Math.cos(vAngle) * sgn).add(V(0, -Math.sin(vAngle), 0));
      const q = pts[i].clone().addScaledVector(wing, w);
      const nrm = tans[i].clone().cross(wing).multiplyScalar(sgn < 0 ? 1 : -1).normalize(); if (nrm.y < 0) nrm.negate();
      const k = 1 - .25 * t;
      ids.push([gb.vert(pts[i], nrm, [t, .5], [tint[0] * k, tint[1] * k, tint[2] * k]), gb.vert(q, nrm, [t, sgn < 0 ? 0 : 1], [tint[0] * k, tint[1] * k, tint[2] * k])]);
    }
    for (let i = 0; i < segs; i++) { const [a0, a1] = ids[i], [b0, b1] = ids[i + 1]; gb.tri(a0, a1, b0); gb.tri(a1, b1, b0); }
  }
  return pts[pts.length - 1];
}

/** BoxGeometry with UVs in metres / texSize (so textures don't stretch on long walls). */
export function box(w, h, d, tw = 3, th = tw, ox = 0, oy = 0) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dims[f][0] / tw + ox, uv.getY(k) * dims[f][1] / th + oy); }
  return g;
}
export const v3 = V;
