// The small map in the corner and the big one, both painted from the same land.
import { clamp } from '../config.js';
import { isles, places, roads, roadAt, height, ground, tint, isleAt, TILE, ROAD, smooth } from './land.js';
const o = [0, 0, 0], css = v => Math.min(255, Math.max(0, v ** (1 / 2.2) * 235)) | 0;
function shade(d, q, x, z, h, hx, hz) { const is = isleAt(x, z, 1.4); if (h < 0 || !is) { const t = is ? smooth(-14, 0, h) : 0; d[q] = 26 + 62 * t; d[q + 1] = 92 + 78 * t; d[q + 2] = 134 + 36 * t; d[q + 3] = 255; return; } tint(o, x, z, h, Math.hypot(hx, hz), is); const s = clamp(1 + (hx * .7 + hz * .7) * .9, .55, 1.35); for (let i = 0; i < 3; i++) d[q + i] = Math.min(255, css(o[i]) * s); d[q + 3] = 255; }

// ---- whole archipelago, painted a few rows at a time so the game never stops for it ----
export const BIG = 1000, SPAN = 40000; let big = null, row = 0, raw = null;
export const toBig = v => (v + SPAN / 2) / SPAN * BIG;
export function paintBig(ms = 3) {
  if (!big) { big = document.createElement('canvas'); big.width = big.height = BIG; const g = big.getContext('2d'); g.fillStyle = '#1a5c86'; g.fillRect(0, 0, BIG, BIG); raw = g.createImageData(BIG, 4); } if (row >= BIG) return big; const g = big.getContext('2d'), t0 = performance.now(), st = SPAN / BIG;
  while (row < BIG && performance.now() - t0 < ms) { for (let j = 0; j < 4; j++) for (let i = 0; i < BIG; i++) { const x = (i + .5) * st - SPAN / 2, z = (row + j + .5) * st - SPAN / 2, q = (j * BIG + i) * 4; if (!isleAt(x, z, 1.32)) { raw.data[q] = 26; raw.data[q + 1] = 92; raw.data[q + 2] = 134; raw.data[q + 3] = 255; continue; } const h = height(x, z); shade(raw.data, q, x, z, h, (height(x - 30, z) - h) / 30, (height(x, z - 30) - h) / 30); } g.putImageData(raw, 0, row); row += 4; }
  if (row >= BIG) { g.lineJoin = 'round'; for (const [w, c] of [[2.6, 'rgba(40,28,18,.65)'], [1.3, '#f6e3b8']]) { g.lineWidth = w; g.strokeStyle = c; for (const r of roads) { g.beginPath(); r.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](toBig(p.x), toBig(p.z))); g.stroke(); } } }
  return big;
}
export const bigReady = () => row >= BIG;
// ---- one square of ground up close ----
const tiles = new Map(); let quota = 1;
function tileImg(i, j) { const k = i + ':' + j; let c = tiles.get(k); if (c) return c; if (quota-- <= 0) return null; c = document.createElement('canvas'); const n = 32; c.width = c.height = n; const g = c.getContext('2d'), m = g.createImageData(n, n), s = TILE / n; for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const x = i * TILE + (a + .5) * s, z = j * TILE + (b + .5) * s, h = ground(x, z); shade(m.data, (b * n + a) * 4, x, z, h, (ground(x - 4, z) - h) / 4, (ground(x, z - 4) - h) / 4); } g.putImageData(m, 0, 0); if (tiles.size > 260) tiles.delete(tiles.keys().next().value); tiles.set(k, c); return c; }
// draws what surrounds (x, z). half: metres from the middle to the edge
export function mini(g, w, x, z, half, field) {
  quota = 2; const s = w / (half * 2); g.save(); g.fillStyle = '#1a5c86'; g.fillRect(0, 0, w, w); g.translate(w / 2, w / 2); g.scale(s, s); g.translate(-x, -z); g.imageSmoothingEnabled = true; for (let i = Math.floor((x - half) / TILE); i <= Math.floor((x + half) / TILE); i++) for (let j = Math.floor((z - half) / TILE); j <= Math.floor((z + half) / TILE); j++) { const c = tileImg(i, j); if (c) g.drawImage(c, i * TILE, j * TILE, TILE + 1, TILE + 1); }
  g.lineJoin = g.lineCap = 'round'; for (const [q, c] of [[ROAD * 2 + 5, 'rgba(40,28,18,.5)'], [ROAD * 2, '#e9d3a2']]) { g.lineWidth = Math.max(q, 2 / s); g.strokeStyle = c; for (const r of roads) { let on = false; g.beginPath(); for (let i = 0; i < r.pts.length; i++) { const p = r.pts[i], near = Math.abs(p.x - x) < half + 60 && Math.abs(p.z - z) < half + 60; if (near && !on && i) g.moveTo(r.pts[i - 1].x, r.pts[i - 1].z); if (near) on ? g.lineTo(p.x, p.z) : i ? g.lineTo(p.x, p.z) : g.moveTo(p.x, p.z); else if (on) g.lineTo(p.x, p.z); on = near; } g.stroke(); } }
  if (half < 900) { g.fillStyle = '#7a4a32'; for (const p of places) if (Math.hypot(p.x - x, p.z - z) < p.r + half * 1.5) for (const l of field.lotsOf(p)) if (Math.abs(l.x - x) < half + 20 && Math.abs(l.z - z) < half + 20) { const t = l.rot & 1, W = Math.min(t ? l.d || l.w : l.w, 60), D = Math.min(t ? l.w : l.d || l.w, 60); g.fillRect(l.x - W / 2, l.z - D / 2, W, D); } }
  g.restore(); return s;
}
export { places, isles };
