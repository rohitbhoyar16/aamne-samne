// One fighter: how it moves, shoots, reloads and buys. You and the practice bot both use this.
import { TUNE, WEAPONS, GEAR, RULES, clamp, lerp, ease } from './config.js';
import { moveBody, blocked, ray, rayBody, rayBox, raySphere } from './physics.js';
import { SPAWN, ROW, objects } from './map.js';

const RAD = Math.PI / 180;
export const newStats = () => ({ k: 0, d: 0, dmg: 0, shots: 0, hits: 0, heads: 0, melee: 0, drones: 0, breaks: 0 });
export class Fighter {
  constructor() {
    Object.assign(this, { pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, h: TUNE.height, ground: true, yaw: 0, pitch: 0, crouch: 0, hp: 100, armor: 0, alive: false, money: RULES.startMoney, ads: 0, cool: 0, reload: 0, equip: 0, shots: 0, sinceShot: 9, dash: 0, slow: 0, stride: 0, smooth: 0, stepped: 0, trigger: false });
    this.loadout(); this.punch = { p: 0, y: 0 }; this.kick = { p: 0, y: 0 }; this.stats = newStats();
  }
  loadout() { this.guns = { 1: null, 2: 'katta', 3: 'khanjar' }; this.ammo = {}; this.util = { smoke: 0, flash: 0, dash: 1 }; this.armor = 0; this.cur = 'katta'; this.last = 'khanjar'; this.fill(); }
  fill() { for (const s of [1, 2]) { const id = this.guns[s]; if (id) this.ammo[id] = { mag: WEAPONS[id].mag, res: WEAPONS[id].res }; } }
  get w() { return WEAPONS[this.cur]; }
  spawn(side, keep, row = 0) {
    if (!keep) { const m = this.money; this.loadout(); this.money = m; }
    const s = SPAWN[side]; Object.assign(this.pos, { x: s.x, y: 0, z: s.z + ROW[row % 4] * (side ? -1 : 1) }); this.fist = 0; this.vel.x = this.vel.y = this.vel.z = 0; this.yaw = s.yaw; this.pitch = 0;
    this.hp = 100; this.alive = true; this.ground = true; this.crouch = 0; this.h = TUNE.height; this.util.dash = 1; this.fill(); this.cool = 0; this.reload = 0; this.shots = 0; this.sinceShot = 9; this.dash = 0; this.slow = 0; this.stride = 0; this.trigger = false; this.ads = 0; this.smooth = 0;
    this.punch.p = this.punch.y = this.kick.p = this.kick.y = 0; this.cur = this.guns[1] || this.guns[2]; this.last = this.guns[1] ? this.guns[2] : 'khanjar'; this.equip = .3;
  }
  // in: {x, z (-1..1, z forward), jump, crouch, walk, fire, ads}
  move(i, dt) {
    if (!this.alive) { this.vel.x = this.vel.z = 0; moveBody(this, dt); return; }
    const w = this.w, want = i.crouch ? 1 : 0, was = this.crouch;
    let c = this.crouch + clamp(want - this.crouch, -dt * 7, dt * 7); const h = lerp(TUNE.height, TUNE.heightC, c);
    if (c < was && blocked(this.pos.x, this.pos.y + .02, this.pos.z, h)) c = was; this.crouch = c; this.h = lerp(TUNE.height, TUNE.heightC, c);
    this.slow = Math.max(0, this.slow - dt);
    const l = Math.hypot(i.x, i.z) || 1, mx = i.x / Math.max(1, l), mz = i.z / Math.max(1, l), s = Math.sin(this.yaw), k = Math.cos(this.yaw);
    let sp = w.speed * (this.slow ? .55 : 1) * lerp(1, TUNE.crouch, c) * (i.walk ? TUNE.walk : 1) * lerp(1, TUNE.ads, this.ads) * (this.fast || 1);
    const wx = (mx * k - mz * s) * sp, wz = (-mx * s - mz * k) * sp, a = ease(this.ground ? 13 : 1.7, dt);
    if (this.dash > 0) { this.dash -= dt; this.vel.x = this.dashDir.x * TUNE.dashSpeed; this.vel.z = this.dashDir.z * TUNE.dashSpeed; this.vel.y = Math.max(this.vel.y, 0); if (this.dash <= 0) { this.vel.x *= .22; this.vel.z *= .22; } }
    else if (this.ground || i.x || i.z) { this.vel.x += (wx - this.vel.x) * a; this.vel.z += (wz - this.vel.z) * a; }
    if (i.jump && this.ground && !this.jumped) { this.vel.y = TUNE.jump; this.ground = false; this.jumped = true; } if (!i.jump) this.jumped = false;
    const g = this.ground; moveBody(this, dt); this.smooth = clamp((this.smooth || 0) - this.stepped, -.6, .6) * Math.exp(-13 * dt);
    if (this.landed > 5) { this.on?.land?.(); this.landed = 0; }
    const v = Math.hypot(this.vel.x, this.vel.z); if (g && this.ground) { this.stride += v * dt; if (this.stride > 2.15) { this.stride = 0; if (v > 3.4) this.on?.step?.(v); } } else this.stride = 1;
  }
  tryDash(i) { if (!this.alive || !this.util.dash || this.dash > 0) return false; const x = i.x, z = i.x || i.z ? i.z : 1, l = Math.hypot(x, z) || 1, s = Math.sin(this.yaw), k = Math.cos(this.yaw); this.dashDir = { x: (x * k - z * s) / l, z: (-x * s - z * k) / l }; this.dash = TUNE.dashTime; this.util.dash = 0; this.reload = 0; return true; }
  swap(id) { if (!id || id === this.cur || !this.alive) return; this.last = this.cur; this.cur = id; this.equip = WEAPONS[id].equip; this.reload = 0; this.shots = 0; this.ads = 0; this.on?.equip?.(id); }
  slot(n) { this.swap(this.guns[n]); }
  // A quick punch without putting the gun away. Returns the ray, or null while the fist is still coming back.
  punch_() { if (!this.alive || this.fist > 0 || this.dash > 0) return null; this.fist = .55; const y = this.yaw + this.punch.y, p = this.pitch + this.punch.p; return [{ x: -Math.sin(y) * Math.cos(p), y: Math.sin(p), z: -Math.cos(y) * Math.cos(p) }]; }
  startReload() { const a = this.ammo[this.cur]; if (!this.alive || !a || this.reload || a.mag >= this.w.mag || !a.res) return; this.reload = this.w.reload; this.shots = 0; this.on?.reload?.(); }
  spread() {
    const w = this.w; if (w.melee) return 0; const v = Math.hypot(this.vel.x, this.vel.z), ad = this.ads > .7;
    let s = (ad && w.adsSpread !== undefined ? w.adsSpread : w.spread * (ad ? .8 : 1)) * (1 - .25 * this.crouch) + w.bloom * Math.min(this.shots, 8) * .5;
    s += w.move * clamp((v / w.speed - .28) / .5, 0, 1); if (!this.ground) s += w.air; return s;
  }
  // Runs timers and returns the rays of a shot when one goes off this tick.
  arms(i, dt) {
    const w = this.w; this.cool = Math.max(0, this.cool - dt); this.fist = Math.max(0, (this.fist || 0) - dt); this.equip = Math.max(0, this.equip - dt); this.sinceShot += dt;
    this.ads = this.alive && i.ads && !w.melee && !this.reload && !this.equip && this.dash <= 0 ? Math.min(1, this.ads + dt * (w.scope ? 5 : 8)) : Math.max(0, this.ads - dt * 9);
    if (this.reload && (this.reload -= dt) <= 0) { const a = this.ammo[this.cur], n = Math.min(w.mag - a.mag, a.res); a.mag += n; a.res -= n; this.reload = 0; this.on?.reloaded?.(); }
    if (this.sinceShot > .11) { const e = ease(9, dt); this.kick.p -= this.kick.p * e; this.kick.y -= this.kick.y * e; } if (this.sinceShot > .34) this.shots = 0;
    const q = ease(32, dt); this.punch.p += (this.kick.p - this.punch.p) * q; this.punch.y += (this.kick.y - this.punch.y) * q;
    const held = i.fire && (w.auto || !this.trigger); if (!i.fire) this.trigger = false;
    if (!this.alive || !held || this.cool || this.equip || this.dash > 0 || this.fist > .3) return null;
    if (!w.melee) { const a = this.ammo[this.cur]; if (!a.mag) { if (!this.trigger) { this.trigger = true; if (a.res) this.startReload(); else this.on?.dry?.(); } else if (a.res && this.sinceShot > .28) this.startReload(); return null; } if (this.reload) this.reload = 0; a.mag--; }
    this.trigger = true; this.cool = 1 / w.rate; const cone = this.spread() * RAD, dirs = [], yaw = this.yaw + this.punch.y, pitch = this.pitch + this.punch.p;
    for (let n = 0; n < (w.pellets || 1); n++) { const r = cone * Math.sqrt(Math.random()), t = Math.random() * 6.283, y = yaw + Math.cos(t) * r, p = pitch + Math.sin(t) * r; dirs.push({ x: -Math.sin(y) * Math.cos(p), y: Math.sin(p), z: -Math.cos(y) * Math.cos(p) }); }
    if (!w.melee) { const [up, side, flat] = w.rec, m = this.crouch > .5 ? .85 : 1; this.kick.p += up * (this.shots < flat ? 1 : .14) * RAD * m; this.kick.y += side * Math.sin(this.shots * .83 + 1.9) * (this.shots > 2 ? 1 : .35) * RAD * m; this.kick.p = Math.min(this.kick.p, .16); this.stats.shots++; }
    this.shots++; this.sinceShot = 0; return dirs;
  }
  eye() { return { x: this.pos.x, y: this.pos.y + lerp(TUNE.eye, TUNE.eyeC, this.crouch), z: this.pos.z }; }
  price(id) { return WEAPONS[id]?.cost ?? GEAR[id].cost; }
  buy(id) { // returns true when something was bought
    const w = WEAPONS[id], g = GEAR[id], free = this.free; const pay = c => { if (free) return true; if (this.money < c) return false; this.money -= c; return true; };
    if (w) { if (this.guns[w.slot] === id) return false; const old = this.bought?.[w.slot]; const back = old && !free ? WEAPONS[old].cost : 0; if (!free && this.money + back < w.cost) return false; this.money += back; pay(w.cost); this.guns[w.slot] = id; (this.bought ||= {})[w.slot] = id; this.ammo[id] = { mag: w.mag, res: w.res }; this.swap(id); return true; }
    if (g.armor) { if (this.armor >= g.armor) return false; const back = this.boughtArmor && !free ? this.boughtArmor : 0; if (!free && this.money + back < g.cost) return false; this.money += back; pay(g.cost); this.boughtArmor = g.cost; this.armor = g.armor; return true; }
    if (!g.cost || this.util[id] >= g.max || !pay(g.cost)) return false; this.util[id]++; return true;
  }
}
// What a shot hits right now: fighters, drones, breakable things and walls.
// targets: fighters that can be hurt. drones: [{k, p}]
export function trace(o, dirs, w, targets, drones = []) {
  const hits = new Map(), things = new Map(), flyers = new Map(), ends = [], walls = []; const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
  for (const d of dirs) {
    const max = w.melee ? w.reach : 200, h = ray(o, d, max, w.melee ? .12 : 0); let end = h ? h.t : max, body = null, who = null, fly = null;
    for (const t of targets) { const b = rayBody(o, d, t.pos, t.crouch) || (w.melee && rayBody({ x: o.x, y: o.y - .25, z: o.z }, d, t.pos, t.crouch)); if (b && b.t < end) { end = b.t; body = b; who = t; } }
    for (const q of drones) { const t = raySphere(o, d, q.p, w.pellets ? .62 : .5); if (t > 0 && t < end) { end = t; fly = q; body = null; } }
    const far = w.far && end > w.far[0] ? w.far[1] : 1, at = { x: o.x + d.x * end, y: o.y + d.y * end, z: o.z + d.z * end }, smash = w.smash || w.dmg[1] * far; ends.push(at);
    // signs, windows, doors and cloth do not stop a bullet, they just suffer it
    for (const r of objects) if (!r.broken && r.hits.length && rayBox(o, d, r.box, end + .3) >= 0) for (const b of r.hits) if (rayBox(o, d, b, end + .3) >= 0) { add(things, r.id, smash); break; }
    if (fly) add(flyers, fly.k, w.melee ? 60 : w.dmg[1] * far);
    else if (body) { const q = hits.get(who) || { dmg: 0, head: false, part: 2 }; q.dmg += w.dmg[body.part] * far; q.head ||= body.part === 0; q.part = Math.min(q.part, body.part); q.at = at; hits.set(who, q); }
    else if (h) { walls.push(h); if (h.box.obj !== undefined) add(things, h.box.obj, smash); }
  }
  for (const q of hits.values()) q.dmg = Math.round(q.dmg); return { hits, things, flyers, ends, walls };
}
