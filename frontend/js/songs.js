/* Song search through our server. Results are kept for this visit, so repeats use none of the daily limit. */
import { request, FriendlyError } from './api.js';

/* YouTube titles arrive with HTML entities such as &amp; */
export const decode = text => new DOMParser().parseFromString(String(text || ''), 'text/html').documentElement.textContent;
export const toTrack = t => ({ videoId: t.videoId || t.id, title: decode(t.title), artist: decode(t.artist), thumbnail: t.thumbnail || '' });

const found = new Map();
export async function searchSongs(query) {
  const q = query.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (q.length < 2) throw new FriendlyError('Type at least 2 letters to search.');
  const key = q.toLowerCase();
  if (!found.has(key)) {
    const data = await (await request(`/api/music/search?q=${encodeURIComponent(q)}`)).json();
    found.set(key, (data.tracks || []).map(toTrack).filter(t => t.videoId));
  }
  return found.get(key);
}
