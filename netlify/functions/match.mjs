// Adds one finished match to the signed-in player's career.
import { getUser } from '@netlify/identity';
import { players, save, json } from '../lib/store.mjs';
import { addMatch, blank, cleanMatch, cleanName } from '../../public/js/progress.js';

export default async req => {
  const user = await getUser(); if (!user) return json({ error: 'Sign in first.' }, 401);
  const b = await req.json().catch(() => null), m = cleanMatch(b?.match); if (!m) return json({ error: 'That match does not add up.' }, 400);
  const p = { ...blank(), ...(await players().get(user.id, { type: 'json' })) }, now = Date.now();
  if (now - p.at < m.secs * 800) return json({ error: 'Too soon after the last match.', player: p }, 429); // matches cannot overlap
  p.name = cleanName(b.name) || p.name || 'Player'; const r = addMatch(p, m, now); await save(user.id, r.p); return json({ player: r.p, gain: r.gain });
};
export const config = { path: '/api/match', method: 'POST', rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 20 } };
