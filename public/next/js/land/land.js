// The islands: where they are, how high the ground is, where roads and towns go.
// Everything comes from formulas and fixed seeds, so every player has the same land and nothing is downloaded.
import { rng, clamp, lerp } from '../config.js';

export const SIZE = 49152, TILE = 192, CELL = 6, N = TILE / CELL; // metres
const hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y, s = 0) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
export function fbm(x, y, s, o = 4) { let a = .5, t = 0, m = 0; for (let k = 0; k < o; k++) { t += noise(x, y, s + k * 17) * a; m += a; a *= .5; x = x * 2.03 + 11.3; y = y * 2.03 - 7.7; } return t / m; }
const ridge = (x, y, s, o = 4) => { let a = .5, t = 0, m = 0; for (let k = 0; k < o; k++) { const n = 1 - Math.abs(noise(x, y, s + k * 31) * 2 - 1); t += n * n * a; m += a; a *= .5; x = x * 2.07 + 5.1; y = y * 2.07 + 9.2; } return t / m; };
export const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

// ---- the twelve islands. places: [name, kind, compass angle (0 = east, 90 = south), how far out 0..1 or 'c' for the coast, radius]
const RAW = [
  ['sangam', 'Sangam', 'ghat', 0, 0, 2600, 'Old river town with steps down to the water', [['Purana Shahar', 'town', 200, .12, 210], ['Assi Ghat', 'ghat', 0, 'c', 130], ['Lal Chowk', 'town', 120, .5, 150], ['Kisan Basti', 'village', 255, .55, 110]]],
  ['registan', 'Registan', 'desert', 9200, -6200, 3300, 'Dunes, a sandstone fort and a haveli town', [['Suraj Garh', 'fort', 210, .3, 170], ['Haveli Bazaar', 'town', 60, .34, 190], ['Oont Mandi', 'village', 330, .58, 110]]],
  ['himgiri', 'Himgiri', 'snow', 0, -14900, 3500, 'Snow peaks, pine forest and wooden villages', [['Pahadi Gaon', 'town', 95, .58, 150], ['Baraf Chowki', 'camp', 200, .42, 90], ['Shanti Stupa', 'stupa', 350, .5, 90]]],
  ['chai', 'Chai Bagan', 'tea', 8300, -14300, 2350, 'Tea gardens on green hills', [['Tea Factory', 'factory', 160, .3, 120], ['Bagan Basti', 'village', 20, .45, 120], ['Baans Van', 'camp', 280, .55, 70]]],
  ['sarson', 'Sarson Khet', 'farm', -8000, -12300, 2600, 'Mustard fields, tractors and a highway dhaba', [['Pind', 'town', 30, .16, 160], ['Highway Dhaba', 'dhaba', 350, .62, 70], ['Mandi', 'village', 190, .5, 120]]],
  ['bandar', 'Bandar', 'city', -12300, -3400, 3100, 'Port city: towers, chawls and container docks', [['Naya Shahar', 'city', 330, .14, 330], ['Dockyard', 'dock', 180, 'c', 170], ['Chawl Gali', 'town', 100, .5, 190], ['Sagar Darwaza', 'gateway', 60, 'c', 90]]],
  ['kovil', 'Kovil Nagar', 'south', -15400, 3600, 1900, 'Painted temple tower and pillared halls', [['Gopuram', 'gopuram', 180, .12, 140], ['Agraharam', 'town', 40, .5, 140]]],
  ['kayal', 'Kayal', 'backwater', -9300, 8600, 3000, 'Backwaters, coconut palms and tiled houses', [['Kettu Gaon', 'town', 200, .2, 160], ['Nauka Ghat', 'jetty', 0, 'c', 90], ['Masala Bazaar', 'village', 300, .5, 130]]],
  ['satpura', 'Satpura Van', 'jungle', -2300, 6900, 1950, 'Tiger forest, watchtowers and ruins', [['Van Chowki', 'camp', 270, .3, 90], ['Purane Khandar', 'ruins', 60, .4, 100]]],
  ['konkan', 'Konkan', 'coast', 3600, 13600, 2750, 'Beaches, bright villas and a lighthouse', [['Machhli Gaon', 'town', 250, .4, 160], ['Deep Stambh', 'lighthouse', 90, 'c', 80], ['Samudra Tat', 'shacks', 180, 'c', 100], ['Kaaju Wadi', 'village', 330, .5, 110]]],
  ['hampi', 'Pathar Nagari', 'boulder', 10600, 11200, 2250, 'Ruined stone city among giant boulders', [['Pathar Mandap', 'ruins', 200, .15, 170], ['Tungabhadra Basti', 'village', 20, .5, 110]]],
  ['rann', 'Safed Rann', 'salt', 14600, 3900, 2650, 'White salt desert and round mud huts', [['Bhunga Basti', 'bhunga', 180, .3, 130], ['Namak Kendra', 'saltworks', 30, .4, 100]]]
];
// Bridges and long roads between islands: [island, place, island, place]
const LINKS = [[0, 2, 8, 0], [8, 1, 9, 0], [9, 3, 10, 0], [10, 1, 11, 0], [2, 0, 3, 0], [2, 1, 4, 0], [5, 2, 6, 1], [6, 1, 7, 0], [0, 3, 4, 1]];

export const isles = [], places = [];
const D2R = Math.PI / 180, coastR = (is, a) => is.r * (.84 + .3 * noise(Math.cos(a) * 1.7 + 9, Math.sin(a) * 1.7 + 9, is.seed) + .09 * noise(Math.cos(a) * 5 + 20, Math.sin(a) * 5 + 20, is.seed + 3));
RAW.forEach(([id, name, theme, x, z, r, about, pl], k) => { const is = { id, name, theme, x, z, r, about, seed: 100 + k * 13, k, places: [] }; isles.push(is);
  for (const [n, kind, deg, f, pr] of pl) { const a = deg * D2R, R = coastR(is, a), d = f === 'c' ? R - pr * .92 : f * R; const p = { name: n, kind, isle: is, theme, x: Math.round(x + Math.cos(a) * d), z: Math.round(z + Math.sin(a) * d), r: pr, dir: a, id: places.length, seed: 1000 + places.length * 37 }; is.places.push(p); places.push(p); } });
export const isleAt = (x, z, pad = 1.5) => { let b = null, bd = 1e9; for (const i of isles) { const d = Math.hypot(x - i.x, z - i.z) / i.r; if (d < pad && d < bd) { bd = d; b = i; } } return b; };

// Height of each kind of land, before towns and roads flatten it. k: 0 at the beach, 1 well inland
function lay(is, x, z, k, t) {
  const s = is.seed, u = x - is.x, v = z - is.z;
  switch (is.theme) {
    case 'ghat': return 4 + 9 * fbm(u / 420, v / 420, s) * k;
    case 'desert': { const w = u / 95 + noise(u / 260, v / 260, s) * 3.4 + v / 240, d = 1 - Math.abs(((w % 1) + 1) % 1 * 2 - 1); return 5 + k * (10 * fbm(u / 700, v / 700, s) + d * d * (3 - 2 * d) * 11 * noise(u / 500, v / 500, s + 5)) + 62 * smooth(520, 190, Math.hypot(u - is.places[0].x + is.x, v - is.places[0].z + is.z)); }
    case 'snow': { const m = ridge(u / 1500, v / 1500, s, 5), far = smooth(.05, .75, t); return 6 + k * 40 * fbm(u / 500, v / 500, s) + far * far * 760 * m * m * 1.35; }
    case 'tea': return 6 + k * (70 * fbm(u / 520, v / 520, s, 3) + 120 * smooth(.2, .8, t) * fbm(u / 900, v / 900, s + 2, 3));
    case 'farm': return 4.5 + 4 * k * fbm(u / 600, v / 600, s, 2);
    case 'city': return 4.6 + 3 * k * fbm(u / 700, v / 700, s, 2) + 90 * smooth(.35, .8, t) * smooth(.55, .8, noise(u / 900, v / 900, s + 8));
    case 'south': return 5 + 7 * k * fbm(u / 400, v / 400, s) + 70 * smooth(230, 40, Math.hypot(u - 520, v + 620));
    case 'backwater': { const n = Math.abs(noise(u / 520, v / 520, s) - .5), m = Math.abs(noise(u / 330 + 4, v / 330, s + 4) - .5); return 3.4 + 4 * k * fbm(u / 300, v / 300, s) - 7.5 * k * (1 - smooth(.018, .045, Math.min(n, m))) + 40 * smooth(.45, .9, t) * smooth(.6, .85, noise(u / 700, v / 700, s + 9)); }
    case 'jungle': return 5 + k * (75 * fbm(u / 480, v / 480, s) * smooth(0, .5, t) + 14 * fbm(u / 130, v / 130, s + 3));
    case 'coast': return 4 + k * (48 * smooth(.35, .62, fbm(u / 620, v / 620, s)) + 8 * fbm(u / 200, v / 200, s + 2));
    case 'boulder': return 5 + k * (16 * fbm(u / 380, v / 380, s) + 46 * smooth(.58, .76, noise(u / 330, v / 330, s + 6)) * (0.6 + .5 * ridge(u / 90, v / 90, s, 2)));
    default: return 1.9 + .9 * k * fbm(u / 500, v / 500, s, 2); // salt
  }
}
function bare(x, z, is) { // land and seabed
  if (!is) return -34; const u = x - is.x, v = z - is.z, d = Math.hypot(u, v), a = Math.atan2(v, u), R = coastR(is, a), m = R - d; // m: metres inland
  if (m < 0) return Math.max(-34, m * .07); const k = smooth(20, 420, m); return Math.min(m * .075, 1e3) * (1 - smooth(0, 60, m)) + smooth(0, 60, m) * lay(is, x, z, k, clamp(m / R, 0, 1));
}
const PADS = new Set(['ghat', 'dock', 'jetty', 'gateway', 'lighthouse', 'shacks']);
for (const p of places) { const h = bare(p.x, p.z, p.isle); p.y = Math.round(clamp(h, p.kind === 'shacks' ? 2.2 : 3.2, 600) * 10) / 10; if (PADS.has(p.kind)) p.y = p.kind === 'lighthouse' ? 14 : p.kind === 'shacks' ? 2.4 : 4.4; p.face = Math.round(((-p.dir + Math.PI / 2) / (Math.PI / 2))) & 3; p.fx = [0, 1, 0, -1][p.face]; p.fz = [1, 0, -1, 0][p.face]; }
// Waterfronts: the shore is cut away in front of steps, docks and jetties. [starts at, slope, half width]
const CUT = { ghat: [6.5, .2, 84], dock: [45, .8, 90], jetty: [5, .16, 40], gateway: [15, .4, 60], shacks: [14, .06, 90] };
function level(x, z) { const is = isleAt(x, z); let h = bare(x, z, is); if (is) for (const p of is.places) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r * 1.7) h = lerp(p.y, h, smooth(p.r * 1.06, p.r * 1.7, d)); const c = CUT[p.kind]; if (c && d < 420) { const u = (x - p.x) * p.fx + (z - p.z) * p.fz, v = Math.abs((x - p.x) * p.fz - (z - p.z) * p.fx); if (u > c[0] && v < c[2] * 1.5) h = Math.min(h, lerp(Math.max(-9, p.y - .7 - (u - c[0]) * c[1]), h, smooth(c[2], c[2] * 1.5, v))); } } return h; }

// ---- roads ----
export const roads = [], GRID = 96, segs = new Map(); const key = (i, j) => (i + 600) * 1300 + j + 600;
function road(a, b, long) {
  const L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(3, Math.round(L / 24)), nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L, s = roads.length * 7 + 5, pts = [], amp = long ? .025 : .13;
  for (let i = 0; i <= n; i++) { const t = i / n, w = (noise(t * 3.1, s, 77) - .5) * 2 * L * amp * Math.sin(t * Math.PI); pts.push({ x: lerp(a.x, b.x, t) + nx * w, z: lerp(a.z, b.z, t) + nz * w }); }
  if (a.kind === 'fort') { const E = pts[10], gx = a.x + 2, gz = a.z + 60; for (let i = 0; i < 10; i++) { const t = i / 10, u = 1 - t; pts[i] = { x: u * u * gx + 2 * u * t * gx + t * t * E.x, z: u * u * gz + 2 * u * t * (gz + 90) + t * t * E.z }; } } // the road ends at the gate, not in the wall
  for (const p of pts) { const g = level(p.x, p.z); Object.assign(p, { g, h: g < 1.6 ? (long ? 10.5 : 3.2) : Math.max(g, 2.8) }); }
  for (let q = 0; q < (long ? 9 : 14); q++) { const o = pts.map(p => p.h); for (let i = 1; i < pts.length - 1; i++) pts[i].h = (o[i - 1] + o[i] * 2 + o[i + 1]) / 4; }
  const G = 24 * .2; for (let q = 0; q < 60; q++) { for (let i = 1; i < pts.length - 1; i++) pts[i].h = clamp(pts[i].h, Math.max(pts[i - 1].h, pts[i + 1].h) - G, Math.min(pts[i - 1].h, pts[i + 1].h) + G); }
  for (const p of pts) p.over = p.h - p.g > 4.5 || p.g < 0; const r = { pts, long, a, b, len: L, id: roads.length }; roads.push(r);
  for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], e = { p, q, r, i, dx: q.x - p.x, dz: q.z - p.z, over: p.over || q.over }; e.l2 = e.dx * e.dx + e.dz * e.dz; for (let gi = Math.floor((Math.min(p.x, q.x) - 22) / GRID); gi <= Math.floor((Math.max(p.x, q.x) + 22) / GRID); gi++) for (let gj = Math.floor((Math.min(p.z, q.z) - 22) / GRID); gj <= Math.floor((Math.max(p.z, q.z) + 22) / GRID); gj++) { const k = key(gi, gj); segs.has(k) ? segs.get(k).push(e) : segs.set(k, [e]); } }
}
for (const is of isles) for (let i = 1; i < is.places.length; i++) road(is.places[i === 3 ? 1 : 0], is.places[i]);
for (const [a, b, c, d] of LINKS) road(isles[a].places[b], isles[c].places[d], true);
// Nearest road within 22 m: {d, h, over}
const RD = { d: 99, h: 0, over: false, e: null, t: 0 };
export function roadAt(x, z) { RD.d = 99; RD.e = null; const l = segs.get(key(Math.floor(x / GRID), Math.floor(z / GRID))); if (l) for (const e of l) { const t = clamp(((x - e.p.x) * e.dx + (z - e.p.z) * e.dz) / e.l2, 0, 1), d = Math.hypot(e.p.x + e.dx * t - x, e.p.z + e.dz * t - z); if (d < RD.d) { RD.d = d; RD.h = e.p.h + (e.q.h - e.p.h) * t; RD.over = e.over; RD.e = e; RD.t = t; } } return RD; }
// The way by road from one spot to another, as points. null when no road goes there.
export function way(a, b) {
  const near = p => { let n = null, d = 900 * 900; for (const r of roads) for (let i = 0; i < r.pts.length; i++) { const q = (r.pts[i].x - p.x) ** 2 + (r.pts[i].z - p.z) ** 2; if (q < d) { d = q; n = { r, i }; } } return n; }, s = near(a), e = near(b); if (!s || !e) return null; const cut = (r, i, j) => i <= j ? r.pts.slice(i, j + 1) : r.pts.slice(j, i + 1).reverse(); if (s.r === e.r) return cut(s.r, s.i, e.i);
  const D = new Map(), from = new Map(), end = s.r.pts.length - 1; D.set(s.r.a, s.i); D.set(s.r.b, end - s.i); const done = new Set(); for (;;) { let u = null, ud = 1e9; for (const [p, d] of D) if (!done.has(p) && d < ud) { ud = d; u = p; } if (!u) break; done.add(u); for (const r of roads) { const v = r.a === u ? r.b : r.b === u ? r.a : null; if (!v) continue; const d = ud + r.pts.length; if (d < (D.get(v) ?? 1e9)) { D.set(v, d); from.set(v, { r, u }); } } }
  const da = (D.get(e.r.a) ?? 1e9) + e.i, db = (D.get(e.r.b) ?? 1e9) + e.r.pts.length - 1 - e.i; if (Math.min(da, db) > 1e8) return null; let n = da < db ? e.r.a : e.r.b, out = cut(e.r, n === e.r.a ? 0 : e.r.pts.length - 1, e.i); while (from.has(n)) { const { r, u } = from.get(n); out = [...cut(r, r.a === u ? 0 : r.pts.length - 1, r.a === u ? r.pts.length - 1 : 0), ...out]; n = u; } return [...cut(s.r, s.i, n === s.r.a ? 0 : end), ...out];
}
export const ROAD = 4.2; // half width
export function height(x, z) { let h = level(x, z); const r = roadAt(x, z); if (r.d < 20 && !r.over) h = lerp(r.h, h, smooth(ROAD + 2.5, 19, r.d)); return h; }

// ---- the ground you walk on: the same 6 m grid the nearest terrain is drawn with ----
const tiles = new Map(); let lastK = -1, lastT = null;
export function tile(i, j) { const k = key(i, j); let t = tiles.get(k); if (t) return t; t = new Float32Array((N + 1) * (N + 1)); for (let b = 0, q = 0; b <= N; b++) for (let a = 0; a <= N; a++) t[q++] = height(i * TILE + a * CELL, j * TILE + b * CELL); if (tiles.size > 700) { let n = 200; for (const q of tiles.keys()) { tiles.delete(q); if (!--n) break; } } tiles.set(k, t); return t; }
export function ground(x, z) {
  const i = Math.floor(x / TILE), j = Math.floor(z / TILE), k = key(i, j); const t = k === lastK ? lastT : (lastK = k, lastT = tile(i, j)); const u = (x - i * TILE) / CELL, v = (z - j * TILE) / CELL, a = Math.min(N - 1, u | 0), b = Math.min(N - 1, v | 0), fu = u - a, fv = v - b, q = b * (N + 1) + a;
  return fu + fv < 1 ? t[q] + (t[q + 1] - t[q]) * fu + (t[q + N + 1] - t[q]) * fv : t[q + N + 2] + (t[q + N + 1] - t[q + N + 2]) * (1 - fu) + (t[q + 1] - t[q + N + 2]) * (1 - fv);
}
// Bridge deck above a point, or -99
export function deck(x, z) { const r = roadAt(x, z); return r.e && r.over && r.d < ROAD + 1 ? r.h : -99; }
export const place = n => places.find(p => p.name === n);

// ---- colour of the ground ----
const C = { sand: [.86, .73, .5], wet: [.62, .53, .38], bed: [.32, .56, .55] };
const PAL = { ghat: [[.55, .55, .3], [.66, .6, .38], [.5, .47, .36]], desert: [[.9, .66, .38], [.95, .76, .47], [.75, .5, .3]], snow: [[.3, .4, .22], [.42, .45, .27], [.4, .38, .37]], tea: [[.24, .46, .17], [.33, .54, .2], [.45, .33, .2]], farm: [[.5, .56, .23], [.6, .6, .3], [.5, .4, .25]], city: [[.52, .52, .42], [.6, .58, .48], [.48, .44, .38]], south: [[.62, .55, .3], [.5, .56, .27], [.6, .42, .28]], backwater: [[.26, .5, .2], [.36, .57, .24], [.42, .34, .22]], jungle: [[.22, .38, .14], [.35, .43, .18], [.4, .32, .2]], coast: [[.46, .5, .22], [.62, .4, .24], [.6, .3, .18]], boulder: [[.68, .56, .34], [.56, .55, .3], [.6, .46, .34]], salt: [[.93, .92, .89], [.88, .87, .85], [.8, .72, .6]] };
const mix = (o, a, b, t) => { o[0] = a[0] + (b[0] - a[0]) * t; o[1] = a[1] + (b[1] - a[1]) * t; o[2] = a[2] + (b[2] - a[2]) * t; };
const FIELD = [[.92, .76, .12], [.93, .8, .16], [.38, .56, .18], [.48, .62, .22], [.56, .43, .27], [.9, .74, .14]];
export function tint(o, x, z, h, slope, is) {
  if (h < -1.2 || !is) { mix(o, C.wet, C.bed, smooth(-1, -14, h)); for (let i = 0; i < 3; i++) o[i] = o[i] ** 2.1; return; } const p = PAL[is.theme], n = fbm(x / 60, z / 60, is.seed + 40, 3), t = is.theme; mix(o, p[0], p[1], smooth(.3, .7, n));
  if (t === 'farm' && h > 3) { const i = Math.floor((x + z * .18) / 74), j = Math.floor(z / 52), q = hash(i, j, 9); if (q > .12) mix(o, o, FIELD[q * 97 % 6 | 0], .85); }
  if (t === 'salt') { const c = Math.abs(noise(x / 9, z / 9, 4) - .5) < .04 ? .87 : 1; o[0] *= c; o[1] *= c; o[2] *= c; }
  if (t === 'snow') { const s = smooth(150, 260, h + (n - .5) * 130) * (1 - smooth(.62, .95, slope)); mix(o, o, p[2], smooth(.45, .8, slope)); mix(o, o, [.95, .97, 1], s); } else mix(o, o, p[2], smooth(.38, .75, slope));
  if (t !== 'salt') { const b = 1 - smooth(1.8, 3.4, h + (n - .5) * 1.6); mix(o, o, C.sand, b); } mix(o, o, C.wet, 1 - smooth(-.5, .7, h));
  for (const q of is.places) { const d = Math.hypot(x - q.x, z - q.z); if (d < q.r * 1.15) mix(o, o, t === 'snow' ? [.55, .5, .44] : t === 'desert' ? [.84, .63, .42] : t === 'salt' ? [.86, .78, .66] : t === 'city' ? [.5, .48, .46] : [.66, .54, .38], .75 * smooth(q.r * 1.15, q.r * .85, d)); }
  const r = roadAt(x, z); if (r.d < 9 && !r.over) mix(o, o, [.6, .5, .37], .6 * smooth(9, 5, r.d));
  const g = .93 + .14 * noise(x / 7, z / 7, 3); for (let i = 0; i < 3; i++) o[i] = (o[i] * g) ** 2.1; // to the light values the renderer works in
}
export { hash };
