/* Profile and settings. Also applies the saved settings when the app starts. */
import { $, $$, esc, icon, screen, header, onPage } from '../ui.js';
import { settings, saveSettings, exportData, account } from '../store.js';
import * as auth from '../auth.js';
import { syncState, syncMessage, setSync, setJournalSync } from '../sync.js';
import { showCrisisHelp } from '../safety.js';
import { API } from '../api.js';

export const THEMES = {
  aether: ['#081216', '#101c23', '#2dd4bf', '#22a9c9', '#ff5c8a'],
  nebula: ['#04060f', '#080d1a', '#00e5ff', '#bf5fff', '#ff2d78'],
  solar: ['#0f0600', '#1a0d03', '#ffb347', '#ff8a3d', '#ff6b6b'],
  forest: ['#010a06', '#06160f', '#00f5a0', '#00d4aa', '#7be35f'],
  rose: ['#0d0208', '#19060f', '#ff6fa5', '#bf5fff', '#ff2d78'],
  mono: ['#08090c', '#111318', '#e2e8f0', '#a8b4c8', '#cbd5e1'],
};
export const MUSIC_LANGS = { hindi: 'Hindi', english: 'English', bengali: 'Bengali', punjabi: 'Punjabi', tamil: 'Tamil', instrumental: 'Instrumental' };
export const CHAT_LANGS = {
  english: 'English', hinglish: 'Hinglish', hindi: 'हिन्दी Hindi', bengali: 'বাংলা Bengali', odia: 'ଓଡ଼ିଆ Odia', tamil: 'தமிழ் Tamil',
  telugu: 'తెలుగు Telugu', marathi: 'मराठी Marathi', gujarati: 'ગુજરાતી Gujarati', punjabi: 'ਪੰਜਾਬੀ Punjabi', kannada: 'ಕನ್ನಡ Kannada',
  malayalam: 'മലയാളം Malayalam', urdu: 'اردو Urdu', auto: 'Auto (match me)',
};

export function applySettings(s = settings()) {
  const [bg, bg2, cyan, violet, magenta] = THEMES[s.theme] || THEMES.aether;
  const root = document.documentElement.style;
  Object.entries({ '--bg': bg, '--bg2': bg2, '--cyan': cyan, '--violet': violet, '--magenta': magenta })
    .forEach(([k, v]) => root.setProperty(k, v));
  const teal = s.theme === 'aether';
  root.setProperty('--border', teal ? 'rgba(45,212,191,.18)' : 'rgba(255,255,255,.08)');
  root.setProperty('--border2', teal ? 'rgba(45,212,191,.3)' : 'rgba(255,255,255,.14)');
  $('meta[name="theme-color"]')?.setAttribute('content', bg);
  document.body.classList.toggle('text-large', s.textSize === 'large');
  document.body.classList.toggle('reduce-motion', !!s.reduceMotion);
}

const options = (map, value) => Object.entries(map).map(([k, v]) => `<option value="${k}"${k === value ? ' selected' : ''}>${v}</option>`).join('');
const field = (id, label, control) => `<div class="setting"><label for="${id}">${label}</label>${control}</div>`;

const el = screen('profile');

function render() {
  const s = settings();
  el.innerHTML = `${header('Profile')}
  <div class="inner">
    <div class="prof-top">
      <div class="prof-av" aria-hidden="true">${esc((s.name || 'E')[0].toUpperCase())}</div>
      <p class="prof-name">${esc(s.name || 'Friend')}</p>
      <p class="fine">${account() ? `Signed in as ${esc(account().email)}` : 'No account. Everything is stored in this browser.'}</p>
    </div>
    <div class="card">
      ${field('set-name', 'Your name', `<input id="set-name" maxlength="30" value="${esc(s.name)}" autocomplete="given-name"/>`)}
      ${field('set-chat', 'Chat language', `<select id="set-chat">${options(CHAT_LANGS, s.chatLang)}</select>`)}
      ${field('set-music', 'Music language', `<select id="set-music">${options(MUSIC_LANGS, s.musicLang)}</select>`)}
      ${field('set-size', 'Text size', `<select id="set-size">${options({ normal: 'Normal', large: 'Large' }, s.textSize)}</select>`)}
      <label class="setting switch"><span>Reduce motion</span><input type="checkbox" id="set-motion"${s.reduceMotion ? ' checked' : ''}/></label>
    </div>
    ${account() ? `<div class="card">
      <label class="setting switch"><span>Sync across devices</span><input type="checkbox" id="set-sync"${syncState().on ? ' checked' : ''}/></label>
      <label class="setting switch"><span>Also sync journal notes</span><input type="checkbox" id="set-sync-journal"${syncState().journal ? ' checked' : ''}${syncState().on ? '' : ' disabled'}/></label>
      <p class="fine" id="sync-status" role="status">${syncState().on ? esc(syncMessage()) : 'Off. Your data stays on this device.'}</p>
      <p class="fine">Synced data is stored in our database and is not end-to-end encrypted.</p>
    </div>` : ''}
    <fieldset class="card themes">
      <legend>Theme</legend>
      ${Object.entries(THEMES).map(([k, t]) => `
        <button class="tsw${k === s.theme ? ' on' : ''}" data-theme="${k}" aria-pressed="${k === s.theme}">
          <span class="tsw-orb" style="background:linear-gradient(135deg,${t[2]},${t[3]},${t[4]})"></span><span class="tsw-n">${k[0].toUpperCase() + k.slice(1)}</span>
        </button>`).join('')}
    </fieldset>
    <div class="card links" id="profile-links">
      <button class="row-btn" id="check-server">${icon('dns')}<span><b>Server status</b><small id="server-status">Tap to check chat and music</small></span></button>
      <button class="row-btn" data-go="privacy">${icon('shield_lock')}<span><b>Privacy</b><small>What is stored, and delete my data</small></span></button>
      <button class="row-btn" data-go="calm">${icon('self_improvement')}<span><b>Calm corner</b><small>Breathing and grounding</small></span></button>
      <button class="row-btn" id="crisis-help">${icon('call')}<span><b>Crisis help</b><small>Talk to a person now</small></span></button>
      <button class="row-btn" id="export">${icon('download')}<span><b>Export my data</b><small>Download as a JSON file</small></span></button>
    </div>
    <div class="card links">
      <button class="row-btn" data-go="about">${icon('info')}<span><b>About</b><small>What this app does</small></span></button>
      <button class="row-btn" data-go="developer">${icon('code')}<span><b>Developer</b><small>Who made it</small></span></button>
      ${account() ? `<button class="row-btn out" id="sign-out">${icon('logout')}<span><b>Log out</b><small>Your data stays on this device</small></span></button>`
    : auth.configured ? `<button class="row-btn" data-go="login">${icon('login')}<span><b>Log in</b><small>Or create a free account</small></span></button>` : ''}
    </div>
  </div>`;

  $('#set-name', el).addEventListener('change', e => { saveSettings({ name: e.target.value.trim() }); render(); });
  $('#set-chat', el).addEventListener('change', e => saveSettings({ chatLang: e.target.value }));
  $('#set-music', el).addEventListener('change', e => saveSettings({ musicLang: e.target.value }));
  $('#set-size', el).addEventListener('change', e => saveSettings({ textSize: e.target.value }));
  $('#set-motion', el).addEventListener('change', e => saveSettings({ reduceMotion: e.target.checked }));
  $$('[data-theme]', el).forEach(b => b.addEventListener('click', () => {
    saveSettings({ theme: b.dataset.theme });
    $$('[data-theme]', el).forEach(o => { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b); });
  }));
  $('#crisis-help', el).addEventListener('click', showCrisisHelp);
  $('#set-sync', el)?.addEventListener('change', e => { setSync(e.target.checked); render(); $('#set-sync', el).focus(); });
  $('#set-sync-journal', el)?.addEventListener('change', e => setJournalSync(e.target.checked));
  $('#sign-out', el)?.addEventListener('click', () => auth.signOut().catch(err => window.toast(auth.errorText(err))));
  $('#export', el).addEventListener('click', downloadData);
  $('#check-server', el).addEventListener('click', checkServer);
}

export function downloadData() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' }));
  a.download = `eam-mirror-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function checkServer() {
  const out = $('#server-status', el);
  out.textContent = 'Checking… a sleeping server can take a minute';
  try {
    const d = await (await fetch(`${API}/api/health`, { signal: AbortSignal.timeout(60000) })).json();
    out.textContent = `Online. Chat ${d.env.gemini ? 'set up' : 'has no key'}, music ${d.env.youtube ? 'set up' : 'has no key'}.`;
  } catch {
    out.textContent = 'Cannot reach the server. Check your internet and try again.';
  }
}

document.addEventListener('eam:settings', e => applySettings(e.detail));
document.addEventListener('eam:sync-status', () => {
  const out = $('#sync-status', el);
  if (out && syncState().on) out.textContent = syncMessage();
});
document.addEventListener('eam:synced', e => {
  if (e.detail.includes('settings')) document.dispatchEvent(new CustomEvent('eam:settings', { detail: settings() }));
  // Redraw only screens with nothing half typed on them.
  const page = $('.page.active')?.id.slice(5);
  if (['home', 'insights', 'profile'].includes(page) && !el.contains(document.activeElement)) {
    document.dispatchEvent(new CustomEvent('eam:page', { detail: { from: null, to: page } }));
  }
});
onPage('profile', render);
applySettings();
