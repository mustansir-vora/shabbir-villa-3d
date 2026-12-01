import * as THREE from 'three';
import { GROUND, BASE_GROUND, SITE } from './data.js';
import * as TX from './textures.js';
import { rng } from './textures.js';

const RES = 640, HALF = 60, CELL = (HALF * 2) / RES;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function pointInPoly(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
function distSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9;
  let t = ((px - ax) * dx + (pz - az) * dz) / l2; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

export class Ground {
  constructor(scene) {
    this.scene = scene;
    this.a = new Uint8Array(RES * RES * 4);
    this.b = new Uint8Array(RES * RES * 4);
    const mk = (data) => { const t = new THREE.DataTexture(data, RES, RES, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; };
    this.texA = mk(this.a); this.texB = mk(this.b);
    this.onChange = null;
    this.aoRect = new THREE.Vector4(-40, -34, 80, 68);                                        // minX, minZ, sizeX, sizeZ (world)
    this.aoTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat); this.aoTex.needsUpdate = true;
    this._buildMesh();
    this._buildTufts();
    this.bake([]);
  }

  // ── mesh + shader ──────────────────────────────────────────────────────────
  _buildMesh() {
    const geo = new THREE.PlaneGeometry(320, 320); geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, metalness: 0 });
    const texs = GROUND.map(g => g.tex.startsWith('#') ? (g.tex === '#gravel' ? TX.gravel() : TX.soil()) : TX.photoTex(g.tex, { flat: true }));
    const noise = TX.noiseTex();
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.splatA = { value: this.texA }; sh.uniforms.splatB = { value: this.texB }; sh.uniforms.noiseT = { value: noise };
      this._plotU = { value: SITE.plot.map(p => new THREE.Vector2(p[0], p[1])) }; sh.uniforms.uPoly = this._plotU;
      this._uAo = sh.uniforms.aoTex = { value: this.aoTex }; sh.uniforms.aoRect = { value: this.aoRect };
      texs.forEach((t, i) => (sh.uniforms['t' + i] = { value: t }));
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      const scales = GROUND.map(g => g.scale.toFixed(2));
      const samplers = texs.map((_, i) => `uniform sampler2D t${i};`).join('\n');
      const lays = texs.map((_, i) => `col += lay(t${i}, wp, ${scales[i]}) * w${i};`).join('\n');
      const ws = [0, 1, 2, 3].map(i => `float w${i} = ${'wa.' + 'rgba'[i]};`).concat([0, 1, 2, 3].map(i => `float w${i + 4} = ${'wb.' + 'rgba'[i]};`)).join('\n');
      const sharpen = Array.from({ length: 8 }, (_, i) => `w${i} = smoothstep(0.22, 0.78, w${i} + (nz - 0.5) * 0.6); tot += w${i};`).join('\n');
      const norm = Array.from({ length: 8 }, (_, i) => `w${i} /= tot;`).join(' ');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vWPos; uniform sampler2D splatA, splatB, noiseT, aoTex; uniform vec4 aoRect; uniform vec2 uPoly[${SITE.plot.length}]; ${samplers}
float sdPoly(vec2 p){ float d = dot(p - uPoly[0], p - uPoly[0]); float s = 1.0;
  for (int i = 0, j = ${SITE.plot.length - 1}; i < ${SITE.plot.length}; j = i, i++) { vec2 e = uPoly[j] - uPoly[i]; vec2 w = p - uPoly[i]; vec2 b = w - e * clamp(dot(w, e) / dot(e, e), 0.0, 1.0); d = min(d, dot(b, b));
    bvec3 c = bvec3(p.y >= uPoly[i].y, p.y < uPoly[j].y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s *= -1.0; }
  return s * sqrt(d); }
vec3 lay(sampler2D t, vec2 p, float sc){
  vec2 uv = p / sc;
  vec3 a = texture2D(t, uv).rgb;
  vec2 r = vec2(0.8 * p.x + 0.6 * p.y, -0.6 * p.x + 0.8 * p.y) / (sc * 1.37) + vec2(0.31, 0.57);
  vec3 c = texture2D(t, r).rgb;
  vec3 b = texture2D(t, uv * 0.21 + vec2(0.11, 0.37)).rgb;
  float w = smoothstep(0.30, 0.70, texture2D(noiseT, p * 0.045 + 0.2).r);
  return mix(mix(a, c, w), b, 0.16);
}`)
        .replace('#include <map_fragment>', `
{
  vec2 wp = vWPos.xz;
  vec2 suv = (wp + ${HALF.toFixed(1)}) / ${(HALF * 2).toFixed(1)};
  vec4 wa = texture2D(splatA, suv); vec4 wb = texture2D(splatB, suv);
  float nz = texture2D(noiseT, wp * 0.19).r * 0.65 + texture2D(noiseT, wp * 0.047).r * 0.35;
  ${ws}
  float tot = 0.0;
  ${sharpen}
  tot = max(tot, 1e-4);
  ${norm}
  vec3 col = vec3(0.0);
  ${lays}
  float macro = 0.7 + 0.6 * (texture2D(noiseT, wp * 0.011).r * 0.6 + texture2D(noiseT, wp * 0.037 + 0.3).r * 0.4);
  float micro = 0.84 + 0.32 * texture2D(noiseT, wp * 2.9).r;
  vec2 auv = (wp - aoRect.xy) / aoRect.zw; float ao = (auv.x > 0.0 && auv.x < 1.0 && auv.y > 0.0 && auv.y < 1.0) ? texture2D(aoTex, auv).r : 1.0;
  col *= macro * micro * (0.32 + 0.68 * ao);
  // anything outside the plot is a clean neutral base — only the property is shown
  float sd = sdPoly(wp);
  vec3 outside = vec3(0.40, 0.385, 0.35) * (0.93 + 0.14 * texture2D(noiseT, wp * 0.08).r);
  diffuseColor.rgb *= mix(col, outside, smoothstep(-0.1, 0.35, sd));
}`);
    };
    this.mesh = new THREE.Mesh(geo, mat); this.mesh.receiveShadow = true; this.mesh.name = 'ground';
    this.scene.add(this.mesh);
  }

  /** Soft contact / canopy shade painted from top-down shapes (world metres).
   *  shapes = { polys:[{pts,a}], lines:[{a:[x,z],b:[x,z],w,al}], discs:[{x,z,r,a}] } */
  buildAO(shapes) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of SITE.plot) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    const m = 5; x0 -= m; z0 -= m; x1 += m; z1 += m; const W = 1024, Hh = Math.round(W * (z1 - z0) / (x1 - x0)), k = W / (x1 - x0);
    this.aoRect.set(x0, z0, x1 - x0, z1 - z0);
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const tx = x => (x - x0) * k, tz = z => (z - z0) * k;
    const soft = mk(W, Hh), sg = soft.getContext('2d'), hard = mk(W, Hh), hg = hard.getContext('2d');
    sg.fillStyle = '#fff'; sg.fillRect(0, 0, W, Hh); hg.fillStyle = '#fff'; hg.fillRect(0, 0, W, Hh);
    for (const d of shapes.discs || []) { const gr = sg.createRadialGradient(tx(d.x), tz(d.z), 0, tx(d.x), tz(d.z), d.r * k); gr.addColorStop(0, `rgba(0,0,0,${d.a})`); gr.addColorStop(.65, `rgba(0,0,0,${d.a * .55})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = gr; sg.beginPath(); sg.arc(tx(d.x), tz(d.z), d.r * k, 0, 7); sg.fill(); }
    for (const pl of shapes.polys || []) { hg.fillStyle = `rgba(0,0,0,${pl.a})`; hg.beginPath(); pl.pts.forEach((p, i) => i ? hg.lineTo(tx(p[0]), tz(p[1])) : hg.moveTo(tx(p[0]), tz(p[1]))); hg.closePath(); hg.fill(); }
    for (const l of shapes.lines || []) { hg.strokeStyle = `rgba(0,0,0,${l.al})`; hg.lineWidth = l.w * k; hg.lineCap = 'round'; hg.beginPath(); hg.moveTo(tx(l.a[0]), tz(l.a[1])); hg.lineTo(tx(l.b[0]), tz(l.b[1])); hg.stroke(); }
    // blur the hard layer (contact shadows) — canvas filter where available, else down/up-sample
    const out = mk(W, Hh), og = out.getContext('2d'); og.fillStyle = '#fff'; og.fillRect(0, 0, W, Hh);
    const blurred = mk(W, Hh), bg = blurred.getContext('2d');
    if ('filter' in bg) { bg.filter = `blur(${Math.round(.45 * k)}px)`; bg.drawImage(hard, 0, 0); bg.filter = 'none'; }
    else { const sm = mk(W / 8, Hh / 8); sm.getContext('2d').drawImage(hard, 0, 0, W / 8, Hh / 8); bg.imageSmoothingEnabled = true; bg.imageSmoothingQuality = 'high'; bg.drawImage(sm, 0, 0, W, Hh); }
    og.globalCompositeOperation = 'multiply'; og.drawImage(blurred, 0, 0); 
    const sb = mk(W, Hh), sbg = sb.getContext('2d'); if ('filter' in sbg) { sbg.filter = `blur(${Math.round(.9 * k)}px)`; sbg.drawImage(soft, 0, 0); sbg.filter = 'none'; } else sbg.drawImage(soft, 0, 0);
    og.drawImage(sb, 0, 0);
    const t = new THREE.CanvasTexture(out); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.flipY = false;
    if (this.aoTex && this.aoTex.dispose) this.aoTex.dispose(); this.aoTex = t;
    if (this._uAo) this._uAo.value = t;
  }

  // ── grass tufts (instanced) ────────────────────────────────────────────────
  _buildTufts() {
    const quad = (rot) => { const g = new THREE.PlaneGeometry(0.6, 0.6); g.translate(0, 0.3, 0); g.rotateY(rot); return g; };
    const geo = mergeSimple([quad(0), quad(Math.PI / 2), quad(Math.PI / 4), quad(-Math.PI / 4)]);
    const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
    const mat = new THREE.MeshStandardMaterial({ map: TX.tuftTex(), alphaTest: 0.4, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 1, color: 0xffffff });
    this.maxTufts = 52000;
    this.tufts = new THREE.InstancedMesh(geo, mat, this.maxTufts);
    this.tufts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.tufts.receiveShadow = true; this.tufts.castShadow = false; this.tufts.frustumCulled = false; this.tufts.name = 'tufts';
    this.tufts.setColorAt(0, new THREE.Color(1, 1, 1));
    this.scene.add(this.tufts);
    this.tuftDensity = 1;
  }
  rebuildTufts(exclude = []) {
    const r = rng(1234), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    let n = 0;
    const xs = [-34, 30], zs = [-26, 20];
    const target = Math.floor(this.maxTufts * this.tuftDensity);
    const tries = 260000;
    for (let i = 0; i < tries && n < target; i++) {
      const x = xs[0] + r() * (xs[1] - xs[0]), z = zs[0] + r() * (zs[1] - zs[0]);
      if (!pointInPoly(x, z, SITE.plot)) continue;
      const w = this.weights(x, z);
      const lawn = w[0] / 255, weedy = w[1] / 255, litter = w[5] / 255 * 0.12, soil = w[7] / 255 * 0.04;
      const pr = lawn * 0.55 + weedy * 1.0 + litter + soil;
      if (r() > pr * 0.72) { r(); r(); r(); continue; }
      let blocked = false; for (const e of exclude) { const dx = x - e[0], dz = z - e[1]; if (dx * dx + dz * dz < e[2] * e[2]) { blocked = true; break; } }
      if (blocked) continue;
      const h = (lawn * 0.20 + weedy * 0.42) / Math.max(0.01, lawn + weedy) * (0.7 + r() * 0.7);
      q.setFromAxisAngle(up, r() * 6.283); s.set(h * 1.9 + .3, h * 1.4 + .12, h * 1.9 + .3); p.set(x, 0, z);
      m.compose(p, q, s); this.tufts.setMatrixAt(n, m);
      const k = 0.78 + r() * 0.5; const dry = weedy < lawn ? 0.16 * r() : 0; col.setRGB(k * (1 + dry), k, k * 0.82); this.tufts.setColorAt(n, col);
      n++;
    }
    this.tufts.count = n; this.tufts.instanceMatrix.needsUpdate = true; if (this.tufts.instanceColor) this.tufts.instanceColor.needsUpdate = true;
  }

  // ── painting ───────────────────────────────────────────────────────────────
  weights(x, z) {
    const ix = Math.min(RES - 1, Math.max(0, Math.floor((x + HALF) / CELL))), iz = Math.min(RES - 1, Math.max(0, Math.floor((z + HALF) / CELL)));
    const o = (iz * RES + ix) * 4; return [this.a[o], this.a[o + 1], this.a[o + 2], this.a[o + 3], this.b[o], this.b[o + 1], this.b[o + 2], this.b[o + 3]];
  }
  dominant(x, z) { const w = this.weights(x, z); let bi = 0; for (let i = 1; i < 8; i++) if (w[i] > w[bi]) bi = i; return bi; }
  _blend(o, l, f) {
    const a = this.a, b = this.b, k = 1 - f;
    a[o] = a[o] * k; a[o + 1] = a[o + 1] * k; a[o + 2] = a[o + 2] * k; a[o + 3] = a[o + 3] * k;
    b[o] = b[o] * k; b[o + 1] = b[o + 1] * k; b[o + 2] = b[o + 2] * k; b[o + 3] = b[o + 3] * k;
    if (l < 4) a[o + l] += 255 * f; else b[o + l - 4] += 255 * f;
  }
  setAll(l) { this.a.fill(0); this.b.fill(0); for (let i = 0; i < RES * RES; i++) this._blend(i * 4, l, 1); }
  dab(x, z, r, l, str = 1) {
    const cx = (x + HALF) / CELL, cz = (z + HALF) / CELL, rp = r / CELL;
    for (let iz = Math.max(0, Math.floor(cz - rp)); iz <= Math.min(RES - 1, Math.ceil(cz + rp)); iz++)
      for (let ix = Math.max(0, Math.floor(cx - rp)); ix <= Math.min(RES - 1, Math.ceil(cx + rp)); ix++) {
        const d = Math.hypot(ix + .5 - cx, iz + .5 - cz) / rp; if (d >= 1) continue;
        const f = sstep(0, 0.55, 1 - d) * str; this._blend((iz * RES + ix) * 4, l, f);
      }
  }
  stroke(pts, l, r, str = 1) {
    if (pts.length === 1) { this.dab(pts[0][0], pts[0][1], r, l, str); return; }
    const step = Math.max(0.06, r * 0.3);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / step));
      for (let k = 0; k <= n; k++) this.dab(ax + (bx - ax) * k / n, az + (bz - az) * k / n, r, l, str);
    }
  }
  poly(pts, l, soft = 0.3) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    const ia = Math.max(0, Math.floor((x0 + HALF) / CELL) - 1), ib = Math.min(RES - 1, Math.ceil((x1 + HALF) / CELL) + 1);
    const ja = Math.max(0, Math.floor((z0 + HALF) / CELL) - 1), jb = Math.min(RES - 1, Math.ceil((z1 + HALF) / CELL) + 1);
    const feather = Math.max(soft, CELL * 1.2);
    for (let iz = ja; iz <= jb; iz++) for (let ix = ia; ix <= ib; ix++) {
      const x = -HALF + (ix + .5) * CELL, z = -HALF + (iz + .5) * CELL;
      let dmin = 1e9; for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; dmin = Math.min(dmin, distSeg(x, z, p[0], p[1], q[0], q[1])); }
      const inside = pointInPoly(x, z, pts);
      const f = inside ? sstep(0, 1, Math.min(1, 0.5 + dmin / feather)) : sstep(0, 1, Math.max(0, 0.5 - dmin / feather));
      if (f > 0.002) this._blend((iz * RES + ix) * 4, l, f);
    }
  }
  _apply(op) {
    if (op.k === 'fill') this.setAll(op.l);
    else if (op.k === 'poly') this.poly(op.pts, op.l, op.soft ?? 0.3);
    else if (op.k === 'stroke') this.stroke(op.pts, op.l, op.r, op.str ?? 1);
  }
  /** restore existing-condition ground, then replay user ops. */
  bake(userOps = []) {
    for (const op of BASE_GROUND) this._apply(op);
    for (const op of userOps) this._apply(op);
    this.texA.needsUpdate = true; this.texB.needsUpdate = true;
  }
  rebuild(userOps) { this.bake(userOps); }
  updatePlot() { if (this._plotU) SITE.plot.forEach((p, i) => this._plotU.value[i].set(p[0], p[1])); }
  upload() { this.texA.needsUpdate = true; this.texB.needsUpdate = true; }
}

function mergeSimple(geos) {
  const pos = [], uv = [], nor = [], idx = []; let off = 0;
  for (const g of geos) {
    const p = g.attributes.position, u = g.attributes.uv, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); uv.push(u.getX(i), u.getY(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); }
    for (const i of g.index.array) idx.push(i + off); off += p.count;
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); o.setIndex(idx);
  return o;
}
export { GROUND };
