import * as THREE from 'three';
import { CATALOG, defaultParams } from './catalog.js';
import { GROUND } from './data.js';

const D2R = Math.PI / 180;
const fmtLen = (m, units) => units === 'ft' ? (() => { const t = m / .3048, f = Math.floor(t), i = Math.round((t - f) * 12); return i === 12 ? `${f + 1}′ 0″` : `${f}′ ${i}″`; })() : `${m.toFixed(2)} m`;
export { fmtLen };

export class Tools {
  constructor(app) {
    this.app = app; const { world, designer } = app;
    this.world = world; this.d = designer; this.canvas = world.renderer.domElement;
    this.tool = 'select'; this.selected = null; this.units = 'm';
    this.ray = new THREE.Raycaster(); this.mouse = new THREE.Vector2(); this.ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.brush = { layer: 0, radius: 1.4, strength: 1 }; this.place = { type: null, rot: 0, scale: 1, params: {}, seed: 1, ghost: null };
    this.polyPts = []; this.measures = []; this.snap = false;
    this._build();
    const c = this.canvas;
    c.addEventListener('pointerdown', e => this.down(e)); window.addEventListener('pointermove', e => this.move(e)); window.addEventListener('pointerup', e => this.up(e));
    c.addEventListener('dblclick', e => this.dbl(e)); c.addEventListener('contextmenu', e => { if (this.tool === 'place') { e.preventDefault(); this.setTool('select'); } });
    window.addEventListener('keydown', e => this.key(e));
    world.onFrame(() => this.frame());
  }
  _build() {
    const sc = this.world.scene;
    this.ring = new THREE.Mesh(new THREE.RingGeometry(.92, 1, 48), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: .95, depthTest: false, side: THREE.DoubleSide })); this.ring.rotation.x = -Math.PI / 2; this.ring.visible = false; this.ring.renderOrder = 10; sc.add(this.ring);
    this.brushRing = new THREE.Mesh(new THREE.RingGeometry(.96, 1, 56), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, depthTest: false })); this.brushRing.rotation.x = -Math.PI / 2; this.brushRing.visible = false; this.brushRing.renderOrder = 10; sc.add(this.brushRing);
    this.brushFill = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .12, depthTest: false })); this.brushFill.rotation.x = -Math.PI / 2; this.brushFill.visible = false; this.brushFill.renderOrder = 9; sc.add(this.brushFill);
    this.polyLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xffd34d, depthTest: false })); this.polyLine.renderOrder = 11; this.polyLine.visible = false; sc.add(this.polyLine);
    this.polyDots = new THREE.Group(); sc.add(this.polyDots);
    this.measureGroup = new THREE.Group(); sc.add(this.measureGroup);
    this.measureLayer = document.getElementById('labels');
  }

  // ── tool switching ─────────────────────────────────────────────────────────
  setTool(t, opts = {}) {
    if (t !== 'place') this._endGhost();
    if (this.tool === 'poly' && t !== 'poly') this._clearPoly();
    if (this.tool === 'calibrate' && t !== 'calibrate') this.app.showHandles?.(false);
    if (t === 'place' || t === 'paint' || t === 'poly') this.app.ensureEdit?.();
    this.tool = t; if (t !== 'select') this.select(null);
    const o = this.world.orbit, B = THREE.MOUSE, T = THREE.TOUCH;
    if (t === 'select' || t === 'measure' || t === 'calibrate') { o.mouseButtons = { LEFT: B.ROTATE, MIDDLE: B.DOLLY, RIGHT: B.PAN }; o.touches = { ONE: T.ROTATE, TWO: T.DOLLY_PAN }; }
    else { o.mouseButtons = { LEFT: -1, MIDDLE: B.DOLLY, RIGHT: B.ROTATE }; o.touches = { ONE: -1, TWO: T.DOLLY_ROTATE }; }
    this.canvas.style.cursor = t === 'select' ? 'default' : t === 'measure' ? 'crosshair' : t === 'paint' || t === 'poly' ? 'none' : t === 'place' ? 'copy' : 'default';
    if (t === 'place') { Object.assign(this.place, opts); this.place.seed = Math.floor(Math.random() * 900) + 1; this._makeGhost(); }
    this.brushRing.visible = this.brushFill.visible = false; this.app.onToolChanged?.(t);
  }
  startPlace(type) { this.setTool('place', { type, rot: 0, scale: 1, params: { ...defaultParams(type) } }); }

  // ── helpers ────────────────────────────────────────────────────────────────
  _ndc(e) { const r = this.canvas.getBoundingClientRect(); this.mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); this.ray.setFromCamera(this.mouse, this.world.camera); }
  groundPoint(e) { this._ndc(e); const p = new THREE.Vector3(); return this.ray.ray.intersectPlane(this.ground, p) ? p : null; }
  snapv(v) { if (!this.snap) return v; return Math.round(v / .25) * .25; }

  // ── selection ──────────────────────────────────────────────────────────────
  select(id) {
    this.selected = id; const it = id && this.d.get(id);
    this.ring.visible = !!it; if (it) this._updateRing();
    this.app.onSelect?.(it || null);
  }
  _updateRing() {
    const it = this.d.get(this.selected), n = this.d.nodes.get(this.selected); if (!it || !n) { this.ring.visible = false; return; }
    const r = Math.min(Math.max(n.extent * (it.s || 1) * .5, .6), 9); this.ring.scale.set(r, r, r); this.ring.position.set(it.x, .06, it.z);
  }
  del() { if (!this.selected) return; this.d.removeItem(this.selected); this.select(null); this.d.commit(); }
  duplicate() { const it = this.d.get(this.selected); if (!it) return; const c = { ...it, id: undefined, existing: false, x: it.x + 1.2, z: it.z + 1.2, seed: Math.floor(Math.random() * 900) + 1 }; const n = this.d.addItem(c); this.select(n.id); this.d.commit(); }
  rotate(deg) { const it = this.d.get(this.selected); if (!it) return; this.d.updateItem(it.id, { r: ((it.r + deg) % 360 + 360) % 360 }); this.app.onSelect?.(this.d.get(it.id), true); this._updateRing(); }
  scale(f) { const it = this.d.get(this.selected); if (!it) return; this.d.updateItem(it.id, { s: +Math.min(4, Math.max(.2, it.s * f)).toFixed(3) }); this.app.onSelect?.(this.d.get(it.id), true); this._updateRing(); }

  // ── ghost for placing ──────────────────────────────────────────────────────
  _makeGhost() {
    this._endGhost(); const t = this.place.type; if (!t) return;
    const it = { t, seed: this.place.seed, ...this.place.params }; const e = this.d._proto(it); if (!e) return;
    this.place.ghost = e.g.clone(true); this.place.ghost.visible = false; this.world.scene.add(this.place.ghost);
    this.place.ghost.traverse(o => { if (o.isPointLight) o.intensity = 0; });
  }
  _endGhost() { if (this.place.ghost) { this.world.scene.remove(this.place.ghost); this.place.ghost = null; } }

  // ── pointer events ─────────────────────────────────────────────────────────
  down(e) {
    if (this.app.walking) return;
    this._down = { x: e.clientX, y: e.clientY, t: performance.now(), btn: e.button };
    if (e.button !== 0) return;
    const gp = this.groundPoint(e);
    if (this.tool === 'select') {
      if (!this.app.editMode) return;                       // view-only: clicks and drags only orbit the camera
      this._ndc(e); const h = this.d.pick(this.ray);
      if (h) { const id = h.object.userData.itemId, it = this.d.get(id); this.select(id); this.world.orbit.enabled = false; const p = gp || new THREE.Vector3(it.x, 0, it.z); this.drag = { id, dx: it.x - p.x, dz: it.z - p.z, moved: false, sx: e.clientX, sy: e.clientY }; this.canvas.setPointerCapture?.(e.pointerId); }
      this._maybeHandle(e, gp);
    } else if (this.tool === 'place' && gp) {
      this.placeAt(gp);
    } else if (this.tool === 'paint' && gp) {
      this.stroke = { k: 'stroke', l: this.brush.layer, r: +this.brush.radius.toFixed(2), str: this.brush.strength, pts: [[+gp.x.toFixed(2), +gp.z.toFixed(2)]] };
      this.d.ground.stroke(this.stroke.pts, this.stroke.l, this.stroke.r, this.stroke.str); this.d.ground.upload(); this._last = gp.clone(); this.canvas.setPointerCapture?.(e.pointerId);
    } else if (this.tool === 'poly' && gp) {
      this.polyPts.push([+gp.x.toFixed(2), +gp.z.toFixed(2)]); this._refreshPoly();
    } else if (this.tool === 'measure' && gp) {
      this._measureClick(gp);
    } else if (this.tool === 'calibrate') this._maybeHandle(e, gp);
  }
  move(e) {
    if (this.app.walking) return;
    if (!this.tool) return;
    const need = this.drag || this.stroke || this.tool === 'place' || this.tool === 'paint' || this.tool === 'poly' || this.tool === 'measure' || this.handleDrag;
    if (!need) return; if (e.target !== this.canvas && !this.drag && !this.stroke && !this.handleDrag) return;
    const gp = this.groundPoint(e); this.cursor = gp;
    if (this.drag && !this.drag.moved && Math.hypot(e.clientX - this.drag.sx, e.clientY - this.drag.sy) < 7) return;   // a click is not a drag
    if (this.drag && gp) { const it = this.d.get(this.drag.id); const nx = this.snapv(gp.x + this.drag.dx), nz = this.snapv(gp.z + this.drag.dz); if (Math.hypot(nx - it.x, nz - it.z) > .005) { this.drag.moved = true; it.x = nx; it.z = nz; this.d.applyTransform(it.id); this._updateRing(); this.app.onSelect?.(it, true); } }
    if (this.handleDrag && gp) { this.app.moveHandle(this.handleDrag.i, gp.x, gp.z); }
    if (this.stroke && gp) {
      const last = this.stroke.pts[this.stroke.pts.length - 1], d = Math.hypot(gp.x - last[0], gp.z - last[1]);
      if (d > Math.max(.12, this.stroke.r * .22)) { const pt = [+gp.x.toFixed(2), +gp.z.toFixed(2)]; this.d.ground.stroke([last, pt], this.stroke.l, this.stroke.r, this.stroke.str); this.stroke.pts.push(pt); this.d.ground.upload(); }
    }
    if (this.tool === 'place' && this.place.ghost && gp) { const g = this.place.ghost; g.visible = true; g.position.set(this.snapv(gp.x), 0, this.snapv(gp.z)); g.rotation.y = this.place.rot * D2R; g.scale.setScalar(this.place.scale); }
    if (this.tool === 'paint' || this.tool === 'poly') { if (gp) { this.brushRing.visible = this.brushFill.visible = true; const r = this.tool === 'paint' ? this.brush.radius : .12; this.brushRing.position.set(gp.x, .05, gp.z); this.brushFill.position.set(gp.x, .045, gp.z); this.brushRing.scale.set(r, r, r); this.brushFill.scale.set(r, r, r); } }
    if (this.tool === 'measure' && this.pendingA && gp) this._previewMeasure(gp);
  }
  up(e) {
    if (this.drag) { const moved = this.drag.moved; this.drag = null; this.world.orbit.enabled = true; if (moved) { this.d.syncFromWrapper?.(this.selected); this.d.commit(); this.d._tufts(); } }
    if (this.handleDrag) { this.handleDrag = null; this.world.orbit.enabled = true; this.app.commitPlot?.(); }
    if (this.stroke) { const op = this.stroke; this.stroke = null; this.d.ops.push(op); this.d.commit(); this.d._tufts(); this.d.emit('ground'); }
    if (this.tool === 'select' && this._down && e.button === 0) {
      const dx = e.clientX - this._down.x, dy = e.clientY - this._down.y; const click = Math.hypot(dx, dy) < 5 && performance.now() - this._down.t < 500;
      if (click && e.target === this.canvas) { this._ndc(e); if (!this.d.pick(this.ray)) this.select(null); }
    }
    this._down = null;
  }
  dbl(e) { if (this.tool === 'poly') this.finishPoly(); }
  placeAt(gp) {
    const p = this.place; const it = { t: p.type, x: this.snapv(gp.x), z: this.snapv(gp.z), r: p.rot, s: p.scale, seed: p.seed, existing: false, ...p.params };
    const n = this.d.addItem(it); this.d.commit(); this.app.toast?.(`${CATALOG[p.type]?.label || p.type} placed — click to place another, right-click or Esc to stop`);
    this.place.seed = Math.floor(Math.random() * 900) + 1; this._makeGhost(); if (this.place.ghost) { this.place.ghost.position.copy(this.ring.position); this.place.ghost.visible = false; }
    return n;
  }

  // ── polygon fill ───────────────────────────────────────────────────────────
  _refreshPoly() {
    const pts = this.polyPts.map(p => new THREE.Vector3(p[0], .08, p[1])); if (pts.length > 2) pts.push(pts[0].clone());
    this.polyLine.geometry.dispose(); this.polyLine.geometry = new THREE.BufferGeometry().setFromPoints(pts); this.polyLine.visible = pts.length > 1;
    this.polyDots.clear(); for (const p of this.polyPts) { const m = new THREE.Mesh(new THREE.SphereGeometry(.14, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd34d, depthTest: false })); m.position.set(p[0], .1, p[1]); m.renderOrder = 12; this.polyDots.add(m); }
    this.app.onPolyChanged?.(this.polyPts.length);
  }
  _clearPoly() { this.polyPts = []; this._refreshPoly(); }
  finishPoly() { if (this.polyPts.length < 3) { this.app.toast?.('Click at least 3 points'); return; } const op = { k: 'poly', l: this.brush.layer, soft: .35, pts: this.polyPts.slice() }; this.d.addGroundOp(op); this.d.commit(); this._clearPoly(); }
  undoPolyPoint() { this.polyPts.pop(); this._refreshPoly(); }

  // ── measuring ──────────────────────────────────────────────────────────────
  _measureClick(gp) {
    if (!this.pendingA) { this.pendingA = gp.clone(); this._tempLine = this._mkLine(this.pendingA, gp); this.measureGroup.add(this._tempLine); this.app.toast?.('Click the second point'); return; }
    const a = this.pendingA, b = gp.clone(); this.pendingA = null; this.measureGroup.remove(this._tempLine); const line = this._mkLine(a, b); this.measureGroup.add(line);
    const el = document.createElement('div'); el.className = 'mlabel'; this.measureLayer.appendChild(el); this.measures.push({ a, b, line, el }); this._refreshLabels();
  }
  _previewMeasure(gp) { this.measureGroup.remove(this._tempLine); this._tempLine = this._mkLine(this.pendingA, gp); this.measureGroup.add(this._tempLine); this._tempB = gp.clone(); }
  _mkLine(a, b) { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a.x, .15, a.z), new THREE.Vector3(b.x, .15, b.z)]); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0x35e0ff, depthTest: false })); l.renderOrder = 12; return l; }
  clearMeasures() { for (const m of this.measures) { this.measureGroup.remove(m.line); m.el.remove(); } this.measures = []; this.pendingA = null; if (this._tempLine) this.measureGroup.remove(this._tempLine); }
  _refreshLabels() { for (const m of this.measures) m.el.textContent = fmtLen(m.a.distanceTo(m.b), this.units) + ' · ' + (this.units === 'm' ? fmtLen(m.a.distanceTo(m.b), 'ft') : fmtLen(m.a.distanceTo(m.b), 'm')); }
  setUnits(u) { this.units = u; this._refreshLabels(); this.app.refreshLabels?.(); }

  // ── calibrate handles ──────────────────────────────────────────────────────
  _maybeHandle(e, gp) {
    if (this.tool !== 'calibrate' || !this.app.handles) return;
    this._ndc(e); const h = this.ray.intersectObjects(this.app.handles, false);
    if (h.length) { this.handleDrag = { i: h[0].object.userData.i }; this.world.orbit.enabled = false; }
  }

  // ── keyboard ───────────────────────────────────────────────────────────────
  key(e) {
    if (e.target.matches('input, textarea, select')) { if (e.key === 'Escape') e.target.blur(); return; }
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? this.d.redo() : this.d.undo(); this.select(this.d.get(this.selected) ? this.selected : null); return; }
    if (ctrl && e.key.toLowerCase() === 'y') { e.preventDefault(); this.d.redo(); return; }
    if (ctrl && e.key.toLowerCase() === 'd') { e.preventDefault(); this.duplicate(); return; }
    if (this.app.walking) return;
    if (e.key === 'Escape') { if (this.pendingA) { this.pendingA = null; this.measureGroup.remove(this._tempLine); } else if (this.tool === 'poly' && this.polyPts.length) this._clearPoly(); else { this.setTool('select'); this.select(null); } return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { if (this.tool === 'poly') { this.undoPolyPoint(); e.preventDefault(); } else if (this.selected) { e.preventDefault(); this.del(); } return; }
    if (e.key === 'Enter' && this.tool === 'poly') { this.finishPoly(); return; }
    const step = e.shiftKey ? 5 : 15;
    if (e.key === 'q' || e.key === 'Q') { if (this.tool === 'place') { this.place.rot -= step; } else this.rotate(-step); }
    if (e.key === 'e' || e.key === 'E') { if (this.tool === 'place') { this.place.rot += step; } else this.rotate(step); }
    if (e.key === ']') { if (this.tool === 'place') this.place.scale = Math.min(4, this.place.scale * 1.08); else this.scale(1.08); }
    if (e.key === '[') { if (this.tool === 'place') this.place.scale = Math.max(.2, this.place.scale / 1.08); else this.scale(1 / 1.08); }
    if (e.key === 'g' || e.key === 'G') { this.snap = !this.snap; this.app.toast?.('Snap to 25 cm grid: ' + (this.snap ? 'on' : 'off')); }
    if (this.selected && this.tool === 'select' && e.key.startsWith('Arrow')) {
      e.preventDefault(); const it = this.d.get(this.selected), s = e.shiftKey ? 1 : .1; const dx = e.key === 'ArrowLeft' ? -s : e.key === 'ArrowRight' ? s : 0, dz = e.key === 'ArrowUp' ? -s : e.key === 'ArrowDown' ? s : 0;
      this.d.updateItem(it.id, { x: +(it.x + dx).toFixed(3), z: +(it.z + dz).toFixed(3) }); this.app.onSelect?.(this.d.get(it.id), true); this._updateRing(); clearTimeout(this._nt); this._nt = setTimeout(() => this.d.commit(), 400);
    }
  }

  // ── per frame ──────────────────────────────────────────────────────────────
  frame() {
    if (this.selected) this._updateRing();
    if (this.ring.visible) this.ring.material.opacity = .65 + .3 * Math.sin(performance.now() / 260);
    // project measure labels
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, v = new THREE.Vector3();
    const proj = (p, el) => { v.copy(p).project(this.world.camera); const vis = v.z < 1 && v.z > -1; el.style.display = vis ? 'block' : 'none'; el.style.left = ((v.x * .5 + .5) * w) + 'px'; el.style.top = ((-v.y * .5 + .5) * h) + 'px'; };
    for (const m of this.measures) proj(m.a.clone().lerp(m.b, .5).setY(.3), m.el);
    if (this.pendingA && this._tempB) { if (!this._liveEl) { this._liveEl = document.createElement('div'); this._liveEl.className = 'mlabel live'; this.measureLayer.appendChild(this._liveEl); } this._liveEl.textContent = fmtLen(this.pendingA.distanceTo(this._tempB), this.units); proj(this.pendingA.clone().lerp(this._tempB, .5).setY(.3), this._liveEl); } else if (this._liveEl) { this._liveEl.remove(); this._liveEl = null; this._tempB = null; }
    if (this.app.updateLabels) this.app.updateLabels(proj);
  }
}
export { GROUND };
