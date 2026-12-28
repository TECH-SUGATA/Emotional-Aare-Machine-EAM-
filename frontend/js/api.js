/* Requests to the backend, with errors written for people. */
const RENDER = 'https://emotional-aare-machine-eam-backend.onrender.com';
/* Same address when the backend serves the app (your computer or Render). Vercel and GitHub Pages call Render. */
const sameServer = ['localhost', '127.0.0.1'].includes(location.hostname) || location.hostname.endsWith('.onrender.com');
export const API = sameServer ? '' : RENDER;

export class FriendlyError extends Error {}

const MESSAGES = {
  offline: 'You are offline. Check your internet and try again.',
  slow: 'The server took too long. Free servers sleep when idle, so please try again in a minute.',
  unreachable: 'I could not reach the server. Please try again in a moment.',
  429: 'The free daily or per-minute limit is used up. Please try again later.',
};

export async function request(path, { body, timeout = 60000 } = {}) {
  let res;
  try {
    res = await fetch(API + path, {
      method: body ? 'POST' : 'GET',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(timeout),
    });
  } catch (err) {
    throw new FriendlyError(!navigator.onLine ? MESSAGES.offline : err.name === 'TimeoutError' ? MESSAGES.slow : MESSAGES.unreachable);
  }
  if (!res.ok) throw new FriendlyError(MESSAGES[res.status] || 'The server had a problem. Please try again.');
  return res;
}

export const spinner = text => `<div class="ldr" role="status"><span class="ms ldr-spin" aria-hidden="true">refresh</span>${text}</div>`;
