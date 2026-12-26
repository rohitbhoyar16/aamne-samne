// Signs, glows and marks are painted on canvases at load, so the game ships no image files.
import * as THREE from '../lib/three.module.min.js';
import { rng } from './config.js';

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
