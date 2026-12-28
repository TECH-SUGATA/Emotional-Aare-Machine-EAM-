/* About the app, and the developer. */
import { $, icon, screen, header } from '../ui.js';
import { showCrisisHelp } from '../safety.js';

const link = (href, ic, title, sub) => `<a class="row-btn" href="${href}" target="_blank" rel="noopener">${icon(ic)}<span><b>${title}</b><small>${sub}</small></span></a>`;

const about = screen('about', `${header('About')}
  <div class="inner">
    <div class="card profile-card">
      <div class="logo big" aria-hidden="true">${icon('flare', true)}</div>
      <h2>EAM Mirror</h2>
      <p>Emotional Aware Machine. Check in with your mood, hear music that fits it, talk, write and breathe.</p>
    </div>
    <div class="card">
      <h2 class="sec-h">Good to know</h2>
      <p>EAM is a wellbeing companion, not a medical tool. It does not diagnose or treat anything.</p>
      <p>Face scanning happens on your device. The camera picture is never uploaded.</p>
      <p>AI replies and mood guesses can be wrong.</p>
    </div>
    <div class="card links">
      <button class="row-btn" data-go="privacy">${icon('shield_lock')}<span><b>Privacy</b><small>What is stored and where</small></span></button>
      <button class="row-btn" id="about-help">${icon('call')}<span><b>Crisis help</b><small>Talk to a person now</small></span></button>
    </div>
  </div>`);
$('#about-help', about).addEventListener('click', showCrisisHelp);

screen('developer', `${header('Developer')}
  <div class="inner">
    <div class="card profile-card">
      <div class="prof-av" aria-hidden="true">SN</div>
      <h2>Sugata Nayak</h2>
      <p>Full Stack Developer and AI/ML Builder. Creator of EAM.</p>
      <a class="btn btn-primary btn-sm" href="https://github.com/TECH-SUGATA" target="_blank" rel="noopener">${icon('code')}GitHub</a>
    </div>
    <div class="card links">
      ${link('https://github.com/TECH-SUGATA/Emotional-Aare-Machine-EAM-', 'folder_code', 'EAM source code', 'This app on GitHub')}
      ${link('https://github.com/TECH-SUGATA/SpaceAetherOS', 'rocket_launch', 'AetherOS', 'Space dashboard')}
      ${link('https://live-stock-market-dashboard-app.vercel.app/markets', 'monitoring', 'StockVision', 'AI-powered stock market dashboard')}
      ${link('https://aurevia-swart-mu.vercel.app/', 'potted_plant', 'Aurevia', 'AI plant therapist')}
    </div>
  </div>`);
