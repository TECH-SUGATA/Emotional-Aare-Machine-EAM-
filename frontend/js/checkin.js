/* Optional details after a check-in, and ideas that may help. No diagnosis: these are only suggestions. */
import { icon } from './ui.js';
import { updateMood } from './store.js';

export const ENERGY = ['Low', 'Medium', 'High'];
export const REASONS = ['Work', 'Study', 'Family', 'Friends', 'Love', 'Health', 'Sleep', 'Money', 'Weather'];

const IDEAS = {
  breathe: ['calm', 'self_improvement', 'Breathe slowly', 'A short guided exercise'],
  music: ['music', 'music_note', 'Music for this mood', 'Songs picked for how you feel'],
  write: ['journal', 'edit_note', 'Write it down', 'A private note for yourself'],
  talk: ['chat', 'forum', 'Talk it out', 'Chat in your language'],
};
function ideasFor(mood, energy) {
  if (['anxious', 'angry', 'disgusted'].includes(mood)) return ['breathe', 'write', 'music'];
  if (mood === 'sad') return ['talk', 'music', 'write'];
  if (energy === 'Low') return ['breathe', 'music', 'write'];
  if (['happy', 'energetic', 'romantic', 'surprised'].includes(mood)) return ['music', 'write', 'talk'];
  return ['music', 'write', 'breathe'];
}

const chips = (group, list, on) => `<div class="mood-pick" role="group" aria-label="${group}">${list
  .map(v => `<button type="button" class="chip${on.includes(v) ? ' on' : ''}" data-value="${v}" aria-pressed="${on.includes(v)}">${v}</button>`).join('')}</div>`;

/** Draws the follow-up for one saved mood entry inside box. Every tap is saved at once. */
export function followUp(box, entry) {
  let energy = entry.energy || '';
  let why = entry.why ? entry.why.split(',') : [];
  const ideas = () => ideasFor(entry.mood, energy).map(k => IDEAS[k])
    .map(([go, ic, title, sub]) => `<button class="row-btn" data-go="${go}">${icon(ic)}<span><b>${title}</b><small>${sub}</small></span></button>`).join('');

  box.innerHTML = `
    <h2 class="sec-h">Your energy right now</h2>
    ${chips('Energy', ENERGY, [energy])}
    <h2 class="sec-h">What is behind it? <small>(optional)</small></h2>
    ${chips('Reasons', REASONS, why)}
    <h2 class="sec-h">What may help</h2>
    <div class="links" data-ideas>${ideas()}</div>`;

  box.onclick = e => {
    const chip = e.target.closest('[data-value]');
    if (!chip) return;
    const value = chip.dataset.value;
    const isEnergy = chip.parentElement.getAttribute('aria-label') === 'Energy';
    if (isEnergy) energy = energy === value ? '' : value;
    else why = why.includes(value) ? why.filter(v => v !== value) : [...why, value];
    box.querySelectorAll('[data-value]').forEach(c => {
      const on = energy === c.dataset.value || why.includes(c.dataset.value);
      c.classList.toggle('on', on);
      c.setAttribute('aria-pressed', on);
    });
    if (isEnergy) box.querySelector('[data-ideas]').innerHTML = ideas();
    updateMood(entry.ts, { energy, why: why.join(',') });
  };
}
