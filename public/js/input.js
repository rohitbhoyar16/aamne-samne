// Keyboard, mouse and touch, turned into one set of intentions.
import { TUNE, clamp } from './config.js';
import { touch } from './settings.js';
import { layout, restStick } from './layout.js';
const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'jump', ShiftLeft: 'walk', ShiftRight: 'walk', KeyC: 'crouch' };
export class Input {
  constructor(canvas, set, act) {
    this.k = {}; this.taps = 0; this.fire = this.ads = false; this.stick = { x: 0, z: 0 }; this.set = set; this.act = act; this.look = null; this.on = false; this.canvas = canvas;
    addEventListener('keydown', e => {
      if (e.target.matches?.('input,select,textarea')) return; const n = KEYS[e.code]; if (n && this.on) { if (n === 'jump' && !e.repeat) this.taps++; this.k[n] = true; e.preventDefault(); return; } if (e.repeat) { if (this.on) e.preventDefault(); return; }
      if (act(e.code, true)) e.preventDefault();
    });
    addEventListener('keyup', e => { const n = KEYS[e.code]; if (n) this.k[n] = false; act(e.code, false); });
    addEventListener('blur', () => this.clear());
    document.addEventListener('mousemove', e => { if (!this.locked()) return; let x = e.movementX, y = e.movementY; if (Math.abs(x) > 700 || Math.abs(y) > 700) return; this.turn(x * TUNE.yawPerCount, y * TUNE.yawPerCount); });
    document.addEventListener('mousedown', e => { if (!this.locked()) return; if (e.button === 0) { this.fire = true; this.taps++; } if (e.button === 2) { if (set.adsToggle) this.ads = !this.ads; else this.ads = true; } if (e.button > 2) { act(e.button === 3 ? 'KeyE' : 'KeyQ', true); e.preventDefault(); } });
    document.addEventListener('mouseup', e => { if (e.button === 0) this.fire = false; if (e.button === 2 && !set.adsToggle) this.ads = false; });
    document.addEventListener('wheel', e => { if (this.locked()) act(e.deltaY > 0 ? 'next' : 'prev', true); }, { passive: true }); document.addEventListener('contextmenu', e => { if (this.on) e.preventDefault(); });
    document.addEventListener('pointerlockchange', () => { if (!this.locked()) this.clear(); act('lock', this.locked()); });
  }
  locked() { return document.pointerLockElement === this.canvas; }
  async lock() { if (touch || this.locked()) return true; try { await this.canvas.requestPointerLock({ unadjustedMovement: true }); } catch (e) { try { await this.canvas.requestPointerLock(); } catch { return false; } } return true; }
  unlock() { if (this.locked()) document.exitPointerLock(); }
  clear() { this.k = {}; this.fire = this.fire_ = this.fire2_ = false; if (!this.set.adsToggle) this.ads = false; this.stick.x = this.stick.z = 0; }
  turn(dx, dy) { this.look?.(-dx * Math.PI / 180, -dy * Math.PI / 180); }
  read() { const k = this.k; return { x: clamp((k.r ? 1 : 0) - (k.l ? 1 : 0) + this.stick.x, -1, 1), z: clamp((k.f ? 1 : 0) - (k.b ? 1 : 0) + this.stick.z, -1, 1), jump: !!k.jump, crouch: !!(k.crouch || this.tc), walk: !!k.walk || (touch && Math.hypot(this.stick.x, this.stick.z) < .55), fire: this.fire, ads: this.ads }; }
  // On-screen controls: left thumb moves, right thumb looks, buttons do the rest (you can also aim while holding Fire).
  pads(root) {
    const base = root.querySelector('#stick'), knob = base.firstElementChild, ids = new Map(); let sid = null, sx = 0, sy = 0; const S = () => .3 * (this.set.sens / .5);
    root.addEventListener('touchstart', e => { if (layout.editing) return; e.preventDefault(); for (const t of e.changedTouches) { const b = t.target.closest('[data-t]'); ids.set(t.identifier, { x: t.clientX, y: t.clientY, b }); if (b) { b.classList.add('on'); this.press(b.dataset.t, true); if (!['fire', 'fire2', 'ads'].includes(b.dataset.t)) ids.get(t.identifier).still = true; } else if (sid === null && t.clientX < innerWidth * .42) { sid = t.identifier; sx = t.clientX; sy = t.clientY; base.style.left = sx + 'px'; base.style.top = sy + 'px'; base.classList.add('on'); } } }, { passive: false });
    root.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { const q = ids.get(t.identifier); if (!q) continue; if (t.identifier === sid) { let x = (t.clientX - sx) / 52, y = (t.clientY - sy) / 52, l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.stick.x = x; this.stick.z = -y; knob.style.transform = `translate(${x * 44}px,${y * 44}px)`; } else if (!q.still) { this.turn((t.clientX - q.x) * S() * (this.calm || 1), (t.clientY - q.y) * S() * (this.calm || 1)); } q.x = t.clientX; q.y = t.clientY; } }, { passive: false });
    const end = e => { for (const t of e.changedTouches) { const q = ids.get(t.identifier); ids.delete(t.identifier); if (q?.b) { q.b.classList.remove('on'); this.press(q.b.dataset.t, false); } if (t.identifier === sid) { sid = null; this.stick.x = this.stick.z = 0; knob.style.transform = ''; base.classList.remove('on'); restStick(); } } }; root.addEventListener('touchend', end); root.addEventListener('touchcancel', end);
  }
  press(n, d) { if (n === 'fire' || n === 'fire2') { this[n + '_'] = d; this.fire = !!(this.fire_ || this.fire2_); } else if (n === 'jump') this.k.jump = d; else if (n === 'ads') { if (!this.set.adsTap) this.ads = d; else if (d) this.ads = !this.ads; } else if (n === 'crouch') { if (d) this.tc = !this.tc; } else if (d) this.act(n, true); else if (n === 'KeyX') this.act(n, false); }
}
