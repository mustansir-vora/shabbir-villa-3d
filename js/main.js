import * as THREE from 'three';
import { World } from './world.js';
import { Ground } from './ground.js';
import { Designer } from './designer.js';
import { Tools, fmtLen } from './tools.js';
import { Walk } from './walk.js';
import { buildVilla } from './house.js';
import { buildBoundary, buildSurroundings } from './site.js';
import { SITE, GROUND, VIEWPOINTS } from './data.js';
import { CATALOG, CATEGORIES, defaultParams } from './catalog.js';
import * as Store from './storage.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const D2R = Math.PI / 180;
const nextFrame = () => new Promise(r => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 60); });
const ORIG_PLOT = JSON.parse(JSON.stringify(SITE.plot)), ORIG_HOUSE = { ...SITE.house };
const pad = n => String(n).padStart(2, '0');
const fmtHour = h => `${pad(Math.floor(h))}:${pad(Math.round((h % 1) * 60) % 60)}`;

class App {
  constructor() { this.walking = false; this.before = false; this.units = 'm'; this.labels = []; this.handles = null; this.tween = null; this.hour = 15.5; this.date = '2026-12-01'; this.night = false; this.gateOpen = true; }

  async init() {
    const bar = $('#loadbar'), msg = $('#loadmsg'); window.__t = []; const t0 = performance.now(); const step = async (t, p) => { window.__t.push([t, Math.round(performance.now() - t0)]); msg.textContent = t; bar.style.width = p + '%'; await nextFrame(); };
    await step('Starting 3D engine…', 6);
    this.world = new World($('#c')); const { world } = this;
    await step('Laying the ground…', 14);
    this.ground = new Ground(world.scene);
    this.designer = new Designer(world, this.ground);
    await step('Building the villa…', 26);
    this.villa = buildVilla(); world.scene.add(this.villa); this.placeVilla();
    await step('Raising boundary walls and gate…', 40);
    this.rebuildSite(true);
    await step('Planting the neighbourhood…', 54);
    this.surround = buildSurroundings(); world.scene.add(this.surround);
    await step('Planting the garden…', 70);
    await this.loadInitialState();
    await step('Finishing touches…', 92);
    this.tools = new Tools(this);
    this.walk = new Walk(world, this.colliders);
    this.bindUI();
    this.designer.on(k => { if (k === 'history') this.syncHistoryButtons(); if (k === 'items' || k === 'ground') this.queueAutosave(); });
    world.onFrame(dt => this.frame(dt));
    this.goTo(VIEWPOINTS[0], true);
    world.start();
    window.__t.push(['done', Math.round(performance.now() - t0)]); bar.style.width = '100%'; $('#loading').classList.add('done'); setTimeout(() => $('#loading').remove(), 700);
    if (!localStorage.getItem('villa3d.seen')) { this.showHelp(); try { localStorage.setItem('villa3d.seen', '1'); } catch {} }
    window.__app = this;
  }

  // ── state ──────────────────────────────────────────────────────────────────
  extra() { return { h: this.hour, d: this.date, plot: SITE.plot.map(p => [+p[0].toFixed(2), +p[1].toFixed(2)]), house: { ...SITE.house } }; }
  applyExtra(x) {
    if (!x) return;
    if (x.plot && x.plot.length === SITE.plot.length) { x.plot.forEach((p, i) => { SITE.plot[i][0] = p[0]; SITE.plot[i][1] = p[1]; }); this.rebuildSite(); }
    if (x.house) { Object.assign(SITE.house, x.house); this.placeVilla(); }
    if (x.d) this.date = x.d; if (x.h != null) this.hour = x.h; this.applySun();
  }
  async loadInitialState() {
    let st = null, extra = null, source = 'existing';
    const m = location.hash.match(/#d=([A-Za-z0-9_-]+)/);
    if (m) { try { const p = await Store.decodeShare(m[1]); st = Store.unpackState(p); extra = { h: p.h, d: p.d, plot: p.plot, house: p.house }; source = 'link'; } catch (e) { console.warn('bad share link', e); } }
    if (!st) { const a = Store.loadAutosave(); if (a && a.state) { st = a.state; extra = a.extra; source = 'autosave'; } }
    if (!st) st = this.designer.baselineState();
    this.designer.loadState(st, { silent: true }); this.designer.ground.rebuild(this.designer.ops);
    this.applyExtra(extra); this.designer._tufts(true); this.designer.commit();
    this.source = source;
  }
  queueAutosave() { clearTimeout(this._as); if (this.before) return; this._as = setTimeout(() => Store.autosave(this.designer.exportState(), this.extra()), 600); }

  // ── site (walls, gate, house) ──────────────────────────────────────────────
  placeVilla() { this.villa.position.set(SITE.house.x, 0, SITE.house.z); this.villa.rotation.y = SITE.house.rotDeg * D2R; this.updateColliders(); }
  rebuildSite(first) {
    if (this.boundary) { this.world.scene.remove(this.boundary.group); this.boundary.group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
    this.boundary = buildBoundary(SITE); this.world.scene.add(this.boundary.group); this.boundary.setGateOpen?.(this.gateOpen);
    if (this.night) this.designer.setNight(true);
    this.updateColliders(); this.buildDimLabels(); if (!first) { this.designer?._tufts(); this.refreshEdgeInputs?.(); }
  }
  updateColliders() {
    const h = SITE.house, p = (Math.PI / 180) * h.rotDeg, c = Math.cos(p), s = Math.sin(p), lx = -3.675, lz = 12.65;
    const wx = h.x + lx * c + lz * s, wz = h.z - lx * s + lz * c;
    const segs = this.boundary ? this.boundary.colliders.concat(!this.gateOpen && this.boundary.gate ? [this.boundary.gate.seg] : []) : [];
    this.colliders = { segs, rects: [{ cx: wx, cz: wz, hx: 5.4, hz: 7.2, rot: p }], thick: .12 };
    if (this.walk) this.walk.colliders = this.colliders;
  }
  buildDimLabels() {
    this.labels.forEach(l => l.el.remove()); this.labels = []; const layer = $('#labels');
    SITE.plot.forEach((A, i) => { const B = SITE.plot[(i + 1) % SITE.plot.length]; const el = document.createElement('div'); el.className = 'dlabel'; layer.appendChild(el); this.labels.push({ i, el, p: new THREE.Vector3((A[0] + B[0]) / 2, 1.2, (A[1] + B[1]) / 2), len: Math.hypot(B[0] - A[0], B[1] - A[1]) }); });
    this.refreshLabels();
  }
  refreshLabels() { for (const l of this.labels) { l.el.textContent = fmtLen(l.len, this.units); } }
  updateLabels(proj) { const on = $('#lyDims')?.checked; for (const l of this.labels) { if (!on) { l.el.style.display = 'none'; continue; } const A = SITE.plot[l.i], B = SITE.plot[(l.i + 1) % SITE.plot.length]; l.p.set((A[0] + B[0]) / 2, 1.2, (A[1] + B[1]) / 2); l.len = Math.hypot(B[0] - A[0], B[1] - A[1]); proj(l.p, l.el); } }

  // ── sun ────────────────────────────────────────────────────────────────────
  applySun() { const [y, m, d] = this.date.split('-').map(Number); this.world.setSun(new Date(y, m - 1, d), this.hour); const sl = $('#hour'); if (sl) { sl.value = this.hour; $('#hourO').textContent = fmtHour(this.hour); $('#date').value = this.date; } this.queueAutosave?.(); }

  // ── camera ─────────────────────────────────────────────────────────────────
  goTo(vp, instant) {
    if (this.walking) this.setView('orbit', true);
    const isWalk = vp.id === 'walk'; if (isWalk) { this.setView('walk', false, vp); return; }
    const cam = this.world.camera, o = this.world.orbit;
    const to = { pos: new THREE.Vector3(...vp.pos), tgt: new THREE.Vector3(...vp.target), fov: vp.fov || 50 };
    if (instant) { cam.position.copy(to.pos); o.target.copy(to.tgt); cam.fov = to.fov; cam.updateProjectionMatrix(); o.update(); }
    else this.tween = { t: 0, from: { pos: cam.position.clone(), tgt: o.target.clone(), fov: cam.fov }, to };
    this.curVp = vp; if (vp.photo && $('#ovOn')?.checked) to.fov = this.photoFov(vp.fov);
    if (instant && vp.photo) { cam.fov = to.fov; cam.updateProjectionMatrix(); }
    this.setPhoto(vp.photo);
    $$('#viewseg button').forEach(b => b.classList.toggle('on', (b.dataset.view === 'top' && vp.id === 'top') || (b.dataset.view === 'orbit' && vp.id !== 'top')));
  }
  setView(v, quiet, vp) {
    const segs = $$('#viewseg button');
    if (v === 'walk') {
      this.walking = true; this.tools.setTool('select'); const cam = this.world.camera; cam.fov = 70; cam.updateProjectionMatrix();
      const w = vp || VIEWPOINTS.find(x => x.id === 'walk'); this.walk.enter(this.walkStartIsCurrent ? null : w.pos, this.walkStartIsCurrent ? null : w.target); this.walkStartIsCurrent = false;
      segs.forEach(b => b.classList.toggle('on', b.dataset.view === 'walk')); if (!quiet) this.toast('Walk mode — W A S D to move, drag to look, Esc to exit');
    } else {
      if (this.walking) { this.walk.exit(); this.walking = false; const p = this.world.camera.position, d = new THREE.Vector3(); this.world.camera.getWorldDirection(d); const o = this.world.orbit; o.target.copy(p).addScaledVector(d, 8); o.target.y = Math.max(0, o.target.y); o.update(); this.world.camera.fov = 55; this.world.camera.updateProjectionMatrix(); this.world.camera.position.y = Math.max(this.world.camera.position.y, 1.7); }
      segs.forEach(b => b.classList.toggle('on', b.dataset.view === v));
      if (v === 'top') this.goTo(VIEWPOINTS.find(x => x.id === 'top')); else if (!quiet) { const cur = this.world.camera.position; if (cur.y > 70 || cur.y < .2) this.goTo(VIEWPOINTS[0]); }
    }
  }
  /** keep the 3D view's framing identical to a 4:3 photo (object-fit: cover) so the overlay lines up */
  photoFov(vfov) {
    const ar = this.world.camera.aspect, v = vfov * D2R;
    return (ar >= 4 / 3 ? 2 * Math.atan(Math.tan(Math.atan(Math.tan(v / 2) * 4 / 3)) / ar) : v) / D2R;
  }
  fitFovToPhoto() {
    if (!this.curVp || !this.curVp.photo || !$('#ovOn')?.checked) return;
    const cam = this.world.camera; cam.fov = this.photoFov(this.curVp.fov); cam.updateProjectionMatrix();
  }
  setPhoto(name) {
    const img = $('#photoOverlay'); this.curPhoto = name || null; this.fitFovToPhoto();
    if (name && $('#ovOn')?.checked) { img.src = `assets/photos/${name}.jpg`; img.hidden = false; img.onerror = () => { img.hidden = true; this.toast('Photo not found — reference photos are kept out of the public repo by default.'); }; } else img.hidden = true;
    $$('#photoList button').forEach(b => b.classList.toggle('on', b.dataset.photo === name));
  }

  // ── frame ──────────────────────────────────────────────────────────────────
  frame(dt) {
    const cam = this.world.camera;
    if (this.tween) {
      const t = this.tween; t.t = Math.min(1, t.t + dt / .9); const k = t.t * t.t * (3 - 2 * t.t), o = this.world.orbit;
      cam.position.lerpVectors(t.from.pos, t.to.pos, k); o.target.lerpVectors(t.from.tgt, t.to.tgt, k); cam.fov = t.from.fov + (t.to.fov - t.from.fov) * k; cam.updateProjectionMatrix(); o.update(); if (t.t >= 1) this.tween = null;
    } else if (!this.walking) { this.world.orbit.update(); if (cam.position.y < .45) { cam.position.y = .45; } }
    if (this.playing) { this.hour += dt * 1.6; if (this.hour > 19.8) this.hour = 5; this.applySun(); }
    const d = new THREE.Vector3(); cam.getWorldDirection(d); const br = Math.atan2(d.x, -d.z) / D2R; const n = $('#compass i'); if (n) n.style.transform = `rotate(${-br}deg)`;
    if (this.walking) { const p = cam.position; p.x = Math.max(-70, Math.min(70, p.x)); p.z = Math.max(-60, Math.min(60, p.z)); }
  }

  // ── toasts / modal ─────────────────────────────────────────────────────────
  toast(msg, ms = 2800) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('show'), ms); }
  modal(html, actions = [{ label: 'Close', primary: true }]) {
    const m = $('#modal'), c = $('#mcard'); c.innerHTML = html + '<div class="row" id="macts"></div>'; m.classList.remove('hidden');
    for (const a of actions) { const b = document.createElement('button'); b.className = 'btn' + (a.primary ? ' primary' : ''); b.textContent = a.label; b.onclick = () => { if (!a.keep) m.classList.add('hidden'); a.fn?.(); }; $('#macts', c).appendChild(b); }
    m.onclick = e => { if (e.target === m) m.classList.add('hidden'); };
  }
  showHelp() {
    this.modal(`<h3>Welcome to the Shabbir Villa 3D studio</h3>
    <p>A to-scale model of the property, built from your map and photos. Use it to try ideas before touching the real garden.</p>
    <ul>
      <li><b>Look around:</b> drag to orbit, right-drag (or two-finger drag) to pan, scroll to zoom. <b>Walk</b> puts you at eye height.</li>
      <li><b>Add:</b> pick a plant or structure on the left, click the ground to place it. Click an item to select and drag it; <kbd>Q</kbd>/<kbd>E</kbd> rotate, <kbd>[</kbd>/<kbd>]</kbd> resize, <kbd>Del</kbd> delete.</li>
      <li><b>Ground:</b> paint lawn, gravel, paving, beds — brush or fill an outline.</li>
      <li><b>Sun:</b> slide the time and date to see real shadows. “Evening lights” shows lamps at dusk.</li>
      <li><b>Before / After</b> flips between the garden today and your design. <b>Share</b> makes a link that contains only your changes.</li>
      <li><b>Accuracy:</b> overlay your own photos on the 3D view and correct dimensions once you have tape-measured them.</li>
    </ul>
    <p style="color:#94a39a">Sizes and positions were estimated from a satellite screenshot and photos — treat them as ±1 m until corrected in the Accuracy tab.</p>`, [{ label: 'Start exploring', primary: true }]);
  }

  // ═════════════════════════════════════ UI ═════════════════════════════════
  bindUI() {
    const { tools, designer: d } = this;
    // rail / panels
    const side = $('#side');
    $$('#rail button').forEach(b => b.onclick = () => {
      const was = b.classList.contains('on'); const mobile = matchMedia('(max-width:860px)').matches;
      if (mobile && was) { side.classList.toggle('collapsed'); document.body.classList.toggle('sheet-closed', side.classList.contains('collapsed')); setTimeout(() => this.world.resize(), 280); return; } side.classList.remove('collapsed'); document.body.classList.remove('sheet-closed');
      $$('#rail button').forEach(x => x.classList.toggle('on', x === b)); $$('section[data-panel]').forEach(s => s.classList.toggle('on', s.dataset.panel === b.dataset.tab));
      if (b.dataset.tab !== 'add' && tools.tool === 'place') tools.setTool('select'); if (b.dataset.tab === 'ground') this.enterPaint(); else if (tools.tool === 'paint' || tools.tool === 'poly') tools.setTool('select');
      if (b.dataset.tab !== 'calib') { if (tools.tool === 'calibrate') tools.setTool('select'); $('#dragCorners').checked = false; this.showHandles(false); }
    });
    $('#collapse').onclick = () => { side.classList.toggle('collapsed'); $('#collapse').textContent = side.classList.contains('collapsed') ? '›' : '‹'; setTimeout(() => this.world.resize(), 280); };
    if (matchMedia('(max-width:860px)').matches) { side.classList.add('collapsed'); document.body.classList.add('sheet-closed'); }

    this.buildCatalog(); this.buildSurfaces(); this.buildViewpoints(); this.buildPhotoList(); this.buildEdgeInputs(); this.refreshDesigns();
    this.bindTop(); this.bindEnv(); this.bindGround(); this.bindInspector(); this.bindDesigns(); this.bindCalib();
    $('#toolbar').addEventListener('click', e => { const b = e.target.closest('button[data-tool]'); if (!b) return; tools.setTool(b.dataset.tool); });
    window.addEventListener('keydown', e => { if (e.target.matches('input,textarea,select')) return; if (e.key === 'v' || e.key === 'V') tools.setTool('select'); if (e.key === 'm' || e.key === 'M') tools.setTool('measure'); if (e.key === 'Escape' && this.walking) this.setView('orbit'); });
    window.addEventListener('resize', () => { this.world.resize(); this.fitFovToPhoto(); });
    this.syncHistoryButtons(); this.applySun(); this.onToolChanged('select');
    if (this.source === 'link') this.toast('Opened a shared design'); else if (this.source === 'autosave') this.toast('Restored your last session — Designs › Reset to start over', 4200);
  }

  bindTop() {
    const { tools, designer: d } = this;
    $$('#viewseg button').forEach(b => b.onclick = () => { if (b.dataset.view === 'walk') { if (this.walking) this.setView('orbit'); else { this.walkStartIsCurrent = this.world.camera.position.y < 4 && false; this.setView('walk'); } } else this.setView(b.dataset.view); });
    $('#vpsel').onchange = e => { const vp = VIEWPOINTS.find(v => v.id === e.target.value); if (vp) this.goTo(vp); };
    $('#undoBtn').onclick = () => { d.undo(); tools.select(null); }; $('#redoBtn').onclick = () => { d.redo(); tools.select(null); };
    $('#beforeBtn').onclick = () => this.toggleBefore();
    $('#shareBtn').onclick = () => this.share(); $('#helpBtn').onclick = () => this.showHelp();
  }
  syncHistoryButtons() { $('#undoBtn').disabled = !this.designer.canUndo(); $('#redoBtn').disabled = !this.designer.canRedo(); }
  buildViewpoints() { const s = $('#vpsel'); s.innerHTML = '<option value="" disabled selected>Viewpoints…</option>' + VIEWPOINTS.map(v => `<option value="${v.id}">${v.label}</option>`).join(''); }

  async toggleBefore() {
    const d = this.designer, b = $('#beforeBtn');
    if (!this.before) { this._saved = d.exportState(); d.loadState(d.baselineState()); this.before = true; b.classList.add('on'); b.textContent = 'Showing: Before'; $('#banner').textContent = 'BEFORE — the garden as it is today (editing paused)'; $('#banner').classList.remove('hidden'); this.tools.setTool('select'); this.tools.select(null); }
    else { d.loadState(this._saved); this.before = false; b.classList.remove('on'); b.textContent = 'Before / After'; $('#banner').classList.add('hidden'); }
  }

  // ── catalog ────────────────────────────────────────────────────────────────
  buildCatalog() {
    const cats = $('#cats'), grid = $('#catalog'), search = $('#search'); let active = 'All';
    const mk = (label) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { active = label; $$('button', cats).forEach(x => x.classList.toggle('on', x === b)); render(); }; if (label === 'All') b.classList.add('on'); cats.appendChild(b); };
    ['All', ...CATEGORIES].forEach(mk);
    const render = () => {
      const q = search.value.trim().toLowerCase(); grid.innerHTML = ''; let last = null;
      for (const cat of CATEGORIES) {
        if (active !== 'All' && active !== cat) continue;
        const entries = Object.entries(CATALOG).filter(([k, v]) => v.cat === cat && (!q || (v.label + ' ' + (v.note || '')).toLowerCase().includes(q)));
        if (!entries.length) continue; if (active === 'All') { const h = document.createElement('div'); h.className = 'catlabel'; h.textContent = cat; grid.appendChild(h); }
        for (const [k, v] of entries) { const t = document.createElement('button'); t.className = 'tile'; t.dataset.type = k; t.innerHTML = `<span class="ic">${v.icon}</span><span>${v.label}</span>${v.note ? `<small>${v.note}</small>` : ''}`; t.onclick = () => { if (this.before) { this.toast('Switch back to “After” to edit'); return; } this.tools.startPlace(k); }; grid.appendChild(t); }
      }
      this.markTile();
    };
    search.oninput = render; render(); this._renderCatalog = render;
  }
  markTile() { $$('#catalog .tile').forEach(t => t.classList.toggle('on', this.tools?.tool === 'place' && t.dataset.type === this.tools.place.type)); }

  onToolChanged(t) {
    $$('#toolbar button').forEach(b => b.classList.toggle('on', b.dataset.tool === t || (t === 'select' && b.dataset.tool === 'select')));
    const hint = { select: 'Click to select · drag to move', measure: 'Click two points to measure', place: 'Click the ground to place', paint: 'Drag to paint', poly: 'Click corners · double-click to finish', calibrate: 'Drag yellow corner handles' }[t] || '';
    $('#toolhint').textContent = hint; this.markTile();
    const pb = $('#placebox'); if (t === 'place') { pb.classList.remove('hidden'); this.fillPlaceBox(); } else pb.classList.add('hidden');
    $('#paintHint').textContent = t === 'poly' ? 'Click corners of the area, then “Fill area” (or double-click).' : 'Drag on the ground to paint. Right-drag to orbit, scroll to zoom.';
    $('#areaBtns').classList.toggle('hidden', !(this.paintMode === 'area'));
  }
  fillPlaceBox() {
    const t = this.tools, p = t.place, cat = CATALOG[p.type]; $('#placeName').textContent = cat?.label || p.type;
    const rot = $('#placeRot'), sc = $('#placeScale'); rot.value = ((p.rot % 360) + 360) % 360; sc.value = Math.round(p.scale * 100);
    const upd = () => { $('#placeRotO').textContent = Math.round(rot.value) + '°'; $('#placeScaleO').textContent = Math.round(sc.value) + '%'; };
    rot.oninput = () => { p.rot = +rot.value; upd(); }; sc.oninput = () => { p.scale = sc.value / 100; upd(); }; upd();
    this.paramInputs($('#placeParams'), p.type, p.params, () => t._makeGhost());
    $('#placeStop').onclick = () => t.setTool('select');
  }
  /** builds numeric/select inputs for a catalog type's params; `obj` is mutated; onChange called after */
  paramInputs(host, type, obj, onChange) {
    host.innerHTML = ''; const ps = CATALOG[type]?.params; if (!ps) return;
    for (const [k, def] of Object.entries(ps)) {
      const lab = document.createElement('label');
      if (def.options) { lab.innerHTML = `${def.label}<select>${def.options.map(o => `<option ${obj[k] === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`; lab.querySelector('select').onchange = e => { obj[k] = e.target.value; onChange(); }; }
      else { const v = obj[k] ?? def.def; lab.innerHTML = `${def.label}<output>${v}</output><input type="range" min="${def.min}" max="${def.max}" step="${def.step}" value="${v}">`; const inp = lab.querySelector('input'), out = lab.querySelector('output'); inp.oninput = () => { obj[k] = +inp.value; out.textContent = inp.value; }; inp.onchange = () => onChange(); }
      host.appendChild(lab);
    }
  }

  // ── inspector ──────────────────────────────────────────────────────────────
  onSelect(it, quiet) {
    const box = $('#inspector'); if (!it) { box.classList.add('hidden'); return; } box.classList.remove('hidden');
    const c = CATALOG[it.t]; $('#insName').textContent = c?.label || it.t; $('#insNote').textContent = it.existing ? 'Existing item (from your photos)' : 'Added by you';
    $('#insRot').value = it.r; $('#insRotO').textContent = Math.round(it.r) + '°'; $('#insScale').value = Math.round(it.s * 100); $('#insScaleO').textContent = Math.round(it.s * 100) + '%';
    if (document.activeElement !== $('#insX')) $('#insX').value = (+it.x).toFixed(2); if (document.activeElement !== $('#insZ')) $('#insZ').value = (+it.z).toFixed(2);
    if (!quiet || this._insFor !== it.id) { this._insFor = it.id; const obj = {}; const ps = c?.params || {}; for (const k of Object.keys(ps)) obj[k] = it[k] ?? ps[k].def; this.paramInputs($('#insParams'), it.t, obj, () => { this.designer.updateItem(it.id, { ...obj }); this.designer.commit(); }); }
  }
  bindInspector() {
    const { tools, designer: d } = this; const cur = () => tools.selected; let t;
    const later = () => { clearTimeout(t); t = setTimeout(() => d.commit(), 350); };
    $('#insRot').oninput = e => { d.updateItem(cur(), { r: +e.target.value }); $('#insRotO').textContent = e.target.value + '°'; later(); };
    $('#insScale').oninput = e => { d.updateItem(cur(), { s: e.target.value / 100 }); $('#insScaleO').textContent = e.target.value + '%'; later(); };
    $('#insX').onchange = e => { d.updateItem(cur(), { x: +e.target.value }); d.commit(); }; $('#insZ').onchange = e => { d.updateItem(cur(), { z: +e.target.value }); d.commit(); };
    $('#insDel').onclick = () => tools.del(); $('#insDup').onclick = () => tools.duplicate(); $('#insClose').onclick = () => tools.select(null);
  }

  // ── ground ─────────────────────────────────────────────────────────────────
  buildSurfaces() {
    const host = $('#surfaces'); host.innerHTML = '';
    GROUND.forEach((g, i) => { const b = document.createElement('button'); b.className = 'sw' + (i === 0 ? ' on' : ''); const bg = g.tex.startsWith('#') ? `background:${g.color}` : `background-image:url(assets/tex/${g.tex}.jpg)`; b.innerHTML = `<i style="${bg}"></i><span>${g.label}</span>`; b.onclick = () => { this.tools.brush.layer = i; $$('.sw', host).forEach(x => x.classList.toggle('on', x === b)); if (this.tools.tool !== 'paint' && this.tools.tool !== 'poly') this.enterPaint(); }; host.appendChild(b); });
  }
  enterPaint() { if (this.before) { this.toast('Switch back to “After” to edit'); return; } this.tools.setTool(this.paintMode === 'area' ? 'poly' : 'paint'); }
  bindGround() {
    const t = this.tools, d = this.designer; this.paintMode = 'brush';
    $$('#paintmode button').forEach(b => b.onclick = () => { this.paintMode = b.dataset.pm; $$('#paintmode button').forEach(x => x.classList.toggle('on', x === b)); t.setTool(this.paintMode === 'area' ? 'poly' : 'paint'); });
    $('#brushSize').oninput = e => { t.brush.radius = +e.target.value; $('#brushO').textContent = (+e.target.value).toFixed(1) + ' m'; };
    $('#brushStr').oninput = e => { t.brush.strength = +e.target.value; $('#strengthO').textContent = Math.round(e.target.value * 100) + '%'; };
    $('#polyDone').onclick = () => t.finishPoly(); $('#polyUndo').onclick = () => t.undoPolyPoint();
    $('#tuftDen').oninput = e => { this.ground.tuftDensity = +e.target.value; $('#tuftO').textContent = Math.round(e.target.value * 100) + '%'; d._tufts(); };
    $('#stopPaint').onclick = () => t.setTool('select');
    $('#resetGround').onclick = () => { if (!d.ops.length) { this.toast('Ground is already as photographed'); return; } d.clearGroundOps(); d.commit(); this.toast('Ground reset'); };
  }
  onPolyChanged(n) { $('#polyDone').textContent = n >= 3 ? `Fill area (${n} pts)` : `Fill area`; }

  // ── environment ────────────────────────────────────────────────────────────
  bindEnv() {
    const w = this.world;
    $('#hour').oninput = e => { this.hour = +e.target.value; this.applySun(); };
    $('#date').onchange = e => { if (e.target.value) { this.date = e.target.value; this.applySun(); } };
    $$('#seasons button').forEach(b => b.onclick = () => { this.date = '2026-' + b.dataset.d; this.applySun(); });
    $('#playDay').onclick = e => { this.playing = !this.playing; e.target.classList.toggle('on', this.playing); e.target.textContent = this.playing ? '❚❚ Pause' : '▶ Day cycle'; };
    $('#night').onclick = e => { this.night = !this.night; e.target.classList.toggle('on', this.night); if (this.night) { this._prevHour = this.hour; this.hour = 19.6; } else if (this._prevHour) this.hour = this._prevHour; this.designer.setNight(this.night); this.applySun(); };
    $('#lyGate').onchange = e => { this.gateOpen = e.target.checked; this.boundary.setGateOpen(this.gateOpen); this.updateColliders(); };
    $('#lyPlants').onchange = e => ['Trees', 'Palms', 'Shrubs & flowers'].forEach(c => this.designer.setCategoryVisible(c, e.target.checked));
    $('#lyExisting').onchange = e => this.designer.setExistingVisible(e.target.checked);
    $('#lySurround').onchange = e => { this.surround.visible = e.target.checked; };
    $('#lyShadow').onchange = e => { w.sun.castShadow = e.target.checked; w.scene.traverse(o => { if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(m => m.needsUpdate = true); } }); };
    this._fog = w.scene.fog; $('#lyRoof').onchange = e => { w.scene.fog = e.target.checked ? this._fog : null; };
    $$('#units button').forEach(b => b.onclick = () => { this.units = b.dataset.u; $$('#units button').forEach(x => x.classList.toggle('on', x === b)); this.tools.setUnits(this.units); this.refreshEdgeInputs(); });
    $$('#quality button').forEach(b => b.onclick = () => { $$('#quality button').forEach(x => x.classList.toggle('on', x === b)); this.setQuality(b.dataset.q); });
    this.setQuality(matchMedia('(max-width:860px)').matches || devicePixelRatio > 2.2 ? 'low' : 'med', true);
  }
  setQuality(q, sync) {
    const w = this.world, r = w.renderer, dpr = window.devicePixelRatio || 1;
    r.setPixelRatio(q === 'low' ? 1 : q === 'med' ? Math.min(dpr, 1.5) : Math.min(dpr, 2.25));
    const sz = q === 'low' ? 2048 : 4096; if (w.sun.shadow.mapSize.x !== sz) { w.sun.shadow.map?.dispose(); w.sun.shadow.map = null; w.sun.shadow.mapSize.set(sz, sz); }
    this.ground.tuftDensity = q === 'low' ? .4 : q === 'med' ? .75 : 1; $('#tuftDen').value = this.ground.tuftDensity; $('#tuftO').textContent = Math.round(this.ground.tuftDensity * 100) + '%'; this.designer._tufts();
    w.resize(); if (sync) $$('#quality button').forEach(x => x.classList.toggle('on', x.dataset.q === q));
  }

  // ── designs / sharing ──────────────────────────────────────────────────────
  thumb() { const r = this.world.renderer; r.render(this.world.scene, this.world.camera); const c = document.createElement('canvas'); c.width = 240; c.height = 160; const g = c.getContext('2d'); const s = r.domElement; const ar = s.width / s.height, tr = 240 / 160; let sw = s.width, sh = s.height, sx = 0, sy = 0; if (ar > tr) { sw = s.height * tr; sx = (s.width - sw) / 2; } else { sh = s.width / tr; sy = (s.height - sh) / 2; } g.drawImage(s, sx, sy, sw, sh, 0, 0, 240, 160); return c.toDataURL('image/jpeg', .7); }
  refreshDesigns() {
    const host = $('#designList'); const all = Store.listDesigns(); host.innerHTML = all.length ? '' : '<p class="hint">No saved designs yet. Save one to compare ideas side by side.</p>';
    for (const ds of all) {
      const row = document.createElement('div'); row.className = 'drow'; const when = new Date(ds.savedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
      row.innerHTML = `<img src="${ds.thumb || ''}" alt=""><div class="t"><b></b><small>${when} · ${ds.state.items.length} items</small></div><div class="a"><button class="mini" data-a="load">Open</button><button class="mini" data-a="over" title="Overwrite with current">Save</button><button class="mini" data-a="del">✕</button></div>`;
      $('b', row).textContent = ds.name;
      row.onclick = e => { const a = e.target.dataset.a; if (!a) return; if (a === 'load') { this.restoreDesign(ds); } if (a === 'over') { Store.overwriteDesign(ds.id, this.designer.exportState(), this.extra(), this.thumb()); this.toast('Saved over “' + ds.name + '”'); this.refreshDesigns(); } if (a === 'del') { Store.deleteDesign(ds.id); this.refreshDesigns(); } };
      host.appendChild(row);
    }
  }
  restoreDesign(ds) { if (this.before) this.toggleBefore(); this.designer.loadState(ds.state); this.applyExtra(ds.extra); this.designer.commit(); this.tools.select(null); this.toast('Opened “' + ds.name + '”'); }
  bindDesigns() {
    const d = this.designer;
    $('#saveDesign').onclick = () => { if (this.before) { this.toast('Switch back to “After” first'); return; } const name = $('#designName').value.trim() || ('Design ' + (Store.listDesigns().length + 1)); Store.saveDesign(name, d.exportState(), this.extra(), this.thumb()); $('#designName').value = ''; this.refreshDesigns(); this.toast('Saved “' + name + '”'); };
    $('#copyLink').onclick = () => this.share();
    $('#exportJson').onclick = () => Store.downloadText('shabbir-villa-design.json', JSON.stringify({ app: 'shabbir-villa-3d', state: d.exportState(), extra: this.extra() }, null, 1));
    $('#importJson').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const j = JSON.parse(await f.text()); const st = j.state || j; if (!st.items) throw 0; d.loadState(st); this.applyExtra(j.extra); d.commit(); this.toast('Design imported'); } catch { this.toast('That file is not a design'); } e.target.value = ''; };
    $('#shot').onclick = () => { const r = this.world.renderer; r.render(this.world.scene, this.world.camera); r.domElement.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'shabbir-villa.png'; a.click(); }, 'image/png'); };
    $('#resetAll').onclick = () => this.modal('<h3>Reset to the existing garden?</h3><p>This removes everything you added and restores removed items and the original ground. Saved designs are not affected.</p>', [{ label: 'Cancel' }, { label: 'Reset', primary: true, fn: () => { if (this.before) this.toggleBefore(); d.resetToExisting(); this.tools.select(null); Store.clearAutosave(); this.toast('Back to the existing garden'); } }]);
  }
  async share() {
    const p = Store.packState(this.designer.exportState(), this.extra()); const plotChanged = JSON.stringify(SITE.plot) !== JSON.stringify(ORIG_PLOT); if (!plotChanged) delete p.plot; if (JSON.stringify(SITE.house) === JSON.stringify(ORIG_HOUSE)) delete p.house;
    const code = await Store.encodeShare(p); const url = location.href.split('#')[0] + '#d=' + code;
    let copied = false; try { await navigator.clipboard.writeText(url); copied = true; } catch {}
    const long = url.length > 7000;
    this.modal(`<h3>${copied ? 'Link copied' : 'Share link'}</h3><p>Anyone who opens this link sees your design (${this.designer.items.size} items). It carries only your changes.</p><textarea readonly onclick="this.select()">${url}</textarea>${long ? '<p style="color:#ffb454">This link is long; some chat apps may cut it. Use “Download design” to share it as a file instead.</p>' : ''}`, [{ label: 'Done', primary: true }]);
  }

  // ── calibration ────────────────────────────────────────────────────────────
  buildEdgeInputs() {
    const host = $('#edgeList'); host.innerHTML = '';
    SITE.plot.forEach((A, i) => { const row = document.createElement('div'); row.className = 'er'; row.innerHTML = `<span>${SITE.edges[i].name}</span><input type="number" step="0.01" data-i="${i}">`; row.querySelector('input').onchange = e => this.setEdgeLength(i, this.units === 'ft' ? +e.target.value * .3048 : +e.target.value); host.appendChild(row); });
    this.refreshEdgeInputs();
    ['hx', 'hz', 'hr'].forEach(id => { $('#' + id).onchange = e => { const v = +e.target.value; if (id === 'hx') SITE.house.x = v; if (id === 'hz') SITE.house.z = v; if (id === 'hr') SITE.house.rotDeg = v; this.placeVilla(); this.queueAutosave(); }; });
    $('#hx').value = SITE.house.x; $('#hz').value = SITE.house.z; $('#hr').value = SITE.house.rotDeg;
  }
  refreshEdgeInputs() { const f = this.units === 'ft' ? 1 / .3048 : 1; $$('#edgeList input').forEach(inp => { const i = +inp.dataset.i, A = SITE.plot[i], B = SITE.plot[(i + 1) % SITE.plot.length]; inp.value = (Math.hypot(B[0] - A[0], B[1] - A[1]) * f).toFixed(2); inp.title = this.units === 'ft' ? 'feet' : 'metres'; }); $('#hx') && ($('#hx').value = SITE.house.x); }
  setEdgeLength(i, L) {
    if (!(L > 1)) return; const n = SITE.plot.length, A = SITE.plot[i], j = (i + 1) % n, B = SITE.plot[j]; const cur = Math.hypot(B[0] - A[0], B[1] - A[1]), k = L / cur;
    const dx = (B[0] - A[0]) * (k - 1), dz = (B[1] - A[1]) * (k - 1); SITE.plot[j][0] += dx; SITE.plot[j][1] += dz;
    this.rebuildSite(); this.refreshEdgeInputs(); this.queueAutosave(); this.toast('Edge resized — corners after it moved along');
  }
  showHandles(on) {
    if (this.handles) { this.handles.forEach(h => this.world.scene.remove(h)); this.handles = null; } if (!on) return;
    this.handles = SITE.plot.map((p, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, 3, 14), new THREE.MeshBasicMaterial({ color: 0xffd34d, depthTest: false, transparent: true, opacity: .85 })); m.position.set(p[0], 1.5, p[1]); m.userData.i = i; m.renderOrder = 20; this.world.scene.add(m); return m; });
  }
  moveHandle(i, x, z) { SITE.plot[i][0] = +x.toFixed(2); SITE.plot[i][1] = +z.toFixed(2); this.handles[i].position.set(x, 1.5, z); this._rbPending = true; clearTimeout(this._rb); this._rb = setTimeout(() => { this.rebuildSite(); }, 120); }
  commitPlot() { this.rebuildSite(); this.refreshEdgeInputs(); this.queueAutosave(); }
  bindCalib() {
    $('#dragCorners').onchange = e => { if (e.target.checked) { this.tools.setTool('calibrate'); this.showHandles(true); } else { this.tools.setTool('select'); this.showHandles(false); } };
    $('#measureBtn').onclick = () => this.tools.setTool('measure'); $('#clearMeasure').onclick = () => this.tools.clearMeasures();
    $('#ovOp').oninput = e => { $('#photoOverlay').style.opacity = e.target.value; $('#ovO').textContent = Math.round(e.target.value * 100) + '%'; }; $('#photoOverlay').style.opacity = .5;
    $('#ovOn').onchange = e => this.setPhoto(e.target.checked ? this.curPhoto : null);
  }
  buildPhotoList() {
    const host = $('#photoList'); host.innerHTML = '';
    for (const vp of VIEWPOINTS.filter(v => v.photo)) {
      const b = document.createElement('button'); b.dataset.photo = vp.photo; b.innerHTML = `<img src="assets/photos/${vp.photo}.jpg" alt="" loading="lazy"><span>${vp.label.replace('📷 ', '')}</span>`; b.querySelector('img').onerror = e => { b.style.display = 'none'; };
      b.onclick = () => { $('#ovOn').checked = true; this.goTo(vp); setTimeout(() => this.setPhoto(vp.photo), 0); $('#vpsel').value = vp.id; }; host.appendChild(b);
    }
  }
}

const app = new App();
app.init().catch(e => { console.error(e); const m = document.getElementById('loadmsg'); if (m) m.textContent = 'Something went wrong: ' + e.message; });
