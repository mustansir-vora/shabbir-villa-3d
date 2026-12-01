import * as THREE from 'three';

/** First-person walk mode: WASD / arrows, drag to look, wall collision, touch joystick. */
export class Walk {
  constructor(world, colliders) {
    this.world = world; this.cam = world.camera; this.colliders = colliders; this.active = false;
    this.yaw = 0; this.pitch = 0; this.keys = new Set(); this.eye = 1.65; this.speed = 1.7;
    this.joy = { x: 0, y: 0 }; this.look = null;
    const c = world.renderer.domElement;
    window.addEventListener('keydown', e => { if (!this.active || e.target.matches('input,textarea,select')) return; this.keys.add(e.code); if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); });
    window.addEventListener('keyup', e => this.keys.delete(e.code));
    c.addEventListener('pointerdown', e => { if (!this.active) return; if (e.target !== c) return; this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; c.setPointerCapture?.(e.pointerId); });
    window.addEventListener('pointermove', e => { if (!this.active || !this.look || e.pointerId !== this.look.id) return; const k = .0042 * (this.cam.fov / 70); this.yaw -= (e.clientX - this.look.x) * k; this.pitch = Math.max(-1.3, Math.min(1.3, this.pitch - (e.clientY - this.look.y) * k)); this.look.x = e.clientX; this.look.y = e.clientY; });
    window.addEventListener('pointerup', e => { if (this.look && e.pointerId === this.look.id) this.look = null; });
    this._joystick();
    world.onFrame(dt => this.update(dt));
  }
  _joystick() {
    const el = document.getElementById('joystick'); if (!el) return; const knob = el.querySelector('i'); let id = null, cx = 0, cy = 0;
    el.addEventListener('pointerdown', e => { id = e.pointerId; const r = el.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; el.setPointerCapture(e.pointerId); this._jm(e, cx, cy, knob); e.stopPropagation(); });
    el.addEventListener('pointermove', e => { if (e.pointerId === id) this._jm(e, cx, cy, knob); });
    const end = e => { if (e.pointerId === id) { id = null; this.joy = { x: 0, y: 0 }; knob.style.transform = 'translate(0,0)'; } };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  _jm(e, cx, cy, knob) { let dx = (e.clientX - cx) / 40, dy = (e.clientY - cy) / 40; const l = Math.hypot(dx, dy); if (l > 1) { dx /= l; dy /= l; } this.joy = { x: dx, y: dy }; knob.style.transform = `translate(${dx * 34}px,${dy * 34}px)`; }
  enter(pos, target) {
    this.active = true; this.world.orbit.enabled = false;
    const p = pos ? new THREE.Vector3(...pos) : this.cam.position.clone(); p.y = this.eye; this.cam.position.copy(p);
    const t = target ? new THREE.Vector3(...target) : null; if (t) { this.yaw = Math.atan2(-(t.x - p.x), -(t.z - p.z)); this.pitch = 0; } else { const d = new THREE.Vector3(); this.cam.getWorldDirection(d); this.yaw = Math.atan2(-d.x, -d.z); this.pitch = 0; }
    this.apply(); document.body.classList.add('walking');
  }
  exit() { this.active = false; this.world.orbit.enabled = true; this.keys.clear(); document.body.classList.remove('walking'); }
  apply() { this.cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); }
  update(dt) {
    if (!this.active) return;
    const k = this.keys; let fx = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - this.joy.y, sx = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0) + this.joy.x;
    if (k.has('ArrowLeft')) this.yaw += 1.6 * dt; if (k.has('ArrowRight')) this.yaw -= 1.6 * dt;
    if (k.has('KeyQ')) this.pitch = Math.min(1.3, this.pitch + dt); if (k.has('KeyZ')) this.pitch = Math.max(-1.3, this.pitch - dt);
    const run = k.has('ShiftLeft') || k.has('ShiftRight') ? 2.4 : 1, sp = this.speed * run * dt;
    if (fx || sx) {
      const f = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)), r = new THREE.Vector3(-f.z * -1, 0, f.x * -1).set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const mv = f.multiplyScalar(fx).add(r.multiplyScalar(sx)); if (mv.lengthSq() > 1) mv.normalize(); mv.multiplyScalar(sp);
      this.cam.position.x += mv.x; this.cam.position.z += mv.z; this.collide();
    }
    this.cam.position.y = this.eye + Math.sin(performance.now() / 180) * (fx || sx ? .012 : 0); this.apply();
  }
  collide() {
    const p = this.cam.position, R = .38;
    for (let pass = 0; pass < 2; pass++) for (const [ax, az, bx, bz] of this.colliders.segs) {
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-6; let t = ((p.x - ax) * dx + (p.z - az) * dz) / l2; t = Math.max(0, Math.min(1, t));
      const cx = ax + dx * t, cz = az + dz * t, ox = p.x - cx, oz = p.z - cz, d = Math.hypot(ox, oz);
      if (d < R + (this.colliders.thick || .15)) { const push = (R + this.colliders.thick - d) / (d || 1); p.x += ox * push; p.z += oz * push; }
    }
    for (const r of this.colliders.rects) { // oriented rects: {cx,cz,hx,hz,rot}
      const c = Math.cos(r.rot), s = Math.sin(r.rot), lx = (p.x - r.cx) * c - (p.z - r.cz) * s, lz = (p.x - r.cx) * s + (p.z - r.cz) * c;
      if (Math.abs(lx) < r.hx + R && Math.abs(lz) < r.hz + R) {
        const px = r.hx + R - Math.abs(lx), pz = r.hz + R - Math.abs(lz); let nlx = lx, nlz = lz;
        if (px < pz) nlx = Math.sign(lx || 1) * (r.hx + R); else nlz = Math.sign(lz || 1) * (r.hz + R);
        p.x = r.cx + nlx * c + nlz * s; p.z = r.cz - nlx * s + nlz * c;
      }
    }
  }
}
