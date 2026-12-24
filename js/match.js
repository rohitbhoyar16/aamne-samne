// Rounds, money, damage and deaths. One browser (the host) decides when rounds start and who won them.
import { RULES, WEAPONS, applyDamage, clamp } from './config.js';
import { world, sees } from './physics.js';
import { Fighter, trace } from './sim.js';
import { Session, Replay } from './net.js';
import { Bot } from './bot.js';

const IDS = Object.keys(WEAPONS);
export class Remote { // the opponent's fighter, driven by packets
  constructor(rate) { Object.assign(this, { pos: { x: 0, y: -50, z: 0 }, vel: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, crouch: 0, hp: 100, armor: 0, alive: false, cur: 'katta', ground: true, money: 0, name: 'Opponent', stats: { k: 0, d: 0, dmg: 0, heads: 0 } }); this.replay = new Replay(rate); }
  latest(s) { this.hp = s[8]; this.armor = s[9]; this.money = s[12]; this.cap = s[13]; this.stats.k = s[14]; this.stats.d = s[15]; this.stats.dmg = s[16]; this.stats.heads = s[17]; this.round = s[18]; }
  pose(now) { const s = this.replay.sample(now); if (!s) return; this.pos.x = s[0]; this.pos.y = s[1]; this.pos.z = s[2]; this.yaw = s[3]; this.pitch = s[4]; this.crouch = s[5]; const f = s[6] | 0; this.ground = !!(f & 1); this.shown = !!(f & 2); this.reload = !!(f & 8); this.cur = IDS[s[7] | 0] || 'katta'; this.vel.x = s[10]; this.vel.z = s[11]; }
  eye() { return Fighter.prototype.eye.call(this); }
}

export class Match {
  // o: {host, link | level, rules, name, ui, fx}
  constructor(o) {
    Object.assign(this, { host: o.host, ui: o.ui, rules: o.rules, name: o.name, me: new Fighter(), phase: { p: 'wait', r: 0, end: 0, s: [0, 0] }, cap: 0, streak: 0, botStreak: 0, again: [false, false], dead: false, fx: o.fx });
    if (o.level) { this.bot = this.foe = new Bot(o.level); this.bot.on = { step: v => this.ui.foeStep(v), reload: () => this.ui.foeSound('out', .5), reloaded: () => this.ui.foeSound('in', .5), land: () => this.ui.foeSound('land', .7) }; }
    else { this.foe = new Remote(o.link.rate); this.net = new Session(o.link, { event: (t, d) => this.event(t, d), state: (s, n, at) => { if (!Array.isArray(s)) return; this.foe.replay.push(s, n, at); this.foe.latest(s); }, close: why => this.lost(why) }); this.net.event('hi', { name: this.name }); }
    this.newRoundStats();
  }
  newRoundStats() { this.took = { dmg: 0, hits: 0 }; this.gave = { dmg: 0, hits: 0, head: 0 }; }
  now() { return performance.now() + (this.host || !this.net ? 0 : this.net.off); }
  left() { return Math.max(0, (this.phase.end - this.now()) / 1000); }
  get live() { return this.phase.p === 'live'; }
  get beacon() { return this.live && this.left() <= RULES.beaconAt; }
  score() { const [a, b] = this.phase.s; return this.host ? [a, b] : [b, a]; }
  send(t, d) { this.net?.event(t, d); }

  begin() { this.me.money = RULES.startMoney; this.foe.money = RULES.startMoney; this.streak = this.botStreak = 0; this.again = [false, false]; for (const f of [this.me, this.foe]) f.stats = { k: 0, d: 0, dmg: 0, shots: 0, hits: 0, heads: 0 }; this.me.alive = false; if (this.bot) this.bot.alive = false; this.set({ p: 'buy', r: 1, s: [0, 0], rules: this.rules }, RULES.buyFirst); }
  set(ph, secs) { ph.end = this.now() + secs * 1000; this.send('ph', ph); this.enter(ph); }
  enter(ph) {
    const was = this.phase; this.phase = ph; if (ph.rules) this.rules = ph.rules;
    if (ph.p === 'buy') {
      if (ph.r === 1) { this.me.money = RULES.startMoney; this.me.alive = false; this.streak = 0; this.me.stats = { k: 0, d: 0, dmg: 0, shots: 0, hits: 0, heads: 0 }; }
      this.side = (this.host ? 0 : 1) ^ (Math.floor((ph.r - 1) / 3) % 2); world.gatesOn = true; this.cap = 0; this.fell = []; this.fellAt = 0; this.newRoundStats(); this.fx.clear();
      const prep = (f, side) => { f.free = this.rules.free; f.spawn(side, f.alive); f.bought = {}; f.boughtArmor = 0; };
      prep(this.me, this.side); if (this.bot) { prep(this.bot, 1 - this.side); this.bot.reset(); this.bot.shop(); } else this.foe.alive = true;
    } else if (ph.p === 'live') { world.gatesOn = false; this.me.on?.go?.(); }
    else if (ph.p === 'end') { world.gatesOn = false; const mine = ph.win === null ? null : (ph.win === 0) === this.host; this.pay(this.me, mine, 'streak'); if (this.bot) this.pay(this.bot, mine === null ? null : !mine, 'botStreak'); }
    this.ui.phase(ph, was);
  }
  pay(f, won, key) { if (won) { f.money += RULES.win; this[key] = 0; } else { f.money += RULES.loss[Math.min(2, this[key])]; this[key]++; } f.money = Math.min(RULES.maxMoney, f.money); }

  // ---- host only: move the round along ----
  referee() {
    if (!this.host) { if (this.net && this.foe.cap !== undefined) this.cap = this.foe.cap; return; } const p = this.phase, t = this.left(), n = performance.now(), dt = Math.min(1, (n - (this.refT || n)) / 1000); this.refT = n;
    if (p.p === 'buy' && !t) this.set({ p: 'live', r: p.r, s: p.s }, RULES.live);
    else if (p.p === 'live') {
      if (this.fellAt && performance.now() >= this.fellAt) { const f = this.fell.sort((a, b) => a.t - b.t)[0]; this.finish(f.who === 0 ? 1 : 0, 'kill'); return; }
      if (this.fellAt) return;
      if (this.beacon) {
        const on = f => f.alive && Math.hypot(f.pos.x, f.pos.z) < RULES.beaconR && f.pos.y < -.5, a = on(this.me) ? 1 : 0, b = on(this.foe) ? 1 : 0, k = dt / RULES.beaconHold;
        if (a && !b) this.cap = Math.min(1, this.cap + (this.cap < 0 ? 3 : 1) * k); else if (b && !a) this.cap = Math.max(-1, this.cap - (this.cap > 0 ? 3 : 1) * k); else if (!a && !b) this.cap -= Math.sign(this.cap) * Math.min(Math.abs(this.cap), k * .5);
        if (Math.abs(this.cap) >= 1) { this.finish(this.cap > 0 ? 0 : 1, 'beacon'); return; }
      }
      if (!t) { const a = this.me.hp + this.me.armor, b = this.foe.hp + this.foe.armor; this.finish(a === b ? null : a > b ? 0 : 1, 'time'); }
    } else if (p.p === 'end' && !t) { const top = Math.max(...p.s); if (top >= this.rules.to) this.set({ p: 'over', r: p.r, s: p.s, win: p.s[0] > p.s[1] ? 0 : 1 }, 1e6); else this.set({ p: 'buy', r: p.r + 1, s: p.s }, RULES.buy); }
    else if (p.p === 'over' && this.again[0] && (this.bot || this.again[1])) this.begin();
  }
  finish(win, why) { const s = this.phase.s.slice(); if (win !== null) s[win]++; this.set({ p: 'end', r: this.phase.r, s, win, why }, RULES.end); }
  fallen(who, t) { if (!this.host || !this.live || this.fell.some(f => f.who === who)) return; this.fell.push({ who, t }); if (!this.fellAt) this.fellAt = performance.now() + (this.bot ? 0 : 60 + Math.min(160, this.net.rtt * 1.2)); }
  rematch() { this.again[0] = true; this.send('rm'); if (this.bot) this.begin(); }

  // ---- shooting ----
  shoot(f, dirs) { // f is a local fighter: you or the bot
    const mine = f === this.me, foe = mine ? this.foe : this.me, w = f.w, o = f.eye(), r = trace(o, dirs, w, foe.alive ? foe : null);
    if (mine) this.send('fi', { w: f.cur, e: r.ends.map(p => [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)]) }); this.ui.fired(f, w, r, mine);
    if (r.dmg && this.live) { if (mine) { f.stats.hits++; if (r.head) f.stats.heads++; f.stats.dmg += r.dmg; this.gave.dmg += r.dmg; this.gave.hits++; if (r.head) this.gave.head++; this.ui.marker(r); if (this.bot) this.wound(this.bot, r, f.cur, false); else this.send('ht', { d: r.dmg, h: r.head ? 1 : 0, w: f.cur, t: Math.round(this.now()), r: this.phase.r }); } else this.wound(this.me, r, f.cur, true); }
  }
  wound(f, r, weapon, isMe) {
    if (!f.alive || !this.live) return; const t = r.t ?? this.now(); if (isMe) { this.took.dmg += r.dmg; this.took.hits++; this.foe.stats.dmg += this.bot ? r.dmg : 0; } f.slow = .22; const dead = applyDamage(f, r.dmg);
    if (isMe) this.ui.hurt(r.dmg, r.head); else { this.bot.hear(this.me.pos, true); this.bot.seen = Math.max(this.bot.seen, this.bot.L.react * .5); }
    if (dead) this.kill(f, weapon, r.head, isMe, t);
  }
  kill(f, weapon, head, isMe, t) {
    f.alive = false; f.stats.d++; if (isMe) { if (this.bot) { this.bot.stats.k++; this.bot.money += RULES.kill; if (head) this.bot.stats.heads++; } this.send('di', { w: weapon, h: head ? 1 : 0, t: Math.round(t), r: this.phase.r }); this.fallen(this.host ? 0 : 1, t); } else { this.me.stats.k++; this.me.money = Math.min(RULES.maxMoney, this.me.money + RULES.kill); this.fallen(this.host ? 1 : 0, t); }
    this.ui.killed(isMe, weapon, head);
  }
  toss(f, kind) { // throw a smoke or a flash
    const o = f.eye(), y = f.yaw, p = f.pitch + .12, c = Math.cos(p), d = { x: -Math.sin(y) * c, y: Math.sin(p), z: -Math.cos(y) * c }, s = kind === 'smoke' ? 13.5 : 15, v = { x: d.x * s + f.vel.x * .4, y: d.y * s + 1.4, z: d.z * s + f.vel.z * .4 }, q = { x: o.x + d.x * .3, y: o.y + d.y * .3 - .05, z: o.z + d.z * .3 };
    this.fx.throwIt(kind, q, v, f === this.me); if (f === this.me) this.send('gr', { k: kind, p: [q.x, q.y, q.z], v: [v.x, v.y, v.z] }); this.ui.threw(f === this.me);
  }
  popped(n) { if (n.kind !== 'flash') return; for (const f of this.bot ? [this.me, this.bot] : [this.me]) { if (!f.alive) continue; const e = f.eye(), dx = n.p.x - e.x, dy = n.p.y - e.y, dz = n.p.z - e.z, d = Math.hypot(dx, dy, dz) || 1; if (d > 32 || !sees(e, { x: n.p.x, y: n.p.y + .1, z: n.p.z })) continue; const c = Math.cos(f.pitch), dot = (-Math.sin(f.yaw) * c * dx + Math.sin(f.pitch) * dy - Math.cos(f.yaw) * c * dz) / d, s = (dot > .45 ? 2.1 : dot > 0 ? 1.1 : .35) * clamp(1.25 - d / 34, .3, 1); if (f === this.me) this.ui.blinded(s); else f.blind = Math.max(f.blind, s); } }

  // ---- messages from the other browser ----
  event(t, d) {
    if (this.dead || !d && t !== 'rm') return;
    if (t === 'hi') { this.foe.name = String(d.name || 'Opponent').slice(0, 14); this.ui.met(); if (this.host) this.begin(); }
    else if (t === 'ph') { if (!this.host) this.enter(d); }
    else if (t === 'fi') this.ui.foeFired(WEAPONS[d.w] ? d.w : 'katta', Array.isArray(d.e) ? d.e.slice(0, 14).map(p => ({ x: +p[0], y: +p[1], z: +p[2] })) : []);
    else if (t === 'ht') { if (d.r === this.phase.r) this.wound(this.me, { dmg: clamp(+d.d || 0, 0, 500), head: !!d.h, t: +d.t }, WEAPONS[d.w] ? d.w : 'katta', true); }
    else if (t === 'di') { if (d.r === this.phase.r) { this.foe.alive = false; this.me.stats.k++; this.me.money = Math.min(RULES.maxMoney, this.me.money + RULES.kill); this.fallen(this.host ? 1 : 0, +d.t); this.ui.killed(false, WEAPONS[d.w] ? d.w : 'katta', !!d.h); } }
    else if (t === 'gr') this.fx.throwIt(d.k === 'smoke' ? 'smoke' : 'flash', { x: +d.p[0], y: +d.p[1], z: +d.p[2] }, { x: +d.v[0], y: +d.v[1], z: +d.v[2] }, false), this.ui.threw(false);
    else if (t === 'so') this.ui.foeSound(String(d.n), +d.g || 1); else if (t === 'st') this.ui.foeStep(+d.v || 5);
    else if (t === 'rm') { this.again[1] = true; this.ui.wants(); } else if (t === 'by') this.lost('left');
  }
  packet() { const m = this.me, f = (m.ground ? 1 : 0) | (m.alive ? 2 : 0) | (m.ads > .5 ? 4 : 0) | (m.reload ? 8 : 0), r = (v, k = 1e3) => Math.round(v * k) / k; return [r(m.pos.x), r(m.pos.y), r(m.pos.z), r(m.yaw, 1e4), r(m.pitch, 1e4), r(m.crouch, 100), f, IDS.indexOf(m.cur), m.hp, m.armor, r(m.vel.x, 100), r(m.vel.z, 100), m.money, r(this.cap, 100), m.stats.k, m.stats.d, m.stats.dmg, m.stats.heads, this.phase.r]; }
  netTick() { this.net?.tick(this.packet()); }
  poseFoe(now) { if (!this.bot) this.foe.pose(now); }
  lost(why) { if (this.dead) return; this.dead = true; this.ui.gone(why); }
  leave() { if (this.dead && !this.net) return; this.dead = true; if (this.net) { this.net.event('by', 1); this.net.tick(this.packet()); this.net.tick(this.packet()); const n = this.net; setTimeout(() => n.close(), 150); } }
}
