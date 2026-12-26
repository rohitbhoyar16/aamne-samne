// Where the on-screen buttons sit, and the screen for moving them.
// A place is kept as a distance from the nearest edges, so one layout fits any phone and any browser bar.
import { set, save, touch } from './settings.js';
import { clamp } from './config.js';
const $ = id => document.getElementById(id), round = v => Math.round(v * 10) / 10;
// id: [side l c r, edge t b, x, y, width, height, name]. x and y go to the middle of the button, on a 390 px high screen.
// Shoot rests under the thumb. Aim is one short slide up and out from it, Jump and Crouch run down the edge.
const D = {
  fire: ['r', 'b', 130, 114, 90, 90, 'Shoot'], ads: ['r', 'b', 54, 194, 70, 70, 'Aim'], jump: ['r', 'b', 42, 112, 60, 60, 'Jump'], crouch: ['r', 'b', 50, 36, 56, 56, 'Crouch'],
  KeyR: ['r', 'b', 130, 32, 52, 52, 'Reload'], KeyF: ['r', 'b', 152, 202, 56, 56, 'Dash or Use'], KeyX: ['r', 'b', 218, 132, 54, 54, 'Punch or Horn'], KeyH: ['r', 'b', 208, 66, 50, 50, 'Heal'],
  KeyG: ['c', 'b', -128, 36, 54, 54, 'Bomb'], KeyE: ['c', 'b', -64, 36, 56, 56, 'Smoke'], KeyQ: ['c', 'b', 0, 36, 56, 56, 'Flash'], next: ['c', 'b', 64, 36, 56, 56, 'Swap'],
  KeyB: ['r', 't', 101, 95, 54, 42, 'Buy or Map'], KeyY: ['r', 't', 163, 95, 54, 42, 'View'], Escape: ['r', 't', 39, 95, 54, 42, 'Menu'], fire2: ['l', 'b', 60, 212, 64, 64, 'Left shoot'], stick: ['l', 'b', 112, 92, 124, 124, 'Move stick'], vbar: ['l', 't', 104, 188, 176, 36, 'Mic and Team or All']
};
const items = {}, ISLE = ['KeyG', 'KeyH', 'KeyY'], SQUARE = new Set(['KeyB', 'KeyY', 'Escape', 'vbar']);
export const layout = { editing: false, isle: false }; // isle: on the islands, where there are three more buttons
const at = id => set.pad?.[id] || [D[id][0], D[id][1], D[id][2], D[id][3], 1];
const unit = () => clamp(innerHeight / 390, .8, 1.3);
const edges = () => { const c = getComputedStyle($('touch')), n = k => parseFloat(c[k]) || 0; return { l: n('paddingLeft'), r: n('paddingRight'), t: n('paddingTop'), b: n('paddingBottom') }; };
const spot = (id, W = innerWidth, H = innerHeight, e = edges()) => { const [h, v, x, y, s] = at(id), k = unit(), w = D[id][4] * s * k / 2, t = D[id][5] * s * k / 2; return { x: clamp(h === 'l' ? e.l + x * k : h === 'r' ? W - e.r - x * k : W / 2 + x * k, w + 2, W - w - 2), y: clamp(v === 't' ? e.t + y : H - e.b - y * k, t + 2, H - t - 2), s: s * k }; };
export const restStick = () => { const p = spot('stick'), n = items.stick; n.style.left = p.x + 'px'; n.style.top = p.y + 'px'; };
export function place() {
  if (!items.stick) return; const e = edges(); for (const id in items) { const p = spot(id, innerWidth, innerHeight, e), n = items[id]; n.style.left = p.x + 'px'; n.style.top = p.y + 'px'; n.style.width = D[id][4] + 'px'; n.style.height = D[id][5] + 'px'; n.style.setProperty('--s', p.s); }
  items.fire2.hidden = !set.fire2; for (const id of ISLE) items[id].hidden = !(layout.isle || layout.editing && layout.all); document.body.style.setProperty('--see', set.see); if (layout.editing) clashes();
}

// ---- moving things ----
let picked = '', before = null, after = null;
function clashes() {
  const l = Object.keys(items).filter(id => !items[id].hidden).map(id => { const r = items[id].getBoundingClientRect(); return { id, r, x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, q: r.width / 2 }; }), bad = new Map();
  for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const a = l[i], b = l[j]; if (SQUARE.has(a.id) || SQUARE.has(b.id) ? a.r.left < b.r.right - 4 && b.r.left < a.r.right - 4 && a.r.top < b.r.bottom - 4 && b.r.top < a.r.bottom - 4 : Math.hypot(a.x - b.x, a.y - b.y) < (a.q + b.q) * .94) { bad.set(a.id, b.id); if (!bad.has(b.id)) bad.set(b.id, a.id); } }
  for (const id in items) items[id].classList.toggle('clash', bad.has(id)); const o = bad.get(picked), n = id => D[id][6];
  $('edSay').textContent = !picked ? 'Drag any button to move it. Tap one to change its size.' : o ? `${n(picked)} overlaps ${n(o)}. Move one of them.` : n(picked); $('edSize').disabled = !picked; if (picked) $('edSize').value = at(picked)[4];
}
function pick(id) { items[picked]?.classList.remove('pick'); picked = id; items[id]?.classList.add('pick'); clashes(); }
function put(id, x, y) {
  const W = innerWidth, H = innerHeight, e = edges(), k = unit(), s = at(id)[4], w = D[id][4] * s * k / 2, t = D[id][5] * s * k / 2; x = clamp(x, w + 2, W - w - 2); y = clamp(y, t + 2, H - t - 2);
  const h = x < W * .34 ? 'l' : x > W * .66 ? 'r' : 'c', v = y < H * .42 ? 't' : 'b'; set.pad = { ...set.pad, [id]: [h, v, round((h === 'l' ? x - e.l : h === 'r' ? W - e.r - x : x - W / 2) / k), round(v === 't' ? y - e.t : (H - e.b - y) / k), s] }; place();
}
const snapshot = () => JSON.stringify([set.pad || {}, set.see, !!set.fire2]);
const sync = () => { $('edSee').value = set.see; $('edFire2').setAttribute('aria-pressed', !!set.fire2); };
export function openEditor(done) { if (layout.editing) return; layout.editing = true; layout.all = !document.body.classList.contains('playing'); after = done; before = snapshot(); document.body.classList.add('editing'); $('edit').hidden = false; $('edit').style.cssText = ''; sync(); picked = ''; pick(''); place(); }
export function closeEditor(keep = true) {
  if (!layout.editing) return; if (!keep) [set.pad, set.see, set.fire2] = JSON.parse(before); layout.editing = false; for (const id in items) items[id].classList.remove('pick', 'clash'); document.body.classList.remove('editing'); $('edit').hidden = true; save(); place(); const f = after; after = null; f?.();
}
export function setupLayout() {
  if (!touch) return; for (const n of document.querySelectorAll('#touch [data-t]')) items[n.dataset.t] = n; items.stick = $('stick'); items.vbar = $('vbar');
  for (const id in items) {
    const n = items[id]; let g = null; n.addEventListener('pointerdown', e => { if (!layout.editing || g) return; e.preventDefault(); e.stopPropagation(); const p = spot(id); g = { i: e.pointerId, x: p.x - e.clientX, y: p.y - e.clientY, sx: e.clientX, sy: e.clientY, go: false }; try { n.setPointerCapture(e.pointerId); } catch {} pick(id); });
    n.addEventListener('pointermove', e => { if (!g || e.pointerId !== g.i) return; if (!g.go && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 5) return; g.go = true; $('edit').classList.add('fade'); put(id, e.clientX + g.x, e.clientY + g.y); });
    const end = e => { if (g && e.pointerId === g.i) { g = null; $('edit').classList.remove('fade'); } }; n.addEventListener('pointerup', end); n.addEventListener('pointercancel', end);
  }
  $('edSize').oninput = e => { if (!picked) return; const a = [...at(picked)]; a[4] = +e.target.value; set.pad = { ...set.pad, [picked]: a }; place(); }; $('edSee').oninput = e => { set.see = +e.target.value; place(); };
  // touchend, not click: phones swallow the click that follows a drag, and a late one would land on the menu behind
  const tap = (id, f) => { const n = $(id); n.addEventListener('touchend', e => { e.preventDefault(); const t = e.changedTouches[0]; if (n.contains(document.elementFromPoint(t.clientX, t.clientY))) f(); }); n.addEventListener('click', f); };
  tap('edFire2', () => { set.fire2 = !set.fire2; sync(); place(); pick(set.fire2 ? 'fire2' : ''); }); tap('edReset', () => { set.pad = {}; set.see = 1; set.fire2 = false; sync(); place(); pick(''); }); tap('edCancel', () => closeEditor(false)); tap('edDone', () => closeEditor(true));
  // the panel itself can be dragged out of the way by its top line
  const bar = $('edSay'), box = $('edit'); let q = null; bar.addEventListener('pointerdown', e => { const r = box.getBoundingClientRect(); q = { x: r.left - e.clientX, y: r.top - e.clientY, w: r.width, h: r.height }; bar.setPointerCapture(e.pointerId); }); bar.addEventListener('pointermove', e => { if (!q) return; box.style.transform = 'none'; box.style.left = clamp(e.clientX + q.x, 0, innerWidth - q.w) + 'px'; box.style.top = clamp(e.clientY + q.y, 0, innerHeight - q.h) + 'px'; }); bar.addEventListener('pointerup', () => { q = null; }); bar.addEventListener('pointercancel', () => { q = null; });
  place();
}
