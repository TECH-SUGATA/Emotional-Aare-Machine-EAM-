/* About the app, and the developer. */
import { $, icon, screen, header } from '../ui.js';
import { showCrisisHelp } from '../safety.js';

const REPO = 'https://github.com/TECH-SUGATA/Emotional-Aare-Machine-EAM-';
const FEATURES = [
  ['face', 'Mood check-in', 'Scan your face on the device, or choose your mood yourself.'],
  ['music_note', 'Music', 'Songs for your mood, plus search for any song or singer.'],
  ['forum', 'Chat', 'Talk in Hindi, English, Hinglish or Bengali, and play the songs it suggests.'],
  ['book_2', 'Journal and charts', 'Private notes, daily streak and patterns from your check-ins.'],
  ['self_improvement', 'Calm corner', 'Breathing and grounding exercises.'],
];
const STEPS = ['Check in: tap a mood or use the scan.', 'Add your energy and what is behind it, if you like.', 'Pick what may help: music, breathing, a note or a chat.', 'Come back daily to see your patterns.'];
const FAQ = [
  ['Is it free?', 'Yes. Song search and chat use free services with daily limits, so they can pause for the day when a limit is used up.'],
  ['Is my camera picture saved?', 'No. The face is read on your device. No photo or video is uploaded or stored.'],
  ['Can the scan be wrong?', 'Yes. It guesses your expression, not how you really feel. You can always choose your mood yourself.'],
  ['Do I need an account?', 'No. An account lets you sync between devices, which stays off until you turn it on.'],
  ['Why does music stop when I leave Music?', 'YouTube requires its player to be on screen while it plays.'],
  ['Why is the first reply or search slow?', 'The free server sleeps when nobody is using it and takes up to a minute to wake.'],
  ['How do I install it?', 'Open More and tap Install, or use “Add to Home screen” in your browser menu.'],
];

const link = (href, ic, title, sub) => `<a class="row-btn" href="${href}" target="_blank" rel="noopener">${icon(ic)}<span><b>${title}</b><small>${sub}</small></span></a>`;

const about = screen('about', `${header('About')}
  <div class="inner">
    <div class="card profile-card">
      <div class="logo big" aria-hidden="true">${icon('flare', true)}</div>
      <h2>EAM Mirror</h2>
      <p>Emotional Aware Machine. A free mood companion: check in, listen, talk, write and breathe.</p>
      <button class="btn btn-primary btn-sm" id="share-app">${icon('share')}Share the app</button>
    </div>
    <div class="card">
      <h2 class="sec-h">What you can do</h2>
      <ul class="feature-list">${FEATURES.map(([ic, title, text]) => `<li>${icon(ic)}<span><b>${title}</b><small>${text}</small></span></li>`).join('')}</ul>
    </div>
    <div class="card">
      <h2 class="sec-h">How to use it</h2>
      <ol class="steps">${STEPS.map(t => `<li>${t}</li>`).join('')}</ol>
    </div>
    <div class="card faq">
      <h2 class="sec-h">Questions</h2>
      ${FAQ.map(([q, a]) => `<details><summary>${q}${icon('expand_more')}</summary><p>${a}</p></details>`).join('')}
    </div>
    <div class="card">
      <h2 class="sec-h">Good to know</h2>
      <p>EAM is a wellbeing companion, not a medical tool. It does not diagnose or treat anything.</p>
      <p>AI replies and mood guesses can be wrong.</p>
    </div>
    <div class="card links">
      <button class="row-btn" data-go="privacy">${icon('shield_lock')}<span><b>Privacy</b><small>What is stored and where</small></span></button>
      <button class="row-btn" id="about-help">${icon('call')}<span><b>Crisis help</b><small>Talk to a person now</small></span></button>
      ${link(`${REPO}/issues`, 'bug_report', 'Report a problem', 'Opens GitHub')}
      <button class="row-btn" data-go="developer">${icon('code')}<span><b>Developer</b><small>Who made this app</small></span></button>
    </div>
  </div>`);
$('#about-help', about).addEventListener('click', showCrisisHelp);
$('#share-app', about).addEventListener('click', async () => {
  const data = { title: 'EAM Mirror', text: 'A free mood companion with music, chat and journal.', url: new URL('./', location.href).href };
  try {
    if (navigator.share) return await navigator.share(data);
    await navigator.clipboard.writeText(data.url);
    window.toast('Link copied');
  } catch (err) {
    if (err.name !== 'AbortError') window.toast(data.url);
  }
});

const SKILLS = ['JavaScript', 'HTML and CSS', 'Node.js', 'Express', 'Firebase', 'Turso', 'Gemini API', 'YouTube API', 'PWA'];
screen('developer', `${header('Developer')}
  <div class="inner">
    <div class="card profile-card">
      <div class="prof-av" aria-hidden="true">SN</div>
      <h2>Sugata Nayak</h2>
      <p class="dev-role">Full Stack Developer and AI/ML Builder</p>
      <p>Creator of EAM Mirror, an app that brings mood check-ins, music and calm into one place.</p>
      <a class="btn btn-primary btn-sm" href="https://github.com/TECH-SUGATA" target="_blank" rel="noopener">${icon('code')}GitHub</a>
    </div>
    <div class="card">
      <h2 class="sec-h">Used to build this app</h2>
      <ul class="skills">${SKILLS.map(t => `<li>${t}</li>`).join('')}</ul>
    </div>
    <div class="card links">
      <h2 class="sec-h">Projects</h2>
      ${link(REPO, 'folder_code', 'EAM Mirror', 'This app on GitHub')}
      ${link('https://github.com/TECH-SUGATA/SpaceAetherOS', 'rocket_launch', 'AetherOS', 'Space dashboard')}
      ${link('https://live-stock-market-dashboard-app.vercel.app/markets', 'monitoring', 'StockVision', 'AI-powered stock market dashboard')}
      ${link('https://aurevia-swart-mu.vercel.app/', 'potted_plant', 'Aurevia', 'AI plant therapist')}
    </div>
  </div>`);
