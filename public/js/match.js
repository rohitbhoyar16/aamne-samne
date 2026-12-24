// Rounds, money, damage and deaths, for one to four players a side.
// The host decides when rounds start and who won them, and runs the bots.
import { RULES, WEAPONS, DRONES, dronePos, applyDamage, clamp } from './config.js';
import { world, sees } from './physics.js';
import { objects, breakObject, restoreObjects, restingOn } from './map.js';
import { Fighter, newStats, trace } from './sim.js';
import { Replay } from './net.js';
import { Bot } from './bot.js';

const IDS = Object.keys(WEAPONS), gun = id => WEAPONS[id] ? id : 'katta';
export class Remote { // somebody else's fighter, driven by packets
  constructor(rate) { Object.assign(this, { pos: { x: 0, y: -50, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, crouch: 0, hp: 100, armor: 0, alive: false, cur: 'katta', ground: true, money: 0, stats: newStats(), far: true }); this.replay = new Replay(rate); }
  push(s, n, at) { this.raw = s; this.rawN = n; this.replay.push(s, n, at); this.hp = s[8]; this.armor = s[9]; this.money = s[12]; const t = this.stats;[t.k, t.d, t.dmg, t.heads, t.drones, t.breaks] = s.slice(13, 19); }
  pose(now) { const s = this.replay.sample(now); if (!s) return; this.pos.x = s[0]; this.pos.y = s[1]; this.pos.z = s[2]; this.yaw = s[3]; this.pitch = s[4]; this.crouch = s[5]; const f = s[6] | 0; this.ground = !!(f & 1); this.reload = !!(f & 8); this.cur = IDS[s[7] | 0] || 'katta'; this.vel.x = s[10]; this.vel.z = s[11]; }
  eye() { return Fighter.prototype.eye.call(this); }
}

export class Match {
  // o: {hub (or null), me: id, roster: [{id, name, team, bot?: skill, lg}], rules: {to, size, free}, mode, ui, fx}
  constructor(o) {
    Object.assign(this, { hub: o.hub, host: !o.hub || o.hub.host, ui: o.ui, fx: o.fx, rules: o.rules, mode: o.mode, phase: { p: 'wait', r: 0, end: 0, s: [0, 0] }, cap: 0, again: new Set(), dead: false, began: performance.now(), all: [], by: new Map() });
    const rate = this.rate = o.hub ? (o.rules.size > 1 ? 30 : 60) : 60, rows = [0, 0];
    for (const r of [...o.roster].sort((a, b) => a.id - b.id)) { const f = r.id === o.me ? new Fighter() : r.bot !== undefined && this.host ? new Bot(r.bot, r.name) : new Remote(rate); Object.assign(f, { id: r.id, name: r.name, team: r.team, lg: r.lg || 0, sk: r.bot ?? r.sk ?? .3, isBot: r.bot !== undefined, row: rows[r.team]++, streak: 0 }); this.all.push(f); this.by.set(r.id, f); if (r.id === o.me) this.me = f; if (f instanceof Bot) this.ears(f); }
    this.team = this.me.team; this.foes = this.all.filter(f => f.team !== this.team); this.mates = this.all.filter(f => f.team === this.team && f !== this.me); this.bots = this.all.filter(f => f instanceof Bot); this.fell = []; this.drones = DRONES.map(d => ({ hp: d.hp, up: true })); this.fresh();
    if (this.hub) { this.hub.on.event = (t, d, from) => this.event(t, d, from); this.hub.on.state = (id, s, at) => this.state(id, s, at); }
  }
  ears(b) { b.on = { step: v => { this.ui.foeStep(b, v); this.say('st', { v: +v.toFixed(1), f: b.id }); }, reload: () => { this.ui.foeSound(b, 'out', .5); this.say('so', { n: 'out', g: .6, f: b.id }); }, reloaded: () => { this.ui.foeSound(b, 'in', .5); this.say('so', { n: 'in', g: .6, f: b.id }); }, land: () => this.ui.foeSound(b, 'land', .7) }; }
  say(t, d, to) { this.hub?.emit(t, d, to); }
  fresh() { this.took = { dmg: 0, hits: 0 }; this.gave = { dmg: 0, hits: 0, head: 0 }; }
  now() { return performance.now() + (this.hub?.off || 0); }
  left() { return Math.max(0, (this.phase.end - this.now()) / 1000); }
  get live() { return this.phase.p === 'live'; }
  get beacon() { return this.live && this.left() <= RULES.beaconAt; }
  get t() { return RULES.live - this.left(); }
  score() { const s = this.phase.s; return [s[this.team], s[1 - this.team]]; }
  enemies(f) { return this.all.filter(q => q.team !== f.team && q.alive); }
  standing(team) { return this.all.filter(f => f.team === team && f.alive).length; }

  begin() { this.again.clear(); this.began = performance.now(); for (const f of this.all) { f.stats = newStats(); f.money = RULES.startMoney; f.alive = false; f.streak = 0; } this.drawn = 0; this.set({ p: 'buy', r: 1, s: [0, 0] }, RULES.buyFirst); }
  set(ph, secs) { ph.end = this.now() + secs * 1000; this.say('ph', ph); this.enter(ph); }
  enter(ph) {
    const was = this.phase; this.phase = ph;
    if (ph.p === 'buy') {
      if (ph.r === 1) { const m = this.me; m.money = RULES.startMoney; m.alive = false; m.streak = 0; m.stats = newStats(); this.drawn = 0; this.began = performance.now(); this.again.clear(); }
      const turn = Math.floor((ph.r - 1) / 3) % 2; this.side = this.team ^ turn; world.gatesOn = true; this.cap = 0; this.fell = []; this.fellAt = 0; this.fresh(); this.fx.clear(); restoreObjects(); this.ui.restored(); this.drones = DRONES.map(d => ({ hp: d.hp, up: true }));
      for (const f of this.all) { if (f instanceof Remote) { f.alive = true; continue; } f.free = this.rules.free; f.spawn(f.team ^ turn, f.alive, f.row); f.bought = {}; f.boughtArmor = 0; if (f instanceof Bot) { f.reset(); f.shop(); } }
    } else if (ph.p === 'live') world.gatesOn = false;
    else if (ph.p === 'end') { world.gatesOn = false; if (ph.win === null) this.drawn++; for (const f of this.all) if (!(f instanceof Remote)) this.pay(f, ph.win === f.team); }
    this.ui.phase(ph, was);
  }
  pay(f, won) { if (won) { f.money += RULES.win; f.streak = 0; } else { f.money += RULES.loss[Math.min(2, f.streak)]; f.streak++; } f.money = Math.min(RULES.maxMoney, f.money); }
  earn(f, n) { f.money = Math.min(RULES.maxMoney, f.money + n); }

  // ---- host only: move the round along ----
  referee() {
    if (!this.host) return; const p = this.phase, t = this.left(), n = performance.now(), dt = Math.min(1, (n - (this.refT || n)) / 1000); this.refT = n;
    if (p.p === 'buy' && !t) this.set({ p: 'live', r: p.r, s: p.s }, RULES.live);
    else if (p.p === 'live') {
      if (this.fellAt) { if (n >= this.fellAt) { const out = [0, 1].map(k => this.standing(k) ? Infinity : Math.max(0, ...this.fell.filter(f => f.team === k).map(f => f.t))); this.finish(out[0] === out[1] ? null : out[0] > out[1] ? 0 : 1, 'kill'); } return; }
      if (this.beacon) {
        const on = k => this.all.some(f => f.team === k && f.alive && Math.hypot(f.pos.x, f.pos.z) < RULES.beaconR && f.pos.y < -.5), a = on(0), b = on(1), k = dt / RULES.beaconHold;
        if (a && !b) this.cap = Math.min(1, this.cap + (this.cap < 0 ? 3 : 1) * k); else if (b && !a) this.cap = Math.max(-1, this.cap - (this.cap > 0 ? 3 : 1) * k); else if (!a && !b) this.cap -= Math.sign(this.cap) * Math.min(Math.abs(this.cap), k * .5);
        if (Math.abs(this.cap) >= 1) { this.finish(this.cap > 0 ? 0 : 1, 'beacon'); return; }
      }
      if (!t) { const h = [0, 1].map(k => this.all.reduce((s, f) => s + (f.team === k && f.alive ? f.hp + f.armor : 0), 0)); this.finish(h[0] === h[1] ? null : h[0] > h[1] ? 0 : 1, 'time'); }
    } else if (p.p === 'end' && !t) { const top = Math.max(...p.s); if (top >= this.rules.to || p.r >= this.rules.to * 2 + 4) this.set({ p: 'over', r: p.r, s: p.s, win: p.s[0] === p.s[1] ? null : p.s[0] > p.s[1] ? 0 : 1 }, 1e6); else this.set({ p: 'buy', r: p.r + 1, s: p.s }, RULES.buy); }
    else if (p.p === 'over' && this.again.size && this.all.every(f => f.isBot || this.again.has(f.id))) this.begin();
  }
  finish(win, why) { const s = this.phase.s.slice(); if (win !== null) s[win]++; this.set({ p: 'end', r: this.phase.r, s, win, why }, RULES.end); }
  fallen(f, t) { if (!this.host || !this.live) return; this.fell.push({ team: f.team, t }); if (!this.standing(f.team) && !this.fellAt) this.fellAt = performance.now() + (this.hub?.sessions.size ? 60 + Math.min(160, Math.max(...[...this.hub.sessions.values()].map(s => s.rtt)) * 1.2) : 0); }
  rematch() { this.again.add(this.me.id); this.say('rm', {}); }

  // ---- shooting. f is a fighter this browser runs: you, or a bot ----
  flying() { if (!this.live) return []; const t = this.t; return this.drones.map((d, k) => ({ k, p: d.up && dronePos(k, this.phase.r, t) })).filter(d => d.p); }
  shoot(f, dirs, id = f.cur) {
    const mine = f === this.me, w = WEAPONS[id], o = f.eye(), r = trace(o, dirs, w, this.enemies(f), this.flying());
    this.say(w.kind === 'Fist' ? 'pu' : 'fi', { w: id, f: f.id, e: r.ends.map(p => [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)]) }); this.ui.fired(f, id, r, mine); if (!this.live) return;
    for (const [t, h] of r.hits) {
      f.stats.hits++; if (mine) { f.stats.dmg += h.dmg; this.gave.dmg += h.dmg; this.gave.hits++; if (h.head) this.gave.head++; this.ui.marker(h); } else f.stats.dmg += h.dmg;
      const d = { d: h.dmg, h: h.head ? 1 : 0, w: id, t: Math.round(this.now()), r: this.phase.r, by: f.id, f: f.id }; if (t instanceof Remote) this.say('ht', d, t.id); else this.wound(t, d);
    }
    if (r.things.size) { const a = [...r.things].map(([i, d]) => [i, Math.round(d)]); this.say('ob', { o: a, f: f.id, r: this.phase.r }); this.smash(a, f); }
    for (const [k, d] of r.flyers) { if (mine) this.ui.marker({ head: false }); if (this.host) this.swat(k, d, f.id); else this.say('dr', { k, d: Math.round(d), r: this.phase.r }, 0); }
  }
  punch(f) { const d = f.punch_(); if (d) this.shoot(f, d, 'haath'); return !!d; }
  wound(f, d) { // f belongs to this browser
    if (!f.alive || !this.live) return; const by = this.by.get(d.by), isMe = f === this.me; f.slow = .22; if (isMe) { this.took.dmg += d.d; this.took.hits++; }
    const dead = applyDamage(f, d.d); if (isMe) this.ui.hurt(d.d, by); else if (by) { f.hear(by.pos, true); f.seen = Math.max(f.seen, f.L.react * .5); if (by !== f) f.prey = by; }
    if (dead) { f.alive = false; f.stats.d++; const m = { w: d.w, h: d.h, t: Math.round(d.t || this.now()), r: this.phase.r, by: d.by, v: f.id, f: f.id }; this.say('di', m); this.down(f, m); }
  }
  down(f, m) { // somebody died, wherever they are
    f.alive = false; const by = this.by.get(m.by), fair = by && by.team !== f.team; if (fair && by === this.me) { this.me.stats.k++; if (m.h) this.me.stats.heads++; if (WEAPONS[m.w]?.melee) this.me.stats.melee++; this.earn(this.me, RULES.kill); } else if (fair && by instanceof Bot) { by.stats.k++; if (m.h) by.stats.heads++; this.earn(by, RULES.kill); }
    this.fallen(f, m.t); this.ui.killed(f, by, gun(m.w), !!m.h);
  }
  toss(f, kind) { // throw a smoke or a flash
    const o = f.eye(), y = f.yaw, p = f.pitch + .12, c = Math.cos(p), d = { x: -Math.sin(y) * c, y: Math.sin(p), z: -Math.cos(y) * c }, s = kind === 'smoke' ? 13.5 : 15, v = { x: d.x * s + f.vel.x * .4, y: d.y * s + 1.4, z: d.z * s + f.vel.z * .4 }, q = { x: o.x + d.x * .3, y: o.y + d.y * .3 - .05, z: o.z + d.z * .3 };
    this.fx.throwIt(kind, q, v, f === this.me); this.say('gr', { k: kind, p: [q.x, q.y, q.z], v: [v.x, v.y, v.z], f: f.id }); this.ui.threw(f === this.me);
  }
  popped(n) { if (n.kind !== 'flash') return; for (const f of [this.me, ...this.bots]) { if (!f.alive) continue; const e = f.eye(), dx = n.p.x - e.x, dy = n.p.y - e.y, dz = n.p.z - e.z, d = Math.hypot(dx, dy, dz) || 1; if (d > 32 || !sees(e, { x: n.p.x, y: n.p.y + .1, z: n.p.z })) continue; const c = Math.cos(f.pitch), dot = (-Math.sin(f.yaw) * c * dx + Math.sin(f.pitch) * dy - Math.cos(f.yaw) * c * dz) / d, s = (dot > .45 ? 2.1 : dot > 0 ? 1.1 : .35) * clamp(1.25 - d / 34, .3, 1); if (f === this.me) this.ui.blinded(s); else f.blind = Math.max(f.blind, s); } }

  // ---- breaking things. Damage only adds up, so every browser ends with the same things broken ----
  smash(list, by) { for (const [i, d] of list) { const o = objects[i]; if (!o || o.broken) continue; o.hp -= d; if (o.hp <= 0) this.shatter(o, by); else this.ui.dented(o); } }
  shatter(o, by, chain = 0) {
    if (o.broken) return; const above = restingOn(o); breakObject(o); if (by === this.me) this.me.stats.breaks++; const p = by?.pos, b = o.box, push = p && { x: Math.sign((b.x0 + b.x1) / 2 - p.x) * .5, z: Math.sign((b.z0 + b.z1) / 2 - p.z) * .5 }; this.ui.broke(o, push);
    if (o.boom) this.blast({ x: (b.x0 + b.x1) / 2, y: b.y0 + .5, z: (b.z0 + b.z1) / 2 }, by, chain); for (const a of above) this.shatter(a, by, chain);
  }
  blast(p, by, chain) {
    this.ui.boom(p); for (const f of [this.me, ...this.bots]) { if (!f.alive || !this.live) continue; const c = { x: f.pos.x, y: f.pos.y + .9, z: f.pos.z }, d = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z); if (d > 4.4 || !sees(p, c, false)) continue; const own = by && by.team === f.team; this.wound(f, { d: Math.round((own ? 60 : 118) * (1 - d / 5)), h: 0, w: 'haath', t: this.now(), by: by ? by.id : f.id }); }
    if (chain < 3) for (const o of objects) { if (o.broken || o.hits.length && o.kind !== 'glass') continue; const b = o.box, d = Math.hypot((b.x0 + b.x1) / 2 - p.x, (b.y0 + b.y1) / 2 - p.y, (b.z0 + b.z1) / 2 - p.z); if (d < 3.4) { o.hp -= Math.round(140 * (1 - d / 4)); if (o.hp <= 0) this.shatter(o, by, chain + 1); } }
  }
  swat(k, dmg, by) { const d = this.drones[k]; if (!d?.up || !this.live) return; d.hp -= dmg; if (d.hp <= 0) { const m = { k, by, r: this.phase.r, f: 0 }; this.say('dk', m); this.crash(m); } }
  crash(m) { const d = this.drones[m.k]; if (!d?.up) return; const p = dronePos(m.k, this.phase.r, this.t); d.up = false; const by = this.by.get(m.by); if (by === this.me) { this.me.stats.drones++; this.earn(this.me, RULES.drone); } else if (by instanceof Bot) this.earn(by, RULES.drone); this.ui.crashed(p, by); }

  // ---- messages. from: who really sent it, checked by the host ----
  event(t, d, from) {
    if (this.dead || !d) return; const f = this.by.get(from === 0 && d.f !== undefined ? d.f : from), same = d.r === undefined || d.r === this.phase.r;
    if (t === 'ph') { if (!this.host) this.enter(d); return; } if (t === 'rm') { this.again.add(from); this.ui.wants(f); return; } if (t === 'rp') { const q = this.by.get(d.id); if (q) { q.name = String(d.n); q.isBot = true; } return; }
    if (t === 'lb') { if (!this.host && from === 0 && d.back) this.ui.room(d); return; }
    if (t === 'talk' || t === 'vs') { this.ui.voice(t, d, from); return; } if (!f) return; const pt = p => ({ x: +p[0] || 0, y: +p[1] || 0, z: +p[2] || 0 });
    if (t === 'fi' || t === 'pu') this.ui.foeFired(f, gun(d.w), Array.isArray(d.e) ? d.e.slice(0, 14).map(pt) : []);
    else if (t === 'ht') { const v = this.host && d.to !== undefined ? this.by.get(d.to) : this.me; if (same && v && !(v instanceof Remote) && v.team !== f.team) this.wound(v, { d: clamp(+d.d || 0, 0, 500), h: d.h ? 1 : 0, w: gun(d.w), t: +d.t, by: f.id }); }
    else if (t === 'di') { if (same && f.alive) this.down(f, { w: d.w, h: d.h, t: +d.t || this.now(), by: d.by }); }
    else if (t === 'ob') { if (same && Array.isArray(d.o)) this.smash(d.o.slice(0, 40).map(([i, q]) => [i | 0, clamp(+q || 0, 0, 900)]), f); }
    else if (t === 'dr') { if (this.host && same) this.swat(d.k | 0, clamp(+d.d || 0, 0, 500), f.id); } else if (t === 'dk') { if (same) this.crash(d); }
    else if (t === 'gr') { this.fx.throwIt(d.k === 'smoke' ? 'smoke' : 'flash', pt(d.p), pt(d.v), false); this.ui.threw(false); }
    else if (t === 'so') this.ui.foeSound(f, String(d.n), +d.g || 1); else if (t === 'st') { this.ui.foeStep(f, +d.v || 5); for (const b of this.bots) if (b.team !== f.team && Math.hypot(b.pos.x - f.pos.x, b.pos.z - f.pos.z) < 13) b.hear(f.pos); }
  }
  // Someone dropped out of a team match: a bot picks up their gun and plays on.
  replace(id) {
    const q = this.by.get(id); if (!q || !(q instanceof Remote)) return; const b = new Bot(.4, q.name + ' (bot)'); Object.assign(b, { id, team: q.team, row: q.row, lg: q.lg, sk: .4, isBot: true, streak: 0 }); b.money = q.money || 0; b.stats = q.stats; if (this.phase.p !== 'over') { b.free = this.rules.free; b.spawn(q.team ^ (Math.floor((this.phase.r - 1) / 3) % 2), false, q.row); if (this.phase.p === 'buy') b.shop(); else { if (q.pos.y > -40) Object.assign(b.pos, q.pos); b.hp = q.hp; b.alive = q.alive; } }
    for (const l of [this.all, this.foes, this.mates]) { const i = l.indexOf(q); if (i >= 0) l[i] = b; } this.by.set(id, b); this.bots.push(b); this.ears(b); this.say('rp', { id, n: b.name });
  }
  pack(f) { const s = f.stats, r = (v, k = 1e3) => Math.round(v * k) / k; return [r(f.pos.x), r(f.pos.y), r(f.pos.z), r(f.yaw, 1e4), r(f.pitch, 1e4), r(f.crouch, 100), (f.ground ? 1 : 0) | (f.alive ? 2 : 0) | (f.ads > .5 ? 4 : 0) | (f.reload ? 8 : 0), IDS.indexOf(f.cur), Math.ceil(f.hp), Math.ceil(f.armor), r(f.vel.x, 100), r(f.vel.z, 100), f.money, s.k, s.d, s.dmg, s.heads, s.drones, s.breaks]; }
  netTick() {
    if (!this.hub) return; const n = Math.round(performance.now() * 10) / 10, own = [this.me, ...this.bots].map(f => [f.id, n, this.pack(f)]); if (!this.host) { this.hub.tick(() => ({ l: own })); return; }
    const far = this.all.filter(f => f instanceof Remote && f.raw).map(f => [f.id, f.rawN, f.raw]), c = Math.round(this.cap * 100) / 100; this.hub.tick(id => ({ c, l: [...own, ...far.filter(q => q[0] !== id)] }));
  }
  state(from, s, at) { if (!Array.isArray(s.l)) return; if (!this.host && s.c !== undefined) this.cap = +s.c || 0; for (const [id, n, a] of s.l) { if (this.host && id !== from) continue; const f = this.by.get(id); if (f instanceof Remote && Array.isArray(a) && a.length > 18) f.push(a, n, at); } }
  pose(now) { for (const f of this.all) if (f instanceof Remote) f.pose(now); }
  // What happened, for the career page
  summary(now = performance.now()) { const [won, lost] = this.score(), s = this.me.stats; return { mode: this.mode, size: this.rules.size, won, lost, drawn: this.drawn, secs: Math.round((now - this.began) / 1000), kills: s.k, deaths: s.d, heads: s.heads, melee: s.melee, drones: s.drones, breaks: s.breaks, dmg: s.dmg, bots: this.foes.every(f => f.isBot), foe: this.foes.reduce((a, f) => a + f.sk, 0) / this.foes.length }; }
}
