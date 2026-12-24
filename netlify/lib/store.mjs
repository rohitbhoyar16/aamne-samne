import { getStore } from '@netlify/blobs';
import { createHash } from 'node:crypto';
// One record per player, keyed by their account id and only ever written by that player's own requests.
// Previews get their own store, so testing never touches real progress.
export const players = () => getStore({ name: globalThis.Netlify?.context?.deploy?.context === 'production' || !globalThis.Netlify?.context?.deploy ? 'players' : 'players-preview', consistency: 'strong' });
export const tag = id => createHash('sha256').update('aamne:' + id).digest('hex').slice(0, 12); // public label, the account id stays private
export const json = (d, status = 200, headers = {}) => Response.json(d, { status, headers: { 'cache-control': 'no-store', ...headers } });
export const save = (id, p) => players().setJSON(id, p, { metadata: { n: p.name, lp: p.lp, x: p.xp, k: p.kills, w: p.wins, m: p.matches, d: p.deaths } });
