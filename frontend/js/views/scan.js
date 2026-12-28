/* Live expression scan (on device) and manual mood choice. */
import { $, $$, icon, screen, header, onPage } from '../ui.js';
import { addMood, streak, moods } from '../store.js';
import { followUp } from '../checkin.js';
import { MOODS, fromFace, mood, moodChips, selectChip } from '../moods.js';

const FACE_SRC = 'https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/dist/face-api.min.js';
const MODELS = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.13/model';

const el = screen('scan', `${header('Mood scan')}
  <div class="inner">
    <div class="scanner-wrap">
      <div class="scanner-orb">
        <video id="scan-video" autoplay muted playsinline aria-label="Camera preview"></video>
        <div id="scan-fallback">${icon('face')}</div>
      </div>
    </div>
    <p class="scan-status" id="scan-status" role="status">Camera is off</p>
    <button class="btn btn-primary" id="cam-toggle">${icon('videocam')}<span>Start camera</span></button>

    <div class="card result" id="result" hidden>
      <p class="fine">Your expression looks</p>
      <p class="result-name" id="result-name"></p>
      <p class="result-note" id="result-note"></p>
      <div id="result-bars"></div>
      <button class="btn btn-secondary" id="use-face">${icon('check')}<span>Save this mood</span></button>
      <p class="fine">A guess from facial expression only. You know best how you feel.</p>
    </div>

    <h2 class="sec-h">Or choose how you feel</h2>
    ${moodChips(null, 'Choose your mood')}
    <div class="card saved" id="saved" hidden role="status">
      <p id="saved-text"></p>
      <div id="follow-up"></div>
    </div>
  </div>`);

const video = $('#scan-video', el);
const status = text => { $('#scan-status', el).textContent = text; };
let stream = null, timer = null, run = 0, frames = [], current = null;

function loadScript() {
  if (window.faceapi) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = FACE_SRC;
    s.onload = resolve;
    s.onerror = () => { s.remove(); reject(new Error('face-api')); };
    document.head.appendChild(s);
  });
}
let models = null;
function loadModels() {
  models ||= loadScript()
    .then(() => Promise.all([faceapi.nets.tinyFaceDetector.loadFromUri(MODELS), faceapi.nets.faceExpressionNet.loadFromUri(MODELS)]))
    .catch(e => { models = null; throw e; });
  return models;
}

function setButton(on) {
  $('#cam-toggle', el).innerHTML = on ? `${icon('videocam_off')}<span>Stop camera</span>` : `${icon('videocam')}<span>Start camera</span>`;
  $('#scan-fallback', el).hidden = on;
}

function stop() {
  run++;
  clearTimeout(timer);
  stream?.getTracks().forEach(t => t.stop());
  stream = null;
  video.srcObject = null;
  setButton(false);
  status('Camera is off');
}

async function start() {
  const myRun = ++run;
  const btn = $('#cam-toggle', el);
  btn.disabled = true;
  status('Asking for camera permission…');
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 320, facingMode: 'user' } });
    if (myRun !== run) return s.getTracks().forEach(t => t.stop()); // left the screen meanwhile
    stream = s;
    video.srcObject = s;
    await video.play();
    setButton(true);
    status('Loading the face model (first time takes a moment)…');
    await loadModels();
    if (myRun !== run) return;
    frames = [];
    status('Looking for your face…');
    detect(myRun);
  } catch (err) {
    if (myRun !== run) return;
    stop();
    status(err.name === 'NotAllowedError' ? 'Camera is blocked. Allow it in browser settings, or choose below.'
      : err.name === 'NotFoundError' ? 'No camera found. Choose your mood below.'
        : 'The scan could not start. Check your internet, or choose your mood below.');
  } finally {
    btn.disabled = false;
  }
}

async function detect(myRun) {
  try {
    const r = await faceapi.detectSingleFace(video, new faceapi.TinyFaceDetectorOptions({ scoreThreshold: 0.35 })).withFaceExpressions();
    if (myRun !== run) return;
    if (r) {
      frames = [...frames, { ...r.expressions }].slice(-5); // average recent frames so the result does not flicker
      show();
      status('Face found. Hold still for a steady result.');
    } else {
      status('No face found. Move closer and face the light.');
    }
  } catch {
    status('Trouble reading this frame. Retrying…');
  }
  if (myRun === run) timer = setTimeout(() => detect(myRun), 600);
}

function show() {
  const avg = Object.keys(frames[0]).map(k => [fromFace(k), frames.reduce((sum, f) => sum + f[k], 0) / frames.length])
    .sort((a, b) => b[1] - a[1]);
  current = { mood: avg[0][0], confidence: avg[0][1] };
  $('#result', el).hidden = false;
  $('#result-name', el).textContent = `${mood(current.mood).emoji} ${mood(current.mood).label}`;
  const [, [second, secondScore]] = avg;
  $('#result-note', el).textContent = current.confidence < 0.5
    ? `Not very clear: it could also be ${mood(second).label.toLowerCase()}. If this is wrong, choose below.`
    : secondScore > 0.2 ? `With a little ${mood(second).label.toLowerCase()} too.` : 'A fairly clear expression.';
  $('#result-bars', el).innerHTML = avg.slice(0, 3).map(([k, v]) => `
    <div class="bar-row"><span>${mood(k).label}</span><i><b style="width:${Math.round(v * 100)}%;background:${mood(k).color}"></b></i><span>${Math.round(v * 100)}%</span></div>`).join('');
}

function save(key, source, confidence) {
  addMood(key, source, confidence);
  $('#saved', el).hidden = false;
  $('#saved-text', el).textContent = `Saved: ${MOODS[key].emoji} ${MOODS[key].label}. Check-in streak: ${streak()} ${streak() === 1 ? 'day' : 'days'}.`;
  followUp($('#follow-up', el), moods().at(-1));
  $('#saved', el).scrollIntoView({ block: 'start', behavior: 'smooth' });
}

$('#cam-toggle', el).addEventListener('click', () => (stream ? stop() : start()));
$('#use-face', el).addEventListener('click', () => current && save(current.mood, 'camera', current.confidence));
$$('.mood-pick .chip', el).forEach(b => b.addEventListener('click', () => {
  selectChip($('.mood-pick', el), b);
  save(b.dataset.mood, 'manual');
}));

onPage('scan', null, stop);
onPage('scan', () => { $('#saved', el).hidden = true; });
document.addEventListener('visibilitychange', () => { if (document.hidden && stream) stop(); });
