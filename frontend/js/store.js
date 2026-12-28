/* All user data lives in this browser (localStorage). Every key starts with "eam_".
   When someone is signed in, their data is kept under "eam_u_<account id>_" so accounts never mix. */
const DEFAULTS = { name: '', theme: 'aether', musicLang: 'hindi', chatLang: 'english', textSize: 'normal', reduceMotion: false, en1: true };

const PERSONAL = ['settings', 'moods', 'journal', 'checkins', 'favs', 'history', 'deleted', 'sync', 'face'];

/* Who is signed in. "Keep me signed in" off means this tab only (sessionStorage). */
function loadAccount() {
  try {
    return JSON.parse(sessionStorage.getItem('eam_uid') || localStorage.getItem('eam_uid'));
  } catch {
    return null;
  }
}
const current = loadAccount();
/** { id, email } of the signed-in person, or null. */
export const account = () => current;

const prefix = id => (id ? `eam_u_${id}_` : 'eam_');
const storageKey = key => (PERSONAL.includes(key) ? prefix(current?.id) : 'eam_') + key;

export function read(key, fallback) {
  try {
    const raw = localStorage.getItem(storageKey(key));
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/* Saves without announcing a change. Sync uses it for what arrives from the cloud. */
export function writeSynced(key, value) {
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(value));
    return true;
  } catch {
    document.dispatchEvent(new CustomEvent('eam:storage-error'));
    return false;
  }
}

/** Returns false when the browser refuses to save (storage full or blocked). */
export function write(key, value) {
  const ok = writeSynced(key, value);
  if (ok && PERSONAL.includes(key) && key !== 'sync') document.dispatchEvent(new CustomEvent('eam:data'));
  return ok;
}

export const settings = () => ({ ...DEFAULTS, ...read('settings', {}) });
export function saveSettings(patch) {
  const next = { ...settings(), ...patch, updatedAt: Date.now() };
  write('settings', next);
  document.dispatchEvent(new CustomEvent('eam:settings', { detail: next }));
  return next;
}

/* ── Dates (the person's local calendar day) ── */
export function dayKey(date = new Date()) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function daysAgo(n) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return d;
}

/* ── Check-ins and streak ── */
export const checkins = () => read('checkins', []);
export function checkIn() {
  const today = dayKey();
  const days = checkins();
  if (!days.includes(today)) write('checkins', [...days, today].slice(-800));
}
/** Consecutive days ending today, or yesterday if today is not checked in yet. */
export function streak() {
  const days = new Set(checkins());
  let i = days.has(dayKey()) ? 0 : 1;
  let count = 0;
  while (days.has(dayKey(daysAgo(i)))) { count++; i++; }
  return count;
}

/* ── Moods the person chose to save ── */
export const moods = () => read('moods', []);
export function addMood(mood, source, confidence = null) {
  write('moods', [...moods(), { ts: Date.now(), mood, source, confidence }].slice(-2000));
  checkIn();
  document.dispatchEvent(new CustomEvent('eam:mood', { detail: mood }));
}
/* Optional details added after a check-in. "u" lets sync keep the newest copy. */
export function updateMood(ts, patch) {
  write('moods', moods().map(m => (m.ts === ts ? { ...m, ...patch, u: Date.now() } : m)));
}
export const todayMood = () => moods().filter(m => dayKey(m.ts) === dayKey()).pop() || null;

/* ── Journal ── */
export const journal = () => read('journal', []);
/* Deletions are remembered, so sync does not bring a deleted item back from another device. */
function forget(kind, ids) {
  if (!ids.length) return;
  const deleted = read('deleted', {});
  const stamps = { ...deleted[kind] };
  ids.forEach(id => { stamps[id] = Date.now(); });
  write('deleted', { ...deleted, [kind]: stamps });
}

export function saveJournal(entries) {
  const before = new Map(journal().map(e => [e.id, e]));
  const next = entries.slice(0, 500).map(e => {
    const old = before.get(e.id);
    return old && (old.text !== e.text || old.mood !== e.mood) ? { ...e, updatedAt: Date.now() } : e;
  });
  if (!write('journal', next)) return false;
  forget('journal', [...before.keys()].filter(id => !next.some(e => e.id === id)));
  return true;
}

/* ── Favourites and listening history ── */
export const favourites = () => read('favs', []);
export function toggleFavourite(track) {
  const list = favourites();
  const has = list.some(t => t.videoId === track.videoId);
  write('favs', has ? list.filter(t => t.videoId !== track.videoId) : [{ ...track, addedAt: Date.now() }, ...list].slice(0, 300));
  if (has) forget('favs', [track.videoId]);
  return !has;
}
export const history = () => read('history', []);
export function addHistory(track) {
  const rest = history().filter(t => t.videoId !== track.videoId);
  write('history', [{ ...track, ts: Date.now() }, ...rest].slice(0, 100));
}

/* ── Accounts ── */
export const hasGuestData = () => ['moods', 'journal', 'checkins', 'favs', 'history']
  .some(key => localStorage.getItem('eam_' + key) !== null);

/** Returns true when the signed-in person changed and the app should reload. */
export function enterAccount(user, remember, name) {
  try {
    const mine = prefix(user.id);
    if (!Object.keys(localStorage).some(k => k.startsWith(mine))) {
      // first time on this device: what was saved without an account moves in
      PERSONAL.forEach(key => {
        const raw = localStorage.getItem('eam_' + key);
        if (raw === null) return;
        localStorage.setItem(mine + key, raw);
        localStorage.removeItem('eam_' + key);
      });
    }
    const saved = JSON.parse(localStorage.getItem(mine + 'settings')) || {};
    if (name && !saved.name) localStorage.setItem(mine + 'settings', JSON.stringify({ ...saved, name }));
    leaveAccount();
    (remember ? localStorage : sessionStorage).setItem('eam_uid', JSON.stringify(user));
    return true;
  } catch {
    document.dispatchEvent(new CustomEvent('eam:storage-error'));
    return false; // storage blocked: reloading would only loop
  }
}

export function leaveAccount() {
  sessionStorage.removeItem('eam_uid');
  localStorage.removeItem('eam_uid');
  localStorage.removeItem('eam_guest');
}

/* ── Export and delete ── */
/* The data of whoever is using the app now. Other accounts on this device are left alone. */
const ownKeys = () => PERSONAL.map(key => prefix(current?.id) + key).filter(k => localStorage.getItem(k) !== null);
export function exportData() {
  const data = { exportedAt: new Date().toISOString() };
  if (current) data.account = current.email;
  PERSONAL.filter(key => key !== 'sync' && key !== 'deleted')
    .forEach(key => { const value = read(key, null); if (value !== null) data[key] = value; });
  data.onboarded = read('onboarded', false);
  return data;
}
export function wipeData() {
  ownKeys().forEach(k => localStorage.removeItem(k));
  ['onboarded', 'cache_music'].forEach(k => localStorage.removeItem('eam_' + k));
  Object.keys(localStorage).filter(k => k.startsWith('eam_cache')).forEach(k => localStorage.removeItem(k));
}

/* Bring data from the previous version across, then drop what it no longer needs (including the old email). */
(function migrate() {
  try {
    const old = read('user', null);
    if (old) {
      if (!read('settings', null)) write('settings', { ...DEFAULTS, name: old.name || '' });
      write('onboarded', true);
    }
    if (!read('ui2', false)) { // new look: move people off the old default theme once
      const saved = read('settings', null);
      if (saved?.theme === 'nebula') write('settings', { ...saved, theme: 'aether' });
      write('ui2', true);
    }
    const chosen = read('settings', null); // English is now the default chat language
    if (chosen && !chosen.en1) write('settings', { ...chosen, en1: true, chatLang: chosen.chatLang === 'auto' ? 'english' : chosen.chatLang });
    ['user', 'sid', 'scans', 'songs', 'liked'].forEach(k => localStorage.removeItem('eam_' + k));
  } catch { /* storage blocked: the app still runs, nothing is kept */ }
})();
