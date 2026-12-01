import * as THREE from 'three';
import { buildPlant } from './plants.js';
import { buildProp } from './props.js';
import { CATALOG, ROUND_TYPES, defaultParams } from './catalog.js';
import { EXISTING_ITEMS } from './data.js';

const D2R = Math.PI / 180;
const NOBUILD = new Set(['id', 'x', 'z', 'r', 's', 'existing']);
const proxyMat = new THREE.MeshBasicMaterial({ visible: false });

export class Designer {
  constructor(world, ground) {
    this.world = world; this.scene = world.scene; this.ground = ground;
    this.root = new THREE.Group(); this.root.name = 'items'; this.scene.add(this.root);
    this.items = new Map(); this.nodes = new Map(); this.proxies = [];
    this.ops = []; this.cache = new Map();
    this.hist = []; this.histIdx = -1; this.listeners = new Set();
    this.nextId = 1000; this.night = false; this.hiddenCats = new Set();
    this._tuftTimer = 0;
  }
  on(cb) { this.listeners.add(cb); } emit(kind) { for (const f of this.listeners) f(kind); }

  // ── building ───────────────────────────────────────────────────────────────
  hash(it) { const o = {}; for (const k of Object.keys(it).sort()) if (!NOBUILD.has(k)) o[k] = it[k]; return JSON.stringify(o); }
  _proto(it) {
    const key = this.hash(it); let e = this.cache.get(key);
    if (!e) {
      const params = { ...defaultParams(it.t), ...it };
      const g = (CATALOG[it.t]?.plant ? buildPlant(params) : buildProp(params)) || buildProp(params) || buildPlant(params);
      if (!g) return null;
      g.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(g);
      e = { g, box: bb.isEmpty() ? new THREE.Box3(new THREE.Vector3(-.5, 0, -.5), new THREE.Vector3(.5, 1, .5)) : bb }; this.cache.set(key, e);
    }
    return e;
  }
  _mount(it) {
    const e = this._proto(it); if (!e) { console.warn('cannot build', it.t); return; }
    const wrap = new THREE.Group(); wrap.name = it.t; wrap.userData.itemId = it.id;
    const inst = e.g.clone(true); wrap.add(inst);
    // picking proxy
    const sz = e.box.getSize(new THREE.Vector3()), ctr = e.box.getCenter(new THREE.Vector3());
    let px;
    if (ROUND_TYPES.has(it.t) || it.t === 'flower_bed') { const r = Math.min(Math.max(Math.max(sz.x, sz.z) * .28, .35), 2.6), h = Math.max(.6, Math.min(sz.y, 14)); px = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 10), proxyMat); px.position.set(0, h / 2, 0); }
    else { px = new THREE.Mesh(new THREE.BoxGeometry(Math.max(sz.x, .4), Math.max(sz.y, .4), Math.max(sz.z, .4)), proxyMat); px.position.copy(ctr); }
    px.userData.itemId = it.id; px.name = 'pick'; wrap.add(px);
    this.proxies.push(px); this.root.add(wrap);
    const hidden = this.hiddenCats.has(CATALOG[it.t]?.cat) || (it.existing && this.hiddenCats.has('__existing'));
    wrap.visible = !hidden;
    this.nodes.set(it.id, { wrap, proxy: px, hash: this.hash(it), box: e.box, extent: Math.max(sz.x, sz.z) });
    this.applyTransform(it.id);
    if (this.night) this._lampsFor(wrap, true);
  }
  _unmount(id) {
    const n = this.nodes.get(id); if (!n) return;
    this.root.remove(n.wrap); this.proxies.splice(this.proxies.indexOf(n.proxy), 1); n.proxy.geometry.dispose(); this.nodes.delete(id);
  }
  applyTransform(id) {
    const it = this.items.get(id), n = this.nodes.get(id); if (!it || !n) return;
    n.wrap.position.set(it.x, 0, it.z); n.wrap.rotation.set(0, (it.r || 0) * D2R, 0); n.wrap.scale.setScalar(it.s || 1);
  }
  syncFromWrapper(id) {
    const it = this.items.get(id), n = this.nodes.get(id); if (!it || !n) return;
    it.x = +n.wrap.position.x.toFixed(3); it.z = +n.wrap.position.z.toFixed(3); n.wrap.position.y = 0;
    it.r = +(((n.wrap.rotation.y / D2R) % 360 + 360) % 360).toFixed(1); it.s = +Math.max(.1, n.wrap.scale.x).toFixed(3);
  }

  // ── item CRUD ──────────────────────────────────────────────────────────────
  addItem(it) {
    if (!it.id) it.id = 'u' + (this.nextId++); if (it.seed == null) it.seed = Math.floor(Math.random() * 900) + 1;
    it.r = it.r ?? 0; it.s = it.s ?? 1; this.items.set(it.id, it); this._mount(it); this._tufts(); this.emit('items'); return it;
  }
  removeItem(id) { this._unmount(id); this.items.delete(id); this._tufts(); this.emit('items'); }
  updateItem(id, patch) {
    const it = this.items.get(id); if (!it) return; Object.assign(it, patch);
    const n = this.nodes.get(id);
    if (!n || n.hash !== this.hash(it)) { this._unmount(id); this._mount(it); } else this.applyTransform(id);
    this._tufts(); this.emit('items');
  }
  get(id) { return this.items.get(id); }
  setCategoryVisible(cat, vis) { if (vis) this.hiddenCats.delete(cat); else this.hiddenCats.add(cat); this._applyVis(); }
  setExistingVisible(vis) { if (vis) this.hiddenCats.delete('__existing'); else this.hiddenCats.add('__existing'); this._applyVis(); }
  _applyVis() { for (const [id, n] of this.nodes) { const it = this.items.get(id); n.wrap.visible = !(this.hiddenCats.has(CATALOG[it.t]?.cat) || (it.existing && this.hiddenCats.has('__existing'))); } }

  // ── state / history ────────────────────────────────────────────────────────
  exportState() { return { v: 1, items: [...this.items.values()].map(i => ({ ...i })), ops: this.ops.map(o => ({ ...o })) }; }
  loadState(st, { silent } = {}) {
    const want = new Map(st.items.map(i => [i.id, i]));
    for (const id of [...this.items.keys()]) if (!want.has(id)) this._unmount(id), this.items.delete(id);
    for (const [id, it] of want) {
      const cur = this.items.get(id), copy = { ...it };
      if (!cur) { this.items.set(id, copy); this._mount(copy); }
      else { const same = this.hash(cur) === this.hash(copy); this.items.set(id, copy); if (same) this.applyTransform(id); else { this._unmount(id); this._mount(copy); } }
      const num = parseInt(String(id).replace(/\D/g, '')); if (id[0] === 'u' && num >= this.nextId) this.nextId = num + 1;
    }
    const opsStr = JSON.stringify(st.ops || []);
    if (opsStr !== JSON.stringify(this.ops)) { this.ops = JSON.parse(opsStr); this.ground.rebuild(this.ops); }
    this._tufts(); if (!silent) this.emit('items');
  }
  commit() { const s = JSON.stringify(this.exportState()); if (this.hist[this.histIdx] === s) return; this.hist.length = this.histIdx + 1; this.hist.push(s); if (this.hist.length > 80) this.hist.shift(); this.histIdx = this.hist.length - 1; this.emit('history'); }
  undo() { if (this.histIdx > 0) { this.histIdx--; this.loadState(JSON.parse(this.hist[this.histIdx])); this.emit('history'); return true; } return false; }
  redo() { if (this.histIdx < this.hist.length - 1) { this.histIdx++; this.loadState(JSON.parse(this.hist[this.histIdx])); this.emit('history'); return true; } return false; }
  canUndo() { return this.histIdx > 0; } canRedo() { return this.histIdx < this.hist.length - 1; }
  baselineState() { return { v: 1, items: EXISTING_ITEMS.map(i => ({ ...i })), ops: [] }; }
  resetToExisting() { this.loadState(this.baselineState()); this.commit(); }
  addGroundOp(op) { this.ops.push(op); this.ground._apply(op); this.ground.upload(); this._tufts(); this.emit('ground'); }
  clearGroundOps() { this.ops = []; this.ground.rebuild([]); this._tufts(); this.emit('ground'); }

  // ── grass tufts follow the paint, minus anything standing on it ────────────
  _tufts(immediate) {
    clearTimeout(this._tuftTimer);
    const run = () => {
      const ex = [];
      for (const [id, n] of this.nodes) { const it = this.items.get(id); const c = CATALOG[it.t]; if (!c || c.plant) continue; if (['pond', 'pool', 'deck', 'raised_bed', 'wall_segment', 'brick_stack', 'shed', 'pergola', 'gazebo', 'fountain', 'car', 'cabinet', 'water_tank', 'fire_pit', 'stepping_stones', 'planter_box', 'rubble'].includes(it.t)) ex.push([it.x, it.z, Math.max(.5, n.extent * (it.s || 1) * .42)]); }
      this.ground.rebuildTufts(ex);
    };
    if (immediate) run(); else this._tuftTimer = setTimeout(run, 380);
  }

  // ── night lamps ────────────────────────────────────────────────────────────
  setNight(on) { this.night = on; this.scene.traverse(o => this._lampObj(o, on)); }
  _lampsFor(root, on) { root.traverse(o => this._lampObj(o, on)); }
  _lampObj(o, on) { if (o.material && !Array.isArray(o.material) && o.material.emissive && o.material.emissive.getHex() === 0xffc46b) o.material.emissiveIntensity = on ? .85 : 0; if (o.isPointLight && o.userData.lamp) o.intensity = on ? 14 : 0; if (o.name === 'lampglobe' && o.material) { o.material.emissiveIntensity = on ? 2.2 : 0; } }
  pick(raycaster) { const h = raycaster.intersectObjects(this.proxies, false).filter(x => this.nodes.get(x.object.userData.itemId)?.wrap.visible); return h.length ? h[0] : null; }
}
