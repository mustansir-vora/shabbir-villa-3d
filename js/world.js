import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { SITE } from './data.js';
import { TEX } from './textures.js';

const D2R = Math.PI / 180;

/** Solar position for the site. date: JS Date (only Y/M/D used), hour: local decimal hours */
export function sunPosition(date, hour) {
  const start = new Date(date.getFullYear(), 0, 0), n = Math.floor((date - start) / 86400000);
  const B = (2 * Math.PI * (n - 81)) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const decl = 23.44 * D2R * Math.sin((2 * Math.PI * (284 + n)) / 365);
  const solar = hour + ((SITE.lon - 15 * SITE.tz) * 4 + eot) / 60;
  const H = 15 * D2R * (solar - 12), lat = SITE.lat * D2R;
  const sinEl = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(H);
  const el = Math.asin(sinEl);
  const azS = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(decl) * Math.cos(lat));
  const az = azS + Math.PI;                         // from north, clockwise
  return { el, az, dir: new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)) };
}

export class World {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 0.95; r.outputColorSpace = THREE.SRGBColorSpace;
    TEX.aniso = Math.min(8, r.capabilities.getMaxAnisotropy());

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.15, 900);
    this.camera.position.set(24, 34, 34);

    // sky
    this.sky = new Sky(); this.sky.scale.setScalar(5000); this.scene.add(this.sky);
    const u = this.sky.material.uniforms; u.turbidity.value = 5; u.rayleigh.value = 1.4; u.mieCoefficient.value = .006; u.mieDirectionalG.value = .82;
    this.skyEnv = new Sky(); this.skyEnv.scale.setScalar(5000); Object.assign(this.skyEnv.material.uniforms, { turbidity: u.turbidity, rayleigh: u.rayleigh, mieCoefficient: u.mieCoefficient, mieDirectionalG: u.mieDirectionalG, sunPosition: { value: new THREE.Vector3() }, up: { value: new THREE.Vector3(0, 1, 0) } });
    this.envScene = new THREE.Scene(); this.envScene.add(this.skyEnv);
    this.pmrem = new THREE.PMREMGenerator(r);

    // lights
    this.sun = new THREE.DirectionalLight(0xfff1dc, 3.2); this.sun.castShadow = true;
    const sc = this.sun.shadow.camera; sc.left = -38; sc.right = 38; sc.top = 38; sc.bottom = -38; sc.near = 1; sc.far = 220;
    this.sun.shadow.mapSize.set(4096, 4096); this.sun.shadow.bias = -0.00025; this.sun.shadow.normalBias = 0.05; this.sun.shadow.radius = 3.0; this.sun.shadow.blurSamples = 16;
    this.sun.target.position.set(0, 0, -3);
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xbfd8ff, 0x6a5a3c, 0.55); this.scene.add(this.hemi);
    this.scene.fog = new THREE.Fog(0xc9d8e6, 90, 420);

    // controls
    this.orbit = new OrbitControls(this.camera, canvas);
    this.orbit.target.set(-6, 1, -2); this.orbit.enableDamping = true; this.orbit.dampingFactor = .09;
    this.orbit.maxPolarAngle = Math.PI * .62; this.orbit.minDistance = 1.2; this.orbit.maxDistance = 160; this.orbit.zoomSpeed = .9;
    this.orbit.screenSpacePanning = false;

    this.frameCbs = []; this.clock = new THREE.Clock();
    this.resize(); window.addEventListener('resize', () => this.resize());
    this._envDirty = true; this._envT = 0;
    this.date = new Date(2026, 11, 1); this.hour = 10.4;
    this.setSun(this.date, this.hour);
  }
  resize() {
    const c = this.renderer.domElement.parentElement, w = c.clientWidth, h = c.clientHeight;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }
  setSun(date, hour) {
    this.date = date; this.hour = hour;
    const s = this.sunState = sunPosition(date, hour), el = s.el;
    const e = Math.max(0, Math.sin(el)), warm = Math.pow(1 - Math.min(1, el / (35 * D2R)), 1.6);
    this.sun.position.copy(this.sun.target.position).addScaledVector(s.dir, 120);
    this.sun.color.setRGB(1, 0.96 - warm * .36, .9 - warm * .6);
    const day = THREE.MathUtils.smoothstep(el, -.03, .12);
    this.sun.intensity = 3.4 * Math.pow(e, .55) * day; this.sun.visible = el > -.02;
    this.hemi.intensity = .22 + .38 * day + .1 * e;
    this.hemi.color.setRGB(.5 + .2 * day, .6 + .22 * day, .98); this.hemi.groundColor.setRGB(.2 + .14 * day, .19 + .1 * day, .16 + .04 * day);
    this.sky.material.uniforms.sunPosition.value.copy(s.dir); this.skyEnv.material.uniforms.sunPosition.value.copy(s.dir);
    const dusk = THREE.MathUtils.smoothstep(el, -.12, .1);
    this.scene.fog.color.setRGB(.74 * dusk + .02, .84 * dusk + .03, .92 * dusk + .06).lerp(new THREE.Color(1, .8, .6), warm * .25 * dusk);
    this.renderer.toneMappingExposure = .5 + .45 * dusk;
    this._envDirty = true;
    this.shadowFrame = 0;
  }
  _updateEnv() {
    const t = this.pmrem.fromScene(this.envScene, 0.02); if (this._envRT) this._envRT.dispose(); this._envRT = t;
    this.scene.environment = t.texture; this.scene.environmentIntensity = .55 * Math.max(.15, Math.min(1, Math.sin(this.sunState.el) * 2 + .35));
  }
  onFrame(cb) { this.frameCbs.push(cb); }
  start() {
    const loop = () => {
      requestAnimationFrame(loop);
      const dt = Math.min(.1, this.clock.getDelta());
      if (this._envDirty && performance.now() - this._envT > 400) { this._envDirty = false; this._envT = performance.now(); this._updateEnv(); }
      for (const f of this.frameCbs) f(dt);
      this.renderer.render(this.scene, this.camera);
    };
    loop();
  }
}
