// What is solid on the islands: ground, bridges, buildings and trunks, looked up by where you are.
import { ground, deck, places, roadAt } from './land.js';
import { Site, plan, raise } from './build.js';
import { plantsIn, PLANT_SOLID, PC } from './plants.js';
const S = 16, EARTH = { kind: 'sack', ground: true }, WATER = { kind: 'glass', ground: true };
const K = (i, j) => (i + 4000) * 8192 + j + 4000;

export class Field {
  constructor() { this.town = new Map(); this.done = new Set(); this.cells = new Map(); this.sites = new Map(); this.lots = new Map(); this.more = []; }
  lotsOf(p) { let l = this.lots.get(p.id); if (!l) this.lots.set(p.id, l = plan(p)); return l; }
  build(p) { // walls of one place, kept for good
    if (this.done.has(p.id)) return this.sites.get(p.id); this.done.add(p.id); const s = new Site(false); for (const l of this.lotsOf(p)) raise(s, l); this.sites.set(p.id, s);
    for (const b of s.solids) for (let i = Math.floor(b.x0 / S); i <= Math.floor(b.x1 / S); i++) for (let j = Math.floor(b.z0 / S); j <= Math.floor(b.z1 / S); j++) { const k = K(i, j); this.town.has(k) ? this.town.get(k).push(b) : this.town.set(k, [b]); this.cells.delete(k); } return s;
  }
  loot(p) { return this.build(p).loot; }
  cell(i, j) {
    const k = K(i, j); let c = this.cells.get(k); if (c) return c; const x = (i + .5) * S, z = (j + .5) * S; for (const p of places) if (!this.done.has(p.id) && Math.abs(x - p.x) < p.r * 1.3 + 40 && Math.abs(z - p.z) < p.r * 1.3 + 40) this.build(p);
    c = (this.town.get(k) || []).slice(); const x0 = i * S, z0 = j * S, a0 = Math.floor((x0 - 2.5) / PC), a1 = Math.floor((x0 + S + 2.5) / PC), b0 = Math.floor((z0 - 2.5) / PC), b1 = Math.floor((z0 + S + 2.5) / PC);
    for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) for (const o of plantsIn(a, b)) { const q = PLANT_SOLID[o.t]; if (!q) continue; const r = q[0] * o.s; if (o.x + r < x0 || o.x - r > x0 + S || o.z + r < z0 || o.z - r > z0 + S) continue; c.push({ x0: o.x - r, x1: o.x + r, z0: o.z - r, z1: o.z + r, y0: o.y - 1, y1: o.y + q[1] * o.s, kind: o.t === 'boulder' || o.t === 'rock' ? 'stone' : 'wood', tree: true }); }
    if (this.cells.size > 9000) { let n = 2500; for (const q of this.cells.keys()) { this.cells.delete(q); if (!--n) break; } } this.cells.set(k, c); return c;
  }
  each(fn, x0, z0, x1, z1) { for (let i = Math.floor(x0 / S); i <= Math.floor(x1 / S); i++) for (let j = Math.floor(z0 / S); j <= Math.floor(z1 / S); j++) for (const b of this.cell(i, j)) if (!b.off && fn(b)) return true; for (const b of this.more) if (b.x1 > x0 && b.x0 < x1 && b.z1 > z0 && b.z0 < z1 && fn(b)) return true; return false; }
  // Ground, bridge or water surface under a point. You float with your chin above the water.
  floor(x, z, y) { let g = ground(x, z); if (g < -1.25) g = -1.25; if (y > 2) { const d = deck(x, z); if (d > g && y > d - 1.6) return d; } return g; }
  stand(x, z, y) { let g = this.floor(x, z, y); this.each(b => { if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 <= y + .6 && b.y1 > g) g = b.y1; return false; }, x, z, x, z); return g; }
  deep(x, z) { return -ground(x, z); }
  over(x, z, y) { const d = deck(x, z); return d > -90 && y > d - 1.6; }
  along(o, d, max, test, best) { // the squares a ray passes, nearest first
    let i = Math.floor(o.x / S), j = Math.floor(o.z / S); const si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1, ax = Math.abs(d.x) < 1e-9 ? 1e9 : S / Math.abs(d.x), az = Math.abs(d.z) < 1e-9 ? 1e9 : S / Math.abs(d.z); let tx = Math.abs(d.x) < 1e-9 ? 1e9 : ((d.x > 0 ? (i + 1) * S : i * S) - o.x) / d.x, tz = Math.abs(d.z) < 1e-9 ? 1e9 : ((d.z > 0 ? (j + 1) * S : j * S) - o.z) / d.z, t = 0;
    for (let n = 0; n < 200; n++) { if (o.y + d.y * t < 60 + ground(o.x + d.x * t, o.z + d.z * t) || d.y < 0) for (const b of this.cell(i, j)) if (!b.off) test(b); const e = Math.min(tx, tz); if (e > max || best() < e) return; t = e; if (tx < tz) { tx += ax; i += si; } else { tz += az; j += sj; } }
  }
  hill(o, d, max) { // where a ray meets the ground or the sea
    let t = 0, y = o.y - this.top(o.x, o.z); if (y < 0) return null; let pt = 0; for (let n = 0; n < 260 && t < max; n++) { pt = t; t = Math.min(max, t + Math.max(.8, Math.min(24, y * (d.y > -.2 ? .8 : .45)))); y = o.y + d.y * t - this.top(o.x + d.x * t, o.z + d.z * t); if (y < 0) { let a = pt, b = t; for (let k = 0; k < 9; k++) { const m = (a + b) / 2; o.y + d.y * m - this.top(o.x + d.x * m, o.z + d.z * m) < 0 ? b = m : a = m; } const p = { x: o.x + d.x * a, y: o.y + d.y * a, z: o.z + d.z * a }, sea = p.y < .1 && ground(p.x, p.z) < -.1; if (sea) return { t: a, n: { x: 0, y: 1, z: 0 }, box: WATER, p }; const e = .6, nx = ground(p.x - e, p.z) - ground(p.x + e, p.z), nz = ground(p.x, p.z - e) - ground(p.x, p.z + e), l = Math.hypot(nx, 2 * e, nz); return { t: a, n: { x: nx / l, y: 2 * e / l, z: nz / l }, box: EARTH, p }; } } return null;
  }
  top(x, z) { const g = ground(x, z); return g < 0 ? 0 : g; }
  // A clear spot to stand or park near a point
  free(x, z, r = 1.2, tries = 40) { for (let n = 0; n < tries; n++) { const a = n * 2.4, q = n * .55 * Math.max(1, r * .7), X = x + Math.cos(a) * q, Z = z + Math.sin(a) * q, y = ground(X, Z); if (y < .6) continue; if (!this.each(b => b.x1 > X - r && b.x0 < X + r && b.z1 > Z - r && b.z0 < Z + r && b.y1 > y + .3 && b.y0 < y + 2.2, X - r, Z - r, X + r, Z + r)) return { x: X, y: ground(X, Z), z: Z }; } return { x, y: Math.max(0, ground(x, z)), z }; }
}
