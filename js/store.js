/* All user data lives in this browser (localStorage). Every key starts with "eam_". */
const DEFAULTS = { name: '', theme: 'aether', musicLang: 'hindi', chatLang: 'auto', textSize: 'normal', reduceMotion: false };

export function read(key, fallback) {
  try {
    const raw = localStorage.getItem('eam_' + key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

/** Returns false when the browser refuses to save (storage full or blocked). */
export function write(key, value) {
  try {
    localStorage.setItem('eam_' + key, JSON.stringify(value));
    return true;
  } catch {
    document.dispatchEvent(new CustomEvent('eam:storage-error'));
    return false;
  }
}

export const settings = () => ({ ...DEFAULTS, ...read('settings', {}) });
export function saveSettings(patch) {
  const next = { ...settings(), ...patch };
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
export const todayMood = () => moods().filter(m => dayKey(m.ts) === dayKey()).pop() || null;

/* ── Journal ── */
export const journal = () => read('journal', []);
export const saveJournal = entries => write('journal', entries.slice(0, 500));

/* ── Favourites and listening history ── */
export const favourites = () => read('favs', []);
export function toggleFavourite(track) {
  const list = favourites();
  const has = list.some(t => t.videoId === track.videoId);
  write('favs', has ? list.filter(t => t.videoId !== track.videoId) : [track, ...list].slice(0, 300));
  return !has;
}
export const history = () => read('history', []);
export function addHistory(track) {
  const rest = history().filter(t => t.videoId !== track.videoId);
  write('history', [{ ...track, ts: Date.now() }, ...rest].slice(0, 100));
}

/* ── Export and delete ── */
const ownKeys = () => Object.keys(localStorage).filter(k => k.startsWith('eam_'));
export function exportData() {
  const data = { exportedAt: new Date().toISOString() };
  ownKeys().filter(k => !k.startsWith('eam_cache')).forEach(k => { data[k.slice(4)] = read(k.slice(4), null); });
  return data;
}
export const wipeData = () => ownKeys().forEach(k => localStorage.removeItem(k));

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
    ['user', 'sid', 'scans', 'songs', 'liked'].forEach(k => localStorage.removeItem('eam_' + k));
  } catch { /* storage blocked: the app still runs, nothing is kept */ }
})();
