/* Songs for a mood. Lists are kept for a few hours, which also saves the shared daily search limit. */
import { read, write, favourites, history } from './store.js';
import { request } from './api.js';
import { mood } from './moods.js';
import { toTrack } from './songs.js';

const CACHE_MS = 6 * 60 * 60 * 1000;

export async function recommend(key, language, { page = 0, short = false, fresh = false } = {}) {
  const id = `${key}:${language}:${page}:${short ? 1 : 0}`;
  const cache = read('cache_music', {});
  if (!fresh && cache[id] && Date.now() - cache[id].at < CACHE_MS) return cache[id].data;
  const raw = await (await request(`/api/music/recommend?emotion=${mood(key).music}&language=${language}&page=${page}${short ? '&short=1' : ''}`)).json();
  const data = { language: raw.language || language, tracks: (raw.tracks || []).map(toTrack).filter(t => t.videoId) };
  if (data.tracks.length) {
    const recent = Object.entries({ ...cache, [id]: { at: Date.now(), data } }).sort((a, b) => b[1].at - a[1].at).slice(0, 12);
    write('cache_music', Object.fromEntries(recent));
  }
  return data;
}

/* Singers the person has hearted or played come first. */
export function forYou(tracks) {
  const liked = new Map();
  for (const t of favourites()) liked.set(t.artist, (liked.get(t.artist) || 0) + 3);
  for (const t of history().slice(0, 30)) liked.set(t.artist, (liked.get(t.artist) || 0) + 1);
  return [...tracks].sort((a, b) => (liked.get(b.artist) || 0) - (liked.get(a.artist) || 0));
}

/* A journey: songs that begin where you are and move, step by step, to where you want to be. */
export const GOALS = { calm: 'Feel calmer', happy: 'Feel happier', energetic: 'Get energy', focused: 'Focus' };
export async function journey(from, goal, language) {
  const start = from === goal ? 'neutral' : from;
  const bridge = [start, goal].includes('neutral') ? 'calm' : 'neutral';
  const steps = [...new Set([start, bridge === goal ? 'neutral' : bridge, goal])];
  const lists = [];
  for (const step of steps) lists.push(await recommend(step, language, { short: true }));
  const seen = new Set();
  return lists.flatMap(l => forYou(l.tracks).filter(t => !seen.has(t.videoId) && seen.add(t.videoId)).slice(0, 4));
}
