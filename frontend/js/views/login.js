/* Log in, create account and password reset. Only used when Firebase is set up in config.js. */
import { $, icon, screen } from '../ui.js';
import { read, write, account, hasGuestData } from '../store.js';
import * as auth from '../auth.js';
import { accountRows } from '../shell.js';

const el = screen('login');
let creating = false;

const field = (id, ic, label, attrs, extra = '') => `
  <div class="af">${icon(ic)}<input id="${id}" placeholder=" " ${attrs}/><label for="${id}">${label}</label>${extra}</div>`;
const eye = `<button type="button" class="eye" id="li-eye" aria-label="Show password" aria-pressed="false">${icon('visibility')}</button>`;
const tab = (id, text, on) => `<button type="button" id="${id}" aria-pressed="${on}">${text}</button>`;

function render(keep = {}) {
  el.innerHTML = `<div class="auth">
    <div class="auth-hero">
      <div class="auth-logo" aria-hidden="true">${icon('flare', true)}</div>
      <p class="auth-brand">EAM Mirror</p>
      <h1 class="login-h">${creating ? 'Create account' : 'Welcome back'}</h1>
      <p class="auth-sub">${creating ? 'Free. Your own mood check-in space.' : 'Log in to continue your check-ins.'}</p>
    </div>
    <div class="auth-sheet">
      <div class="seg" role="group" aria-label="Log in or sign up">
        ${tab('li-tab-in', 'Log in', !creating)}${tab('li-tab-up', 'Sign up', creating)}
      </div>
      <form id="login-form" novalidate>
        ${creating ? field('li-name', 'person', 'Name', 'maxlength="30" autocomplete="name" enterkeyhint="next"') : ''}
        ${field('li-email', 'mail', 'Email', 'type="email" autocomplete="email" inputmode="email" autocapitalize="off" enterkeyhint="next" required')}
        ${field('li-pass', 'lock', creating ? 'Password (6 or more)' : 'Password', `type="password" autocomplete="${creating ? 'new-password' : 'current-password'}" enterkeyhint="${creating ? 'next' : 'go'}" required`, eye)}
        ${creating ? field('li-pass2', 'lock_reset', 'Confirm password', 'type="password" autocomplete="new-password" enterkeyhint="go" required') : ''}
        <div class="login-row">
          <label class="check"><input type="checkbox" id="li-remember"${keep.remember === false ? '' : ' checked'}/>Keep me signed in</label>
          ${creating ? '' : '<button type="button" class="text-link" id="li-forgot">Forgot password?</button>'}
        </div>
        <p class="login-msg" id="li-msg" role="alert"></p>
        <button class="btn btn-primary" id="li-submit">${creating ? 'Create account' : 'Log in'}</button>
        <p class="or"><span>or</span></p>
        <button type="button" class="btn btn-google" id="li-google"><b class="g" aria-hidden="true">G</b>Continue with Google</button>
      </form>
      <button type="button" class="text-link guest" id="li-guest">Continue without an account</button>
      ${hasGuestData() ? '<p class="fine">Moods and notes already saved on this device will move into the account you log in to.</p>' : ''}
    </div>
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
    const again = $('#li-pass2', el);
    if (again) again.type = input.type;
    e.currentTarget.setAttribute('aria-pressed', show);
    e.currentTarget.innerHTML = icon(show ? 'visibility_off' : 'visibility');
  });
  const switchTo = signup => {
    if (busy || creating === signup) return;
    const { email, remember } = values();
    creating = signup;
    render({ email, remember });
    $(signup ? '#li-tab-up' : '#li-tab-in', el).focus(); // not an input, so the phone keyboard stays closed
  };
  $('#li-tab-in', el).addEventListener('click', () => switchTo(false));
  $('#li-tab-up', el).addEventListener('click', () => switchTo(true));
  $('#login-form', el).addEventListener('submit', e => {
    e.preventDefault();
    const v = values();
    if (!v.email || !v.password) return say('Enter your email and password.');
    if (creating && $('#li-pass2', el).value !== v.password) return say('The two passwords do not match.');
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
accountRows.push(
  {
    icon: 'logout', label: 'Log out', sub: 'Your data stays on this device', show: () => !!account(),
    run: () => auth.signOut().catch(err => window.toast(auth.errorText(err))),
  },
  { icon: 'login', label: 'Log in', sub: 'Or create a free account', show: () => auth.configured && !account(), run: () => window.navigate('login') },
);
