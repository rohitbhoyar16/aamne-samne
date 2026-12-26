// XP, leagues and career stars. The browser and the server both use this file, so they always agree.
export const LEAGUES = [
  { name: 'Kansa', en: 'Bronze', color: '#c57a3d' }, { name: 'Chandi', en: 'Silver', color: '#c3ced8' }, { name: 'Sona', en: 'Gold', color: '#ffc531' },
  { name: 'Heera', en: 'Diamond', color: '#6fe0ff' }, { name: 'Maharathi', en: 'Legend', color: '#ff4a6b' }
];
const DIV = ['III', 'II', 'I'];
// 100 points a division, three divisions a league. Maharathi has no top.
export function league(lp) {
  const i = Math.min(4, Math.floor(lp / 300)), l = LEAGUES[i]; if (i === 4) return { i, ...l, div: '', label: l.name, into: lp - 1200, need: 0 };
  const d = Math.floor((lp - i * 300) / 100); return { i, ...l, div: DIV[d], label: `${l.name} ${DIV[d]}`, into: lp % 100, need: 100 };
}
const need = n => 100 + (n - 1) * 40;                       // XP from level n to n + 1
export function level(xp) { let n = 1; while (xp >= need(n) && n < 200) { xp -= need(n); n++; } return { n, into: xp, need: need(n) }; }

export const GOALS = [
  { id: 'kills', name: 'Shikari', what: 'Kills', at: [10, 100, 1000] }, { id: 'heads', name: 'Nishaana', what: 'Headshot kills', at: [5, 50, 500] },
  { id: 'wins', name: 'Vijeta', what: 'Matches won', at: [3, 30, 300] }, { id: 'melee', name: 'Khanjar', what: 'Knife and fist kills', at: [2, 20, 200] },
  { id: 'crowns', name: 'Badshah', what: 'Battlegrounds won', at: [1, 10, 100] }, { id: 'story', name: 'Musafir', what: 'Story chapters', at: [3, 8, 12] },
  { id: 'drones', name: 'Drone Tod', what: 'Drones shot down', at: [10, 100, 1000] }, { id: 'breaks', name: 'Tod Phod', what: 'Things smashed', at: [50, 500, 5000] }
];
export const starsFor = (p, g) => g.at.filter(n => (p[g.id] || 0) >= n).length;
export const stars = p => GOALS.reduce((a, g) => a + starsFor(p, g), 0);

export const blank = () => ({ name: '', xp: 0, lp: 0, kills: 0, deaths: 0, heads: 0, melee: 0, wins: 0, losses: 0, matches: 0, drones: 0, breaks: 0, dmg: 0, run: 0, best: 0, skill: .3, battles: 0, crowns: 0, story: 0, at: 0 });
const int = (v, max) => { v = Math.floor(Number(v)); return Number.isFinite(v) && v > 0 ? Math.min(v, max) : 0; };
export const cleanName = s => String(s ?? '').normalize('NFC').replace(/[\p{C}<>&"'`\\]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);

// A finished match, reduced to numbers that could really have happened.
export function cleanMatch(m) {
  if (!m || typeof m !== 'object') return null;
  if (m.mode === 'battle') { const squads = int(m.squads, 24), place = int(m.place, squads), secs = int(m.secs, 7200), kills = int(m.kills, 23); return squads < 2 || !place || secs < 15 ? null : { mode: 'battle', size: int(m.size, 4) || 1, squads, place, secs, kills, heads: int(m.heads, kills), melee: int(m.melee, kills), dmg: int(m.dmg, 9000) }; }
  if (m.mode === 'story') { const ch = int(m.ch, 12), secs = int(m.secs, 14400), kills = int(m.kills, 90); return !ch || secs < 20 ? null : { mode: 'story', ch, secs, kills, heads: int(m.heads, kills), melee: int(m.melee, kills), dmg: int(m.dmg, 30000) }; }
  const mode = ['quick', 'room', 'solo'].includes(m.mode) ? m.mode : null, size = int(m.size, 4) || 1, won = int(m.won, 13), lost = int(m.lost, 13), rounds = won + lost + int(m.drawn, 12); if (!mode || !rounds) return null;
  const kills = int(m.kills, rounds * size), secs = int(m.secs, 7200); if (secs < rounds * 3) return null;
  return { mode, size, won, lost, rounds, secs, kills, heads: int(m.heads, kills), melee: int(m.melee, kills), deaths: int(m.deaths, rounds), drones: int(m.drones, rounds * 3), breaks: int(m.breaks, rounds * 60), dmg: int(m.dmg, rounds * size * 400), bots: !!m.bots, foe: Math.min(1, Math.max(0, Number(m.foe) || 0)) };
}
// Adds one match to a career. Returns the new career and what was gained.
export function addMatch(p, m, now = Date.now()) {
  if (m.mode === 'battle' || m.mode === 'story') return addIsland(p, m, now);
  const q = { ...blank(), ...p }, win = m.won > m.lost, draw = m.won === m.lost, before = { l: level(q.xp).n, g: league(q.lp), s: GOALS.map(g => starsFor(q, g)) };
  let xp = m.kills * 20 + m.heads * 10 + m.melee * 15 + m.drones * 15 + Math.min(40, m.breaks) + (win ? 24 : draw ? 14 : 9) * m.rounds; if (m.mode === 'solo') xp *= .5; xp = Math.round(xp);
  let lp = 0; if (m.mode === 'quick') { const lead = Math.abs(m.won - m.lost); lp = draw ? 0 : win ? 22 + Math.min(10, lead * 2) : -(12 + Math.min(6, lead)); if (m.bots) lp = Math.round(lp * .6); lp = Math.max(-q.lp, lp); }
  q.xp += xp; q.lp += lp; q.matches++; if (win) { q.wins++; q.run++; q.best = Math.max(q.best, q.run); } else if (!draw) { q.losses++; q.run = 0; }
  for (const k of ['kills', 'deaths', 'heads', 'melee', 'drones', 'breaks', 'dmg']) q[k] += m[k];
  // How strong a bot should be to give this player an even match
  if (m.size === 1) { const seen = Math.min(1, Math.max(0, m.foe + (m.won - m.lost) / m.rounds * .4)); q.skill = Math.round((q.skill + (seen - q.skill) * .35) * 1000) / 1000; }
  q.at = now; const g = league(q.lp), l = level(q.xp).n;
  return { p: q, gain: { xp, lp, level: l > before.l ? l : 0, up: g.i * 3 + g.div.length * -1 > before.g.i * 3 + before.g.div.length * -1 || g.i > before.g.i ? g.label : '', down: q.lp < p.lp && g.label !== before.g.label ? g.label : '', stars: GOALS.flatMap((x, i) => { const s = starsFor(q, x); return s > before.s[i] ? [{ name: x.name, what: x.what, n: s, at: x.at[s - 1] }] : []; }) } };
}

// The islands pay XP and stars. They never touch league points or the arena's win rate.
function addIsland(p, m, now) {
  const q = { ...blank(), ...p }, before = { l: level(q.xp).n, s: GOALS.map(g => starsFor(q, g)) }; let xp;
  if (m.mode === 'battle') { const top = m.place === 1; xp = m.kills * 20 + m.heads * 10 + m.melee * 15 + 120 * (m.squads - m.place) / (m.squads - 1) + (top ? 150 : 0) + Math.min(60, m.secs / 10); q.battles++; if (top) q.crowns++; else q.deaths++; }
  else { const fresh = m.ch === q.story + 1; xp = fresh ? 120 + m.ch * 15 + m.kills * 6 : 30 + m.kills * 4; if (fresh) q.story = m.ch; }
  xp = Math.round(xp); q.xp += xp; for (const k of ['kills', 'heads', 'melee', 'dmg']) q[k] += m[k]; q.at = now; const l = level(q.xp).n;
  return { p: q, gain: { xp, lp: 0, level: l > before.l ? l : 0, up: '', down: '', stars: GOALS.flatMap((x, i) => { const s = starsFor(q, x); return s > before.s[i] ? [{ name: x.name, what: x.what, n: s, at: x.at[s - 1] }] : []; }) } };
}
