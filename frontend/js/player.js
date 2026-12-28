/* YouTube playback and the play queue. YouTube requires its player to stay visible. */
import { addHistory } from './store.js';

export const state = { queue: [], index: -1, playing: false, shuffle: false, repeat: false };
export const current = () => state.queue[state.index] || null;

const listeners = new Set();
export const subscribe = fn => listeners.add(fn);
const changed = () => listeners.forEach(fn => fn(state));

let player = null, ready = null, errors = 0, loadedId = null;

function init() {
  ready ||= new Promise((resolve, reject) => {
    const fail = () => { ready = null; reject(new Error('youtube')); };
    const create = () => {
      player = new YT.Player('yt-player', {
        width: '100%', height: '200',
        playerVars: { controls: 1, rel: 0, playsinline: 1, origin: location.origin },
        events: {
          onReady: resolve,
          onStateChange: e => {
            if (e.data === YT.PlayerState.PLAYING) {
              errors = 0;
              state.playing = true;
              if (current()) addHistory(current());
              changed();
            } else if (e.data === YT.PlayerState.PAUSED) {
              state.playing = false;
              changed();
            } else if (e.data === YT.PlayerState.ENDED) {
              state.playing = false;
              next(true);
            }
          },
          onError: () => {
            window.toast('This video cannot be played here. Skipping.');
            if (++errors < state.queue.length) next(false);
          },
        },
      });
    };
    if (window.YT?.Player) return create();
    window.onYouTubeIframeAPIReady = create;
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { s.remove(); fail(); };
    document.head.appendChild(s);
  });
  return ready;
}

async function load() {
  const track = current();
  if (!track) return;
  changed();
  try {
    await init();
    loadedId = current().videoId;
    player.loadVideoById(loadedId);
  } catch {
    window.toast('Could not load YouTube. Check your internet.');
  }
}

export function play(list, index) {
  state.queue = [...list];
  state.index = index;
  errors = 0;
  load();
}
export function jump(index) { state.index = index; load(); }

export function toggle() {
  if (!current()) return;
  if (!player || loadedId !== current().videoId) return load();
  state.playing ? player.pauseVideo() : player.playVideo();
}
export function pause() {
  if (player && state.playing) player.pauseVideo();
}

export function next(auto = false) {
  const n = state.queue.length;
  if (!n) return;
  if (!(auto && state.repeat)) {
    state.index = state.shuffle && n > 1
      ? (state.index + 1 + Math.floor(Math.random() * (n - 1))) % n
      : (state.index + 1) % n;
  }
  load();
}
export function prev() {
  const n = state.queue.length;
  if (!n) return;
  state.index = (state.index - 1 + n) % n;
  load();
}

export function setMode(name, on) { state[name] = on; changed(); }

export function enqueue(track) {
  if (state.queue.some(t => t.videoId === track.videoId)) return false;
  state.queue.push(track);
  if (state.index < 0) state.index = 0;
  changed();
  return true;
}
export function removeAt(i) {
  if (i === state.index) return;
  state.queue.splice(i, 1);
  if (i < state.index) state.index--;
  changed();
}
