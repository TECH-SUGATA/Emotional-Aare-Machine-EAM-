/* Offline notice, focus handling on screen changes, and keyboard support for older controls. */
import { $ } from './ui.js';

const bar = $('#offline-bar');
const update = () => { bar.hidden = navigator.onLine; };
addEventListener('online', update);
addEventListener('offline', update);
update();

/* Move focus to the new screen's title so screen readers announce it. */
document.addEventListener('eam:page', e => {
  const title = $('#page-' + e.detail.to + ' h1, #page-' + e.detail.to + ' h2, #page-' + e.detail.to + ' .phd-title');
  if (!title) return;
  title.tabIndex = -1;
  title.classList.add('page-title-focus');
  setTimeout(() => title.focus({ preventScroll: true }), 50);
});

document.addEventListener('eam:storage-error', () => window.toast('Could not save. Browser storage is full or blocked.'));
