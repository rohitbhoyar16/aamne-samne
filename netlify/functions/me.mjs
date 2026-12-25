// The signed-in player's own career: read it, rename, bring progress from this device, or delete it.
import { getUser } from '@netlify/identity';
import { players, save, tag, json } from '../lib/store.mjs';
import { blank, cleanName } from '../../public/js/progress.js';

export default async req => {
  const user = await getUser(); if (!user) return json({ error: 'Sign in first.' }, 401);
  const store = players(); let p = await store.get(user.id, { type: 'json' });
  if (req.method === 'DELETE') { await store.delete(user.id); return json({ ok: true }); }
  if (req.method === 'POST') {
    const b = await req.json().catch(() => ({})), fresh = !p?.xp; p = { ...blank(), ...p };
    const name = cleanName(b.name); if (name) p.name = name;
    if (fresh && b.device && typeof b.device === 'object') { // first sign-in: keep what was earned as a guest, within reason
      const cap = { xp: 20000, lp: 600, kills: 600, deaths: 2000, heads: 400, melee: 200, wins: 150, losses: 400, matches: 400, drones: 300, breaks: 6000, dmg: 200000, run: 50, best: 50, battles: 400, crowns: 60, story: 12 };
      for (const k in cap) p[k] = Math.max(p[k], Math.min(cap[k], Math.max(0, Math.floor(Number(b.device[k])) || 0))); p.heads = Math.min(p.heads, p.kills); p.melee = Math.min(p.melee, p.kills); p.wins = Math.min(p.wins, p.matches); const s = Number(b.device.skill); if (s >= 0 && s <= 1) p.skill = s; p.at = Date.now() - 6e4;
    }
    await save(user.id, p);
  }
  if (!p) return json({ player: null, tag: tag(user.id) }); return json({ player: { ...blank(), ...p }, tag: tag(user.id) });
};
export const config = { path: '/api/me', method: ['GET', 'POST', 'DELETE'] };
