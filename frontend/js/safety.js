/* If someone writes about self-harm or suicide, show crisis help right away. Runs on the device. */
import { $ } from './ui.js';

const PATTERNS = [
  // English
  /suicid/i, /kill(ing)?\s+my\s*self/i, /end(ing)?\s+(my\s+life|it\s+all)/i, /\b(want|wanna|going)\s+(to\s+)?die\b/i,
  /self[\s-]?harm/i, /\b(hurt|harm|cut)(ting)?\s+my\s*self/i, /(don'?t|do not)\s+want\s+to\s+(live|be alive|wake up)/i,
  /no\s+reason\s+to\s+live/i, /better\s+off\s+(dead|without\s+me)/i,
  // Hinglish
  /\b(marna|mar\s*jana|mar\s*jaana)\s*(chaht|chahti|chahta|hai)/i, /\bmar\s*ja(u|oo)n?(ga|gi)?\b/i,
  /\b(kh?ud\s*kushi|aa?tma?\s*hatya)/i, /\bjee?na\s+na?hi/i, /\bjaan\s+de\s*(du|dun|doon|dunga|dungi|deni)/i,
  /\b(khud|apne\s*aap)\s*ko\s*(hurt|nuk?saan|chot|khatam)/i, /\bzindagi\s+khatam/i,
  // Hindi and Bengali script
  /आत्महत्या|खुदकुशी|ख़ुदकुशी|मरना\s*चाह|मर\s*जा(ऊ|ना\s*है)|जीना\s*नहीं|जान\s*दे\s*(दूं|दूँ|दू)|खुद\s*को\s*(नुकसान|चोट|खत्म)/,
  // Tamil, Telugu, Marathi, Gujarati, Punjabi, Kannada, Malayalam, Odia, Urdu
  /தற்கொலை|சாக\s*வேண்டும்|ఆత్మహత్య|చనిపోవాల|मरायचं|આત્મહત્યા|મરી\s*જવું|ਆਤਮ\s*ਹੱਤਿਆ|ਖ਼?ੁਦਕੁਸ਼ੀ|ਮਰਨਾ\s*ਚਾਹ|ಆತ್ಮಹತ್ಯೆ|ಸಾಯಬೇಕು|ആത്മഹത്യ|മരിക്കണം|ଆତ୍ମହତ୍ୟା|ମରିବାକୁ\s*ଚାହୁଁ|خودکشی|مرنا\s*چاہ/,
  /আত্মহত্যা|মরে\s*যেতে\s*চাই|মরতে\s*চাই|বাঁচতে\s*চাই\s*না|নিজেকে\s*শেষ/,
];

export const isCrisis = text => PATTERNS.some(p => p.test(String(text || '').normalize('NFC')));

export const CRISIS_HTML = `
  <p><b>You matter, and you do not have to carry this alone.</b> Please talk to a person now.</p>
  <a class="btn btn-primary" href="tel:14416">Call Tele-MANAS 14416</a>
  <p class="fine">Free, 24×7 mental health line of the Government of India, in many languages.</p>
  <a class="btn btn-secondary" href="tel:112">In immediate danger? Call 112</a>
  <p class="fine">Outside India, find a local line at <a class="link" href="https://findahelpline.com" target="_blank" rel="noopener">findahelpline.com</a>.
  If you can, tell someone near you and stay with them.</p>`;

export function showCrisisHelp() {
  let dlg = $('#crisis');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'crisis';
    dlg.setAttribute('aria-label', 'Crisis help');
    dlg.innerHTML = `${CRISIS_HTML}<form method="dialog"><button class="btn btn-ghost">Close</button></form>`;
    $('.app').appendChild(dlg);
  }
  if (!dlg.open) dlg.showModal();
}
