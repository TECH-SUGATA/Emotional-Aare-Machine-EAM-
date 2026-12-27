/* Guided breathing and grounding. No health claims; stop whenever it feels uncomfortable. */
import { $, $$, icon, screen, header, onPage } from '../ui.js';

const PATTERNS = {
  box: { name: 'Box', about: '4 in, 4 hold, 4 out, 4 hold', steps: [['Breathe in', 4, 1], ['Hold', 4, 1], ['Breathe out', 4, 0.55], ['Hold', 4, 0.55]] },
  long: { name: 'Long exhale', about: '4 in, 6 out', steps: [['Breathe in', 4, 1], ['Breathe out', 6, 0.55]] },
  relax: { name: '4-7-8', about: '4 in, 7 hold, 8 out', steps: [['Breathe in', 4, 1], ['Hold', 7, 1], ['Breathe out', 8, 0.55]] },
};
const GROUNDING = [
  'Name 5 things you can see.',
  'Notice 4 things you can touch.',
  'Listen for 3 sounds.',
  'Find 2 things you can smell.',
  'Notice 1 thing you can taste.',
];

const el = screen('calm', `${header('Calm corner')}
  <div class="inner">
    <div class="card breathe">
      <div class="seg" role="group" aria-label="Breathing pattern">
        ${Object.entries(PATTERNS).map(([k, p], i) => `<button class="chip${i ? '' : ' on'}" data-pattern="${k}" aria-pressed="${!i}">${p.name}</button>`).join('')}
      </div>
      <p class="fine" id="about">${PATTERNS.box.about}</p>
      <div class="ring"><div class="ball" id="ball"></div><span id="count" aria-hidden="true"></span></div>
      <p class="phase" id="phase" role="status">Sit comfortably</p>
      <label class="setting"><span>Length</span>
        <select id="length"><option value="1">1 minute</option><option value="3">3 minutes</option><option value="5">5 minutes</option></select></label>
      <button class="btn btn-primary" id="breathe-toggle">Start</button>
      <p class="fine">Breathe gently. Stop and breathe normally if you feel dizzy or uncomfortable.</p>
    </div>
    <div class="card ground">
      <h2 class="sec-h">5-4-3-2-1 grounding</h2>
      <p id="ground-text" role="status">A short exercise that brings attention to what is around you.</p>
      <button class="btn btn-secondary btn-sm" id="ground-next">Begin</button>
    </div>
  </div>`);

let pattern = 'box', timer = null, step = -1;
const ball = $('#ball', el);

function stop(message = 'Sit comfortably') {
  clearInterval(timer);
  timer = null;
  ball.style.transitionDuration = '.4s';
  ball.style.transform = 'scale(.55)';
  $('#phase', el).textContent = message;
  $('#count', el).textContent = '';
  $('#breathe-toggle', el).textContent = 'Start';
}

function start() {
  const { steps } = PATTERNS[pattern];
  let remaining = +$('#length', el).value * 60, i = 0, left = 0;
  const enter = () => {
    const [name, seconds, size] = steps[i];
    left = seconds;
    $('#phase', el).textContent = name;
    ball.style.transitionDuration = seconds + 's';
    ball.style.transform = `scale(${size})`;
    $('#count', el).textContent = left;
  };
  $('#breathe-toggle', el).textContent = 'Stop';
  enter();
  timer = setInterval(() => {
    remaining--;
    if (--left > 0) { $('#count', el).textContent = left; return; }
    i = (i + 1) % steps.length;
    if (i === 0 && remaining <= 0) return stop('Well done. Notice how you feel.');
    enter();
  }, 1000);
}

$('#breathe-toggle', el).addEventListener('click', () => (timer ? stop() : start()));
$$('[data-pattern]', el).forEach(b => b.addEventListener('click', () => {
  stop();
  pattern = b.dataset.pattern;
  $('#about', el).textContent = PATTERNS[pattern].about;
  $$('[data-pattern]', el).forEach(o => { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); });
}));
$('#ground-next', el).addEventListener('click', () => {
  step = step >= GROUNDING.length ? 0 : step + 1;
  const done = step === GROUNDING.length;
  $('#ground-text', el).textContent = done ? 'That is all five. Take one slow breath.' : GROUNDING[step];
  $('#ground-next', el).textContent = done ? 'Start again' : 'Next';
});

onPage('calm', null, () => stop());

document.addEventListener('eam:home', e => {
  e.detail.insertAdjacentHTML('beforeend', `<button class="card row-btn link-card" data-go="calm">${icon('self_improvement')}<span><b>Calm corner</b><small>Breathing and grounding</small></span></button>`);
});
