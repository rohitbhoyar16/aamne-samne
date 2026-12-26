// Short-lived things: tracers, dust, bullet holes, grenades, smoke, the beacon.
import * as THREE from '../lib/three.module.min.js';
import { ray, world } from './physics.js';
import { glow, hole } from './textures.js';
import { lerp, clamp, dronePos, DRONES } from './config.js';
import { droneModel } from './models.js';
const lit = (c, k) => new THREE.Color(c).multiplyScalar(k); // brighter than white, so it glows

const V = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), ONE = new THREE.Vector3(1, 1, 1), COL = new THREE.Color(), E3 = new THREE.Euler(), SC = new THREE.Vector3();
const DUST = { plaster: 0xe9dcc4, stone: 0xd8b48a, pave: 0xd8b48a, wood: 0xb98a55, metal: 0xffc35a, sack: 0xcfb98f, clay: 0xc46a40, glass: 0xcfe8f5, cloth: 0xf0e0d0, petal: 0xffb020, gate: 0xffb070 };
// size of the pieces, how many, how hard they fly
const BITS = { wood: [[.5, .05, .11], 16, 3.4], stone: [[.24, .2, .22], 18, 2.6], metal: [[.3, .03, .24], 15, 3.8], clay: [[.17, .04, .15], 15, 3], glass: [[.13, .012, .11], 14, 2.8], sack: [[.2, .1, .16], 12, 2.2], cloth: [[.42, .012, .3], 9, 1.4], petal: [[.08, .05, .08], 22, 1.2] };

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.tracers = Array.from({ length: 24 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(.018, .018, 1), new THREE.MeshBasicMaterial({ color: lit(0xffd890, 5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.visible = false; m.frustumCulled = false; scene.add(m); return { m, t: 1 }; }); this.ti = 0;
    this.holes = new THREE.InstancedMesh(new THREE.PlaneGeometry(.16, .16), new THREE.MeshBasicMaterial({ map: hole(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 80); this.holes.count = 0; this.holes.frustumCulled = false; this.hi = 0; scene.add(this.holes);
    this.N = 220; this.dust = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(.05), new THREE.MeshLambertMaterial(), this.N); this.dust.frustumCulled = false; this.ps = Array.from({ length: this.N }, () => ({ l: 0 })); this.pi = 0; scene.add(this.dust);
    for (let i = 0; i < this.N; i++) { this.dust.setMatrixAt(i, M.makeScale(0, 0, 0)); this.dust.setColorAt(i, COL.set(0xffffff)); }
    const star = glow('rgba(255,250,225,1)', 'rgba(255,150,40,0)', true); this.starTex = star;
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, color: lit(0xffe2b0, 4.5), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); this.flash.visible = false; scene.add(this.flash); this.ft = 0;
    this.lamp = new THREE.PointLight(0xffc070, 0, 9, 1.6); scene.add(this.lamp);
    this.pop = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); this.pop.visible = false; scene.add(this.pop); this.popT = 0;
    this.D = 300; this.bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), this.D); this.bits.frustumCulled = false; this.bits.castShadow = false; this.bs = Array.from({ length: this.D }, () => ({ l: 0 })); this.bi = 0; for (let i = 0; i < this.D; i++) { this.bits.setMatrixAt(i, M.makeScale(0, 0, 0)); this.bits.setColorAt(i, COL.set(0xffffff)); } scene.add(this.bits);
    this.drones = DRONES.map(() => { const d = droneModel(); scene.add(d); return d; }); this.holeOf = [];
    this.nades = []; this.clouds = [];
    // gulal cloud: lumpy opaque ball, two shades of pink
    const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const n = Math.sin(V.x * 5.1 + 1) * Math.sin(V.y * 4.3 + 2) * Math.sin(V.z * 4.7); V.multiplyScalar(1 + n * .13 + Math.sin(V.x * 11) * Math.sin(V.y * 12) * Math.sin(V.z * 10) * .05); p.setXYZ(i, V.x, V.y, V.z); } g.computeVertexNormals(); this.cloudGeo = g;
    this.cloudMat = new THREE.MeshLambertMaterial({ color: 0xf0478f, emissive: 0xb01a5c, emissiveIntensity: .3, side: THREE.DoubleSide });
    this.potGeo = new THREE.SphereGeometry(.075, 12, 8);
    // beacon in the well
    const b = this.beacon = new THREE.Group(); b.position.set(0, -1.18, 0);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(.16, .3, 14, 20, 1, true), new THREE.MeshBasicMaterial({ color: lit(0xffa62b, 1.15), transparent: true, opacity: .32, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.beam.position.y = 7.6;
    this.flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow('rgba(255,214,120,1)', 'rgba(255,120,20,0)'), color: lit(0xffffff, 4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false })); this.flame.position.y = .95; this.flame.scale.set(.9, 1.3, 1);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(2.45, 2.6, 56), new THREE.MeshBasicMaterial({ color: lit(0xffb53d, 2), transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false, fog: false })); this.ring.rotation.x = -Math.PI / 2; this.ring.position.y = -.28;
    b.add(this.beam, this.flame, this.ring); b.visible = false; scene.add(b); this.time = 0;
  }
  clear() { for (const n of this.nades) this.scene.remove(n.m); this.nades = []; for (const c of this.clouds) this.scene.remove(c.m); this.clouds = []; world.smokes.length = 0; this.holes.count = 0; this.hi = 0; this.holeOf = []; this.beacon.visible = false; for (const b of this.bs) if (b.l > 0) b.l = .001; for (const d of this.drones) d.visible = false; }
  tracer(a, b) { const t = this.tracers[this.ti++ % 24]; t.a = { ...pt(a) }; t.b = { ...pt(b) }; t.len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); if (t.len < 2) return; t.t = 0; t.m.visible = true; t.m.position.set(a.x, a.y, a.z); t.m.lookAt(b.x, b.y, b.z); }
  muzzle(p, size = .5) { this.flash.position.copy(p); this.flash.scale.setScalar(size * (.8 + Math.random() * .5)); this.flash.material.rotation = Math.random() * 6; this.flash.visible = true; this.ft = .045; this.lamp.position.copy(p); this.lamp.intensity = 14; }
  puff(p, n, color, count = 7, speed = 2.4, size = 1) {
    COL.set(color);
    for (let i = 0; i < count; i++) { const q = this.ps[this.pi]; q.x = p.x; q.y = p.y; q.z = p.z; q.vx = (n.x + (Math.random() - .5) * 1.5) * speed * Math.random(); q.vy = (n.y + (Math.random() - .3) * 1.5) * speed * Math.random() + .6; q.vz = (n.z + (Math.random() - .5) * 1.5) * speed * Math.random(); q.l = q.m = .3 + Math.random() * .4; q.s = size * (.4 + Math.random() * .9); q.r = Math.random() * 6; this.dust.setColorAt(this.pi, COL); this.pi = (this.pi + 1) % this.N; }
    this.dust.instanceColor.needsUpdate = true;
  }
  impact(h) {
    this.puff(h.p, h.n, DUST[h.box.kind] || DUST.plaster, h.box.kind === 'metal' ? 9 : 7); if (h.box.kind === 'gate') return;
    Q.setFromUnitVectors(Z, V.set(h.n.x, h.n.y, h.n.z)); M.compose(new THREE.Vector3(h.p.x + h.n.x * .006, h.p.y + h.n.y * .006, h.p.z + h.n.z * .006), Q, ONE); this.holes.setMatrixAt(this.hi, M); this.holeOf[this.hi] = h.box.obj; this.hi = (this.hi + 1) % 80; this.holes.count = Math.max(this.holes.count, this.hi || 80); this.holes.instanceMatrix.needsUpdate = true;
  }
  // Something breaks: its own colours fly apart, and bullet marks that were on it go with it.
  shatter(rec, push) {
    const b = rec.box, [dim, n, speed] = BITS[rec.kind] || BITS.wood, big = Math.min(2, Math.cbrt((b.x1 - b.x0) * (b.y1 - b.y0) * (b.z1 - b.z0)) || .5), count = Math.round(n * clamp(big, .5, 1.7)), c = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2 };
    for (let i = 0; i < count; i++) { const q = this.bs[this.bi], R = Math.random, x = lerp(b.x0, b.x1, R()), y = lerp(b.y0, b.y1, R()), z = lerp(b.z0, b.z1, R()), dx = x - c.x + (push ? push.x : 0), dz = z - c.z + (push ? push.z : 0), l = Math.hypot(dx, dz) || 1, v = speed * (.4 + R()); Object.assign(q, { x, y, z, vx: dx / l * v, vy: 1 + R() * 3.4, vz: dz / l * v, rx: R() * 6, ry: R() * 6, wx: (R() - .5) * 14, wy: (R() - .5) * 14, l: 3.2 + R() * 1.6, s: .6 + R() * .8, d: dim, f: null, r: rec.kind === 'cloth' || rec.kind === 'petal' ? .25 : 1 }); const t = rec.tones[R() * rec.tones.length | 0] || [1, 1, 1]; this.bits.setColorAt(this.bi, COL.setRGB(Math.min(1, t[0] * 1.15), Math.min(1, t[1] * 1.15), Math.min(1, t[2] * 1.15))); this.bi = (this.bi + 1) % this.D; }
    this.bits.instanceColor.needsUpdate = true; for (let i = 0; i < 5; i++) this.puff({ x: lerp(b.x0, b.x1, Math.random()), y: lerp(b.y0, b.y1, Math.random()), z: lerp(b.z0, b.z1, Math.random()) }, { x: 0, y: .4, z: 0 }, DUST[rec.kind] || DUST.wood, 4, 2, 1.7);
    let any = false; this.holeOf.forEach((o, i) => { if (o === rec.id) { this.holes.setMatrixAt(i, M.makeScale(0, 0, 0)); this.holeOf[i] = -1; any = true; } }); if (any) this.holes.instanceMatrix.needsUpdate = true;
  }
  boom(p, size = 1) { this.pop.position.set(p.x, p.y, p.z); this.popT = 1; this.pop.material.color.set(0xffa050).multiplyScalar(5); this.lamp.position.copy(this.pop.position); this.lamp.intensity = 90 * size; this.puff(p, { x: 0, y: .8, z: 0 }, 0xff9a2e, 22, 8 * size, 2.4); this.puff(p, { x: 0, y: .6, z: 0 }, 0x4a4440, 20, 5 * size, 3); }
  fly(round, t, alive, dt) { this.drones.forEach((d, k) => { const p = alive[k] ? dronePos(k, round, t) : null; d.visible = !!p; if (!p) return; d.position.set(p.x, p.y, p.z); d.rotation.set(p.tilt, p.yaw, p.tilt * .7); for (const r of d.rotors) r.rotation.z += dt * 50; d.light.visible = t % .5 < .25; }); }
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
    let moving = false; for (let i = 0; i < this.D; i++) { const q = this.bs[i]; if (q.l <= 0) continue; moving = true; q.l -= dt; if (!q.still) { q.vy -= 13 * q.r * dt; if (q.r < 1) { q.vx *= .96; q.vz *= .96; q.vy = Math.max(q.vy, -1.6); } if (q.f === null) { const h = ray({ x: q.x, y: q.y + .1, z: q.z }, { x: 0, y: -1, z: 0 }, 14); q.f = h ? h.p.y : 0; } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.rx += q.wx * dt; q.ry += q.wy * dt; const g = q.f + q.d[1] * .6; if (q.y < g) { q.y = g; if (q.vy < -1.2) { q.vy *= -.32; q.vx *= .55; q.vz *= .55; q.wx *= .5; q.wy *= .5; } else { q.vy = 0; q.vx *= .8; q.vz *= .8; q.wx = q.wy = 0; q.rx = Math.round(q.rx / 3.1416) * 3.1416; } } } const k = q.l > 0 ? q.s * Math.min(1, q.l * 2) : 0; Q.setFromEuler(E3.set(q.rx, q.ry, 0)); M.compose(V.set(q.x, q.y, q.z), Q, SC.set(q.d[0] * k, q.d[1] * k, q.d[2] * k)); this.bits.setMatrixAt(i, M); }
    if (moving) this.bits.instanceMatrix.needsUpdate = true;
    for (const n of [...this.nades]) {
      n.acc += dt; const h = 1 / 120;
      while (n.acc >= h) {
        n.acc -= h; n.t += h; n.v.y -= 12 * h; const sp = Math.hypot(n.v.x, n.v.y, n.v.z);
        if (sp > .05) { const d = { x: n.v.x / sp, y: n.v.y / sp, z: n.v.z / sp }, r = ray(n.p, d, sp * h + .001, .07); if (r) { const dot = n.v.x * r.n.x + n.v.y * r.n.y + n.v.z * r.n.z; n.p.x += d.x * (r.t - .002); n.p.y += d.y * (r.t - .002); n.p.z += d.z * (r.t - .002); n.v.x = (n.v.x - 1.42 * dot * r.n.x) * .72; n.v.y = (n.v.y - 1.42 * dot * r.n.y) * .72; n.v.z = (n.v.z - 1.42 * dot * r.n.z) * .72; if (Math.abs(dot) > 1.2) onBounce(n.p); n.floor = r.n.y > .5; if (n.floor) n.bounced++; } else { n.p.x += n.v.x * h; n.p.y += n.v.y * h; n.p.z += n.v.z * h; } }
        if (n.t >= (n.kind === 'flash' ? 1.05 : 2.4) || (n.kind === 'smoke' && n.t > .35 && n.bounced)) { this.scene.remove(n.m); this.nades.splice(this.nades.indexOf(n), 1); if (n.kind === 'smoke') this.smoke(n.p); else { this.pop.material.color.setRGB(4, 4, 4); this.pop.position.set(n.p.x, n.p.y, n.p.z); this.popT = 1; this.lamp.position.copy(this.pop.position); this.lamp.intensity = 60; } onPop(n); break; }
      }
      n.m.position.set(n.p.x, n.p.y, n.p.z);
    }
    for (const c of [...this.clouds]) { c.t += dt; const g = Math.min(1, c.t / .45), o = clamp((c.t - 9) / .7, 0, 1); c.s.r = 2.7 * (1 - (1 - g) ** 3) * (1 - o * o); c.m.scale.set(c.s.r, c.s.r * .86, c.s.r); c.m.rotation.y += dt * .12; if (o >= 1) { this.scene.remove(c.m); this.clouds.splice(this.clouds.indexOf(c), 1); world.smokes.splice(world.smokes.indexOf(c.s), 1); } }
    if (this.beacon.visible) { const k = 1 + Math.sin(this.time * 9) * .06 + Math.sin(this.time * 23) * .04; this.flame.scale.set(.9 * k, 1.35 * k, 1); this.beam.material.opacity = .26 + Math.sin(this.time * 3) * .06; }
  }
  smoke(p) { const s = { x: p.x, y: p.y + 1.15, z: p.z, r: .1 }; world.smokes.push(s); const m = new THREE.Mesh(this.cloudGeo, this.cloudMat); m.position.set(s.x, s.y, s.z); this.scene.add(m); this.clouds.push({ t: 0, s, m }); this.puff(p, { x: 0, y: 1, z: 0 }, 0xf0478f, 24, 4.5, 1.6); }
}
const pt = p => ({ x: p.x, y: p.y, z: p.z });
