// Vibration on phones that allow it (Android). Computers get the matching screen kick instead.
import { set } from './settings.js';
export const canBuzz = typeof navigator.vibrate === 'function' && matchMedia('(pointer: coarse)').matches;
const P = { step: 9, land: 22, katta: 22, nagin: 42, toofan: 14, vajra: 20, bijli: 34, dhamaka: [55, 20, 25], garud: [70, 20, 30], dunali: [60, 20, 30], cheetah: 16, ullu: 26, sher: 22, agni: [90, 30, 60], talwar: 20, lathi: 18, road: 8, crash: [60, 30, 60], khanjar: 14, haath: 18, magout: 16, magin: [18, 45, 26], hit: 10, hurt: 45, die: [90, 50, 160], boom: [120, 40, 90], smash: 26, coin: [15, 40, 15, 40, 25], dash: 24, flash: 60, go: [30, 80, 30], win: [40, 60, 40, 60, 120] };
let busy = 0;
export function buzz(name, scale = 1) {
  if (!set.vibe || !canBuzz) return; const p = P[name]; if (!p) return; const now = performance.now(), long = Array.isArray(p) ? p.reduce((a, b) => a + b, 0) : p;
  if (now < busy && long < 40) return; busy = now + long; try { navigator.vibrate(Array.isArray(p) ? p.map((v, i) => i % 2 ? v : Math.max(5, v * scale | 0)) : Math.max(5, p * scale | 0)); } catch {}
}
