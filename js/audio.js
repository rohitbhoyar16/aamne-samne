// Every sound is computed at load. The opponent's sounds are placed in 3D, so headphones help.
let ac, out, rev, vol = .8; const buf = {};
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
  const wl = lp(330); const w = ac.createBufferSource(), wb = render(6, t => wl(N(), 260 + 120 * sin(1 / 6, t)) * (1 + .4 * sin(1 / 3, t))); w.buffer = wb; w.loop = true; const wg = ac.createGain(); wg.gain.value = .035; w.connect(wg).connect(out); w.start();
}
export function setVolume(v) { vol = v; if (out) out.gain.value = v; }
export function listen(c, dir) { if (!ac) return; const l = ac.listener; if (l.positionX) { l.positionX.value = c.x; l.positionY.value = c.y; l.positionZ.value = c.z; l.forwardX.value = dir.x; l.forwardY.value = dir.y; l.forwardZ.value = dir.z; l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0; } else { l.setPosition(c.x, c.y, c.z); l.setOrientation(dir.x, dir.y, dir.z, 0, 1, 0); } }
// at: null for sounds in your own hands, or a position in the world
export function play(name, at = null, { gain = 1, rate = 1, wet = .25, ref = 5, delay = 0 } = {}) {
  if (!ac || !buf[name] || ac.state !== 'running') return;
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf[name]; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g); let end = g;
  if (at) { const p = ac.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = 1.25; if (p.positionX) { p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; } else p.setPosition(at.x, at.y, at.z); g.connect(p); end = p; }
  end.connect(out); if (wet) { const w = ac.createGain(); w.gain.value = wet; end.connect(w).connect(rev); } s.start(ac.currentTime + delay);
}
export const step = (at, loud) => play('step' + (Math.random() * 4 | 0), at, { gain: at ? loud * 1.25 : loud * .3, rate: .9 + Math.random() * .2, wet: .1, ref: 4.2 });
