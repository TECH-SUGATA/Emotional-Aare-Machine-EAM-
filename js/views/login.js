/* Log in, create account and password reset. Only used when Firebase is set up in config.js. */
import { $, icon, screen } from '../ui.js';
import { read, write, account, hasGuestData } from '../store.js';
import * as auth from '../auth.js';
import { extraTiles } from '../shell.js';

const el = screen('login');
let creating = false;

const field = (id, ic, label, attrs, extra = '') => `
  <label class="field-label" for="${id}">${label}</label>
  <div class="input-wrap">${icon(ic)}<input id="${id}" ${attrs}/>${extra}</div>`;

function render(keep = {}) {
  el.innerHTML = `<div class="inner login">
    <div class="login-logo" aria-hidden="true">${icon('flare', true)}</div>
    <h1 class="login-h">${creating ? 'Create account' : 'Welcome back'}</h1>
    <p class="fine">${creating ? 'Free. Your own mood check-in space.' : 'Log in to EAM Mirror'}</p>
    <form class="card" id="login-form" novalidate>
      ${creating ? field('li-name', 'person', 'Name', 'maxlength="30" autocomplete="name" placeholder="Your name"') : ''}
      ${field('li-email', 'mail', 'Email', 'type="email" autocomplete="email" placeholder="you@example.com" required')}
      ${field('li-pass', 'lock', 'Password', `type="password" autocomplete="${creating ? 'new-password' : 'current-password'}" placeholder="${creating ? 'At least 6 characters' : 'Your password'}" required`,
    `<button type="button" class="eye" id="li-eye" aria-label="Show password" aria-pressed="false">${icon('visibility')}</button>`)}
      <div class="login-row">
        <label class="check"><input type="checkbox" id="li-remember"${keep.remember === false ? '' : ' checked'}/>Keep me signed in</label>
        ${creating ? '' : '<button type="button" class="link" id="li-forgot">Forgot password?</button>'}
      </div>
      <p class="login-msg" id="li-msg" role="alert"></p>
      <button class="btn btn-primary" id="li-submit">${creating ? 'Create account' : 'Log in'}</button>
      <p class="or"><span>or continue with</span></p>
      <button type="button" class="btn btn-secondary" id="li-google"><b class="g" aria-hidden="true">G</b>Continue with Google</button>
    </form>
    <p class="switch-mode">${creating ? 'Already have an account?' : 'New to EAM?'} <button type="button" class="link" id="li-mode">${creating ? 'Log in' : 'Create an account'}</button></p>
    <button type="button" class="btn btn-ghost" id="li-guest">Continue without an account</button>
    ${hasGuestData() ? '<p class="fine">Moods and notes already saved on this device will move into the account you log in to.</p>' : ''}
  </div>`;
  if (keep.email) $('#li-email', el).value = keep.email;
  wire();
}

const values = () => ({
  name: $('#li-name', el)?.value.trim() || '',
  email: $('#li-email', el).value.trim(),
  password: $('#li-pass', el).value,
  remember: $('#li-remember', el).checked,
});

function say(text, good = false) {
  const out = $('#li-msg', el);
  out.textContent = text;
  out.classList.toggle('good', good);
}

/* One request at a time, with the button that was pressed showing that it is working. */
let busy = false;
async function run(btn, task) {
  if (busy) return;
  busy = true;
  const label = btn.innerHTML;
  btn.setAttribute('aria-busy', 'true');
  btn.textContent = 'Please wait…';
  say('');
  try { await task(); } catch (err) { say(auth.errorText(err)); }
  btn.innerHTML = label;
  btn.removeAttribute('aria-busy');
  busy = false;
}

function wire() {
  const ready = () => auth.setRemember($('#li-remember', el).checked).catch(err => say(auth.errorText(err)));
  $('#li-remember', el).addEventListener('change', ready);
  $('#li-eye', el).addEventListener('click', e => {
    const input = $('#li-pass', el), show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    e.currentTarget.setAttribute('aria-pressed', show);
    e.currentTarget.innerHTML = icon(show ? 'visibility_off' : 'visibility');
  });
  $('#li-mode', el).addEventListener('click', () => {
    const { email, remember } = values();
    creating = !creating;
    render({ email, remember });
    $('#li-email', el).focus();
  });
  $('#login-form', el).addEventListener('submit', e => {
    e.preventDefault();
    const v = values();
    if (!v.email || !v.password) return say('Enter your email and password.');
    run($('#li-submit', el), () => (creating
      ? auth.signUp(v.name, v.email, v.password, v.remember)
      : auth.signIn(v.email, v.password, v.remember)));
  });
  $('#li-forgot', el)?.addEventListener('click', e => {
    const { email } = values();
    if (!email) { $('#li-email', el).focus(); return say('Type your email first, then tap “Forgot password?”.'); }
    run(e.currentTarget, async () => {
      await auth.resetPassword(email);
      say('If an account exists for that email, a reset link is on its way.', true);
    });
  });
  $('#li-google', el).addEventListener('click', e => run(e.currentTarget, () => auth.google($('#li-remember', el).checked)));
  $('#li-guest', el).addEventListener('click', () => {
    write('guest', true);
    window.navigate(read('onboarded', false) ? 'home' : 'welcome');
  });
}

document.addEventListener('eam:page', e => {
  if (e.detail.to !== 'login') return;
  creating = false;
  render();
  auth.setRemember(true).catch(err => say(auth.errorText(err)));
});

/** True when the login screen should come first. */
export const needsLogin = () => auth.configured && !account() && !read('guest', false);

/* ── More menu ── */
extraTiles.push(
  {
    icon: 'logout', label: 'Log out', show: () => !!account(),
    run: () => auth.signOut().catch(err => window.toast(auth.errorText(err))),
  },
  { icon: 'login', label: 'Log in', show: () => auth.configured && !account(), run: () => window.navigate('login') },
);
