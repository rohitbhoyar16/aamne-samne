// Starts the game, runs the loop and moves between menu, room and match.
import * as THREE from '../lib/three.module.min.js';
import { TUNE, WEAPONS, RULES, BOT_NAMES, clamp, lerp, ease, wrap, dronePos } from './config.js';
import { world, sees, ray } from './physics.js';
import { buildMap, SUN, HALF, SKYU, POOL, mirrors, wetT } from './map.js';
import { Post } from './post.js';
import { bakeSurfaces } from './surface.js';
import { skyLight } from './sky.js';
import { FAINT } from './mirror.js';
import { dress } from './dress.js';
import { buildGuns, gunMesh, guns, Body, SKINS } from './models.js';
import { Effects } from './fx.js';
import { Hands } from './view.js';
import { Input } from './input.js';
import { Match } from './match.js';
import { LEVELS } from './bot.js';
import { Voice, canTalk } from './voice.js';
import { touch } from './settings.js';
import { buzz } from './haptics.js';
import { level } from './progress.js';
import * as acct from './account.js';
import * as snd from './audio.js';
import * as net from './net.js';
import * as ui from './ui.js';
import { Battle, LANDS } from './land/battle.js';
import { Story, TALES, CAST } from './land/story.js';
import { OUTFITS } from './land/folk.js';
import { paintBig, bigReady } from './land/atlas.js';
import { layout, setupLayout, openEditor, closeEditor, place } from './layout.js';
const { $, set, save, el } = ui;

const no3d = () => { $('load').querySelector('p').textContent = 'This browser cannot show 3D graphics. Try Chrome, Edge or Safari, or turn on hardware acceleration in its settings.'; };
const canvas = $('view'); let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); } catch (e) { no3d(); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.autoClear = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const post = new Post(renderer); const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(TUNE.fov, 1, .05, 700), pools = { foe: [], mate: [] }, bodies = new Map();
let map, extras, fx, hands, sun, input, match = null, hub = null, voice = null, paused = false, scale = 1, waiting = null, room = null, last0 = null;

function build() {
  bakeSurfaces(renderer, set.quality); map = buildMap(scene); extras = dress(scene, HALF, POOL); cam.layers.enable(FAINT);
  scene.add(new THREE.HemisphereLight(0xbcd6f6, 0xe0a070, .62)); sun = new THREE.DirectionalLight(0xffdcab, 4.3); sun.position.copy(SUN); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 36, bottom: -36, near: 1, far: 140 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .045; scene.add(sun);
  canvas.addEventListener('webglcontextrestored', () => setTimeout(() => { const e = skyLight(renderer, SKYU, 0xa87852); scene.environment = e; hands.scene.environment = e; if (match?.land) { match.land.lit = null; match.land.mood(match.land.dusk ? 'dusk' : 'day'); } stale(); }, 60)); // some phones drop the picture when you switch apps
  const env = skyLight(renderer, SKYU, 0xa87852); scene.environment = env; scene.environmentIntensity = .62;
  buildGuns(); hands = new Hands(env); fx = new Effects(scene); icons(); ui.buildTools(); ui.buildShop(buy); ui.buildSettings(applySetting); ui.buildKeys(); quality(); resize();
}
function icons() { // side views of each gun for the buy menu
  const s = new THREE.Scene(), w = 480, h = 170; s.add(new THREE.HemisphereLight(0xffffff, 0xb08a66, 2.6)); const l = new THREE.DirectionalLight(0xffffff, 3); l.position.set(2, 3, 1); s.add(l); renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.setClearColor(0, 0);
  for (const id of Object.keys(guns)) { const g = gunMesh(id); g.geometry.computeBoundingBox(); const b = g.geometry.boundingBox, c = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 5), dz = b.max.z - b.min.z, dy = b.max.y - b.min.y, k = Math.max(dz / w, dy / h) * .54; c.left = -w * k; c.right = w * k; c.top = h * k; c.bottom = -h * k; c.updateProjectionMatrix(); const cy = (b.max.y + b.min.y) / 2, cz = (b.max.z + b.min.z) / 2; c.position.set(2, cy, cz); c.lookAt(0, cy, cz); s.add(g); renderer.clear(); renderer.render(s, c); ui.icons[id] = canvas.toDataURL(); s.remove(g); } renderer.setClearColor(0, 1);
}
function quality() { post.quality(set.quality); if (rigged) bakeSurfaces(renderer, set.quality); rigged = true; if (match?.roam) { match.land.quality(set.quality); match.tier = set.quality; renderer.shadowMap.autoUpdate = !!match.land.q.shadow; scale = 1; resize(); return; } const q = set.quality, n = q === 'high' ? 4096 : q === 'medium' ? 2048 : 1536; if (sun.shadow.mapSize.x !== n) { sun.shadow.mapSize.set(n, n); sun.shadow.map?.dispose(); sun.shadow.map = null; } renderer.shadowMap.autoUpdate = q === 'high'; renderer.shadowMap.needsUpdate = true; scale = 1; resize(); }
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(post.ratio(w, h, Math.min(devicePixelRatio || 1, set.quality === 'high' ? 2 : set.quality === 'medium' ? 1.25 : 1)) * scale); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (hands) { hands.cam.aspect = w / h; hands.cam.updateProjectionMatrix(); } match?.resize?.(); $('turn').hidden = !(touch && (match || layout.editing) && h > w); place(); }
addEventListener('resize', resize);
// One picture of the square: reflections first, then the world, then the light and the film grade
const DIR = SUN.clone().normalize(), fr = new THREE.Frustum(), fm = new THREE.Matrix4(), pit = new THREE.Box3(new THREE.Vector3(-5.2, POOL - .05, -3.2), new THREE.Vector3(5.2, POOL + .05, 3.2)); let shots = 0, rigged = false;
function shoot(show, dt) {
  const q = set.quality, t = performance.now() / 1000; wetT.value = t % 3000; shots++; extras.update(t);
  if (q === 'low' || !post.ok) { mirrors.lane.free(); mirrors.pool.free(); } else { cam.updateMatrixWorld(); fr.setFromProjectionMatrix(fm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const k = q === 'high' ? .6 : .38, w = canvas.width * k, h = canvas.height * k; for (const m of [mirrors.lane, mirrors.pool]) m.size(w, h, 0); const see = fr.intersectsBox(pit); if (q === 'high' || shots % 2 || !see) mirrors.lane.draw(renderer, scene, cam, [map.pool], .012); if (see && (q === 'high' || !(shots % 2) || !mirrors.pool.on.value)) mirrors.pool.draw(renderer, scene, cam, [map.pool], .004); }
  post.toward('arena', dt); post.draw(scene, cam, show ? hands : null, { sun, dir: DIR, reach: 62, dens: .023, base: .5, fall: .09, ray: 1, t });
}
function applySetting(k) { if (k === 'layout') { moveButtons(); return; } if (k === 'quality') { set.own = set.quality; save(); quality(); } if (k === 'vol') snd.setVolume(set.vol); if (k === 'voiceVol') voice?.volume(set.voiceVol); }

// ---- what the match reports back ----
const eyeOf = f => ({ x: f.pos.x, y: f.pos.y + 1, z: f.pos.z }), tmp = new THREE.Vector3(), dir = new THREE.Vector3(), near = f => Math.hypot(f.pos.x - match.me.pos.x, f.pos.z - match.me.pos.z);
let blind = 0, blindMax = 1, shake = 0, dip = 0, deadT = 0, nearCd = 0, killer = null, spec = null, lowT = 0, lastLamp = false, beep = 0;
const kick = v => { if (set.shake) shake = Math.min(1.2, shake + v); }, stale = () => { if (!renderer.shadowMap.autoUpdate) renderer.shadowMap.needsUpdate = true; };
const ripple = p => { const m = match.me.pos, d = Math.hypot(p.x - m.x, p.z - m.z); return Math.max(0, 1 - d / 14); };
function theirShot(f, id, ends) {
  const w = WEAPONS[id], b = bodies.get(f.id), o = f.eye(); if (b) { b.kick = 1; if (w.melee) b.jab = 1; b.muzzle(tmp); } else tmp.set(o.x, o.y, o.z); if (w.melee) { snd.play('khanjar', eyeOf(f), { gain: .5 }); return; }
  snd.shot(id, eyeOf(f), { gain: 1.5, wet: .45, ref: 9 }); fx.muzzle(tmp, w.pellets || w.scope ? .9 : .55); if (f.team !== match.team) { ui.pingFoe(f); whizz(o, ends[0]); } ends.forEach((e, i) => { if (i < 5) fx.tracer(tmp, e); });
}
const hooks = {
  phase(p, was) {
    const m = match, [a, b] = m.score(), to = m.rules.to; fx.beacon.visible = false; $('report').hidden = true; map.gates.visible = p.p === 'buy'; $('over').hidden = true;
    if (p.p === 'buy') { if (was.p === 'over' || was.p === 'wait') { m.booked = false; $('feed').replaceChildren(); ui.clearPings(); } deadT = 0; spec = null; blind = 0; input.ads = false; input.tc = false; lastLamp = false; for (const q of bodies.values()) q.fall = 0; ui.banner(`Round ${p.r}`, a === to - 1 || b === to - 1 ? 'Match point' : touch ? 'Tap Buy to get a gun' : 'Press B to buy a gun', 2600); snd.play('tick', null, { gain: .5 }); }
    else if (p.p === 'live') { openShop(false); ui.banner('Go', '', 900); snd.play('go', null, { gain: .55, wet: .4 }); buzz('go'); }
    else if (p.p === 'end') { const w = p.win === null ? null : p.win === m.team, solo = m.all.length === 2, them = solo ? m.foes[0].name : 'The enemy team', why = { kill: w ? (solo ? `${them} is down` : 'Enemy team wiped out') : solo ? `${them} took it` : 'Your team was wiped out', beacon: w ? 'The lamp was lit for you' : `${them} lit the lamp`, time: w === null ? 'Time ran out, health was equal' : w ? 'Time ran out with more health on your side' : 'Time ran out with more health on theirs' }[p.why]; ui.banner(w === null ? 'Draw' : w ? 'Round won' : 'Round lost', w === null && p.why === 'kill' ? 'Everyone went down together' : why, 3600, !w); snd.play(w ? 'win' : 'lose', null, { gain: .4, delay: .25 }); if (w) buzz('win'); }
    else if (p.p === 'over') finish();
  },
  restored() { stale(); },
  fired(f, id, r, mine) {
    const w = WEAPONS[id]; if (mine) { if (id === 'haath') hands.hit(); else hands.fire(w); if (w.melee) snd.play('khanjar', null, { gain: .3, rate: id === 'haath' ? .8 : 1 }); else { snd.shot(id, null, { gain: .62, wet: .22 }); for (const b of match.bots) if (b.team !== match.team) b.hear(f.pos, true); } if (r.hits.size && w.melee) snd.play('thud', null, { gain: .8 }); buzz(id); kick(w.rec ? w.rec[0] * .05 : .08); hands.tip(cam, tmp); if (!w.melee) for (const e of r.ends.slice(0, 5)) fx.tracer(tmp, e); }
    else theirShot(f, id, r.ends);
    for (const h of r.walls) if (!w.melee) fx.impact(h); else { fx.puff(h.p, h.n, 0xe9dcc4, 5, 1.8); snd.play('thud', h.p, { gain: .7 }); buzz('smash'); } for (const h of r.hits.values()) if (h.at) fx.blood(h.at, h.head);
  },
  foeFired(f, id, ends) { theirShot(f, id, ends); const o = f.eye(); if (!WEAPONS[id].melee) for (const e of ends) { const x = e.x - o.x, y = e.y - o.y, z = e.z - o.z, l = Math.hypot(x, y, z) || 1, h = ray(o, { x: x / l, y: y / l, z: z / l }, l + .2); if (h) fx.impact(h); } },
  marker(h) { ui.marker(h.head ? 'head' : 'body'); snd.play(h.head ? 'head' : 'hit', null, { gain: h.head ? .5 : .38, wet: 0 }); buzz('hit'); },
  hurt(d, by) { const m = match.me, p = by && by !== m ? by.pos : { x: m.pos.x, z: m.pos.z - 1 }; ui.hurtFrom(-wrap(Math.atan2(-(p.x - m.pos.x), -(p.z - m.pos.z)) - m.yaw)); snd.play('hurt', null, { gain: .55, wet: 0 }); kick(.35); lowT = 1; buzz('hurt'); },
  killed(v, by, id, head) {
    const m = match; ui.feed(by && by !== v ? by.name : 'Blast', v.name, id, head, v.team !== m.team); if (v === m.me) { snd.play('die', null, { gain: .6 }); buzz('die'); deadT = .001; killer = by && by !== v ? by : null; openShop(false); setTimeout(() => { if (match === m && !m.me.alive) ui.report(m, by, id, head); }, 500); }
    else { snd.play('die', eyeOf(v), { gain: 1 }); if (by === m.me && v.team !== m.team) { ui.marker('kill'); snd.play('kill', null, { gain: .45, wet: 0 }); buzz('smash'); ui.pop(m.rules.free ? (head ? 'Headshot kill' : 'Kill') : `${head ? 'Headshot kill' : 'Kill'} +${ui.money(RULES.kill)}`); } } if (spec === v) spec = null;
  },
  blinded(s) { blind = Math.max(blind, s); blindMax = Math.max(.6, blind); buzz('flash'); if (s > .8) snd.play('ring', null, { gain: .18, wet: 0 }); },
  threw(mine) { if (mine) { snd.play('dash', null, { gain: .25, rate: 1.5 }); buzz('dash'); } },
  foeStep(f, v) { snd.step({ ...f.pos }, clamp(v / 5.5, .5, 1.2) * (f.team === match.team ? .5 : 1)); },
  foeSound(f, n, g) { const p = eyeOf(f); g = clamp(g, 0, 1.5); if (n === 'out' || n === 'in') snd.reload(n, p, g); else if (['land', 'dash', 'equip'].includes(n)) snd.play(n, p, { gain: g, ref: 4 }); },
  dented(o) { const b = o.box; if (['wood', 'metal', 'glass', 'clay'].includes(o.kind)) snd.play(o.kind, { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2 }, { gain: .3, rate: 1.5, wet: 0 }); },
  broke(o, push) { const b = o.box, p = { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2 }; fx.shatter(o, push); snd.play(o.kind, p, { gain: 1.1, rate: .9 + Math.random() * .2, ref: 6 }); const r = ripple(p); if (r > .3) { kick(r * .25); buzz('smash', r); } stale(); },
  boom(p) { fx.boom(p); snd.play('boom', p, { gain: 2, ref: 9, wet: .5 }); const r = ripple(p); kick(r * 1.2); if (r > .1) buzz('boom', Math.max(.4, r)); },
  crashed(p, by) { if (p) { fx.boom(p, .5); fx.shatter({ id: -1, kind: 'metal', box: { x0: p.x - .4, x1: p.x + .4, y0: p.y - .4, y1: p.y + .1, z0: p.z - .4, z1: p.z + .4 }, tones: [[.95, .93, .88], [.17, .18, .2], [.8, .62, .3]] }); snd.play('metal', p, { gain: 1.3, ref: 9 }); } if (by === match.me) { ui.pop(match.rules.free ? 'Drone down' : `Drone down +${ui.money(RULES.drone)}`); snd.play('coin', null, { gain: .5, wet: .1 }); buzz('coin'); } else if (by) ui.pop(`${by.name} took a drone`, 'dim'); },
  wants(f) { if (!$('over').hidden && f) $('overNote').textContent = `${f.name} is ready to play again.`; },
  voice(t, d, from) { heard(t, d, from); },
  room(d) { hub.on.event = pre; hub.on.state = null; stop(); pre('lb', d, 0); } // the host took everyone back to the room
};
function whizz(o, e) { if (!e) return; const c = match.me.eye(), x = e.x - o.x, y = e.y - o.y, z = e.z - o.z, l = Math.hypot(x, y, z) || 1, t = clamp(((c.x - o.x) * x + (c.y - o.y) * y + (c.z - o.z) * z) / l, 0, l), d = Math.hypot(o.x + x / l * t - c.x, o.y + y / l * t - c.y, o.z + z / l * t - c.z); if (d < 1.3 && nearCd <= 0) { nearCd = .12; snd.play('khanjar', null, { gain: .16, rate: 2.1, wet: 0 }); } }

// ---- match lifecycle ----
const SHEETS = ['shop', 'pause', 'over', 'settings', 'how', 'career', 'ranks', 'drop', 'tales', 'locker'], open = id => !$(id).hidden;
function start(o) {
  if (match) stop(); last0 = o; labels(false); hands.dress(okSkin(set.gs)); const skins = new Map(o.roster.map(r => [r.id, okSkin(r.gs)])); match = new Match({ ...o, hub: o.online ? hub : null, ui: hooks, fx }); const m = match, me = m.me; if (hub) hub.local = new Set(m.host ? m.bots.map(b => b.id) : []);
  me.on = { step: v => { snd.step(null, clamp(v / 5.5, .5, 1.1)); buzz('step'); if (set.shake) dip = 1; m.say('st', { v: +v.toFixed(1) }); for (const b of m.bots) if (b.team !== m.team && near(b) < 13) b.hear(me.pos); }, land: () => { snd.play('land', null, { gain: .3 }); m.say('so', { n: 'land', g: .8 }); kick(.2); buzz('land'); }, reload: () => { snd.reload('out', null, .55); buzz('magout'); m.say('so', { n: 'out', g: .6 }); clearTimeout(me.magT); const w = me.cur; me.magT = setTimeout(() => { if (match === m && me.reload && me.cur === w) { snd.reload('in', null, .6); buzz('magin'); m.say('so', { n: 'in', g: .6 }); } }, Math.max(200, me.w.reload * 1000 - 420)); }, equip: () => snd.play('equip', null, { gain: .3 }), dry: () => snd.play('dry', null, { gain: .4 }) };
  bodies.clear(); for (const l of Object.values(pools)) for (const b of l) b.show(false); const n = { foe: 0, mate: 0 }; for (const f of m.all) if (f !== me) { const k = f.team === m.team ? 'mate' : 'foe'; const b = pools[k][n[k]] ||= new Body(scene, k === 'foe'); n[k]++; b.tag(k === 'mate' ? f.name : ''); b.skin = skins.get(f.id); b.gunId = '-'; b.show(true); bodies.set(f.id, b); }
  closeEditor(); chan = m.mates.some(f => !f.isBot) ? 1 : 2; held = 0;
  $('menu').hidden = true; $('hud').hidden = false; $('touch').hidden = !touch; document.body.classList.toggle('touch', touch); input.on = true; for (const s of SHEETS) $(s).hidden = true; $('board').hidden = true; spec = null; $('watch').hidden = true; tune(); if (m.host) m.begin(); go(); resize();
}
function stop() { if (!match) return; closeEditor(); const m = match; match = null; if (m.roam) { m.dispose(); labels(false); input.on = false; input.unlock(); for (const s of ['hud', ...SHEETS, 'scope', 'touch', 'board', 'turn', 'watch']) $(s).hidden = true; for (const s of ['blind', 'pink', 'low']) $(s).style.opacity = 0; quality(); stale(); return; } m.dead = true; fx.clear(); for (const b of bodies.values()) b.show(false); bodies.clear(); for (let k = 0; k < 3; k++) snd.drone(k, null); map.gates.visible = false; world.gatesOn = false; input.on = false; input.unlock(); blind = 0; for (const s of ['hud', ...SHEETS, 'scope', 'touch', 'board', 'turn']) $(s).hidden = true; $('blind').style.opacity = $('pink').style.opacity = $('low').style.opacity = 0; }
async function sideways() { try { await document.documentElement.requestFullscreen?.(); await screen.orientation?.lock?.('landscape'); } catch {} }
// Opens the screen for moving the buttons, from the menu or in the middle of a match.
function moveButtons() {
  if (!touch || layout.editing) return; const m = match; for (const s of ['settings', 'pause', 'how']) $(s).hidden = true; if (m) paused = true; else { $('menu').hidden = true; $('hud').hidden = $('touch').hidden = false; document.body.classList.add('touch'); sideways(); }
  openEditor(() => { voiceBar(); if (match) { if (match.phase.p !== 'over') go(); } else { $('hud').hidden = $('touch').hidden = true; $('menu').hidden = false; $('turn').hidden = true; } }); voiceBar(); resize();
}
async function go() { paused = false; $('pause').hidden = true; snd.initAudio(); snd.setVolume(set.vol); if (touch) await sideways(); else if (!(await input.lock()) || !input.locked()) setTimeout(() => { if (match && !input.locked() && !SHEETS.some(open) && match.open !== 'map') showPause(); }, 400); }
function showPause() { if (!match || touch && paused) return; paused = true; $('pause').hidden = false; $('bDropTale').hidden = !match.ch; $('pause').querySelector('p').textContent = match.mode === 'story' ? 'The islands wait for you.' : 'The match keeps running.'; $('bBack').textContent = match.mode === 'story' ? 'Back to the islands' : 'Back to the fight'; $('bQuit').textContent = match.mode === 'story' ? 'Leave the islands' : 'Leave match'; mutes(); $('bLayout').hidden = !touch; input.unlock(); }
function openShop(v) { if (!match || v && match.phase.p !== 'buy') { if (v) snd.play('no', null, { gain: .3 }); return; } const s = $('shop'); if (s.hidden === !v) return; s.hidden = !v; if (v) { ui.shop(match); input.clear(); input.unlock(); } else if (!paused) go(); }
function buy(id) { if (!match || match.phase.p !== 'buy') return; const ok = match.me.buy(id); snd.play(ok ? 'buy' : 'no', null, { gain: .35, wet: 0 }); if (ok) buzz('hit'); ui.shop(match); }
function finish(gone) {
  $('bSee').hidden = true;   closeEditor(); const m = match; openShop(false); input.unlock(); const [a, b] = m.score(), w = gone ? true : a > b, o = $('over'); o.querySelector('h2').textContent = gone || a !== b ? (w ? 'You win' : 'You lose') : 'Draw'; $('overScore').textContent = `${a} : ${b}`; $('overTable').replaceChildren(...ui.table(m).children); $('overNote').textContent = gone || ''; $('bAgain').disabled = false; $('bAgain').hidden = !!gone && !!hub; $('bRoom').hidden = !(room && hub?.host && !hub.shut); $('bAgain').textContent = m.mode === 'quick' && !hub ? 'Find another player' : 'Play again'; ui.gains(null); o.hidden = false; $('pause').hidden = true; paused = false;
  if (m.booked) return; m.booked = true; const s = m.summary(); if (gone) s.won = Math.max(s.won, s.lost + 1); acct.record(s).then(g => { if (!g) return; ui.gains(g); if (g.stars.length || g.up || g.level) { snd.play('star', null, { gain: .4 }); buzz('win'); } card(); });
}
// Walking out of a ranked match counts as losing it.
function forfeit(m) { if (m.booked || m.mode !== 'quick' || m.phase.r < 2 || m.phase.p === 'over') return; m.booked = true; const s = m.summary(); s.lost = Math.max(s.lost, s.won + 1); acct.record(s).then(card); }
function leave() { if (match && !match.roam) forfeit(match); drop(); stop(); clearHash(); showMenu(''); }
function drop() { micOn = false; held = 0; waiting?.host?.stop?.(); waiting = null; room = null; voice?.close(); voice = null; if (hub) { hub.close(); hub = null; } setTimeout(() => { if (!hub && !waiting) net.hangUp(); }, 400); }
const clearHash = () => { try { history.replaceState(null, '', location.pathname + location.search); } catch {} };

// ---- talking ----
function heard(t, d, from) { if (!voice) return; if (t === 'vs') voice.signal(from, d); else voice.heard(from, d); }
// Your voice goes to your team (1) or to everyone (2). Holding V or T overrides the switches for as long as it is held.
let micOn = false, chan = 1, held = 0, asking = false;
const duel = () => !match || (match.roam ? !match.mates.some(f => !f.isBot) : match.rules.size === 1), where = () => held || (micOn ? (duel() ? 2 : chan) : 0);
function tune() { if (voice) { voice.meet(); voice.speak(where()); } talkers(); }
function talkers() {
  const n = $('talkers'); n.replaceChildren(); if (voice) for (const [id, c] of voice.talking) if (!voice.muted.has(id)) n.append(el('div', { className: c === 2 ? 'all' : '', textContent: `${hub.people.get(id)?.name || 'Player'}${duel() ? '' : c === 2 ? ', to all' : ', to team'}` })); micLabels();
}
function voiceBar() {
  const b = $('vbar'), to = voice?.to || 0; b.hidden = !(layout.editing || match && hub && canTalk); b.dataset.to = to; b.dataset.ch = duel() && !layout.editing ? 2 : to || chan; b.classList.toggle('duel', duel() && !layout.editing); $('vMic').querySelector('span').textContent = to ? 'Mic on' : 'Mic off'; $('vMic').setAttribute('aria-pressed', !!to);
}
function micLabels() { for (const b of ['bMic', 'bMic2']) { $(b).hidden = !hub || !canTalk; $(b).textContent = micOn ? 'Turn my mic off' : 'Turn my mic on'; $(b).setAttribute('aria-pressed', micOn); } voiceBar(); }
async function openMic() {
  if (!voice || asking) return false; if (voice.on) return true; asking = true; const v = voice; try { return await v.enable() && v === voice; } catch { const s = 'The browser did not allow the microphone.'; note(s); if (match) ui.banner('No microphone', 'Allow it in the browser and try again', 2600, true); return false; } finally { asking = false; }
}
const nobody = () => { if (match) ui.banner('Nobody to talk to', 'Voice works in matches with other people', 1800); };
async function setMic(v) { if (!voice) { nobody(); return; } if (v) { if (!(await openMic())) return; micOn = true; buzz('hit'); tune(); if (match && !duel() && chan === 1 && !match.mates.some(f => !f.isBot)) onlyBots(); } else { micOn = false; held = 0; voice.release(); buzz('hit'); tune(); } }
const onlyBots = () => ui.banner('Only bots on your team', 'Switch to All to reach the other players', 2200);
function swapChannel() { if (!voice) { nobody(); return; } if (duel()) { ui.banner('You have no team here', 'In a 1v1 your opponent hears you', 1900); return; } chan = 3 - chan; buzz('hit'); tune(); if (chan === 1 && !match.mates.some(f => !f.isBot)) onlyBots(); }
// Holding a key: c is 1 for the team, 2 for everyone. The first press only asks for the microphone.
async function talk(c, down) { if (!voice) { if (down) nobody(); return; } if (!down) { if (held === c) { held = 0; tune(); } return; } if (!voice.on) { if (await openMic()) ui.banner('Microphone is ready', duel() ? 'Hold V to talk, or press N to keep it on' : 'Hold V for your team, T for all, or press N to keep it on', 3200); return; } if (c === 1 && !match.mates.some(f => !f.isBot)) onlyBots(); held = c; tune(); }
function mutes() { const n = $('mutes'); n.replaceChildren(); if (!hub) return; for (const p of hub.people.values()) if (p.id !== hub.id) { const b = el('button'), up = () => { b.textContent = voice?.muted.has(p.id) ? `Unmute ${p.name}` : `Mute ${p.name}`; }; up(); b.onclick = () => { voice?.mute(p.id, !voice.muted.has(p.id)); up(); talkers(); }; n.append(b); } micLabels(); }

// ---- keys that do one thing ----
function voiceKey(c, down) { if (match.mode === 'story') return false; if (c === 'KeyV') { talk(duel() ? 2 : 1, down); return true; } if (c === 'KeyT') { talk(2, down); return true; } if (down && c === 'KeyN') { setMic(!micOn); return true; } if (down && c === 'KeyM') { swapChannel(); return true; } return false; }
function act(c, down) {
  if (c === 'lock') { if (!down && match && !paused && !SHEETS.some(open) && match.phase.p !== 'over' && match.open !== 'map') showPause(); return false; }
  if (!match) return false; if (match.roam) { if (voiceKey(c, down)) return true; if (c === 'Escape' && match.open !== 'map') { if (touch && down) showPause(); return false; } return paused || SHEETS.some(open) ? false : match.key(c, down); }
  const m = match.me; if (c === 'Tab') { ui.board(match, down); return true; } if (voiceKey(c, down)) return true; if (!down) return false;
  if (open('shop')) { if (c === 'KeyB' || c === 'Escape' || c === 'Enter') { openShop(false); return true; } if (ui.shopKeys[c]) { buy(ui.shopKeys[c]); return true; } return false; }
  if (c === 'Escape') { if (touch) showPause(); return false; } if (paused) return false; if (!m.alive && match.mates.length && (c === 'next' || c === 'prev' || c === 'KeyF')) { nextSpec(); return true; }
  switch (c) {
    case 'KeyB': openShop(true); return true; case 'KeyR': m.startReload(); return true; case 'Digit1': m.slot(1); return true; case 'Digit2': m.slot(2); return true; case 'Digit3': m.slot(3); return true;
    case 'next': case 'prev': { const l = [1, 2, 3].filter(s => m.guns[s]), i = l.indexOf(m.w.slot); m.slot(l[(i + (c === 'next' ? 1 : l.length - 1)) % l.length]); return true; }
    case 'KeyX': match.punch(m); return true;
    case 'KeyE': case 'KeyQ': { const k = c === 'KeyE' ? 'smoke' : 'flash'; if (match.live && m.alive && m.util[k]) { m.util[k]--; match.toss(m, k); } else snd.play('no', null, { gain: .2 }); return true; }
    case 'KeyF': if (match.live && m.tryDash(input.read())) { snd.play('dash', null, { gain: .4 }); buzz('dash'); match.say('so', { n: 'dash', g: 1.2 }); } return true;
  } return false;
}
function nextSpec() { const l = match.mates.filter(f => f.alive); spec = l.length ? l[(l.indexOf(spec) + 1) % l.length] : null; }

// ---- one step of the game ----
const STEP = 1 / 120, idle = { x: 0, z: 0, jump: false, crouch: false, walk: false, fire: false, ads: false }; let acc = 0, netAcc = 0, even = false;
function tick(dt) {
  const m = match, me = m.me, playing = !paused && !open('shop') && (touch || input.locked()), i = playing ? input.read() : { ...idle }; if (!m.live) i.fire = false;
  me.move(i, dt); const d = me.arms(i, dt); if (d) m.shoot(me, d); if (match !== m) return;
  even = !even; if (even) for (const b of m.bots) { const j = b.think(m.enemies(b), dt * 2, m.live, m.beacon, (k, f) => m.toss(f, k)); b.move(j, dt * 2); const e = b.arms(j, dt * 2); if (e && m.live) m.shoot(b, e); if (match !== m) return; }
}
function update(dt) {
  if (match.roam) { if (match.mode === 'story' && (paused || document.hidden)) return true; const q = match; q.update(dt); return match === q; }
  const m = match, now = performance.now(); m.pose(now); acc = Math.min(.12, acc + dt); while (acc >= STEP && match === m) { acc -= STEP; tick(STEP); } if (match !== m) return false; m.referee(); if (match !== m) return false;
  fx.update(dt, n => { snd.play(n.kind === 'smoke' ? 'smoke' : 'pop', n.p, { gain: n.kind === 'smoke' ? .8 : 1.6, ref: 7 }); m.popped(n); }, p => snd.play('bounce', { ...p }, { gain: .5 }));
  const up = m.drones.map(d => d.up && m.live); fx.fly(m.phase.r, m.t, up, dt); up.forEach((u, k) => snd.drone(k, u ? dronePos(k, m.phase.r, m.t) : null));
  if (m.beacon !== lastLamp) { lastLamp = m.beacon; fx.beacon.visible = lastLamp; if (lastLamp) { snd.play('beacon', null, { gain: .5, wet: .5 }); ui.banner('The lamp is lit', 'Reach the well and hold it', 2400); } }
  pump(dt, () => m.netTick()); return match === m;
}
function pump(dt, send) { if (!hub) return; netAcc += dt; const g = 1 / (match ? match.rate : 12); if (netAcc >= g) { netAcc = netAcc > g * 3 ? 0 : netAcc - g; send(); } }

// ---- drawing ----
let lit = 1, frames = 0, fpsT = 0, fps = 60, slowFor = 0, seenT = 0, seen = [], menuT = 0;
function draw(dt) {
  const m = match; if (m?.roam) { m.draw(m.mode === 'story' && paused ? 0 : dt); return; }
  if (!m) { if (!bigReady()) paintBig(touch ? 2 : 4); menuT += dt * .045; const a = menuT + 2.5, off = innerWidth > 760 || innerWidth > innerHeight ? .5 : 0; cam.position.set(Math.cos(a) * 15.5, 7.6 + Math.sin(menuT * 1.7) * 1.2, Math.sin(a) * 10.5); cam.lookAt(0, .8, 0); cam.fov = 56; cam.setViewOffset(innerWidth, innerHeight, -Math.min(440, innerWidth) * off, off ? 0 : innerHeight * .28, innerWidth, innerHeight); cam.updateProjectionMatrix(); shoot(false, dt); return; }
  if (cam.view) cam.clearViewOffset(); const me = m.me, w = me.w, eye = me.eye(), k = acc; shake = Math.max(0, shake - dt * 5); dip = Math.max(0, dip - dt * 6); lowT = Math.max(0, lowT - dt * 2.2); nearCd -= dt;
  let yaw = me.yaw + me.punch.y, pitch = clamp(me.pitch + me.punch.p, -1.54, 1.54), roll = 0; cam.position.set(eye.x + me.vel.x * k * (me.alive ? 1 : 0), eye.y + me.smooth - Math.sin(dip * 3.14) * .022, eye.z + me.vel.z * k * (me.alive ? 1 : 0));
  if (!me.alive && deadT) {
    deadT = Math.min(3, deadT + dt * 1.6); if (deadT >= 3 && (!spec || !spec.alive)) nextSpec();
    if (spec) { const e = spec.eye(); cam.position.set(e.x, e.y, e.z); yaw = spec.yaw; pitch = spec.pitch; } else { const q = Math.min(1, deadT), e = 1 - (1 - q) ** 2; cam.position.y = eye.y - e * 1.15; roll = e * .5; if (killer?.alive) { const f = killer.pos; me.yaw += wrap(Math.atan2(-(f.x - eye.x), -(f.z - eye.z)) - me.yaw) * ease(3, dt); me.pitch += (.05 - me.pitch) * ease(3, dt); } }
  } else spec = null;
  const wt = $('watch'); if (wt.hidden !== !spec) wt.hidden = !spec; if (spec) { wt.textContent = `Watching ${spec.name}`; $('report').hidden = true; }
  const now = performance.now(); roll += Math.sin(now * .05) * shake * .006; cam.rotation.set(pitch + shake * .004 * Math.sin(now * .07), yaw, roll, 'YXZ');
  const base = 2 * Math.atan(Math.tan(set.fov * Math.PI / 360) / (16 / 9)) * 180 / Math.PI, z = lerp(1, w.zoom || 1, me.ads), dash = me.dash > 0 ? 5 : 0; cam.fov = lerp(cam.fov, 2 * Math.atan(Math.tan(base * Math.PI / 360) / z) * 180 / Math.PI + dash, ease(40, dt)); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  for (const f of m.all) { const b = bodies.get(f.id); if (!b) continue; const vis = m.phase.p !== 'wait' && f !== spec && f.pos.y > -40; b.root.visible = b.shade.visible = vis; if (!vis) continue; b.hold(f.cur === 'haath' ? 'khanjar' : f.cur); b.update({ x: f.pos.x, y: f.pos.y, z: f.pos.z, yaw: f.yaw, pitch: f.pitch, crouch: f.crouch, vx: f.vel.x, vz: f.vel.z, ground: f.ground, alive: f.alive || m.phase.p === 'over', reload: !!f.reload }, dt); }
  const sd = SUN.clone().normalize(), inSun = !ray(cam.position, sd, 60); lit = lerp(lit, inSun ? 1 : .18, ease(7, dt)); hands.update(me, dt, lit);
  shoot(!spec, dt);
  cam.getWorldDirection(dir); snd.listen(cam.position, dir);
  seenT -= dt; if (seenT <= 0) { seenT = .1; const eyes = [me, ...m.mates].filter(f => f.alive); seen = m.foes.filter(f => { if (!f.alive) return false; const fe = f.eye(), lo = { x: fe.x, y: f.pos.y + .8, z: fe.z }; return eyes.some(q => { if (q === me && blind > 0) return false; const e = q.eye(), a = Math.abs(wrap(Math.atan2(-(fe.x - e.x), -(fe.z - e.z)) - q.yaw)); return a < .95 && (sees(e, fe) || sees(e, lo)); }); }); ui.minimap(m, seen); }
  if (touch) { input.calm = 1; for (const f of seen) { const dy = Math.abs(wrap(Math.atan2(-(f.pos.x - eye.x), -(f.pos.z - eye.z)) - yaw)), dd = Math.hypot(f.pos.x - eye.x, f.pos.z - eye.z); if (dy * dd < .55) input.calm = .5; } }
  ui.hud(m); if (open('shop')) ui.shop(m); if (!$('board').hidden) ui.board(m, true); const sc = w.scope && me.ads > .85 && me.alive; $('scope').hidden = !sc; const px = Math.tan(me.spread() * Math.PI / 180) / Math.tan(cam.fov * Math.PI / 360) * innerHeight / 2; ui.crosshair(px, sc || !me.alive || (me.ads > .6 && !w.pellets && !w.melee && w.slot === 1));
  if (blind > 0) blind -= dt; $('blind').style.opacity = blind > 0 ? Math.min(1, blind / Math.min(.9, blindMax * .6)) : 0; $('pink').style.opacity = me.alive && world.smokes.some(s => Math.hypot(s.x - cam.position.x, s.y - cam.position.y, s.z - cam.position.z) < s.r * .95) ? .62 : 0; $('low').style.opacity = me.alive ? Math.max(lowT * .8, me.hp <= 30 ? .55 : 0) : spec ? 0 : .5;
  if (m.phase.p === 'buy' && m.left() < 3.05 && Math.ceil(m.left()) !== beep) { beep = Math.ceil(m.left()); if (beep) snd.play('tick', null, { gain: .4, wet: 0 }); } if (m.phase.p !== 'buy') beep = 0;
}
let last = performance.now();
// Too slow for this machine: draw fewer pixels first, then step the graphics down unless the player chose them
let fps0 = 0, saver = false;
function ease_() { if (saver) return; const at30 = f => Math.abs(f - 30) < 1.5; if (scale === 1) fps0 = fps; else if (at30(fps) && at30(fps0)) { saver = true; scale = 1; resize(); return; } // a battery saver holds the screen at 30, fewer pixels will not help
  const next = { high: 'medium', medium: 'low' }[set.quality]; if (next && set.own !== set.quality && scale < .72) { set.quality = next; save(); quality(); document.querySelectorAll('#opts button').forEach(b => { if (['high', 'medium', 'low'].includes(b.v)) b.setAttribute('aria-pressed', b.v === next); }); note_(next); } else if (scale > .55) { scale -= .15; resize(); } }
const note_ = q => { ui.pop(`Graphics set to ${q === 'low' ? 'Low' : 'Medium'} to keep the game smooth`); };
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; const dt = clamp(raw, 0, .1); if (match) update(dt); else pump(dt, () => hub.tick()); if (!loading) draw(dt);
  frames++; fpsT += raw; if (fpsT >= .5) { fps = frames / fpsT; frames = 0; fpsT = 0; $('wire').textContent = set.fps && match ? `${Math.round(fps)} fps${hub ? `\n${Math.round(hub.host ? Math.max(0, ...[...hub.sessions.values()].map(s => s.rtt)) : hub.rtt(0))} ms` : ''}` : ''; if (match && !document.hidden && fps > 1.6) { slowFor = fps < 48 ? slowFor + 1 : Math.max(0, slowFor - 1); if (slowFor > 5) { slowFor = 0; ease_(); } } }
}
// Browsers freeze hidden tabs. A small worker keeps the match and the connection alive when you switch away.
try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' }))); w.onmessage = () => { if (!document.hidden || !match && !hub) return; const t = performance.now(), dt = clamp((t - last) / 1000, 0, .1); last = t; if (match) update(dt); else pump(dt, () => hub.tick()); }; } catch {}

// ---- menu ----
const note = s => { $('note').textContent = s; };
const page = id => { for (const p of ['home', 'wait', 'room', 'invite']) $(p).hidden = p !== id; };
function showMenu(msg) { $('menu').hidden = false; $('storyNow').textContent = acct.me.p.story ? acct.me.p.story >= TALES.length ? 'Finished. The islands are yours' : `Chapter ${acct.me.p.story + 1} of ${TALES.length}` : 'Twelve chapters'; page('home'); note(msg || ''); syncRules(); card(); }
function syncRules() { document.querySelectorAll('#rules fieldset').forEach(f => f.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === +set[f.dataset.set]))); $('rulesNow').textContent = `${set.size}v${set.size}, first to ${set.to}${+set.free ? ', free guns' : ''}`; }
const rules = () => ({ to: +set.to, free: !!+set.free, size: +set.size || 1 });
const linkFor = c => location.origin + location.pathname + location.search + '#' + c;
function card() { ui.profile(acct.me.p); $('storyNow').textContent = acct.me.p.story ? acct.me.p.story >= TALES.length ? 'Finished. The islands are yours' : `Chapter ${acct.me.p.story + 1} of ${TALES.length}` : 'Twelve chapters'; $('bGoogle').hidden = $('bGoogle2').hidden = !acct.me.google || !!acct.me.user; }
function takeName(id) { const v = $(id).value.trim().slice(0, 14), was = set.name; set.name = v || set.name || 'Player ' + (Math.random() * 90 + 10 | 0); $('name').value = $('name2').value = set.name; save(); if (set.name !== was) acct.rename(set.name); }
const card_ = () => ({ name: set.name, lg: acct.me.p.lp, lv: level(acct.me.p.xp).n, sk: acct.me.p.skill, fit: okFit(set.fit), gs: okSkin(set.gs) });
const okFit = id => Object.hasOwn(OUTFITS, id) ? id : 'sipahi', okSkin = id => Object.hasOwn(SKINS, id) ? id : 'plain';
const names = n => [...BOT_NAMES].sort(() => Math.random() - .5).slice(0, n).map(s => s + ' (bot)');
// Fills empty places with bots. people: humans with a team already chosen
function roster(people, size, skill) { const out = people.map(p => ({ id: p.id, name: p.name, team: p.team, lg: p.lg, sk: p.sk, gs: okSkin(p.gs) })), pool = names(8); let id = 100; for (const t of [0, 1]) while (out.filter(p => p.team === t).length < size) out.push({ id: id++, name: pool.pop(), team: t, lg: 0, bot: clamp(skill + (Math.random() - .5) * .08, 0, 1) }); return out; }
function alone(skill, mode, r) { takeName('name'); start({ me: 0, roster: roster([{ id: 0, team: 0, ...card_() }], r.size, skill), rules: r, mode }); }

function connect(h) { voice?.close(); hub = h; voice = new Voice(h, talkers); h.on.left = (p, why) => { voice?.left(p.id); if (match) gone(p, why); else if (room) lobby(); else if (h.host) { drop(); showMenu(`${p.name} left.`); } }; h.on.closed = why => lost(why); h.on.event = (t, d, from) => pre(t, d, from); }
// Someone left during a match
function gone(p, why) { const m = match, f = m.by.get(p.id); if (m.roam) { ui.banner(`${p.name} left`, '', 2000); m.quit(p.id); return; } if (m.phase.p === 'over') { $('overNote').textContent = `${p.name} has left.`; if (m.rules.size === 1) $('bAgain').disabled = true; return; } if (m.rules.size === 1) { m.dead = true; finish(`${p.name} ${why === 'lost' ? 'lost the connection' : 'left'}, so the match is yours.`); return; } ui.banner(`${p.name} left`, 'A bot takes over', 2200); if (m.host && f) { m.replace(p.id); hub.local.add(p.id); const b = bodies.get(p.id); b?.tag(f.team === m.team ? m.by.get(p.id).name : ''); } }
function lost(why) { const m = match, msg = why === 'full' ? 'That room is full.' : why === 'busy' ? 'That match has already started. Ask your friend to send a new link after it ends.' : why === 'lost' ? 'The connection to the host was lost.' : 'The host closed the room.'; if (m && !m.roam && m.rules.size === 1 && m.phase.p !== 'over' && m.phase.p !== 'wait' && why !== 'full' && why !== 'busy') { m.dead = true; hub = null; voice?.close(); voice = null; room = null; finish(`${m.foes[0].name} left, so the match is yours.`); return; } drop(); stop(); clearHash(); showMenu(msg); }

// ---- quick match: a real player, or after five seconds a bot tuned to your own results ----
async function quick() {
  takeName('name'); snd.initAudio(); note(''); page('wait'); const q = waiting = { quick: 1 }, live = () => waiting === q && !q.done, r = { to: 5, free: false, size: 1 }; $('waitSay').textContent = 'Looking for a player'; let n = 5; $('waitCode').textContent = n;
  const bot = () => { if (waiting !== q) return; q.done = true; waiting = null; voice?.close(); voice = null; hub?.close(); hub = null; net.hangUp(); alone(acct.me.p.skill, 'quick', r); };
  net.findMatch((link, host) => {
    q.done = true; clearInterval(q.t); $('waitSay').textContent = 'Player found'; $('waitCode').textContent = ''; const h = new net.Hub({ host, me: card_(), max: 2 }); connect(h); q.t = setTimeout(bot, 7000);
    if (host) { h.on.came = () => { if (waiting !== q) return; clearTimeout(q.t); waiting = null; h.locked = true; launch(r, 'quick'); }; h.add(link); } else { h.on.go = () => { clearTimeout(q.t); waiting = null; }; h.join(link); }
  }, live).catch(e => console.warn(e.message));
  q.t = setInterval(() => { if (!live()) { clearInterval(q.t); return; } $('waitCode').textContent = --n; if (n <= 0) { clearInterval(q.t); bot(); } }, 1000);
}
// Host: tell everyone who is playing, then begin
function launch(r, mode, skill = .42) { const list = roster([...hub.people.values()], r.size, skill); hub.emit('go', { roster: list, rules: r, mode }); start({ me: 0, roster: list, rules: r, mode, online: true }); }
// Messages that arrive outside a match
function pre(t, d, from) {
  if (t === 'talk' || t === 'vs') { heard(t, d, from); return; }
  if (hub.host) { if (t === 'mv' && room) { const p = hub.people.get(from), to = d.team ? 1 : 0; if (p && [...hub.people.values()].filter(q => q.team === to).length < room.rules.size) p.team = to; teams(); } return; }
  if (t === 'go') { if (d.mode === 'battle') { hub.on.go?.(); battle(d); } else begin(d); } else if (t === 'lb') { room = { ...room, ...d, code: room?.code }; lobby(); } else if (t === 'teams') lobby();
}
const begin = d => { hub.on.go?.(); start({ me: hub.id, roster: d.roster, rules: d.rules, mode: d.mode, online: true }); };

// ---- rooms with friends ----
function teams() { hub.emit('teams', { t: [...hub.people.values()].map(p => [p.id, p.team]) }); hub.emit('lb', { rules: room.rules }); lobby(); voice?.gate(); }
function lobby() {
  if (!hub || !room) return; $('menu').hidden = false; page('room'); micLabels(); const c = room.code, l = linkFor(c); $('roomCode').textContent = c; $('roomLink').value = l; $('bWa').href = 'https://wa.me/?text=' + encodeURIComponent(`${set.name} challenges you in Aamne Saamne. Open this and play: ${l}`);
  tune(); ui.lobby(hub, room, hub.host, { move(t) { if (hub.host) { hub.people.get(0).team = t; teams(); } else hub.emit('mv', { team: t }, 0); } });
}
async function friends(mode) {
  takeName('name'); snd.initAudio(); note(''); page('wait'); $('waitSay').textContent = 'Opening a room'; $('waitCode').textContent = ''; const c = net.code(), w = waiting = { code: c };
  try { const h = new net.Hub({ host: true, me: card_() }); w.host = await net.hostRoom(c, link => { if (hub === h) h.add(link); else link.close(); }); if (waiting !== w) { w.host.stop(); return; } connect(h); room = { code: c, rules: { ...rules(), ...(mode === 'battle' ? { mode, isle: set.isle, size: 4 } : {}) } }; h.max = room.rules.size * 2; h.on.welcome = () => ({ rules: room.rules }); h.on.came = () => teams(); lobby(); }
  catch (e) { if (waiting === w) { waiting = null; showMenu(e.message); } }
}
async function join(c) {
  c = net.cleanCode(c); if (c.length < 5) { note('That code looks too short. It has 5 letters and numbers.'); return; } snd.initAudio(); note(''); page('wait'); $('waitSay').textContent = 'Joining'; $('waitCode').textContent = c; const w = waiting = { code: c };
  try { const link = await net.joinRoom(c); if (waiting !== w) { link.close(); return; } const h = new net.Hub({ host: false, me: card_() }); connect(h); room = { code: c, rules: rules() }; h.on.ready = x => { waiting = null; room.rules = x?.rules || room.rules; lobby(); }; h.on.came = () => lobby(); h.join(link); }
  catch (e) { if (waiting === w) { waiting = null; showMenu(e.message); } }
}
function backToRoom() { hub.locked = false; hub.on.event = pre; hub.on.state = null; hub.emit('lb', { rules: room.rules, back: 1 }); stop(); teams(); }

// ---- the islands ----
let loading = false; const ISLE = { renderer, post, get hands() { return hands; }, snd, ui, get input() { return input; }, touch, set, save, buzz, go, paused: () => paused, heard, room: d => hooks.room(d), battleOver, taleDone };
// Buttons that mean something else out there
function labels(on) { document.body.classList.toggle('roam', on); layout.isle = on; $('tUse').textContent = on ? 'Use' : 'Dash'; for (const [k, a, b] of [['KeyB', 'Buy', 'Map'], ['KeyX', 'Punch', 'Punch'], ['jump', 'Jump', 'Jump'], ['crouch', 'Crouch', 'Crouch'], ['KeyE', 'Smoke', 'Smoke'], ['KeyQ', 'Flash', 'Flash']]) { const q = document.querySelector(`#touch [data-t=${k}]`); q.textContent = on ? b : a; delete q.dataset.n; } if (!on) document.body.classList.remove('playing'); ui.freshHud(); place(); }
function enter(text, make) {
  closeEditor(); if (match) stop(); loading = true; for (const s of SHEETS) $(s).hidden = true; const n = $('fade'); n.firstElementChild.textContent = text; n.style.transition = 'none'; n.style.opacity = 1; n.hidden = false; $('menu').hidden = true; if (touch) sideways(); snd.initAudio(); hands.dress(okSkin(set.gs));
  setTimeout(() => { try { match = make(); } catch (e) { console.error(e); loading = false; n.hidden = true; match = null; drop(); showMenu('The islands could not load on this device. Try the Low graphics setting.'); return; } const m = match; chan = m.mates.some(f => !f.isBot) ? 1 : 2; held = 0; $('hud').hidden = false; $('touch').hidden = !touch; document.body.classList.toggle('touch', touch); document.body.classList.add('playing'); labels(true); $('watch').hidden = true; input.on = true; input.tc = false; resize(); m.camera(1); m.land.settle(m.cam.position); renderer.shadowMap.needsUpdate = true; tune(); loading = false; last = performance.now(); go(); setTimeout(() => { n.style.transition = ''; n.style.opacity = 0; setTimeout(() => { if (!match?.frozen) n.hidden = true; }, 480); }, 60); }, 70);
}
const pickIsle = () => { const k = set.isle; return LANDS.some(i => i.k === k) ? k : LANDS[Math.random() * LANDS.length | 0].k; };
// Humans keep their lobby squads. Bots fill those, then make squads of their own.
function crews(people, size, skill, solo) {
  const total = touch || set.quality === 'low' ? 16 : 24, pool = names(28), fits = Object.keys(OUTFITS), sk = Object.keys(SKINS), out = people.map((p, i) => ({ id: p.id, name: p.name, team: solo ? i : p.team, lg: p.lg, fit: okFit(p.fit), gs: okSkin(p.gs) })); let id = 100, t = 0; const any = l => l[Math.random() * l.length | 0], bot = team => out.push({ id: id++, name: pool.pop() || 'Bot', team, lg: 0, bot: clamp(skill + (Math.random() - .5) * .3, .02, .95), fit: any(fits), gs: any(sk) });
  for (const k of new Set(out.map(p => p.team))) { while (out.filter(p => p.team === k).length < size) bot(k); t = Math.max(t, k + 1); } while (out.length < total) { for (let i = 0; i < size; i++) bot(t); t++; } return out;
}
function battle(d) { const isle = LANDS.find(i => i.k === d.isle) || LANDS[0]; enter(`Flying to ${isle.name}`, () => new Battle(ISLE, { ...d, isle: isle.k, me: hub ? hub.id : 0, hub })); }
function alonebattle() { takeName('name'); const size = set.squad, seed = Math.random() * 1e9 | 0; battle({ mode: 'battle', seed, isle: pickIsle(), squad: size, at: performance.now() + 2600, roster: crews([{ id: 0, team: 0, ...card_() }], size, LEVELS[set.bots] ?? .3) }); }
function launchBattle() { const r = room.rules, size = r.size, list = crews([...hub.people.values()], size, LEVELS[set.bots] ?? .3, size === 1); const d = { mode: 'battle', seed: Math.random() * 1e9 | 0, isle: LANDS.some(i => i.k === r.isle) ? r.isle : LANDS[Math.random() * LANDS.length | 0].k, squad: size, at: performance.now() + 5000, roster: list }; hub.local = new Set(list.filter(p => p.bot !== undefined).map(p => p.id)); hub.locked = true; hub.emit('go', d); battle(d); }
function battleOver(m, win, place) {
  const o = $('over'), more = !win && m.mates.some(f => f.alive), on = m.phase.p !== 'over'; o.querySelector('h2').textContent = win ? 'Jeet aapki!' : `Number ${place}`; $('overScore').textContent = win ? `Last of ${m.start} standing` : `of ${m.start} ${m.rules.size > 1 ? 'squads' : 'players'}`; $('overTable').replaceChildren(...ui.battleTable(m).children); $('overNote').textContent = on && hub?.host && !win ? 'You are the host. If you leave now, the match ends for your friends.' : ''; $('bAgain').disabled = false; $('bAgain').hidden = !!hub && !hub.host; $('bAgain').textContent = 'Jump again'; $('bRoom').hidden = !(room && hub?.host && !hub.shut); $('bSee').hidden = !(more || on && hub); ui.gains(null); o.hidden = false; input.unlock(); input.clear();
  if (m.booked) return; m.booked = true; acct.record(m.summary()).then(g => { if (!g) return; ui.gains(g); if (g.stars.length || g.level) { snd.play('star', null, { gain: .4 }); buzz('win'); } card(); });
}
function tale(n) { takeName('name'); const p = acct.me.p; enter(n === null ? 'Waking up on the islands' : TALES[n].isle, () => { const s = new Story(ISLE, { me: card_(), done: Math.min(TALES.length, p.story || 0), play: n }); if (n !== null) setTimeout(() => { if (match === s && !s.ch) s.begin(n); }, 900); return s; }); }
function taleDone(n, sum, t) { const was = acct.me.p.story || 0; if (t.gives && was < n) ui.pop(`New outfit: ${OUTFITS[t.gives].name}`); acct.record(sum).then(g => { if (!g) return; ui.pop(`+${g.xp} XP`); if (g.level) ui.pop(`Level ${g.level} reached`); for (const s of g.stars) ui.pop(`Star: ${s.name}`); if (g.stars.length || g.level) snd.play('star', null, { gain: .4, delay: .8 }); card(); }); }
function photos() { // pictures for the locker, taken the first time it opens
  if (ui.pics.fitsipahi) return; const w = 220, h = 300, s = new THREE.Scene(); s.add(new THREE.HemisphereLight(0xffffff, 0xc09a76, 2.4)); const l = new THREE.DirectionalLight(0xffffff, 2.6); l.position.set(-2, 3, -4); s.add(l); renderer.setPixelRatio(1); renderer.setClearColor(0, 0); const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  renderer.setSize(w, h, false); const c = new THREE.PerspectiveCamera(26, w / h, .1, 20); c.position.set(-1, 1.35, -4.3); c.lookAt(0, .93, 0); for (const [id, o] of Object.entries(OUTFITS)) { const b = new Body(s, true, o); b.show(true); b.hold('vajra', 'plain'); b.update({ x: 0, y: 0, z: 0, yaw: 0, pitch: -.35, crouch: 0, vx: 0, vz: 0, ground: true, alive: true }, .1); renderer.clear(); renderer.render(s, c); ui.pics['fit' + id] = canvas.toDataURL(); s.remove(b.root); }
  renderer.setSize(360, 130, false); for (const id of Object.keys(SKINS)) { const g = gunMesh('vajra', id); g.geometry.computeBoundingBox(); const b = g.geometry.boundingBox, k = (b.max.z - b.min.z) / 360 * .54, q = new THREE.OrthographicCamera(-360 * k, 360 * k, 130 * k, -130 * k, .1, 5), cy = (b.max.y + b.min.y) / 2, cz = (b.max.z + b.min.z) / 2; q.position.set(2, cy, cz); q.lookAt(0, cy, cz); s.add(g); renderer.clear(); renderer.render(s, q); ui.pics['gun' + id] = canvas.toDataURL(); s.remove(g); }
  renderer.setClearColor(0, 1); renderer.shadowMap.autoUpdate = auto; resize();
}
function openLocker() { photos(); const again = () => ui.locker(acct.me.p, (k, id) => { set[k === 'fit' ? 'fit' : 'gs'] = id; save(); hands.dress(okSkin(set.gs)); snd.initAudio(); snd.play('equip', null, { gain: .3 }); again(); }); again(); $('locker').hidden = false; }
function openDrop() { const isl = () => ui.islands(LANDS, set.isle, k => { set.isle = k; save(); isl(); }), press = () => { document.querySelectorAll('#squads button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === set.squad)); document.querySelectorAll('#tough button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === set.bots)); }; isl(); press(); openDrop.press = press; $('drop').hidden = false; }
function wireIslands(on) {
  on('bBattle', openDrop); on('bStory', () => { ui.tales(TALES, acct.me.p.story || 0, CAST, tale); $('tales').hidden = false; }); on('bLocker', openLocker); on('bDrop', alonebattle); on('bDropFriends', () => { $('drop').hidden = true; friends('battle'); }); on('bTale', () => tale(acct.me.p.story || 0)); on('bRoam', () => tale(null)); on('bSee', () => { $('over').hidden = true; go(); }); on('bDropTale', () => { match?.quitTale?.(); go(); }); on('bMapShut', () => match?.bigMap?.(false));
  $('squads').addEventListener('click', e => { if (e.target.dataset.v) { set.squad = +e.target.dataset.v; save(); openDrop.press(); } }); $('tough').addEventListener('click', e => { if (e.target.dataset.l) { set.bots = e.target.dataset.l; save(); openDrop.press(); } }); $('zooms').addEventListener('click', e => { if (e.target.dataset.z && match?.roam) { match.zoom = +e.target.dataset.z; match.drawBig(); } }); $('atlasMap').addEventListener('click', e => { const r = e.target.getBoundingClientRect(); match?.mapClick?.((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }); $('talk').addEventListener('click', () => match?.more?.());
  $('isleSel').replaceChildren(el('option', { value: -1, textContent: 'Surprise us' }), ...LANDS.map(i => el('option', { value: i.k, textContent: i.name }))); $('isleSel').addEventListener('change', e => { if (hub?.host && room) { set.isle = room.rules.isle = +e.target.value; save(); teams(); } }); $('modes').addEventListener('click', e => { const m = e.target.dataset.m; if (!m || !hub?.host || !room) return; room.rules.mode = m; if (m === 'battle') room.rules.isle ??= set.isle; teams(); });
}

async function ranks(tab = 'league') { $('ranks').hidden = false; document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.b === tab)); try { ranks.data ||= await acct.board(); ui.ranks(ranks.data, tab, acct.me.tag); } catch { $('boardBody').replaceChildren(el('p', { textContent: 'The leaderboard could not load. Check your internet and try again.' })); } }
function career() { ui.career(acct.me.p, !!acct.me.user); $('bOut').hidden = !acct.me.user; $('bErase').textContent = 'Delete my progress'; $('acctSay').textContent = acct.me.user ? 'Signed in with Google. Your progress is saved to your account, and your player name shows on the leaderboard.' : acct.me.google ? 'Playing as a guest. Progress is kept in this browser until you sign in.' : 'Progress is kept in this browser.'; $('career').hidden = false; }
function wire() {
  const on = (id, f) => $(id).addEventListener('click', f); $('name').value = $('name2').value = set.name; $('name').addEventListener('change', () => takeName('name')); on('bPlay', quick); on('bHost', () => friends()); $('fJoin').addEventListener('submit', e => { e.preventDefault(); takeName('name'); join($('codeIn').value); });
  $('levels').addEventListener('click', e => { const l = e.target.dataset.l; if (l) { snd.initAudio(); alone(LEVELS[l], 'solo', rules()); } }); $('rules').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; set[b.parentElement.dataset.set] = +b.dataset.v; save(); syncRules(); });
  $('sizes').addEventListener('click', e => { const v = +e.target.dataset?.v; if (!v || !hub?.host) return; const n = [0, 1].map(t => [...hub.people.values()].filter(p => p.team === t).length); if (hub.people.size > v * 2) { note(`${hub.people.size} players need bigger teams.`); return; } if (Math.max(...n) > v) { let i = 0; for (const p of hub.people.values()) p.team = i++ < v ? 0 : 1; } set.size = room.rules.size = v; hub.max = v * 2; save(); note(''); teams(); });
  on('bStart', () => { if (!hub?.host) return; hub.locked = true; note(''); if (room.rules.mode === 'battle') launchBattle(); else launch(room.rules, 'room', LEVELS[set.bots] ?? .42); }); on('bLeaveRoom', () => { drop(); clearHash(); showMenu(''); }); on('bMic', () => setMic(!micOn)); on('bMic2', () => setMic(!micOn)); on('bLayout', moveButtons);
  // pointerup, not click: phones send no click while another finger is on the screen
  for (const [b, f] of [['vMic', () => setMic(!micOn)], ['vCh', swapChannel]]) $(b).addEventListener('pointerup', e => { if (!layout.editing) { e.preventDefault(); f(); } }); addEventListener('blur', () => { if (held) { held = 0; tune(); } }); setupLayout(); on('bRoom', backToRoom);
  on('bCancel', () => { const w = waiting; clearInterval(w?.t); clearTimeout(w?.t); drop(); net.hangUp(); showMenu(''); }); on('bCopy', async () => { const i = $('roomLink'); try { await navigator.clipboard.writeText(i.value); $('bCopy').textContent = 'Copied'; setTimeout(() => { $('bCopy').textContent = 'Copy link'; }, 1800); } catch { i.hidden = false; i.select(); } });
  on('bAccept', () => { takeName('name2'); join(invite); }); on('bDecline', () => { clearHash(); showMenu(''); });
  for (const b of ['bSet', 'bSet2']) on(b, () => { ui.buildSettings(applySetting); $('settings').hidden = false; }); for (const b of ['bHow', 'bHow2']) on(b, () => { $('how').hidden = false; }); document.querySelectorAll('.shut').forEach(b => b.addEventListener('click', () => { b.closest('.sheet').hidden = true; }));
  for (const b of ['card', 'bCareer']) on(b, career); on('bBoard', () => { ranks.data = null; ranks(); }); $('tabs').addEventListener('click', e => { if (e.target.dataset.b) ranks(e.target.dataset.b); }); for (const b of ['bGoogle', 'bGoogle2']) on(b, acct.signIn); on('bOut', async () => { await acct.signOut(); card(); career(); });
  on('bErase', async () => { const b = $('bErase'); if (b.textContent === 'Delete my progress') { b.textContent = 'Tap again to delete it all'; $('acctSay').textContent = 'This removes your XP, league, stars and leaderboard place for good.'; return; } try { await acct.erase(); card(); career(); $('acctSay').textContent = 'Deleted.'; } catch { $('acctSay').textContent = 'Could not delete it. Try again.'; } });
  on('bFull', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => note('Full screen is not available here.')); }); on('bShut', () => openShop(false)); on('bBack', go); on('bQuit', leave); on('bLeave', leave);
  on('bAgain', () => { const m = match; if (!m) return; if (m.roam) { if (!hub) alonebattle(); else if (hub.host) launchBattle(); return; } if (!hub) { if (m.mode === 'quick') { stop(); $('menu').hidden = false; quick(); } else { const o = last0; stop(); start(o); } return; } if (m.all.some(f => !f.isBot && f !== m.me && !m.again.has(f.id))) { $('overNote').textContent = 'Waiting for the others.'; $('bAgain').disabled = true; } m.booked = false; m.rematch(); go(); });
  canvas.addEventListener('click', () => { if (match && !touch && !input.locked() && !paused && !SHEETS.some(open) && match.phase.p !== 'over' && match.open !== 'map') go(); }); wireIslands(on);
  addEventListener('beforeunload', e => { if (match && hub) { e.preventDefault(); e.returnValue = ''; } }); addEventListener('pagehide', () => { if (match && !match.roam) forfeit(match); if (match?.mode === 'story') match.save(); hub?.close(); });
  const fromHash = () => { const h = location.hash.slice(1); if (/^[a-z0-9]{5}$/i.test(h) && !match && !waiting && !hub) { invite = net.cleanCode(h); $('menu').hidden = false; page('invite'); } }; addEventListener('hashchange', fromHash); fromHash(); micLabels();
}
let invite = '';
input = new Input(canvas, set, act); input.look = (dy, dp) => { if (match?.roam) { match.look(dy, dp); return; } if (!match || paused || !match.me.alive) return; const m = match.me, z = lerp(1, set.adsSens / (m.w.zoom || 1), m.ads), k = set.sens * z * (touch ? 1.6 : 1); m.yaw = wrap(m.yaw + dy * k); m.pitch = clamp(m.pitch + dp * k, -1.5, 1.5); hands.sway(dy * k, -dp * k); };
input.pads($('touch'));
const signedIn = /access_token|error=/.test(location.hash);
setTimeout(() => { try { build(); wire(); syncRules(); card(); map.gates.visible = false; $('load').style.opacity = 0; $('load').style.pointerEvents = 'none'; setTimeout(() => $('load').remove(), 500); last = performance.now(); requestAnimationFrame(frame); window.__game = { get match() { return match; }, get hub() { return hub; }, get voice() { return voice; }, get room() { return room; }, input, set, cam, start, tick, update, draw, bodies, fx, renderer, acct, alone, battle, tale, ISLE, post, quality }; } catch (e) { console.error(e); no3d(); } }, 40);
acct.start(() => { const go = () => { card(); if (acct.me.note) note(acct.me.note); if (acct.me.user) { $('name').value = $('name2').value = set.name; if (signedIn) career(); } }; $('load') ? setTimeout(go, 700) : go(); });
