// Who is playing and what they have earned. Guests keep progress in this browser;
// signed-in players keep it on the server, so it follows them to any device.
import * as auth from '../lib/identity.js';
import { addMatch, blank, cleanMatch } from './progress.js';
import { set, save } from './settings.js';

const LOCAL = 'aamne-career', QUEUE = 'aamne-unsent';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const me = { user: null, google: false, p: { ...blank(), ...read(LOCAL, {}) }, tag: '', note: '' };
const api = async (path, method = 'GET', body) => { const r = await fetch('/api/' + path, { method, headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined }); if (!(r.headers.get('content-type') || '').includes('json')) throw new Error('No server'); return { ok: r.ok, status: r.status, ...(await r.json()) }; };

// Finishes a Google sign-in if we just came back from one, then loads the career.
export async function start(changed) {
  if (/access_token|error=|_token=/.test(location.hash)) { try { await auth.handleAuthCallback(); } catch (e) { me.note = 'Google sign-in did not finish. Try again.'; console.warn(e); } if (/token|error/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); }
  try { me.google = !!(await auth.getSettings()).providers.google; } catch { me.google = false; }
  try { me.user = await auth.getUser(); } catch { me.user = null; }
  if (me.user) await sync(); changed();
}
async function sync() {
  try {
    let r = await api('me'); if (r.status === 401) { await auth.refreshSession().catch(() => {}); r = await api('me'); } if (!r.ok) { if (r.status === 401) me.user = null; return; }
    const guest = { ...blank(), ...read(LOCAL, {}) }; if (!r.player || !r.player.matches) { r = await api('me', 'POST', { name: r.player?.name || set.name || 'Player ' + (Math.random() * 90 + 10 | 0), device: guest.matches ? guest : undefined }); if (guest.matches && r.ok) { write(LOCAL, {}); me.note = 'Your progress on this device is now in your account.'; } }
    if (r.player) { me.p = r.player; me.tag = r.tag; if (r.player.name) { set.name = r.player.name; save(); } } await flush();
  } catch (e) { me.note = 'Could not load your saved progress. It will retry next time.'; console.warn(e); }
}
export function signIn() { try { auth.oauthLogin('google'); } catch {} }
export async function signOut() { try { await auth.logout(); } catch {} me.user = null; me.tag = ''; me.p = { ...blank(), ...read(LOCAL, {}) }; }
export async function erase() { if (me.user) { const r = await api('me', 'DELETE'); if (!r.ok) throw new Error('Could not delete'); } else write(LOCAL, {}); me.p = blank(); }
export async function rename(name) { me.p.name = name; if (me.user && name) api('me', 'POST', { name }).catch(() => {}); }

async function flush() { const q = read(QUEUE, []); while (q.length) { const r = await api('match', 'POST', { match: q[0], name: set.name }).catch(() => null); if (!r || r.status === 429) return; q.shift(); write(QUEUE, q); if (r.player) me.p = r.player; } }
// Books a finished match. Returns what was gained, straight away for guests.
export async function record(summary) {
  const m = cleanMatch(summary); if (!m) return null; const here = addMatch({ ...me.p, name: set.name }, m);
  if (!me.user) { me.p = here.p; write(LOCAL, here.p); return here.gain; }
  try { await auth.refreshSession().catch(() => {}); await flush(); const r = await api('match', 'POST', { match: m, name: set.name }); if (r.ok) { me.p = r.player; return r.gain; } if (r.status === 401) me.note = 'You were signed out. Sign in again to keep earning.'; else throw new Error(r.error); }
  catch { const q = read(QUEUE, []); q.push(m); write(QUEUE, q.slice(-5)); } me.p = here.p; return here.gain;
}
export const board = () => api('board');
