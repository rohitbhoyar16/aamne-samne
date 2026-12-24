// Connects two browsers. On the website they talk directly to each other (WebRTC); PeerJS only introduces them.
// Inside Claude, where that is not allowed, the page's own live room carries the same messages.
import { VERSION } from './config.js';

const PRE = 'aamnesaamne-v' + VERSION + '-';
const local = ['localhost', '127.0.0.1'].includes(location.hostname), dev = local && new URLSearchParams(location.search).get('signal');
const peerOpts = () => { const o = { debug: 0 }; if (dev) { const [host, port] = dev.split(':'); Object.assign(o, { host, port: +port, path: '/', secure: false }); } return o; };
export const code = () => { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; return Array.from(crypto.getRandomValues(new Uint8Array(5)), n => a[n % a.length]).join(''); };
export const cleanCode = s => (s || '').toLowerCase().replace(/^.*#/, '').replace(/[^a-z0-9]/g, '').slice(0, 5);
export const inClaude = () => !!window.claude?.use;
const fail = (m, kind) => Object.assign(new Error(m), { kind });

// ---- direct link ----
function wrapConn(conn, onClose) {
  const link = { rate: 60, send: null, onmsg: null, onclose: null, close() { shut = true; try { conn.close(); } catch {} onClose?.(); } }; let fast = null, shut = false;
  try { fast = conn.peerConnection.createDataChannel('fast', { negotiated: true, id: 99, ordered: false, maxRetransmits: 0 }); fast.onmessage = e => take(e.data); } catch {}
  const take = d => { let m; try { m = JSON.parse(d); } catch { return; } link.onmsg?.(m); };
  conn.on('data', take); const end = () => { if (!shut) { shut = true; link.onclose?.(); } }; conn.on('close', end); conn.on('error', end);
  link.send = m => { const s = JSON.stringify(m); try { if (fast?.readyState === 'open') { if (fast.bufferedAmount < 60000) fast.send(s); } else if (conn.open) conn.send(s); } catch {} };
  return link;
}
let peer = null;
const kill = () => { try { peer?.destroy(); } catch {} peer = null; };
const say = e => e.type === 'peer-unavailable' ? fail('No one is waiting at that code. Ask your friend for a fresh link.', 'missing') : e.type === 'unavailable-id' ? fail('That code is taken.', 'taken') : e.type === 'browser-incompatible' ? fail('This browser cannot play online. Try Chrome, Edge or Firefox.') : fail('Could not reach the matchmaking service. Check your internet and try again.', 'offline');

function hostPeer(id, onLink, freeId) {
  return new Promise((ok, no) => {
    const P = window.Peer; if (!P) return no(fail('The online part did not load. Refresh the page.')); let busy = false, up = false; peer = new P(PRE + id, { ...peerOpts() }); const me = peer;
    me.on('open', () => { up = true; ok({ stop() { if (peer === me) kill(); } }); }); me.on('error', e => { if (!up) { me.destroy(); no(say(e)); } });
    me.on('disconnected', () => { if (up && !me.destroyed && !(freeId && busy)) setTimeout(() => { try { if (!me.destroyed && me.disconnected) me.reconnect(); } catch {} }, 1500); });
    me.on('connection', c => { c.on('open', () => { if (busy) { c.send(JSON.stringify({ full: 1 })); setTimeout(() => c.close(), 400); return; } busy = true; if (freeId) me.disconnect(); const l = wrapConn(c, () => { busy = false; }), prev = l; c.on('close', () => { busy = false; }); onLink(prev); }); });
  });
}
function joinPeer(id, wait = 14000) {
  return new Promise((ok, no) => {
    const P = window.Peer; if (!P) return no(fail('The online part did not load. Refresh the page.')); let done = false; const fin = (f, v) => { if (!done) { done = true; clearTimeout(tm); f(v); } };
    const tm = setTimeout(() => { fin(no, fail('Found the room, but the two networks would not connect. Try another Wi-Fi or a phone hotspot.', 'blocked')); kill(); }, wait);
    const go = () => { const c = peer.connect(PRE + id, { reliable: true, serialization: 'raw' }); c.on('open', () => { const l = wrapConn(c); fin(ok, l); }); c.on('error', () => fin(no, fail('The connection dropped while joining.', 'blocked'))); };
    if (peer?.open) go(); else { kill(); peer = new P(peerOpts()); peer.on('open', go); } peer.on('error', e => { fin(no, say(e)); });
  });
}

// ---- Claude live room ----
let room;
const getRoom = async () => room ??= await window.claude.use('room');
async function roomLink(id, host, onLink) {
  const R = await getRoom(); if (!R) throw fail('Online play is not available in this view. Practice still works.', 'offline'); const r = await R.join('g-' + id); let foe = null, off, stopped = false;
  const mk = p => { foe = p.peer; const link = { rate: 28, onmsg: null, onclose: null, send: m => { r.presence({ m, to: foe, host }).catch(() => {}); }, close() { stopped = true; off?.(); r.leave().catch(() => {}); } }; return link; };
  await r.presence({ host, here: 1 });
  return new Promise((ok, no) => {
    let link = null; const tm = host ? 0 : setTimeout(() => { if (!link) { off?.(); r.leave().catch(() => {}); no(fail('No one is waiting at that code. Ask your friend for a fresh link.', 'missing')); } }, 9000);
    off = r.onPeers(ch => { if (stopped) return; for (const p of ch.peers) { if (p.sameTab || p.kind !== 'viewer') continue; if (!foe && !!p.presence.host !== host && p.presence.here && (!p.presence.to || p.presence.to === r.peers().find(q => q.sameTab)?.peer)) { link = mk(p); clearTimeout(tm); if (host) onLink(link); else ok(link); } if (p.peer === foe && p.presence.m && p.presence.m !== link.lastM) { link.lastM = p.presence.m; link.onmsg?.(p.presence.m); } } if (foe && ch.left.some(p => p.peer === foe)) { foe = null; const l = link; link = null; l?.onclose?.(); } });
    if (host) ok({ stop() { stopped = true; off?.(); r.leave().catch(() => {}); } });
  });
}

export const hostRoom = (id, onLink) => inClaude() ? roomLink(id, true, onLink) : hostPeer(id, onLink, false);
export const joinRoom = id => inClaude() ? roomLink(id, false) : joinPeer(id);
// Quick match with no server of our own: a few well-known waiting spots. Sit in the first free one;
// if a spot is taken, whoever took it is waiting for exactly you.
export async function findMatch(onLink, onWait, alive) {
  if (inClaude()) throw fail('Finding strangers works on the public website only. Send a friend the link instead.');
  for (let round = 0; round < 2 && alive(); round++) for (const s of ['open1', 'open2', 'open3', 'open4']) {
    if (!alive()) return null; kill();
    try { const h = await hostPeer(s, l => onLink(l, true), true); onWait(); return h; } catch (e) { if (e.kind !== 'taken') throw e; }
    try { const l = await joinPeer(s, 9000); if (!alive()) { l.close(); return null; } onLink(l, false); return { stop: kill }; } catch (e) { if (e.kind === 'offline') throw e; }
  }
  throw fail('Could not connect to anyone right now. Try again in a minute.');
}
export const hangUp = kill;

// ---- a session on top of any link: numbered events that are resent until confirmed, plus shared time ----
export class Session {
  constructor(link, handlers) { this.link = link; this.h = handlers; this.out = []; this.seq = 0; this.got = 0; this.rtt = 0; this.off = 0; this.bestRtt = 1e9; this.lastIn = performance.now(); this.theirs = null; this.pkt = 0; link.onmsg = m => this.take(m); link.onclose = () => this.h.close('left'); }
  event(type, data) { this.out.push([++this.seq, type, data ?? 0]); }
  tick(state) {
    const n = performance.now(); let ev = this.out, m = { n: Math.round(n * 10) / 10, i: ++this.pkt, a: this.got, s: state }; if (this.theirs) m.e = [this.theirs.n, Math.round((n - this.theirs.at) * 10) / 10]; if (ev.length) m.v = ev.slice(0, 24);
    if (this.link.rate < 40) while (m.v?.length > 1 && JSON.stringify(m).length > 3600) m.v = m.v.slice(0, m.v.length >> 1);
    this.link.send(m); if (n - this.lastIn > 9000) this.h.close('lost');
  }
  take(m) {
    if (m.full) { this.h.close('full'); return; } if (typeof m.n !== 'number') return; const at = performance.now(); this.lastIn = at;
    if (!this.theirs || m.n > this.theirs.n) this.theirs = { n: m.n, at };
    if (m.e) { const r = Math.max(0, at - m.e[0] - m.e[1]); this.rtt = this.rtt ? this.rtt * .9 + r * .1 : r; if (r <= this.bestRtt) { this.bestRtt = r; this.off = m.n + r / 2 - at; } else this.bestRtt += .02; }
    if (m.a) this.out = this.out.filter(e => e[0] > m.a);
    if (m.v) for (const e of m.v) if (e[0] === this.got + 1) { this.got = e[0]; this.h.event(e[1], e[2]); }
    if (m.s) this.h.state(m.s, m.n, at);
  }
  close() { this.link.close(); }
}

// Plays the opponent's positions back a moment late, so movement stays smooth between packets.
export class Replay {
  constructor(rate) { this.buf = []; this.gap = 1000 / rate; this.min = 1e12; this.jit = 0; }
  push(s, n, at) { const o = at - n; if (o < this.min) this.min = o; else this.min += .015; this.jit = this.jit * .96 + Math.min(80, o - this.min) * .04; const b = this.buf; if (b.length && n <= b[b.length - 1].n) return; b.push({ n, s }); if (b.length > 80) b.shift(); }
  sample(now) {
    const b = this.buf; if (!b.length) return null; const t = now - this.min - this.gap * 1.6 - this.jit * 1.5; let i = b.length - 1; while (i > 0 && b[i].n > t) i--; const A = b[i], B = b[i + 1]; if (!B) return A.s; const k = Math.min(1, Math.max(0, (t - A.n) / (B.n - A.n))); if (Math.hypot(B.s[0] - A.s[0], B.s[2] - A.s[2]) > 4) return k > .5 ? B.s : A.s;
    const r = B.s.slice(); for (let q = 0; q < 5; q++) { let d = B.s[q] - A.s[q]; if (q === 3) d = Math.atan2(Math.sin(d), Math.cos(d)); r[q] = A.s[q] + d * k; } r[5] = A.s[5] + (B.s[5] - A.s[5]) * k; return r;
  }
}
