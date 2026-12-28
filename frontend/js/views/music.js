/* Music: songs picked by mood and language. */
import { $, $$, esc, icon, screen, header, onPage, skeleton } from '../ui.js';
import { settings, saveSettings, todayMood, read, write, favourites, toggleFavourite, history } from '../store.js';
import { mood, moodChips, selectChip, MOODS } from '../moods.js';
import { request } from '../api.js';
import * as player from '../player.js';
import { searchSongs, toTrack } from '../songs.js';
import { micButton } from '../voice.js';
import { MUSIC_LANGS } from './profile.js';

const el = screen('music', `${header('Your soundtrack')}
  <div class="inner">
    <form class="song-search" id="song-search" role="search">
      ${icon('search')}
      <label class="sr-only" for="song-q">Search for a song or singer</label>
      <input id="song-q" type="search" placeholder="Song or singer" maxlength="80" enterkeyhint="search" autocomplete="off"/>
      <button type="button" class="mic" id="song-mic" aria-label="Search by voice">${icon('mic')}</button>
      <button class="search-go">Search</button>
    </form>
    <div class="search-filters">
      <label class="sr-only" for="f-mood">Mood of the songs</label>
      <select id="f-mood"><option value="">Any mood</option></select>
      <label class="sr-only" for="f-lang">Language of the songs</label>
      <select id="f-lang"><option value="">Any language</option></select>
    </div>
    <div class="yt-box">
      <div id="yt-player"></div>
      <p class="yt-hint" id="yt-hint">${icon('smart_display')}Pick a song to start the player.</p>
    </div>
    <div class="now">
      <p class="now-title" id="now-title">Nothing playing</p>
      <p class="now-artist" id="now-artist"></p>
      <div class="controls">
        <button class="ctrl-btn" id="btn-shuffle" aria-label="Shuffle" aria-pressed="false">${icon('shuffle')}</button>
        <button class="ctrl-btn" id="btn-prev" aria-label="Previous">${icon('skip_previous', true)}</button>
        <button class="ctrl-btn play" id="btn-play" aria-label="Play">${icon('play_arrow', true)}</button>
        <button class="ctrl-btn" id="btn-next" aria-label="Next">${icon('skip_next', true)}</button>
        <button class="ctrl-btn" id="btn-repeat" aria-label="Repeat song" aria-pressed="false">${icon('repeat_one')}</button>
      </div>
    </div>

    <div class="seg" role="tablist" id="music-tabs">
      <button class="chip on" role="tab" aria-selected="true" data-tab="main">For you</button>
      <button class="chip" role="tab" aria-selected="false" data-tab="search">Search</button>
      <button class="chip" role="tab" aria-selected="false" data-tab="queue">Queue</button>
      <button class="chip" role="tab" aria-selected="false" data-tab="favs">Favourites</button>
      <button class="chip" role="tab" aria-selected="false" data-tab="history">History</button>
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
    <div id="music-search" hidden><div id="search-songs"><p class="error-box">Search for any song or singer above, then tap a result to play it.</p></div></div>
    <div id="music-queue" hidden></div>
    <div id="music-favs" hidden></div>
    <div id="music-history" hidden></div>
  </div>`);

const CACHE_MS = 6 * 60 * 60 * 1000;
let selected = 'neutral', songs = [], asked = 0;
let results = [], searched = 0;

export const trackRow = (t, actions = '') => `
  <li class="track-item${player.current()?.videoId === t.videoId ? ' active' : ''}" data-id="${esc(t.videoId)}">
    <button class="track-main" data-play>
      <span class="track-art">${t.thumbnail ? `<img src="${esc(t.thumbnail)}" alt="" loading="lazy"/>` : icon('music_note', true)}</span>
      <span class="track-info"><span class="track-title">${esc(t.title)}</span><span class="track-artist">${esc(t.artist)}</span></span>
    </button>${actions}
  </li>`;

const action = (name, label, ic, filled, extra = '') =>
  `<button class="ctrl-btn small" data-${name} aria-label="${esc(label)}"${extra}>${icon(ic, filled)}</button>`;
const isFav = t => favourites().some(f => f.videoId === t.videoId);
const favButton = t => {
  const on = isFav(t);
  return action('fav', `${on ? 'Remove from' : 'Add to'} favourites: ${t.title}`, 'favorite', on, ` aria-pressed="${on}"`);
};
const rowButtons = t => favButton(t) + action('queue', `Add ${t.title} to queue`, 'playlist_add');

const savedList = (list, empty) => (list.length
  ? `<ul class="tracks">${list.map(t => trackRow(t, rowButtons(t))).join('')}</ul>`
  : `<p class="error-box">${empty}</p>`);

function renderSaved() {
  $('#music-favs', el).innerHTML = savedList(favourites(), 'No favourites yet. Tap the heart on a song to keep it here.');
  $('#music-history', el).innerHTML = savedList(history(), 'Songs you play will appear here.');
}

function renderQueue() {
  const { queue, index } = player.state;
  $('#music-queue', el).innerHTML = queue.length
    ? `<ul class="tracks">${queue.map((t, i) => trackRow(t, i === index ? '' : action('remove', `Remove ${t.title} from queue`, 'close'))).join('')}</ul>`
    : '<p class="error-box">The queue is empty. Play a song or add one with the list button.</p>';
}

function showTab(name) {
  $$('#music-tabs .chip', el).forEach(b => { b.classList.toggle('on', b.dataset.tab === name); b.setAttribute('aria-selected', b.dataset.tab === name); });
  $$('#music-main,#music-search,#music-queue,#music-favs,#music-history', el).forEach(p => { p.hidden = p.id !== 'music-' + name; });
}

function renderSongs() {
  $('#songs', el).innerHTML = songs.length
    ? `<ul class="tracks">${songs.map(t => trackRow(t, rowButtons(t))).join('')}</ul>`
    : '<p class="error-box">No songs found for this choice. Try another mood or language.</p>';
}

async function load(force = false) {
  const lang = settings().musicLang, key = `${selected}:${lang}`, mine = ++asked;
  const cache = read('cache_music', {});
  const label = $('#list-label', el);
  let data = !force && cache[key] && Date.now() - cache[key].at < CACHE_MS ? cache[key].data : null;
  if (!data) {
    label.textContent = '';
    $('#songs', el).innerHTML = skeleton('Finding songs… a sleeping server can take a minute');
    try {
      const raw = await (await request(`/api/music/recommend?emotion=${mood(selected).music}&language=${lang}&max=12`)).json();
      data = {
        language: raw.language || lang,
        tracks: (raw.tracks || []).map(toTrack).filter(t => t.videoId),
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

function renderResults() {
  if (results.length) $('#search-songs', el).innerHTML = `<ul class="tracks">${results.map(t => trackRow(t, rowButtons(t))).join('')}</ul>`;
}

/* Words added to a search for the chosen mood. */
const MOOD_WORDS = { happy: 'happy', calm: 'relaxing', neutral: 'easy listening', energetic: 'energetic', romantic: 'romantic',
  surprised: 'party', sad: 'sad', anxious: 'calming', angry: 'powerful', disgusted: 'feel good' };

function filtered(typed) {
  const moodWord = MOOD_WORDS[$('#f-mood', el).value] || '', lang = MUSIC_LANGS[$('#f-lang', el).value] || '';
  const words = [typed, moodWord, lang].filter(Boolean);
  return words.length && !typed ? [...words, 'songs'].join(' ') : words.join(' ');
}
function runSearch() {
  const typed = $('#song-q', el).value.trim(), q = filtered(typed);
  if (q.length < 2) return window.toast('Type a song or singer, or choose a mood or language.');
  search(q, false, typed);
}

/** Shows search results. With playFirst, the best match starts playing (used by song cards in chat). */
export async function search(query, playFirst = false, shown = null) {
  const mine = ++searched, box = $('#search-songs', el);
  if (shown === null) { $('#f-mood', el).value = ''; $('#f-lang', el).value = ''; } // a search from chat or the top bar
  $('#song-q', el).value = shown ?? query;
  showTab('search');
  results = [];
  box.innerHTML = skeleton('Searching… a sleeping server can take a minute');
  try {
    const list = await searchSongs(query);
    if (mine !== searched) return;
    results = list;
    if (!list.length) box.innerHTML = '<p class="error-box">Nothing found. Try the song name with the singer.</p>';
    renderResults();
    if (playFirst && list.length && $('#page-music').classList.contains('active')) player.play(list, 0);
  } catch (err) {
    if (mine !== searched) return;
    box.innerHTML = `<div class="error-box" role="alert">${esc(err.message)}<br/><button class="btn btn-secondary btn-sm" id="search-retry">Try again</button></div>`;
    $('#search-retry', el).addEventListener('click', () => search(query, playFirst, shown));
  }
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
  for (const mode of ['shuffle', 'repeat']) {
    const b = $('#btn-' + mode, el);
    b.classList.toggle('on', player.state[mode]);
    b.setAttribute('aria-pressed', player.state[mode]);
  }
  renderQueue();
  renderSaved();
}

$('#song-search', el).addEventListener('submit', e => {
  e.preventDefault();
  $('#song-q', el).blur(); // close the phone keyboard so results are visible
  runSearch();
});
for (const [id, map] of [['#f-mood', MOODS], ['#f-lang', MUSIC_LANGS]]) {
  $(id, el).insertAdjacentHTML('beforeend', Object.entries(map).map(([k, v]) => `<option value="${k}">${v.label || v}</option>`).join(''));
  $(id, el).addEventListener('change', () => { if (filtered($('#song-q', el).value.trim())) runSearch(); });
}
micButton($('#song-mic', el), {
  lang: () => 'en-IN',
  onText: text => { $('#song-q', el).value = text.replace(/[.?!]$/, ''); },
  onDone: runSearch,
});
$('#btn-play', el).addEventListener('click', () => (player.current() ? player.toggle() : songs.length && player.play(songs, 0)));
$('#btn-next', el).addEventListener('click', () => player.next());
$('#btn-prev', el).addEventListener('click', () => player.prev());
$('#btn-shuffle', el).addEventListener('click', () => player.setMode('shuffle', !player.state.shuffle));
$('#btn-repeat', el).addEventListener('click', () => player.setMode('repeat', !player.state.repeat));
$$('#music-tabs .chip', el).forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));
$('#music-queue', el).addEventListener('click', e => {
  const id = e.target.closest('[data-id]')?.dataset.id;
  const i = player.state.queue.findIndex(t => t.videoId === id);
  if (e.target.closest('[data-remove]')) player.removeAt(i);
  else if (e.target.closest('[data-play]')) player.jump(i);
});
$('#refresh', el).addEventListener('click', () => load(true));
$('#music-lang', el).addEventListener('change', e => { saveSettings({ musicLang: e.target.value }); load(); });
$$('.mood-pick .chip', el).forEach(b => b.addEventListener('click', () => {
  selected = b.dataset.mood;
  selectChip($('.mood-pick', el), b);
  load();
}));
/* One handler for the three song lists: play, favourite or queue. */
const lists = { songs: () => songs, 'search-songs': () => results, 'music-favs': favourites, 'music-history': history };
for (const [id, source] of Object.entries(lists)) {
  $('#' + id, el).addEventListener('click', e => {
    const row = e.target.closest('[data-id]');
    if (!row) return;
    const list = source();
    const i = list.findIndex(t => t.videoId === row.dataset.id);
    const track = list[i];
    if (e.target.closest('[data-play]')) player.play(list.map(({ ts, ...t }) => t), i);
    else if (e.target.closest('[data-queue]')) window.toast(player.enqueue(track) ? 'Added to queue' : 'Already in the queue');
    else if (e.target.closest('[data-fav]')) {
      const { ts, ...clean } = track;
      window.toast(toggleFavourite(clean) ? 'Added to favourites' : 'Removed from favourites');
      if (songs.length) renderSongs();
      renderResults();
      renderSaved();
    }
  });
}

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
