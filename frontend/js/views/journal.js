/* Mood journal: private notes, kept on this device unless the person chooses to sync them. */
import { $, $$, esc, icon, screen, header, onPage } from '../ui.js';
import { journal, saveJournal, checkIn, todayMood } from '../store.js';
import { mood, moodChips, selectChip, fromFace } from '../moods.js';
import { isCrisis, showCrisisHelp } from '../safety.js';

const el = screen('journal', `${header('Mood journal')}
  <div class="inner">
    <form class="card" id="journal-form">
      <label class="sec-h" for="journal-text">What is on your mind?</label>
      <textarea id="journal-text" rows="4" maxlength="4000" placeholder="Yeh tumhara space hai. Freely likho…"></textarea>
      ${moodChips(null, 'Mood for this note')}
      <button class="btn btn-primary btn-sm" type="submit">${icon('save')}<span id="journal-save">Save note</span></button>
      <button class="btn btn-ghost btn-sm" type="button" id="journal-cancel" hidden>Cancel edit</button>
    </form>
    <h2 class="sec-h">Your notes</h2>
    <div id="journal-entries"></div>
  </div>`);

let picked = null, editing = null, asked = null;

function pick(key) {
  picked = key;
  selectChip($('.mood-pick', el), $(`[data-mood="${key}"]`, el));
}

function reset() {
  editing = null;
  $('#journal-form', el).reset();
  $('#journal-save', el).textContent = 'Save note';
  $('#journal-cancel', el).hidden = true;
  pick(todayMood()?.mood || null);
}

function render() {
  const list = journal();
  $('#journal-entries', el).innerHTML = list.length ? list.map(e => {
    const m = mood(e.mood || e.emotion);
    const when = new Date(e.date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    return `<article class="card entry" data-id="${e.id}">
      <div class="entry-top"><span>${when}</span><span style="color:${m.color}">${m.emoji} ${m.label}</span></div>
      <p>${esc(e.text)}</p>
      ${e.tags?.length ? `<small class="entry-tags">${esc(e.tags.join(" · "))}</small>` : ''}
      <div class="entry-actions">
        <button class="text-btn" data-edit>Edit</button>
        <button class="text-btn danger" data-delete>${asked === e.id ? 'Tap again to delete' : 'Delete'}</button>
      </div>
    </article>`;
  }).join('') : '<p class="error-box">No notes yet. Your first one will appear here.</p>';
}

$$('.mood-pick .chip', el).forEach(b => b.addEventListener('click', () => pick(b.dataset.mood)));
$('#journal-cancel', el).addEventListener('click', reset);

$('#journal-form', el).addEventListener('submit', e => {
  e.preventDefault();
  const text = $('#journal-text', el).value.trim();
  if (!text) return window.toast('Write something first.');
  const list = journal();
  const chosen = picked || 'neutral';
  const ok = saveJournal(editing
    ? list.map(x => (x.id === editing ? { ...x, text, mood: chosen } : x))
    : [{ id: Date.now(), date: new Date().toISOString(), text, mood: chosen }, ...list]);
  if (!ok) return;
  checkIn();
  reset();
  render();
  window.toast('Note saved');
  if (isCrisis(text)) showCrisisHelp();
});

$('#journal-entries', el).addEventListener('click', e => {
  const id = +e.target.closest('[data-id]')?.dataset.id;
  if (e.target.closest('[data-edit]')) {
    const entry = journal().find(x => x.id === id);
    editing = id;
    $('#journal-text', el).value = entry.text;
    pick(fromFace(entry.mood || entry.emotion || 'neutral'));
    $('#journal-save', el).textContent = 'Update note';
    $('#journal-cancel', el).hidden = false;
    $('#journal-text', el).focus();
  } else if (e.target.closest('[data-delete]')) {
    if (asked === id) {
      saveJournal(journal().filter(x => x.id !== id));
      asked = null;
      if (editing === id) reset();
      window.toast('Note deleted');
    } else {
      asked = id;
    }
    render();
  }
});

onPage('journal', () => { asked = null; if (!editing) reset(); render(); });
