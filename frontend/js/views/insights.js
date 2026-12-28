/* Weekly and monthly mood charts, drawn from the moods the person saved. */
import { $, $$, icon, screen, header, onPage } from '../ui.js';
import { moods, dayKey, daysAgo } from '../store.js';
import { MOODS, mood } from '../moods.js';

const el = screen('insights', `${header('Mood charts')}
  <div class="inner">
    <div class="seg" role="group" aria-label="Period">
      <button class="chip on" data-range="7" aria-pressed="true">Week</button>
      <button class="chip" data-range="30" aria-pressed="false">Month</button>
    </div>
    <div id="chart"></div>
  </div>`);

let range = 7;

function render() {
  const days = Array.from({ length: range }, (_, i) => daysAgo(range - 1 - i));
  const saved = moods();
  const perDay = days.map(d => saved.filter(m => dayKey(m.ts) === dayKey(d)));
  const all = perDay.flat();
  const out = $('#chart', el);

  if (!all.length) {
    out.innerHTML = `<div class="card error-box">No moods saved in the last ${range} days.<br/><button class="btn btn-primary btn-sm" data-go="scan">Check in now</button></div>`;
    return;
  }

  const max = Math.max(...perDay.map(list => list.length));
  const totals = Object.entries(all.reduce((acc, m) => ({ ...acc, [m.mood]: (acc[m.mood] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const label = d => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

  const columns = perDay.map((list, i) => {
    const text = `${label(days[i])}: ${list.length ? list.map(m => mood(m.mood).label).join(', ') : 'nothing saved'}`;
    const parts = list.map(m => `<i style="height:${100 / max}%;background:${mood(m.mood).color}"></i>`).join('');
    const tick = range === 7 ? days[i].toLocaleDateString('en-IN', { weekday: 'short' }) : (i % 7 === 1 || i === range - 1 ? days[i].getDate() : '');
    return `<button class="col" data-text="${text}" aria-label="${text}"><span class="stack">${parts}</span><span class="tick">${tick}</span></button>`;
  }).join('');

  out.innerHTML = `
    <div class="card">
      <p class="chart-note">Moods saved per day</p>
      <div class="chart r${range}">${columns}</div>
      <p class="chart-pick" id="chart-pick" role="status">Tap a day to see its moods.</p>
    </div>
    <div class="card">
      <p class="chart-note">Most saved in the last ${range} days</p>
      ${totals.map(([k, n]) => `<div class="bar-row"><span>${MOODS[k]?.emoji || ''} ${mood(k).label}</span><i><b style="width:${(n / all.length) * 100}%;background:${mood(k).color}"></b></i><span>${n}×</span></div>`).join('')}
    </div>`;
  $$('.col', out).forEach(c => c.addEventListener('click', () => { $('#chart-pick', out).textContent = c.dataset.text; }));
}

$$('[data-range]', el).forEach(b => b.addEventListener('click', () => {
  range = +b.dataset.range;
  $$('[data-range]', el).forEach(o => { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); });
  render();
}));

onPage('insights', render);

document.addEventListener('eam:home', e => {
  e.detail.insertAdjacentHTML('beforeend', `<button class="card row-btn link-card" data-go="insights">${icon('bar_chart')}<span><b>Mood charts</b><small>Your week and month</small></span></button>`);
});
