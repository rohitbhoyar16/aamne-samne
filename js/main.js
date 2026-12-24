// Starts the game, runs the loop and moves between menu, waiting room and match.
import * as THREE from '../lib/three.module.min.js';
import { TUNE, WEAPONS, clamp, lerp, ease, wrap } from './config.js';
import { world, sees, ray } from './physics.js';
import { buildMap, SUN } from './map.js';
import { buildGuns, gunMesh, guns, Body } from './models.js';
import { Effects } from './fx.js';
import { Hands } from './view.js';
import { Input, touch } from './input.js';
import { Match } from './match.js';
import * as snd from './audio.js';
import * as net from './net.js';
import * as ui from './ui.js';
const { $, set, save } = ui;

const no3d = () => { $('load').querySelector('p').textContent = 'This browser cannot show 3D graphics. Try Chrome, Edge or Safari, or turn on hardware acceleration in its settings.'; };
const canvas = $('view'); let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: set.quality !== 'low', powerPreference: 'high-performance' }); } catch (e) { no3d(); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12; renderer.autoClear = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(TUNE.fov, 1, .05, 700);
let map, body, fx, hands, sun, input, match = null, paused = false, scale = 1, waiting = null;

function build() {
  map = buildMap(scene);
  scene.add(new THREE.HemisphereLight(0xc4e0ff, 0xe0a878, 1.55)); sun = new THREE.DirectionalLight(0xffe0b0, 3.5); sun.position.copy(SUN); sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 36, bottom: -36, near: 1, far: 140 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .045; scene.add(sun);
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(); es.background = new THREE.Color(0x8fc0e8); const pl = (c, i, x, y, z, s) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); es.add(m); }; pl(0xffdfae, 9, 5, 6, 3, 1.6); pl(0xd9a070, 1, 0, -11, 0, 9); pl(0xffffff, 2.4, -6, 4, -5, 1.8); const env = pm.fromScene(es, .03).texture;
  buildGuns(); hands = new Hands(env); body = new Body(scene); fx = new Effects(scene); icons(); ui.buildTools(); ui.buildShop(buy); ui.buildSettings(applySetting); ui.buildKeys(); quality(); resize();
}
function icons() { // side views of each gun for the buy menu
  const s = new THREE.Scene(), w = 480, h = 170; s.add(new THREE.HemisphereLight(0xffffff, 0xb08a66, 2.6)); const l = new THREE.DirectionalLight(0xffffff, 3); l.position.set(2, 3, 1); s.add(l); renderer.setPixelRatio(1); renderer.setSize(w, h, false); renderer.setClearColor(0, 0);
  for (const id of Object.keys(guns)) { const g = gunMesh(id); g.geometry.computeBoundingBox(); const b = g.geometry.boundingBox, c = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 5), dz = b.max.z - b.min.z, dy = b.max.y - b.min.y, k = Math.max(dz / w, dy / h) * .54; c.left = -w * k; c.right = w * k; c.top = h * k; c.bottom = -h * k; c.updateProjectionMatrix(); const cy = (b.max.y + b.min.y) / 2, cz = (b.max.z + b.min.z) / 2; c.position.set(2, cy, cz); c.lookAt(0, cy, cz); s.add(g); renderer.clear(); renderer.render(s, c); ui.icons[id] = canvas.toDataURL(); s.remove(g); } renderer.setClearColor(0, 1);
}
function quality() { const q = set.quality, n = q === 'high' ? 4096 : q === 'medium' ? 2048 : 1536; if (sun.shadow.mapSize.x !== n) { sun.shadow.mapSize.set(n, n); sun.shadow.map?.dispose(); sun.shadow.map = null; } renderer.shadowMap.autoUpdate = q === 'high'; renderer.shadowMap.needsUpdate = true; scale = 1; resize(); }
function resize() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, set.quality === 'high' ? 2 : set.quality === 'medium' ? 1.25 : 1) * scale); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (hands) { hands.cam.aspect = w / h; hands.cam.updateProjectionMatrix(); } $('turn').hidden = !(touch && match && h > w); }
addEventListener('resize', resize);
function applySetting(k) { if (k === 'quality') quality(); if (k === 'vol') snd.setVolume(set.vol); }

// ---- what the match reports back ----
const eyeOf = f => ({ x: f.pos.x, y: f.pos.y + 1, z: f.pos.z }), tmp = new THREE.Vector3(), dir = new THREE.Vector3();
let blind = 0, blindMax = 1, shake = 0, deadT = 0, nearCd = 0;
const hooks = {
  met() { ui.banner(match.foe.name, 'is here', 2000); },
  phase(p, was) {
    const [a, b] = match.score(), to = match.rules.to; fx.beacon.visible = false; $('report').hidden = true; map.gates.visible = p.p === 'buy'; $('over').hidden = true; deadT = 0;
    if (p.p === 'buy') { if (was.p === 'over' || was.p === 'wait') $('feed').replaceChildren(); blind = 0; body.fall = 0; input.ads = false; input.tc = false; lastBeacon = false; ui.banner(`Round ${p.r}`, a === to - 1 || b === to - 1 ? 'Match point' : touch ? 'Tap Buy to get a gun' : 'Press B to buy a gun', 2600); snd.play('tick', null, { gain: .5 }); }
    else if (p.p === 'live') { openShop(false); ui.banner('Go', '', 900); snd.play('go', null, { gain: .55, wet: .4 }); }
    else if (p.p === 'end') { const w = p.win === null ? null : (p.win === 0) === match.host, why = { kill: w ? `${match.foe.name} is down` : `${match.foe.name} took it`, beacon: w ? 'You lit the lamp' : 'The lamp was lit', time: w === null ? 'Time ran out, health was equal' : w ? 'Time ran out, you had more health' : 'Time ran out, they had more health' }[p.why]; ui.banner(w === null ? 'Draw' : w ? 'Round won' : 'Round lost', why, 3600, !w); snd.play(w ? 'win' : 'lose', null, { gain: .4, delay: .25 }); }
    else if (p.p === 'over') finish();
  },
  fired(f, w, r, mine) {
    const name = f.cur; if (mine) { hands.fire(w); snd.play(name, null, { gain: w.melee ? .3 : name === 'garud' ? .8 : .55, rate: .97 + Math.random() * .06, wet: .3 }); shake = Math.min(1, shake + (w.rec ? w.rec[0] * .05 : 0)); if (match.bot && !w.melee) match.bot.hear(f.pos, true); hands.tip(cam, tmp); }
    else { body.kick = 1; body.muzzle(tmp); snd.play(name, eyeOf(f), { gain: w.melee ? .5 : 1.5, rate: .97 + Math.random() * .06, wet: .5, ref: 9 }); if (!w.melee) { fx.muzzle(tmp, w.pellets || w.scope ? .9 : .55); ui.pingFoe(f.pos); } }
    if (!w.melee) for (const e of r.ends.slice(0, 5)) fx.tracer(tmp, e); for (const h of r.walls) fx.impact(h); if (r.at) fx.blood(r.at, r.head);
    if (!mine) whizz(r.ends[0]);
  },
  foeFired(name, ends) { const w = WEAPONS[name], o = match.foe.eye(); body.kick = 1; body.muzzle(tmp); snd.play(name, eyeOf(match.foe), { gain: w.melee ? .5 : 1.5, rate: .97 + Math.random() * .06, wet: .5, ref: 9 }); if (w.melee) return; fx.muzzle(tmp, w.pellets || w.scope ? .9 : .55); ui.pingFoe(match.foe.pos); ends.forEach((e, i) => { if (i < 5) fx.tracer(tmp, e); const x = e.x - o.x, y = e.y - o.y, z = e.z - o.z, l = Math.hypot(x, y, z) || 1, h = ray(o, { x: x / l, y: y / l, z: z / l }, l + .2); if (h) fx.impact(h); }); if (ends[0]) whizz(ends[0]); },
  marker(r) { ui.marker(r.head ? 'head' : 'body'); snd.play(r.head ? 'head' : 'hit', null, { gain: r.head ? .5 : .38, wet: 0 }); },
  hurt() { const f = match.foe.pos, m = match.me; ui.hurtFrom(-wrap(Math.atan2(-(f.x - m.pos.x), -(f.z - m.pos.z)) - m.yaw)); snd.play('hurt', null, { gain: .55, wet: 0 }); shake = Math.min(1, shake + .35); lowT = 1; },
  killed(me, weapon, head) { const m = match; if (me) { ui.feed(m.foe.name, m.name, weapon, head, false); snd.play('die', null, { gain: .6 }); deadT = .001; openShop(false); setTimeout(() => { if (match === m && !m.me.alive) ui.report(m, m.foe.name, weapon, head); }, 500); } else { ui.feed(m.name, m.foe.name, weapon, head, true); ui.marker('kill'); snd.play('kill', null, { gain: .45, wet: 0 }); snd.play('die', eyeOf(m.foe), { gain: 1 }); } },
  blinded(s) { blind = Math.max(blind, s); blindMax = Math.max(.6, blind); if (s > .8) snd.play('ring', null, { gain: .18, wet: 0 }); },
  threw(mine) { if (mine) snd.play('dash', null, { gain: .25, rate: 1.5 }); },
  foeStep(v) { snd.step({ ...match.foe.pos }, clamp(v / 5.5, .5, 1.2)); }, foeSound(n, g) { if (['out', 'in', 'land', 'dash', 'equip'].includes(n)) snd.play(n, eyeOf(match.foe), { gain: clamp(g, 0, 1.5), ref: 4 }); },
  wants() { if (!$('over').hidden) $('overNote').textContent = `${match.foe.name} wants to play again.`; else ui.banner('Rematch?', '', 1500); },
  gone(why) { const left = match, host = waiting?.host; stop(); showMenu(why === 'full' ? 'That room already has two players.' : why === 'lost' ? `The connection to ${left.foe.name} was lost.` : `${left.foe.name} left the match.`); if (host && waiting) room(true); }
};
function whizz(e) { const m = match.me, o = match.foe.eye(), c = m.eye(), x = e.x - o.x, y = e.y - o.y, z = e.z - o.z, l = Math.hypot(x, y, z) || 1, t = clamp(((c.x - o.x) * x + (c.y - o.y) * y + (c.z - o.z) * z) / l, 0, l), d = Math.hypot(o.x + x / l * t - c.x, o.y + y / l * t - c.y, o.z + z / l * t - c.z); if (d < 1.3 && nearCd <= 0) { nearCd = .12; snd.play('khanjar', null, { gain: .16, rate: 2.1, wet: 0 }); } }

// ---- match lifecycle ----
function start(o) {
  stop(); match = new Match({ ...o, name: set.name || 'Player', ui: hooks, fx }); const me = match.me;
  me.on = { step: v => { snd.step(null, clamp(v / 5.5, .5, 1.1)); match.send('st', { v: +v.toFixed(1) }); if (match.bot && Math.hypot(me.pos.x - match.foe.pos.x, me.pos.z - match.foe.pos.z) < 13) match.bot.hear(me.pos); }, land: () => { snd.play('land', null, { gain: .3 }); match.send('so', { n: 'land', g: .8 }); shake = Math.min(1, shake + .2); }, reload: () => { snd.play('out', null, { gain: .4 }); match.send('so', { n: 'out', g: .6 }); }, reloaded: () => { snd.play('in', null, { gain: .4 }); snd.play('rack', null, { gain: .32, delay: .12 }); match.send('so', { n: 'in', g: .6 }); }, equip: () => snd.play('equip', null, { gain: .3 }), dry: () => snd.play('dry', null, { gain: .4 }) };
  $('menu').hidden = true; $('hud').hidden = false; $('touch').hidden = !touch; document.body.classList.toggle('touch', touch); input.on = true; body.show(true); if (match.bot) match.begin(); go(); resize(); for (const s of ['shop', 'pause', 'over', 'settings', 'how']) $(s).hidden = true;
}
function stop() { if (!match) return; const m = match; match = null; m.dead = true; m.net?.link && setTimeout(() => m.net.close(), 200); fx.clear(); body.show(false); map.gates.visible = false; world.gatesOn = false; input.on = false; input.unlock(); blind = 0; for (const s of ['hud', 'shop', 'pause', 'over', 'scope', 'touch', 'board', 'turn', 'settings', 'how']) $(s).hidden = true; $('blind').style.opacity = $('pink').style.opacity = $('low').style.opacity = 0; }
async function go() { paused = false; $('pause').hidden = true; snd.initAudio(); snd.setVolume(set.vol); if (touch) { try { await document.documentElement.requestFullscreen?.(); await screen.orientation?.lock?.('landscape'); } catch {} } else if (!(await input.lock()) || !input.locked()) setTimeout(() => { if (match && !input.locked() && $('shop').hidden && $('over').hidden && $('settings').hidden) showPause(); }, 400); }
function showPause() { if (!match || touch && paused) return; paused = true; $('pause').hidden = false; input.unlock(); }
function openShop(v) { if (!match || v && match.phase.p !== 'buy') { if (v) snd.play('no', null, { gain: .3 }); return; } const s = $('shop'); if (s.hidden === !v) return; s.hidden = !v; if (v) { ui.shop(match); input.clear(); input.unlock(); } else if (!paused) { go(); } }
function buy(id) { if (!match || match.phase.p !== 'buy') return; snd.play(match.me.buy(id) ? 'buy' : 'no', null, { gain: .35, wet: 0 }); ui.shop(match); }
function finish() { openShop(false); input.unlock(); const [a, b] = match.score(), w = a > b, o = $('over'); o.querySelector('h2').textContent = w ? 'You win' : 'You lose'; $('overScore').textContent = `${a} : ${b}`; $('overTable').replaceChildren(...ui.table(match).children); $('overNote').textContent = ''; $('bAgain').disabled = false; o.hidden = false; $('pause').hidden = true; paused = false; }
function leave() { match?.leave(); const h = waiting; waiting = null; h?.host?.stop(); net.hangUp !== undefined && setTimeout(net.hangUp, 400); stop(); try { history.replaceState(null, '', location.pathname + location.search); } catch {} showMenu(''); }

// ---- keys that do one thing ----
function act(c, down) {
  if (c === 'lock') { if (!down && match && !paused && $('shop').hidden && $('over').hidden && $('settings').hidden && $('how').hidden && match.phase.p !== 'over') showPause(); return false; }
  if (!match) return false; const m = match.me; if (c === 'Tab') { ui.board(match, down); return true; } if (!down) return false;
  const shopping = !$('shop').hidden; if (shopping) { if (c === 'KeyB' || c === 'Escape' || c === 'Enter') { openShop(false); return true; } if (ui.shopKeys[c]) { buy(ui.shopKeys[c]); return true; } return false; }
  if (c === 'Escape') { if (touch) showPause(); return false; } if (paused) return false;
  switch (c) {
    case 'KeyB': openShop(true); return true; case 'KeyR': m.startReload(); return true; case 'Digit1': m.slot(1); return true; case 'Digit2': m.slot(2); return true; case 'Digit3': m.slot(3); return true;
    case 'next': case 'prev': { const l = [1, 2, 3].filter(s => m.guns[s]), i = l.indexOf(m.w.slot); m.slot(l[(i + (c === 'next' ? 1 : l.length - 1)) % l.length]); return true; }
    case 'KeyE': case 'KeyQ': { const k = c === 'KeyE' ? 'smoke' : 'flash'; if (match.live && m.alive && m.util[k]) { m.util[k]--; match.toss(m, k); } else snd.play('no', null, { gain: .2 }); return true; }
    case 'KeyF': if (match.live && m.tryDash(input.read())) { snd.play('dash', null, { gain: .4 }); match.send('so', { n: 'dash', g: 1.2 }); } return true;
  } return false;
}

// ---- one step of the game ----
const STEP = 1 / 120; let acc = 0, netAcc = 0, lowT = 0, lastBeacon = false, idle = { x: 0, z: 0, jump: false, crouch: false, walk: false, fire: false, ads: false };
function tick(dt) {
  const m = match, me = m.me, playing = !paused && $('shop').hidden && (touch || input.locked()), i = playing ? input.read() : { ...idle }; if (!m.live) i.fire = false;
  me.move(i, dt); const d = me.arms(i, dt); if (d) m.shoot(me, d);
  if (match !== m) return; if (m.bot) { const b = m.bot, j = b.think(me, dt, m.live, m.beacon, (k, f) => m.toss(f, k)); b.move(j, dt); const e = b.arms(j, dt); if (e) m.shoot(b, e); }
}
function update(dt) {
  const m = match, now = performance.now(); m.poseFoe(now); acc = Math.min(.12, acc + dt); while (acc >= STEP && match === m) { acc -= STEP; tick(STEP); } if (match !== m) return false; m.referee(); if (match !== m) return false;
  fx.update(dt, n => { snd.play(n.kind === 'smoke' ? 'smoke' : 'pop', n.p, { gain: n.kind === 'smoke' ? .8 : 1.6, ref: 7 }); m.popped(n); }, p => snd.play('bounce', { ...p }, { gain: .5 }));
  if (m.beacon !== lastBeacon) { lastBeacon = m.beacon; fx.beacon.visible = lastBeacon; if (lastBeacon) { snd.play('beacon', null, { gain: .5, wet: .5 }); ui.banner('The lamp is lit', 'Reach the well and hold it', 2400); } }
  if (m.net) { netAcc += dt; const g = 1 / m.net.link.rate; if (netAcc >= g) { netAcc = netAcc > g * 3 ? 0 : netAcc - g; m.netTick(); } }
  return match === m;
}

// ---- drawing ----
let lit = 1, frames = 0, fpsT = 0, fps = 60, slowFor = 0, seenT = 0, seen = false, menuT = 0;
function draw(dt) {
  const m = match;
  if (!m) { menuT += dt * .045; const a = menuT + 2.5, off = innerWidth > 760 || innerWidth > innerHeight ? .5 : 0; cam.position.set(Math.cos(a) * 15.5, 7.6 + Math.sin(menuT * 1.7) * 1.2, Math.sin(a) * 10.5); cam.lookAt(0, .8, 0); cam.fov = 56; cam.setViewOffset(innerWidth, innerHeight, -Math.min(440, innerWidth) * off, off ? 0 : innerHeight * .28, innerWidth, innerHeight); cam.updateProjectionMatrix(); renderer.clear(); renderer.render(scene, cam); return; }
  if (cam.view) cam.clearViewOffset(); const me = m.me, w = me.w, eye = me.eye(), k = acc / STEP * STEP; shake = Math.max(0, shake - dt * 5); lowT = Math.max(0, lowT - dt * 2.2); nearCd -= dt;
  cam.position.set(eye.x + me.vel.x * k * (me.alive ? 1 : 0), eye.y + me.smooth, eye.z + me.vel.z * k * (me.alive ? 1 : 0));
  let yaw = me.yaw + me.punch.y, pitch = clamp(me.pitch + me.punch.p, -1.54, 1.54), roll = 0; const v = Math.hypot(me.vel.x, me.vel.z);
  if (!me.alive && deadT) { deadT = Math.min(1, deadT + dt * 1.6); const e = 1 - (1 - deadT) ** 2; cam.position.y = eye.y - e * 1.15; roll = e * .5; const f = m.foe.pos; if (m.foe.alive) { me.yaw += wrap(Math.atan2(-(f.x - eye.x), -(f.z - eye.z)) - me.yaw) * ease(3, dt); me.pitch += (.05 - me.pitch) * ease(3, dt); } }
  roll += Math.sin(performance.now() * .05) * shake * .006; cam.rotation.set(pitch + shake * .004 * Math.sin(performance.now() * .07), yaw, roll, 'YXZ');
  const h = set.fov, base = 2 * Math.atan(Math.tan(h * Math.PI / 360) / (16 / 9)) * 180 / Math.PI, z = lerp(1, w.zoom || 1, me.ads), dash = me.dash > 0 ? 5 : 0; cam.fov = lerp(cam.fov, 2 * Math.atan(Math.tan(base * Math.PI / 360) / z) * 180 / Math.PI + dash, ease(40, dt)); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const f = m.foe; body.root.visible = body.shade.visible = m.phase.p !== 'wait'; body.hold(f.cur); body.update({ x: f.pos.x, y: f.pos.y, z: f.pos.z, yaw: f.yaw, pitch: f.pitch, crouch: f.crouch, vx: f.vel.x, vz: f.vel.z, ground: f.ground, alive: f.alive || m.phase.p === 'over', reload: !!f.reload }, dt);
  // your hands go darker in the shade
  const sd = SUN.clone().normalize(), inSun = !ray(cam.position, sd, 60); lit = lerp(lit, inSun ? 1 : .18, ease(7, dt)); hands.update(me, dt, lit);
  renderer.clear(); renderer.render(scene, cam); renderer.clearDepth(); renderer.render(hands.scene, hands.cam);
  cam.getWorldDirection(dir); snd.listen(cam.position, dir);
  // overlay
  seenT -= dt; if (seenT <= 0) { seenT = .1; const fe = f.eye(); const e2 = me.eye(), a = Math.abs(wrap(Math.atan2(-(fe.x - e2.x), -(fe.z - e2.z)) - me.yaw)); seen = me.alive && f.alive && blind <= 0 && a < .95 && (sees(e2, fe) || sees(e2, { x: fe.x, y: f.pos.y + .8, z: fe.z })); ui.minimap(m, seen); }
  if (touch) { const fe = f.pos, e2 = me.eye(), dy = Math.abs(wrap(Math.atan2(-(fe.x - e2.x), -(fe.z - e2.z)) - yaw)), dd = Math.hypot(fe.x - e2.x, fe.z - e2.z); input.calm = seen && dy * dd < .55 ? .5 : 1; }
  ui.hud(m); if (!$('shop').hidden) ui.shop(m); if (!$('board').hidden) ui.board(m, true); const sc = w.scope && me.ads > .85 && me.alive; $('scope').hidden = !sc; const px = Math.tan(me.spread() * Math.PI / 180) / Math.tan(cam.fov * Math.PI / 360) * innerHeight / 2; ui.crosshair(px, sc || !me.alive || (me.ads > .6 && !w.pellets && !w.melee && w.slot === 1));
  if (blind > 0) blind -= dt; $('blind').style.opacity = blind > 0 ? Math.min(1, blind / Math.min(.9, blindMax * .6)) : 0; $('pink').style.opacity = me.alive && world.smokes.some(s => Math.hypot(s.x - cam.position.x, s.y - cam.position.y, s.z - cam.position.z) < s.r * .95) ? .62 : 0; $('low').style.opacity = me.alive ? Math.max(lowT * .8, me.hp <= 30 ? .55 : 0) : .5;
  if (m.phase.p === 'buy' && m.left() < 3.05 && Math.ceil(m.left()) !== beep) { beep = Math.ceil(m.left()); if (beep) snd.play('tick', null, { gain: .4, wet: 0 }); } if (m.phase.p !== 'buy') beep = 0;
}
let beep = 0, last = performance.now();
function frame(t) {
  requestAnimationFrame(frame); const raw = (t - last) / 1000; last = t; const dt = clamp(raw, 0, .1); if (match) update(dt); draw(dt);
  frames++; fpsT += raw; if (fpsT >= .5) { fps = frames / fpsT; frames = 0; fpsT = 0; $('wire').textContent = set.fps && match ? `${Math.round(fps)} fps${match.net ? `\n${Math.round(match.net.rtt)} ms` : ''}` : ''; if (match && !document.hidden) { slowFor = fps < 48 ? slowFor + 1 : Math.max(0, slowFor - 1); if (slowFor > 5 && scale > .55) { scale -= .15; slowFor = 0; resize(); } } }
}
// Browsers freeze hidden tabs. A small worker keeps the match and the connection alive when you switch away.
try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),33)'], { type: 'text/javascript' }))); w.onmessage = () => { if (!document.hidden || !match) return; const t = performance.now(), dt = clamp((t - last) / 1000, 0, .1); last = t; update(dt); }; } catch {}

// ---- menu ----
const note = s => { $('note').textContent = s; };
function page(id) { for (const p of ['home', 'wait', 'invite']) $(p).hidden = p !== id; }
function showMenu(msg) { $('menu').hidden = false; page('home'); note(msg || ''); syncRules(); }
function syncRules() { document.querySelectorAll('#rules fieldset').forEach(f => f.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === +set[f.dataset.set]))); $('rulesNow').textContent = `first to ${set.to}${+set.free ? ', free guns' : ''}`; }
const rules = () => ({ to: +set.to, free: !!+set.free });
const linkFor = c => net.inClaude() ? '' : location.origin + location.pathname + location.search + '#' + c;
function takeName(id) { const v = $(id).value.trim().slice(0, 14); set.name = v || set.name || 'Player ' + (Math.random() * 90 + 10 | 0); $('name').value = $('name2').value = set.name; save(); }
async function room(again) {
  if (!again) { takeName('name'); snd.initAudio(); note(''); page('wait'); $('waitCode').textContent = '·····'; $('waitSay').textContent = 'Opening a room…'; const c = net.code(), w = waiting = { code: c }; $('bCopy').disabled = true;
    try { w.host = await net.hostRoom(c, link => { if (waiting !== w) { link.close(); return; } start({ host: true, link, rules: rules() }); }); } catch (e) { if (waiting === w) { waiting = null; showMenu(e.message); } return; } if (waiting !== w) { w.host.stop(); return; } }
  page('wait'); $('bCopy').disabled = false; const c = waiting.code, l = linkFor(c); $('waitCode').textContent = c; $('waitLink').value = l || c; $('waitLink').hidden = !l; $('bCopy').hidden = $('bWa').hidden = false; $('bCopy').textContent = l ? 'Copy invite link' : 'Copy code'; $('bWa').hidden = !l; $('waitSay').textContent = l ? 'Send this link to your friend. The match starts when they open it.' : 'Ask your friend to open this page and type this code.'; $('bWa').href = 'https://wa.me/?text=' + encodeURIComponent(`${set.name} challenges you to a 1v1 gunfight. Open this and play: ${l}`);
}
async function join(c) { c = net.cleanCode(c); if (c.length < 5) { note('That code looks too short. It has 5 letters and numbers.'); return; } snd.initAudio(); page('wait'); $('waitSay').textContent = 'Joining…'; $('waitCode').textContent = c; $('waitLink').hidden = $('bCopy').hidden = $('bWa').hidden = true; const w = waiting = { code: c }; try { const link = await net.joinRoom(c); if (waiting !== w) { link.close(); return; } waiting = null; start({ host: false, link, rules: rules() }); } catch (e) { if (waiting === w) { waiting = null; showMenu(e.message); } } }
async function find() { takeName('name'); snd.initAudio(); note(''); page('wait'); $('waitSay').textContent = 'Looking for someone…'; $('waitCode').textContent = '· · ·'; $('waitLink').hidden = $('bCopy').hidden = $('bWa').hidden = true; const w = waiting = { find: 1 }; try { w.host = await net.findMatch((link, host) => { if (waiting !== w) { link.close(); return; } waiting = null; start({ host, link, rules: { to: 5, free: false } }); }, () => { if (waiting === w) $('waitSay').textContent = 'You are first in line. The match starts when someone else presses the same button.'; }, () => waiting === w); if (waiting !== w && !match) w.host?.stop?.(); } catch (e) { if (waiting === w) { waiting = null; showMenu(e.message); } } }
function practice(l) { takeName('name'); start({ host: true, level: l, rules: rules() }); }
function wire() {
  const on = (id, f) => $(id).addEventListener('click', f); $('name').value = $('name2').value = set.name; on('bHost', () => room(false)); on('bFind', find); $('fJoin').addEventListener('submit', e => { e.preventDefault(); takeName('name'); join($('codeIn').value); });
  $('levels').addEventListener('click', e => { const l = e.target.dataset.l; if (l) practice(l); }); $('rules').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; set[b.parentElement.dataset.set] = +b.dataset.v; save(); syncRules(); });
  on('bCancel', () => { const w = waiting; waiting = null; w?.host?.stop?.(); net.hangUp(); showMenu(''); }); on('bCopy', async () => { const i = $('waitLink'); try { await navigator.clipboard.writeText(i.value); $('bCopy').textContent = 'Copied'; } catch { i.hidden = false; i.select(); $('bCopy').textContent = 'Press and hold to copy'; } }); on('waitLink', () => $('waitLink').select());
  on('bAccept', () => { takeName('name2'); join(invite); }); on('bDecline', () => { try { history.replaceState(null, '', location.pathname + location.search); } catch {} showMenu(''); });
  for (const b of ['bSet', 'bSet2']) on(b, () => { ui.buildSettings(applySetting); $('settings').hidden = false; }); for (const b of ['bHow', 'bHow2']) on(b, () => { $('how').hidden = false; }); document.querySelectorAll('.shut').forEach(b => b.addEventListener('click', () => { b.closest('.sheet').hidden = true; }));
  on('bFull', () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => note('Full screen is not available here.')); }); on('bShut', () => openShop(false)); on('bBack', go); on('bQuit', leave); on('bLeave', leave); on('bAgain', () => { if (!match) return; if (match.net && !match.again[1]) { $('overNote').textContent = `Waiting for ${match.foe.name}…`; $('bAgain').disabled = true; } match.rematch(); go(); });
  canvas.addEventListener('click', () => { if (match && !touch && !input.locked() && !paused && $('shop').hidden && match.phase.p !== 'over') go(); });
  addEventListener('beforeunload', e => { if (match?.net) { e.preventDefault(); e.returnValue = ''; } }); addEventListener('pagehide', () => { if (match?.net) { match.net.event('by', 1); match.netTick(); } });
  const fromHash = () => { const c = net.cleanCode(location.hash.slice(1)); if (c.length === 5 && !match && !waiting) { invite = c; $('menu').hidden = false; page('invite'); } }; addEventListener('hashchange', fromHash); fromHash(); if (net.inClaude()) $('bFind').hidden = true;
}
let invite = '';
input = new Input(canvas, set, act); input.look = (dy, dp) => { if (!match || paused || !match.me.alive) return; const m = match.me, z = lerp(1, set.adsSens / (m.w.zoom || 1), m.ads), k = set.sens * z * (touch ? 1.6 : 1); m.yaw = wrap(m.yaw + dy * k); m.pitch = clamp(m.pitch + dp * k, -1.5, 1.5); hands.sway(dy * k, -dp * k); };
input.pads($('touch'));
setTimeout(() => { try { build(); wire(); syncRules(); map.gates.visible = false; $('load').style.opacity = 0; $('load').style.pointerEvents = 'none'; setTimeout(() => $('load').remove(), 500); last = performance.now(); requestAnimationFrame(frame); window.__game = { get match() { return match; }, input, set, cam, start, tick, update, draw, body, fx, renderer }; } catch (e) { console.error(e); no3d(); } }, 40);
