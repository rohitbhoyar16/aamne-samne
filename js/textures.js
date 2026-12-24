// Surfaces are painted on canvases at load, so the game ships no image files.
import * as THREE from '../lib/three.module.min.js';
import { rng } from './config.js';

const S = 512;
function noise(seed, cells) {
  const r = rng(seed), g = new Float32Array(cells * cells).map(() => r());
  return (x, y) => {
    x = x / S * cells; y = y / S * cells;
    const i = x | 0, j = y | 0; let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    const a = (j % cells) * cells, b = ((j + 1) % cells) * cells, c = i % cells, d = (i + 1) % cells;
    return (g[a + c] * (1 - u) + g[a + d] * u) * (1 - v) + (g[b + c] * (1 - u) + g[b + d] * u) * v;
  };
}
function fbm(seed) { const n = [4, 9, 23, 61, 128].map((c, i) => noise(seed + i * 7, c)); return (x, y) => n[0](x, y) * .4 + n[1](x, y) * .25 + n[2](x, y) * .18 + n[3](x, y) * .1 + n[4](x, y) * .07; }

function make(paint, bump) {
  const cv = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const wrapT = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const c = cv(), h = cv(), g = c.getContext('2d'), k = h.getContext('2d');
  const a = g.createImageData(S, S), b = k.createImageData(S, S);
  for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i += 4) {
    const v = paint(x, y);           // [r,g,b multiplier 0..1, height 0..1]
    a.data[i] = v[0] * 255; a.data[i + 1] = v[1] * 255; a.data[i + 2] = v[2] * 255; a.data[i + 3] = 255;
    b.data[i] = b.data[i + 1] = b.data[i + 2] = v[3] * 255; b.data[i + 3] = 255;
  }
  g.putImageData(a, 0, 0); k.putImageData(b, 0, 0);
  return { map: wrapT(c, true), bumpMap: bump ? wrapT(h) : null, bumpScale: bump };
}
const grey = (v, h) => { v = Math.min(1, Math.max(0, v)); return [v, v, v, h]; };

export function surfaces() {
  const f = fbm(3), f2 = fbm(41), f3 = fbm(77);
  const plaster = make((x, y) => {
    const n = f(x, y), m = f2(x, y);
    let v = .86 + (n - .5) * .34;
    const flake = m > .62 ? Math.min(1, (m - .62) * 30) : 0;            // old limewash peeling off
    const streak = Math.max(0, f3(x, y / 9 % S) - .58) * .7;
    v -= streak;
    const w = [v, v, v].map((q, i) => q + flake * ([.10, .05, -.04][i]));
    return [Math.min(1, w[0]), Math.min(1, w[1]), Math.min(1, w[2]), .6 - flake * .35 + (n - .5) * .3];
  }, 1.1);

  const blocks = (rows, off, joint, seed, jitter) => {
    const r = rng(seed), rh = S / rows, tone = [], cuts = [];
    for (let j = 0; j < rows; j++) { const n = 3 + (r() * 2 | 0), c = [0]; for (let i = 1; i < n; i++) c.push((i + (r() - .5) * .35) / n * S); cuts.push(c); tone.push(c.map(() => 1 - r() * jitter)); }
    return (x, y) => {
      const j = Math.min(rows - 1, y / rh | 0), c = cuts[j]; const xx = (x + (j % 2) * off) % S;
      let i = c.length - 1; while (i > 0 && xx < c[i]) i--;
      const l = xx - c[i], rt = (c[i + 1] ?? S) - xx, t = y - j * rh, b = rh - t;
      const e = Math.min(l, rt, t, b);
      return [tone[j][i], Math.min(1, Math.max(0, (e - joint * .4) / joint))];
    };
  };
  const st = blocks(6, 70, 5, 9, .2), pv = blocks(4, 90, 4, 21, .16);
  const stone = make((x, y) => { const [t, e] = st(x, y), n = f(x, y); return grey((t * (.8 + (n - .5) * .5) + .1) * (.7 + .3 * e), e * .7 + n * .3); }, 2.2);
  const pave = make((x, y) => { const [t, e] = pv(x, y), n = f2(x, y); return grey((t * (.84 + (n - .5) * .42) + .08) * (.74 + .26 * e), e * .6 + n * .4); }, 1.6);

  const pl = rng(5), plank = Array.from({ length: 5 }, () => .74 + pl() * .26);
  const wood = make((x, y) => {
    const p = x / S * 5, i = p | 0, e = Math.min(p - i, 1 - p + i) * S / 5, g = f((x * 3.1 + i * 97) % S, y / 7 % S);
    const nail = (Math.hypot((p - i) * S / 5 - 50, (y % 256) - 24) < 4) ? .45 : 1;
    return grey(plank[i] * (.8 + (g - .5) * .7 + .1) * Math.min(1, .35 + e / 5) * nail, Math.min(1, e / 4) * .7 + g * .3);
  }, 1.6);
  const metal = make((x, y) => {
    const w = Math.sin(x / S * Math.PI * 2 * 12), n = f(x, y), r = Math.max(0, f3(x, y) - .56) * 3.2;
    const v = .74 + w * .14 + (n - .5) * .2;
    return [Math.min(1, v * (1 + r * .25)), v * (1 - r * .3), v * (1 - r * .55), .5 + w * .5];
  }, 1.4);
  return { plaster, stone, pave, wood, metal };
}

// Hand-painted shop boards, 4 x 4 on one sheet.
export const SIGNS = [
  ['चाय', 'CHAI ₹10', '#c8261b', '#fff4d8', '#ffc83d'], ['पान भंडार', 'SINCE 1974', '#0f6b46', '#fff', '#ffd34d'],
  ['किराना', 'GENERAL STORE', '#f2b51d', '#8c1410', '#1d3f7a'], ['STD PCO', 'ISD · XEROX', '#ffdf1f', '#111', '#c8261b'],
  ['सायकल', 'PUNCTURE SHOP', '#1c4f9c', '#fff', '#ffc83d'], ['मिठाई', 'SWEETS & NAMKEEN', '#e0527e', '#fff', '#ffe28a'],
  ['दर्ज़ी', 'TAILOR · 1 HR', '#fff3dc', '#1c4f9c', '#c8261b'], ['HORN OK', 'PLEASE', '#c8261b', '#ffd34d', '#ffffff']
];
export function signSheet() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 1024;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const draw = () => {
    const g = c.getContext('2d');
    SIGNS.forEach(([a, b, bg, fg, ac], i) => {
      const x = (i % 2) * 512, y = (i >> 1) * 256;
      g.fillStyle = bg; g.fillRect(x, y, 512, 256);
      g.strokeStyle = ac; g.lineWidth = 10; g.strokeRect(x + 14, y + 14, 484, 228);
      g.lineWidth = 3; g.strokeRect(x + 28, y + 28, 456, 200);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '116px "Yatra One","Khand",sans-serif';
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillText(a, x + 262, y + 112, 430);
      g.fillStyle = fg; g.fillText(a, x + 256, y + 106, 430);
      g.font = '600 46px "Khand",sans-serif'; g.fillStyle = ac; g.fillText(b, x + 256, y + 196, 420);
      g.fillStyle = 'rgba(60,40,20,.13)'; const r = rng(i + 3);
      for (let k = 0; k < 50; k++) g.fillRect(x + r() * 512, y + r() * 256, r() * 40, r() * 5);
    });
    t.needsUpdate = true;
  };
  draw();
  document.fonts?.load('116px "Yatra One"', 'चाय').then(() => document.fonts.load('600 46px Khand')).then(draw).catch(() => {});
  return t;
}

// Rangoli pattern shown on the barriers while both players shop.
export function rangoli() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.strokeStyle = '#fff'; g.lineWidth = 5; g.translate(128, 128);
  for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.beginPath(); g.moveTo(0, -18); g.quadraticCurveTo(34, -62, 0, -104); g.quadraticCurveTo(-34, -62, 0, -18); g.stroke(); g.beginPath(); g.arc(0, -118, 7, 0, 7); g.stroke(); g.restore(); }
  g.beginPath(); g.arc(0, 0, 14, 0, 7); g.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export function glow(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)', star) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 62); r.addColorStop(0, inner); r.addColorStop(star ? .22 : .35, star ? 'rgba(255,196,90,.75)' : inner.replace(',1)', ',.45)')); r.addColorStop(1, outer);
  g.fillStyle = r;
  if (star) { g.translate(64, 64); for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(-9, 0); g.lineTo(0, -62); g.lineTo(9, 0); g.fill(); } g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .9; g.beginPath(); g.arc(64, 64, 30, 0, 7); g.fill(); } else g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function hole() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 30); r.addColorStop(0, 'rgba(20,14,10,1)'); r.addColorStop(.28, 'rgba(30,20,14,.95)'); r.addColorStop(.4, 'rgba(240,225,200,.55)'); r.addColorStop(1, 'rgba(240,225,200,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}
