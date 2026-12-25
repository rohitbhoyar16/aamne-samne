// What this player chose, kept in this browser.
export const touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
const KEY = 'aamne-saamne';
export const set = Object.assign({ name: '', sens: .5, adsSens: 1, adsToggle: false, adsTap: true, pad: {}, see: 1, fire2: false, vol: .8, fov: 103, quality: touch ? 'low' : 'high', cc: '#7dffb0', cl: 6, cg: 3, ct: 2, dot: false, dyn: true, fps: false, to: 5, free: 0, size: 1, bots: 'medium', vibe: true, shake: true, voiceVol: 1, tpp: true, fit: 'sipahi', gs: 'plain', isle: -1, squad: 1 }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(set)); } catch {} };
