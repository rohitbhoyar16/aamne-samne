// Everything drawn over the 3D view: HUD, buy menu, settings, scoreboard.
import { WEAPONS, SHOP, GEAR } from './config.js';
import { world } from './physics.js';
import { HALF } from './map.js';
import { touch } from './input.js';

export const $ = id => document.getElementById(id);
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const cache = new Map();
const text = (id, v) => { v = String(v); if (cache.get(id) !== v) { cache.set(id, v); $(id).textContent = v; } };

// ---- saved settings ----
const KEY = 'aamne-saamne';
export const set = Object.assign({ name: '', sens: .5, adsSens: 1, adsToggle: false, vol: .8, fov: 103, quality: touch ? 'low' : 'high', cc: '#7dffb0', cl: 6, cg: 3, ct: 2, dot: false, dyn: true, fps: false, to: 5, free: 0 }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch {} };

export const icons = {};
export const money = n => '₹' + n.toLocaleString('en-IN');

// ---- crosshair ----
let gapNow = -1;
export function crosshair(spreadPx, hide) {
  const c = $('cross'); c.style.opacity = hide ? 0 : 1; if (hide) return; const g = Math.round(set.cg + (set.dyn ? Math.min(60, spreadPx) : 0)); if (g === gapNow) return; gapNow = g; const [a, b, d, e] = c.children, t = set.ct, l = set.cl;
  c.style.setProperty('--c', set.cc); const p = (n, x, y, w, h) => { n.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`; };
  p(a, g, -t / 2, l, t); p(b, -g - l, -t / 2, l, t); p(d, -t / 2, g, t, l); p(e, -t / 2, -g - l, t, l); const u = c.children[4]; u.style.display = set.dot ? '' : 'none'; p(u, -t / 2, -t / 2, t, t); for (const n of [a, b, d, e]) n.style.display = l ? '' : 'none';
}
export const redrawCross = () => { gapNow = -1; };

// ---- HUD ----
let markT = 0, banT = 0;
export function marker(kind) { const m = $('mark'); m.className = kind; m.style.transition = 'none'; m.style.opacity = 1; clearTimeout(markT); markT = setTimeout(() => { m.style.transition = 'opacity .16s'; m.style.opacity = 0; }, kind === 'kill' ? 260 : 90); }
export function banner(a, b = '', ms = 2200, lose = false) { const n = $('banner'); n.firstElementChild.textContent = a; n.lastElementChild.textContent = b; n.className = 'on' + (lose ? ' lose' : ''); clearTimeout(banT); banT = setTimeout(() => n.className = lose ? 'lose' : '', ms); }
export function hurtFrom(angle) { const i = el('i'); i.style.transform = `rotate(${angle}rad)`; $('hurt').append(i); requestAnimationFrame(() => requestAnimationFrame(() => i.style.opacity = 0)); setTimeout(() => i.remove(), 750); }
export function feed(a, b, weapon, head, mine) { const d = el('div', {}, el('span', { className: mine ? 'us' : 'them', textContent: a }), icons[weapon] ? el('img', { src: icons[weapon], alt: WEAPONS[weapon].name }) : '', head ? el('b', { textContent: 'headshot' }) : '', el('span', { className: mine ? 'them' : 'us', textContent: b })); $('feed').append(d); setTimeout(() => d.remove(), 6000); }

const T = {};
export function buildTools() { $('tools').replaceChildren(...['smoke', 'flash', 'dash'].map(k => { const g = GEAR[k], n = el('i'); T[k] = { n, d: el('div', {}, el('b', { textContent: g.what }), g.key, n) }; return T[k].d; })); }
export function hud(m) {
  const f = m.me, w = f.w, a = f.ammo[f.cur], [x, y] = m.score(), t = m.left(), p = m.phase.p;
  text('sMe', x); text('sFoe', y); text('nMe', m.name); text('nFoe', m.foe.name); const s = Math.ceil(p === 'over' ? 0 : t); text('clock', p === 'wait' ? '–' : (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0')); $('clock').className = p === 'live' && t < 10 ? 'hot' : '';
  text('hp', Math.ceil(f.hp)); $('hpbar').style.width = f.hp + '%'; $('vitals').className = f.hp <= 30 ? 'low' : ''; text('arm', Math.ceil(f.armor)); text('gun', w.name); text('mag', a ? a.mag : '–'); text('res', a ? a.res : ''); $('mag').className = a && a.mag <= Math.max(1, w.mag * .2) ? 'dry' : '';
  for (const k in T) { const v = f.util[k]; if (T[k].v !== v) { T[k].v = v; T[k].n.textContent = v || ''; T[k].d.className = v ? '' : 'none'; } }
  text('cash', f.free ? '' : p === 'buy' ? money(f.money) + (touch ? '' : '   B to buy') : ''); const L = $('lamp'); L.hidden = !m.beacon; if (m.beacon) { const c = m.host ? m.cap : -m.cap; L.className = c < 0 ? 'them' : ''; L.lastElementChild.firstElementChild.style.width = Math.abs(c) * 100 + '%'; L.firstElementChild.textContent = c > .02 ? 'You are lighting the lamp' : c < -.02 ? m.foe.name + ' is lighting the lamp' : 'The lamp is lit. Stand by it to win'; }
}
export function board(m, show) { const b = $('board'); b.hidden = !show; if (show) b.replaceChildren(table(m)); }
export function table(m) { const row = (n, s, c) => el('tr', {}, ...[n, s.k, s.d, s.dmg, s.heads, c].map(v => el('td', { textContent: v }))), ping = m.net ? Math.round(m.net.rtt) + ' ms' : '–'; return el('table', {}, el('tr', {}, ...['', 'Kills', 'Deaths', 'Damage', 'Headshots', 'Ping'].map(v => el('th', { textContent: v }))), row(m.name, m.me.stats, ping), row(m.foe.name, m.foe.stats, ping)); }

// ---- minimap ----
let base = null; const W = 336, H = 216, SX = W / (HALF.x * 2), SZ = H / (HALF.z * 2);
function mapBase() { base = document.createElement('canvas'); base.width = W; base.height = H; const g = base.getContext('2d'); g.fillStyle = 'rgba(28,98,180,.55)'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(12,44,92,.75)'; g.fillRect((HALF.x - 7.5) * SX, (HALF.z - 5.5) * SZ, 15 * SX, 11 * SZ); for (const b of [...world.boxes].sort((a, c) => a.y1 - c.y1)) { if (b.y1 <= .05 || b.y1 > 13 || b.y0 > 1.2) continue; g.fillStyle = b.y1 > 2.55 ? '#fff6e6' : b.y1 > 1.45 ? '#ecc48c' : '#c89a63'; g.fillRect((b.x0 + HALF.x) * SX, (b.z0 + HALF.z) * SZ, (b.x1 - b.x0) * SX, (b.z1 - b.z0) * SZ); } }
let ping = null;
export function minimap(m, seen) {
  if (!base) mapBase(); const g = $('map').getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); const flip = m.side ? -1 : 1; g.translate(W / 2, H / 2); g.scale(flip, flip); g.translate(-W / 2, -H / 2); g.drawImage(base, 0, 0);
  const P = p => [(p.x + HALF.x) * SX, (p.z + HALF.z) * SZ]; if (m.beacon) { g.fillStyle = '#ffbe2e'; g.beginPath(); g.arc(W / 2, H / 2, 9, 0, 7); g.fill(); } for (const s of world.smokes) { g.fillStyle = 'rgba(240,71,143,.75)'; const [x, y] = P(s); g.beginPath(); g.arc(x, y, s.r * SX, 0, 7); g.fill(); }
  if (seen) ping = { ...m.foe.pos, t: performance.now() }; if (ping && m.foe.alive) { const o = 1 - (performance.now() - ping.t) / 1500; if (o > 0) { g.globalAlpha = o; g.fillStyle = '#ff3d22'; const [x, y] = P(ping); g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.globalAlpha = 1; } }
  const [x, y] = P(m.me.pos); g.translate(x, y); g.rotate(-m.me.yaw); g.fillStyle = 'rgba(140,200,255,.25)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 46, -2.47, -.67); g.fill(); g.fillStyle = m.me.alive ? '#1f7ae0' : '#777'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 8); g.lineTo(0, 4); g.lineTo(-8, 8); g.closePath(); g.fill(); g.stroke();
}
export const pingFoe = p => { ping = { ...p, t: performance.now() }; };

// ---- buy menu ----
const cards = {};
export function buildShop(onBuy) {
  const card = (id, n, name, tip, cost, img) => { const b = el('button', { onclick: () => onBuy(id) }, img ? el('img', { src: img, alt: '' }) : '', el('b', {}, name, n ? el('kbd', { textContent: n }) : ''), el('s', { textContent: money(cost) }), el('small', { textContent: tip })); cards[id] = b; return b; };
  const rack = SHOP.map((id, i) => card(id, i + 1, WEAPONS[id].name, WEAPONS[id].kind + '. ' + WEAPONS[id].tip, WEAPONS[id].cost, icons[id]));
  const ex = el('div', { id: 'extras' }, card('light', 7, GEAR.light.name, 'Adds 25', GEAR.light.cost), card('heavy', 8, GEAR.heavy.name, 'Adds 50', GEAR.heavy.cost), card('smoke', 'E', GEAR.smoke.name + ' (smoke)', GEAR.smoke.tip, GEAR.smoke.cost), card('flash', 'Q', GEAR.flash.name + ' (flash)', GEAR.flash.tip, GEAR.flash.cost)); $('rack').replaceChildren(...rack, ex);
}
export const shopKeys = { Digit1: 'nagin', Digit2: 'toofan', Digit3: 'dhamaka', Digit4: 'bijli', Digit5: 'vajra', Digit6: 'garud', Digit7: 'light', Digit8: 'heavy', KeyE: 'smoke', KeyQ: 'flash' };
export function shop(m) { const f = m.me; $('shopCash').textContent = f.free ? 'Everything free' : money(f.money); $('shopTime').textContent = Math.ceil(m.left()) + ' s left'; for (const id in cards) { const w = WEAPONS[id], g = GEAR[id], own = w ? f.guns[w.slot] === id : g.armor ? f.armor >= g.armor : f.util[id] >= g.max; const c = own ? 'own' : !f.free && f.money < f.price(id) ? 'poor' : ''; if (cards[id].className !== c) cards[id].className = c; } }

// ---- settings and controls ----
export function buildSettings(changed) {
  const range = (k, label, min, max, st, fmt = v => v, tip) => { const o = el('output', { textContent: fmt(set[k]) }), i = el('input', { type: 'range', id: 'o-' + k, min, max, step: st, value: set[k] }); i.oninput = () => { set[k] = +i.value; o.textContent = fmt(set[k]); redrawCross(); demo(); save(); changed(k); }; return el('label', { htmlFor: 'o-' + k }, label, o, i, tip ? el('small', { textContent: tip }) : ''); };
  const pick = (k, label, opts, dots) => { const r = el('div', { className: 'row' + (dots ? ' dots' : '') }, el('span', { textContent: label })), f = el('fieldset'); f.append(...opts.map(([v, t]) => { const b = el('button', { textContent: dots ? '' : t, ariaLabel: t, onclick: () => { set[k] = v; upd(); redrawCross(); demo(); save(); changed(k); } }); if (dots) b.style.background = v; b.v = v; return b; })); const upd = () => [...f.children].forEach(b => b.setAttribute('aria-pressed', b.v === set[k])); upd(); r.append(f); return r; };
  const d = el('div', { id: 'demo' }), demo = () => { const l = set.cl, g = set.cg, t = set.ct, s = (x, y, w, h) => `<i style="position:absolute;left:calc(50% + ${x}px);top:calc(50% + ${y}px);width:${w}px;height:${h}px;background:${set.cc};box-shadow:0 0 0 1px rgba(0,0,0,.55)"></i>`; d.innerHTML = (l ? s(g, -t / 2, l, t) + s(-g - l, -t / 2, l, t) + s(-t / 2, g, t, l) + s(-t / 2, -g - l, t, l) : '') + (set.dot ? s(-t / 2, -t / 2, t, t) : ''); }; if (!/^#[0-9a-f]{6}$/i.test(set.cc)) set.cc = '#7dffb0'; for (const k of ['cl', 'cg', 'ct']) set[k] = +set[k] || (k === 'ct' ? 2 : 0); demo();
  const yes = [[true, 'On'], [false, 'Off']];
  $('opts').replaceChildren(range('sens', touch ? 'Look speed' : 'Mouse sensitivity', .05, 2, .01, v => v.toFixed(2), touch ? '' : 'Same scale as Valorant, so your number from there feels the same here.'), range('adsSens', 'Sensitivity while aiming', .3, 1.5, .05, v => v.toFixed(2)), range('vol', 'Sound', 0, 1, .05, v => Math.round(v * 100) + '%'), range('fov', 'Field of view', 80, 110, 1, v => v + '°'), pick('quality', 'Graphics', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]), pick('adsToggle', 'Aim button', [[false, 'Hold'], [true, 'Press once']]), pick('cc', 'Crosshair colour', [['#7dffb0', 'Mint'], ['#ffffff', 'White'], ['#ffee3d', 'Yellow'], ['#ff4fa0', 'Pink'], ['#35e6ff', 'Cyan'], ['#ff3b22', 'Red']], true), d, range('cl', 'Crosshair length', 0, 16, 1), range('cg', 'Crosshair gap', 0, 12, 1), range('ct', 'Crosshair thickness', 1, 5, 1), pick('dot', 'Centre dot', yes), pick('dyn', 'Crosshair opens when you move or spray', yes), pick('fps', 'Show frame rate and ping', yes));
}
export function buildKeys() {
  const K = touch ? [['Move', 'Left thumb, anywhere'], ['Look', 'Right thumb, anywhere'], ['Shoot', 'Red button, slide to aim'], ['Walk quietly', 'Push the stick halfway'], ['Aim, jump, crouch', 'Right-hand buttons'], ['Smoke, flash, dash', 'Bottom centre'], ['Buy', 'Top right, before the round starts']] : [['Move', 'W A S D'], ['Look and shoot', 'Mouse, left click'], ['Aim down sights', 'Right click'], ['Jump', 'Space'], ['Crouch', 'C'], ['Walk quietly', 'Shift'], ['Reload', 'R'], ['Main gun, pistol, knife', '1  2  3 or wheel'], ['Buy menu', 'B'], ['Smoke', 'E'], ['Flash', 'Q'], ['Dash', 'F'], ['Scoreboard', 'Tab'], ['Pause', 'Esc']];
  $('keys').replaceChildren(...K.map(([a, b]) => el('div', {}, a, el('b', { textContent: b }))), el('p', { textContent: 'Stand still before you shoot: running makes bullets fly wide. Hold a rifle for more than a few shots and it climbs, so pull down. Running can be heard, walking cannot. In the last 32 seconds a lamp lights in the well, and standing by it for 5 seconds wins the round.' }));
}
export function report(m, killer, weapon, head) { const r = $('report'); r.replaceChildren(el('b', { textContent: `${killer} got you with the ${WEAPONS[weapon].name}${head ? ', headshot' : ''}` }), `You did ${Math.round(m.gave.dmg)} damage in ${m.gave.hits} ${m.gave.hits === 1 ? 'hit' : 'hits'}. ${killer} has ${Math.ceil(m.foe.hp)} health left.`); r.hidden = false; }
