import * as THREE from 'three';

export const EYE_BELOW_CROWN = 0.12;                      // eyes sit ~12 cm below the top of the head
export const eyeFromHeight = h => Math.min(2.05, Math.max(0.8, h - EYE_BELOW_CROWN));

/**
 * First-person walkthrough: WASD / arrows, drag (or touch) to look, wall + object collision,
 * natural walking pace and head-bob, adjustable body height.  Default person: 5 ft 10 in (1.778 m) → eyes at 1.66 m.
 */
export class Walk {
  constructor(world, colliders) {
    this.world = world; this.cam = world.camera; this.colliders = colliders; this.active = false;
    this.yaw = 0; this.pitch = 0; this.keys = new Set();
    this.height = 1.778; this.eye = eyeFromHeight(this.height);
    this.pace = 1.0; this.bob = true; this.fov = 62; this.walked = 0;
    this.joy = { x: 0, y: 0 }; this.look = null; this.vel = new THREE.Vector2(); this.tour = null;
    const c = world.renderer.domElement;
    window.addEventListener('keydown', e => { if (!this.active || e.target.matches('input,textarea,select')) return; this.keys.add(e.code); if (this.tour && /^(Key[WASD]|Arrow)/.test(e.code)) this.tour.takeOver(); if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    c.addEventListener('pointerdown', e => { if (!this.active || e.target !== c) return; this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; c.setPointerCapture?.(e.pointerId); });
    window.addEventListener('pointermove', e => {
      if (!this.active || !this.look || e.pointerId !== this.look.id) return;
      const k = .0042 * (this.cam.fov / 62); if (this.tour && Math.hypot(e.clientX - this.look.x, e.clientY - this.look.y) > 2) this.tour.takeOver();
      this.yaw -= (e.clientX - this.look.x) * k; this.pitch = Math.max(-1.3, Math.min(1.3, this.pitch - (e.clientY - this.look.y) * k)); this.look.x = e.clientX; this.look.y = e.clientY;
    });
    window.addEventListener('pointerup', e => { if (this.look && e.pointerId === this.look.id) this.look = null; });
    this._joystick();
    world.onFrame(dt => this.update(dt));
  }
  setHeight(m) { this.height = m; this.eye = eyeFromHeight(m); if (this.active) this.cam.position.y = this.eye; }
  setFov(v) { this.fov = v; if (this.active) { this.cam.fov = v; this.cam.updateProjectionMatrix(); } }
  _joystick() {
    const el = document.getElementById('joystick'); if (!el) return; const knob = el.querySelector('i'); let id = null, cx = 0, cy = 0;
    el.addEventListener('pointerdown', e => { id = e.pointerId; const r = el.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; el.setPointerCapture(e.pointerId); this._jm(e, cx, cy, knob); if (this.tour) this.tour.takeOver(); e.stopPropagation(); });
    el.addEventListener('pointermove', e => { if (e.pointerId === id) this._jm(e, cx, cy, knob); });
    const end = e => { if (e.pointerId === id) { id = null; this.joy = { x: 0, y: 0 }; knob.style.transform = 'translate(0,0)'; } };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  _jm(e, cx, cy, knob) { let dx = (e.clientX - cx) / 40, dy = (e.clientY - cy) / 40; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } this.joy = { x: dx, y: dy }; knob.style.transform = `translate(${dx * 34}px,${dy * 34}px)`; }

  /** pos = [x,y,z] (y ignored), target = [x,y,z] */
  enter(pos, target) {
    this.active = true; this.world.orbit.enabled = false;
    const p = pos ? new THREE.Vector3(...pos) : this.cam.position.clone(); p.y = this.eye; this.cam.position.copy(p);
    this.cam.fov = this.fov; this.cam.updateProjectionMatrix();
    if (target) { const t = new THREE.Vector3(...target); this.yaw = Math.atan2(-(t.x - p.x), -(t.z - p.z)); this.pitch = 0; }
    else { const d = new THREE.Vector3(); this.cam.getWorldDirection(d); this.yaw = Math.atan2(-d.x, -d.z); this.pitch = 0; }
    this.vel.set(0, 0); this.apply(); document.body.classList.add('walking');
  }
  exit() { this.active = false; this.tour?.stop(true); this.world.orbit.enabled = true; this.keys.clear(); document.body.classList.remove('walking'); }
  apply() { this.cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); }

  update(dt) {
    if (!this.active) return;
    if (this.tour && this.tour.playing) { this.tour.update(dt); return; }
    const k = this.keys;
    let fx = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - this.joy.y, sx = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0) + this.joy.x;
    if (k.has('ArrowLeft')) this.yaw += 1.6 * dt; if (k.has('ArrowRight')) this.yaw -= 1.6 * dt;
    if (k.has('KeyQ')) this.pitch = Math.min(1.3, this.pitch + dt); if (k.has('KeyZ')) this.pitch = Math.max(-1.3, this.pitch - dt);
    const run = k.has('ShiftLeft') || k.has('ShiftRight') ? 2.0 : 1;
    const walkSpeed = 1.4 * this.pace * (this.height / 1.778);          // ≈ a relaxed human pace (m/s); taller people stride a little faster
    const want = new THREE.Vector2();
    if (fx || sx) {
      const f = new THREE.Vector2(-Math.sin(this.yaw), -Math.cos(this.yaw)), r = new THREE.Vector2(Math.cos(this.yaw), -Math.sin(this.yaw));
      want.copy(f).multiplyScalar(fx).addScaledVector(r, sx); if (want.lengthSq() > 1) want.normalize(); want.multiplyScalar(walkSpeed * run);
    }
    this.vel.lerp(want, Math.min(1, dt * 9));                              // gentle acceleration / deceleration
    const step = this.vel.length() * dt;
    if (step > 1e-5) { this.cam.position.x += this.vel.x * dt; this.cam.position.z += this.vel.y * dt; this.collide(); this.walked += step; }
    const bob = this.bob ? Math.sin(this.walked * Math.PI * 2 / 1.5) * 0.018 * Math.min(1, this.vel.length() / walkSpeed) : 0;
    this.cam.position.y = this.eye + bob; this.apply();
  }

  collide() {
    const p = this.cam.position, R = .34, T = this.colliders.thick || .1;
    for (let pass = 0; pass < 3; pass++) {
      for (const [ax, az, bx, bz] of this.colliders.segs) {
        const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-6; let t = ((p.x - ax) * dx + (p.z - az) * dz) / l2; t = Math.max(0, Math.min(1, t));
        const cx = ax + dx * t, cz = az + dz * t, ox = p.x - cx, oz = p.z - cz, d = Math.hypot(ox, oz);
        if (d < R + T) { const push = (R + T - d) / (d || 1); p.x += ox * push; p.z += oz * push; }
      }
      for (const r of this.colliders.rects) {                                // oriented boxes (items): centre, half-extents, rotation about Y
        const c = Math.cos(r.rot), s = Math.sin(r.rot), lx = (p.x - r.cx) * c - (p.z - r.cz) * s, lz = (p.x - r.cx) * s + (p.z - r.cz) * c;
        if (Math.abs(lx) < r.hx + R && Math.abs(lz) < r.hz + R) {
          const px = r.hx + R - Math.abs(lx), pz = r.hz + R - Math.abs(lz); let nlx = lx, nlz = lz;
          if (px < pz) nlx = Math.sign(lx || 1) * (r.hx + R); else nlz = Math.sign(lz || 1) * (r.hz + R);
          p.x = r.cx + nlx * c + nlz * s; p.z = r.cz - nlx * s + nlz * c;
        }
      }
    }
  }
}

/**
 * Guided tour: the camera glides at walking pace along a smooth path at eye height, looking at points of interest.
 * waypoints: [{ p:[x,z], look:[x,y,z], cap:'caption' }]. Any movement key / drag takes over (free walk continues from there).
 */
export class Tour {
  constructor(walk, waypoints) {
    this.walk = walk; this.wp = waypoints; this.playing = false; this.u = 0; this.speed = 1.25; this.onEnd = null; this.onCaption = null; this.onProgress = null;
    this._build();
  }
  _build() {
    const y = this.walk.eye;
    this.pos = new THREE.CatmullRomCurve3(this.wp.map(w => new THREE.Vector3(w.p[0], y, w.p[1])), false, 'centripetal', .5);
    this.tgt = new THREE.CatmullRomCurve3(this.wp.map(w => new THREE.Vector3(w.look[0], w.look[1], w.look[2])), false, 'centripetal', .5);
    this.len = this.pos.getLength();
  }
  start(from = 0) {
    this._build(); this.u = from; this.playing = true; this.walk.tour = this; this._apply(0); this.lastCap = -1;
    this.walk.cam.fov = this.walk.fov; this.walk.cam.updateProjectionMatrix();
  }
  pause() { this.playing = false; } resume() { this.playing = true; this.walk.tour = this; }
  stop(silent) { this.playing = false; if (this.walk.tour === this) this.walk.tour = null; if (!silent) this.onEnd?.(false); }
  takeOver() { if (!this.playing && !this.walk.tour) return; this.playing = false; this.walk.tour = null; this.onEnd?.(true); }
  seek(u) { this.u = Math.max(0, Math.min(1, u)); this._apply(0); }
  _apply(dt) {
    const w = this.walk, cam = w.cam, p = this.pos.getPointAt(Math.min(1, this.u)), t = this.tgt.getPointAt(Math.min(1, this.u));
    cam.position.x = p.x; cam.position.z = p.z; w.walked += this.speed * dt;
    cam.position.y = w.eye + (w.bob ? Math.sin(w.walked * Math.PI * 2 / 1.5) * 0.018 : 0);
    const yaw = Math.atan2(-(t.x - p.x), -(t.z - p.z)), pitch = Math.atan2(t.y - cam.position.y, Math.hypot(t.x - p.x, t.z - p.z));
    // shortest-angle smoothing so looking never snaps
    let dy = yaw - w.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); const k = dt === 0 ? 1 : Math.min(1, dt * 3.2);
    w.yaw += dy * k; w.pitch += (Math.max(-.6, Math.min(.6, pitch)) - w.pitch) * k; w.apply();
    const idx = Math.min(this.wp.length - 1, Math.floor(this.u * (this.wp.length - 1) + .5)), cap = this.wp[idx].cap;
    if (idx !== this.lastCap) { this.lastCap = idx; this.onCaption?.(cap); }
    this.onProgress?.(this.u);
  }
  update(dt) {
    if (!this.playing) return;
    this.u += (this.speed * dt) / this.len;
    if (this.u >= 1) { this.u = 1; this._apply(dt); this.playing = false; this.walk.tour = null; this.onEnd?.(false); return; }
    this._apply(dt);
  }
}
