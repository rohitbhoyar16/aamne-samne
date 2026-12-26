// Guns, steps and reloads are recordings in sfx/. Everything else is computed at load.
// Other players' sounds are placed in 3D, so headphones help.
let ac, out, rev, vol = .8; const buf = {}, rec = {};
const FILES = ['pistol', 'shotgun', 'rifle0', 'rifle1', 'rifle2', 'magout', 'magin', ...Array.from({ length: 8 }, (_, i) => 'step' + i)], raw = {};
// Fetched while the menu is up, decoded once sound is allowed to start.
for (const f of FILES) raw[f] = fetch(`sfx/${f}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
// Which recording each gun uses, how fast it plays, how loud, and what is layered under it.
const GUN = {
  katta: { s: ['pistol'], r: 1.06, g: .8, len: .75 }, nagin: { s: ['pistol'], r: .8, g: 1, low: 78 }, toofan: { s: ['rifle0', 'rifle1', 'rifle2'], r: 1.16, g: .72, len: .34 }, vajra: { s: ['rifle0', 'rifle1', 'rifle2'], r: .94, g: .95, low: 96 },
  bijli: { s: ['pistol'], r: .92, g: .95, low: 84 }, dhamaka: { s: ['shotgun'], r: 1, g: 1.1, low: 58 }, garud: { s: ['shotgun'], r: .78, g: 1.15, low: 46, also: 'pistol' },
  dunali: { s: ['shotgun'], r: .9, g: 1.15, low: 50 }, cheetah: { s: ['rifle0', 'rifle1', 'rifle2'], r: 1.05, g: .85, len: .4 }, ullu: { s: ['pistol'], r: 1.5, g: .22, len: .16 }, sher: { s: ['rifle0', 'rifle1', 'rifle2'], r: .8, g: 1.05, low: 80 }, agni: { s: ['shotgun'], r: .6, g: 1.1, low: 40 }
};
let RATE = 48000, broken = false; // set to the device's own rate when sound starts
function render(len, fn) { const n = len * RATE | 0, b = ac.createBuffer(1, n, RATE), d = b.getChannelData(0); let peak = 0; for (let i = 0; i < n; i++) { d[i] = fn(i / RATE, i); peak = Math.max(peak, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] = d[i] / (peak || 1) * Math.min(1, (n - i) / 300); return b; }
const lp = f => { let y = 0, z = 0; return (x, c = f) => { const a = 1 - Math.exp(-6.283 * c / RATE); y += a * (x - y); z += a * (y - z); return z; }; };
const N = () => Math.random() * 2 - 1, sin = (f, t) => Math.sin(6.2832 * f * t);
function gun(bright, decay, thump, crack = 1, len = .5) { const a = lp(bright), b = lp(700); return render(len, t => { const e = Math.exp(-t / decay), k = Math.exp(-t / .012); return a(N(), bright * (.25 + .75 * Math.exp(-t / (decay * .6)))) * e * 2.2 + b(N()) * Math.exp(-t / (decay * 2.4)) * 1.4 + Math.sin(6.28 * (thump * t + thump * .06 * (1 - Math.exp(-t / .03)))) * Math.exp(-t / (decay * .9)) * .9 + N() * k * .7 * crack; }); }
const click = (f, d, g = 1) => t => (sin(f, t) * .5 + sin(f * 2.7, t) * .3 + N() * .5) * Math.exp(-t / d) * g;
const seq = (...s) => { const f = s.map(([at, fr, d, g]) => [at, click(fr, d, g)]); return t => f.reduce((a, [at, fn]) => a + (t >= at ? fn(t - at) : 0), 0); };

// Sound is optional: if it cannot start, the game carries on without it.
export function initAudio() {
  if (broken) return;
  if (ac) { ac.resume?.().catch?.(() => {}); return; }
  try { setup(); } catch (e) { console.warn('No sound:', e); broken = true; ac = null; }
}
function setup() {
  ac = new (window.AudioContext || window.webkitAudioContext)(); RATE = ac.sampleRate;
  out = ac.createGain(); out.gain.value = vol; const cp = ac.createDynamicsCompressor(); cp.threshold.value = -14; cp.ratio.value = 5; out.connect(cp).connect(ac.destination);
  rev = ac.createConvolver(); const ir = ac.createBuffer(2, RATE * 1.1, RATE); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c), f = lp(3200); for (let i = 0; i < d.length; i++) { const t = i / RATE; d[i] = f(N()) * Math.exp(-t / .22) * (t < .018 ? t / .018 : 1) + ([.031, .054, .083].some(q => Math.abs(t - q - c * .004) < .0006) ? N() * .5 : 0); } } rev.buffer = ir; const rg = ac.createGain(); rg.gain.value = .5; rev.connect(rg).connect(out);
  buf.katta = gun(5200, .05, 150); buf.nagin = gun(3800, .1, 92, 1.3, .7); buf.toofan = gun(6400, .042, 170, .8, .4); buf.dhamaka = gun(2700, .14, 74, 1.4, .9); buf.bijli = gun(4600, .085, 112, 1.2, .6); buf.vajra = gun(4400, .072, 122, 1.1, .55); buf.garud = gun(3400, .19, 66, 1.6, 1.2);
  const sw = lp(1800); buf.khanjar = render(.22, t => sw(N(), 900 + 2600 * Math.sin(t / .22 * 3.1)) * Math.sin(t / .22 * 3.14));
  for (let i = 0; i < 4; i++) { const f = lp(620 + i * 90), g = lp(2600); buf['step' + i] = render(.13, t => f(N()) * Math.exp(-t / .022) * 2 + g(N()) * Math.exp(-t / .05) * .22 + sin(82 + i * 7, t) * Math.exp(-t / .028) * .7); }
  const ld = lp(500); buf.land = render(.25, t => ld(N()) * Math.exp(-t / .05) * 2 + sin(62, t) * Math.exp(-t / .07));
  buf.hit = render(.09, t => sin(1250, t) * Math.exp(-t / .016) + N() * .25 * Math.exp(-t / .006)); buf.head = render(.32, t => (sin(2350, t) + sin(3530, t) * .6 + sin(5210, t) * .3) * Math.exp(-t / .06) + N() * .3 * Math.exp(-t / .005)); buf.kill = render(.6, t => (sin(660, t) * (t < .09) + sin(990, t) * (t >= .09)) * Math.exp(-(t % .09 + (t >= .09 ? t - .09 : 0)) / .16) * .8);
  buf.hurt = render(.16, t => ld(N(), 900) * Math.exp(-t / .03) * 2 + sin(140, t) * Math.exp(-t / .04)); buf.dry = render(.05, click(1900, .006)); buf.die = render(.5, t => ld(N(), 400) * Math.exp(-t / .1) * 2 + sin(90 - t * 60, t) * Math.exp(-t / .16));
  buf.out = render(.3, seq([0, 900, .012, 1], [.05, 420, .03, .8])); buf.in = render(.4, seq([0, 620, .02, 1], [.03, 1500, .01, .6])); buf.rack = render(.4, seq([0, 1300, .014, .8], [.11, 800, .02, 1], [.12, 2100, .008, .6])); buf.equip = render(.25, seq([0, 700, .015, .5], [.07, 1500, .01, .5]));
  buf.buy = render(.3, seq([0, 880, .04, .4], [.07, 1320, .06, .5])); buf.no = render(.2, t => sin(170, t) * Math.exp(-t / .06)); buf.tick = render(.05, t => sin(1000, t) * Math.exp(-t / .01));
  const pf = lp(5000); buf.pop = render(.8, t => pf(N(), 6500 * Math.exp(-t * 5) + 300) * Math.exp(-t / .11) * 2 + sin(95, t) * Math.exp(-t / .08)); const sf = lp(1600); buf.smoke = render(1.4, t => sf(N(), 700 + 1600 * Math.exp(-t * 3)) * (Math.exp(-t / .45)) * Math.min(1, t * 40)); buf.bounce = render(.08, click(520, .012)); buf.dash = render(.4, t => sf(N(), 500 + 3000 * Math.exp(-((t - .09) ** 2) / .006)) * Math.sin(Math.min(1, t / .4) * 3.14)); buf.ring = render(2.4, t => sin(3900, t) * Math.exp(-t / .8) * .5);
  // dhol for the round start, a small bell for the win
  const dh = (f, d) => t => t < 0 ? 0 : Math.sin(6.28 * (f * t + f * .02 * (1 - Math.exp(-t / .02)))) * Math.exp(-t / d) + N() * Math.exp(-t / .006) * .3, lo = dh(74, .2), hi = dh(190, .07); buf.go = render(1.4, t => lo(t) + hi(t - .2) * .7 + hi(t - .3) * .7 + lo(t - .42) + hi(t - .62) * .7 + lo(t - .84) * 1.2); const bell = (f, at) => t => t < at ? 0 : (sin(f, t - at) + sin(f * 2.76, t - at) * .45 + sin(f * 5.4, t - at) * .2) * Math.exp(-(t - at) / .5); const b1 = bell(523, 0), b2 = bell(659, .14), b3 = bell(784, .28), l1 = bell(392, 0), l2 = bell(311, .2); buf.win = render(1.8, t => b1(t) + b2(t) + b3(t)); buf.lose = render(1.6, t => l1(t) + l2(t)); buf.beacon = render(2, t => (sin(220, t) + sin(330, t) * .6 + sin(441, t) * .4) * Math.min(1, t * 3) * Math.exp(-t / .8));
  // breaking, punching, drones
  const c1 = lp(1500), c2 = lp(3400), c3 = lp(420); const many = (n, len, fr, d) => { const h = Array.from({ length: n }, () => [Math.random() ** 1.6 * len, fr * (.7 + Math.random() * .8), .3 + Math.random() * .7]); return t => h.reduce((a, [at, f, g]) => a + (t >= at ? sin(f, t - at) * Math.exp(-(t - at) / d) * g : 0), 0); };
  const kn = many(9, .28, 420, .02), cl = many(12, .3, 1250, .035), gl = many(26, .5, 3600, .05), mt = many(7, .25, 640, .12); buf.wood = render(.6, t => c1(N()) * Math.exp(-t / .06) * 2 + kn(t) * .5 + c3(N()) * Math.exp(-t / .1)); buf.clay = render(.6, t => c2(N()) * Math.exp(-t / .035) * 1.2 + cl(t) * .4); buf.glass = render(.9, t => c2(N()) * Math.exp(-t / .03) + gl(t) * .22); buf.metal = render(1, t => c1(N()) * Math.exp(-t / .03) * 1.4 + mt(t) * .4 + c3(N()) * Math.exp(-t / .08)); buf.stone = render(.8, t => c3(N()) * Math.exp(-t / .16) * 2.6 + c1(N()) * Math.exp(-t / .07)); buf.sack = render(.4, t => c3(N()) * Math.exp(-t / .07) * 2 + c2(N()) * Math.exp(-t / .12) * .4); buf.cloth = render(.35, t => c2(N()) * Math.sin(Math.min(1, t / .3) * 3.14) * .8); buf.petal = render(.25, t => c2(N()) * Math.exp(-t / .06));
  buf.boom = render(1.7, t => c3(N(), 900 * Math.exp(-t * 4) + 90) * Math.exp(-t / .42) * 3 + sin(48 - t * 12, t) * Math.exp(-t / .3) * 1.2 + c2(N()) * Math.exp(-t / .03)); buf.thud = render(.22, t => c3(N()) * Math.exp(-t / .03) * 2.4 + sin(105, t) * Math.exp(-t / .035)); buf.coin = render(.8, t => { const u = t > .08 ? t - .08 : 0; return sin(1318, t) * Math.exp(-t / .05) + (t > .08 ? (sin(1975, u) + sin(3950, u) * .25) * Math.exp(-u / .22) : 0); });
  buf.buzz = render(1, t => (sin(186, t) + sin(372, t) * .6 + sin(558, t) * .5 + sin(1116, t) * .28 + sin(193, t) * .6) * (1 + .25 * sin(23, t))); buf.star = render(1.4, t => bell(784, 0)(t) + bell(988, .1)(t) + bell(1175, .2)(t) + bell(1568, .3)(t));
  for (const f of FILES) raw[f].then(b => b && ac && ac.decodeAudioData(b.slice(0))).then(b => { if (!b) return; const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .02) i++; rec[f] = { b, at: Math.max(0, i / b.sampleRate - .001) }; }).catch(() => {});
  const wl = lp(330); const w = ac.createBufferSource(), wb = render(6, t => wl(N(), 260 + 120 * sin(1 / 6, t)) * (1 + .4 * sin(1 / 3, t))); w.buffer = wb; w.loop = true; const wg = ac.createGain(); wg.gain.value = .035; w.connect(wg).connect(out); w.start();
}
export function setVolume(v) { vol = v; if (out) out.gain.value = v; }
export function listen(c, dir) { if (!ac) return; const l = ac.listener; if (l.positionX) { l.positionX.value = c.x; l.positionY.value = c.y; l.positionZ.value = c.z; l.forwardX.value = dir.x; l.forwardY.value = dir.y; l.forwardZ.value = dir.z; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; } else { l.setPosition(c.x, c.y, c.z); l.setOrientation(dir.x, dir.y, dir.z, 0, 1, 0); } }
// at: null for sounds in your own hands, or a position in the world
function voice(b, from, at, { gain = 1, rate = 1, wet = .25, ref = 5, delay = 0, len = 0 } = {}) {
  const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime + delay; s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; if (len) { g.gain.setValueAtTime(gain, t + len * .55); g.gain.exponentialRampToValueAtTime(.001, t + len); } s.connect(g); let end = g;
  if (at) { const p = ac.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.25; if (p.positionX) { p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; } else p.setPosition(at.x, at.y, at.z); g.connect(p); end = p; }
  end.connect(out); if (wet) { const w = ac.createGain(); w.gain.value = wet; end.connect(w).connect(rev); } s.start(t, from); if (len) s.stop(t + len + .02);
}
const ready = () => ac && ac.state === 'running';
export function play(name, at = null, o) { if (ready() && buf[name]) voice(buf[name], 0, at, o); }
export function shot(id, at, o = {}) {
  if (!ready()) return; const q = GUN[id], f = q && rec[q.s[Math.random() * q.s.length | 0]]; if (!f) { play(id, at, o); return; } const v = (o.gain ?? 1) * q.g, k = q.r * (.97 + Math.random() * .06);
  voice(f.b, f.at, at, { ...o, gain: v, rate: k, len: q.len || 0 }); if (q.also && rec[q.also]) voice(rec[q.also].b, rec[q.also].at, at, { ...o, gain: v * .5, rate: .7 }); if (q.low) voice(buf.thud, 0, at, { ...o, gain: v * .6, rate: q.low / 105, wet: 0 });
}
let foot = 0;
export function step(at, loud) { if (!ready()) return; foot = (foot + 1 + (Math.random() * 3 | 0)) % 8; const f = rec['step' + foot], rate = .94 + Math.random() * .12; if (!f) { play('step' + foot % 4, at, { gain: at ? loud * 1.25 : loud * .3, rate, wet: .1, ref: 4.2 }); return; } voice(f.b, f.at, at, { gain: at ? loud * 1.5 : loud * .5, rate, wet: .12, ref: 4.2 }); }
// Magazine out, then in. The second half lands when the reload finishes.
export function reload(part, at, gain = .6) { if (!ready()) return; const f = rec[part === 'out' ? 'magout' : 'magin']; if (f) voice(f.b, f.at, at, { gain, wet: .1, ref: 4 }); else play(part, at, { gain, ref: 4 }); }
// A drone's motor follows it around.
const hum = [];
export function drone(k, p) { if (!ready() || !buf.buzz) return; let h = hum[k]; if (!p) { if (h) h.g.gain.setTargetAtTime(0, ac.currentTime, .05); return; } if (!h) { const s = ac.createBufferSource(), g = ac.createGain(), n = ac.createPanner(); s.buffer = buf.buzz; s.loop = true; s.playbackRate.value = .9 + k * .08; g.gain.value = 0; n.panningModel = 'HRTF'; n.distanceModel = 'inverse'; n.refDistance = 3; n.rolloffFactor = 1.5; s.connect(g).connect(n).connect(out); s.start(); h = hum[k] = { g, n }; } h.g.gain.setTargetAtTime(.34, ac.currentTime, .1); if (h.n.positionX) { h.n.positionX.value = p.x; h.n.positionY.value = p.y; h.n.positionZ.value = p.z; } else h.n.setPosition(p.x, p.y, p.z); }

// Engines: one loop for what you drive, one for the loudest thing near you. rev: 0 idle to 1 flat out.
const motors = [];
const MOTOR = { auto: [62, .5, 26], bike: [38, .62, 13], scooter: [70, .34, 20], taxi: [46, .38, 24], jeep: [40, .5, 20], truck: [28, .68, 12], tractor: [24, .7, 8], boat: [44, .45, 17], heli: [30, .9, 11] };
export function motor(k, kind, at, rev = 0) {
  if (!ready()) return; let m = motors[k]; const q = MOTOR[kind]; if (!q) { if (m) m.g.gain.setTargetAtTime(0, ac.currentTime, .08); return; }
  if (!m) { const a = ac.createOscillator(), b = ac.createOscillator(), n = ac.createBufferSource(), ng = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(), trem = ac.createGain(), p = ac.createPanner(); a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0; const nb = ac.createBuffer(1, RATE, RATE), d = nb.getChannelData(0); for (let i = 0; i < RATE; i++) d[i] = N() * .6; n.buffer = nb; n.loop = true; ng.gain.value = .25; l.type = 'sawtooth'; lg.gain.value = .45; trem.gain.value = .6; l.connect(lg).connect(trem.gain); a.connect(f); b.connect(f); n.connect(ng).connect(f); f.connect(trem).connect(g); p.panningModel = 'HRTF'; p.refDistance = 7; p.rolloffFactor = 1.1; g.connect(p).connect(out); for (const s of [a, b, n, l]) s.start(); m = motors[k] = { a, b, f, g, l, ng, p }; }
  const t = ac.currentTime, h = q[0] * (1 + rev * 1.5); m.a.frequency.setTargetAtTime(h, t, .06); m.b.frequency.setTargetAtTime(h * .5, t, .06); m.f.frequency.setTargetAtTime((kind === 'heli' ? 260 : 380) + rev * 900, t, .08); m.l.frequency.setTargetAtTime(q[2] * (kind === 'heli' ? 1 : .6 + rev * 1.8), t, .06); m.g.gain.setTargetAtTime(q[1] * (.32 + .5 * rev) * (at ? 1.5 : .55), t, .08); const w = at || { x: ac.listener.positionX?.value || 0, y: ac.listener.positionY?.value || 0, z: ac.listener.positionZ?.value || 0 }; if (m.p.positionX) { m.p.positionX.value = w.x; m.p.positionY.value = w.y; m.p.positionZ.value = w.z; } else m.p.setPosition(w.x, w.y, w.z);
}
export function horn(kind, at) { if (!ready()) return; const deep = kind === 'truck' || kind === 'tractor', bell = kind === 'cart'; const key = bell ? 'bells' : deep ? 'horn2' : 'horn'; if (!buf[key]) buf[key] = bell ? render(1.1, t => [0, .16, .3, .5].reduce((a, q) => a + (t > q ? (sin(2100, t - q) + sin(3270, t - q) * .5) * Math.exp(-(t - q) / .12) : 0), 0)) : deep ? render(1.3, t => { const n = [220, 277, 330, 440, 330, 277][Math.min(5, t / .18 | 0)]; return (Math.sign(sin(n, t)) * .4 + sin(n * 2, t) * .3) * Math.min(1, (t % .18) * 60); }) : render(.35, t => (Math.sign(sin(415, t)) * .4 + Math.sign(sin(520, t)) * .4) * Math.min(1, t * 80)); play(key, at, { gain: .4, ref: 12 }); }
