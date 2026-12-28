/* Optional sync between a signed-in person's devices. Off until they turn it on in Settings. */
import { API } from './api.js';
import * as auth from './auth.js';
import { account, read, write, writeSynced } from './store.js';

const KEYS = ['settings', 'moods', 'checkins', 'journal', 'favs', 'history', 'deleted'];
export const syncState = () => ({ on: false, journal: false, epoch: null, at: 0, ...read('sync', {}) });
const saveState = patch => write('sync', { ...syncState(), ...patch });

let message = '', running = false, again = false, timer = null, stopped = false;
export const syncMessage = () => message
  || (syncState().at ? `Last synced ${new Date(syncState().at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Not synced yet');
function say(text) {
  message = text;
  document.dispatchEvent(new CustomEvent('eam:sync-status'));
}

const snapshot = journal => Object.fromEntries(KEYS.filter(k => journal || k !== 'journal').map(k => [k, read(k, null)]));

async function call(method, body) {
  const token = await auth.getToken();
  if (!token) throw Object.assign(new Error(), { status: 401 });
  const res = await fetch(`${API}/api/sync`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) throw Object.assign(new Error(), { status: res.status });
  return res.json();
}

const problem = err => ({
  401: 'Log out and log in again to sync.',
  404: 'Sync is not set up on the server yet.',
  413: 'There is too much data to sync.',
  429: 'Too many requests. Sync will try again later.',
  503: 'Sync is not set up on the server yet.',
}[err.status] || (navigator.onLine ? 'Could not sync. It will try again later.' : 'Offline. It will sync when you are back online.'));

export async function syncNow() {
  if (stopped || !account() || !syncState().on) return false;
  if (running) { again = true; return false; }
  running = true;
  say('Syncing…');
  let ok = false;
  try {
    const { journal, epoch, drop } = syncState();
    const sent = snapshot(journal);
    const reply = await call('POST', { epoch, data: sent, includeJournal: journal, dropJournal: !!drop });
    if (stopped || !syncState().on) return false;
    if (JSON.stringify(snapshot(journal)) !== JSON.stringify(sent)) {
      again = true; // something changed while we waited: send it too before taking the answer
    } else {
      const changed = KEYS.filter(k => k in reply.data && JSON.stringify(reply.data[k]) !== JSON.stringify(sent[k]));
      changed.forEach(k => writeSynced(k, reply.data[k]));
      saveState({ epoch: reply.epoch, at: Date.now(), drop: false });
      if (changed.length) document.dispatchEvent(new CustomEvent('eam:synced', { detail: changed }));
    }
    ok = true;
    say('');
  } catch (err) {
    again = false;
    say(problem(err));
  } finally {
    running = false;
    if (again) { again = false; schedule(500); }
  }
  return ok;
}

function schedule(delay = 3000) {
  clearTimeout(timer);
  timer = setTimeout(syncNow, delay);
}

export function setSync(on) {
  saveState({ on });
  message = '';
  if (on) return syncNow();
}
export function setJournalSync(journal) {
  saveState({ journal, drop: !journal });
  return syncNow();
}

/** Deletes the cloud copy. Throws with a friendly message, so nothing else is deleted when it fails. */
export async function deleteCloud() {
  stopped = true;
  clearTimeout(timer);
  try {
    await call('DELETE');
  } catch (err) {
    // A server without sync holds nothing for someone who never synced here.
    if ([404, 503].includes(err.status) && !syncState().epoch) return;
    stopped = false;
    throw new Error('Could not delete your cloud copy, so nothing was deleted. Check your internet and try again.');
  }
}
export const resume = () => { stopped = false; };

document.addEventListener('eam:data', () => schedule());
document.addEventListener('eam:page', () => { if (Date.now() - syncState().at > 60000) schedule(1000); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) schedule(500); });
addEventListener('online', () => schedule(500));
schedule(1500);
