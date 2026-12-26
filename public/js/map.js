// BAORI: a stepwell square in an old blue town. The west half is designed, the east half is the
// same thing turned 180 degrees, so neither player ever has the better side.
import * as THREE from '../lib/three.module.min.js';
import { rng } from './config.js';
import { world, solid } from './physics.js';
import { signSheet, rangoli } from './textures.js';
import { SURF, pbr, peel } from './surface.js';
import { skyU, skyDome } from './sky.js';
import { Mirror } from './mirror.js';

const C = {
  blue: 0x74b0ea, deep: 0x3f80cc, pale: 0xbadcf6, white: 0xfbf3e4, ochre: 0xf2b65c, pink: 0xeb9a8b, sand: 0xf0c491, sandD: 0xd9a873,
  wood: 0xdba468, woodD: 0x9a6a3f, red: 0xd2321f, green: 0x2f8f5b, yellow: 0xf6b81f, black: 0x26221f, steel: 0x8d959c, brass: 0xc99a3c, clay: 0xb5562f, leaf: 0x3f8a45, sack: 0xc9ac7c
};
export const SPAWN = [{ x: -25, z: 0, yaw: -Math.PI / 2 }, { x: 25, z: 0, yaw: Math.PI / 2 }], ROW = [0, 3.1, -3.1, -6.2];
export const HALF = { x: 28, z: 18 };

const bin = {};
const TILE = { plaster: 5, stone: 3.2, pave: 5, wood: 1.6, metal: 2, paint: 1 };
const col = new THREE.Color();
const sheet = m => bin[m] || (bin[m] = { p: [], n: [], u: [], c: [] });
function vert(s, p, n, u, c, k) { s.p.push(p[0], p[1], p[2]); s.n.push(n[0], n[1], n[2]); s.u.push(u[0], u[1]); s.c.push(c.r * k, c.g * k, c.b * k); }
function quad(m, a, b, c, d, n, ua, ub, uc, ud, color, ka = 1, kb = ka, kc = ka, kd = ka) {
  const s = sheet(m); col.set(color);
  vert(s, a, n, ua, col, ka); vert(s, b, n, ub, col, kb); vert(s, c, n, uc, col, kc);
  vert(s, a, n, ua, col, ka); vert(s, c, n, uc, col, kc); vert(s, d, n, ud, col, kd);
}

// Visual box in world space. Sides darken towards the ground for soft contact shade.
function vbox(m, x0, y0, z0, x1, y1, z1, color, { fit = false, ao = y0 > -.05 && y0 < .05, lid = true } = {}) {
  const t = TILE[m], uv = (a, b, w, h) => fit ? [a / w, b / h] : [a / t, b / t];
  const cuts = ao && y1 - y0 > .3 ? [y0, y0 + Math.min(.85, (y1 - y0) * .7), y1] : [y0, y1];
  const shade = y => ao ? .52 + .48 * Math.min(1, (y - y0) / Math.min(.85, (y1 - y0) * .7)) : 1;
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i], b = cuts[i + 1], p = shade(a), q = shade(b), W = x1 - x0, D = z1 - z0, H = y1 - y0;
    const X = (x, s) => uv(fit ? (s > 0 ? x - x0 : x1 - x) : s * x, 0, W, 1)[0], Z = (z, s) => uv(fit ? (s > 0 ? z - z0 : z1 - z) : s * z, 0, D, 1)[0], Y = y => uv(0, fit ? y - y0 : y, 1, H)[1];
    quad(m, [x0, a, z1], [x1, a, z1], [x1, b, z1], [x0, b, z1], [0, 0, 1], [X(x0, 1), Y(a)], [X(x1, 1), Y(a)], [X(x1, 1), Y(b)], [X(x0, 1), Y(b)], color, p, p, q, q);
    quad(m, [x1, a, z0], [x0, a, z0], [x0, b, z0], [x1, b, z0], [0, 0, -1], [X(x1, -1), Y(a)], [X(x0, -1), Y(a)], [X(x0, -1), Y(b)], [X(x1, -1), Y(b)], color, p, p, q, q);
    quad(m, [x1, a, z1], [x1, a, z0], [x1, b, z0], [x1, b, z1], [1, 0, 0], [Z(z1, -1), Y(a)], [Z(z0, -1), Y(a)], [Z(z0, -1), Y(b)], [Z(z1, -1), Y(b)], color, p, p, q, q);
    quad(m, [x0, a, z0], [x0, a, z1], [x0, b, z1], [x0, b, z0], [-1, 0, 0], [Z(z0, 1), Y(a)], [Z(z1, 1), Y(a)], [Z(z1, 1), Y(b)], [Z(z0, 1), Y(b)], color, p, p, q, q);
  }
  const U = (x, z) => fit ? [(x - x0) / (x1 - x0), (z - z0) / (z1 - z0)] : [x / t, z / t];
  if (lid) quad(m, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], U(x0, z1), U(x1, z1), U(x1, z0), U(x0, z0), color);
  if (y0 > .05) quad(m, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], U(x0, z0), U(x1, z0), U(x1, z1), U(x0, z1), color, .55);
}

// ---- things that break ----
// Each one remembers its slice of the shared geometry, so breaking it means folding that slice away.
export const objects = [];
let cur = null;
function obj(kind, hp, fn, o = {}) {
  if (cur) return fn(); const rec = { id: objects.length, kind, hp, max: hp, parts: [], boxes: [], hits: [], meshes: [], broken: false, boom: !!o.boom, tones: [] }, mark = {}, n = world.boxes.length;
  for (const k in bin) mark[k] = bin[k].p.length / 3; objects.push(rec); cur = rec; fn(); cur = null;
  const all = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], grow = (b, p, i) => { for (let a = 0; a < 3; a++) { const v = p[i * 3 + a]; if (v < b[a]) b[a] = v; if (v > b[a + 3]) b[a + 3] = v; } };
  for (const k in bin) { const a = mark[k] || 0, b = bin[k].p.length / 3; if (b <= a) continue; rec.parts.push([k, a, b - a]); const p = bin[k].p, c = bin[k].c, step = o.split || b - a; for (let i = a; i < b; i += step) { const h = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let j = i; j < Math.min(b, i + step); j++) { grow(h, p, j); grow(all, p, j); } if (o.decor) rec.hits.push(aabb(h, .03)); } for (let t = 0; t < 5; t++) { const i = (a + ((b - a) * (t + .5) / 5 | 0)) * 3; rec.tones.push([c[i], c[i + 1], c[i + 2]]); } }
  for (const b of world.boxes.slice(n)) { b.obj = rec.id; rec.boxes.push(b); } rec.box = aabb(all, 0); return rec;
}
const aabb = (h, e) => ({ x0: h[0] - e, y0: h[1] - e, z0: h[2] - e, x1: h[3] + e, y1: h[4] + e, z1: h[5] + e });
const sheets = {};
export function breakObject(rec) {
  rec.broken = true; for (const b of rec.boxes) b.off = true; for (const m of rec.meshes) m.visible = false;
  for (const [k, a, n] of rec.parts) { const p = sheets[k].attr; p.array.fill(0, a * 3, (a + n) * 3); p.addUpdateRange(a * 3, n * 3); p.needsUpdate = true; }
}
export function restoreObjects() {
  for (const r of objects) { r.hp = r.max; if (!r.broken) continue; r.broken = false; for (const b of r.boxes) b.off = false; for (const m of r.meshes) m.visible = true; for (const [k, a, n] of r.parts) { const p = sheets[k].attr; p.array.set(sheets[k].home.subarray(a * 3, (a + n) * 3), a * 3); p.addUpdateRange(a * 3, n * 3); p.needsUpdate = true; } }
}
// Whatever was standing on a broken thing comes down with it.
export const restingOn = r => objects.filter(o => !o.broken && o !== r && o.boxes.some(a => r.boxes.some(b => Math.abs(a.y0 - b.y1) < .08 && a.x0 < b.x1 - .05 && a.x1 > b.x0 + .05 && a.z0 < b.z1 - .05 && a.z1 > b.z0 + .05)));

// ---- the 180 degree trick: S is 1 for the west copy and -1 for the east copy ----
let S = 1;
const both = fn => { S = 1; fn(1); S = -1; fn(-1); S = 1; };
const flip = (x0, z0, x1, z1) => S > 0 ? [x0, z0, x1, z1] : [-x1, -z1, -x0, -z0];
const jit = rng(12);
function tint(c, a = .05) { const k = 1 - a + jit() * a * 2; col.set(c); return new THREE.Color(Math.min(1, col.r * k), Math.min(1, col.g * k), Math.min(1, col.b * k)); }

function block(m, x0, y0, z0, x1, y1, z1, color, o = {}) {
  const [a, b, c, d] = flip(x0, z0, x1, z1);
  if (o.solid !== false) solid(a, y0, b, c, y1, d, m);
  if (o.show !== false) vbox(m, a, y0, b, c, y1, d, tint(color, o.jit ?? .04), o);
}
const deco = (m, x0, y0, z0, x1, y1, z1, color, o = {}) => block(m, x0, y0, z0, x1, y1, z1, color, { ...o, solid: false });

// Any three.js shape, baked into the coloured sheet.
const mat4 = new THREE.Matrix4(), rot = new THREE.Matrix4(), nm = new THREE.Matrix3(), v3 = new THREE.Vector3();
function shape(geo, base, x, y, z, color, { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, m = 'paint' } = {}) {
  mat4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)).premultiply(base);
  const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, s = sheet(m);
  nm.getNormalMatrix(mat4); col.set(color);
  for (let i = 0; i < P.count; i++) {
    v3.fromBufferAttribute(P, i).applyMatrix4(mat4); s.p.push(v3.x, v3.y, v3.z);
    const low = Math.min(1, .62 + v3.y * .7), k = v3.y > -.05 && v3.y < .55 ? low : 1;
    v3.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); s.n.push(v3.x, v3.y, v3.z);
    s.u.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0); s.c.push(col.r * k, col.g * k, col.b * k);
  }
}
const G = {
  box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(1, 1, 1, 16), cyl8: new THREE.CylinderGeometry(1, 1, 1, 8), cone: new THREE.CylinderGeometry(.6, 1, 1, 14),
  ball: new THREE.SphereGeometry(1, 14, 10), dome: new THREE.SphereGeometry(1, 24, 12, 0, 7, 0, Math.PI / 2), tor: new THREE.TorusGeometry(1, .28, 8, 18), bead: new THREE.OctahedronGeometry(1),
  pot: new THREE.LatheGeometry([[0, 0], [.55, .02], [.95, .4], [1, .75], [.75, 1.15], [.5, 1.3], [.62, 1.42], [.55, 1.42], [.4, 1.3]].map(p => new THREE.Vector2(...p)), 16)
};
// A local workspace for one prop, standing at x,z and turned by r quarter turns.
function prop(x, z, r = 0, y = 0) {
  const a = r * Math.PI / 2 + (S < 0 ? Math.PI : 0);
  const base = new THREE.Matrix4().makeRotationY(a).setPosition(x * S, y, z * S);
  const q = (g, w, h, d, px, py, pz, c, o = {}) => shape(g, base, px, py, pz, c, { sx: w, sy: h, sz: d, ...o });
  return {
    box: (w, h, d, px, py, pz, c, o) => q(G.box, w, h, d, px, py + h / 2, pz, c, o),
    cyl: (rad, h, px, py, pz, c, o) => q(G.cyl, rad, h, rad, px, py + h / 2, pz, c, o),
    ball: (rad, px, py, pz, c, o) => q(G.ball, rad, rad, rad, px, py, pz, c, o),
    any: (g, sx, sy, sz, px, py, pz, c, o) => q(g, sx, sy, sz, px, py, pz, c, o),
    solid(w, h, d, px = 0, py = 0, pz = 0, kind = 'wood') {
      const t = r % 2 ? [d, w] : [w, d], c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a)), wx = x * S + px * c + pz * s, wz = z * S - px * s + pz * c;
      solid(wx - t[0] / 2, y + py, wz - t[1] / 2, wx + t[0] / 2, y + py + h, wz + t[1] / 2, kind);
    }
  };
}

// ---- props ----
const crate = (x, z, s, y = 0, h = s) => obj('wood', 90, () => crate_(x, z, s, y, h));
function crate_(x, z, s, y, h) {
  block('wood', x - s / 2, y, z - s / 2, x + s / 2, y + h, z + s / 2, C.wood, { fit: true, ao: y < .1, jit: .12 });
  const e = .07, o = .025, c = C.woodD;
  for (const yy of [y, y + h - e * 1.6]) deco('wood', x - s / 2 - o, yy, z - s / 2 - o, x + s / 2 + o, yy + e * 1.6, z + s / 2 + o, c, { ao: false });
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) deco('wood', x + a * s / 2 - (a > 0 ? e : o), y, z + b * s / 2 - (b > 0 ? e : o), x + a * s / 2 + (a > 0 ? o : e), y + h, z + b * s / 2 + (b > 0 ? o : e), c, { ao: false });
}
const rickshaw = (x, z, r) => obj('metal', 340, () => rickshaw_(x, z, r));
function rickshaw_(x, z, r) {
  const p = prop(x, z, r), Y = C.yellow, K = C.black, N = 0x1f7a4d;
  p.solid(2.55, 1.72, 1.34, 0, 0, 0, 'metal');
  p.box(1.55, .62, 1.3, -.42, .34, 0, N); p.box(1.6, .08, 1.36, -.42, .92, 0, Y);
  p.box(.1, .75, 1.26, -1.18, .95, 0, N); p.box(.06, .34, .8, -1.24, 1.12, 0, 0x9fc4d6);
  p.box(1.0, .5, .92, .72, .34, 0, Y); p.any(G.cyl, .46, .92, .42, 1.0, .72, 0, Y, { rx: Math.PI / 2 });
  p.box(.06, .62, 1.1, .74, 1.0, 0, 0x9fc4d6, { rz: .22 }); p.box(.09, .07, 1.2, .82, .96, 0, K);
  p.box(1.95, .1, 1.36, -.3, 1.66, 0, Y); p.box(1.7, .1, 1.2, -.36, 1.74, 0, Y); p.box(.1, .16, 1.3, .66, 1.58, 0, K);
  for (const s of [-1, 1]) { p.box(.06, .72, .06, .3, .95, s * .6, K); p.box(.06, .72, .06, -.35, .95, s * .6, K); p.box(.72, .34, .04, -.78, 1.32, s * .63, Y); p.cyl(.27, .16, -.78, .19, s * .6, K, { rx: Math.PI / 2 }); p.cyl(.12, .18, -.78, .18, s * .6, C.steel, { rx: Math.PI / 2 }); }
  p.box(.62, .16, 1.1, -.72, .9, 0, 0x7d1f1a); p.box(.14, .5, 1.1, -1.05, 1.0, 0, 0x7d1f1a); p.box(.4, .14, .5, .3, .9, 0, 0x7d1f1a);
  p.cyl(.27, .15, 1.05, .195, 0, K, { rx: Math.PI / 2 }); p.box(.5, .1, .3, 1.05, .56, 0, K);
  p.ball(.13, 1.45, .74, 0, 0xfff3c4, { sx: .07 }); p.box(.05, .05, .74, .88, 1.06, 0, C.steel);
  p.box(.02, .2, .62, -1.23, .5, 0, 0xf6f1e4); p.box(.02, .1, .1, -1.24, .74, .5, C.red); p.box(.02, .1, .1, -1.24, .74, -.5, C.red);
}
const tapri = (x, z, r) => obj('wood', 220, () => tapri_(x, z, r));
function tapri_(x, z, r) {
  const p = prop(x, z, r);
  p.solid(3.4, 1.08, .9, 0, 0, 0); p.solid(3.4, 2.5, .3, 0, 0, .95, 'metal');
  p.box(3.3, .98, .8, 0, 0, 0, C.deep); p.box(3.44, .1, .96, 0, .98, 0, C.steel);
  for (let i = -1; i < 2; i++) p.box(.92, .62, .03, i * 1.05, .2, -.41, [C.red, C.yellow, C.red][i + 1]);
  p.box(3.4, 2.4, .1, 0, 0, 1.02, C.pale); p.box(3.2, .05, .34, 0, 1.45, .84, C.woodD); p.box(3.2, .05, .34, 0, 1.95, .84, C.woodD);
  const jar = [C.red, C.ochre, 0xf5e6c4, C.green, C.pink, C.yellow, 0x7a3b1d, C.white];
  for (let i = 0; i < 16; i++) p.cyl(.09, .24, -1.4 + (i % 8) * .4, i < 8 ? 1.5 : 2.0, .84, jar[(i * 3) % 8]);
  p.cyl(.2, .22, -1.1, 1.08, 0, C.steel); p.any(G.pot, .19, .19, .19, -1.1, 1.3, 0, C.brass);
  for (let i = 0; i < 6; i++) p.cyl(.04, .1, -.3 + i * .13, 1.08, -.2 + (i % 2) * .12, 0xd99a5b);
  p.box(.5, .28, .4, 1.1, 1.08, 0, 0xf5e6c4);
  for (const s of [-1, 1]) p.cyl(.04, 2.7, s * 1.72, 0, -.85, C.woodD);
  for (let i = 0; i < 9; i++) p.box(.42, .03, 2.3, -1.68 + i * .42, 2.62 - .0, 0, i % 2 ? C.white : C.red, { rx: .14 });
}
const sacks = (x, z, r) => obj('sack', 140, () => sacks_(x, z, r));
function sacks_(x, z, r) {
  const p = prop(x, z, r); p.solid(2.4, 1.02, .85, 0, 0, 0, 'sack');
  [[-.8, 0], [0, 0], [.8, 0], [-.42, .34], [.42, .34], [-.75, .67], [.05, .67], [.8, .67]].forEach(([a, y], i) => p.ball(.46, a, y + .19, (i % 3 - 1) * .04, tint([C.sack, 0xd8bf93, 0xb79a6b][i % 3], .06), { sy: .22, sz: .44 }));
}
function drums(x, z) {
  [[-.36, -.34, C.blue], [.36, -.3, C.red], [-.32, .38, C.steel], [.4, .4, C.blue]].forEach(([a, b, c]) => obj('metal', c === C.red ? 45 : 120, () => {
    const p = prop(x + a, z + b); p.solid(.62, .96, .62, 0, 0, 0, 'metal'); p.cyl(.33, .94, 0, 0, 0, tint(c, .1));
    for (const y of [.02, .32, .62, .9]) p.cyl(.35, .045, 0, y, 0, tint(c, .1)); p.cyl(.28, .02, 0, .945, 0, C.black); if (c === C.red) p.box(.26, .26, .02, 0, .36, -.335, C.yellow, { rz: Math.PI / 4 });
  }, { boom: c === C.red }));
}
const thela = (x, z, r) => obj('wood', 130, () => thela_(x, z, r));
function thela_(x, z, r) {
  const p = prop(x, z, r); p.solid(2.1, 1.0, 1.1);
  p.box(2.1, .1, 1.1, 0, .74, 0, C.wood); for (const s of [-1, 1]) { p.box(2.1, .16, .06, 0, .82, s * .54, C.deep); p.box(.06, .16, 1.1, s * 1.04, .82, 0, C.deep); }
  for (const a of [-.65, .65]) for (const s of [-1, 1]) { p.any(G.tor, .3, .3, .16, a, .36, s * .5, C.black); p.box(.5, .04, .04, a, .34, s * .5, C.steel); p.box(.04, .5, .04, a, .11, s * .5, C.steel); }
  p.box(1.9, .5, .9, 0, .28, 0, C.woodD);
  const f = [0xf08a1c, 0xd8281c, 0x6fae3a, 0xf4c62a];
  for (let i = 0; i < 44; i++) { const g = i % 4; p.ball(.1, -.78 + g * .5 + (i * 7 % 5) * .08, .94 + (i > 27 ? .13 : 0), -.38 + (i * 3 % 8) * .1, f[g]); }
}
const tulsi = (x, z) => obj('clay', 150, () => tulsi_(x, z));
function tulsi_(x, z) {
  const p = prop(x, z); p.solid(1.0, 1.15, 1.0, 0, 0, 0, 'stone');
  p.box(1.0, .22, 1.0, 0, 0, 0, C.white); p.box(.78, .7, .78, 0, .22, 0, C.clay); p.box(1.0, .2, 1.0, 0, .92, 0, C.white);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; p.box(.4, .4, .02, Math.sin(a) * .4, .37, Math.cos(a) * .4, C.yellow, { ry: a }); }
  p.cyl(.04, .4, 0, 1.1, 0, C.woodD); for (let i = 0; i < 26; i++) { const r = .1 + (i % 5) * .055; p.any(G.bead, .13, .1, .13, Math.cos(i * 2.4) * r, 1.24 + (i % 7) * .085, Math.sin(i * 2.4) * r, tint(C.leaf, .25), { ry: i, rx: i * .7 }); }
}
const pots = (x, z) => obj('clay', 30, () => pots_(x, z));
function pots_(x, z) {
  const p = prop(x, z); p.solid(1.35, 1.1, 1.35, 0, 0, 0, 'clay');
  [[-.33, 0, -.33, .36], [.33, 0, -.33, .36], [-.33, 0, .33, .36], [.33, 0, .33, .36], [0, .48, 0, .4]].forEach(([a, y, b, s], i) => { p.any(G.pot, s, s, s, a, y, b, tint(i % 2 ? C.clay : 0xc96a3a, .08)); p.any(G.cyl, s * 1.0, .03, s * 1.0, a, y + s * .78, b, C.white); });
}
const scooter = (x, z, r) => obj('metal', 170, () => scooter_(x, z, r));
function scooter_(x, z, r) {
  const p = prop(x, z, r), c = 0x2f9c9a; p.solid(1.75, 1.05, .62, 0, 0, 0, 'metal');
  for (const s of [-.62, .62]) { p.cyl(.25, .12, s, .19, 0, C.black, { rx: Math.PI / 2 }); p.cyl(.12, .14, s, .18, 0, C.steel, { rx: Math.PI / 2 }); }
  p.ball(.42, -.42, .52, 0, c, { sy: .3, sz: .27 }); p.box(.8, .12, .26, -.3, .78, 0, C.black); p.box(.7, .06, .34, .15, .28, 0, c);
  p.box(.08, .62, .42, .5, .3, 0, c, { rz: .2 }); p.box(.06, .3, .06, .5, .86, 0, C.steel); p.box(.05, .05, .62, .44, 1.08, 0, C.black); p.ball(.11, .56, 1.0, 0, 0xfff3c4); p.ball(.2, .64, .44, 0, c, { sz: .1, sy: .12 });
}
const charpai = (x, z, r) => obj('wood', 90, () => charpai_(x, z, r));
function charpai_(x, z, r) {
  const p = prop(x, z, r); p.solid(2, .5, 1); p.box(2, .06, .92, 0, .4, 0, 0xe9d8ae);
  for (const a of [-.96, .96]) for (const b of [-.46, .46]) p.cyl(.05, .58, a, 0, b, C.woodD);
  for (const b of [-.46, .46]) p.box(2, .08, .08, 0, .38, b, C.woodD); p.box(.5, .12, .8, -.7, .46, 0, C.red);
}
function gas(x, z) { obj('metal', 40, () => { const p = prop(x, z); p.solid(.42, .82, .42, 0, 0, 0, 'metal'); p.cyl(.2, .56, 0, .06, 0, C.red); p.any(G.dome, .2, .12, .2, 0, .62, 0, C.red); p.cyl(.15, .06, 0, 0, 0, C.steel); p.cyl(.05, .1, 0, .7, 0, C.brass); p.cyl(.12, .04, 0, .78, 0, C.steel); p.box(.16, .16, .02, 0, .28, -.2, C.white); }, { boom: true }); }
const tank = (x, y, z) => obj('metal', 90, () => tank_(x, y, z), { decor: true });
function tank_(x, y, z) { const p = prop(x, z, 0, y); p.cyl(.75, 1.25, 0, .35, 0, C.black); p.any(G.dome, .75, .3, .75, 0, 1.6, 0, C.black); p.cyl(.24, .12, 0, 1.86, 0, C.black); for (const s of [-1, 1]) p.box(.12, .35, 1.3, s * .45, 0, 0, C.woodD); }

// ---- architecture details. dir: which way the wall faces, as [nx, nz] ----
let near = true; const signs = [];
const face = (x, z, d) => { const [nx, nz] = d, a = Math.atan2(nx, nz) + (S < 0 ? Math.PI : 0); return { base: new THREE.Matrix4().makeRotationY(a).setPosition(x * S, 0, z * S), a }; };
const part = (f, w, h, dd, px, py, pz, c, o = {}) => shape(G.box, f.base, px, py + h / 2, pz, c, { sx: w, sy: h, sz: dd, ...o });
function archGeo(w, h, d, hole) {
  const s = new THREE.Shape(), r = w / 2, k = h - r * 1.15;
  s.moveTo(-r, 0); s.lineTo(-r, k); s.quadraticCurveTo(-r, k + r * .75, 0, h); s.quadraticCurveTo(r, k + r * .75, r, k); s.lineTo(r, 0);
  if (hole) { const q = r - hole, kk = k; s.lineTo(q, 0); s.lineTo(q, kk); s.quadraticCurveTo(q, kk + q * .72, 0, h - hole * 1.2); s.quadraticCurveTo(-q, kk + q * .72, -q, kk); s.lineTo(-q, 0); }
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 10 });
}
const DOOR = archGeo(1.5, 2.7, .1), FRAME = archGeo(1.9, 3.0, .16, .22), WIN = archGeo(.8, 1.3, .06), WFR = archGeo(1.06, 1.52, .12, .14);
const door = (x, z, d, c = C.green) => near ? obj('wood', 130, () => door_(x, z, d, c), { decor: true }) : door_(x, z, d, c);
function door_(x, z, d, c) {
  const f = face(x, z, d); shape(DOOR, f.base, 0, 0, -.02, c); shape(FRAME, f.base, 0, 0, 0, C.sand); part(f, .05, 2.3, .05, 0, 0, .1, C.woodD);
  for (const s of [-1, 1]) for (const y of [.25, .95, 1.6]) part(f, .5, .5, .04, s * .36, y, .08, tint(c, .16)); part(f, 1.9, .12, .5, 0, 0, .2, C.sandD);
}
const window_ = (x, y, z, d, c = C.deep) => near ? obj('glass', 45, () => window__(x, y, z, d, c), { decor: true }) : window__(x, y, z, d, c);
function window__(x, y, z, d, c) {
  const f = face(x, z, d); shape(WIN, f.base, 0, y, 0, 0x2a2a33); shape(WFR, f.base, 0, y - .1, .01, C.white);
  for (const s of [-1, 1]) part(f, .4, .98, .05, s * .66, y, .1, c, { ry: s * -.5 }); part(f, 1.5, .08, .5, 0, y + 1.5, .22, C.sand, { rx: .16 }); part(f, 1.2, .08, .22, 0, y - .18, .1, C.sand);
}
const jharokha = (x, y, z, d) => near ? obj('stone', 170, () => jharokha_(x, y, z, d), { decor: true }) : jharokha_(x, y, z, d);
function jharokha_(x, y, z, d) {
  const f = face(x, z, d); part(f, 2.3, .16, 1, 0, y, .5, C.sand); part(f, 2.0, .16, .8, 0, y - .16, .4, C.sandD); part(f, 1.5, .16, .55, 0, y - .32, .28, C.sandD);
  part(f, 2.2, .7, .1, 0, y + .16, .92, C.sand); for (const s of [-1, 1]) part(f, .1, .7, .9, s * 1.05, y + .16, .48, C.sand);
  for (const a of [-1, 0, 1]) shape(G.cyl8, f.base, a, y + 1.3, .9, C.white, { sx: .06, sy: 1.0, sz: .06 }); part(f, 2.6, .12, 1.25, 0, y + 1.8, .55, C.sand); shape(G.dome, f.base, 0, y + 1.9, .5, C.white, { sx: 1.05, sy: .7, sz: .6 }); shape(G.cone, f.base, 0, y + 2.75, .5, C.brass, { sx: .06, sy: .4, sz: .06 });
}
function sign(i, x, y, z, d, w = 2.4) { const q = [i, x * S, y, z * S, Math.atan2(d[0], d[1]) + (S < 0 ? Math.PI : 0), w], r = obj('metal', 45, () => {}), n = Math.abs(Math.round(Math.sin(q[4]))); r.hits.push(aabb([q[1] - (n ? .08 : w / 2), y - w / 4, q[3] - (n ? w / 2 : .08), q[1] + (n ? .08 : w / 2), y + w / 4, q[3] + (n ? w / 2 : .08)], .02)); r.box = r.hits[0]; const t = new THREE.Color(['#c8261b', '#0f6b46', '#f2b51d', '#ffdf1f', '#1c4f9c', '#e0527e', '#fff3dc', '#c8261b'][i]); r.tones.push([t.r, t.g, t.b]); q.push(r); signs.push(q); }
const garland = (...a) => obj('petal', 12, () => garland_(...a), { decor: true, split: 72 });
function garland_(x0, y0, z0, x1, y1, z1, sag = .9, n = 34) {
  const I = new THREE.Matrix4(), cs = [0xf59b16, 0xffc62e, 0xf07a12];
  for (let i = 0; i <= n; i++) { const t = i / n, y = y0 + (y1 - y0) * t - Math.sin(t * Math.PI) * sag; shape(G.bead, I, (x0 + (x1 - x0) * t) * S, y, (z0 + (z1 - z0) * t) * S, cs[i % 3], { sx: .11, sy: .09, sz: .11, ry: i }); }
}
const awning = (...a) => obj('cloth', 45, () => awning_(...a), { decor: true, split: 12 });
function awning_(x0, z0, x1, z1, y, a, b, n = 8) { // cloth strung across the lane, for shade only
  const s = sheet('cloth');
  for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) {
    const X = t => (x0 + (x1 - x0) * t) * S, Z = t => (z0 + (z1 - z0) * t) * S, Y = (u, v) => y - Math.sin(v * Math.PI) * .55 - Math.sin(u * Math.PI) * .18;
    const u0 = i / n, u1 = (i + 1) / n, v0 = j / 6, v1 = (j + 1) / 6; col.set(i % 2 ? a : b);
    for (const [u, v] of [[u0, v0], [u0, v1], [u1, v1], [u0, v0], [u1, v1], [u1, v0]]) { s.p.push(X(u), Y(u, v), Z(v)); s.n.push(0, 1, 0); s.u.push(u, v); s.c.push(col.r, col.g, col.b); }
  }
}
// A wall with a stone plinth and a coping on top.
function wall(x0, z0, x1, z1, h, color, { plinth = true, cope = true } = {}) {
  block('plaster', x0, 0, z0, x1, h, z1, color);
  if (plinth) deco('stone', x0 - .05, 0, z0 - .05, x1 + .05, .42, z1 + .05, C.sandD, { ao: false });
  if (cope) deco('stone', x0 - .1, h, z0 - .1, x1 + .1, h + .16, z1 + .1, C.sand, { ao: false });
}
function lintel(x0, z0, x1, z1, y, h, color) { block('plaster', x0, y, z0, x1, h, z1, color); deco('stone', x0, y - .12, z0 - .06, x1, y, z1 + .06, C.sand, { ao: false }); deco('stone', x0 - .1, h, z0 - .1, x1 + .1, h + .16, z1 + .1, C.sand, { ao: false }); }

function layout() {
  const W = HALF.x, D = HALF.z;
  // ground, with a hole for the well
  const g = (x0, z0, x1, z1) => { solid(x0, -4, z0, x1, 0, z1, 'pave'); vbox('pave', x0, -4, z0, x1, 0, z1, 0xf3d0a4, { ao: false }); };
  g(-W - 1, -D - 1, -7.5, D + 1); g(7.5, -D - 1, W + 1, D + 1); g(-7.5, 5.5, 7.5, D + 1); g(-7.5, -D - 1, 7.5, -5.5);
  for (let k = 1; k <= 5; k++) {
    const a = 7.5 - .6 * (k - 1), b = 5.5 - .6 * (k - 1), y = -.3 * k, last = k === 5, c = new THREE.Color(0xf2c48c).lerp(new THREE.Color(0xdca169), k / 6);
    const s = (x0, z0, x1, z1) => { solid(x0, -4, z0, x1, y, z1, 'stone'); vbox('stone', x0, -4, z0, x1, y, z1, c, { ao: false }); };
    if (last) s(-a, -b, a, b); else { s(-a, -b, -a + .6, b); s(a - .6, -b, a, b); s(-a + .6, -b, a - .6, -b + .6); s(-a + .6, b - .6, a - .6, b); }
  }
  // chhatri in the middle of the well
  const box = (m, x0, y0, z0, x1, y1, z1, c, o) => { solid(x0, y0, z0, x1, y1, z1, m); vbox(m, x0, y0, z0, x1, y1, z1, c, o); };
  box('stone', -1.9, -1.5, -1.7, 1.9, -1.2, 1.7, C.sand, { ao: false });
  for (const x of [-1.45, 1.45]) for (const z of [-1.25, 1.25]) { box('stone', x - .21, -1.2, z - .21, x + .21, 1.7, z + .21, C.white, { ao: false }); for (const y of [-1.2, 1.5]) vbox('stone', x - .3, y, z - .3, x + .3, y + .2, z + .3, C.sand, { ao: false }); }
  box('stone', -1.95, 1.7, -1.75, 1.95, 1.95, 1.75, C.sand, { ao: false }); solid(-1.2, 1.95, -1.1, 1.2, 2.9, 1.1, 'stone');
  const I = new THREE.Matrix4(); shape(G.dome, I, 0, 1.95, 0, C.white, { sx: 1.5, sy: 1.3, sz: 1.35 }); shape(G.cyl, I, 0, 2.02, 0, C.sand, { sx: 1.6, sy: .16, sz: 1.45 }); shape(G.ball, I, 0, 3.35, 0, C.brass, { sx: .16, sy: .16, sz: .16 }); shape(G.cone, I, 0, 3.65, 0, C.brass, { sx: .07, sy: .5, sz: .07 });
  box('stone', -.36, -1.2, -.36, .36, -.5, .36, C.sandD, { ao: false }); shape(G.pot, I, 0, -.5, 0, C.brass, { sx: .3, sy: .14, sz: .3 });

  // perimeter
  for (const [a, b, c, d] of [[-W - 1, -D - 1, -W, D + 1], [W, -D - 1, W + 1, D + 1], [-W, D, W, D + 1], [-W, -D - 1, W, -D]]) solid(a, 0, b, c, 14, d);

  both(s => {
    // wall in front of the spawn, three ways out
    const sc = s > 0 ? C.blue : C.pink;
    wall(-20.4, 14.5, -19.6, 18, 4.2, sc); wall(-20.4, 2.6, -19.6, 10.5, 4.2, sc); wall(-20.4, -10.5, -19.6, -2.6, 4.2, sc); wall(-20.4, -18, -19.6, -14.5, 4.2, sc);
    for (const [a, b] of [[10.5, 14.5], [-2.6, 2.6], [-14.5, -10.5]]) { lintel(-20.4, a, -19.6, b, 3.1, 4.6, C.white); const [x0, z0, x1, z1] = flip(-20.15, a, -19.85, b); world.gates.push({ x0, y0: 0, z0, x1, y1: 3.1, z1, kind: 'gate' }); }

    // the row of buildings between the market lane and the well
    wall(-19.6, 7.4, -12.5, 9.0, 5.4, C.pink); wall(-9.5, 7.4, 1.5, 9.0, 4.6, C.blue); wall(4.5, 7.4, 10, 9.0, 5.8, C.ochre); wall(13, 7.4, 19.6, 9.0, 4.4, C.pale);
    lintel(-12.5, 7.4, -9.5, 9.0, 3.0, 4.2, C.white); lintel(10, 7.4, 13, 9.0, 3.0, 4.2, C.white); lintel(1.5, 7.4, 4.5, 9.0, 2.7, 4.2, C.white);
    block('plaster', 1.5, 0, 7.4, 4.5, 1.0, 9.0, C.white); deco('stone', 1.5, 1.0, 7.3, 4.5, 1.08, 9.1, C.sand, { ao: false });

    // market lane
    crate(-15.5, 10.0, 1.35); crate(-14.1, 10.05, 1.3); crate(-15.0, 10.0, 1.1, 1.35);
    rickshaw(-8.2, 14.6, 0); tapri(-1.0, 16.6, 0); sacks(-3.2, 10.4, 0); tulsi(0.1, 12.9);
    obj('stone', 520, () => wall(3.0, 11.7, 3.7, 14.7, 2.6, C.ochre)); gas(1.35, 16.75); thela(-12.4, 16.7, 0); crate(8.4, 10.1, 1.3); drums(15.5, 10.3);
    // platform and balcony at the far end
    const st = (x0, z0, x1, z1, h) => block('stone', x0, 0, z0, x1, h, z1, C.sand);
    st(6.5, 15.0, 7, 17.2, .3); st(7, 15.0, 7.5, 17.2, .6); st(7.5, 15.0, 8.0, 17.2, .9); st(8, 14.2, 13, 18, 1.2);
    st(11.5, 16.4, 12, 18, 1.5); st(12, 16.4, 12.5, 18, 1.8); st(12.5, 16.4, 13, 18, 2.1); st(13, 15.2, 17.4, 18, 2.4);
    block('plaster', 13, 2.4, 15.2, 15.2, 3.35, 15.45, C.white, { ao: false }); block('plaster', 16.4, 2.4, 15.2, 17.4, 3.35, 15.45, C.white, { ao: false }); block('plaster', 17.15, 2.4, 15.45, 17.4, 3.35, 18, C.white, { ao: false });
    crate(9.7, 14.9, 1.05, 1.2);

    // middle lane, around the well
    obj('stone', 560, () => wall(-14.7, -2.1, -14.0, 2.1, 2.5, C.ochre)); crate(-16.8, 5.9, 1.35); crate(-17.2, -6.2, 1.2); pots(-10.7, -5.0); scooter(-11.2, 3.0, 1);
    const par = (x0, z0, x1, z1) => obj('stone', 260, () => par_(x0, z0, x1, z1)), par_ = (x0, z0, x1, z1) => { block('stone', x0, 0, z0, x1, .92, z1, C.sand); deco('stone', x0 - .05, .92, z0 - .05, x1 + .05, 1.0, z1 + .05, C.white, { ao: false }); };
    par(-7.95, 1.8, -7.55, 5.5); par(-7.95, -5.5, -7.55, -1.8); par(-7.3, 5.55, -3.6, 5.95); par(2.4, 5.55, 5.4, 5.95);

    // spawn yard
    crate(-26.6, 15.8, 1.3); crate(-25.2, 16.2, 1.2); charpai(-26.4, -14.8, 1); pots(-26.8, 6.2); sacks(-23.2, 17.2, 0);

    // dressing on the walls
    door(-16, 9.02, [0, 1], C.green); window_(-17.8, 3.2, 9.02, [0, 1]); window_(-14.1, 3.2, 9.02, [0, 1]); door(-6.4, 9.02, [0, 1], C.red); window_(-1.2, 2.6, 9.02, [0, 1], C.green); sign(0, -3.6, 3.2, 9.05, [0, 1]); window_(7.2, 3.6, 9.02, [0, 1], C.red); sign(3, 16.3, 3.1, 9.05, [0, 1], 2.2); door(18, 9.02, [0, 1], C.deep);
    window_(-17.6, 3.2, 7.38, [0, -1], C.green); window_(-14.4, 3.2, 7.38, [0, -1], C.green); door(-7.6, 7.38, [0, -1], C.deep); jharokha(-3.4, 2.7, 7.38, [0, -1]); sign(4, 7.2, 3.6, 7.35, [0, -1]); door(16.4, 7.38, [0, -1], C.red);
    window_(-19.58, 2.4, 6.0, [1, 0], C.deep); sign(6, -19.56, 3.0, -5.0, [1, 0], 2.2); window_(-20.42, 2.2, 6.5, [-1, 0]); window_(-20.42, 2.2, -6.5, [-1, 0]); sign(7, -20.44, 3.86, 0, [-1, 0], 1.9);
    sign(1, -20.44, 2.9, -8.8, [-1, 0], 2);
    garland(-18, 4.4, 9.2, -18, 5.2, 17.9); garland(-5.6, 4.5, 9.2, -5.6, 5.4, 17.9); garland(6.4, 5.4, 9.2, 6.4, 5.2, 17.9); garland(-8.6, 4.4, 7.3, 0, 3.6, 0, 1.0, 44); garland(8.6, 5.3, 7.3, 0, 3.6, 0, 1.2, 44);
    awning(-13.4, 9.1, -10.4, 17.9, 4.9, C.red, C.white); awning(9.2, 9.1, 12.4, 17.9, 5.3, C.deep, C.white);
  });
}

function town() {
  const r = rng(99), W = HALF.x, D = HALF.z, tones = [C.blue, C.blue, C.deep, C.pale, C.white, C.ochre, C.pink, C.blue];
  const house = (x0, z0, x1, z1, h, d, close) => { near = close;
    const c = tones[r() * tones.length | 0];
    vbox('plaster', x0, 0, z0, x1, h, z1, tint(c, .06), { ao: close });
    vbox('stone', x0 - .12, h, z0 - .12, x1 + .12, h + .18, z1 + .12, C.sand, { ao: false }); vbox('plaster', x0 + .1, h + .18, z0 + .1, x1 - .1, h + .75, z1 - .1, tint(c, .06), { ao: false });
    if (close) vbox('stone', x0 - .02, 0, z0 - .02, x1 + .02, .55, z1 + .02, C.sandD, { ao: false });
    const cx = d[0] ? (d[0] > 0 ? x1 : x0) : (x0 + x1) / 2, cz = d[1] ? (d[1] > 0 ? z1 : z0) : (z0 + z1) / 2, w = d[0] ? z1 - z0 : x1 - x0, n = Math.max(1, w / 2.6 | 0), sh = [C.green, C.deep, C.red, C.woodD][r() * 4 | 0];
    for (let y = close ? 3.3 : h - 2.4, f = 0; y + 1.9 < h; y += 3, f++) for (let i = 0; i < n; i++) { const o = (i + .5) / n * w - w / 2; if (r() < .12) continue; if (f === 0 && close && r() < .16 && n > 1) { jharokha(cx + (d[0] ? 0 : o), y, cz + (d[0] ? o : 0), d); } else window_(cx + (d[0] ? d[0] * .02 : o), y, cz + (d[0] ? o : d[1] * .02), d, sh); }
    if (r() < .55) (close ? tank : tank_)((x0 + x1) / 2 + (r() - .5) * 2, h + .75, (z0 + z1) / 2);
    if (r() < .4) { const p = prop(x0 + 1, z0 + 1, 0, h + .75); p.box(.04, 2.2, .04, 0, 0, 0, C.steel); p.box(.9, .03, .03, 0, 1.9, 0, C.steel); p.box(.6, .03, .03, 0, 1.6, 0, C.steel); }
    near = true;
  };
  for (const s of [-1, 1]) {
    for (let x = -W; x < W;) { const w = Math.min(W - x, 5 + r() * 4), e = W - x - w < 3 ? W - x : w; house(x, s > 0 ? D : -D - 7, x + e, s > 0 ? D + 7 : -D, 5.4 + r() * 4.2, [0, -s], true); x += e; }
    for (let z = -D; z < D;) { const w = Math.min(D - z, 6 + r() * 4), e = D - z - w < 3 ? D - z : w; house(s > 0 ? W : -W - 7, z, s > 0 ? W + 7 : -W, z + e, 5.6 + r() * 4, [-s, 0], true); z += e; }
    for (let x = -W - 12; x < W + 10; x += 9) house(x, s > 0 ? D + 11 : -D - 19, x + 7 + r() * 2, s > 0 ? D + 19 : -D - 11, 10 + r() * 7, [0, -s], false);
    for (let z = -D - 8; z < D + 6; z += 9) house(s > 0 ? W + 11 : -W - 19, z, s > 0 ? W + 19 : -W - 11, z + 7 + r() * 2, 10 + r() * 7, [-s, 0], false);
  }
  // shop fronts on the ground floor of the outer street
  both(() => { door(-15.6, 17.98, [0, -1], C.deep); door(-5.2, 17.98, [0, -1], C.green); sign(2, 2.6 - .1, 2.6 + .5, 17.95, [0, -1], 2.2); sign(5, -8.4, 3, 17.95, [0, -1], 2.4); door(5.2, 17.98, [0, -1], C.red); door(-27.98, 10, [1, 0], C.green); door(-27.98, -4, [1, 0], C.red); sign(1, -27.95, 3.1, 3.4, [1, 0], 2.6); door(-23, 17.98, [0, -1], C.red); door(-23.4, -17.98, [0, 1], C.deep); });
}

export const SKYU = skyU();
function skyline(scene) {
  const u = SKYU; u.top.value.set(0x1f6cc2); u.low.value.set(0xc4cdd0); u.fog.value.set(0xe2ab7c); u.puff.value = .7; u.sc.value.set(0xffdca8); u.sun.value.copy(SUN).normalize(); scene.add(skyDome(u, 320));
  // the hill fort above the town
  const fort = [], hill = new THREE.Color(0xb98f7d), wallC = new THREE.Color(0xc99a80);
  const add = (geo, x, y, z, sx, sy, sz, c) => { const q = geo.clone(); q.scale(sx, sy, sz); q.translate(x, y, z); fort.push([q, c]); };
  add(new THREE.SphereGeometry(1, 24, 12), -20, -20, -205, 130, 62, 42, hill); add(new THREE.SphereGeometry(1, 24, 12), 90, -24, -215, 90, 44, 40, hill); add(new THREE.SphereGeometry(1, 24, 12), 60, -30, 220, 150, 52, 40, hill);
  const r = rng(8); for (let i = 0; i < 26; i++) { const x = -78 + i * 4.9, h = 13 + r() * 5, top = 40 - Math.abs(x + 18) * .11; add(new THREE.BoxGeometry(1, 1, 1), x, top, -186, 5, h, 6, wallC); for (let k = 0; k < 4; k++) add(new THREE.BoxGeometry(1, 1, 1), x - 1.9 + k * 1.25, top + h / 2 + .5, -183.4, .7, 1, .8, wallC); if (i % 4 === 1) { add(new THREE.CylinderGeometry(1, 1.12, 1, 14), x, top + 1, -183, 3.4, h + 5, 3.4, wallC); add(new THREE.SphereGeometry(1, 14, 8, 0, 7, 0, 1.57), x, top + h / 2 + 3.4, -183, 2.7, 2.4, 2.7, wallC); } }
  const p = [], n = [], c = []; for (const [q, k] of fort) { const e = q.toNonIndexed(); p.push(...e.attributes.position.array); n.push(...e.attributes.normal.array); for (let i = 0; i < e.attributes.position.count; i++) c.push(k.r, k.g, k.b); }
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  scene.add(new THREE.Mesh(b, new THREE.MeshLambertMaterial({ vertexColors: true })));
}
export const SUN = new THREE.Vector3(38, 40, 21);

// ---- water: wet stone in the lanes and the pool at the foot of the steps ----
export const POOL = -1.27, mirrors = { lane: new Mirror(0), pool: new Mirror(POOL) }, wetT = { value: 0 };
const NOISE = 'float wh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.31);}float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh(i),wh(i+vec2(1,0)),f.x),mix(wh(i+vec2(0,1)),wh(i+vec2(1,1)),f.x),f.y);}';
const WAVE = 'vec2 wave(vec2 p,float t){vec2 n=vec2(0.);n+=vec2(.8,.6)*cos(dot(p,vec2(.8,.6))*5.1+t*1.3)*.5;n+=vec2(-.6,.8)*cos(dot(p,vec2(-.6,.8))*7.7-t*1.7)*.42;n+=vec2(.2,-.98)*cos(dot(p,vec2(.2,-.98))*12.3+t*2.3)*.3;n+=vec2(-.95,-.3)*cos(dot(p,vec2(-.95,-.3))*19.+t*3.1)*.2;return n;}';
const wire = (s, m) => { Object.assign(s.uniforms, { mir: m.tex, mm: m.mat, mon: m.on, wt: wetT }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;varying float wU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nwP=(modelMatrix*vec4(transformed,1.)).xyz;wU=normal.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;varying float wU;uniform sampler2D mir;uniform mat4 mm;uniform float mon,wt;' + NOISE + WAVE); };
function wetStone(m) { // puddles left after the lanes were washed: they fill the joints first
  m.onBeforeCompile = s => { peel(s); wire(s, mirrors.lane); s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
    float wet=0.,pool=0.;if(wU>.9&&abs(wP.y)<.03){float a=wn(wP.xz*.21+3.7)*.62+wn(wP.xz*.63)*.28+wn(wP.xz*2.3)*.1;float hi=texture2D(aoMap,vAoMapUv).r;wet=smoothstep(.5,.63,a+(1.-hi)*.05);pool=smoothstep(.6,.655,a+(1.-hi)*.09);}
    diffuseColor.rgb*=mix(1.,.5,wet);roughnessFactor=mix(roughnessFactor,mix(.34,.05,pool),wet);`)
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(pool>0.){vec2 rp=wave(wP.xz*1.6,wt)*.006;normal=normalize(mix(normal,normalize((viewMatrix*vec4(rp.x,1.,rp.y,0.)).xyz),pool));}')
    .replace('#include <opaque_fragment>', `if(wet>0.&&mon>0.){vec4 q=mm*vec4(wP,1.);vec3 V=normalize(cameraPosition-wP);float F=.03+.97*pow(1.-clamp(V.y,0.,1.),4.2);vec2 st=q.xy/q.w+wave(wP.xz*1.6,wt)*.0022;vec3 R=textureLod(mir,st,mix(4.2,.0,pool)).rgb;outgoingLight=mix(outgoingLight,R,clamp(F*mix(.3,1.,pool)+pool*.1,0.,.9)*wet);}
    #include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'wet'; return m;
}
function poolWater() {
  const m = new THREE.MeshStandardMaterial({ color: 0x1d5a50, roughness: .05, metalness: 0, transparent: true, opacity: 1, depthWrite: false }); m.onBeforeCompile = s => { wire(s, mirrors.pool); s.fragmentShader = s.fragmentShader
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec2 rp=wave(wP.xz*1.25,wt)*.028+wave(wP.zx*3.1+4.,wt*1.4)*.012;normal=normalize((viewMatrix*vec4(-rp.x,1.,-rp.y,0.)).xyz);')
    .replace('#include <opaque_fragment>', `vec3 V=normalize(cameraPosition-wP);float F=.05+.95*pow(1.-clamp(V.y,0.,1.),3.6);float al=mix(.5,.94,F);if(mon>0.){vec4 q=mm*vec4(wP,1.);outgoingLight=mix(outgoingLight*.8,textureLod(mir,q.xy/q.w+rp*.55,.6).rgb,clamp(F*1.05+.16,0.,1.));}diffuseColor.a=al;
    #include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'pool'; const s = new THREE.Shape(); s.moveTo(-5.7, -3.7); s.lineTo(5.7, -3.7); s.lineTo(5.7, 3.7); s.lineTo(-5.7, 3.7); const h = new THREE.Path(); h.moveTo(-1.9, -1.7); h.lineTo(-1.9, 1.7); h.lineTo(1.9, 1.7); h.lineTo(1.9, -1.7); s.holes.push(h); const o = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), m); o.position.y = POOL; o.receiveShadow = true; o.renderOrder = 1; return o;
}

export function buildMap(scene) {
  layout(); town();
  const mats = { plaster: pbr('plaster'), stone: pbr('stone'), pave: wetStone(pbr('pave')), wood: pbr('wood'), metal: pbr('metal'), paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .46, metalness: .08 }), cloth: new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .95, emissive: 0x332211, emissiveIntensity: .5 }) };
  const group = new THREE.Group();
  for (const [k, s] of Object.entries(bin)) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(s.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(s.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(s.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(s.c, 3));
    const m = new THREE.Mesh(g, mats[k]); m.castShadow = true; m.receiveShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = false; group.add(m); const at = g.attributes.position; at.setUsage(THREE.DynamicDrawUsage); sheets[k] = { attr: at, home: at.array.slice() }; s.p = s.n = s.u = s.c = null;
  }
  // shop boards share one sheet
  const sm = new THREE.MeshStandardMaterial({ map: signSheet(), roughness: .7 });
  for (const [i, x, y, z, a, w, rec] of signs) {
    const g = new THREE.BoxGeometry(w, w / 2, .08), u = g.attributes.uv;
    for (let k = 0; k < u.count; k++) { const f = k >= 16 && k < 20; u.setXY(k, ((i % 2) + (f ? u.getX(k) : .02)) / 2, 1 - ((i >> 1) + 1 - (f ? u.getY(k) : .02)) / 4); }
    const m = new THREE.Mesh(g, sm); m.position.set(x, y, z); m.rotation.y = a; m.castShadow = m.receiveShadow = true; group.add(m); rec.meshes.push(m);
  }
  const pool = poolWater(); group.add(pool); scene.add(group); skyline(scene);
  scene.fog = new THREE.Fog(0xe2ad84, 60, 420);
  // barriers
  const gm = new THREE.MeshBasicMaterial({ map: rangoli(), color: new THREE.Color(0xffd090).multiplyScalar(1.9), transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false, fog: false }), gates = new THREE.Group();
  const fill = new THREE.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false, fog: false });
  for (const b of world.gates) { const w = b.z1 - b.z0, h = b.y1, g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.round(w / 1.3), u.getY(i) * Math.round(h / 1.3)); for (const mt of [fill, gm]) { const m = new THREE.Mesh(g, mt); m.position.set((b.x0 + b.x1) / 2, h / 2, (b.z0 + b.z1) / 2); m.rotation.y = Math.PI / 2; gates.add(m); } }
  scene.add(gates);
  buildNav();
  return { group, gates, gateMat: gm, pool };
}

// ---- walkable grid for the practice bot and the minimap ----
import { blocked } from './physics.js';
import { TUNE } from './config.js';
export const nav = { s: .5, w: 0, h: 0, y: null };
function buildNav() {
  const s = nav.s; nav.w = HALF.x * 2 / s; nav.h = HALF.z * 2 / s; nav.y = new Float32Array(nav.w * nav.h).fill(NaN); nav.near = new Uint8Array(nav.w * nav.h);
  const R = TUNE.radius;
  for (let j = 0; j < nav.h; j++) for (let i = 0; i < nav.w; i++) {
    const x = -HALF.x + (i + .5) * s, z = -HALF.z + (j + .5) * s, tops = [];
    for (const b of world.boxes) if (x + R > b.x0 && x - R < b.x1 && z + R > b.z0 && z - R < b.z1) tops.push(b.y1);
    tops.sort((a, b) => a - b);
    for (const t of tops) if (t < 2.6 && !blocked(x, t + .01, z, 1.7)) { nav.y[j * nav.w + i] = t; break; }
  }
  for (let j = 1; j < nav.h - 1; j++) for (let i = 1; i < nav.w - 1; i++) { let c = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const y = nav.y[(j + b) * nav.w + i + a], me = nav.y[j * nav.w + i]; if (!(Math.abs(y - me) < .5)) c++; } nav.near[j * nav.w + i] = c; }
}
export const cell = (x, z) => { const i = Math.min(nav.w - 1, Math.max(0, (x + HALF.x) / nav.s | 0)), j = Math.min(nav.h - 1, Math.max(0, (z + HALF.z) / nav.s | 0)); return j * nav.w + i; };
export const spot = c => ({ x: -HALF.x + (c % nav.w + .5) * nav.s, y: nav.y[c], z: -HALF.z + ((c / nav.w | 0) + .5) * nav.s });
export function openCell(c) { if (!isNaN(nav.y[c])) return c; const i = c % nav.w, j = c / nav.w | 0; for (let r = 1; r < 6; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const x = i + a, z = j + b; if (x >= 0 && z >= 0 && x < nav.w && z < nav.h && !isNaN(nav.y[z * nav.w + x])) return z * nav.w + x; } return c; }
export function findPath(from, to) {
  const a = openCell(cell(from.x, from.z)), b = openCell(cell(to.x, to.z)), N = nav.w * nav.h, g = new Float32Array(N).fill(1e9), par = new Int32Array(N).fill(-1), done = new Uint8Array(N), heap = [];
  const bx = b % nav.w, bz = b / nav.w | 0, H = c => Math.hypot(c % nav.w - bx, (c / nav.w | 0) - bz);
  const push = (f, c) => { let i = heap.length; heap.push([f, c]); while (i) { const p = i - 1 >> 1; if (heap[p][0] <= f) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let l = i * 2 + 1; if (l >= heap.length) break; if (l + 1 < heap.length && heap[l + 1][0] < heap[l][0]) l++; if (heap[l][0] >= heap[i][0]) break; [heap[l], heap[i]] = [heap[i], heap[l]]; i = l; } } return t[1]; };
  g[a] = 0; push(H(a), a);
  while (heap.length) {
    const c = pop(); if (done[c]) continue; done[c] = 1;
    if (c === b) { const out = []; for (let k = c; k !== -1; k = par[k]) out.push(spot(k)); return out.reverse(); }
    const i = c % nav.w, j = c / nav.w | 0;
    for (let dx = -1; dx < 2; dx++) for (let dz = -1; dz < 2; dz++) {
      if (!dx && !dz) continue; const x = i + dx, z = j + dz; if (x < 0 || z < 0 || x >= nav.w || z >= nav.h) continue;
      const n = z * nav.w + x, dy = nav.y[n] - nav.y[c]; if (isNaN(dy) || dy > .45 || dy < -1.4 || done[n]) continue;
      if (dx && dz && (isNaN(nav.y[j * nav.w + x]) || isNaN(nav.y[z * nav.w + i]) || Math.abs(nav.y[j * nav.w + x] - nav.y[c]) > .45 || Math.abs(nav.y[z * nav.w + i] - nav.y[c]) > .45)) continue;
      const k = g[c] + Math.hypot(dx, dz) * (1 + nav.near[n] * .35); if (k < g[n]) { g[n] = k; par[n] = c; push(k + H(n), n); }
    }
  }
  return null;
}
