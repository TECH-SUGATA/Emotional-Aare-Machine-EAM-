/* What is stored, what leaves the device, and delete-my-data. */
import { $, icon, screen, header, onPage } from '../ui.js';
import { moods, journal, favourites, history, checkins, wipeData, account, leaveAccount } from '../store.js';
import * as auth from '../auth.js';
import { deleteCloud, resume, syncState } from '../sync.js';
import { downloadData } from './profile.js';

const el = screen('privacy');
let asking = false;
let closing = false;

function render() {
  const stored = [
    ['Saved moods', moods().length], ['Journal notes', journal().length], ['Check-in days', checkins().length],
    ['Favourite songs', favourites().length], ['Songs in history', history().length],
  ];
  el.innerHTML = `${header('Privacy', 'profile')}
  <div class="inner privacy">
    <div class="card">
      <h2 class="sec-h">Stored in this browser</h2>
      ${syncState().on ? '<p><b>Sync is on:</b> a copy is also kept in our database.</p>' : ''}
      <ul class="counts">${stored.map(([k, n]) => `<li><span>${k}</span><b>${n}</b></li>`).join('')}</ul>
      <p>Your settings and name are here too. It stays on this device unless you turn on sync in Settings. Anyone who can use this browser can read it, and clearing browser data removes it.</p>
    </div>
    <div class="card">
      <h2 class="sec-h">What leaves your device</h2>
      ${auth.configured ? '<p><b>Account:</b> if you log in, Google Firebase stores your email, name and sign-in details (never a readable password). Your moods and notes are not sent to it.</p><p><b>Sync (off unless you turn it on):</b> your moods, check-ins, favourites, history and settings are saved in our Turso database, under your account. Journal notes only if you also choose that. They are not end-to-end encrypted, so whoever runs this app can read them.</p>' : ''}
      <p><b>Camera and photos:</b> nothing. They are read on the device and never saved. If you ask the scan to learn your relaxed face, only a few expression numbers are kept on this device, and “delete my data” removes them.</p>
      <p><b>Microphone:</b> only when you tap it. Your browser turns speech into text, and some browsers (such as Chrome) send the audio to their own service to do that. This app does not record or keep audio.</p>
      <p><b>Journal:</b> nothing.</p>
      <p><b>Chat:</b> your messages, chat language and today's mood go through our server to Google Gemini. On Google's free tier, Google may use this to improve its products and human reviewers may read it. Do not type private or sensitive details. Chat is for people aged 18 and over.</p>
      <p><b>Music:</b> the mood and language you choose go to our server, which searches YouTube. The YouTube player is run by Google and may set its own cookies.</p>
      <p><b>Loading the app:</b> fonts and the face model come from Google Fonts and jsDelivr, which see your IP address like any website.</p>
    </div>
    <button class="btn btn-secondary" id="privacy-export">${icon('download')}Export my data</button>
    <button class="btn btn-danger" id="wipe">${icon('delete_forever')}${asking ? 'Yes, delete everything' : 'Delete my data'}</button>
    ${asking ? '<button class="btn btn-ghost" id="wipe-cancel">Cancel</button>' : ''}
    ${account() ? `<button class="btn btn-danger" id="close-account">${icon('person_remove')}${closing ? 'Yes, delete my account' : 'Delete my account'}</button>` : ''}
    ${closing ? '<button class="btn btn-ghost" id="close-cancel">Cancel</button><p class="fine">This removes your login, this account\'s data on this device and its cloud copy. It cannot be undone.</p>' : ''}
    <p class="fine" id="privacy-msg" role="status">${asking ? `This removes your moods, notes, streak, favourites, history and settings from this browser${account() ? ' and from the cloud. Other synced devices are cleared at their next sync' : ''}. It cannot be undone.` : 'Deleting does not reach messages already sent to Google.'}</p>
  </div>`;

  $('#privacy-export', el).addEventListener('click', downloadData);
  $('#close-cancel', el)?.addEventListener('click', () => { closing = false; render(); });
  $('#close-account', el)?.addEventListener('click', async e => {
    if (!closing) { closing = true; asking = false; render(); $('#close-account', el).focus(); return; }
    e.currentTarget.disabled = true;
    try {
      await auth.deleteAccount(deleteCloud, () => { wipeData(); leaveAccount(); });
    } catch (err) {
      resume();
      closing = false;
      render();
      $('#privacy-msg', el).textContent = err.code ? auth.errorText(err) : err.message;
    }
  });
  $('#wipe-cancel', el)?.addEventListener('click', () => { asking = false; render(); });
  $('#wipe', el).addEventListener('click', async e => {
    if (!asking) { asking = true; closing = false; render(); $('#wipe', el).focus(); return; }
    if (account()) {
      const btn = e.currentTarget;
      btn.disabled = true;
      $('#privacy-msg', el).textContent = 'Deleting… a sleeping server can take a minute.';
      try {
        await deleteCloud();
      } catch (err) {
        asking = false;
        render();
        $('#privacy-msg', el).textContent = err.message;
        return;
      }
    }
    wipeData();
    location.reload(); // also clears the chat held in memory
  });
}

onPage('privacy', () => { asking = closing = false; render(); });
