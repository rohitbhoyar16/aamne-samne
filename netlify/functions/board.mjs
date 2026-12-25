// The leaderboard: top 50 by league points, kills and XP.
import { players, tag } from '../lib/store.mjs';
export default async () => {
  const store = players(), { blobs } = await store.list(), rows = [];
  for (let i = 0; i < blobs.length; i += 40) rows.push(...await Promise.all(blobs.slice(i, i + 40).map(async b => { const r = await store.getMetadata(b.key).catch(() => null), d = r?.metadata; return d && (d.m || d.x) ? { t: tag(b.key), n: d.n || 'Player', lp: +d.lp || 0, xp: +d.x || 0, k: +d.k || 0, w: +d.w || 0, m: +d.m || 0, d: +d.d || 0 } : null; })));
  const all = rows.filter(Boolean), top = f => [...all].sort((a, b) => f(b) - f(a) || b.xp - a.xp).slice(0, 50);
  return Response.json({ league: top(r => r.lp), kills: top(r => r.k), xp: top(r => r.xp), players: all.length }, { headers: { 'cache-control': 'public, max-age=15', 'netlify-cdn-cache-control': 'public, durable, max-age=20, stale-while-revalidate=120' } });
};
export const config = { path: '/api/board', method: 'GET' };
