// All the numbers that decide how the game feels live here.
export const VERSION = 3;

export const TUNE = {
  gravity: 17.5, jump: 6.05, step: 0.42, airStep: 0.26,
  radius: 0.34, height: 1.78, heightC: 1.22, eye: 1.62, eyeC: 1.08,
  walk: 0.52, crouch: 0.46, ads: 0.76,
  dashTime: 0.17, dashSpeed: 27,
  fov: 71,                 // vertical, 103 horizontal at 16:9
  yawPerCount: 0.07        // degrees per mouse count at sensitivity 1
};

export const RULES = {
  buyFirst: 16, buy: 11, live: 80, end: 4.2, beaconAt: 32, beaconHold: 5, beaconR: 2.6,
  startMoney: 800, drone: 400, win: 3000, loss: [1900, 2400, 2900], kill: 200, maxMoney: 9000
};

// dmg: head, body, legs. spread in degrees. rec: climb per shot, sideways sway, shots before it levels off.
export const WEAPONS = {
  khanjar: { name: 'Khanjar', kind: 'Knife', slot: 3, cost: 0, rate: 1.7, auto: true, melee: true, reach: 2.2, smash: 60, dmg: [60, 60, 60], speed: 6.75, equip: .3 },
  katta:   { name: 'Katta', kind: 'Pistol', slot: 2, cost: 0, rate: 6.4, mag: 12, res: 36, reload: 1.6, dmg: [78, 26, 22], far: [28, .85],
             spread: .35, move: 1.6, air: 6, bloom: .32, rec: [.95, .25, 5], zoom: 1.15, speed: 5.75, equip: .45,
             tip: 'Free every round. Headshots take three.' },
  nagin:   { name: 'Nagin', kind: 'Revolver', slot: 2, cost: 800, rate: 3.6, mag: 6, res: 24, reload: 2.1, dmg: [159, 55, 46], far: [30, .9],
             spread: .22, move: 3, air: 8, bloom: 1.1, rec: [2.9, .4, 9], zoom: 1.15, speed: 5.6, equip: .55,
             tip: 'One headshot kills. Slow, loud, precise.' },
  toofan:  { name: 'Toofan', kind: 'SMG', slot: 1, cost: 1600, rate: 13, auto: true, mag: 30, res: 90, reload: 2.1, dmg: [78, 26, 22], far: [20, .85],
             spread: .4, move: 1.1, air: 4, bloom: .1, rec: [.36, .3, 9], zoom: 1.15, speed: 5.6, equip: .6,
             tip: 'Stays accurate while you run.' },
  dhamaka: { name: 'Dhamaka', kind: 'Shotgun', slot: 1, cost: 1850, rate: 1.25, mag: 6, res: 24, reload: 2.8, pellets: 12, dmg: [34, 17, 14], far: [9, .6],
             spread: 2.7, move: .5, air: 1.4, bloom: 0, rec: [4.2, .6, 9], zoom: 1.1, speed: 5.55, equip: .7,
             tip: 'Deadly around corners, useless across the well.' },
  bijli:   { name: 'Bijli', kind: 'Marksman rifle', slot: 1, cost: 2250, rate: 4.4, mag: 12, res: 36, reload: 2.4, dmg: [195, 65, 49], far: [99, 1],
             spread: .1, move: 4.2, air: 9, bloom: .5, rec: [1.5, .3, 9], zoom: 1.6, speed: 5.4, equip: .8,
             tip: 'Single shot. Two to the body, one to the head.' },
  vajra:   { name: 'Vajra', kind: 'Rifle', slot: 1, cost: 2900, rate: 9.75, auto: true, mag: 25, res: 75, reload: 2.4, dmg: [160, 40, 34], far: [99, 1],
             spread: .2, move: 4.4, air: 9, bloom: .16, rec: [.62, .42, 7], zoom: 1.3, speed: 5.4, equip: .8,
             tip: 'The all-rounder. One headshot kills at any range.' },
  garud:   { name: 'Garud', kind: 'Sniper', slot: 1, cost: 4700, rate: .72, mag: 5, res: 10, reload: 3.4, dmg: [255, 150, 120], far: [99, 1],
             spread: 3.6, adsSpread: 0, move: 5, air: 10, bloom: 0, rec: [3.4, .4, 9], zoom: 3.2, scope: true, speed: 5.1, equip: 1.1,
             tip: 'Kills with one shot to the body. Scope in first.' },
  dunali:  { name: 'Dunali', kind: 'Double barrel', slot: 1, cost: 1100, rate: 3.4, mag: 2, res: 20, reload: 2.1, pellets: 14, dmg: [38, 19, 15], far: [8, .55],
             spread: 3.6, move: .5, air: 1.5, bloom: 0, rec: [5, .6, 9], zoom: 1.1, speed: 5.65, equip: .6,
             tip: 'Two shells, two chances. Get very close.' },
  cheetah: { name: 'Cheetah', kind: 'Fast rifle', slot: 1, cost: 2700, rate: 11.5, auto: true, mag: 30, res: 90, reload: 2.3, dmg: [116, 33, 28], far: [45, .88],
             spread: .28, move: 3.4, air: 7, bloom: .14, rec: [.5, .5, 8], zoom: 1.25, speed: 5.5, equip: .7,
             tip: 'Fires faster than the Vajra, hits softer.' },
  ullu:    { name: 'Ullu', kind: 'Silent rifle', slot: 1, cost: 3300, rate: 3.2, mag: 10, res: 30, reload: 2.5, dmg: [180, 72, 56], far: [99, 1],
             spread: .12, move: 4.4, air: 9, bloom: .5, rec: [1.7, .3, 9], zoom: 2.2, speed: 5.3, equip: .85, quiet: true,
             tip: 'An owl in the dark. Nobody hears where it came from.' },
  sher:    { name: 'Sher', kind: 'Machine gun', slot: 1, cost: 3600, rate: 10.5, auto: true, mag: 75, res: 150, reload: 4.4, dmg: [120, 38, 32], far: [99, 1],
             spread: .5, move: 5, air: 11, bloom: .06, rec: [.55, .55, 10], zoom: 1.25, speed: 4.6, equip: 1.15,
             tip: 'Seventy-five rounds. Crouch, hold, roar.' },
  agni:    { name: 'Agni', kind: 'Rocket', slot: 1, cost: 6000, rate: .5, mag: 1, res: 3, reload: 3.6, dmg: [160, 160, 160], far: [999, 1], rocket: true,
             spread: .3, move: 3, air: 8, bloom: 0, rec: [4.5, .4, 9], zoom: 1.4, speed: 4.8, equip: 1.2, land: true,
             tip: 'One rocket. Made for trucks and helicopters.' },
  talwar:  { name: 'Talwar', kind: 'Sword', slot: 3, cost: 0, rate: 1.35, auto: true, melee: true, reach: 3, smash: 90, dmg: [100, 80, 70], speed: 6.6, equip: .35, land: true },
  lathi:   { name: 'Lathi', kind: 'Staff', slot: 3, cost: 0, rate: 1.9, auto: true, melee: true, reach: 2.9, smash: 60, dmg: [60, 48, 45], speed: 6.7, equip: .3, land: true },
  haath:   { name: 'Haath', kind: 'Fist', slot: 0, cost: 0, rate: 1.8, melee: true, reach: 1.9, dmg: [45, 30, 30], smash: 45, speed: 6.75, equip: 0 }
};
export const SHOP = ['nagin', 'dunali', 'toofan', 'dhamaka', 'bijli', 'cheetah', 'vajra', 'ullu', 'sher', 'garud'];

export const GEAR = {
  light: { name: 'Light shield', cost: 400, armor: 25 },
  heavy: { name: 'Heavy shield', cost: 1000, armor: 50 },
  smoke: { name: 'Gulal', what: 'Smoke', cost: 200, max: 2, key: 'E', tip: 'A cloud of colour that blocks sight for 9 seconds.' },
  flash: { name: 'Anar', what: 'Flash', cost: 250, max: 2, key: 'Q', tip: 'Blinds anyone looking at it, you included.' },
  bomb:  { name: 'Sutli Bomb', what: 'Bomb', cost: 0, max: 3, key: 'G', tip: 'A string-wrapped firecracker with a real bang.' },
  dash:  { name: 'Hawa', what: 'Dash', cost: 0, max: 1, key: 'F', tip: 'One free burst of speed every round.' }
};

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = (k, dt) => 1 - Math.exp(-k * dt);
export const wrap = a => { a = (a + Math.PI) % (Math.PI * 2); return a < 0 ? a + Math.PI : a - Math.PI; };
export function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// Shields soak up two thirds of each hit until they run out.
export function applyDamage(p, dmg) {
  const soak = Math.min(p.armor, Math.round(dmg * .66));
  p.armor -= soak;
  p.hp = Math.max(0, p.hp - (dmg - soak));
  return p.hp <= 0;
}

// Drones cross the square during a round. Their flight depends only on the round and the clock, so every player sees the same one.
export const DRONES = [{ at: 5, hp: 42 }, { at: 24, hp: 42 }, { at: 43, hp: 42 }];
const DRONE_TIME = 17;
export function dronePos(k, round, t) { // t: seconds since the round went live. null when it is not in the air
  const u = (t - DRONES[k].at) / DRONE_TIME; if (u < 0 || u > 1) return null; const q = round * 2.399 + k * 1.7, dir = (round + k) % 2 ? 1 : -1;
  return { x: dir * (u * 60 - 30), y: 4.7 + Math.sin(t * 1.3 + q) * .55 + (Math.abs(u - .5) * 2) ** 6 * 6, z: Math.sin(u * 7 + q) * 11, yaw: Math.atan2(-dir * 60, -Math.cos(u * 7 + q) * 77), tilt: Math.sin(t * 2.1) * .12 };
}
export const BOT_NAMES = ['Arjun', 'Kabir', 'Meera', 'Vikram', 'Zoya', 'Dev', 'Tara', 'Rehan', 'Anaya', 'Jai', 'Isha', 'Yash', 'Nisha', 'Karan', 'Aditi', 'Farhan', 'Gauri', 'Harsh', 'Ira', 'Kunal', 'Leela', 'Manav', 'Naina', 'Omkar', 'Pooja', 'Raghav', 'Sana', 'Tejas', 'Uma', 'Varun'];
