/* Speak instead of typing, using the browser's own speech recognition. Hidden where a browser has none.
   Some browsers (such as Chrome) send the audio to their own speech service to turn it into text. */
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canListen = !!Recognition;

const PROBLEMS = {
  'not-allowed': 'The microphone is blocked. Allow it in your browser settings.',
  'service-not-allowed': 'The microphone is blocked. Allow it in your browser settings.',
  'audio-capture': 'No microphone found.',
  'no-speech': 'I did not hear anything. Try again.',
  'language-not-supported': 'Voice input is not available for this language.',
  network: 'Voice input needs internet.',
};

let active = null;
export const stopListening = () => active?.abort();

/** Makes a button listen. onText gets the words so far; onDone gets the final sentence. */
export function micButton(button, { lang, onText, onDone }) {
  if (!canListen) { button.hidden = true; return; }
  const label = button.getAttribute('aria-label');
  const listening = on => {
    button.classList.toggle('listening', on);
    button.setAttribute('aria-pressed', on);
    button.setAttribute('aria-label', on ? 'Stop listening' : label);
  };
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => {
    if (button.classList.contains('listening')) return active?.stop();
    stopListening();
    const rec = new Recognition();
    let text = '';
    rec.lang = lang();
    rec.interimResults = true;
    rec.onresult = e => {
      text = [...e.results].map(r => r[0].transcript).join(' ').trim();
      onText(text);
    };
    rec.onerror = e => { if (e.error !== 'aborted') { text = ''; window.toast(PROBLEMS[e.error] || 'Voice input did not work. Please type instead.'); } };
    rec.onend = () => {
      listening(false);
      if (active === rec) active = null;
      if (text) onDone?.(text);
    };
    try {
      rec.start();
      active = rec;
      listening(true);
    } catch {
      window.toast('Voice input did not start. Please try again.');
    }
  });
}
