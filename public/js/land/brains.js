// Enemies on the islands: they walk to a goal, notice you, take cover sideways and shoot with human mistakes.
import { Fighter } from '../sim.js';
import { traits } from '../bot.js';
import { sees, headY, world, ray } from '../physics.js';
import { WEAPONS, TUNE, clamp, wrap, ease } from '../config.js';

export class Rover extends Fighter {
  constructor(skill, name) { super(); this.skill = clamp(skill, 0, 1); this.L = traits(this.skill); this.name = name; this.isBot = true; this.seen = 0; this.prey = null; this.can = false; this.mem = null; this.goal = null; this.lookT = Math.random() * .3; this.lead = Math.random(); this.wob = Math.random() * 9; this.strafe = 1; this.strafeT = 0; this.pause = 0; this.stuck = 0; this.side = 0; this.sideT = 0; this.sight = 130; this.blind = 0; this.calm = false; }
  hear(p, sure) { if (!this.can) this.mem = { x: p.x + (Math.random() - .5) * (sure ? 4 : 14), y: p.y, z: p.z + (Math.random() - .5) * (sure ? 4 : 14), t: 0 }; }
  watch(foes) {
    const e = this.eye(); let best = null, bd = 1e9; if (this.blind <= 0) for (const f of foes) { if (!f.alive || f.hidden) continue; const dx = f.pos.x - e.x, dz = f.pos.z - e.z, d = Math.hypot(dx, dz); let far = this.sight * (f.crouch > .5 ? .62 : 1) * (f.ride ? 1.4 : 1); if (d > far) continue; const off = Math.abs(wrap(Math.atan2(-dx, -dz) - this.yaw)); if (off > (this.mem ? 1.6 : 1.05) && d > 4) continue; const q = d - (f === this.prey ? 12 : 0); if (q < bd && (sees(e, f.eye()) || d < 60 && sees(e, { x: f.pos.x, y: f.pos.y + .8, z: f.pos.z }))) { best = f; bd = q; } }
    if (best) { if (best !== this.prey) this.seen *= .3; this.prey = best; this.can = true; } else { this.can = false; if (!this.prey?.alive) this.prey = null; }
  }
  think(foes, dt) {
    const i = { x: 0, z: 0, jump: false, crouch: false, walk: false, fire: false, ads: false }; if (!this.alive) return i; const L = this.L, e = this.eye(); this.blind = Math.max(0, this.blind - dt); if (this.mem && (this.mem.t += dt) > 14) this.mem = null;
    if ((this.lookT -= dt) <= 0) { this.lookT = .16 + Math.random() * .12; this.watch(foes); } const foe = this.prey; if (foe && !foe.alive) this.can = false; if (this.can) { this.seen = Math.min(1.6, this.seen + dt); this.mem = { x: foe.pos.x, y: foe.pos.y, z: foe.pos.z, t: 0 }; } else this.seen = Math.max(0, this.seen - dt);
    const w = this.w, a = this.ammo[this.cur], d = foe ? Math.hypot(foe.pos.x - e.x, foe.pos.z - e.z) : 1e9, react = L.react * (1 + Math.min(1.4, d / 90)), fight = this.can && this.seen > react; this.wob += dt; let ty = this.yaw, tp = 0, rate = L.turn * .4;
    if (this.can && this.seen > react * .5) { const hy = foe.pos.y + (this.head ? headY(foe.crouch) : 1.12 - .4 * foe.crouch), v = foe.vel, dx = foe.pos.x + v.x * .05 - e.x, dz = foe.pos.z + v.z * .05 - e.z, wide = L.err * Math.PI / 180 * (.42 + Math.exp(-(this.seen - react) * L.settle * .8)) * (1 + Math.min(12, Math.hypot(v.x, v.z)) * .07) * (d > 60 ? 1.25 : 1); ty = Math.atan2(-dx, -dz) + Math.sin(this.wob * 2.3 + this.lead * 9) * wide - this.punch.y * .7; tp = Math.atan2(hy - e.y, Math.hypot(dx, dz)) + Math.sin(this.wob * 3.1 + this.lead * 5) * wide * .5 - this.punch.p * .75; rate = L.turn; }
    else if (this.mem) { ty = Math.atan2(-(this.mem.x - e.x), -(this.mem.z - e.z)); } else if (this.goal) ty = Math.atan2(-(this.goal.x - e.x), -(this.goal.z - e.z)); else ty = this.yaw + Math.sin(this.wob * .5 + this.lead * 6) * dt * .8;
    const k = ease(rate, dt); this.yaw = wrap(this.yaw + wrap(ty - this.yaw) * k); this.pitch = clamp(this.pitch + (tp - this.pitch) * k, -1.3, 1.3);
    if (!w.melee && (!a || !a.mag && !a.res)) { const o = [1, 2, 3].find(s => { const g = this.guns[s], q = this.ammo[g]; return g && g !== this.cur && (WEAPONS[g].melee || q && q.mag + q.res > 0); }); if (o) this.slot(o); } else if (a && !this.can && a.mag < w.mag * .45 && a.res) this.startReload();
    if (fight) {
      const aim = Math.abs(wrap(ty - this.yaw)) + Math.abs(tp - this.pitch), range = w.melee ? 2.3 : w.pellets ? 16 : 200; this.pause -= dt; if ((this.strafeT -= dt) <= 0) { this.strafeT = .4 + Math.random() * .8; this.strafe = Math.random() < L.strafe ? (Math.random() < .5 ? -1 : 1) : 0; } i.ads = (w.scope || d > 18) && !w.pellets && !w.melee;
      if (d < range && this.pause <= 0 && aim < (w.pellets || w.melee ? .12 : .05 + .16 / Math.max(4, d)) + (d < 3.2 ? .22 : 0) && (!w.scope || this.ads > .9)) { i.fire = !!w.auto || !this.trigger; if (this.shots >= L.burst + 4 && d > 9) { this.pause = .35 + Math.random() * .45; this.head = Math.random() < L.head * .7; } }
      i.x = this.sinceShot < .16 && !w.melee ? 0 : this.strafe * .8; if (w.melee) { i.z = d > 1.5 ? 1 : d < 1.05 ? -.7 : 0; i.x *= .5; } else if (w.pellets && d > 9) i.z = 1; else if (d > 85) i.z = .8; else if (d < 6) i.z = -.4; i.crouch = this.shots > 4 && d > 20 && L.strafe > .4; if (this.post) { i.x *= .3; i.z = 0; } if (i.z || i.x) this.dodge(i, dt); return i;
    }
    const g = this.mem && !this.post ? this.mem : this.goal; if (!g) return i; const gd = Math.hypot(g.x - this.pos.x, g.z - this.pos.z); if (gd < (this.mem ? 3 : 2.2)) { if (g === this.mem) { this.mem = null; if (!this.goal) { const a = Math.random() * 6.28; this.goal = { x: g.x + Math.cos(a) * 6, z: g.z + Math.sin(a) * 6 }; } } else { this.goal = null; this.there?.(); } return i; }
    const r = wrap(Math.atan2(-(g.x - this.pos.x), -(g.z - this.pos.z)) - this.yaw); i.x = -Math.sin(r); i.z = Math.cos(r); i.walk = this.calm && !this.mem; this.dodge(i, dt); return i;
  }
  dodge(i, dt) { // walk around what is in the way
    const v = Math.hypot(this.vel.x, this.vel.z); if (this.side) { const x = i.x * .35 + this.side * i.z, z = i.z * .35 - this.side * i.x; i.x = x; i.z = z; if ((this.sideT -= dt) <= 0) this.side = 0; } if (v < .8) { this.stuck += dt; if (this.stuck > .22) i.jump = this.stuck < .5; if (this.stuck > .55) { this.side = this.lastSide = -(this.lastSide || (Math.random() < .5 ? 1 : -1)); this.sideT = .8 + Math.random() * 1.7; this.stuck = 0; } } else this.stuck = Math.max(0, this.stuck - dt * 2);
  }
}
