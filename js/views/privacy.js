/* What is stored, what leaves the device, and delete-my-data. */
import { $, esc, icon, screen, header, onPage } from '../ui.js';
import { moods, journal, favourites, history, checkins, wipeData } from '../store.js';
import { downloadData } from './profile.js';

const el = screen('privacy');
let asking = false;

function render() {
  const stored = [
    ['Saved moods', moods().length], ['Journal notes', journal().length], ['Check-in days', checkins().length],
    ['Favourite songs', favourites().length], ['Songs in history', history().length],
  ];
  el.innerHTML = `${header('Privacy', 'profile')}
  <div class="inner privacy">
    <div class="card">
      <h2 class="sec-h">Stored in this browser</h2>
      <ul class="counts">${stored.map(([k, n]) => `<li><span>${k}</span><b>${n}</b></li>`).join('')}</ul>
      <p>Your settings and name are here too. There is no account and no database. Anyone who can use this browser can read it, and clearing browser data removes it.</p>
    </div>
    <div class="card">
      <h2 class="sec-h">What leaves your device</h2>
      <p><b>Camera:</b> nothing. Video is analysed on the device and never saved.</p>
      <p><b>Journal:</b> nothing.</p>
      <p><b>Chat:</b> your messages, chat language and today's mood go through our server to Google Gemini. On Google's free tier, Google may use this to improve its products and human reviewers may read it. Do not type private or sensitive details. Chat is for people aged 18 and over.</p>
      <p><b>Music:</b> the mood and language you choose go to our server, which searches YouTube. The YouTube player is run by Google and may set its own cookies.</p>
      <p><b>Loading the app:</b> fonts and the face model come from Google Fonts and jsDelivr, which see your IP address like any website.</p>
    </div>
    <button class="btn btn-secondary" id="privacy-export">${icon('download')}Export my data</button>
    <button class="btn btn-danger" id="wipe">${icon('delete_forever')}${asking ? 'Yes, delete everything' : 'Delete my data'}</button>
    ${asking ? '<button class="btn btn-ghost" id="wipe-cancel">Cancel</button>' : ''}
    <p class="fine" role="status">${asking ? 'This removes your moods, notes, streak, favourites, history and settings from this browser. It cannot be undone.' : 'Deleting does not reach messages already sent to Google.'}</p>
  </div>`;

  $('#privacy-export', el).addEventListener('click', downloadData);
  $('#wipe-cancel', el)?.addEventListener('click', () => { asking = false; render(); });
  $('#wipe', el).addEventListener('click', () => {
    if (!asking) { asking = true; render(); $('#wipe', el).focus(); return; }
    wipeData();
    location.reload(); // also clears the chat held in memory
  });
}

onPage('privacy', () => { asking = false; render(); });
