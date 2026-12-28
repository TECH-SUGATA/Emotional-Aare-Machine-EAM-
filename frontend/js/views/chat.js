/* AI chat. Replies stream from Gemini through the backend. The conversation is kept in memory only. */
import { $, $$, esc, icon, screen, header, onPage } from '../ui.js';
import { settings, saveSettings, todayMood } from '../store.js';
import { mood } from '../moods.js';
import { request } from '../api.js';
import { isCrisis, CRISIS_HTML } from '../safety.js';
import { CHAT_LANGS } from './profile.js';
import { search as searchMusic } from './music.js';
import { micButton, stopListening } from '../voice.js';

const STARTERS = {
  english: ['How are you? I want to talk', 'Suggest songs for my mood', 'I feel stressed', 'Help me calm down'],
  hindi: ['मुझे बात करनी है', 'मेरे मूड के लिए गाना बताओ', 'मुझे तनाव हो रहा है', 'मन शांत करने में मदद करो'],
  hinglish: ['Mujhe baat karni hai', 'Mere mood ke liye gaana batao', 'Thoda stress ho raha hai', 'Mind shaant karna hai'],
  bengali: ['আমি একটু কথা বলতে চাই', 'আমার মুডের জন্য একটা গান বলো', 'আমার খুব চাপ লাগছে', 'মন শান্ত করতে সাহায্য করো'],
};
/* The language the microphone listens for. */
const SPEECH = { english: 'en-IN', hinglish: 'hi-IN', hindi: 'hi-IN', bengali: 'bn-IN', odia: 'or-IN', tamil: 'ta-IN', telugu: 'te-IN',
  marathi: 'mr-IN', gujarati: 'gu-IN', punjabi: 'pa-IN', kannada: 'kn-IN', malayalam: 'ml-IN', urdu: 'ur-IN', auto: 'en-IN' };
const HELLO = {
  english: name => `Hello${name}! I am EAM. How is your day going? You can type or speak, in the language you like.`,
  hinglish: name => `Namaste${name}! Main EAM hoon. Aaj kaisa chal raha hai? Aap type ya bol sakte ho.`,
  hindi: name => `नमस्ते${name}! मैं EAM हूँ। आज आपका दिन कैसा चल रहा है?`,
  bengali: name => `নমস্কার${name}! আমি EAM। আজ আপনার দিন কেমন যাচ্ছে?`,
};

const el = screen('chat', `
  <header class="phd">
    <button class="icon-btn" data-go="home" aria-label="Back">${icon('arrow_back')}</button>
    <h1 class="phd-title">Chat with EAM</h1>
    <button class="icon-btn" id="chat-clear" aria-label="Clear chat">${icon('delete_sweep')}</button>
  </header>
  <div class="chat-body" id="chat-body" role="log" aria-label="Conversation"></div>
  <div class="chat-foot">
    <div class="chat-emo-bar">
      <span id="chat-mood"></span>
      <label for="chat-lang">Language</label>
      <select id="chat-lang">${Object.entries(CHAT_LANGS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
    </div>
    <div class="chat-qbtns" id="chat-suggestions" aria-label="Suggested replies"></div>
    <form class="chat-input-row" id="chat-form">
      <label class="sr-only" for="chat-input">Your message</label>
      <textarea id="chat-input" rows="1" maxlength="2000" placeholder="Type or speak…"></textarea>
      <button type="button" class="mic" id="chat-mic" aria-label="Speak your message">${icon('mic')}</button>
      <button class="send-btn" id="chat-send" aria-label="Send">${icon('send', true)}</button>
    </form>
    <p class="chat-note">AI can be wrong. Not a therapist. Messages go to Google Gemini. Voice input uses your browser's speech service.</p>
  </div>`);
el.classList.remove('page-scroll');

const body = $('#chat-body', el), input = $('#chat-input', el);
let messages = [], busy = false, session = 0;

const scroll = () => { body.scrollTop = body.scrollHeight; };

function bubble(role, text = '') {
  const d = document.createElement('div');
  d.className = 'msg ' + role;
  d.innerHTML = `<div class="msg-bub"></div>`;
  d.firstChild.textContent = text;
  body.appendChild(d);
  scroll();
  return d.firstChild;
}

function suggest(list) {
  $('#chat-suggestions', el).innerHTML = list.map(t => `<button type="button" class="qbtn">${esc(t)}</button>`).join('');
}
const starters = () => suggest(STARTERS[settings().chatLang] || STARTERS.english);

/* The model marks songs as {{one|two}} and ends with replies as [[one|two]]; both become buttons, not text. */
const parts = (full, open, max) => (full.match(open)?.[1] || '').split('|').map(s => s.trim()).filter(Boolean).slice(0, max);
function splitReply(full) {
  const text = full.replace(/\{\{[^}]*(\}\}|\}?$)/g, '').replace(/\[\[[\s\S]*$/, '').replace(/[[{]$/, '')
    .replace(/\n{3,}/g, '\n\n').trim();
  return { text, list: parts(full, /\[\[([^\]]*)\]\]/, 3), songs: parts(full, /\{\{([^}]*)\}\}/, 5) };
}

/* A song is searched only when tapped, so suggestions cost nothing from the daily limit. */
function songCards(bub, songs) {
  if (!songs.length) return;
  const box = document.createElement('div');
  box.className = 'chat-songs';
  box.innerHTML = songs.map(name => {
    const [title, ...singer] = name.split(' - ');
    return `<button type="button" class="chat-song" data-song="${esc(name)}" aria-label="Play ${esc(name)}">
      ${icon('music_note', true)}<span><b>${esc(title)}</b><small>${esc(singer.join(' - ') || 'Tap to play')}</small></span>${icon('play_circle', true)}</button>`;
  }).join('');
  bub.parentElement.appendChild(box);
  scroll();
}

function playSong(name) {
  window.navigate('music');
  searchMusic(name.replace(' - ', ' '), true);
}

async function send(text) {
  text = text.trim();
  if (!text || busy) return;
  stopListening();
  busy = true;
  const mine = session;
  $('#chat-send', el).disabled = true;
  input.value = '';
  input.style.height = 'auto';
  suggest([]);
  bubble('user', text);

  if (isCrisis(text)) { // shown at once, even if the network or the AI fails
    const card = document.createElement('div');
    card.className = 'card crisis-card';
    card.setAttribute('role', 'alert');
    card.innerHTML = CRISIS_HTML;
    body.appendChild(card);
    card.scrollIntoView({ block: 'start' });
  }

  const reply = bubble('ai');
  reply.innerHTML = '<span class="typing-indicator" aria-label="Writing a reply"><span></span><span></span><span></span></span>';
  try {
    const today = todayMood();
    const res = await request('/api/chat', {
      body: {
        messages: [...messages, { role: 'user', content: text }].slice(-20),
        emotion: today ? { dominant: mood(today.mood).label, source: today.source } : null,
        language: settings().chatLang,
        stream: true,
      },
      timeout: 90000,
    });
    const reader = res.body.getReader(), decoder = new TextDecoder();
    let buffer = '', full = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data: ') || line.includes('[DONE]')) continue;
        const part = JSON.parse(line.slice(6));
        if (part.error) throw new Error('reply');
        full += part.text || '';
        const shown = splitReply(full).text;
        if (shown) { reply.textContent = shown; scroll(); }
      }
    }
    let { text: answer, list, songs } = splitReply(full);
    if (!answer && songs.length) answer = 'Yeh gaane try karo:';
    if (!answer) throw new Error('empty');
    if (isCrisis(text)) songs = [];
    if (mine !== session) return; // chat was cleared while this reply was on its way
    reply.textContent = answer;
    songCards(reply, songs);
    // keep the songs in the history, so "another like the second one" makes sense
    messages.push({ role: 'user', content: text }, { role: 'assistant', content: songs.length ? `${answer}\n{{${songs.join('|')}}}` : answer });
    list.length ? suggest(list) : starters();
  } catch (err) {
    if (mine !== session) return;
    reply.parentElement.classList.add('failed');
    reply.textContent = err.name === 'FriendlyError' || err.constructor.name === 'FriendlyError'
      ? err.message : 'I could not reply just now. Please try again.';
    const retry = document.createElement('button');
    retry.className = 'text-btn';
    retry.textContent = 'Try again';
    retry.addEventListener('click', () => {
      reply.parentElement.previousElementSibling?.matches('.msg.user') && reply.parentElement.previousElementSibling.remove();
      reply.parentElement.remove();
      send(text);
    });
    reply.appendChild(document.createElement('br'));
    reply.appendChild(retry);
    starters();
  } finally {
    busy = false;
    $('#chat-send', el).disabled = false;
    scroll();
  }
}

async function greet() {
  const name = settings().name.split(' ')[0], today = todayMood(), mine = session;
  const hello = (HELLO[settings().chatLang] || HELLO.english)(name ? ' ' + name : '');
  const first = bubble('ai', today ? '…' : hello);
  if (!today) return;
  let text = hello, songs = [];
  try {
    const res = await request('/api/chat/suggest', {
      body: { emotion: { dominant: mood(today.mood).label }, language: settings().chatLang }, timeout: 30000,
    });
    const got = splitReply((await res.json()).suggestion || '');
    text = got.text || hello;
    songs = got.text ? got.songs : [];
  } catch { /* the built-in greeting is enough */ }
  if (mine !== session) return;
  first.textContent = text;
  songCards(first, songs);
}

function clear() {
  session++;
  messages = [];
  body.textContent = '';
  starters();
  greet();
}

micButton($('#chat-mic', el), {
  lang: () => SPEECH[settings().chatLang] || 'en-IN',
  onText: text => { input.value = text.slice(0, 2000); input.dispatchEvent(new Event('input')); },
}); // the words stay in the box, so they can be checked before sending

$('#chat-form', el).addEventListener('submit', e => { e.preventDefault(); send(input.value); });
input.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(input.value); }
});
input.addEventListener('input', () => { input.style.height = 'auto'; input.style.height = Math.min(120, input.scrollHeight) + 'px'; });
$('#chat-suggestions', el).addEventListener('click', e => { const b = e.target.closest('.qbtn'); if (b) send(b.textContent); });
body.addEventListener('click', e => { const b = e.target.closest('[data-song]'); if (b) playSong(b.dataset.song); });
$('#chat-clear', el).addEventListener('click', () => { clear(); window.toast('Chat cleared'); });
$('#chat-lang', el).addEventListener('change', e => {
  stopListening();
  saveSettings({ chatLang: e.target.value });
  messages.length ? starters() : clear(); // nothing sent yet: greet again in the new language
});

onPage('chat', () => {
  const today = todayMood();
  $('#chat-mood', el).textContent = today ? `Mood: ${mood(today.mood).emoji} ${mood(today.mood).label}` : 'Mood: not set';
  $('#chat-lang', el).value = settings().chatLang;
  if (!body.children.length) { starters(); greet(); }
}, stopListening);
