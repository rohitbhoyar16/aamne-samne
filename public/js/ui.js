// Everything drawn over the 3D view: HUD, buy menu, settings, scoreboard.
import { WEAPONS, SHOP, GEAR, RULES } from './config.js';
import { world } from './physics.js';
import { SKINS } from './models.js';
import { OUTFITS } from './land/folk.js';
import { HALF } from './map.js';
import { touch, set, save } from './settings.js';
import { canBuzz } from './haptics.js';
import { league, level, GOALS, starsFor, stars, LEAGUES } from './progress.js';
export { set, save };

export const $ = id => document.getElementById(id);
export const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const cache = new Map();
const text = (id, v) => { v = String(v); if (cache.get(id) !== v) { cache.set(id, v); $(id).textContent = v; } };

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
export function pop(text, cls = '') { const d = el('div', { textContent: text, className: cls }); $('pops').append(d); setTimeout(() => d.remove(), 1900); }
export function feed(a, b, weapon, head, mine) { const d = el('div', {}, el('span', { className: mine ? 'us' : 'them', textContent: a }), icons[weapon] && weapon !== 'haath' ? el('img', { src: icons[weapon], alt: WEAPONS[weapon].name }) : '', head ? el('b', { textContent: 'headshot' }) : '', el('span', { className: mine ? 'them' : 'us', textContent: b })); $('feed').append(d); setTimeout(() => d.remove(), 6000); }

const T = {};
export function buildTools() { $('tools').replaceChildren(...['smoke', 'flash', 'dash'].map(k => { const g = GEAR[k], n = el('i'); T[k] = { n, d: el('div', {}, el('b', { textContent: g.what }), g.key, n) }; return T[k].d; })); }
let pipKey = '', mateKey = ''; export const freshHud = () => { cache.clear(); pipKey = mateKey = ''; gapNow = -1; $('mates').replaceChildren(); $('vitals').className = ''; $('hpbar').style.background = ''; $('mag').className = ''; };
export function hud(m) {
  const f = m.me, w = f.w, a = f.ammo[f.cur], [x, y] = m.score(), t = m.left(), p = m.phase.p, solo = m.all.length === 2;
  text('sMe', x); text('sFoe', y); text('nMe', solo ? m.me.name : 'Us'); text('nFoe', solo ? m.foes[0].name : 'Them'); const s = Math.ceil(p === 'over' ? 0 : t); text('clock', p === 'wait' ? '–' : (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0')); $('clock').className = p === 'live' && t < 10 ? 'hot' : '';
  const pk = solo ? '' : m.all.map(q => q.team + '' + +q.alive).join(); if (pk !== pipKey) { pipKey = pk; for (const [id, l] of [['pMe', [m.me, ...m.mates]], ['pFoe', m.foes]]) $(id).replaceChildren(...(solo ? [] : l.map(q => el('i', { className: q.alive ? '' : 'out' })))); }
  const mk = m.mates.map(q => q.name + (q.alive ? Math.ceil(q.hp / 5) : 'x')).join(); if (mk !== mateKey) { mateKey = mk; $('mates').replaceChildren(...m.mates.map(q => { const b = el('i'); b.style.width = (q.alive ? q.hp : 0) + '%'; return el('div', { className: q.alive ? '' : 'out' }, el('span', { textContent: q.name }), el('u', {}, b)); })); }
  text('hp', Math.ceil(f.hp)); $('hpbar').style.width = f.hp + '%'; $('vitals').className = f.hp <= 30 ? 'low' : ''; text('arm', Math.ceil(f.armor)); text('gun', w.name); text('mag', a ? a.mag : '–'); text('res', a ? a.res : ''); $('mag').className = a && a.mag <= Math.max(1, w.mag * .2) ? 'dry' : '';
  for (const k in T) { const v = f.util[k]; if (T[k].v !== v) { T[k].v = v; T[k].n.textContent = v || ''; T[k].d.className = v ? '' : 'none'; } }
  text('cash', f.free ? '' : money(f.money) + (p === 'buy' && !touch ? '   B to buy' : '')); const L = $('lamp'); L.hidden = !m.beacon; if (m.beacon) { const c = m.team ? -m.cap : m.cap; L.className = c < 0 ? 'them' : ''; L.lastElementChild.firstElementChild.style.width = Math.abs(c) * 100 + '%'; L.firstElementChild.textContent = c > .02 ? (solo ? 'You are' : 'Your team is') + ' lighting the lamp' : c < -.02 ? (solo ? m.foes[0].name + ' is' : 'The enemy is') + ' lighting the lamp' : 'The lamp is lit. Stand by it to win'; }
}
export function board(m, show) { const b = $('board'); b.hidden = !show; if (show) b.replaceChildren(table(m)); }
export function table(m) {
  const row = f => { const s = f.stats, ping = f === m.me || f.isBot || !m.hub ? (f.isBot ? 'bot' : '–') : m.host ? Math.round(m.hub.rtt(f.id)) + ' ms' : f.id === 0 ? Math.round(m.hub.rtt(0)) + ' ms' : '–'; return el('tr', { className: f.team === m.team ? 'us' : 'them' }, ...[f.name + (f === m.me ? ' (you)' : ''), s.k, s.d, Math.round(s.dmg), s.heads, s.drones, ping].map(v => el('td', { textContent: v }))); };
  return el('table', {}, el('tr', {}, ...['', 'Kills', 'Deaths', 'Damage', 'Heads', 'Drones', 'Ping'].map(v => el('th', { textContent: v }))), ...[...m.all].sort((a, b) => (a.team !== m.team) - (b.team !== m.team) || b.stats.k - a.stats.k).map(row));
}

// ---- minimap ----
let base = null; export const redrawMap = () => { base = null; };
 const W = 336, H = 216, SX = W / (HALF.x * 2), SZ = H / (HALF.z * 2);
function mapBase() { base = document.createElement('canvas'); base.width = W; base.height = H; const g = base.getContext('2d'); g.fillStyle = 'rgba(28,98,180,.55)'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(12,44,92,.75)'; g.fillRect((HALF.x - 7.5) * SX, (HALF.z - 5.5) * SZ, 15 * SX, 11 * SZ); for (const b of [...world.boxes].sort((a, c) => a.y1 - c.y1)) { if (b.off || b.y1 <= .05 || b.y1 > 13 || b.y0 > 1.2) continue; g.fillStyle = b.y1 > 2.55 ? '#fff6e6' : b.y1 > 1.45 ? '#ecc48c' : '#c89a63'; g.fillRect((b.x0 + HALF.x) * SX, (b.z0 + HALF.z) * SZ, (b.x1 - b.x0) * SX, (b.z1 - b.z0) * SZ); } }
const pings = new Map();
export function minimap(m, seen) {
  if (!base) mapBase(); const g = $('map').getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); const flip = m.side ? -1 : 1; g.translate(W / 2, H / 2); g.scale(flip, flip); g.translate(-W / 2, -H / 2); g.drawImage(base, 0, 0);
  const P = p => [(p.x + HALF.x) * SX, (p.z + HALF.z) * SZ]; if (m.beacon) { g.fillStyle = '#ffbe2e'; g.beginPath(); g.arc(W / 2, H / 2, 9, 0, 7); g.fill(); } for (const s of world.smokes) { g.fillStyle = 'rgba(240,71,143,.75)'; const [x, y] = P(s); g.beginPath(); g.arc(x, y, s.r * SX, 0, 7); g.fill(); }
  const now = performance.now(); for (const f of seen) pings.set(f.id, { ...f.pos, t: now });
  for (const f of m.foes) { const q = pings.get(f.id); if (!q || !f.alive) continue; const o = 1 - (now - q.t) / 1500; if (o <= 0) continue; g.globalAlpha = o; g.fillStyle = '#ff3d22'; const [x, y] = P(q); g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.globalAlpha = 1; }
  for (const d of m.flying()) { const [x, y] = P(d.p); g.fillStyle = '#ffbe2e'; g.fillRect(x - 5, y - 1.5, 10, 3); g.fillRect(x - 1.5, y - 5, 3, 10); }
  for (const f of m.mates) if (f.alive) { const [x, y] = P(f.pos); g.save(); g.translate(x, y); g.rotate(-f.yaw); g.fillStyle = '#7cc4ff'; g.strokeStyle = '#0b2b55'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -9); g.lineTo(7, 7); g.lineTo(-7, 7); g.closePath(); g.fill(); g.stroke(); g.restore(); }
  const [x, y] = P(m.me.pos); g.translate(x, y); g.rotate(-m.me.yaw); g.fillStyle = 'rgba(140,200,255,.25)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 46, -2.47, -.67); g.fill(); g.fillStyle = m.me.alive ? '#1f7ae0' : '#777'; g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -11); g.lineTo(8, 8); g.lineTo(0, 4); g.lineTo(-8, 8); g.closePath(); g.fill(); g.stroke();
}
export const pingFoe = f => { pings.set(f.id, { ...f.pos, t: performance.now() }); };
export const clearPings = () => pings.clear();

// ---- buy menu ----
const cards = {};
export function buildShop(onBuy) {
  const card = (id, n, name, tip, cost, img) => { const b = el('button', { onclick: () => onBuy(id) }, img ? el('img', { src: img, alt: '' }) : '', el('b', {}, name, n !== '' ? el('kbd', { textContent: n }) : ''), el('s', { textContent: money(cost) }), el('small', { textContent: tip })); cards[id] = b; return b; };
  const rack = SHOP.map((id, i) => card(id, (i + 1) % 10, WEAPONS[id].name, WEAPONS[id].kind + '. ' + WEAPONS[id].tip, WEAPONS[id].cost, icons[id]));
  const ex = el('div', { id: 'extras' }, card('light', 'Z', GEAR.light.name, 'Adds 25', GEAR.light.cost), card('heavy', 'X', GEAR.heavy.name, 'Adds 50', GEAR.heavy.cost), card('smoke', 'E', GEAR.smoke.name + ' (smoke)', GEAR.smoke.tip, GEAR.smoke.cost), card('flash', 'Q', GEAR.flash.name + ' (flash)', GEAR.flash.tip, GEAR.flash.cost)); $('rack').replaceChildren(...rack, ex);
}
export const shopKeys = { ...Object.fromEntries(SHOP.map((id, i) => ['Digit' + (i + 1) % 10, id])), KeyZ: 'light', KeyX: 'heavy', KeyE: 'smoke', KeyQ: 'flash' };
export function shop(m) { const f = m.me; $('shopCash').textContent = f.free ? 'Everything free' : money(f.money); $('shopTime').textContent = Math.ceil(m.left()) + ' s left'; for (const id in cards) { const w = WEAPONS[id], g = GEAR[id], own = w ? f.guns[w.slot] === id : g.armor ? f.armor >= g.armor : f.util[id] >= g.max; const c = own ? 'own' : !f.free && f.money < f.price(id) ? 'poor' : ''; if (cards[id].className !== c) cards[id].className = c; } }

// ---- settings and controls ----
export function buildSettings(changed) {
  const range = (k, label, min, max, st, fmt = v => v, tip) => { const o = el('output', { textContent: fmt(set[k]) }), i = el('input', { type: 'range', id: 'o-' + k, min, max, step: st, value: set[k] }); i.oninput = () => { set[k] = +i.value; o.textContent = fmt(set[k]); redrawCross(); demo(); save(); changed(k); }; return el('label', { htmlFor: 'o-' + k }, label, o, i, tip ? el('small', { textContent: tip }) : ''); };
  const yes = [[true, 'On'], [false, 'Off']];
  const pick = (k, label, opts, dots, tip) => { const r = el('div', { className: 'row' + (dots ? ' dots' : '') }, el('span', { textContent: label })), f = el('fieldset'); f.append(...opts.map(([v, t]) => { const b = el('button', { textContent: dots ? '' : t, ariaLabel: t, onclick: () => { set[k] = v; upd(); redrawCross(); demo(); save(); changed(k); } }); if (dots) b.style.background = v; b.v = v; return b; })); const upd = () => [...f.children].forEach(b => b.setAttribute('aria-pressed', b.v === set[k])); upd(); r.append(f); if (tip) r.append(el('small', { textContent: tip })); return r; };
  const d = el('div', { id: 'demo' }), demo = () => { const l = set.cl, g = set.cg, t = set.ct, s = (x, y, w, h) => `<i style="position:absolute;left:calc(50% + ${x}px);top:calc(50% + ${y}px);width:${w}px;height:${h}px;background:${set.cc};box-shadow:0 0 0 1px rgba(0,0,0,.55)"></i>`; d.innerHTML = (l ? s(g, -t / 2, l, t) + s(-g - l, -t / 2, l, t) + s(-t / 2, g, t, l) + s(-t / 2, -g - l, t, l) : '') + (set.dot ? s(-t / 2, -t / 2, t, t) : ''); }; if (!/^#[0-9a-f]{6}$/i.test(set.cc)) set.cc = '#7dffb0'; for (const k of ['cl', 'cg', 'ct']) set[k] = +set[k] || (k === 'ct' ? 2 : 0); demo();
  $('opts').replaceChildren(range('sens', touch ? 'Look speed' : 'Mouse sensitivity', .05, 2, .01, v => v.toFixed(2), touch ? '' : 'Same scale as Valorant, so your number from there feels the same here.'), range('adsSens', 'Sensitivity while aiming', .3, 1.5, .05, v => v.toFixed(2)), range('vol', 'Sound', 0, 1, .05, v => Math.round(v * 100) + '%'), range('voiceVol', 'Voices of other players', 0, 1, .05, v => Math.round(v * 100) + '%'), ...(touch ? [el('div', { className: 'row' }, el('span', { textContent: 'On-screen buttons' }), el('button', { textContent: 'Move and resize', onclick: () => changed('layout') }), el('small', { textContent: 'Put Shoot, Aim and the rest where your thumbs want them.' }))] : []), pick('vibe', 'Vibration', yes, false, canBuzz ? '' : 'Works on Android phones. iPhones and computers do not let websites vibrate.'), pick('shake', 'Screen shake', yes), range('fov', 'Field of view', 80, 110, 1, v => v + '°'), pick('quality', 'Graphics', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], false, 'High has the sharpest reflections, sunbeams and the thickest grass. Low is best for phones.'), pick(touch ? 'adsTap' : 'adsToggle', 'Aim button', [[false, 'Hold'], [true, touch ? 'Tap once' : 'Press once']]), pick('cc', 'Crosshair colour', [['#7dffb0', 'Mint'], ['#ffffff', 'White'], ['#ffee3d', 'Yellow'], ['#ff4fa0', 'Pink'], ['#35e6ff', 'Cyan'], ['#ff3b22', 'Red']], true), d, range('cl', 'Crosshair length', 0, 16, 1), range('cg', 'Crosshair gap', 0, 12, 1), range('ct', 'Crosshair thickness', 1, 5, 1), pick('dot', 'Centre dot', yes), pick('dyn', 'Crosshair opens when you move or spray', yes), pick('fps', 'Show frame rate and ping', yes));
}
export function buildKeys() {
  const K = touch ? [['Move', 'Left thumb, anywhere'], ['Look', 'Right thumb, anywhere'], ['Shoot', 'Red button, slide to aim'], ['Walk quietly', 'Push the stick halfway'], ['Aim, jump, crouch', 'Right-hand buttons'], ['Smoke, flash, swap gun', 'Bottom centre'], ['Dash, punch, reload', 'Around the red button'], ['Mic on or off, Team or All', 'Switches on the left'], ['Move the buttons', 'Menu, then Move the buttons'], ['Buy', 'Top right, before the round starts']] : [['Move', 'W A S D'], ['Look and shoot', 'Mouse, left click'], ['Aim down sights', 'Right click'], ['Jump', 'Space'], ['Crouch', 'C'], ['Walk quietly', 'Shift'], ['Reload', 'R'], ['Main gun, pistol, knife', '1  2  3 or wheel'], ['Buy menu', 'B'], ['Smoke', 'E'], ['Flash', 'Q'], ['Dash', 'F'], ['Punch', 'X'], ['Mic on or off', 'N'], ['Mic to team or all', 'M'], ['Talk only while held', 'V team, T all'], ['Scoreboard', 'Tab'], ['Pause', 'Esc']], I = touch ? [['Use, get in, get out', 'Use'], ['Map, and marks on it', 'Map'], ['First or third person', 'View'], ['Heal', 'Heal'], ['Sutli bomb', 'Bomb'], ['Helicopter up and down', 'Jump and Crouch'], ['Handbrake', 'Jump'], ['Horn', 'Punch, while driving']] : [['Use, talk, get in, get out', 'F'], ['Map, and marks on it', 'B or Tab'], ['First or third person', 'Y'], ['Heal', 'H'], ['Sutli bomb', 'G'], ['Drive or fly', 'W A S D'], ['Helicopter up and down', 'Space and C'], ['Handbrake', 'Space'], ['Horn', 'X, while driving'], ['Open the parachute', 'Space']];
  $('keys').replaceChildren(...K.map(([a, b]) => el('div', {}, a, el('b', { textContent: b }))), el('h3', { textContent: 'On the islands' }), ...I.map(([a, b]) => el('div', {}, a, el('b', { textContent: b }))), el('p', { textContent: `Stand still before you shoot: running makes bullets fly wide. Hold a rifle for more than a few shots and it climbs, so pull down. Running can be heard, walking cannot. In the last 32 seconds a lamp lights in the well, and standing by it for 5 seconds wins the round. Shoot down the drones for ${money(RULES.drone)} each. Almost everything breaks, and red drums and gas cylinders explode.` }));
}
export function report(m, by, weapon, head) { const r = $('report'), n = by && by !== m.me ? by.name : null; r.replaceChildren(el('b', { textContent: n ? (weapon === 'haath' ? `${n} got you` : `${n} got you with the ${WEAPONS[weapon].name}${head ? ', headshot' : ''}`) : 'You were caught in the blast' }), `You did ${Math.round(m.gave.dmg)} damage in ${m.gave.hits} ${m.gave.hits === 1 ? 'hit' : 'hits'}.` + (n && by.alive ? ` ${n} has ${Math.ceil(by.hp)} health left.` : '')); r.hidden = false; }

// ---- leagues, career, leaderboard ----
const SVG = 'http://www.w3.org/2000/svg', svg = (t, a, ...k) => { const e = document.createElementNS(SVG, t); for (const n in a) e.setAttribute(n, a[n]); e.append(...k); return e; };
export function badge(lp, size = 56) { // a shield in the league's metal, with a chevron for each division climbed
  const l = league(lp), n = l.i === 4 ? 3 : 3 - l.div.length + 1, s = svg('svg', { viewBox: '0 0 48 54', width: size, height: size * 1.125, role: 'img', 'aria-label': l.label }); s.append(svg('path', { d: 'M24 1 46 8v20c0 13-9 21-22 25C11 49 2 41 2 28V8z', fill: '#0c2c57' }), svg('path', { d: 'M24 5 42 10.800v17c0 10.600-7.200 17.300-18 21C13.200 45.100 6 38.400 6 27.800v-17z', fill: l.color }), svg('path', { d: 'M24 5v43.800C13.200 45.100 6 38.400 6 27.800v-17z', fill: '#000', opacity: .14 }));
  if (l.i === 4) s.append(svg('path', { d: 'm24 12 3.700 8.200 8.900.9-6.700 5.900 2 8.800L24 31.200l-7.900 4.600 2-8.800-6.700-5.900 8.900-.9z', fill: '#fff6e6' })); else for (let i = 0; i < n; i++) s.append(svg('path', { d: `M14 ${33 - i * 7.500} 24 ${27 - i * 7.500} 34 ${33 - i * 7.500}`, fill: 'none', stroke: '#0c2c57', 'stroke-width': 3.6, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' })); return s;
}
export const star = on => svg('svg', { viewBox: '0 0 24 24', class: on ? 'star on' : 'star' }, svg('path', { d: 'm12 2 3 6.700 7.300.700-5.500 4.900 1.600 7.200L12 17.800l-6.400 3.700 1.600-7.200L1.700 9.400 9 8.700z' }));
const bar = (a, b) => { const i = el('i'); i.style.width = Math.min(100, a / b * 100) + '%'; return el('div', { className: 'bar' }, i); };
export function profile(p) { const l = league(p.lp), v = level(p.xp); $('card').replaceChildren(badge(p.lp, 50), el('div', {}, el('b', { textContent: l.label }), el('span', { textContent: `Level ${v.n} · ${stars(p)} ${stars(p) === 1 ? 'star' : 'stars'}` }), bar(v.into, v.need))); }
export function career(p, signed) {
  const l = league(p.lp), v = level(p.xp), n = x => Math.round(x).toLocaleString('en-IN'), next = l.need ? `${l.into} of ${l.need} points to ${league(p.lp - l.into + 100).label}` : `${n(p.lp)} league points`;
  const facts = [['Kills', n(p.kills)], ['Kills per death', (p.kills / Math.max(1, p.deaths)).toFixed(2)], ['Headshots', p.kills ? Math.round(p.heads / p.kills * 100) + '%' : '0%'], ['Matches', n(p.matches)], ['Won', p.matches ? Math.round(p.wins / p.matches * 100) + '%' : '0%'], ['Best winning run', n(p.best)]];
  $('careerBody').replaceChildren(
    el('div', { className: 'rank' }, badge(p.lp, 104), el('div', {}, el('h3', { textContent: l.label }), el('p', { textContent: `${l.en} league. ${next}.` }), bar(l.need ? l.into : 1, l.need || 1), el('h3', { textContent: `Level ${v.n}` }), el('p', { textContent: `${n(v.into)} of ${n(v.need)} XP to level ${v.n + 1}` }), bar(v.into, v.need))),
    el('div', { className: 'facts' }, ...facts.map(([a, b]) => el('div', {}, el('b', { textContent: b }), a))),
    el('h3', { textContent: 'Career stars' }), el('div', { className: 'goals' }, ...GOALS.map(g => { const s = starsFor(p, g), to = g.at[Math.min(2, s)], have = p[g.id] || 0; return el('div', {}, el('span', {}, el('b', { textContent: g.name }), el('small', { textContent: g.what })), el('span', { className: 'stars' }, star(s > 0), star(s > 1), star(s > 2)), bar(have, to), el('small', { textContent: s === 3 ? n(have) : `${n(have)} of ${n(to)}` })); })),
    el('h3', { textContent: 'Leagues' }), el('div', { className: 'ladder' }, ...LEAGUES.map((q, i) => el('div', { className: i === l.i ? 'here' : '' }, badge(i * 300 + (i < 4 ? 200 : 0), 40), el('b', { textContent: q.name }), el('small', { textContent: q.en })))),
    el('p', { textContent: 'League points come from Play now. Everything else earns XP and stars.' }));
}
export function ranks(data, tab, tag) {
  const v = { league: r => league(r.lp).label, kills: r => r.k.toLocaleString('en-IN'), xp: r => 'Level ' + level(r.xp).n }[tab], rows = data[tab];
  $('boardBody').replaceChildren(rows.length ? el('table', {}, el('tr', {}, ...['', 'Player', { league: 'League', kills: 'Kills', xp: 'Level' }[tab], 'Won'].map(t => el('th', { textContent: t }))), ...rows.map((r, i) => el('tr', { className: r.t === tag ? 'me' : '' }, el('td', { textContent: i + 1 }), el('td', {}, badge(r.lp, 24), r.n), el('td', { textContent: tab === 'league' ? `${v(r)}, ${r.lp}` : v(r) }), el('td', { textContent: r.w })))) : el('p', { textContent: 'Nobody is on the board yet. Sign in, finish a match and the top spot is yours.' }));
}
export function gains(g) { const n = $('gain'); n.replaceChildren(); if (!g) return; n.append(el('b', { textContent: `+${g.xp} XP` })); if (g.lp) n.append(el('b', { className: g.lp < 0 ? 'minus' : '', textContent: `${g.lp > 0 ? '+' : '−'}${Math.abs(g.lp)} league points` })); if (g.level) n.append(el('span', { textContent: `Level ${g.level} reached` })); if (g.up) n.append(el('span', { textContent: `Promoted to ${g.up}` })); if (g.down) n.append(el('span', { textContent: `Down to ${g.down}` })); for (const s of g.stars) n.append(el('span', { className: 'won' }, star(true), `${s.name}: ${s.at.toLocaleString('en-IN')} ${s.what.toLowerCase()}`)); }

// ---- the room before a team match ----
export function lobby(hub, st, host, on) {
  const people = [...hub.people.values()], size = st.rules.size;
  for (const t of [0, 1]) { const l = people.filter(p => p.team === t), mine = hub.people.get(hub.id)?.team === t; $('team' + t).replaceChildren(el('h3', { textContent: `${t ? 'Red' : 'Blue'} ${st.rules.mode === 'battle' ? 'squad' : 'team'}` }), ...l.map(p => el('div', { className: 'seat' }, badge(p.lg, 26), el('span', { textContent: p.name + (p.id === hub.id ? ' (you)' : '') }), p.id === 0 ? el('em', { textContent: 'host' }) : '')), ...Array.from({ length: Math.max(0, size - l.length) }, () => el('div', { className: 'seat bot', textContent: 'Bot' })), !mine && l.length < size ? el('button', { textContent: 'Join this team', onclick: () => on.move(t) }) : ''); }
  $('sizes').querySelectorAll('button').forEach(b => { b.disabled = !host; b.setAttribute('aria-pressed', +b.dataset.v === size); }); $('bStart').hidden = !host; $('bStart').textContent = people.length === 1 ? 'Start with bots' : 'Start the match'; $('roomSay').textContent = host ? (people.length === 1 ? 'Send the link. Friends appear here as they join, and bots fill any empty places.' : `${people.length} players here. Start when everyone is ready.`) : 'You are in. The host starts the match.'; const bt = st.rules.mode === 'battle'; $('roomRules').textContent = bt ? 'Blue and Red are two squads in the same battleground. Bots make up the rest.' : `First to ${st.rules.to}${st.rules.free ? ', all guns free' : ''}`; $('modes').querySelectorAll('button').forEach(b => { b.disabled = !host; b.setAttribute('aria-pressed', (b.dataset.m === 'battle') === bt); }); $('isleRow').hidden = !bt; $('isleSel').disabled = !host; $('isleSel').value = st.rules.isle ?? -1;
}

// ---- outfits and gun skins ----
export const canWear = (o, p) => level(p.xp).n >= o.lv || !!o.story && (p.story || 0) >= o.story;
export const pics = {};
export function locker(p, pick) {
  const card = (kind, id, o) => { const ok = canWear(o, p), b = el('button', { disabled: !ok, onclick: () => pick(kind, id) }, pics[kind + id] ? el('img', { src: pics[kind + id], alt: '' }) : '', el('b', { textContent: o.name }), ok ? '' : el('small', { textContent: o.story ? `Level ${o.lv} or chapter ${o.story}` : `Level ${o.lv}` })); b.setAttribute('aria-pressed', set[kind === 'fit' ? 'fit' : 'gs'] === id); return b; };
  $('fits').replaceChildren(...Object.entries(OUTFITS).map(([id, o]) => card('fit', id, o))); $('skins').replaceChildren(...Object.entries(SKINS).map(([id, o]) => card('gun', id, o)));
}
export function tales(list, done, cast, play) {
  $('taleList').replaceChildren(...list.map((t, i) => { const b = el('button', { className: i < done ? 'done' : i === done ? 'now' : '', disabled: i > done, onclick: () => play(i) }, el('i', { textContent: i + 1 }), el('span', {}, el('b', { textContent: i > done ? 'Locked' : t.name }), el('small', { textContent: i > done ? t.isle : `${t.isle}. ${t.about}` }))); return b; }));
  $('bTale').hidden = done >= list.length; $('bTale').textContent = done ? `Play chapter ${done + 1}` : 'Start the story'; $('bRoam').className = done >= list.length ? 'big' : '';
}
export function islands(list, now, pick) { $('isles').replaceChildren(el('button', { className: 'any', onclick: () => pick(-1) }, el('b', { textContent: 'Surprise me' }), el('small', { textContent: 'A different island each time' })), ...list.map(i => el('button', { onclick: () => pick(i.k) }, el('b', { textContent: i.name }), el('small', { textContent: i.about })))); [...$('isles').children].forEach((b, n) => b.setAttribute('aria-pressed', (n ? list[n - 1].k : -1) === now)); }
export function battleTable(m) { const row = f => el('tr', { className: f.team === m.me.team ? 'us' : 'them' }, ...[f.name + (f === m.me ? ' (you)' : ''), f.stats.k, f.alive ? 'Alive' : 'Down'].map(v => el('td', { textContent: v }))); const l = [...m.all].sort((a, b) => (b.team === m.me.team) - (a.team === m.me.team) || b.stats.k - a.stats.k).slice(0, 9); return el('table', {}, el('tr', {}, ...['', 'Kills', ''].map(v => el('th', { textContent: v }))), ...l.map(row)); }
