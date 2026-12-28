/* Small helpers shared by the screen modules. */
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const icon = (name, filled = false) => `<span class="ms${filled ? ' mf' : ''}" aria-hidden="true">${name}</span>`;

/** Grey placeholder rows while a list loads. */
export const skeleton = text => `<p class="fine" role="status">${text}</p><div class="skel" aria-hidden="true">${'<i></i>'.repeat(4)}</div>`;

/** Creates (or returns) a screen. Screens use id="page-<name>" so navigate('<name>') can show them. */
export function screen(name, html) {
  let el = document.getElementById('page-' + name);
  if (!el) {
    el = document.createElement('section');
    el.id = 'page-' + name;
    el.className = 'page page-scroll';
    el.inert = true;
    $('.app').appendChild(el);
  }
  if (html !== undefined) el.innerHTML = html;
  return el;
}

export const header = (title, back = 'home') => `
  <header class="phd">
    <button class="icon-btn" data-go="${back}" aria-label="Back">${icon('arrow_back')}</button>
    <h1 class="phd-title">${esc(title)}</h1>
    <span class="icon-spacer"></span>
  </header>`;

export const onPage = (name, enter, leave) => {
  document.addEventListener('eam:page', e => {
    if (e.detail.to === name) enter?.(e.detail);
    else if (e.detail.from === name) leave?.(e.detail);
  });
};

document.addEventListener('click', e => {
  const go = e.target.closest('[data-go]');
  if (go) window.navigate(go.dataset.go);
});
