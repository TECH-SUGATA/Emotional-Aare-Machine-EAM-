/* Registers the service worker and offers installation when the browser allows it. */
import { $, icon, onPage } from './ui.js';

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

let prompt = null;
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);

function addRow() {
  const list = $('#profile-links');
  if (!list || installed() || $('#install-row')) return;
  if (prompt) {
    list.insertAdjacentHTML('afterbegin', `<button class="row-btn" id="install-row">${icon('install_mobile')}<span><b>Install app</b><small>Add EAM to your home screen</small></span></button>`);
    $('#install-row').addEventListener('click', async () => {
      prompt.prompt();
      await prompt.userChoice;
      prompt = null;
      $('#install-row')?.remove();
    });
  } else if (isIos) {
    list.insertAdjacentHTML('afterbegin', `<p class="row-btn" id="install-row">${icon('ios_share')}<span><b>Install on iPhone or iPad</b><small>In Safari, tap Share, then Add to Home Screen</small></span></p>`);
  }
}

addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; addRow(); });
addEventListener('appinstalled', () => { prompt = null; $('#install-row')?.remove(); });
onPage('profile', addRow);
