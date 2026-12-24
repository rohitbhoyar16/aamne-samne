// Short-lived things: tracers, dust, bullet holes, grenades, smoke, the beacon.
import * as THREE from '../lib/three.module.min.js';
import { ray, world } from './physics.js';
import { glow, hole } from './textures.js';
import { TUNE, lerp, clamp } from './config.js';

const V = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), ONE = new THREE.Vector3(1, 1, 1), COL = new THREE.Color();
const DUST = { plaster: 0xe9dcc4, stone: 0xd8b48a, pave: 0xd8b48a, wood: 0xb98a55, metal: 0xffc35a, sack: 0xcfb98f, clay: 0xc46a40, gate: 0xffb070 };

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.tracers = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(.018, .018, 1), new THREE.MeshBasicMaterial({ color: 0xffe9b0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.visible = false; m.frustumCulled = false; scene.add(m); return { m, t: 1 }; }); this.ti = 0;
    this.holes = new THREE.InstancedMesh(new THREE.PlaneGeometry(.16, .16), new THREE.MeshBasicMaterial({ map: hole(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 80); this.holes.count = 0; this.holes.frustumCulled = false; this.hi = 0; scene.add(this.holes);
    this.N = 220; this.dust = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.05), new THREE.MeshLambertMaterial(), this.N); this.dust.frustumCulled = false; this.ps = Array.from({ length: this.N }, () => ({ l: 0 })); this.pi = 0; scene.add(this.dust);
    for (let i = 0; i < this.N; i++) { this.dust.setMatrixAt(i, M.makeScale(0, 0, 0)); this.dust.setColorAt(i, COL.set(0xffffff)); }
    const star = glow('rgba(255,250,225,1)', 'rgba(255,150,40,0)', true); this.starTex = star;
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); this.flash.visible = false; scene.add(this.flash); this.ft = 0;
    this.lamp = new THREE.PointLight(0xffc070, 0, 9, 1.6); scene.add(this.lamp);
    this.pop = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); this.pop.visible = false; scene.add(this.pop); this.popT = 0;
    this.nades = []; this.clouds = [];
    // gulal cloud: lumpy opaque ball, two shades of pink
    const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const n = Math.sin(V.x * 5.1 + 1) * Math.sin(V.y * 4.3 + 2) * Math.sin(V.z * 4.7); V.multiplyScalar(1 + n * .13 + Math.sin(V.x * 11) * Math.sin(V.y * 12) * Math.sin(V.z * 10) * .05); p.setXYZ(i, V.x, V.y, V.z); } g.computeVertexNormals(); this.cloudGeo = g;
    this.cloudMat = new THREE.MeshLambertMaterial({ color: 0xf0478f, emissive: 0xb01a5c, emissiveIntensity: .3, side: THREE.DoubleSide });
    this.potGeo = new THREE.SphereGeometry(.075, 12, 8);
    // beacon in the well
    const b = this.beacon = new THREE.Group(); b.position.set(0, -1.18, 0);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(.16, .3, 14, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0xffa62b, transparent: true, opacity: .32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.beam.position.y = 7.6;
    this.flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow('rgba(255,214,120,1)', 'rgba(255,120,20,0)'), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); this.flame.position.y = .95; this.flame.scale.set(.9, 1.3, 1);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(2.45, 2.6, 56), new THREE.MeshBasicMaterial({ color: 0xffb53d, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false, fog: false })); this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = -.28;
    b.add(this.beam, this.flame, this.ring); b.visible = false; scene.add(b); this.time = 0;
  }
  clear() { for (const n of this.nades) this.scene.remove(n.m); this.nades = []; for (const c of this.clouds) this.scene.remove(c.m); this.clouds = []; world.smokes.length = 0; this.holes.count = 0; this.hi = 0; this.beacon.visible = false; }
  tracer(a, b) { const t = this.tracers[this.ti++ % 24]; t.a = { ...pt(a) }; t.b = { ...pt(b) }; t.len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); if (t.len < 2) return; t.t = 0; t.m.visible = true; t.m.position.set(a.x, a.y, a.z); t.m.lookAt(b.x, b.y, b.z); }
  muzzle(p, size = .5) { this.flash.position.copy(p); this.flash.scale.setScalar(size * (.8 + Math.random() * .5)); this.flash.material.rotation = Math.random() * 6; this.flash.visible = true; this.ft = .045; this.lamp.position.copy(p); this.lamp.intensity = 14; }
  puff(p, n, color, count = 7, speed = 2.4, size = 1) {
    COL.set(color);
    for (let i = 0; i < count; i++) { const q = this.ps[this.pi]; q.x = p.x; q.y = p.y; q.z = p.z; q.vx = (n.x + (Math.random() - .5) * 1.5) * speed * Math.random(); q.vy = (n.y + (Math.random() - .3) * 1.5) * speed * Math.random() + .6; q.vz = (n.z + (Math.random() - .5) * 1.5) * speed * Math.random(); q.l = q.m = .3 + Math.random() * .4; q.s = size * (.4 + Math.random() * .9); q.r = Math.random() * 6; this.dust.setColorAt(this.pi, COL); this.pi = (this.pi + 1) % this.N; }
    this.dust.instanceColor.needsUpdate = true;
  }
  impact(h) {
    this.puff(h.p, h.n, DUST[h.box.kind] || DUST.plaster, h.box.kind === 'metal' ? 9 : 7); if (h.box.kind === 'gate') return;
    Q.setFromUnitVectors(Z, V.set(h.n.x, h.n.y, h.n.z)); M.compose(new THREE.Vector3(h.p.x + h.n.x * .006, h.p.y + h.n.y * .006, h.p.z + h.n.z * .006), Q, ONE); this.holes.setMatrixAt(this.hi, M); this.hi = (this.hi + 1) % 80; this.holes.count = Math.max(this.holes.count, this.hi || 80); this.holes.instanceMatrix.needsUpdate = true;
  }
  blood(p, head) { this.puff(p, { x: 0, y: .3, z: 0 }, head ? 0xffc62e : 0xff5a3c, head ? 14 : 7, 3, head ? 1.2 : .8); }
  // Both players run the same throw through the same boxes, so it lands in the same place for each of them.
  throwIt(kind, p, v, mine) { const m = new THREE.Mesh(this.potGeo, new THREE.MeshStandardMaterial({ color: kind === 'smoke' ? 0xf0478f : 0xffc62e, emissive: kind === 'smoke' ? 0x7a1140 : 0x8a5200, roughness: .6 })); this.scene.add(m); this.nades.push({ kind, p: { ...p }, v: { ...v }, t: 0, acc: 0, m, mine, bounced: 0 }); }
  update(dt, onPop, onBounce, camera) {
    this.time += dt;
    for (const t of this.tracers) if (t.t < 1) { t.t += dt * 260 / Math.max(30, t.len); const a = Math.max(0, t.t - 7 / t.len), b = Math.min(1, t.t); if (a >= 1) { t.t = 1; t.m.visible = false; continue; } const mid = (a + b) / 2; t.m.position.set(lerp(t.a.x, t.b.x, mid), lerp(t.a.y, t.b.y, mid), lerp(t.a.z, t.b.z, mid)); t.m.scale.z = Math.max(.01, (b - a) * t.len); t.m.material.opacity = .8; } else t.m.visible = false;
    if (this.ft > 0 && (this.ft -= dt) <= 0) this.flash.visible = false; this.lamp.intensity *= Math.exp(-30 * dt);
    if (this.popT > 0) { this.popT -= dt * 3; this.pop.material.opacity = Math.max(0, this.popT); this.pop.scale.setScalar(7 - this.popT * 3); this.pop.visible = this.popT > 0; }
    let live = false;
    for (let i = 0; i < this.N; i++) { const q = this.ps[i]; if (q.l <= 0) continue; live = true; q.l -= dt; q.vy -= 7 * dt; q.vx *= .97; q.vz *= .97; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const s = q.l > 0 ? q.s * Math.min(1, q.l / q.m * 1.6) : 0; Q.setFromAxisAngle(UP, q.r + q.l * 9); M.compose(V.set(q.x, q.y, q.z), Q, new THREE.Vector3(s, s, s)); this.dust.setMatrixAt(i, M); }
    if (live) this.dust.instanceMatrix.needsUpdate = true;
    for (const n of [...this.nades]) {
      n.acc += dt; const h = 1 / 120;
      while (n.acc >= h) {
        n.acc -= h; n.t += h; n.v.y -= 12 * h; const sp = Math.hypot(n.v.x, n.v.y, n.v.z);
        if (sp > .05) { const d = { x: n.v.x / sp, y: n.v.y / sp, z: n.v.z / sp }, r = ray(n.p, d, sp * h + .001, .07); if (r) { const dot = n.v.x * r.n.x + n.v.y * r.n.y + n.v.z * r.n.z; n.p.x += d.x * (r.t - .002); n.p.y += d.y * (r.t - .002); n.p.z += d.z * (r.t - .002); n.v.x = (n.v.x - 1.42 * dot * r.n.x) * .72; n.v.y = (n.v.y - 1.42 * dot * r.n.y) * .72; n.v.z = (n.v.z - 1.42 * dot * r.n.z) * .72; if (Math.abs(dot) > 1.2) onBounce(n.p); n.floor = r.n.y > .5; if (n.floor) n.bounced++; } else { n.p.x += n.v.x * h; n.p.y += n.v.y * h; n.p.z += n.v.z * h; } }
        if (n.t >= (n.kind === 'flash' ? 1.05 : 2.4) || (n.kind === 'smoke' && n.t > .35 && n.bounced)) { this.scene.remove(n.m); this.nades.splice(this.nades.indexOf(n), 1); if (n.kind === 'smoke') this.smoke(n.p); else { this.pop.position.set(n.p.x, n.p.y, n.p.z); this.popT = 1; this.lamp.position.copy(this.pop.position); this.lamp.intensity = 60; } onPop(n); break; }
      }
      n.m.position.set(n.p.x, n.p.y, n.p.z);
    }
    for (const c of [...this.clouds]) { c.t += dt; const g = Math.min(1, c.t / .45), o = clamp((c.t - 9) / .7, 0, 1); c.s.r = 2.7 * (1 - (1 - g) ** 3) * (1 - o * o); c.m.scale.set(c.s.r, c.s.r * .86, c.s.r); c.m.rotation.y += dt * .12; if (o >= 1) { this.scene.remove(c.m); this.clouds.splice(this.clouds.indexOf(c), 1); world.smokes.splice(world.smokes.indexOf(c.s), 1); } }
    if (this.beacon.visible) { const k = 1 + Math.sin(this.time * 9) * .06 + Math.sin(this.time * 23) * .04; this.flame.scale.set(.9 * k, 1.35 * k, 1); this.beam.material.opacity = .26 + Math.sin(this.time * 3) * .06; }
  }
  smoke(p) { const s = { x: p.x, y: p.y + 1.15, z: p.z, r: .1 }; world.smokes.push(s); const m = new THREE.Mesh(this.cloudGeo, this.cloudMat); m.position.set(s.x, s.y, s.z); this.scene.add(m); this.clouds.push({ t: 0, s, m }); this.puff(p, { x: 0, y: 1, z: 0 }, 0xf0478f, 24, 4.5, 1.6); }
}
const pt = p => ({ x: p.x, y: p.y, z: p.z });
