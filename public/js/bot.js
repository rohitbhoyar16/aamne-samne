// Practice opponent. It sees through its own eyes, hears footsteps and shots, and follows the same gun rules as you.
import { Fighter } from './sim.js';
import { findPath } from './map.js';
import { sees, headY } from './physics.js';
import { WEAPONS, clamp, wrap, ease } from './config.js';

// Skill runs from 0 (first day) to 1 (never misses a corner).
export const LEVELS = { easy: .08, medium: .42, hard: .85 };
const mix = (a, b, s) => a + (b - a) * s;
export const traits = s => ({ react: mix(.8, .17, s ** .8), err: mix(6, 1.15, s ** .75), settle: mix(1, 4.8, s), turn: mix(4, 14, s), head: mix(.05, .6, s), burst: Math.round(mix(3, 6, s)), strafe: mix(.12, .95, s), util: mix(.05, .8, s) });
export class Bot extends Fighter {
  constructor(skill, name = 'Bot') { super(); this.skill = Math.min(1, Math.max(0, skill)); this.L = traits(this.skill); this.name = name; this.reset(); }
  reset() { this.seen = 0; this.mem = null; this.heard = null; this.path = null; this.blind = 0; this.goalT = 0; this.err = { x: 0, y: 0 }; this.strafe = 1; this.strafeT = 0; this.pause = 0; this.burst = 0; this.wantHead = false; this.stuck = 0; this.hold = 0; this.lead = Math.random(); }
  shop() { const m = this.money, f = this.free; const tryAll = l => { for (const id of l) if (f || this.money >= WEAPONS[id].cost) { if (this.buy(id) || this.guns[1] === id) return true; } return false; };
    if (f) { tryAll([['vajra', 'bijli', 'toofan', 'garud', 'vajra'][Math.random() * 5 | 0]]); this.buy('heavy'); }
    else if (this.guns[1]) { this.buy(m >= 1000 ? 'heavy' : 'light'); } else if (m >= 3900) { this.buy(m > 6400 && Math.random() < .3 ? 'garud' : 'vajra'); this.buy('heavy') || this.buy('light'); } else if (m >= 2000 && m < 2950) { tryAll(Math.random() < .5 ? ['toofan'] : ['dhamaka']); this.buy('light'); } else if (m <= 900) { Math.random() < .5 ? this.buy('nagin') : this.buy('light'); }
    if (Math.random() < this.L.util) this.buy('smoke'); if (Math.random() < this.L.util) this.buy('flash'); }
  hear(p, sure) { this.heard = { x: p.x + (Math.random() - .5) * (sure ? 1.5 : 4), y: p.y, z: p.z + (Math.random() - .5) * (sure ? 1.5 : 4), t: 6 }; this.goalT = 0; }
  // Which enemy to care about: the nearest one in plain sight, otherwise the last one it was after.
  watch(foes) {
    const e = this.eye(); let best = null, bd = 1e9; if (!this.blind) for (const f of foes) { if (!f.alive) continue; const fe = f.eye(), dx = fe.x - e.x, dz = fe.z - e.z, d = Math.hypot(dx, dz), off = Math.abs(wrap(Math.atan2(-dx, -dz) - this.yaw)); if (off > 1.05 && d > 3) continue; const q = d - (f === this.prey ? 4 : 0); if (q < bd && (sees(e, fe) || sees(e, { x: fe.x, y: f.pos.y + .9, z: fe.z }))) { best = f; bd = q; } }
    if (best) { if (best !== this.prey) this.seen *= .4; this.prey = best; this.can = true; } else { this.can = false; if (!this.prey?.alive) { this.prey = foes.find(f => f.alive) || this.prey || foes[0]; } }
  }
  // foes: the other team. live: may it move. beacon: is the well lit. Returns the input for this tick.
  think(foes, dt, live, beacon, toss) {
    const i = { x: 0, z: 0, jump: false, crouch: false, walk: false, fire: false, ads: false }; if (!this.alive) return i; const L = this.L, e = this.eye(); this.blind = Math.max(0, this.blind - dt); if (this.heard && (this.heard.t -= dt) < 0) this.heard = null; if (this.mem) { this.mem.t += dt; if (this.mem.t > 7) this.mem = null; }
    this.lookT = (this.lookT || 0) - dt; if (this.lookT <= 0) { this.lookT = .07 + Math.random() * .03; this.watch(foes); } const foe = this.prey; if (!foe) return i; if (!foe.alive) this.can = false;
    if (this.can) { this.seen = Math.min(1.5, this.seen + dt); this.mem = { x: foe.pos.x, y: foe.pos.y, z: foe.pos.z, t: 0 }; } else this.seen = Math.max(0, this.seen - dt * 1.6);
    const w = this.w, a = this.ammo[this.cur], fight = this.can && this.seen > L.react && live;
    // where to look
    this.wob = (this.wob || 0) + dt; let ty, tp = 0, rate = L.turn * .55;
    if (this.can && this.seen > L.react * .6) { const hy = foe.pos.y + (this.wantHead ? headY(foe.crouch) : 1.12 - .4 * foe.crouch), dx = foe.pos.x + foe.vel.x * .05 - e.x, dz = foe.pos.z + foe.vel.z * .05 - e.z, d = Math.hypot(dx, dz); const wide = L.err * Math.PI / 180 * (.35 + Math.exp(-(this.seen - L.react) * L.settle)) * (1 + Math.hypot(foe.vel.x, foe.vel.z) * .06); ty = Math.atan2(-dx, -dz) + Math.sin(this.wob * 2.3 + this.lead * 9) * wide; tp = Math.atan2(hy - e.y, d) + Math.sin(this.wob * 3.1 + this.lead * 5) * wide * .5; rate = L.turn; ty -= this.punch.y * .7; tp -= this.punch.p * .75; }
    else { const m = this.mem || this.heard; if (m) { ty = Math.atan2(-(m.x - e.x), -(m.z - e.z)); tp = Math.atan2(m.y + 1.4 - e.y, Math.max(2, Math.hypot(m.x - e.x, m.z - e.z))); } else if (this.path?.length) { const q = this.path[Math.min(this.path.length - 1, 7)]; ty = Math.atan2(-(q.x - e.x), -(q.z - e.z)); } else ty = this.yaw + Math.sin(this.wob * .7) * dt * 1.6; }
    const k = ease(rate, dt); this.yaw = wrap(this.yaw + wrap(ty - this.yaw) * k); this.pitch = clamp(this.pitch + (tp - this.pitch) * k, -1.3, 1.3);
    // fighting
    if (fight) {
      const d = Math.hypot(foe.pos.x - e.x, foe.pos.z - e.z), aim = Math.abs(wrap(ty - this.yaw)) + Math.abs(tp - this.pitch); this.pause -= dt; this.strafeT -= dt; if (this.strafeT <= 0) { this.strafeT = .25 + Math.random() * .5; this.strafe = Math.random() < L.strafe ? (Math.random() < .5 ? -1 : 1) : 0; }
      const auto = w.auto && !w.melee; i.ads = (w.scope || d > 13) && !w.pellets; if (this.pause <= 0 && aim < (w.pellets ? .09 : .035 + 1.2 / Math.max(4, d) * .1) && (!w.scope || this.ads > .9)) { i.fire = auto || !this.trigger; if (this.shots >= L.burst + 3 && d > 9) { this.pause = .22 + Math.random() * .2; this.wantHead = Math.random() < L.head; } }
      const shooting = this.sinceShot < .16 && !WEAPONS[this.cur].melee && this.cur !== 'toofan'; i.x = shooting ? 0 : this.strafe; if (w.pellets || w.melee) i.z = 1; else if (d < 5) i.z = -.4; i.crouch = this.shots > 3 && L.strafe > .5 && d > 10; if (a && !a.mag && this.guns[2] !== this.cur && this.guns[2] && d < 14) this.slot(2); return i;
    }
    if (this.can) { this.wantHead ||= Math.random() < L.head * dt * 4; return i; }
    if (a && a.mag < w.mag * .5 && (!this.mem || this.mem.t > 1.2)) this.startReload(); if (!w.melee && !a?.mag && !a?.res) this.slot(this.guns[1] && this.cur !== this.guns[1] && this.ammo[this.guns[1]].mag ? 1 : 2); else if (this.guns[1] && this.cur !== this.guns[1] && !this.mem && this.ammo[this.guns[1]].mag + this.ammo[this.guns[1]].res > 0) this.slot(1);
    if (!live) return i;
    // travelling
    this.goalT -= dt; if (this.hold > 0) { this.hold -= dt; i.crouch = this.hold > .8; return i; }
    if (this.goalT <= 0 || !this.path?.length) {
      let g; if (beacon) g = { x: (Math.random() - .5) * 2.4, z: 2.1 * (Math.random() < .5 ? -1 : 1) }; else if (this.mem) g = this.mem; else if (this.heard) g = this.heard; else { const P = [[-11, 12.5], [0, 14.8], [11, 11.6], [11.5, 6], [-11, 3], [0, 6.6], [-11, -12.5], [0, -14.8], [11, -12.5], [-11.5, -6], [0, -6.6], [11, -3], [6, 0], [-6, 0]], q = P[Math.random() * P.length | 0]; g = { x: q[0], z: q[1] }; }
      this.path = findPath(this.pos, g) || []; this.goalT = this.mem || this.heard ? 2.2 : 7; if (!this.path.length) { this.goalT = .5; }
      if (this.mem && this.mem.t > .4 && this.util.flash && Math.random() < L.util * .5) { this.util.flash--; toss?.('flash', this); } else if (this.mem && this.util.smoke && Math.random() < L.util * .2) { this.util.smoke--; toss?.('smoke', this); }
    }
    while (this.path.length && Math.hypot(this.path[0].x - this.pos.x, this.path[0].z - this.pos.z) < .45) this.path.shift();
    if (!this.path.length) { if (beacon) { this.hold = .5; } else this.hold = this.mem || this.heard ? .4 : .5 + Math.random() * 1.6; this.goalT = 0; return i; }
    const q = this.path[0], t = Math.atan2(-(q.x - this.pos.x), -(q.z - this.pos.z)), r = wrap(t - this.yaw); i.x = -Math.sin(r); i.z = Math.cos(r); i.walk = !!(this.heard || (this.mem && this.mem.t > .8)) && L.strafe > .5;
    const v = Math.hypot(this.vel.x, this.vel.z); this.stuck = v < .7 ? this.stuck + dt : 0; if (this.stuck > .5) { i.jump = true; if (this.stuck > 1.1) { this.goalT = 0; this.stuck = 0; } } return i;
  }
}
