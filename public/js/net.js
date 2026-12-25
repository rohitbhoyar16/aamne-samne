// Connects the players' browsers directly to each other (WebRTC). PeerJS only introduces them.
// One player hosts; everyone else connects to the host, who passes messages on.
import { VERSION } from './config.js';

const PRE = 'aamnesaamne-v' + VERSION + '-';
const local = ['localhost', '127.0.0.1'].includes(location.hostname), dev = local && new URLSearchParams(location.search).get('signal');
const peerOpts = () => { const o = { debug: 0 }; if (dev) { const [host, port] = dev.split(':'); Object.assign(o, { host, port: +port, path: '/', secure: false }); } return o; };
export const iceServers = () => window.peerjs?.util?.defaultConfig?.iceServers || [{ urls: 'stun:stun.l.google.com:19302' }];
export const code = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; return Array.from(crypto.getRandomValues(new Uint8Array(5)), n => a[n % a.length]).join(''); };
export const cleanCode = s => (s || '').toLowerCase().replace(/^.*#/, '').replace(/[^a-z0-9]/g, '').slice(0, 5);
export const inClaude = () => !!window.claude?.use;
const fail = (m, kind) => Object.assign(new Error(m), { kind });
const NO3P = 'Online play works on the website. Practice still works here.';

function wrapConn(conn) {
  const link = { rate: 60, send: null, onmsg: null, onclose: null, early: [], close() { shut = true; try { conn.close(); } catch {} } }; let fast = null, shut = false;
  const take = d => { let m; try { m = JSON.parse(d); } catch { return; } if (link.onmsg) link.onmsg(m); else if (link.early.length < 40) link.early.push(m); };
  try { fast = conn.peerConnection.createDataChannel('fast', { negotiated: true, id: 99, ordered: false, maxRetransmits: 0 }); fast.onmessage = e => take(e.data); } catch {}
  conn.on('data', take); const end = () => { if (!shut) { shut = true; link.onclose?.(); } }; conn.on('close', end); conn.on('error', end);
  link.send = m => { const s = JSON.stringify(m); try { if (fast?.readyState === 'open') { if (fast.bufferedAmount < 90000) fast.send(s); } else if (conn.open) conn.send(s); } catch {} };
  return link;
}
let peer = null;
const kill = () => { try { peer?.destroy(); } catch {} peer = null; };
export const hangUp = kill;
const say = e => e.type === 'peer-unavailable' ? fail('No one is waiting at that code. Ask your friend for a fresh link.', 'missing') : e.type === 'unavailable-id' ? fail('That code is taken.', 'taken') : e.type === 'browser-incompatible' ? fail('This browser cannot play online. Try Chrome, Edge or Firefox.') : fail('Could not reach the matchmaking service. Check your internet and try again.', 'offline');

// onLink is called for every player who arrives. free: give the code up as soon as one has.
function hostPeer(id, onLink, free) {
  return new Promise((ok, no) => {
    const P = window.Peer; if (inClaude()) return no(fail(NO3P)); if (!P) return no(fail('The online part did not load. Refresh the page.')); let up = false, gone = false; kill(); peer = new P(PRE + id, peerOpts()); const me = peer;
    me.on('open', () => { if (up) return; up = true; ok({ stop() { if (peer === me) kill(); else try { me.destroy(); } catch {} } }); }); me.on('error', e => { if (!up) { me.destroy(); no(say(e)); } });
    me.on('disconnected', () => { if (up && !me.destroyed && !gone) setTimeout(() => { try { if (!me.destroyed && me.disconnected) me.reconnect(); } catch {} }, 1500); });
    me.on('connection', c => c.on('open', () => { if (free) { if (gone) { c.close(); return; } gone = true; me.disconnect(); } onLink(wrapConn(c)); }));
  });
}
function joinPeer(id, wait = 14000) {
  return new Promise((ok, no) => {
    const P = window.Peer; if (inClaude()) return no(fail(NO3P)); if (!P) return no(fail('The online part did not load. Refresh the page.')); let done = false; const fin = (f, v) => { if (!done) { done = true; clearTimeout(tm); f(v); } };
    const tm = setTimeout(() => { fin(no, fail('Found the room, but the two networks would not connect. Try another Wi-Fi or a phone hotspot.', 'blocked')); kill(); }, wait);
    kill(); peer = new P(peerOpts()); const me = peer; me.on('error', e => fin(no, say(e)));
    me.on('open', () => { const c = me.connect(PRE + id, { reliable: true, serialization: 'raw' }); c.on('open', () => fin(ok, wrapConn(c))); c.on('error', () => fin(no, fail('The connection dropped while joining.', 'blocked'))); });
  });
}
export const hostRoom = (id, onLink) => hostPeer(id, onLink, false);
export const joinRoom = id => joinPeer(id);
// Quick match with no server of our own: a few well-known waiting spots. Sit in the first free one;
// if a spot is taken, whoever took it is waiting for exactly you.
export async function findMatch(onLink, alive) {
  for (const s of ['open1', 'open2', 'open3', 'open4']) {
    if (!alive()) return;
    try { await hostPeer(s, l => { if (alive()) onLink(l, true); else l.close(); }, true); return; } catch (e) { if (e.kind !== 'taken') throw e; }
    try { const l = await joinPeer(s, 4500); if (!alive()) { l.close(); return; } onLink(l, false); return; } catch (e) { if (e.kind === 'offline') throw e; }
  }
}

// ---- one link: numbered events that are resent until confirmed, plus shared time ----
export class Session {
  constructor(link, handlers) { this.link = link; this.h = handlers; this.out = []; this.seq = 0; this.got = 0; this.rtt = 0; this.off = 0; this.bestRtt = 1e9; this.lastIn = performance.now(); this.theirs = null; this.pkt = 0; link.onmsg = m => this.take(m); link.onclose = () => this.h.close('left'); for (const m of link.early.splice(0)) this.take(m); }
  event(type, data) { this.out.push([++this.seq, type, data]); }
  tick(state) {
    const n = performance.now(), m = { n: Math.round(n * 10) / 10, i: ++this.pkt, a: this.got, s: state }; if (this.theirs) m.e = [this.theirs.n, Math.round((n - this.theirs.at) * 10) / 10];
    if (this.out.length) { m.v = []; let size = 0; for (const e of this.out) { size += JSON.stringify(e).length; if (m.v.length && size > 9000 || m.v.length >= 30) break; m.v.push(e); } }
    this.link.send(m); if (n - this.lastIn > 9000) this.h.close('lost');
  }
  take(m) {
    if (m.full) { this.h.close(m.full === 2 ? 'busy' : 'full'); return; } if (typeof m.n !== 'number') return; const at = performance.now(); this.lastIn = at; if (!this.theirs || m.n > this.theirs.n) this.theirs = { n: m.n, at };
    if (m.e) { const r = Math.max(0, at - m.e[0] - m.e[1]); this.rtt = this.rtt ? this.rtt * .9 + r * .1 : r; if (r <= this.bestRtt) { this.bestRtt = r; this.off = m.n + r / 2 - at; } else this.bestRtt += .02; }
    if (m.a) this.out = this.out.filter(e => e[0] > m.a); if (Array.isArray(m.v)) for (const e of m.v) if (e[0] === this.got + 1) { this.got = e[0]; this.h.event(String(e[1]), e[2]); } if (m.s) this.h.state(m.s, at);
  }
  close() { this.link.close(); }
}

// ---- everyone in the room ----
// People have small numbers: 0 is the host. emit() reaches everyone else, or one person with `to`.
// The host stamps who a message is from, so nobody can speak for somebody else.
const PASS = new Set(['fi', 'di', 'gr', 'st', 'so', 'ob', 'pu', 'ht', 'talk', 'vs', 'rk', 'vd']); // the only things a guest may send to other guests
export class Hub {
  constructor({ host, me, max = 8 }) { this.host = host; this.id = host ? 0 : -1; this.max = max; this.sessions = new Map(); this.people = new Map(); this.on = {}; this.local = new Set(); this.shut = false; this.locked = false; if (host) this.people.set(0, { id: 0, team: 0, ...me }); this.me = me; }
  add(link) { // host: somebody arrived
    if (this.locked || this.people.size >= this.max) { link.send({ full: this.locked ? 2 : 1 }); setTimeout(() => { link.send({ full: this.locked ? 2 : 1 }); link.close(); }, 500); return; }
    let id = 1; while (this.sessions.has(id)) id++; const s = new Session(link, { event: (t, d) => this.fromGuest(id, t, d), state: (d, at) => this.on.state?.(id, d, at), close: why => this.drop(id, why) }); this.sessions.set(id, s);
  }
  join(link) { this.sessions.set(0, new Session(link, { event: (t, d) => this.fromHost(t, d), state: (d, at) => this.on.state?.(0, d, at), close: why => { if (!this.shut) { this.shut = true; this.on.closed?.(why); } } })); this.sessions.get(0).event('hi', { ...this.me }); }
  get server() { return this.sessions.get(0); }
  drop(id, why) { const s = this.sessions.get(id); if (!s) return; this.sessions.delete(id); s.close(); const p = this.people.get(id); this.people.delete(id); if (p) { this.emit('bye', { id }); this.on.left?.(p, why); } }
  fromGuest(id, t, d) {
    if (!d || typeof d !== 'object') d = {}; d.f = id;
    if (t === 'hi') { if (this.people.has(id)) return; const p = { id, name: String(d.name || 'Player').slice(0, 14), lg: Math.max(0, +d.lg || 0), lv: Math.max(1, +d.lv || 1), sk: Math.min(1, Math.max(0, +d.sk || 0)), fit: String(d.fit || '').slice(0, 14), gs: String(d.gs || '').slice(0, 14), team: this.pickTeam() }; this.people.set(id, p); this.sessions.get(id).event('you', { id, people: [...this.people.values()], extra: this.on.welcome?.() }); this.emit('new', { p }, undefined, id); this.on.came?.(p); return; }
    if (t === 'out') { this.drop(id, 'left'); return; } if (!this.people.has(id)) return;
    if (!PASS.has(t)) { this.on.event?.(t, d, id); return; }
    if (d.to === undefined || d.to === null) { for (const [k, s] of this.sessions) if (k !== id && this.people.has(k)) s.event(t, d); this.on.event?.(t, d, id); }
    else if (d.to === 0 || this.local.has(d.to)) this.on.event?.(t, d, id); else this.sessions.get(d.to)?.event(t, d);
  }
  fromHost(t, d) {
    if (!d || typeof d !== 'object') d = {}; if (t === 'you') { this.id = d.id; this.people = new Map(d.people.map(p => [p.id, p])); this.on.ready?.(d.extra); return; }
    if (t === 'new') { this.people.set(d.p.id, d.p); this.on.came?.(d.p); return; } if (t === 'bye') { const p = this.people.get(d.id); this.people.delete(d.id); if (p) this.on.left?.(p, 'left'); return; } if (t === 'teams') for (const [i, m] of d.t) { const p = this.people.get(i); if (p) p.team = m; }
    this.on.event?.(t, d, d.f ?? 0);
  }
  pickTeam() { let a = 0, b = 0; for (const p of this.people.values()) p.team ? b++ : a++; return a > b ? 1 : 0; }
  emit(t, d = {}, to, except) { const m = { ...d }; if (this.host) { if (m.f === undefined) m.f = 0; if (to !== undefined) { if (this.sessions.has(to)) this.sessions.get(to).event(t, m); } else for (const [k, s] of this.sessions) if (k !== except && this.people.has(k)) s.event(t, m); } else { if (to !== undefined) m.to = to; this.server?.event(t, m); } }
  // pack(id) gives the state to send to that person
  tick(pack) { for (const [id, s] of [...this.sessions]) s.tick(pack ? pack(id) : 0); }
  rtt(id) { return (this.host ? this.sessions.get(id) : this.server)?.rtt || 0; }
  get off() { return this.host ? 0 : this.server?.off || 0; }
  close() { if (this.shut) return; this.shut = true; if (!this.host) { this.server?.event('out', {}); this.tick(); this.tick(); } const all = [...this.sessions.values()]; this.sessions.clear(); setTimeout(() => { for (const s of all) s.close(); }, 200); }
}

// Plays another player's positions back a moment late, so movement stays smooth between packets.
export class Replay {
  constructor(rate) { this.buf = []; this.gap = 1000 / rate; this.min = 1e12; this.jit = 0; }
  push(s, n, at) { const b = this.buf; if (b.length && n <= b[b.length - 1].n) return; const o = at - n; if (o < this.min) this.min = o; else this.min += .015; this.jit = this.jit * .96 + Math.min(80, o - this.min) * .04; b.push({ n, s }); if (b.length > 80) b.shift(); }
  sample(now) {
    const b = this.buf; if (!b.length) return null; const t = now - this.min - this.gap * 1.6 - this.jit * 1.5; let i = b.length - 1; while (i > 0 && b[i].n > t) i--; const A = b[i], B = b[i + 1]; if (!B) return A.s; const k = Math.min(1, Math.max(0, (t - A.n) / (B.n - A.n))); if (Math.hypot(B.s[0] - A.s[0], B.s[2] - A.s[2]) > 4) return k > .5 ? B.s : A.s;
    const r = B.s.slice(); for (let q = 0; q < 6; q++) { let d = B.s[q] - A.s[q]; if (q === 3) d = Math.atan2(Math.sin(d), Math.cos(d)); r[q] = A.s[q] + d * k; } return r;
  }
}
