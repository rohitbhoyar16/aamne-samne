// Everything solid is an axis-aligned box. Bodies, bullets, grenades and the bot's eyesight all use these.
import { TUNE } from './config.js';

// open: the island world, when that is where we are. It answers with only what is near (see land/field.js).
export const world = { boxes: [], gates: [], gatesOn: false, smokes: [], open: null };

export function solid(x0, y0, z0, x1, y1, z1, kind = 'plaster') {
  const b = { x0, y0, z0, x1, y1, z1, kind };
  world.boxes.push(b);
  return b;
}
function each(fn, x0, z0, x1, z1) {
  if (world.open) return world.open.each(fn, x0, z0, x1, z1);
  const a = world.boxes;
  for (let i = 0; i < a.length; i++) if (!a[i].off && fn(a[i])) return true;
  if (world.gatesOn) for (const g of world.gates) if (fn(g)) return true;
  return false;
}
const R = TUNE.radius, E = 1e-4;
const hits = (b, x, y, z, h) => x + R > b.x0 + E && x - R < b.x1 - E && z + R > b.z0 + E && z - R < b.z1 - E && y + h > b.y0 + E && y < b.y1 - E;
export const blocked = (x, y, z, h) => each(b => hits(b, x, y, z, h), x - R, z - R, x + R, z + R);

function slide(p, axis, d) {
  if (!d) return;
  const o = p.pos[axis];
  p.pos[axis] = o + d;
  let lift = 0, stop = null;
  const max = p.ground ? TUNE.step : TUNE.airStep;
  each(b => {
    if (!hits(b, p.pos.x, p.pos.y, p.pos.z, p.h)) return false;
    const up = b.y1 - p.pos.y;
    if (up <= max) lift = Math.max(lift, up);
    const lo = axis === 'x' ? b.x0 : b.z0, hi = axis === 'x' ? b.x1 : b.z1;
    const edge = d > 0 ? lo - R : hi + R;
    if (stop === null || (d > 0 ? edge < stop : edge > stop)) stop = edge;
    if (up > max) lift = 99;
    return false;
  }, p.pos.x - R, p.pos.z - R, p.pos.x + R, p.pos.z + R);
  if (stop === null) return;
  if (lift < 99 && !blocked(p.pos.x, p.pos.y + lift + .001, p.pos.z, p.h)) { p.pos.y += lift + .001; p.stepped = (p.stepped || 0) + lift; return; }
  p.pos[axis] = d > 0 ? Math.max(o, stop) : Math.min(o, stop);
  if (d > 0 ? stop < o : stop > o) p.pos[axis] = o;
  p.vel[axis] = 0;
}

// Moves p {pos, vel, h, ground} through the world for dt seconds.
export function moveBody(p, dt) {
  p.stepped = 0;
  const was = p.ground;
  p.vel.y -= TUNE.gravity * dt;
  const land = world.open, px = p.pos.x, pz = p.pos.z;
  slide(p, 'x', p.vel.x * dt);
  slide(p, 'z', p.vel.z * dt);
  let floor = -99; if (land) { // slopes: too steep to climb is a wall
    floor = land.floor(p.pos.x, p.pos.z, p.pos.y); const go = Math.hypot(p.pos.x - px, p.pos.z - pz); if (go > 1e-5 && floor > p.pos.y + .02) { const was = land.floor(px, pz, p.pos.y); if (floor - was > go * 1.35 + .002 && floor - p.pos.y > go) { p.pos.x = px; p.pos.z = pz; p.vel.x *= .6; p.vel.z *= .6; floor = was; } }
  }
  let y = p.pos.y + p.vel.y * dt;
  p.ground = false;
  if (p.vel.y <= 0) {
    const snap = was && p.vel.y > -2.5 ? TUNE.step : 0;
    let top = floor;
    each(b => {
      if (p.pos.x + R > b.x0 + E && p.pos.x - R < b.x1 - E && p.pos.z + R > b.z0 + E && p.pos.z - R < b.z1 - E && b.y1 <= p.pos.y + .01 && b.y1 > top) top = b.y1;
      return false;
    }, p.pos.x - R, p.pos.z - R, p.pos.x + R, p.pos.z + R);
    if (y - snap <= top) { if (p.pos.y - top > .02) p.stepped -= p.pos.y - top; p.landed = was ? 0 : -p.vel.y; y = top; p.vel.y = 0; p.ground = true; }
  } else {
    let cap = 99;
    each(b => {
      if (p.pos.x + R > b.x0 + E && p.pos.x - R < b.x1 - E && p.pos.z + R > b.z0 + E && p.pos.z - R < b.z1 - E && b.y0 >= p.pos.y + p.h - .01 && b.y0 < cap) cap = b.y0;
      return false;
    }, p.pos.x - R, p.pos.z - R, p.pos.x + R, p.pos.z + R);
    if (y + p.h > cap) { y = cap - p.h; p.vel.y = 0; } if (y < floor) y = floor;
  }
  p.pos.y = y;
  if (y < -20 && !land) { p.pos.y = 2; p.vel.y = 0; }
}

// Nearest wall along a ray. Returns null when nothing is within max.
export function ray(o, d, max = 200, r = 0) {
  let best = max, nx = 0, ny = 0, nz = 0, box = null;
  const test = b => {
    let t0 = 0, t1 = best, ax = 0, s = 0;
    for (let i = 0; i < 3; i++) {
      const oo = i ? i > 1 ? o.z : o.y : o.x, dd = i ? i > 1 ? d.z : d.y : d.x;
      const lo = (i ? i > 1 ? b.z0 : b.y0 : b.x0) - r, hi = (i ? i > 1 ? b.z1 : b.y1 : b.x1) + r;
      if (Math.abs(dd) < 1e-9) { if (oo < lo || oo > hi) return false; continue; }
      let a = (lo - oo) / dd, c = (hi - oo) / dd, sg = -1;
      if (a > c) { const q = a; a = c; c = q; sg = 1; }
      if (a > t0) { t0 = a; ax = i; s = sg; }
      if (c < t1) t1 = c;
      if (t0 > t1) return false;
    }
    if (t0 > 0 && t0 < best) { best = t0; box = b; nx = ax === 0 ? s : 0; ny = ax === 1 ? s : 0; nz = ax === 2 ? s : 0; }
    return false;
  };
  if (world.open) { world.open.along(o, d, max, test, () => best); const g = world.open.hill(o, d, best); if (g) return g; } else each(test);
  return box ? { t: best, n: { x: nx, y: ny, z: nz }, box, p: { x: o.x + d.x * best, y: o.y + d.y * best, z: o.z + d.z * best } } : null;
}

// Does a ray pass through a box? Returns the distance, or -1. Used for things you can shoot but not bump into.
export function rayBox(o, d, b, max) {
  let t0 = 0, t1 = max;
  for (const k of 'xyz') { const dd = d[k], lo = b[k + 0], hi = b[k + 1]; if (Math.abs(dd) < 1e-9) { if (o[k] < lo || o[k] > hi) return -1; continue; } let a = (lo - o[k]) / dd, c = (hi - o[k]) / dd; if (a > c) [a, c] = [c, a]; if (a > t0) t0 = a; if (c < t1) t1 = c; if (t0 > t1) return -1; }
  return t0;
}
export const raySphere = (o, d, p, r) => { const x = o.x - p.x, y = o.y - p.y, z = o.z - p.z, b = d.x * x + d.y * y + d.z * z, h = b * b - (x * x + y * y + z * z - r * r); return h < 0 ? -1 : -b - Math.sqrt(h); };

const smokeHit = (a, d, len, s) => {
  const x = s.x - a.x, y = s.y - a.y, z = s.z - a.z;
  const t = Math.max(0, Math.min(len, x * d.x + y * d.y + z * d.z));
  const q = (x - d.x * t) ** 2 + (y - d.y * t) ** 2 + (z - d.z * t) ** 2;
  return q < (s.r * .92) ** 2;
};
export function sees(a, b, smoke = true) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len = Math.hypot(dx, dy, dz) || 1e-6;
  const d = { x: dx / len, y: dy / len, z: dz / len };
  if (ray(a, d, len)) return false;
  return !(smoke && world.smokes.some(s => smokeHit(a, d, len, s)));
}

// ---- hit boxes: a sphere for the head, capsules for body and legs ----
function rayCapsule(o, d, x, z, ya, yb, r) {
  const ba = yb - ya, oax = o.x - x, oay = o.y - ya, oaz = o.z - z;
  const baba = ba * ba, bard = ba * d.y, baoa = ba * oay, rdoa = d.x * oax + d.y * oay + d.z * oaz, oaoa = oax * oax + oay * oay + oaz * oaz;
  const a = baba - bard * bard; let b = baba * rdoa - baoa * bard, c = baba * oaoa - baoa * baoa - r * r * baba, h = b * b - a * c;
  if (h < 0) return -1;
  if (a > 1e-9) { const t = (-b - Math.sqrt(h)) / a, y = baoa + t * bard; if (y > 0 && y < baba) return t; }
  const oy = o.y - (baoa <= 0 || (a <= 1e-9 && d.y > 0) ? ya : yb);
  for (const cy of [ya, yb]) {
    const py = o.y - cy; b = d.x * oax + d.y * py + d.z * oaz; c = oax * oax + py * py + oaz * oaz - r * r; h = b * b - c;
    if (h > 0) return -b - Math.sqrt(h);
  }
  return oy > 1e9 ? 0 : -1;
}
export const headY = c => 1.62 - .54 * c;
export function rayBody(o, d, pos, c) {
  const hy = pos.y + headY(c);
  const t = rayCapsule(o, d, pos.x, pos.z, hy - .02, hy + .03, .155);
  if (t > 0) return { t, part: 0 };
  const b = rayCapsule(o, d, pos.x, pos.z, pos.y + .92 - .34 * c, pos.y + 1.33 - .5 * c, .27);
  const l = rayCapsule(o, d, pos.x, pos.z, pos.y + .16, pos.y + .8 - .34 * c, .2);
  if (b > 0 && (l <= 0 || b <= l)) return { t: b, part: 1 };
  if (l > 0) return { t: l, part: 2 };
  return null;
}
