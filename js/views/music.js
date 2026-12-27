/* Music: songs picked by mood and language. */
import { $, $$, esc, icon, screen, header, onPage } from '../ui.js';
import { settings, saveSettings, todayMood, read, write } from '../store.js';
import { mood, moodChips, selectChip } from '../moods.js';
import { request, spinner } from '../api.js';
import * as player from '../player.js';
import { MUSIC_LANGS } from './profile.js';

const el = screen('music', `${header('Your soundtrack')}
  <div class="inner">
    <div class="yt-box">
      <div id="yt-player"></div>
      <p class="yt-hint" id="yt-hint">${icon('smart_display')}Pick a song to start the player.</p>
    </div>
    <div class="now">
      <p class="now-title" id="now-title">Nothing playing</p>
      <p class="now-artist" id="now-artist"></p>
      <div class="controls">
        <button class="ctrl-btn" id="btn-prev" aria-label="Previous">${icon('skip_previous', true)}</button>
        <button class="ctrl-btn play" id="btn-play" aria-label="Play">${icon('play_arrow', true)}</button>
        <button class="ctrl-btn" id="btn-next" aria-label="Next">${icon('skip_next', true)}</button>
      </div>
    </div>

    <div id="music-main">
      <h2 class="sec-h">Mood</h2>
      ${moodChips('neutral', 'Music mood')}
      <label class="setting"><span>Language</span>
        <select id="music-lang">${Object.entries(MUSIC_LANGS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
      </label>
      <div class="list-head"><span id="list-label" role="status"></span><button class="text-btn" id="refresh">${icon('refresh')}New picks</button></div>
      <div id="songs"></div>
    </div>
  </div>`);

const CACHE_MS = 6 * 60 * 60 * 1000;
let selected = 'neutral', songs = [], asked = 0;

/* YouTube titles arrive with HTML entities such as &amp; */
const decode = text => new DOMParser().parseFromString(String(text || ''), 'text/html').documentElement.textContent;

export const trackRow = (t, actions = '') => `
  <li class="track-item${player.current()?.videoId === t.videoId ? ' active' : ''}" data-id="${esc(t.videoId)}">
    <button class="track-main" data-play>
      <span class="track-art">${t.thumbnail ? `<img src="${esc(t.thumbnail)}" alt="" loading="lazy"/>` : icon('music_note', true)}</span>
      <span class="track-info"><span class="track-title">${esc(t.title)}</span><span class="track-artist">${esc(t.artist)}</span></span>
    </button>${actions}
  </li>`;

function renderSongs() {
  $('#songs', el).innerHTML = songs.length
    ? `<ul class="tracks">${songs.map(t => trackRow(t)).join('')}</ul>`
    : '<p class="error-box">No songs found for this choice. Try another mood or language.</p>';
}

async function load(force = false) {
  const lang = settings().musicLang, key = `${selected}:${lang}`, mine = ++asked;
  const cache = read('cache_music', {});
  const label = $('#list-label', el);
  let data = !force && cache[key] && Date.now() - cache[key].at < CACHE_MS ? cache[key].data : null;
  if (!data) {
    label.textContent = '';
    $('#songs', el).innerHTML = spinner('Finding songs… a sleeping server can take a minute');
    try {
      const raw = await (await request(`/api/music/recommend?emotion=${mood(selected).music}&language=${lang}&max=12`)).json();
      data = {
        language: raw.language || lang,
        tracks: (raw.tracks || []).map(t => ({
          videoId: t.videoId || t.id, title: decode(t.title), artist: decode(t.artist), thumbnail: t.thumbnail || '',
        })).filter(t => t.videoId),
      };
      if (data.tracks.length) write('cache_music', { ...cache, [key]: { at: Date.now(), data } });
    } catch (err) {
      if (mine !== asked) return;
      songs = [];
      $('#songs', el).innerHTML = `<div class="error-box" role="alert">${esc(err.message)}<br/><button class="btn btn-secondary btn-sm" id="retry">Try again</button></div>`;
      $('#retry', el).addEventListener('click', () => load(true));
      return;
    }
  }
  if (mine !== asked) return; // a newer choice was made while this one loaded
  songs = data.tracks;
  const used = MUSIC_LANGS[data.language] || data.language;
  label.textContent = data.language === lang ? `${songs.length} songs · ${used}` : `No ${MUSIC_LANGS[lang]} list for this mood. Showing ${used}.`;
  renderSongs();
}

function renderNow() {
  const t = player.current(), playing = player.state.playing;
  $('#now-title', el).textContent = t ? t.title : 'Nothing playing';
  $('#now-artist', el).textContent = t ? t.artist : '';
  $('#yt-hint', el).hidden = !!t;
  const btn = $('#btn-play', el);
  btn.innerHTML = icon(playing ? 'pause' : 'play_arrow', true);
  btn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  $$('.track-item', el).forEach(row => row.classList.toggle('active', row.dataset.id === t?.videoId));
}

$('#btn-play', el).addEventListener('click', () => (player.current() ? player.toggle() : songs.length && player.play(songs, 0)));
$('#btn-next', el).addEventListener('click', () => player.next());
$('#btn-prev', el).addEventListener('click', () => player.prev());
$('#refresh', el).addEventListener('click', () => load(true));
$('#music-lang', el).addEventListener('change', e => { saveSettings({ musicLang: e.target.value }); load(); });
$$('.mood-pick .chip', el).forEach(b => b.addEventListener('click', () => {
  selected = b.dataset.mood;
  selectChip($('.mood-pick', el), b);
  load();
}));
$('#songs', el).addEventListener('click', e => {
  const id = e.target.closest('[data-play]') && e.target.closest('[data-id]').dataset.id;
  if (id) player.play(songs, songs.findIndex(t => t.videoId === id));
});

player.subscribe(renderNow);

let lastMood = null;
onPage('music', () => {
  const today = todayMood()?.mood || 'neutral';
  if (today !== lastMood) { // follow a new check-in, but keep a choice made on this screen
    lastMood = selected = today;
    selectChip($('.mood-pick', el), $(`[data-mood="${selected}"]`, el));
  }
  $('#music-lang', el).value = settings().musicLang;
  load();
  renderNow();
}, () => {
  if (player.state.playing) {
    player.pause();
    window.toast('Music paused. YouTube plays only while its player is on screen.');
  }
});
