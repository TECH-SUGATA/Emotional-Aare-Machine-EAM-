/* Registers the service worker and offers installation. */
import { $ } from './ui.js';

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

let prompt = null;
export const installed = () => matchMedia('(display-mode: standalone)').matches || !!navigator.standalone;

addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; });
addEventListener('appinstalled', () => { prompt = null; window.toast('EAM is installed'); });

/** Uses the browser's install prompt, or explains how to install by hand. */
export async function install() {
  if (prompt) {
    prompt.prompt();
    await prompt.userChoice;
    prompt = null;
    return;
  }
  let dlg = $('#install-help');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'install-help';
    dlg.className = 'popup';
    dlg.setAttribute('aria-label', 'How to install');
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    dlg.innerHTML = `<h2>Install EAM</h2>
      <p>${ios ? 'In Safari, tap the Share button, then <b>Add to Home Screen</b>.'
    : 'Open your browser menu, then choose <b>Install app</b> or <b>Add to Home screen</b>.'}</p>
      <form method="dialog"><button class="btn btn-primary btn-sm">OK</button></form>`;
    $('.app').appendChild(dlg);
  }
  dlg.showModal();
}
