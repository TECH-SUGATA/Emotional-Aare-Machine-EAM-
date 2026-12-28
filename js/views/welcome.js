/* First-run onboarding: what the app does, how the camera is used, then permission. */
import { $, $$, icon, screen } from '../ui.js';
import { write, read, saveSettings, settings } from '../store.js';
import { needsLogin } from './login.js';

const orb = name => `<div class="welcome-orb">${icon(name, true)}</div>`;

const el = screen('welcome', `
  <div class="inner welcome">
    <div class="step" data-step="0">
      ${orb('flare')}
      <h1 class="splash-h1">Feel the<br/>Frequency</h1>
      <p class="onboard-p">Check in with your mood, hear music that fits it, journal and breathe. Free to use.</p>
      <p class="fine">This is a wellbeing companion. It does not diagnose or treat any health condition.</p>
      <button class="btn btn-primary" data-next>Get started</button>
    </div>

    <div class="step" data-step="1" hidden>
      ${orb('videocam')}
      <h2 class="onboard-h">How the camera is used</h2>
      <ul class="points">
        <li>${icon('phonelink_lock')}<span>Your face is read <b>on this device</b>. No photo or video is uploaded or saved.</span></li>
        <li>${icon('touch_app')}<span>The camera runs only on the Scan screen, after you press Start.</span></li>
        <li>${icon('face')}<span>It guesses your <b>expression</b>, not how you truly feel. You can always pick your mood yourself.</span></li>
        <li>${icon('cloud')}<span>Chat messages and today's mood are sent to Google Gemini, which may use them and have people review them. Chat is for ages 18+.</span></li>
      </ul>
      <p class="fine" role="status" id="cam-result"></p>
      <button class="btn btn-primary" id="allow-cam">${icon('videocam')}Allow camera</button>
      <button class="btn btn-ghost" data-next>Not now</button>
    </div>

    <div class="step" data-step="2" hidden>
      ${orb('waving_hand')}
      <h2 class="onboard-h">What should I call you?</h2>
      <label class="sr-only" for="welcome-name">Your name (optional)</label>
      <div class="input-wrap no-icon"><input id="welcome-name" maxlength="30" autocomplete="given-name" placeholder="Name (optional)"/></div>
      <button class="btn btn-primary" id="finish">Start</button>
      <p class="fine">Your moods and notes stay in this browser unless you turn on sync.</p>
    </div>
    <div class="dots" aria-hidden="true"><i class="dot active"></i><i class="dot"></i><i class="dot"></i></div>
  </div>`);

function show(n) {
  $$('.step', el).forEach(s => { s.hidden = +s.dataset.step !== n; });
  $$('.dot', el).forEach((d, i) => d.classList.toggle('active', i === n));
}
const current = () => +$('.step:not([hidden])', el).dataset.step;

$$('[data-next]', el).forEach(b => b.addEventListener('click', () => show(current() + 1)));

$('#allow-cam', el).addEventListener('click', async e => {
  const btn = e.currentTarget, out = $('#cam-result', el);
  if (btn.dataset.done) return show(2);
  btn.disabled = true;
  out.textContent = 'Waiting for your permission…';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    stream.getTracks().forEach(t => t.stop()); // permission only; the camera stays off until Scan
    out.textContent = '';
    show(2);
  } catch (err) {
    out.textContent = err?.name === 'NotAllowedError'
      ? 'Camera is blocked. You can allow it later in your browser settings, or choose your mood by hand.'
      : 'No camera found. You can choose your mood by hand.';
    btn.dataset.done = '1';
    btn.textContent = 'Continue without camera';
  }
  btn.disabled = false;
});

$('#finish', el).addEventListener('click', () => {
  saveSettings({ name: $('#welcome-name', el).value.trim() || settings().name });
  write('onboarded', true);
  window.navigate('home');
});

$('#welcome-name', el).value = settings().name;
window.navigate(needsLogin() ? 'login' : read('onboarded', false) ? 'home' : 'welcome');
