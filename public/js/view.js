// What you see in your own hands.
import * as THREE from '../lib/three.module.min.js';
import { viewGun, guns, fistModel, gunGeo } from './models.js';
import { WEAPONS, lerp, ease, clamp } from './config.js';
import { glow } from './textures.js';
export class Hands {
  constructor(env) {
    this.scene = new THREE.Scene(); this.scene.environment = env; this.scene.environmentIntensity = .75; this.cam = new THREE.PerspectiveCamera(52, 1, .01, 5); this.scene.add(new THREE.HemisphereLight(0xcfe4ff, 0xd9a070, 1.1)); this.sun = new THREE.DirectionalLight(0xffe2b8, 2.4); this.sun.position.set(1.2, 2, 1); this.scene.add(this.sun);
    this.root = new THREE.Group(); this.scene.add(this.root); this.all = {}; for (const id of Object.keys(guns)) { const g = viewGun(id); g.visible = false; this.all[id] = g; this.root.add(g); }
    this.fist = fistModel(); this.fist.visible = false; this.scene.add(this.fist); this.jab = 0;
    this.star = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow('rgba(255,250,225,1)', 'rgba(255,150,40,0)', true), color: new THREE.Color(4.5, 4, 3.2), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })); this.star.visible = false; this.scene.add(this.star); this.st = 0; this.k = 0; this.sw = { x: 0, y: 0 }; this.t = 0; this.up = 0; this.id = '';
  }
  fire(w) { this.k = Math.min(1.6, this.k + (w.rec ? .35 + w.rec[0] * .16 : 0)); if (w.melee) this.slash = 1; else this.st = .04; }
  hit() { this.jab = 1; }
  dress(sk) { if (this.sk === sk) return; this.sk = sk; for (const id in this.all) this.all[id].userData.gun.geometry = gunGeo(id, sk); }
  sway(dx, dy) { this.sw.x = clamp(this.sw.x + dx * .5, -.06, .06); this.sw.y = clamp(this.sw.y + dy * .5, -.05, .05); }
  update(f, dt, light) {
    if (this.id !== f.cur) { if (this.all[this.id]) this.all[this.id].visible = false; this.id = f.cur; this.up = 1; } const g = this.all[this.id], w = WEAPONS[this.id], u = g.userData; g.visible = f.alive && !(w.scope && f.ads > .85); this.sun.intensity = 2.4 * light; if (!f.alive) { this.star.visible = false; return; }
    this.up = lerp(this.up, 0, ease(w.equip > .7 ? 7 : 10, dt)); this.k = lerp(this.k, 0, ease(13, dt)); this.sw.x = lerp(this.sw.x, 0, ease(9, dt)); this.sw.y = lerp(this.sw.y, 0, ease(9, dt)); this.slash = Math.max(0, (this.slash || 0) - dt * 3.4);
    const v = Math.hypot(f.vel.x, f.vel.z), a = f.ads * f.ads * (3 - 2 * f.ads), b = f.ground ? Math.min(1, v / 5) * (1 - a * .85) : 0; this.t += dt * (3 + v * 1.62); const bx = Math.sin(this.t) * .011 * b, by = -Math.abs(Math.cos(this.t)) * .011 * b;
    const stock = u.stock, hx = stock ? .175 : .15, hy = stock ? -.2 : -.165, hz = stock ? -.43 : -.46, ax = 0, ay = -u.sight, az = stock ? -.34 : -.42; let x = lerp(hx, ax, a) + bx + this.sw.x * (1 - a * .8) * .5, y = lerp(hy, ay, a) + by + this.sw.y * (1 - a * .8) * .4 - this.up * .3, z = lerp(hz, az, a) + this.k * lerp(.05, .022, a), rx = this.k * lerp(.075, .012, a) - this.up * .9, ry = lerp(.045, 0, a) + this.sw.x * .8 * (1 - a), rz = -this.sw.x * 1.2 * (1 - a) - bx * 2;
    y -= f.crouch * .008 * (1 - a); if (!f.ground) y += clamp(-f.vel.y * .004, -.03, .03);
    if (f.reload) { const p = 1 - f.reload / w.reload, e = Math.sin(Math.min(1, p * 5) * 1.57) * Math.sin(Math.min(1, (1 - p) * 5) * 1.57); y -= e * .05; rx += e * .34 + Math.sin(p * 18) * .04 * e; rz += e * .55; x -= e * .03; }
    if (this.slash) { const s = Math.sin(this.slash * 3.14); x -= s * .16; z -= s * .16; ry += s * .9; rz += s * .7; } if (w.melee) { rx += .22; ry += .25; rz -= .25; }
    this.root.position.set(x, y, z); this.root.rotation.set(rx, ry, rz);
    if (this.jab > 0) { this.jab = Math.max(0, this.jab - dt * 2.5); const j = Math.sin((1 - this.jab) ** .6 * 3.14); this.fist.visible = f.alive && this.jab > 0; this.fist.position.set(-.2 + j * .19, -.26 + j * .19, -.22 - j * .36); this.fist.rotation.set(.1, -.3 * j, .25); } else this.fist.visible = false;
    if (this.st > 0) { this.st -= dt; this.star.visible = g.visible; this.star.position.set(0, w.melee ? 0 : .015, u.tip - .02).applyMatrix4(this.root.matrixWorld); this.star.scale.setScalar((w.pellets ? .34 : w.scope ? .4 : .22) * (.8 + Math.random() * .5)); this.star.material.rotation = Math.random() * 6; } else this.star.visible = false;
  }
  tip(cam, out) { this.root.updateMatrixWorld(); out.set(0, .015, this.all[this.id]?.userData.tip ?? -.5).applyMatrix4(this.root.matrixWorld); out.z *= 1.15; return out.applyMatrix4(cam.matrixWorld); }
}
