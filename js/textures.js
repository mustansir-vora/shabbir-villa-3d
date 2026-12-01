import * as THREE from 'three';

export const TEX = { aniso: 8 };

// ── seeded random + periodic value noise (everything tiles seamlessly) ────────
export function rng(seed = 1) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function h2(ix, iy, seed) { let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed + 1, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
const sm = t => t * t * (3 - 2 * t);
export function pnoise(x, y, px, py, seed = 0) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = sm(x - x0), fy = sm(y - y0);
  const X0 = ((x0 % px) + px) % px, X1 = (X0 + 1) % px, Y0 = ((y0 % py) + py) % py, Y1 = (Y0 + 1) % py;
  const a = h2(X0, Y0, seed), b = h2(X1, Y0, seed), c = h2(X0, Y1, seed), d = h2(X1, Y1, seed);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
// periodic fbm: base frequency fx × fy cells across the tile
export function pfbm(u, v, fx, fy, oct = 4, seed = 0) {
  let s = 0, amp = .5, tot = 0;
  for (let o = 0; o < oct; o++) { const k = 1 << o; s += amp * pnoise(u * fx * k, v * fy * k, fx * k, fy * k, seed + o * 17); tot += amp; amp *= .5; }
  return s / tot;
}

// ── helpers ──────────────────────────────────────────────────────────────────
const cache = new Map();
function cached(key, fn) { if (!cache.has(key)) cache.set(key, fn()); return cache.get(key); }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function finish(c, { repeat = true, mirror = false, srgb = true, repeatXY } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = mirror ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
  if (repeatXY) t.repeat.set(repeatXY[0], repeatXY[1]);
  t.anisotropy = TEX.aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
const rgb = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
const mix = (a, b, t) => a + (b - a) * t;

/** Photo swatch from assets/tex/<name>.jpg (mirror-tiled so seams vanish). */
export function photoTex(name, { repeat = true, mirror = true, srgb = true, flat = false } = {}) {
  return cached('photo:' + name + mirror + flat, () => {
    if (!flat) {
      const t = new THREE.TextureLoader().load(`assets/tex/${name}.jpg`);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      if (repeat) t.wrapS = t.wrapT = mirror ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
      t.anisotropy = TEX.aniso; return t;
    }
    // "flat": remove perspective / shadow gradients so the swatch tiles without banding
    const t = new THREE.Texture(); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = mirror ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
    t.anisotropy = TEX.aniso;
    const img = new Image();
    img.onload = () => {
      const W = Math.min(512, img.width), H = Math.round(W * img.height / img.width), c = canvas(W, H), g = c.getContext('2d');
      g.drawImage(img, 0, 0, W, H);
      const bl = canvas(W, H), bg = bl.getContext('2d'), sm = canvas(6, 6); sm.getContext('2d').drawImage(c, 0, 0, 6, 6);
      bg.imageSmoothingEnabled = true; bg.imageSmoothingQuality = 'high'; bg.drawImage(sm, 0, 0, W, H);
      const id = g.getImageData(0, 0, W, H), d = id.data, bd = bg.getImageData(0, 0, W, H).data; let mean = 0;
      for (let i = 0; i < W * H; i++) mean += .3 * bd[i * 4] + .59 * bd[i * 4 + 1] + .11 * bd[i * 4 + 2]; mean /= W * H;
      for (let i = 0; i < W * H; i++) {
        const bl2 = Math.max(24, .3 * bd[i * 4] + .59 * bd[i * 4 + 1] + .11 * bd[i * 4 + 2]), k = Math.min(2.2, mean / bl2);
        d[i * 4] = Math.min(255, d[i * 4] * k); d[i * 4 + 1] = Math.min(255, d[i * 4 + 1] * k); d[i * 4 + 2] = Math.min(255, d[i * 4 + 2] * k);
      }
      g.putImageData(id, 0, 0); t.image = c; t.needsUpdate = true;
    };
    img.src = `assets/tex/${name}.jpg`;
    return t;
  });
}

// ── walls ────────────────────────────────────────────────────────────────────
/** weathered white plaster with streaks, damp, peeling — tile = 4 m. Stains at 512, grain at 1024 (cheap + sharp). */
export function plaster(tone = 'white') {
  return cached('plaster:' + tone, () => {
    const S = 512, W = 1024, lo = canvas(S, S), lg = lo.getContext('2d'), img = lg.createImageData(S, S), d = img.data;
    const base = tone === 'white' ? [244, 242, 234] : tone === 'grey' ? [190, 188, 180] : tone === 'cream' ? [228, 214, 176] : [200, 196, 186];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const blot = pfbm(u, v, 3, 3, 4, 1), streak = pfbm(u, v, 22, 2, 3, 5), fine = pfbm(u, v, 48, 48, 2, 9);
      const stain = Math.max(0, blot - .46) * 2.2, damp = Math.pow(v, 5) * .22;
      const dirt = stain * .2 + (streak - .5) * .2 + damp * .8 + (fine - .5) * .05;
      const green = Math.max(0, pfbm(u, v, 5, 5, 3, 3) - .62) * 0.9 * (0.3 + v * .7);
      const i = (y * S + x) * 4;
      d[i] = base[0] * (1 - dirt * .85) * (1 - green * .12) - green * 12;
      d[i + 1] = base[1] * (1 - dirt * .8) * (1 - green * .02) - green * 2;
      d[i + 2] = base[2] * (1 - dirt * .95) - green * 20; d[i + 3] = 255;
    }
    lg.putImageData(img, 0, 0);
    const c = canvas(W, W), g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(lo, 0, 0, W, W);
    const r = rng(77);
    for (let i = 0; i < 6; i++) { const x = r() * W, y = r() * W, rw = 20 + r() * 50, rh = 14 + r() * 36; g.fillStyle = rgb(206, 202, 192, .45); g.beginPath(); g.ellipse(x, y, rw, rh, r() * 3, 0, 7); g.fill(); }
    // fine render grain + hairline cracks
    const id = g.getImageData(0, 0, W, W), q = id.data; let s = 1234567;
    for (let i = 0; i < W * W; i++) { s = (s * 1664525 + 1013904223) >>> 0; const n = ((s >>> 24) - 128) * .085; q[i * 4] += n; q[i * 4 + 1] += n; q[i * 4 + 2] += n * .9; }
    g.putImageData(id, 0, 0);
    g.strokeStyle = 'rgba(70,64,56,.18)'; g.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) { let x = r() * W, y = r() * W; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) { x += (r() - .5) * 36; y += r() * 26; g.lineTo(x, y); } g.stroke(); }
    return finish(c);
  });
}

/** compound-wall grey concrete */
export function concreteGrey() { return cached('cgrey', () => {
  const W = 256, c = canvas(W, W), g = c.getContext('2d'), img = g.createImageData(W, W), d = img.data;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / W, n = pfbm(u, v, 4, 4, 4, 2), f = pfbm(u, v, 40, 40, 2, 6);
    const s = pfbm(u, v, 14, 2, 2, 8); const k = 150 + n * 55 + (f - .5) * 30 - (s - .5) * 25;
    const i = (y * W + x) * 4; d[i] = k; d[i + 1] = k - 1; d[i + 2] = k - 5; d[i + 3] = 255;
  } g.putImageData(img, 0, 0); return finish(c);
}); }

/** Mangalore clay roof tile, tile = 1 m */
export function roofTile() { return cached('rooftile', () => {
  const W = 512, c = canvas(W, W), g = c.getContext('2d'), r = rng(5);
  g.fillStyle = '#3b2a22'; g.fillRect(0, 0, W, W);
  const cols = 5, rows = 10, tw = W / cols, th = W / rows;
  for (let j = -1; j < rows; j++) for (let i = -1; i < cols + 1; i++) {
    const ox = (j % 2) * tw / 2, x = i * tw + ox, y = j * th;
    const hue = 0.88 + r() * .24, dark = r() < .15 ? .7 : 1;
    const gr = g.createLinearGradient(0, y, 0, y + th * 1.25);
    gr.addColorStop(0, rgb(120 * hue * dark, 52 * hue * dark, 36 * hue * dark)); gr.addColorStop(.55, rgb(168 * hue * dark, 78 * hue * dark, 52 * hue * dark)); gr.addColorStop(1, rgb(74 * dark, 36 * dark, 28 * dark));
    g.fillStyle = gr; g.beginPath(); g.roundRect(x + 2, y, tw - 4, th * 1.18, [2, 2, 12, 12]); g.fill();
    g.strokeStyle = 'rgba(30,18,14,.55)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + tw * .5, y); g.lineTo(x + tw * .5, y + th); g.stroke();
  }
  // moss / mildew
  const img = g.getImageData(0, 0, W, W), d = img.data;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const m = Math.max(0, pfbm(x / W, y / W, 4, 4, 4, 11) - .5) * 2.1, m2 = pfbm(x / W, y / W, 30, 30, 1, 3);
    const i = (y * W + x) * 4, k = Math.min(1, m * .9);
    d[i] = mix(d[i], 52, k) ; d[i + 1] = mix(d[i + 1], 58, k); d[i + 2] = mix(d[i + 2], 44, k);
    const f = .92 + m2 * .16; d[i] *= f; d[i + 1] *= f; d[i + 2] *= f;
  } g.putImageData(img, 0, 0);
  return finish(c);
}); }

/** cast-concrete balusters, alpha cut-out. Tile = 4 balusters wide × 1 high */
export function balusters() { return cached('balusters', () => {
  const W = 512, H = 512, c = canvas(W, H), g = c.getContext('2d');
  const hw = [.17, .3, .13, .26, .1, .3, .14, .33, .18];
  for (let i = 0; i < 4; i++) {
    const cx = (i + .5) * (W / 4), top = 6, bot = H - 6;
    g.beginPath();
    hw.forEach((w, k) => { const y = mix(top, bot, k / (hw.length - 1)); g.lineTo(cx + w * W / 4 * .9, y); });
    for (let k = hw.length - 1; k >= 0; k--) { const y = mix(top, bot, k / (hw.length - 1)); g.lineTo(cx - hw[k] * W / 4 * .9, y); }
    g.closePath();
    const gr = g.createLinearGradient(cx - 28, 0, cx + 28, 0); gr.addColorStop(0, '#6a665c'); gr.addColorStop(.5, '#8c887c'); gr.addColorStop(1, '#4e4b43');
    g.fillStyle = gr; g.fill();
  }
  const img = g.getImageData(0, 0, W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * H + x) * 4; if (d[i + 3] > 0) { const m = pfbm(x / W, y / H, 8, 8, 3, 2); const k = .55 + m * .6; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k * .95; } }
  g.putImageData(img, 0, 0); return finish(c);
}); }

// ── foliage ──────────────────────────────────────────────────────────────────
function leaf(g, x, y, len, wid, ang, c1, c2, vein = true) {
  g.save(); g.translate(x, y); g.rotate(ang);
  const gr = g.createLinearGradient(0, -wid, 0, wid); gr.addColorStop(0, c1); gr.addColorStop(.5, c1); gr.addColorStop(1, c2);
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * .22, -wid * 1.05, len * .72, -wid * .85, len, 0); g.bezierCurveTo(len * .72, wid * .85, len * .22, wid * 1.05, 0, 0); g.fill();
  if (wid > 4) { g.strokeStyle = 'rgba(18,42,10,.38)'; g.lineWidth = Math.max(.7, wid * .045); g.stroke(); }
  if (vein && wid > 6) {
    g.strokeStyle = 'rgba(214,236,168,.5)'; g.lineWidth = Math.max(.8, wid * .06); g.beginPath(); g.moveTo(len * .02, 0); g.lineTo(len * .95, 0); g.stroke();
    g.strokeStyle = 'rgba(200,226,150,.22)'; g.lineWidth = Math.max(.6, wid * .03);
    for (let k = 1; k < 7; k++) { const t = k / 7, vx = len * t, vy = wid * .62 * Math.sin(Math.PI * Math.min(1, t * .95)); g.beginPath(); g.moveTo(vx, 0); g.lineTo(vx + len * .12, -vy); g.moveTo(vx, 0); g.lineTo(vx + len * .12, vy); g.stroke(); }
    g.fillStyle = 'rgba(255,255,230,.08)'; g.beginPath(); g.ellipse(len * .45, -wid * .25, len * .3, wid * .25, 0, 0, 7); g.fill();
  }
  g.restore();
}
/** generic broad-leaf spray. kind: mango | plain | plumeria | karanj | guava | curry | bright */
export function leafTex(kind = 'plain') { return cached('leaf:' + kind, () => {
  const W = 512, c = canvas(W, W), g = c.getContext('2d'), r = rng(kind.length * 31 + kind.charCodeAt(0));
  const cfg = {
    mango:    { n: 10, len: 250, wid: 30, c1: '#35661f', c2: '#1d4012' },
    plain:    { n: 11, len: 170, wid: 46, c1: '#4f8f2c', c2: '#2b5c19' },
    plumeria: { n: 5,  len: 228, wid: 60, c1: '#6fae3c', c2: '#3b7326' },
    karanj:   { n: 8,  len: 190, wid: 50, c1: '#5f9f35', c2: '#2f6620' },
    guava:    { n: 9,  len: 180, wid: 56, c1: '#528f30', c2: '#2b5a19' },
    curry:    { n: 14, len: 118, wid: 30, c1: '#3f8a2b', c2: '#235b1a' },
    bright:   { n: 11, len: 175, wid: 46, c1: '#8fc040', c2: '#4e8a2a' },
  }[kind] || { n: 10, len: 170, wid: 46, c1: '#4f8f2c', c2: '#2b5c19' };
  // twig
  g.strokeStyle = '#4a3a22'; g.lineWidth = 4; g.beginPath(); g.moveTo(W * .5, W * .56); g.quadraticCurveTo(W * .5, W * .4, W * .5 + (r() - .5) * 60, W * .3); g.stroke();
  for (let i = 0; i < cfg.n; i++) {
    const a = (i / cfg.n) * Math.PI * 2 * (kind === 'mango' ? .55 : 1) + r() * .5 + (kind === 'mango' ? 1.1 : 0);
    const R = kind === 'mango' ? 0 : 16 + r() * 52, x = W / 2 + Math.cos(a) * R * .45, y = W / 2 + Math.sin(a) * R * .45 + (kind === 'mango' ? -110 : 0);
    const tone = .8 + r() * .38;
    leaf(g, x, y, cfg.len * (.78 + r() * .4), cfg.wid * (.85 + r() * .3), a + (r() - .5) * .45, shade(cfg.c1, tone), shade(cfg.c2, tone));
  }
  return finish(c, { repeat: false });
}); }
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const r = Math.min(255, ((n >> 16) & 255) * k), gg = Math.min(255, ((n >> 8) & 255) * k), b = Math.min(255, (n & 255) * k); return rgb(r, gg, b); }

/** feathery bipinnate foliage (rain tree / gulmohar / neem-like) */
export function featherTex(kind = 'rain') { return cached('feather:' + kind, () => {
  const W = 512, c = canvas(W, W), g = c.getContext('2d'), r = rng(kind === 'rain' ? 3 : 8);
  const col = kind === 'rain' ? ['#78b33f', '#3d7326'] : kind === 'gulmohar' ? ['#86bd4e', '#3f7a28'] : ['#74a63e', '#3a6b25'];
  for (let s = 0; s < 6; s++) {
    const a = -Math.PI / 2 + (s - 2.5) * .5 + (r() - .5) * .2, L = 250 + r() * 70, ox = W / 2, oy = W - 30;
    g.strokeStyle = 'rgba(86,104,48,.95)'; g.lineWidth = 3; g.beginPath(); g.moveTo(ox, oy); g.lineTo(ox + Math.cos(a) * L, oy + Math.sin(a) * L); g.stroke();
    for (let k = 1; k < 14; k++) {
      const t = k / 14, px = ox + Math.cos(a) * L * t, py = oy + Math.sin(a) * L * t;
      for (const sd of [-1, 1]) {
        const pa = a + sd * 1.1, pl = 66 * (1 - t * .5);
        g.strokeStyle = 'rgba(96,126,56,.85)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(pa) * pl, py + Math.sin(pa) * pl); g.stroke();
        for (let m = 1; m < 9; m++) {
          const mt = m / 9, lx = px + Math.cos(pa) * pl * mt, ly = py + Math.sin(pa) * pl * mt, k2 = .85 + r() * .3;
          leaf(g, lx, ly, 15, 4.4, pa + sd * .9, shade(col[0], k2), col[1], false); leaf(g, lx, ly, 15, 4.4, pa - sd * .9, shade(col[0], k2 * .95), col[1], false);
        }
      }
    }
  }
  return finish(c, { repeat: false });
}); }

/** thuja / cypress scale-foliage spray */
export function thujaTex() { return cached('thuja', () => {
  const W = 512, c = canvas(W, W), g = c.getContext('2d'), r = rng(12);
  for (let s = 0; s < 16; s++) {
    const a = -Math.PI / 2 + (r() - .5) * 2.4, L = 160 + r() * 140, ox = W / 2 + (r() - .5) * 80, oy = W - 16;
    for (let k = 0; k < 40; k++) {
      const t = k / 40, px = ox + Math.cos(a) * L * t, py = oy + Math.sin(a) * L * t, w = 40 * (1 - t * .6);
      g.fillStyle = rgb(mix(40, 76, r()), mix(92, 138, r()), mix(36, 62, r())); g.beginPath(); g.ellipse(px, py, w * .5, 15, a + Math.PI / 2 + (r() - .5) * .8, 0, 7); g.fill();
      g.fillStyle = 'rgba(20,50,16,.25)'; g.beginPath(); g.ellipse(px + 2, py + 3, w * .4, 9, a + Math.PI / 2, 0, 7); g.fill();
    }
  }
  return finish(c, { repeat: false });
}); }

/** palm frond strip: mid-rib along +X, leaflets droop to both sides. */
export function frondTex(kind = 'coconut') { return cached('frond:' + kind, () => {
  const W = 1024, H = 256, c = canvas(W, H), g = c.getContext('2d'), r = rng(kind === 'coconut' ? 21 : 33);
  const n = kind === 'coconut' ? 96 : 110;
  const dark = kind === 'coconut' ? ['#6aa631', '#2b5a14'] : ['#4f9a32', '#1f5016'];
  g.strokeStyle = kind === 'coconut' ? '#b3a35a' : '#6f8e3a'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W - 10, H / 2); g.stroke();
  for (let i = 0; i < n; i++) {
    const t = i / n, x = 10 + t * (W - 80), len = (kind === 'coconut' ? 118 : 108) * (Math.sin(Math.PI * Math.pow(t, .72)) * .62 + .38) * (.9 + r() * .2);
    for (const s of [-1, 1]) {
      const a = s * (.6 + .1 + r() * .14);
      g.save(); g.translate(x, H / 2); g.rotate(a);
      const gr = g.createLinearGradient(0, 0, len, 0); gr.addColorStop(0, dark[0]); gr.addColorStop(.7, shade(dark[0], .78)); gr.addColorStop(1, dark[1]);
      g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .5, s * -5.5, len, s * 1.6); g.quadraticCurveTo(len * .5, s * 1.9, 0, 0); g.fill();
      g.strokeStyle = 'rgba(214,230,150,.35)'; g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * .5, s * -1.6, len * .98, s * .4); g.stroke();
      g.restore();
    }
  }
  return finish(c, { repeat: false });
}); }

/** banana leaf — one huge leaf along +X with torn edge strips */
export function bananaLeafTex() { return cached('banana', () => {
  const W = 1024, H = 512, c = canvas(W, H), g = c.getContext('2d'), r = rng(9);
  for (let i = 0; i < 70; i++) {
    const t = i / 70, x = t * (W - 24) + 8, w = 20 + r() * 8, half = (H / 2 - 12) * Math.sin(Math.PI * Math.pow(t, .7) * .98 + .05);
    for (const s of [-1, 1]) {
      const gr = g.createLinearGradient(x, H / 2, x, H / 2 + s * half); gr.addColorStop(0, '#7bb940'); gr.addColorStop(.6, shade('#4a8a28', .9 + r() * .2)); gr.addColorStop(1, shade('#2f6a1c', .85 + r() * .25));
      g.fillStyle = gr; g.beginPath(); g.moveTo(x, H / 2); g.lineTo(x + w + 10, H / 2 + s * half * (.8 + r() * .2)); g.lineTo(x + w, H / 2); g.fill();
      g.strokeStyle = 'rgba(190,220,120,.22)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + w * .3, H / 2); g.lineTo(x + w + 6, H / 2 + s * half * .75); g.stroke();
    }
  }
  g.strokeStyle = '#d3df94'; g.lineWidth = 8; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W - 16, H / 2); g.stroke();
  return finish(c, { repeat: false });
}); }

/** flower clusters on leaf backing. colour: pink | red | orange | white | magenta | yellow */
export function flowerTex(color = 'pink') { return cached('flower:' + color, () => {
  const W = 512, c = canvas(W, W), g = c.getContext('2d'), r = rng(color.length * 13);
  const pal = { pink: ['#ef6f9a', '#ff9bb8'], red: ['#d83a2e', '#ff6a4a'], orange: ['#ff8a1f', '#ffb347'], white: ['#f3f1e6', '#ffffff'], magenta: ['#c2217a', '#e85aa6'], yellow: ['#f2c21b', '#ffe066'] }[color];
  for (let i = 0; i < 10; i++) leaf(g, W / 2 + (r() - .5) * 90, W / 2 + (r() - .5) * 90, 150 + r() * 80, 42, r() * 6.28, '#437f2c', '#24541a');
  for (let k = 0; k < 8; k++) {
    const cx = W / 2 + (r() - .5) * 300, cy = W / 2 + (r() - .5) * 300;
    for (let i = 0; i < 16; i++) { const a = r() * 6.28, rr = r() * 44; const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr; g.fillStyle = pal[r() < .5 ? 0 : 1]; g.beginPath(); g.arc(px, py, 9 + r() * 7, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.arc(px - 2, py - 3, 3.5, 0, 7); g.fill(); }
  }
  return finish(c, { repeat: false });
}); }

/** dense clipped-hedge / ivy foliage (opaque) */
export function hedgeTex(tone = 'dark') { return cached('hedge:' + tone, () => {
  const W = 256, c = canvas(W, W), g = c.getContext('2d'), r = rng(tone === 'dark' ? 4 : 6);
  g.fillStyle = tone === 'dark' ? '#1d3a14' : '#2a5a1c'; g.fillRect(0, 0, W, W);
  for (let i = 0; i < 1100; i++) {
    const x = r() * W, y = r() * W, k = .6 + r() * .7;
    const base = tone === 'dark' ? [48, 100, 38] : tone === 'ivy' ? [74, 130, 46] : [64, 122, 40];
    g.fillStyle = rgb(base[0] * k, base[1] * k, base[2] * k, .95);
    g.beginPath(); g.ellipse(x, y, 5 + r() * 6, 3 + r() * 4, r() * 3.14, 0, 7); g.fill();
    // wrap edges for tiling
    if (x < 12) { g.beginPath(); g.ellipse(x + W, y, 8, 5, 0, 0, 7); g.fill(); }
    if (y < 12) { g.beginPath(); g.ellipse(x, y + W, 8, 5, 0, 0, 7); g.fill(); }
  }
  return finish(c);
}); }

/** grass tuft for instancing (alpha) */
export function tuftTex() { return cached('tuft', () => {
  const W = 256, H = 256, c = canvas(W, H), g = c.getContext('2d'), r = rng(2);
  for (let i = 0; i < 44; i++) {
    const x = W / 2 + (r() - .5) * 150, a = (r() - .5) * 1.0, L = 110 + r() * 132, wd = 3 + r() * 4;
    const gr = g.createLinearGradient(0, H, 0, H - L); gr.addColorStop(0, '#355c1e'); gr.addColorStop(.55, shade('#6f9a38', .8 + r() * .35)); gr.addColorStop(1, shade('#b6d062', .75 + r() * .4));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - wd, H); g.quadraticCurveTo(x - wd * .3 + a * L * .4, H - L * .55, x + a * L, H - L); g.quadraticCurveTo(x + wd * .3 + a * L * .4, H - L * .5, x + wd, H); g.fill();
  }
  return finish(c, { repeat: false });
}); }

// ── bark ─────────────────────────────────────────────────────────────────────
export function bark(kind = 'rough') { return cached('bark:' + kind, () => {
  const W = 128, H = 256, c = canvas(W, H), g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
  const base = { rough: [84, 62, 46], coconut: [138, 120, 96], smooth: [150, 142, 128], dark: [52, 40, 32], bamboo: [150, 156, 72], banana: [150, 176, 100] }[kind] || [90, 70, 50];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / H;
    let k = .55 + pfbm(u, v, 9, 2, 3, 4) * .8;
    if (kind === 'coconut') { const ring = Math.pow(Math.abs(Math.sin(v * Math.PI * 28)), .5); k *= .65 + ring * .5; k *= .85 + pfbm(u, v, 6, 3, 2, 3) * .35; }
    if (kind === 'bamboo') { const ring = Math.abs(Math.sin(v * Math.PI * 5)); k *= ring > .94 ? .55 : 1; }
    if (kind === 'smooth') k = .8 + pfbm(u, v, 4, 4, 3, 1) * .4;
    const i = (y * W + x) * 4; d[i] = base[0] * k; d[i + 1] = base[1] * k; d[i + 2] = base[2] * k; d[i + 3] = 255;
  } g.putImageData(img, 0, 0); return finish(c);
}); }

// ── ground-type textures that aren't photos ─────────────────────────────────
export function gravel() { return cached('gravel', () => {
  const W = 512, c = canvas(W, W), g = c.getContext('2d'), r = rng(3);
  g.fillStyle = '#8f8878'; g.fillRect(0, 0, W, W);
  for (let i = 0; i < 4200; i++) {
    const x = r() * W, y = r() * W, s = 2 + r() * 5, k = .55 + r() * .7;
    g.fillStyle = rgb(176 * k, 166 * k, 148 * k); g.beginPath(); g.ellipse(x, y, s, s * (.6 + r() * .4), r() * 3, 0, 7); g.fill();
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(x + 1.2, y + 1.4, s, s * .7, 0, 0, 7); g.fill();
    g.fillStyle = rgb(190 * k, 180 * k, 160 * k); g.beginPath(); g.ellipse(x, y, s * .8, s * .55, r() * 3, 0, 7); g.fill();
  }
  return finish(c);
}); }
export function soil() { return cached('soil', () => {
  const W = 256, c = canvas(W, W), g = c.getContext('2d'), img = g.createImageData(W, W), d = img.data;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / W, n = pfbm(u, v, 6, 6, 4, 1), f = pfbm(u, v, 48, 48, 1, 4), k = .5 + n * .8 + (f - .5) * .5;
    const i = (y * W + x) * 4; d[i] = 104 * k; d[i + 1] = 76 * k; d[i + 2] = 54 * k; d[i + 3] = 255;
  } g.putImageData(img, 0, 0); return finish(c);
}); }
/** small tiling noise used to break up splat edges */
export function noiseTex() { return cached('noise', () => {
  const W = 256, c = canvas(W, W), g = c.getContext('2d'), img = g.createImageData(W, W), d = img.data;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const k = pfbm(x / W, y / W, 8, 8, 4, 7) * 255; const i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = k; d[i + 3] = 255; }
  g.putImageData(img, 0, 0); return finish(c, { srgb: false });
}); }

export function wood(tone = 'brown') { return cached('wood:' + tone, () => {
  const W = 256, c = canvas(W, W), g = c.getContext('2d'), img = g.createImageData(W, W), d = img.data;
  const base = tone === 'light' ? [190, 150, 100] : tone === 'dark' ? [84, 54, 34] : [140, 92, 54];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const u = x / W, v = y / W, gr = pfbm(u, v, 2, 36, 3, 2), k = .62 + gr * .7 + (pfbm(u, v, 20, 40, 1, 6) - .5) * .2;
    const i = (y * W + x) * 4; d[i] = base[0] * k; d[i + 1] = base[1] * k; d[i + 2] = base[2] * k; d[i + 3] = 255;
  } g.putImageData(img, 0, 0); return finish(c);
}); }

/** green shade-net (semi-transparent weave) */
export function shadeNet() { return cached('net', () => {
  const W = 128, c = canvas(W, W), g = c.getContext('2d');
  g.clearRect(0, 0, W, W);
  g.fillStyle = 'rgba(28,118,92,.55)'; g.fillRect(0, 0, W, W);
  g.strokeStyle = 'rgba(14,98,74,.95)'; g.lineWidth = 3;
  for (let i = 0; i < W; i += 8) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, W); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(W, i); g.stroke(); }
  return finish(c);
}); }

/** neighbouring apartment block facade */
export function apartment(tone = 'yellow') { return cached('apt:' + tone, () => {
  const W = 512, H = 512, c = canvas(W, H), g = c.getContext('2d'), r = rng(tone.length);
  const wall = tone === 'yellow' ? '#dfc063' : tone === 'cream' ? '#e5dcc0' : '#c9b79b';
  g.fillStyle = wall; g.fillRect(0, 0, W, H);
  const floors = 5, cols = 4, fh = H / floors, cw = W / cols;
  for (let f = 0; f < floors; f++) for (let i = 0; i < cols; i++) {
    const x = i * cw + cw * .18, y = f * fh + fh * .22;
    g.fillStyle = 'rgba(80,70,50,.5)'; g.fillRect(x - 3, y - 3, cw * .64 + 6, fh * .56 + 6);
    g.fillStyle = r() < .5 ? '#33464f' : '#41565e'; g.fillRect(x, y, cw * .64, fh * .56);
    g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(x, y, cw * .64, fh * .12);
    if (r() < .35) { g.fillStyle = rgb(240 * r() + 20, 200 * r() + 30, 160 * r() + 30, .85); g.fillRect(x + 3, y + fh * .3, cw * .2, fh * .24); }
    g.fillStyle = 'rgba(70,60,40,.55)'; g.fillRect(i * cw, f * fh + fh * .86, cw, fh * .08);
    if (r() < .2) { g.fillStyle = '#ddd'; g.fillRect(x + cw * .45, y + fh * .58, 20, 12); }
  }
  const img = g.getImageData(0, 0, W, H), d = img.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = pfbm(x / W, y / H, 14, 2, 2, 3); const k = 1 - Math.max(0, s - .5) * .5; const i = (y * W + x) * 4; d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
  g.putImageData(img, 0, 0); return finish(c);
}); }

// ── photo-derived textures with alpha (gate) ────────────────────────────────
/** Dark ironwork of the gate extracted from the photo: dark & non-green pixels → opaque. */
// silhouettes (normalised x,y of the photo crop) so foliage/sky behind the gate never becomes "metal"
const GATE_POLY = {
  gate_main: [[0, 330], [30, 285], [80, 230], [150, 195], [185, 185], [200, 165], [212, 110], [245, 55], [290, 15], [335, 8], [380, 18], [430, 60], [458, 120], [492, 112], [522, 120], [545, 165], [640, 180], [715, 215], [718, 745], [0, 745]].map(p => [p[0] / 745, p[1] / 768]),
  gate_ped: [[9, 338], [9, 104], [18, 54], [38, 23], [68, 6], [104, 6], [128, 18], [138, 52], [138, 358], [30, 358]].map(p => [p[0] / 150, p[1] / 384]),
};
export function gateAlpha(name) {
  return cached('gate:' + name, () => {
    const c = canvas(8, 8), t = new THREE.Texture();
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = TEX.aniso;
    const img = new Image();
    img.onload = () => {
      c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
      const id = g.getImageData(0, 0, c.width, c.height), d = id.data, W = c.width, H = c.height, mask = new Uint8Array(W * H);
      // silhouette polygon → coverage mask
      const pc = canvas(W, H), pg = pc.getContext('2d'); pg.fillStyle = '#fff'; pg.beginPath();
      (GATE_POLY[name] || [[0, 0], [1, 0], [1, 1], [0, 1]]).forEach((p, i) => i ? pg.lineTo(p[0] * W, p[1] * H) : pg.moveTo(p[0] * W, p[1] * H)); pg.closePath(); pg.fill();
      const pm = pg.getImageData(0, 0, W, H).data;
      for (let i = 0; i < W * H; i++) {
        if (pm[i * 4 + 3] < 128) { mask[i] = 0; continue; }
        const R = d[i * 4], G = d[i * 4 + 1], B = d[i * 4 + 2], lum = .3 * R + .59 * G + .11 * B;
        const green = G > R + 6 && G > B + 6, yellowish = R > 150 && G > 110 && B < 110;      // gold ornaments
        mask[i] = ((lum < 92 && !green) || yellowish) ? 1 : 0;
      }
      // closing (dilate then erode) to fill small holes
      const dil = (m) => { const o = new Uint8Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; o[k] = (m[k] | m[k - 1] | m[k + 1] | m[k - W] | m[k + W]) ? 1 : 0; } return o; };
      const ero = (m) => { const o = new Uint8Array(W * H); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const k = y * W + x; o[k] = (m[k] & m[k - 1] & m[k + 1] & m[k - W] & m[k + W]) ? 1 : 0; } return o; };
      let m = ero(dil(mask));
      for (let i = 0; i < W * H; i++) { if (m[i]) { d[i * 4] *= .75; d[i * 4 + 1] *= .72; d[i * 4 + 2] *= .7; d[i * 4 + 3] = 255; } else d[i * 4 + 3] = 0; }
      g.putImageData(id, 0, 0); t.image = c; t.needsUpdate = true;
    };
    img.src = `assets/tex/${name}.jpg`;
    return t;
  });
}

export function water() { return cached('water', () => {
  const W = 256, c = canvas(W, W), g = c.getContext('2d'), img = g.createImageData(W, W), d = img.data;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const n = pfbm(x / W, y / W, 6, 6, 4, 5); const i = (y * W + x) * 4; d[i] = 128 + (n - .5) * 60; d[i + 1] = 128 + (pfbm(x / W, y / W, 6, 6, 4, 9) - .5) * 60; d[i + 2] = 255; d[i + 3] = 255; }
  g.putImageData(img, 0, 0); return finish(c, { srgb: false });
}); }
