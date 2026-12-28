/* Home: today's mood and quick actions. */
import { $, esc, icon, screen, onPage } from '../ui.js';
import { settings, todayMood, streak, journal, favourites, moods } from '../store.js';
import { mood } from '../moods.js';

const el = screen('home');
const ACTIONS = [
  ['scan', 'face', 'Scan my mood'],
  ['music', 'music_note', 'Play music'],
  ['chat', 'forum', 'Talk it out'],
  ['journal', 'edit_note', 'Write a note'],
];

const greeting = hour => (hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening');

function render() {
  const now = new Date(), today = todayMood(), m = today && mood(today.mood);
  const week = moods().filter(x => Date.now() - x.ts < 7 * 86400000).length;
  const stats = [['journal', 'Journal notes', journal().length], ['music', 'Favourite songs', favourites().length],
    ['insights', 'Check-ins this week', week], ['home', 'Day streak', streak()]];
  el.innerHTML = `
  <div class="inner">
    <ul class="ticker" aria-label="Summary">
      <li><b>Mood</b> ${m ? m.label : 'Not set'}</li><li><b>Streak</b> ${streak()} ${streak() === 1 ? 'day' : 'days'}</li><li><b>Notes</b> ${journal().length}</li>
    </ul>
    <p class="home-date">${now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <h1 class="home-hello">${greeting(now.getHours())}${settings().name ? ', ' + esc(settings().name) : ''}</h1>
    <div class="card today" style="--mood:${m ? m.color : 'var(--cyan)'}">
      <p class="sec-h">Today's mood</p>
      ${m ? `<p class="today-mood"><span aria-hidden="true">${m.emoji}</span> ${m.label}</p>
             <p class="today-meta">${today.source === 'camera' ? 'From a scan' : 'Chosen by you'} at ${new Date(today.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
             ${today.energy || today.why ? `<p class="today-meta">${esc([today.energy && `${today.energy} energy`, today.why?.split(',').join(', ')].filter(Boolean).join(' · '))}</p>` : ''}
             <button class="btn btn-secondary btn-sm" data-go="scan">Update</button>`
    : `<p class="today-mood">Not checked in yet</p>
             <p class="today-meta">Scan your face or pick a mood. It takes a few seconds.</p>
             <button class="btn btn-primary btn-sm" data-go="scan">Check in</button>`}
    </div>
    <div class="actions" id="home-actions">
      ${ACTIONS.map(([to, ic, label]) => `<button class="action" data-go="${to}">${icon(ic)}<span>${label}</span></button>`).join('')}
    </div>
    <div class="stats">${stats.map(([go, label, n]) => `<button class="stat" data-go="${go}"><small>${label}</small><b>${n}</b></button>`).join('')}</div>
    <div id="home-extra"></div>
  </div>`;
  document.dispatchEvent(new CustomEvent('eam:home', { detail: $('#home-extra', el) }));
}

onPage('home', render);
document.addEventListener('eam:settings', render);
render();
