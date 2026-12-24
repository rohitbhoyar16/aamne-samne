// Guns, hands and the opponent, all assembled from simple shapes at load.
import * as THREE from '../lib/three.module.min.js';
import { ease, lerp, clamp, wrap, WEAPONS } from './config.js';

const K = 0x3b3d42, D = 0x24262a, S = 0x9aa3ab, B = 0xd9a441, W = 0x9c5f34, R = 0xe2341d, L = 0x54585f;
export class Kit { // collects coloured shapes into one geometry
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new THREE.Vector3(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1));
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m), c = new THREE.Color(color);
    this.p.push(...g.attributes.position.array); this.n.push(...g.attributes.normal.array);
    for (let i = 0; i < g.attributes.position.count; i++) this.c.push(c.r, c.g, c.b);
    return this;
  }
  box(w, h, d, x, y, z, c, o) { return this.add(new THREE.BoxGeometry(w, h, d), c, x, y, z, o); }
  tube(r, len, x, y, z, c, o = {}) { return this.add(new THREE.CylinderGeometry(o.r2 ?? r, r, len, o.n || 14), c, x, y, z, { ...o, rx: -Math.PI / 2 + (o.rx || 0) }); }
  ball(r, x, y, z, c, o) { return this.add(new THREE.SphereGeometry(r, 18, 14), c, x, y, z, o); }
  limb(a, b, r, c, r2 = r) { // capsule from a to b
    const A = new THREE.Vector3(...a), V = new THREE.Vector3(...b).sub(A), len = V.length(), g = new THREE.CylinderGeometry(r2, r, len, 12);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), V.clone().normalize())).translate(A.x + V.x / 2, A.y + V.y / 2, A.z + V.z / 2);
    return this.add(g, c).ball(r, ...a, c).ball(r2, ...b, c);
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
}

function reddot(k, y, z) {
  k.box(.026, .014, .06, 0, y - .028, z, D).box(.003, .036, .026, -.016, y - .002, z, D).box(.003, .036, .026, .016, y - .002, z, D).box(.035, .003, .026, 0, y + .0165, z, D);
}
// hold: where the left hand goes. sight: height of the aiming line. tip: end of the barrel.
const GUNS = {
  katta() { const k = new Kit().box(.032, .036, .2, 0, .02, -.08, K).box(.028, .02, .19, 0, -.004, -.075, D).box(.03, .11, .046, 0, -.062, .0, W, { rx: .22 }).box(.034, .02, .05, 0, -.112, .012, D, { rx: .22 }).tube(.008, .03, 0, .02, -.19, S).box(.004, .012, .008, 0, .044, -.17, R).box(.02, .01, .006, 0, .043, .012, D).box(.033, .008, .12, 0, .012, -.08, B).box(.006, .022, .046, 0, -.026, -.045, D); return { k, sight: .048, tip: -.2, hold: [-.02, -.07, .0], up: 0 }; },
  nagin() { const k = new Kit().box(.03, .05, .12, 0, .01, -.03, S).tube(.03, .06, 0, .012, -.045, L, { n: 6 }).tube(.014, .2, 0, .026, -.18, S).box(.012, .02, .2, 0, .008, -.18, S).box(.012, .012, .2, 0, .046, -.17, D).box(.032, .12, .046, 0, -.066, .035, W, { rx: .38 }).box(.034, .02, .05, 0, -.118, .058, B, { rx: .38 }).box(.005, .014, .01, 0, .056, -.265, R).box(.012, .026, .02, 0, .045, .035, D, { rx: -.4 }).tube(.017, .012, 0, .026, -.275, B); return { k, sight: .06, tip: -.29, hold: [-.02, -.075, .03], up: 0 }; },
  toofan() { const k = new Kit().box(.044, .066, .26, 0, .0, -.05, K).box(.05, .03, .2, 0, .03, -.08, D).tube(.013, .1, 0, .008, -.22, S).tube(.021, .06, 0, .008, -.25, D).box(.026, .2, .04, 0, -.12, -.1, L, { rx: .08 }).box(.032, .1, .042, 0, -.07, .04, D, { rx: -.3 }).box(.014, .018, .18, 0, .012, .16, S).box(.02, .1, .02, 0, -.02, .25, D).box(.046, .01, .15, 0, .008, -.05, B).box(.03, .05, .03, 0, -.045, -.19, W); reddot(k, .082, -.05); return { k, sight: .082, tip: -.29, hold: [0, -.05, -.19], up: .02, stock: 1 }; },
  dhamaka() { const k = new Kit().box(.046, .07, .2, 0, 0, .0, S).tube(.017, .5, 0, .022, -.34, K).tube(.014, .42, 0, -.014, -.3, D).tube(.026, .16, 0, -.014, -.3, W, { n: 10 }).box(.034, .1, .046, 0, -.06, .09, W, { rx: -.5 }).box(.036, .08, .24, 0, -.035, .22, W, { rx: .16 }).box(.038, .09, .02, 0, -.055, .335, D, { rx: .16 }).box(.048, .012, .12, 0, .02, .0, B).box(.006, .012, .01, 0, .046, -.57, R).tube(.02, .02, 0, .022, -.57, B); return { k, sight: .058, tip: -.6, hold: [0, -.035, -.3], up: .02, stock: 1 }; },
  bijli() { const k = new Kit().box(.044, .072, .3, 0, 0, -.04, L).box(.04, .046, .26, 0, .004, -.31, W).tube(.012, .24, 0, .012, -.54, S).tube(.017, .05, 0, .012, -.66, D).box(.028, .09, .07, 0, -.075, -.1, D).box(.03, .1, .044, 0, -.075, .06, W, { rx: -.35 }).box(.036, .07, .24, 0, -.012, .2, W, { rx: .08 }).box(.038, .1, .02, 0, -.025, .325, D).box(.046, .008, .24, 0, .032, -.04, B).tube(.019, .15, 0, .078, -.05, D).tube(.024, .03, 0, .078, -.13, D).box(.014, .03, .02, 0, .05, -.09, D).box(.014, .03, .02, 0, .05, -.01, D); return { k, sight: .078, tip: -.69, hold: [0, -.02, -.32], up: .02, stock: 1, lens: 1 }; },
  vajra() { const k = new Kit().box(.046, .07, .3, 0, 0, -.04, K).box(.05, .03, .22, 0, .026, -.06, D).box(.044, .052, .22, 0, .004, -.3, L).tube(.012, .2, 0, .01, -.5, S).tube(.019, .07, 0, .01, -.6, D).box(.03, .17, .062, 0, -.115, -.11, D, { rx: .2 }).box(.031, .03, .064, 0, -.19, -.127, B, { rx: .2 }).box(.032, .1, .044, 0, -.076, .06, D, { rx: -.36 }).box(.036, .05, .2, 0, .0, .19, K).box(.038, .11, .03, 0, -.022, .3, D).box(.052, .012, .2, 0, .008, -.05, R).box(.046, .006, .2, 0, .034, -.3, B).box(.02, .02, .05, .03, .01, -.02, S); for (let i = 0; i < 4; i++) k.box(.047, .012, .02, 0, .004, -.22 - i * .05, D); reddot(k, .086, -.05); return { k, sight: .086, tip: -.64, hold: [0, -.03, -.31], up: .02, stock: 1 }; },
  garud() { const k = new Kit().box(.046, .07, .32, 0, 0, -.02, K).box(.044, .05, .3, 0, -.01, -.32, W).tube(.014, .5, 0, .014, -.62, D).tube(.024, .1, 0, .014, -.9, L).box(.034, .08, .09, 0, -.07, -.06, D).box(.034, .1, .046, 0, -.07, .1, W, { rx: -.45 }).box(.04, .08, .26, 0, -.02, .25, W, { rx: .08 }).box(.042, .11, .024, 0, -.035, .385, D).box(.03, .03, .16, 0, .035, .24, W).tube(.024, .24, 0, .086, -.05, D).tube(.033, .07, 0, .086, -.19, D).tube(.029, .05, 0, .086, .09, D).box(.016, .036, .024, 0, .052, -.12, S).box(.016, .036, .024, 0, .052, .02, S).tube(.008, .05, .045, .02, .06, S, { ry: Math.PI / 2 }).ball(.013, .07, .012, .06, D).box(.048, .008, .28, 0, .03, -.02, B); return { k, sight: .086, tip: -.96, hold: [0, -.04, -.34], up: .02, stock: 1 }; },
  khanjar() {
    const s = new THREE.Shape(); s.moveTo(0, -.016); s.quadraticCurveTo(.1, -.03, .2, .03); s.quadraticCurveTo(.1, .02, 0, .018); const blade = new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: true, bevelSize: .002, bevelThickness: .003, bevelSegments: 1 }).rotateY(Math.PI / 2);
    const k = new Kit().add(blade, 0xdfe6ea, 0, .0, -.05).box(.03, .07, .018, 0, 0, -.045, B).tube(.013, .1, 0, 0, .01, W).ball(.02, 0, 0, .066, B).tube(.015, .012, 0, 0, .0, R); return { k, sight: 0, tip: -.2, hold: null, up: 0 };
  }
};

let gunMat, skin;
export const guns = {};
export function buildGuns() {
  gunMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .45 }); skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
  for (const id of Object.keys(GUNS)) { const g = GUNS[id](); guns[id] = { ...g, geo: g.k.geo() }; delete guns[id].k; }
}
export const gunMesh = id => { const m = new THREE.Mesh(guns[id].geo, gunMat); m.castShadow = true; return m; };

// First-person gun with sleeves and gloves
export function viewGun(id) {
  const g = guns[id], grp = new THREE.Group(), gun = new THREE.Mesh(g.geo, gunMat); grp.add(gun);
  const glove = 0x2a2d33, cuff = R, sleeve = 0x2f6fb4, k = new Kit(), z = g.stock ? .06 : .02, y = g.stock ? -.075 : -.065;
  const knife = id === 'khanjar';
  k.ball(.036, .004, knife ? -.005 : y, knife ? .02 : z, glove, { sy: 1.25, sz: 1 }).limb([.012, knife ? -.03 : y - .03, z + .03], [.1, -.22, .3], .036, glove, .042).limb([.08, -.185, .24], [.18, -.36, .6], .05, sleeve, .07).limb([.066, -.16, .2], [.082, -.19, .245], .049, cuff, .05);
  for (let i = 0; i < 3; i++) if (!knife) k.ball(.013, -.02, y + .018 - i * .022, z - .026, glove);
  if (g.hold) { const [a, b, c] = g.hold; k.ball(.036, a - .006, b - .012, c, glove, { sx: 1.1, sy: .9, sz: 1.3 }).limb([a - .02, b - .03, c + .03], [a - .12, b - .13, c + .24], .035, glove, .042).limb([a - .1, b - .115, c + .2], [a - .28, b - .3, c + .56], .05, sleeve, .07).limb([a - .088, b - .1, c + .165], [a - .108, b - .122, c + .21], .049, cuff, .05); for (let i = 0; i < 3; i++) k.ball(.012, a + .03, b + .004, c - .026 + i * .024, glove); }
  const hands = new THREE.Mesh(k.geo(), skin); grp.add(hands); grp.userData = { ...g, gun };
  if (g.lens) { const l = new THREE.Mesh(new THREE.CircleGeometry(.017, 20), new THREE.MeshBasicMaterial({ color: 0x9fd4ff, transparent: true, opacity: .16 })); l.position.set(0, .078, .03); grp.add(l); }
  const dot = new THREE.Mesh(new THREE.CircleGeometry(.0011, 12), new THREE.MeshBasicMaterial({ color: 0xff3b22, depthTest: false, transparent: true })); dot.position.set(0, g.sight, -.05); dot.renderOrder = 5; dot.visible = !!g.stock && id !== 'dhamaka' && id !== 'garud'; grp.add(dot);
  return grp;
}

// ---- the opponent ----
const push = (mat, amt) => { mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position+normal*${amt.toFixed(4)};`); }; return mat; };
export class Body {
  constructor(scene, foe = true) { const color = foe ? 0xe2341d : 0x2f7fe0; this.foe = foe;
    const main = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, emissive: foe ? 0x331008 : 0x081833, emissiveIntensity: .5 }), line = push(new THREE.MeshBasicMaterial({ color: foe ? 0xff2a12 : 0x5fb4ff, side: THREE.BackSide, fog: false }), .014);
    this.line = line; this.root = new THREE.Group(); scene.add(this.root);
    const mesh = (k, parent, shadow = true) => { const g = k.geo(), m = new THREE.Mesh(g, main), o = new THREE.Mesh(g, line); m.castShadow = shadow; m.add(o); parent.add(m); return m; };
    const cloth = 0x3a4656, vest = color, gold = 0xffb11f, dark = 0x20242b;
    this.up = new THREE.Group(); this.root.add(this.up);
    const t = new Kit().add(new THREE.CapsuleGeometry(.165, .27, 6, 18), cloth, 0, .16, 0, { sx: 1.18, sz: .8 }).add(new THREE.CapsuleGeometry(.178, .14, 6, 18), vest, 0, .2, 0, { sx: 1.16, sz: .86 }).box(.36, .05, .27, 0, .01, 0, dark).box(.05, .05, .02, 0, .01, -.14, gold);
    for (const s of [-1, 0, 1]) t.box(.085, .11, .05, s * .1, .13, -.155, dark);
    t.add(new THREE.TorusGeometry(.1, .045, 10, 20), gold, 0, .4, -.01, { rx: Math.PI / 2, sz: 1.3 }).box(.09, .26, .03, .1, .28, .15, gold, { rx: .16, rz: .1 }).limb([-.215, .34, 0], [.215, .34, 0], .075, vest);
    this.torso = mesh(t, this.up);
    this.head = new THREE.Group(); this.head.position.y = .52; this.up.add(this.head);
    mesh(new Kit().ball(.135, 0, .02, 0, vest, { sy: 1.1, sz: 1.08 }).ball(.118, 0, .005, -.045, dark, { sy: .62, sx: 1.02 }).box(.05, .05, .27, 0, .15, .0, gold).ball(.09, 0, -.075, -.045, gold, { sy: .7 }), this.head);
    this.aim = new THREE.Group(); this.aim.position.y = .32; this.up.add(this.aim); this.gun = null; this.gunId = '';
    this.arms = mesh(new Kit().limb([.235, 0, 0], [.29, -.17, -.13], .058, cloth, .05).limb([.29, -.17, -.13], [.11, -.07, -.31], .048, cloth, .04).ball(.048, .1, -.065, -.33, dark).limb([-.235, 0, 0], [-.2, -.18, -.24], .058, cloth, .05).limb([-.2, -.18, -.24], [.04, -.055, -.53], .048, cloth, .04).ball(.046, .055, -.05, -.55, dark), this.aim);
    this.legs = [-1, 1].map(s => { const hip = new THREE.Group(); hip.position.x = s * .105; this.root.add(hip); const th = new THREE.Group(), sh = new THREE.Group(); hip.add(th); mesh(new Kit().limb([0, 0, 0], [0, -.42, 0], .088, cloth, .068), th); sh.position.y = -.42; th.add(sh); mesh(new Kit().limb([0, 0, 0], [0, -.38, 0], .066, cloth, .05).box(.1, .09, .24, 0, -.42, -.04, dark).box(.12, .12, .05, 0, -.02, -.06, vest), sh); return { hip, th, sh }; });
    this.jab = 0; this.phase = 0; this.turn = 0; this.fall = 0; this.kick = 0; this.sp = 0;
    this.shade = new THREE.Mesh(new THREE.CircleGeometry(.42, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .28, depthWrite: false })); this.shade.rotation.x = -Math.PI / 2; scene.add(this.shade); this.show(false);
  }
  show(v) { this.root.visible = v; this.shade.visible = v; }
  tag(name) { // a teammate's name over their head
    if (this.label) { this.root.remove(this.label); this.label.material.map.dispose(); this.label.material.dispose(); this.label = null; } if (!name) return;
    const c = document.createElement('canvas'); c.width = 256; c.height = 56; const g = c.getContext('2d'); g.font = '600 38px Khand,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.strokeStyle = 'rgba(8,28,58,.9)'; g.strokeText(name, 128, 30, 244); g.fillStyle = '#bfe2ff'; g.fillText(name, 128, 30, 244);
    const l = this.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, fog: false })); l.scale.set(1.15, .25, 1); l.position.y = 2.12; l.renderOrder = 8; this.root.add(l);
  }
  hold(id) { if (id === this.gunId) return; this.gunId = id; if (this.gun) this.aim.remove(this.gun); this.gun = gunMesh(id); this.gun.scale.setScalar(1.12); this.gun.position.set(.09, .0, id === 'khanjar' ? -.4 : guns[id].stock ? -.32 : -.42); this.aim.add(this.gun); }
  muzzle(v) { if (!this.gun) return v; v.set(0, .015, guns[this.gunId].tip); return this.gun.localToWorld(v); }
  // s: {x,y,z,yaw,pitch,crouch,vx,vz,ground,alive}
  update(s, dt) {
    const r = this.root; r.position.set(s.x, s.y, s.z); this.shade.position.set(s.x, s.y + .02, s.z);
    const sp = Math.hypot(s.vx, s.vz); this.sp = lerp(this.sp, sp, ease(14, dt));
    if (!s.alive) { this.fall = Math.min(1, this.fall + dt * 2.1); } else this.fall = 0;
    const f = this.fall, e = f < 1 ? 1 - (1 - f) ** 2 : 1;
    r.rotation.set(0, s.yaw, 0); r.rotateX(e * 1.5); r.position.y += e * .14; if (f) { r.position.x += Math.sin(s.yaw) * e * .25; r.position.z += Math.cos(s.yaw) * e * .25; }
    // legs follow the direction of travel, the chest follows the aim
    let dir = sp > .3 ? wrap(Math.atan2(-s.vx, -s.vz) - s.yaw) : 0, back = 1; if (Math.abs(dir) > 1.75) { dir = wrap(dir + Math.PI); back = -1; }
    this.turn = lerp(this.turn, clamp(dir, -1.2, 1.2), ease(12, dt));
    this.phase += dt * back * (3.2 + this.sp * 1.75); const c = s.crouch, hipY = .9 - .4 * c - (this.sp > .5 ? .03 : 0), stride = Math.min(.36, this.sp * .075), air = s.ground ? 0 : 1;
    this.legs.forEach((l, i) => {
      const p = this.phase + i * Math.PI, q = Math.min(1, this.sp / 1.5);
      let fz = -Math.sin(p) * stride * q + (i ? .1 : -.12) * (1 - q) + (c * (i ? .14 : -.16)) * (1 - q), fy = .09 + Math.max(0, Math.cos(p)) * .17 * q + air * (i ? .28 : .14);
      const dy = hipY - fy, d = Math.min(.8, Math.hypot(dy, fz)), a = .42, b = .39, k1 = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), k2 = Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1));
      l.hip.position.y = hipY; l.hip.rotation.y = this.turn; l.th.rotation.x = Math.atan2(-fz, dy) + k1; l.sh.rotation.x = -(Math.PI - k2);
    });
    const bob = Math.abs(Math.sin(this.phase)) * .025 * Math.min(1, this.sp / 3); this.up.position.y = hipY + .1 + bob - .14 * c; this.up.rotation.set(-.06 - .16 * c, this.turn * .25, 0);
    this.kick = lerp(this.kick, 0, ease(16, dt)); this.aim.rotation.set(s.pitch + .06 + .16 * c + this.kick * .1, -this.turn * .25, 0); this.aim.position.z = this.kick * .05; this.head.rotation.set(s.pitch * .75 + .1 * c, -this.turn * .25, 0);
    this.head.position.y = .52 + (1.62 - .54 * c - .02 - (this.up.position.y + .52));
    if (this.jab > 0) { this.jab -= dt * 3; this.aim.rotation.y -= Math.sin(this.jab * 3.1) * .8; this.aim.position.z -= Math.sin(this.jab * 3.1) * .25; }
    if (s.reload) { this.aim.rotation.x -= .5; this.aim.rotation.z = .3; } else this.aim.rotation.z = 0;
  }
}

export function fistModel() { const k = new Kit(), g = 0x2a2d33; k.ball(.043, 0, 0, 0, g, { sx: 1.1, sy: .95, sz: 1.2 }).limb([0, -.01, .04], [-.05, -.08, .3], .038, g, .045).limb([-.045, -.07, .26], [-.13, -.2, .62], .052, 0x2f6fb4, .072).limb([-.04, -.062, .22], [-.05, -.075, .275], .051, R, .052); for (let i = 0; i < 4; i++) k.ball(.015, -.03 + i * .02, .004, -.045, g); return new THREE.Mesh(k.geo(), skin); }
export function droneModel() {
  const g = new THREE.Group(), k = new Kit().box(.42, .13, .3, 0, 0, 0, 0xf4efe4).box(.3, .06, .22, 0, .09, 0, 0x2b2e35).box(.1, .08, .06, 0, -.02, -.18, 0x15171b).ball(.035, 0, -.02, -.215, 0x4fc3ff); g.rotors = [];
  for (const x of [-1, 1]) for (const z of [-1, 1]) { k.limb([x * .15, .02, z * .1], [x * .42, .05, z * .34], .022, 0x2b2e35).tube(.035, .07, x * .42, .08, z * .34, 0x2b2e35, { rx: Math.PI / 2 }); const r = new THREE.Mesh(new THREE.CircleGeometry(.22, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.set(x * .42, .125, z * .34); g.add(r); g.rotors.push(r); }
  k.limb([0, -.05, 0], [0, -.2, 0], .008, 0x6b4527).ball(.17, 0, -.36, 0, 0xc9a24d, { sy: 1.1 }).ball(.07, 0, -.19, 0, 0xc9a24d); const m = new THREE.Mesh(k.geo(), gunMat.clone()); m.material.metalness = .1; m.material.roughness = .6; m.castShadow = true; g.add(m);
  const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.font = '700 56px Khand,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#7a1410'; q.fillText('₹', 32, 36); const t = new THREE.CanvasTexture(c); for (const a of [0, Math.PI]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.2, .2), new THREE.MeshBasicMaterial({ map: t, transparent: true })); p.position.set(0, -.36, Math.cos(a) * .178); p.rotation.y = a; g.add(p); }
  const l = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3020 })); l.position.set(0, .14, .1); g.add(l); g.light = l; g.visible = false; g.scale.setScalar(1.25); return g;
}
