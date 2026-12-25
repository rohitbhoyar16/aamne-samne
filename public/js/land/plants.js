// Trees, bushes and rocks. Where they stand is computed, so everyone bumps into the same trunk.
import * as THREE from '../../lib/three.module.min.js';
import { Kit } from '../models.js';
import { rng, clamp } from '../config.js';
import { ground, isleAt, roadAt, noise, hash, fbm } from './land.js';

const PC = 64; // metres in one square of plants
// kind: chance weight. big trees show far away, small ones only near
const GROW = {
  ghat: { n: 5, t: { neem: 5, banyan: 1.2, palm: 1.5, bush: 4 } }, desert: { n: 2, t: { khejri: 3, cactus: 2, bush: 2.5, rock: 1 } }, snow: { n: 13, t: { deodar: 10, rock: 2 }, top: 330 }, tea: { n: 5, t: { neem: 2, bamboo: 2, silver: 3 }, tea: true },
  farm: { n: 2.4, t: { neem: 3, sheesham: 2, bush: 1 }, crop: true }, city: { n: 2.4, t: { neem: 2, palm: 2.5, banyan: .4, bush: 2 } }, south: { n: 6, t: { palmyra: 5, coconut: 2, neem: 1.5, bush: 2 } }, backwater: { n: 15, t: { coconut: 10, banana: 4, banyan: .6, bush: 4 } },
  jungle: { n: 24, t: { sal: 9, banyan: 1.5, bamboo: 3, neem: 3, bush: 7 } }, coast: { n: 9, t: { coconut: 7, cashew: 3, bush: 3 } }, boulder: { n: 7, t: { boulder: 5, rock: 4, neem: 1, palm: 1.2, bush: 2 } }, salt: { n: .6, t: { bush: 2, khejri: 1 } }
};
export const PLANT_SOLID = { neem: [.28, 5], banyan: [.8, 6], palm: [.2, 7], coconut: [.18, 9], palmyra: [.24, 9], khejri: [.2, 3], cactus: [.25, 2.4], deodar: [.3, 9], sheesham: [.24, 5], sal: [.24, 9], silver: [.18, 8], cashew: [.3, 3], bamboo: [.7, 6], boulder: [2.1, 2.7], rock: [.75, .8] };
const SMALL = new Set(['bush', 'tea', 'crop', 'banana', 'rock', 'cactus']);

const cells = new Map();
export function plantsIn(ci, cj) { // everything growing in one square
  const k = ci * 4096 + cj; let l = cells.get(k); if (l) return l; l = []; const cx = (ci + .5) * PC, cz = (cj + .5) * PC, is = isleAt(cx, cz, 1.25);
  if (is) {
    const G = GROW[is.theme], r = rng((ci * 73856093 ^ cj * 19349663 ^ is.seed) | 0), wood = fbm(cx / 260, cz / 260, is.seed + 70, 3), kinds = Object.entries(G.t), sum = kinds.reduce((a, b) => a + b[1], 0), n = Math.round(G.n * clamp((wood - .28) * 3.2, .15, 1.9) + r() * .8);
    const free = (x, z, m) => { for (const p of is.places) if (Math.hypot(x - p.x, z - p.z) < p.r * (p.kind === 'village' || p.kind === 'camp' ? .7 : .98) + m) return false; return roadAt(x, z).d > 6.5 + m; };
    for (let i = 0; i < n; i++) { const x = (ci + r()) * PC, z = (cj + r()) * PC, y = ground(x, z), s = .78 + r() * .5, a = r() * 6.28; let q = r() * sum, t = kinds[0][0]; for (const [name, w] of kinds) if ((q -= w) < 0) { t = name; break; } if (y < (t === 'coconut' ? 1.6 : 2.3) || !free(x, z, 1)) continue; const sl = Math.abs(ground(x + 2, z) - y) + Math.abs(ground(x, z + 2) - y); if (sl > 3 || G.top && y > G.top + r() * 60) continue; l.push({ t, x, y: y - .12, z, s, a }); }
    if (G.tea && noise(cx / 210, cz / 210, 5) > .34) for (let i = 0; i < 30; i++) for (let j = 0; j < 11; j++) { const x = (ci + (i + .5) / 30) * PC, z = (cj + (j + .5) / 11) * PC + Math.sin(x / 23) * 1.8; if (!free(x, z, 3)) continue; const y = ground(x, z); if (y < 7) continue; l.push({ t: 'tea', x, y: y - .1, z, s: .9 + hash(i, j, ci) * .25, a: 0 }); }
    if (G.crop) for (let i = 0; i < 17; i++) for (let j = 0; j < 17; j++) { const x = (ci + (i + r()) / 17) * PC, z = (cj + (j + r()) / 17) * PC, f = hash(Math.floor((x + z * .18) / 74), Math.floor(z / 52), 9); const v = f * 97 % 6 | 0; if (f <= .12 || v === 4 || !free(x, z, 2)) continue; const y = ground(x, z); if (y > 3.2) l.push({ t: 'crop', x, y, z, s: .85 + r() * .4, a: r() * 6.28, c: v === 2 || v === 3 ? 1 : 0 }); }
  }
  if (cells.size > 2600) { let n = 700; for (const q of cells.keys()) { cells.delete(q); if (!--n) break; } } cells.set(k, l); return l;
}
export { PC };

function shapes() {
  const W = 0x7a5a3c, G1 = 0x4a8a34, G2 = 0x3a7430, o = {}; const ico = (r, d = 0) => new THREE.IcosahedronGeometry(r, d), cone = (r, h, n = 7) => new THREE.ConeGeometry(r, h, n), cyl = (a, b, h, n = 6) => new THREE.CylinderGeometry(a, b, h, n);
  const blob = (k, r, x, y, z, c, sy = .8) => k.add(ico(r), c, x, y, z, { sy, ry: x * 3 + z });
  const frond = (k, y, n, len, droop, c, c2, wide = .5) => { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + (i % 2) * .2, d = droop * (.75 + (i % 3) * .2); let px = 0, py = y; for (let j = 0; j < 3; j++) { const l = len / 3, t = -.45 + d * j, qx = px + Math.cos(t) * l, qy = py - Math.sin(t) * l, g = new THREE.BufferGeometry(), w0 = wide * [.35, 1, .8][j], w1 = wide * [1, .8, .05][j]; g.setAttribute('position', new THREE.Float32BufferAttribute([px, py, -w0, px, py + .09, 0, qx, qy, -w1, px, py + .09, 0, qx, qy + .06, 0, qx, qy, -w1, px, py + .09, 0, px, py, w0, qx, qy, w1, px, py + .09, 0, qx, qy, w1, qx, qy + .06, 0], 3)); g.computeVertexNormals(); k.add(g, j % 2 ? c2 : c, 0, 0, 0, { ry: a }); px = qx; py = qy; } } return k; };
  const trunk = (k, h, r, lean, c, ring) => { let x = 0; const n = 5; for (let i = 0; i < n; i++) { const nx = lean * ((i + 1) / n) ** 2; k.add(cyl(r * (1 - i * .08), r * (1.05 - i * .07), h / n + .1, 7), i % 2 && ring ? ring : c, (x + nx) / 2, h * (i + .5) / n, 0, { rz: -Math.atan2(nx - x, h / n) }); x = nx; } return x; };
  { const k = new Kit(); k.add(cyl(.16, .3, 3, 7), W, 0, 1.4, 0); for (const [x, z] of [[.8, .3], [-.7, .5], [.1, -.9]]) k.limb([0, 2.4, 0], [x, 3.6, z], .1, W, .06); blob(k, 1.7, .9, 4.3, .4, G1); blob(k, 1.6, -.9, 4.2, .6, G2); blob(k, 1.6, .1, 4.4, -1, 0x55953a); blob(k, 1.5, 0, 5.4, 0, G1); o.neem = k; }
  { const k = new Kit(); k.add(cyl(.18, .28, 3, 7), 0x6b5038, 0, 1.4, 0); blob(k, 1.5, .5, 3.9, .3, 0x6f9a3e, 1); blob(k, 1.4, -.5, 4.6, -.2, 0x5f8c38, 1); blob(k, 1, .1, 5.7, .1, 0x7aa648, 1); o.sheesham = k; }
  { const k = new Kit(); k.add(cyl(.6, 1, 3.4, 9), 0x6b5140, 0, 1.6, 0); for (let i = 0; i < 9; i++) { const a = i * .7; k.limb([Math.cos(a) * .3, 3, Math.sin(a) * .3], [Math.cos(a) * 3.4, 4.4, Math.sin(a) * 3.4], .22, 0x6b5140, .12); if (i % 2) k.limb([Math.cos(a) * 2.6, 4.2, Math.sin(a) * 2.6], [Math.cos(a) * 2.7, 0, Math.sin(a) * 2.7], .07, 0x7d6350); blob(k, 2.1, Math.cos(a) * 3.3, 5.3, Math.sin(a) * 3.3, i % 2 ? 0x3c7030 : 0x467c34, .7); } blob(k, 3, 0, 6.6, 0, 0x4a8436, .7); o.banyan = k; }
  { const k = new Kit(), x = trunk(k, 7, .22, .8, 0x8a7258, 0x786048); const f = new Kit(); frond(f, 7, 12, 3, .55, 0x4f8f35, 0x5fa040, .34); k.p.push(...f.p.map((v, i) => i % 3 ? v : v + x)); k.n.push(...f.n); k.c.push(...f.c); o.palm = k; }
  { const k = new Kit(), x = trunk(k, 9.6, .19, 1.9, 0x9a8468, 0x84705a); const f = new Kit(); frond(f, 9.6, 13, 3.9, .6, 0x57983a, 0x6aac46, .42); for (let i = 0; i < 5; i++) f.ball(.17, Math.cos(i * 1.3) * .3, 9.3, Math.sin(i * 1.3) * .3, i % 2 ? 0xa8802c : 0x7f9a36); k.p.push(...f.p.map((v, i) => i % 3 ? v : v + x)); k.n.push(...f.n); k.c.push(...f.c); o.coconut = k; }
  { const k = new Kit(); trunk(k, 9, .25, .1, 0x4f463c, 0x5c5246); for (let i = 0; i < 22; i++) { const a = i * 2.4, e = -1 + i / 22 * 2.4, c = Math.cos(e), y = 9.2 + Math.sin(e) * 1.4, g = new THREE.CircleGeometry(.75, 5); k.add(g, i % 2 ? 0x4c8036 : 0x5a9040, Math.cos(a) * c * 1.5, y, Math.sin(a) * c * 1.5, { ry: -a + 1.57, rx: e * .5 }).add(g, 0x3f6e2e, Math.cos(a) * c * 1.5, y, Math.sin(a) * c * 1.5, { ry: -a - 1.57, rx: e * .5 }); } o.palmyra = k; }
  { const k = new Kit(); k.limb([0, 0, 0], [.25, 1.5, 0], .17, 0x77583c, .12); for (const [x, y, z] of [[1.1, 2.7, .3], [-.8, 2.8, .4], [.3, 3, -.9]]) k.limb([.25, 1.5, 0], [x, y, z], .08, 0x77583c, .04); blob(k, 1.1, 1.2, 3.1, .3, 0x8a9a4a, .5); blob(k, 1.1, -.9, 3.2, .5, 0x7b8c40, .5); blob(k, 1, .3, 3.4, -1, 0x96a552, .5); o.khejri = k; }
  { const k = new Kit().add(cyl(.17, .2, 2.4, 8), 0x5a8a48, 0, 1.2, 0).ball(.17, 0, 2.4, 0, 0x5a8a48); for (const [s, y] of [[1, 1.1], [-1, 1.5]]) k.limb([0, y, 0], [s * .5, y + .1, 0], .11, 0x528042).limb([s * .5, y + .1, 0], [s * .52, y + .9, 0], .11, 0x5f9250); o.cactus = k; }
  { const k = new Kit().add(cyl(.14, .32, 3, 7), 0x5d4433, 0, 1.4, 0); for (let i = 0; i < 6; i++) k.add(cone(2.5 - i * .38, 2.6, 8), i % 2 ? 0x2d5a34 : 0x376a3c, 0, 2.7 + i * 1.42, 0, { ry: i }); o.deodar = k; }
  { const k = new Kit().add(cyl(.17, .27, 7, 7), 0x7a624a, 0, 3.4, 0); blob(k, 1.9, .5, 7.6, .2, 0x3f7a2e, .9); blob(k, 1.7, -.8, 8.4, -.3, 0x4a8834, .9); blob(k, 1.5, .1, 9.7, .2, 0x57963c, .9); blob(k, 1.1, -.9, 6.2, .8, 0x3a702c); o.sal = k; }
  { const k = new Kit().add(cyl(.11, .19, 7, 6), 0xa89c8a, 0, 3.4, 0); blob(k, 1.2, .3, 6, .1, 0x7f9f6a, 1.1); blob(k, 1.1, -.2, 7.6, 0, 0x8fae78, 1.1); blob(k, .8, 0, 8.9, 0, 0x9ab884, 1.2); o.silver = k; }
  { const k = new Kit().limb([0, 0, 0], [.3, 1.4, .1], .27, 0x7d6248, .2); blob(k, 1.9, .2, 2.7, .2, 0x4f8a34, .65); blob(k, 1.6, -1.4, 2.4, -.4, 0x5b9a3a, .65); blob(k, 1.5, 1.5, 2.5, -.7, 0x44802e, .65); for (let i = 0; i < 6; i++) k.ball(.1, Math.cos(i) * 1.9, 2.2, Math.sin(i) * 1.7, i % 2 ? 0xe0562c : 0xf0b02a); o.cashew = k; }
  { const k = new Kit(); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = .15 + (i % 3) * .22, x = Math.cos(a) * q, z = Math.sin(a) * q, l = 1 + (i % 3) * .5; k.add(cyl(.045, .06, 6.4, 5), i % 2 ? 0x8fae4a : 0xa3bb58, x + Math.cos(a) * l * .4, 3.1, z + Math.sin(a) * l * .4, { rz: -Math.cos(a) * l * .13, rx: Math.sin(a) * l * .13 }); blob(k, .85, Math.cos(a) * (q + l), 6 + (i % 2) * .5, Math.sin(a) * (q + l), i % 2 ? 0x6f9f3a : 0x82b046, .6); } o.bamboo = k; }
  { const k = new Kit().add(cyl(.11, .16, 1.7, 7), 0x8fa050, 0, .8, 0); frond(k, 1.6, 7, 2.1, .5, 0x6fb040, 0x82c04a, .5); o.banana = k; }
  { const k = new Kit(); blob(k, .62, 0, .35, 0, 0x5f8f3a, .75); blob(k, .5, .5, .3, .2, 0x547f34, .75); blob(k, .48, -.4, .28, .3, 0x6b9a42, .7); o.bush = k; }
  o.tea = new Kit().add(new THREE.CylinderGeometry(.72, .95, .72, 7), 0x3f8a2e, 0, .36, 0, { sx: 1.35 }).add(new THREE.CylinderGeometry(.6, .74, .1, 7), 0x6cb840, 0, .76, 0, { sx: 1.35 });
  { const k = new Kit(); for (let i = 0; i < 5; i++) { const a = i * 1.26, x = Math.cos(a) * .32, z = Math.sin(a) * .32; k.add(cone(.05, .8, 3), 0x6f9a3a, x, .4, z).add(ico(.15), 0xffd21a, x * 1.15, .86, z * 1.15, { sy: .7 }); } o.crop = k; }
  { const k = new Kit(), g = ico(2.4, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = 1 + (noise(p.getX(i) * 1.1 + 5, p.getZ(i) * 1.1 + p.getY(i), 3) - .5) * .35; p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) * n); } g.computeVertexNormals(); k.add(g, 0xc49a6a, 0, 1.2, 0, { sy: .82 }).add(ico(1.3, 1), 0xb58a5c, 1.1, 3.5, .2, { sy: .8 }); o.boulder = k; }
  o.rock = new Kit().add(ico(.9), 0xa08d74, 0, .3, 0, { sy: .7 }).add(ico(.5), 0x8f7e68, .9, .15, .3);
  for (const k in o) o[k] = o[k].geo(); return o;
}
// Far away a tree is a few faces in the right colour
const farShape = (c, h, r, tr = .3) => { const k = new Kit(); k.add(new THREE.CylinderGeometry(.14, .2, h * tr * 1.4, 3), 0x6b5038, 0, h * tr * .7, 0).add(new THREE.OctahedronGeometry(r), c, 0, h * (tr + (1 - tr) / 2), 0, { sy: h * (1 - tr) / 2 / r }); return k.geo(); };
const FAR = { neem: [0x47832f, 6.6, 2.4], sheesham: [0x6a963c, 6.6, 1.7], banyan: [0x44793a, 8, 4.6, .4], palm: [0x55953a, 7.7, 2.2, .82], coconut: [0x5fa03f, 10.4, 2.6, .84], palmyra: [0x4f8638, 10.6, 1.7, .74], khejri: [0x86964a, 3.9, 1.7, .6], deodar: [0x32623a, 12, 2.1, .12], sal: [0x468232, 11, 2, .5], silver: [0x8aa872, 9.8, 1.2, .5], cashew: [0x4f8a34, 3.8, 2.4, .35], bamboo: [0x7ca842, 7, 1.7, .3], boulder: [0xbf9566, 4.2, 2.6, 0] };

export function plants(root) {
  const S = shapes(), mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), near = {}, far = {}, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), Z = new THREE.Vector3(), C = new THREE.Color(); const sway = { value: 0 };
  mat.onBeforeCompile = s => { s.uniforms.tm = sway; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float tm;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat sw=max(0.,position.y-1.)*.012;transformed.x+=sin(tm*1.3+instanceMatrix[3].x*.3+position.y*.4)*sw;transformed.z+=cos(tm*1.1+instanceMatrix[3].z*.3)*sw;\n#endif'); };
  const pool = (g, n, cast) => { const m = new THREE.InstancedMesh(g, mat, n); m.count = 0; m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = true; m.userData.n = n; root.add(m); return m; };
  for (const k in S) near[k] = pool(S[k], k === 'tea' ? 3600 : k === 'crop' ? 3600 : k === 'bush' ? 700 : 420, k !== 'crop'); for (const k in FAR) far[k] = pool(farShape(...FAR[k]), 5200, false); near.crop.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3600 * 3).fill(1), 3);
  let ax = 1e9, az = 1e9, ay = 0, todo = [], busy = false, cnt = null, last = null; const put = (m, o) => { if (m.userData.i >= m.userData.n) return; Q.setFromAxisAngle(Y, o.a); M.compose(P.set(o.x, o.y, o.z), Q, Z.setScalar(o.s)); m.setMatrixAt(m.userData.i++, M); };
  return { mat, near, far, update(e, q, slow) {
    sway.value = performance.now() / 1000 % 1000; const lift = Math.abs(e.y - ay) > 60; if (Math.hypot(e.x - ax, e.z - az) < 16 && !lift && last === q) return; if (!busy) { ax = e.x; az = e.z; ay = e.y; last = q; busy = true; todo = []; const R = Math.ceil(q.big / PC), ci = Math.floor(ax / PC), cj = Math.floor(az / PC); for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) if (Math.hypot(i, j) <= R + .5) todo.push([ci + i, cj + j]); todo.sort((a, b) => Math.hypot(a[0] - ci, a[1] - cj) - Math.hypot(b[0] - ci, b[1] - cj)); }
    const t0 = performance.now(), T = 3.5 * slow; let i = 0; for (const [a, b] of todo) { if (!cells.has(a * 4096 + b)) { if (performance.now() - t0 > T) return; plantsIn(a, b); } i++; }
    for (const m of [...Object.values(near), ...Object.values(far)]) m.userData.i = 0; const N1 = q.near * 1.5, B = q.bush;
    for (const [a, b] of todo) for (const o of plantsIn(a, b)) { const d = Math.hypot(o.x - ax, o.z - az); if (o.t === 'crop') { if (d < B * .55) { const m = near.crop; if (m.userData.i < m.userData.n) { C.set(o.c ? 0x9acb5a : 0xffffff).toArray(m.instanceColor.array, m.userData.i * 3); put(m, o); } } } else if (o.t === 'tea') { if (d < B) put(near.tea, o); } else if (SMALL.has(o.t)) { if (d < B * 1.6) put(near[o.t], o); } else if (d < N1) put(near[o.t], o); else if (far[o.t]) put(far[o.t], o); else if (d < N1 * 2) put(near[o.t], o); }
    near.crop.instanceColor.needsUpdate = true; for (const m of [...Object.values(near), ...Object.values(far)]) { m.count = m.userData.i; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } busy = false;
  } };
}
