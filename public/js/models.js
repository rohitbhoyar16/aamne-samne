// Guns, hands and the opponent, all assembled from simple shapes at load.
import * as THREE from '../lib/three.module.min.js';
import { ease, lerp, clamp, wrap, WEAPONS } from './config.js';
import { glowing, HOT } from './surface.js';

let K = 0x3b3d42, D = 0x24262a, S = 0x9aa3ab, B = 0xd9a441, W = 0x9c5f34, R = 0xe2341d, L = 0x54585f;
const PLAIN = [K, D, S, B, W, R, L];
// Gun skins: the seven colours a gun is built from, and the level that opens each one
export const SKINS = {
  plain: { name: 'Plain', lv: 1, c: PLAIN }, truck: { name: 'Truck Art', lv: 2, c: [0xd8321e, 0x1d2f6b, 0xf5c518, 0x1f9a55, 0xe85d9a, 0xffffff, 0x1f7fc4] }, neelam: { name: 'Blue Pottery', lv: 4, c: [0xe9eef2, 0x1b4fa0, 0xd9e4ee, 0x2f8fd0, 0x1f3f8f, 0xf0b52a, 0x5fa8dc] },
  kesar: { name: 'Kesar', lv: 6, c: [0xf08a1c, 0x2a1a12, 0xf7c063, 0xffe0a0, 0x6b1f14, 0xd8321e, 0xc9540f] }, mor: { name: 'Mor Pankh', lv: 9, c: [0x0f6f78, 0x12304f, 0x36b08a, 0xe0b23a, 0x1c4f8f, 0x7a3fb0, 0x1f9a8a] }, holi: { name: 'Holi', lv: 12, c: [0xf0418f, 0x5a2fb0, 0x2fc4e0, 0xffd52a, 0x35b04a, 0xff7a1c, 0xb03fd0] },
  madhubani: { name: 'Madhubani', lv: 15, c: [0xf3e2bd, 0x1c1c22, 0xb8322a, 0x2c4f8c, 0xc9782a, 0x2f7f4a, 0xe8cf9a] }, raat: { name: 'Kaali Raat', lv: 18, c: [0x17181c, 0x0d0e11, 0x2c2f36, 0x8f1d14, 0x1f2126, 0xff3a1e, 0x24272d] }, sona: { name: 'Sona', lv: 25, c: [0xe0a92e, 0x8f5f12, 0xffe08a, 0xfff0b8, 0xb5761c, 0xd8321e, 0xf0c04a] }
};
const paint = c => { [K, D, S, B, W, R, L] = c; };
export class Kit { // collects coloured shapes into one geometry
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new THREE.Vector3(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1));
    const g = (geo.index ? geo.toNonIndexed() : geo.clone()).applyMatrix4(m), c = new THREE.Color(color).multiplyScalar(HOT[color] || 1);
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
  dunali() { const k = new Kit().box(.05, .06, .16, 0, .002, .02, S).tube(.0155, .44, -.0165, .018, -.28, K).tube(.0155, .44, .0165, .018, -.28, K).box(.012, .008, .44, 0, .034, -.28, D).box(.046, .034, .2, 0, -.012, -.2, W).box(.034, .1, .046, 0, -.056, .1, W, { rx: -.5 }).box(.036, .082, .24, 0, -.034, .23, W, { rx: .16 }).box(.038, .092, .02, 0, -.055, .345, D, { rx: .16 }).box(.052, .012, .1, 0, .01, .02, B).box(.006, .012, .01, 0, .044, -.49, R).tube(.017, .02, -.0165, .018, -.49, B).tube(.017, .02, .0165, .018, -.49, B); return { k, sight: .052, tip: -.52, hold: [0, -.03, -.22], up: .02, stock: 1 }; },
  cheetah() { const k = new Kit().box(.044, .066, .28, 0, 0, -.03, W).box(.047, .03, .24, 0, .026, -.05, D).box(.04, .044, .2, 0, .002, -.27, B).tube(.011, .22, 0, .01, -.47, S).tube(.017, .05, 0, .01, -.57, D).box(.028, .15, .055, 0, -.105, -.1, D, { rx: .32 }).box(.03, .1, .042, 0, -.074, .06, D, { rx: -.36 }).box(.02, .02, .2, 0, .02, .2, S).box(.02, .02, .18, 0, -.03, .19, S, { rx: .2 }).box(.034, .11, .02, 0, -.012, .3, D); for (let i = 0; i < 7; i++) k.box(.046, .012, .016, 0, .012 - (i % 2) * .024, -.1 + i * .026, K); reddot(k, .082, -.05); return { k, sight: .082, tip: -.61, hold: [0, -.03, -.28], up: .02, stock: 1 }; },
  ullu() { const k = new Kit().box(.044, .07, .3, 0, 0, -.03, D).box(.042, .046, .22, 0, .002, -.29, L).tube(.027, .32, 0, .012, -.55, K).tube(.029, .02, 0, .012, -.4, B).tube(.029, .02, 0, .012, -.7, B).box(.028, .11, .06, 0, -.085, -.1, D, { rx: .1 }).box(.03, .1, .044, 0, -.075, .06, W, { rx: -.35 }).box(.036, .066, .22, 0, -.01, .19, W, { rx: .06 }).box(.038, .1, .02, 0, -.024, .31, D).tube(.021, .19, 0, .082, -.05, D).tube(.029, .05, 0, .082, -.16, D).tube(.025, .04, 0, .082, .06, D).box(.014, .034, .022, 0, .05, -.1, S).box(.014, .034, .022, 0, .05, .0, S).ball(.008, -.023, .012, -.02, B).ball(.008, .023, .012, -.02, B); return { k, sight: .082, tip: -.72, hold: [0, -.03, -.3], up: .02, stock: 1, lens: 1 }; },
  sher() { const k = new Kit().box(.056, .085, .34, 0, 0, -.03, K).box(.06, .03, .3, 0, .045, -.04, D).tube(.016, .36, 0, .014, -.44, S).tube(.026, .24, 0, .014, -.34, L, { n: 8 }).tube(.021, .07, 0, .014, -.64, D).box(.1, .1, .12, -.02, -.1, -.08, W).box(.104, .02, .124, -.02, -.05, -.08, B).box(.034, .1, .046, 0, -.085, .1, D, { rx: -.36 }).box(.044, .08, .2, 0, -.005, .24, W).box(.046, .12, .024, 0, -.02, .35, D).box(.012, .06, .16, .0, .1, -.02, D).box(.008, .16, .008, -.03, -.07, -.52, S, { rz: -.3 }).box(.008, .16, .008, .03, -.07, -.52, S, { rz: .3 }).box(.062, .01, .2, 0, .005, -.05, R); for (let i = 0; i < 5; i++) k.tube(.007, .03, -.045 + i * .008, .0 - i * .012, -.06, B); reddot(k, .118, .0); return { k, sight: .118, tip: -.68, hold: [0, -.04, -.3], up: .02, stock: 1 }; },
  agni() { const k = new Kit().tube(.052, .78, 0, .03, -.12, L).tube(.062, .06, 0, .03, -.5, R).tube(.062, .05, 0, .03, .26, D).tube(.056, .05, 0, .03, -.2, B).tube(.056, .05, 0, .03, .06, B).add(new THREE.ConeGeometry(.045, .16, 14), R, 0, .03, -.6, { rx: -Math.PI / 2 }).box(.034, .11, .046, 0, -.07, .02, W, { rx: -.2 }).box(.034, .1, .046, 0, -.065, -.24, W).box(.02, .07, .03, -.06, .09, -.14, D).box(.03, .03, .1, -.06, .12, -.14, D); return { k, sight: .12, tip: -.68, hold: [0, -.07, -.24], up: .02, stock: 1 }; },
  talwar() { const s = new THREE.Shape(); s.moveTo(0, -.018); s.quadraticCurveTo(.38, -.05, .74, .07); s.quadraticCurveTo(.4, .0, 0, .018); const b = new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: true, bevelSize: .002, bevelThickness: .003, bevelSegments: 1 }).rotateY(Math.PI / 2); const k = new Kit().add(b, 0xe4ebef, 0, 0, -.05).box(.02, .13, .02, 0, 0, -.045, B).tube(.013, .11, 0, 0, .015, R).add(new THREE.CylinderGeometry(.036, .036, .012, 14), B, 0, 0, .075, { rx: Math.PI / 2 }).ball(.012, 0, 0, .09, B).box(.008, .008, .1, 0, -.055, .02, B); return { k, sight: 0, tip: -.75, hold: null, up: 0 }; },
  lathi() { const k = new Kit().tube(.017, 1.25, 0, 0, -.42, W, { r2: .014 }).tube(.02, .05, 0, 0, -1.02, B).tube(.02, .05, 0, 0, .16, B); for (let i = 0; i < 4; i++) k.tube(.0185, .012, 0, 0, -.2 - i * .2, L); return { k, sight: 0, tip: -1, hold: null, up: 0 }; },
  khanjar() {
    const s = new THREE.Shape(); s.moveTo(0, -.016); s.quadraticCurveTo(.1, -.03, .2, .03); s.quadraticCurveTo(.1, .02, 0, .018); const blade = new THREE.ExtrudeGeometry(s, { depth: .004, bevelEnabled: true, bevelSize: .002, bevelThickness: .003, bevelSegments: 1 }).rotateY(Math.PI / 2);
    const k = new Kit().add(blade, 0xdfe6ea, 0, .0, -.05).box(.03, .07, .018, 0, 0, -.045, B).tube(.013, .1, 0, 0, .01, W).ball(.02, 0, 0, .066, B).tube(.015, .012, 0, 0, .0, R); return { k, sight: 0, tip: -.2, hold: null, up: 0 };
  }
};

let gunMat, skin;
export const guns = {};
export function buildGuns() {
  gunMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .45 }); skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 });
  for (const id of Object.keys(GUNS)) { const g = GUNS[id](); guns[id] = { ...g, geo: g.k.geo(), sk: {} }; delete guns[id].k; }
}
export function gunGeo(id, sk) { const g = guns[id]; if (!sk || sk === 'plain' || !SKINS[sk]) return g.geo; if (!g.sk[sk]) { paint(SKINS[sk].c); g.sk[sk] = GUNS[id]().k.geo(); paint(PLAIN); } return g.sk[sk]; }
export const gunMesh = (id, sk) => { const m = new THREE.Mesh(gunGeo(id, sk), gunMat); m.castShadow = true; return m; };

// First-person gun with sleeves and gloves
export function viewGun(id) {
  const g = guns[id], grp = new THREE.Group(), gun = new THREE.Mesh(g.geo, gunMat); grp.add(gun);
  const glove = 0x2a2d33, cuff = R, sleeve = 0x2f6fb4, k = new Kit(), z = g.stock ? .06 : .02, y = g.stock ? -.075 : -.065;
  const knife = !g.stock && !g.hold;
  k.ball(.036, .004, knife ? -.005 : y, knife ? .02 : z, glove, { sy: 1.25, sz: 1 }).limb([.012, knife ? -.03 : y - .03, z + .03], [.1, -.22, .3], .036, glove, .042).limb([.08, -.185, .24], [.18, -.36, .6], .05, sleeve, .07).limb([.066, -.16, .2], [.082, -.19, .245], .049, cuff, .05);
  for (let i = 0; i < 3; i++) if (!knife) k.ball(.013, -.02, y + .018 - i * .022, z - .026, glove);
  if (g.hold) { const [a, b, c] = g.hold; k.ball(.036, a - .006, b - .012, c, glove, { sx: 1.1, sy: .9, sz: 1.3 }).limb([a - .02, b - .03, c + .03], [a - .12, b - .13, c + .24], .035, glove, .042).limb([a - .1, b - .115, c + .2], [a - .28, b - .3, c + .56], .05, sleeve, .07).limb([a - .088, b - .1, c + .165], [a - .108, b - .122, c + .21], .049, cuff, .05); for (let i = 0; i < 3; i++) k.ball(.012, a + .03, b + .004, c - .026 + i * .024, glove); }
  const hands = new THREE.Mesh(k.geo(), skin); grp.add(hands); grp.userData = { ...g, gun };
  if (g.lens) { const l = new THREE.Mesh(new THREE.CircleGeometry(.017, 20), new THREE.MeshBasicMaterial({ color: 0x9fd4ff, transparent: true, opacity: .16 })); l.position.set(0, .078, .03); grp.add(l); }
  const dot = new THREE.Mesh(new THREE.CircleGeometry(.0011, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, .5, .2), depthTest: false, transparent: true })); dot.position.set(0, g.sight, -.05); dot.renderOrder = 5; dot.visible = !!g.stock && !['dhamaka', 'garud', 'dunali', 'agni'].includes(id); grp.add(dot);
  return grp;
}

// ---- the opponent ----
const push = (mat, amt) => { mat.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position+normal*${amt.toFixed(4)};`); }; return mat; };
export class Body {
  // look: an outfit for the islands. Without one you get the red or blue of the arena.
  constructor(scene, foe = true, look = null) { const color = look ? look.vest : foe ? 0xe2341d : 0x2f7fe0; this.foe = foe; this.look = look;
    const main = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .7, emissive: look ? 0 : foe ? 0x331008 : 0x081833, emissiveIntensity: .5 }), line = push(new THREE.MeshBasicMaterial({ color: new THREE.Color(foe ? 0xff2a12 : 0x5fb4ff).multiplyScalar(foe ? 1.5 : 1.25), side: THREE.BackSide, fog: false }), .014);
    this.line = line; this.root = new THREE.Group(); this.root.rotation.order = 'YXZ'; scene.add(this.root);
    const mesh = (k, parent, shadow = true) => { const g = k.geo(), m = new THREE.Mesh(g, main), o = new THREE.Mesh(g, line); m.castShadow = shadow; if (!look || look.line) m.add(o); parent.add(m); return m; };
    const cloth = look ? look.cloth : 0x3a4656, vest = color, gold = look ? look.gold : 0xffb11f, dark = look ? look.dark : 0x20242b, skin = look?.skin || 0xa8714a, trouser = look?.legs ?? cloth, hands = look ? skin : dark;
    this.up = new THREE.Group(); this.root.add(this.up);
    const t = new Kit().add(new THREE.CapsuleGeometry(.165, .27, 6, 18), cloth, 0, .16, 0, { sx: 1.18, sz: .8 }).add(new THREE.CapsuleGeometry(.178, .14, 6, 18), vest, 0, .2, 0, { sx: 1.16, sz: .86 }).box(.36, .05, .27, 0, .01, 0, dark).box(.05, .05, .02, 0, .01, -.14, gold);
    if (!look || look.gear) for (const s of [-1, 0, 1]) t.box(.085, .11, .05, s * .1, .13, -.155, dark);
    if (look?.pack) t.box(.3, .36, .16, 0, .2, .21, look.pack).box(.24, .12, .06, 0, .12, .31, dark); if (look?.sash) t.limb([-.17, .36, -.13], [.16, .02, -.15], .03, look.sash).limb([-.17, .36, .13], [.16, .02, .15], .03, look.sash);
    if (!look || look.scarf) t.add(new THREE.TorusGeometry(.1, .045, 10, 20), look?.scarf || gold, 0, .4, -.01, { rx: Math.PI / 2, sz: 1.3 }).box(.09, .26, .03, .1, .28, .15, look?.scarf || gold, { rx: .16, rz: .1 }); t.limb([-.215, .34, 0], [.215, .34, 0], .075, vest);
    if (look?.skirt) { const g = new Kit().add(new THREE.CylinderGeometry(.185, .27, .78, 14), look.skirt, 0, -.39, 0, { sz: .85 }).add(new THREE.CylinderGeometry(.272, .278, .06, 14), look.hem || gold, 0, -.76, 0, { sz: .85 }); this.skirt = mesh(g, this.up); }
    this.torso = mesh(t, this.up);
    this.head = new THREE.Group(); this.head.position.y = .52; this.up.add(this.head);
    if (look) mesh(headOf(look, skin), this.head); else mesh(new Kit().ball(.135, 0, .02, 0, vest, { sy: 1.1, sz: 1.08 }).ball(.118, 0, .005, -.045, dark, { sy: .62, sx: 1.02 }).box(.05, .05, .27, 0, .15, .0, gold).ball(.09, 0, -.075, -.045, gold, { sy: .7 }), this.head);
    this.aim = new THREE.Group(); this.aim.position.y = .32; this.up.add(this.aim); this.gun = null; this.gunId = '';
    this.arms = mesh(new Kit().limb([.235, 0, 0], [.29, -.17, -.13], .058, cloth, .05).limb([.29, -.17, -.13], [.11, -.07, -.31], .048, cloth, .04).ball(.048, .1, -.065, -.33, hands).limb([-.235, 0, 0], [-.2, -.18, -.24], .058, cloth, .05).limb([-.2, -.18, -.24], [.04, -.055, -.53], .048, cloth, .04).ball(.046, .055, -.05, -.55, hands), this.aim);
    this.legs = [-1, 1].map(s => { const hip = new THREE.Group(); hip.position.x = s * .105; this.root.add(hip); const th = new THREE.Group(), sh = new THREE.Group(); hip.add(th); mesh(new Kit().limb([0, 0, 0], [0, -.42, 0], look?.wide ? .105 : .088, trouser, look?.wide ? .09 : .068), th); sh.position.y = -.42; th.add(sh); { const q = new Kit().limb([0, 0, 0], [0, -.38, 0], look?.wide ? .08 : .066, look?.bare ? skin : trouser, .05).box(.1, .09, .24, 0, -.42, -.04, look?.bare ? skin : dark); if (!look || look.gear) q.box(.12, .12, .05, 0, -.02, -.06, vest); mesh(q, sh); } return { hip, th, sh }; });
    this.jab = 0; this.phase = 0; this.turn = 0; this.fall = 0; this.kick = 0; this.sp = 0;
    this.shade = new THREE.Mesh(new THREE.CircleGeometry(.42, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .28, depthWrite: false })); this.shade.rotation.x = -Math.PI / 2; if (!look) scene.add(this.shade); this.show(false);
  }
  show(v) { this.root.visible = v; this.shade.visible = v; }
  tag(name) { // a teammate's name over their head
    if (this.label) { this.root.remove(this.label); this.label.material.map.dispose(); this.label.material.dispose(); this.label = null; } if (!name) return;
    const c = document.createElement('canvas'); c.width = 256; c.height = 56; const g = c.getContext('2d'); g.font = '600 38px Khand,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 7; g.strokeStyle = 'rgba(8,28,58,.9)'; g.strokeText(name, 128, 30, 244); g.fillStyle = '#bfe2ff'; g.fillText(name, 128, 30, 244);
    const l = this.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: new THREE.Color(1.5, 1.5, 1.5), transparent: true, depthTest: false, fog: false })); l.scale.set(1.15, .25, 1); l.position.y = 2.12; l.renderOrder = 8; this.root.add(l);
  }
  hold(id, sk = this.skin) { if (id === this.gunId && sk === this.skin) return; this.skin = sk; this.gunId = id; if (this.gun) this.aim.remove(this.gun); if (this.arms) this.arms.visible = !!id; if (this.idle) this.idle.visible = !id; if (!id) { this.gun = null; return; } this.gun = gunMesh(id, sk); this.gun.scale.setScalar(1.12); this.gun.position.set(.09, .0, guns[id].stock ? -.32 : guns[id].hold ? -.42 : -.4); if (!guns[id].hold && !guns[id].stock) this.gun.rotation.x = id === 'khanjar' ? 0 : .9; this.aim.add(this.gun); }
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
    if (this.skirt) this.skirt.scale.y = 1 - .42 * c;
    if (s.sit) { this.legs.forEach((l, i) => { l.hip.position.y = .12; l.hip.rotation.y = (i ? -1 : 1) * (s.sit === 2 ? .42 : .08); l.th.rotation.x = s.sit === 2 ? 1.15 : 1.4; l.sh.rotation.x = s.sit === 2 ? -1.35 : -1.25; }); this.up.position.y = .16; this.up.rotation.set(s.sit === 2 ? -.12 : .04, 0, 0); this.aim.rotation.set(s.pitch * .5, 0, 0); this.head.position.y = .52; this.head.rotation.set(0, 0, 0); if (this.skirt) this.skirt.scale.y = .3; return; }
    if (this.idle) { const q = Math.min(1, this.sp / 1.5); this.idle.children.forEach((a, i) => { a.rotation.x = Math.sin(this.phase + i * Math.PI) * .55 * q + (s.wave && i ? 2.6 + Math.sin(this.phase * 0 + performance.now() * .009) * .25 : 0); }); }
    const bob = Math.abs(Math.sin(this.phase)) * .025 * Math.min(1, this.sp / 3); this.up.position.y = hipY + .1 + bob - .14 * c; this.up.rotation.set(-.06 - .16 * c, this.turn * .25, 0);
    this.kick = lerp(this.kick, 0, ease(16, dt)); this.aim.rotation.set(s.pitch + .06 + .16 * c + this.kick * .1, -this.turn * .25, 0); this.aim.position.z = this.kick * .05; this.head.rotation.set(s.pitch * .75 + .1 * c, -this.turn * .25, 0);
    this.head.position.y = .52 + (1.62 - .54 * c - .02 - (this.up.position.y + .52));
    if (this.jab > 0) { this.jab -= dt * 3; this.aim.rotation.y -= Math.sin(this.jab * 3.1) * .8; this.aim.position.z -= Math.sin(this.jab * 3.1) * .25; }
    if (s.reload) { this.aim.rotation.x -= .5; this.aim.rotation.z = .3; } else this.aim.rotation.z = 0;
  }
}

// Faces, hair and headgear
function headOf(l, skin) {
  const k = new Kit(), hair = l.hair ?? 0x1c1512, c = l.hc ?? l.gold; k.ball(.118, 0, .0, -.01, skin, { sy: 1.16, sz: 1.02 }).ball(.024, 0, -.012, -.128, skin, { sy: 1.2 }).add(new THREE.CylinderGeometry(.05, .055, .1, 10), skin, 0, -.13, .01); for (const s of [-1, 1]) k.ball(.013, s * .043, .024, -.113, 0x16110e).box(.036, .008, .01, s * .043, .05, -.118, hair).ball(.022, s * .118, 0, 0, skin);
  if (l.stache) k.box(.075, .017, .02, 0, -.045, -.122, hair).box(.02, .014, .016, -.044, -.038, -.114, hair, { rz: -.5 }).box(.02, .014, .016, .044, -.038, -.114, hair, { rz: .5 }); if (l.beard) k.ball(.1, 0, -.075, -.022, l.beard, { sy: .8, sz: 1.05 }); if (l.bindi) k.ball(.008, 0, .062, -.122, 0xd8321e); if (l.specs) for (const s of [-1, 1]) k.add(new THREE.TorusGeometry(.024, .004, 5, 12), 0x14161a, s * .043, .024, -.125);
  switch (l.hat) {
    case 'safa': k.ball(.137, 0, .075, .01, c, { sy: .72 }).add(new THREE.TorusGeometry(.115, .042, 8, 18), l.hc2 || c, 0, .06, 0, { rx: 1.45 }).add(new THREE.TorusGeometry(.098, .04, 8, 18), c, 0, .115, .01, { rx: 1.7, ry: .2 }).add(new THREE.TorusGeometry(.07, .036, 8, 16), l.hc2 || c, 0, .155, .012, { rx: 1.5 }).box(.07, .34, .02, .03, -.06, .14, c, { rx: .12 }); break;
    case 'pagdi': k.ball(.15, 0, .085, .01, c, { sy: .78 }); for (let i = 0; i < 4; i++) k.add(new THREE.TorusGeometry(.132 - i * .016, .026, 6, 18), i % 2 ? l.hc2 || c : c, 0, .06 + i * .036, .005, { rx: 1.35 + i * .1 }); if (l.fan) k.add(new THREE.CircleGeometry(.11, 9, .5, 2.2), l.hc2 || c, 0, .19, 0).add(new THREE.CircleGeometry(.11, 9, .5, 2.2), l.hc2 || c, 0, .19, 0, { ry: Math.PI }); break;
    case 'topi': k.ball(.124, 0, .02, .014, hair, { sy: 1.06 }).add(new THREE.CylinderGeometry(.118, .13, .085, 16), c, 0, .1, 0).box(.16, .07, .02, 0, .098, -.12, l.hc2 || 0xd8321e); break;
    case 'gandhi': k.ball(.124, 0, .02, .014, hair, { sy: 1.06 }).box(.13, .07, .25, 0, .125, 0, 0xf8f5ea); break;
    case 'gamcha': k.ball(.128, 0, .05, .012, c, { sy: .86 }).add(new THREE.TorusGeometry(.116, .026, 7, 18), l.hc2 || c, 0, .05, 0, { rx: 1.45 }).ball(.035, 0, .03, .14, c).box(.05, .2, .015, .03, -.06, .155, c).box(.05, .16, .015, -.03, -.05, .155, l.hc2 || c); break;
    case 'cap': k.ball(.128, 0, .045, .008, c, { sy: .9 }).box(.16, .014, .11, 0, .055, -.15, l.hc2 || c); break;
    case 'police': k.ball(.124, 0, .02, .014, hair).add(new THREE.CylinderGeometry(.15, .125, .06, 16), c, 0, .12, 0).box(.16, .012, .08, 0, .088, -.14, 0x16181c).box(.04, .04, .01, 0, .12, -.145, 0xe0b040); break;
    case 'helmet': k.ball(.142, 0, .045, .008, c, { sy: .92, sz: 1.06 }).add(new THREE.TorusGeometry(.132, .012, 6, 18), l.dark, 0, .03, 0, { rx: 1.57 }); break;
    case 'straw': k.ball(.124, 0, .02, .014, hair).add(new THREE.CylinderGeometry(.09, .27, .09, 16), 0xd9b768, 0, .1, 0).ball(.09, 0, .13, 0, 0xd9b768, { sy: .7 }); break;
    case 'bun': k.ball(.127, 0, .028, .018, hair, { sy: 1.05 }).ball(.055, 0, .02, .14, hair).add(new THREE.TorusGeometry(.05, .014, 6, 12), 0xffffff, 0, .02, .15); break;
    case 'braid': k.ball(.127, 0, .028, .018, hair, { sy: 1.05 }); for (let i = 0; i < 6; i++) k.ball(.034 - i * .002, .02, -.06 - i * .055, .125, hair); break;
    case 'pallu': k.ball(.127, 0, .028, .01, hair, { sy: 1.03 }).ball(.142, 0, .035, .03, c, { sy: 1.05 }).box(.24, .3, .05, 0, -.14, .1, c); break;
    default: k.ball(.127, 0, .03, .014, hair, { sy: 1.04 });
  }
  if (l.mask) k.ball(.122, 0, -.055, -.016, l.mask, { sy: .72, sz: 1.06 }).box(.1, .12, .02, 0, -.15, -.09, l.mask); return k;
}
export function bareArms(b, look) { // arms hanging at the sides, for people without a gun
  const g = new THREE.Group(); g.position.y = .32; b.up.add(g); for (const s of [-1, 1]) { const a = new THREE.Mesh(new Kit().limb([0, 0, 0], [s * .05, -.26, .01], .055, look.sleeve ?? look.vest, .045).limb([s * .05, -.26, .01], [s * .04, -.5, -.05], .043, look.skin || 0xa8714a, .034).ball(.042, s * .04, -.54, -.06, look.skin || 0xa8714a).geo(), b.torso.material); a.position.x = s * .235; a.castShadow = true; g.add(a); } b.idle = g; b.arms.visible = false; return b;
}
export const partMat = (gloss = .75, metal = 0) => glowing(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: gloss, metalness: metal }));

export function fistModel() { const k = new Kit(), g = 0x2a2d33; k.ball(.043, 0, 0, 0, g, { sx: 1.1, sy: .95, sz: 1.2 }).limb([0, -.01, .04], [-.05, -.08, .3], .038, g, .045).limb([-.045, -.07, .26], [-.13, -.2, .62], .052, 0x2f6fb4, .072).limb([-.04, -.062, .22], [-.05, -.075, .275], .051, R, .052); for (let i = 0; i < 4; i++) k.ball(.015, -.03 + i * .02, .004, -.045, g); return new THREE.Mesh(k.geo(), skin); }
export function droneModel() {
  const g = new THREE.Group(), k = new Kit().box(.42, .13, .3, 0, 0, 0, 0xf4efe4).box(.3, .06, .22, 0, .09, 0, 0x2b2e35).box(.1, .08, .06, 0, -.02, -.18, 0x15171b).ball(.035, 0, -.02, -.215, 0x4fc3ff); g.rotors = [];
  for (const x of [-1, 1]) for (const z of [-1, 1]) { k.limb([x * .15, .02, z * .1], [x * .42, .05, z * .34], .022, 0x2b2e35).tube(.035, .07, x * .42, .08, z * .34, 0x2b2e35, { rx: Math.PI / 2 }); const r = new THREE.Mesh(new THREE.CircleGeometry(.22, 20), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .28, side: THREE.DoubleSide, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.set(x * .42, .125, z * .34); g.add(r); g.rotors.push(r); }
  k.limb([0, -.05, 0], [0, -.2, 0], .008, 0x6b4527).ball(.17, 0, -.36, 0, 0xc9a24d, { sy: 1.1 }).ball(.07, 0, -.19, 0, 0xc9a24d); const m = new THREE.Mesh(k.geo(), gunMat.clone()); m.material.metalness = .1; m.material.roughness = .6; m.castShadow = true; g.add(m);
  const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.font = '700 56px Khand,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillStyle = '#7a1410'; q.fillText('₹', 32, 36); const t = new THREE.CanvasTexture(c); for (const a of [0, Math.PI]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.2, .2), new THREE.MeshBasicMaterial({ map: t, transparent: true })); p.position.set(0, -.36, Math.cos(a) * .178); p.rotation.y = a; g.add(p); }
  const l = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(7, .5, .2) })); l.position.set(0, .14, .1); g.add(l); g.light = l; g.visible = false; g.scale.setScalar(1.25); return g;
}
