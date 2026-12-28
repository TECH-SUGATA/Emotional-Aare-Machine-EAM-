/* Home: today's mood and quick actions. */
import { $, esc, icon, screen, onPage } from '../ui.js';
import { settings, todayMood, streak, journal, favourites, moods, addMood, dayKey, daysAgo } from '../store.js';
import { mood, MOODS } from '../moods.js';
import { followUp } from '../checkin.js';

const el = screen('home');
const ACTIONS = [
  ['scan', 'face', 'Scan my mood'],
  ['music', 'music_note', 'Play music'],
  ['chat', 'forum', 'Talk it out'],
  ['journal', 'edit_note', 'Write a note'],
];

const greeting = hour => (hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening');

const QUICK = ['happy', 'calm', 'neutral', 'sad', 'anxious', 'angry'];
const quickRow = () => `<div class="quick" role="group" aria-label="Quick check-in">${QUICK
  .map(k => `<button type="button" data-quick="${k}"><span aria-hidden="true">${MOODS[k].emoji}</span><small>${MOODS[k].label}</small></button>`).join('')}</div>`;

/* The last seven days, each with the latest mood saved that day. */
function weekStrip() {
  const saved = moods();
  return `<button class="card week" data-go="insights" aria-label="Your last 7 days. Open mood charts">${Array.from({ length: 7 }, (_, i) => {
    const d = daysAgo(6 - i), last = saved.filter(m => dayKey(m.ts) === dayKey(d)).at(-1);
    return `<span class="day${i === 6 ? ' is-today' : ''}"><small>${d.toLocaleDateString('en-IN', { weekday: 'narrow' })}</small>
      <i style="--c:${last ? mood(last.mood).color : 'transparent'}">${last ? mood(last.mood).emoji : ''}</i></span>`;
  }).join('')}</button>`;
}

function render() {
  const now = new Date(), today = todayMood(), m = today && mood(today.mood);
  const week = moods().filter(x => Date.now() - x.ts < 7 * 86400000).length;
  const stats = [['journal', 'Journal notes', journal().length], ['music', 'Favourite songs', favourites().length],
    ['insights', 'Check-ins this week', week], ['home', 'Day streak', streak()]];
  el.innerHTML = `
  <div class="inner">
    <ul class="ticker" aria-label="Summary" tabindex="0">
      <li><b>Mood</b> ${m ? m.label : 'Not set'}</li><li><b>Streak</b> ${streak()} ${streak() === 1 ? 'day' : 'days'}</li><li><b>Notes</b> ${journal().length}</li>
    </ul>
    <p class="home-date">${now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
    <h1 class="home-hello">${greeting(now.getHours())}${settings().name ? ', ' + esc(settings().name.split(' ')[0]) : ''}</h1>
    <div class="card today" style="--mood:${m ? m.color : 'var(--cyan)'}">
      <p class="sec-h">Today's mood</p>
      ${m ? `<p class="today-mood"><span aria-hidden="true">${m.emoji}</span> ${m.label}</p>
             <p class="today-meta">${today.source === 'camera' ? 'From a scan' : 'Chosen by you'} at ${new Date(today.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
             ${today.energy || today.why ? `<p class="today-meta">${esc([today.energy && `${today.energy} energy`, today.why?.split(',').join(', ')].filter(Boolean).join(' · '))}</p>` : ''}
             <button class="btn btn-secondary btn-sm" data-go="scan">Update</button>`
    : `<p class="today-mood">Not checked in yet</p>
             <p class="today-meta">How do you feel? Tap one, or scan your face.</p>
             ${quickRow()}
             <button class="btn btn-primary btn-sm" data-go="scan">${icon('face')}Check in with a scan</button>`}
      <div id="home-follow" class="saved" hidden></div>
    </div>
    ${weekStrip()}
    <div class="actions" id="home-actions">
      ${ACTIONS.map(([to, ic, label]) => `<button class="action" data-go="${to}">${icon(ic)}<span>${label}</span></button>`).join('')}
    </div>
    <div class="stats">${stats.map(([go, label, n]) => `<button class="stat" data-go="${go}"><small>${label}</small><b>${n}</b></button>`).join('')}</div>
    <div id="home-extra"></div>
  </div>`;
  document.dispatchEvent(new CustomEvent('eam:home', { detail: $('#home-extra', el) }));
}

el.addEventListener('click', e => {
  const quick = e.target.closest('[data-quick]');
  if (!quick) return;
  addMood(quick.dataset.quick, 'manual');
  render();
  const box = $('#home-follow', el);
  box.hidden = false;
  followUp(box, moods().at(-1));
});

onPage('home', render);
document.addEventListener('eam:settings', render);
render();
