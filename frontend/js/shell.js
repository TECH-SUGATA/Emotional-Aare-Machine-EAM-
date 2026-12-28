/* App frame: top bar, More menu and search. */
import { $, $$, esc, icon } from './ui.js';
import { settings, journal, favourites, history } from './store.js';
import { install, installed } from './pwa.js';
import * as player from './player.js';
import { search as searchMusic } from './views/music.js';

const app = $('.app');
const BARE = ['welcome', 'login'];
const TABS = ['home', 'scan', 'music', 'chat'];

app.insertAdjacentHTML('afterbegin', `
  <header id="topbar" hidden>
    <button class="logo" data-go="home" aria-label="EAM home">${icon('flare', true)}</button>
    <span class="status-pill" id="net-pill" role="status"></span>
    <button class="icon-btn" id="open-search" aria-label="Search">${icon('search')}</button>
    <button class="avatar" id="avatar" data-go="profile" aria-label="Profile and settings"></button>
  </header>
  <dialog id="more" class="sheet" aria-label="More">
    <div class="sheet-head"><h2>More</h2><form method="dialog"><button class="icon-btn" aria-label="Close">${icon('close')}</button></form></div>
    <div class="tiles" id="more-tiles"></div>
    <div class="more-foot" id="more-foot"></div>
  </dialog>
  <dialog id="search" class="popup" aria-label="Search">
    <div class="sheet-head"><label class="sr-only" for="search-input">Search</label>
      <input id="search-input" type="search" placeholder="Search pages, notes and songs" autocomplete="off"/>
      <form method="dialog"><button class="icon-btn" aria-label="Close">${icon('close')}</button></form></div>
    <div id="search-results"></div>
  </dialog>`);

export const initials = name => (name || '').trim().split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'E';
const drawAvatar = () => { $('#avatar').textContent = initials(settings().name); };
function drawNet() {
  $('#net-pill').textContent = navigator.onLine ? 'Online' : 'Offline';
  $('#net-pill').classList.toggle('off', !navigator.onLine);
}
addEventListener('online', drawNet);
addEventListener('offline', drawNet);
document.addEventListener('eam:settings', drawAvatar);
drawNet();

document.addEventListener('eam:page', e => {
  const page = e.detail.to, bare = BARE.includes(page);
  $('#topbar').hidden = bare;
  app.classList.toggle('shell', !bare);
  app.dataset.page = page;
  $('#ni-more')?.classList.toggle('active', !bare && !TABS.includes(page));
  drawAvatar();
  $$('dialog', app).forEach(d => d.open && d.id !== 'crisis' && d.close());
});

/* ── More menu ── */
export const accountRows = []; // other modules may add { label, sub, icon, run, show }
const TILES = [
  ['journal', 'book_2', 'Journal'], ['insights', 'bar_chart', 'Charts'], ['calm', 'self_improvement', 'Calm'],
  ['favs', 'favorite', 'Favourites'], ['privacy', 'shield_lock', 'Privacy'], ['profile', 'settings', 'Settings'],
];
const FOOT = [['about', 'info', 'About', 'What this app does'], ['developer', 'code', 'Developer', 'Who made it']];

function openFavourites() {
  window.navigate('music');
  $('[data-tab="favs"]')?.click();
}

export function openMore() {
  const tiles = TILES.map(([go, ic, label]) => ({ icon: ic, label, run: () => (go === 'favs' ? openFavourites() : window.navigate(go)) }));
  if (!installed()) tiles.push({ icon: 'download', label: 'Install', run: install });
  $('#more-tiles').replaceChildren(...tiles.map(t => {
    const b = document.createElement('button');
    b.className = 'tile';
    b.innerHTML = `${icon(t.icon)}<span>${esc(t.label)}</span>`;
    b.addEventListener('click', () => { $('#more').close(); t.run(); });
    return b;
  }));
  const rows = [
    ...FOOT.map(([page, ic, label, sub]) => ({ icon: ic, label, sub, run: () => window.navigate(page) })),
    ...accountRows.filter(r => !r.show || r.show()),
  ];
  $('#more-foot').replaceChildren(...rows.map(r => {
    const b = document.createElement('button');
    b.className = 'row-btn' + (r.icon === 'logout' ? ' out' : '');
    b.innerHTML = `${icon(r.icon)}<span><b>${esc(r.label)}</b><small>${esc(r.sub)}</small></span>${icon('chevron_right')}`;
    b.addEventListener('click', () => { $('#more').close(); r.run(); });
    return b;
  }));
  $('#more').showModal();
}
$('#ni-more').addEventListener('click', openMore);
$('#more').addEventListener('click', e => { if (e.target.id === 'more') e.target.close(); });

/* ── Search ── */
const PAGES = [
  ['home', 'Home', 'today mood streak'], ['scan', 'Mood scan', 'camera face check in'], ['music', 'Music', 'songs playlist player'],
  ['chat', 'Chat', 'talk ai help'], ['journal', 'Journal', 'notes diary write'], ['insights', 'Mood charts', 'week month graph'],
  ['calm', 'Calm corner', 'breathing grounding stress'], ['privacy', 'Privacy', 'delete export data'],
  ['profile', 'Settings', 'theme language name text size profile'], ['about', 'About', 'app information'], ['developer', 'Developer', 'sugata contact github'],
];

function results(query) {
  const q = query.trim().toLowerCase();
  const has = text => String(text).toLowerCase().includes(q);
  const pages = PAGES.filter(([, name, words]) => !q || has(name) || has(words))
    .map(([page, name]) => ({ icon: 'arrow_forward', title: name, sub: 'Page', run: () => window.navigate(page) }));
  if (!q) return pages;
  const notes = journal().filter(n => has(n.text)).slice(0, 5)
    .map(n => ({ icon: 'book_2', title: n.text.slice(0, 60), sub: 'Journal note', run: () => window.navigate('journal') }));
  const seen = new Set();
  const songs = [...favourites(), ...history()].filter(t => !seen.has(t.videoId) && seen.add(t.videoId) && (has(t.title) || has(t.artist))).slice(0, 5)
    .map(t => ({ icon: 'music_note', title: t.title, sub: t.artist || 'Song', run: () => { window.navigate('music'); player.play([t], 0); } }));
  const online = { icon: 'travel_explore', title: `Search songs for “${query.trim()}”`, sub: 'Music', run: () => { window.navigate('music'); searchMusic(query.trim()); } };
  return [...songs, ...pages, ...notes, ...(q.length > 1 ? [online] : [])];
}

function drawResults() {
  const list = results($('#search-input').value);
  const box = $('#search-results');
  if (!list.length) { box.innerHTML = '<p class="error-box">Nothing found.</p>'; return; }
  box.replaceChildren(...list.map(r => {
    const b = document.createElement('button');
    b.className = 'row-btn';
    b.innerHTML = `${icon(r.icon)}<span><b>${esc(r.title)}</b><small>${esc(r.sub)}</small></span>`;
    b.addEventListener('click', () => { $('#search').close(); r.run(); });
    return b;
  }));
}
$('#open-search').addEventListener('click', () => {
  $('#search-input').value = '';
  drawResults();
  $('#search').showModal();
});
$('#search-input').addEventListener('input', drawResults);
