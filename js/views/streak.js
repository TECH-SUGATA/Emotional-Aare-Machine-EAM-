/* Daily check-in streak, shown on Home. */
import { $, icon } from '../ui.js';
import { checkins, checkIn, streak, dayKey, daysAgo, settings } from '../store.js';

function render(container) {
  let box = $('#streak', container);
  if (!box) {
    box = document.createElement('div');
    box.id = 'streak';
    box.className = 'card streak';
    container.appendChild(box);
  }
  const days = new Set(checkins()), count = streak(), done = days.has(dayKey());
  const week = [6, 5, 4, 3, 2, 1, 0].map(n => {
    const d = daysAgo(n), on = days.has(dayKey(d));
    const name = d.toLocaleDateString('en-IN', { weekday: 'long' });
    return `<li class="${on ? 'on' : ''}" aria-label="${name}: ${on ? 'checked in' : 'no check-in'}"><i></i><span aria-hidden="true">${name[0]}</span></li>`;
  }).join('');
  box.innerHTML = `
    <div class="streak-top">
      <p>${icon('local_fire_department', true)} <b>${count}</b> ${count === 1 ? 'day' : 'days'} in a row</p>
      <button class="btn btn-sm ${done ? 'btn-ghost' : 'btn-primary'}" id="check-in"${done ? ' disabled' : ''}>${done ? 'Checked in' : 'Check in today'}</button>
    </div>
    <ul class="week">${week}</ul>`;
  $('#check-in', box).addEventListener('click', () => {
    checkIn();
    document.dispatchEvent(new CustomEvent('eam:settings', { detail: settings() })); // refresh Home
    window.toast('Checked in for today');
  });
}

document.addEventListener('eam:home', e => render(e.detail));
