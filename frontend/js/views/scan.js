/* Live expression scan (on device) and manual mood choice. */
import { $, $$, icon, screen, header, onPage } from '../ui.js';
import { addMood, streak, moods, read, write } from '../store.js';
import { followUp } from '../checkin.js';
import { loadDeep, readDeep } from '../deepface.js';
import { MOODS, fromFace, mood, moodChips, selectChip } from '../moods.js';

const FACE_SRC = 'https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/dist/face-api.min.js';
const MODELS = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.13/model';

const el = screen('scan', `${header('Mood scan')}
  <div class="inner">
    <div class="scanner-wrap">
      <div class="scanner-orb">
        <video id="scan-video" autoplay muted playsinline aria-label="Camera preview"></video>
        <img id="scan-photo" alt="Your chosen photo" hidden/>
        <div id="scan-fallback">${icon('face')}</div>
      </div>
    </div>
    <p class="scan-status" id="scan-status" role="status">Camera is off</p>
    <div class="scan-progress" id="scan-progress" aria-hidden="true" hidden><i></i></div>
    <button class="btn btn-primary" id="snap">${icon('camera')}<span>Take photo</span></button>
    <button class="btn btn-secondary" id="cam-toggle">${icon('videocam')}<span>Start camera</span></button>
    <button class="btn btn-secondary" id="photo-pick">${icon('image')}<span>Read a photo</span></button>
    <input type="file" id="photo-file" accept="image/*" hidden/>
    <p class="fine">For the best result: face the light, look straight, and keep your whole face in the circle. Take photo gives the most careful reading. Photos stay on this device.</p>

    <div class="card result" id="result" hidden>
      <p class="fine">Your expression looks</p>
      <p class="result-name" id="result-name"></p>
      <p class="quality" id="quality"></p>
      <p class="result-note" id="result-note"></p>
      <div id="result-bars"></div>
      <button class="btn btn-secondary" id="use-face">${icon('check')}<span>Save this mood</span></button>
      <p class="fine">A guess from facial expression only. You know best how you feel.</p>
    </div>

    <div class="card calib">
      <h2 class="sec-h">Make it fit your face</h2>
      <p id="calib-text"></p>
      <button class="btn btn-secondary btn-sm" id="calib-start">${icon('tune')}<span>Learn my relaxed face</span></button>
      <button class="btn btn-ghost btn-sm" id="calib-reset" hidden>Forget it</button>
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
let learning = null; // frames being collected for the relaxed face
let taking = false; // the countdown for "Take photo" is running
const NEEDED = 15;

/* A face turned far to one side reads badly. The nose should sit roughly between the eyes. */
function facingCamera(landmarks) {
  const mid = points => points.reduce((sum, p) => sum + p.x, 0) / points.length;
  const left = mid(landmarks.getLeftEye()), right = mid(landmarks.getRightEye());
  const at = (landmarks.getNose()[3].x - left) / (right - left);
  return at > 0.28 && at < 0.72;
}

/* Average each expression, leaving out the odd frames at both ends. */
function steady(list) {
  return Object.fromEntries(Object.keys(list[0]).map(k => {
    const values = list.map(f => f[k]).sort((a, b) => a - b);
    const cut = Math.floor(values.length * 0.15);
    const kept = values.slice(cut, values.length - cut);
    return [k, kept.reduce((a, b) => a + b, 0) / kept.length];
  }));
}

/* Some faces look a little sad or angry when relaxed. Take that resting amount away. */
function personal(scores) {
  const base = read('face', null);
  if (!base) return scores;
  const out = Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, k === 'neutral' ? Math.max(v, 0.05) : Math.max(0, v - (base[k] || 0))]));
  const total = Object.values(out).reduce((a, b) => a + b, 0);
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v / total]));
}

function progress(done) {
  const bar = $('#scan-progress', el);
  bar.hidden = done === null;
  if (done !== null) bar.firstElementChild.style.width = `${Math.round(done * 100)}%`;
}

function drawCalibration() {
  const has = !!read('face', null);
  $('#calib-text', el).textContent = has
    ? 'The live camera scan is adjusted to your relaxed face.'
    : 'Everyone’s resting face is different. Show a relaxed face for a few seconds and scans will adjust to you. Only numbers are saved, on this device.';
  $('#calib-start span:last-child', el).textContent = has ? 'Learn it again' : 'Learn my relaxed face';
  $('#calib-reset', el).hidden = !has;
}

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
/* Face landmarks line the face up before the expression is read, which makes the reading much steadier.
   Photos use a slower, more careful face finder than the live camera. */
const loaded = {};
function loadModels(finder = 'tinyFaceDetector') {
  loaded[finder] ||= loadScript()
    .then(() => Promise.all([finder, 'faceLandmark68Net', 'faceExpressionNet'].map(n => faceapi.nets[n].isLoaded || faceapi.nets[n].loadFromUri(MODELS))))
    .catch(e => { delete loaded[finder]; throw e; });
  return loaded[finder];
}

/* Average brightness of the picture, 0 to 255. */
const probe = Object.assign(document.createElement('canvas'), { width: 32, height: 32 });
function brightness(source) {
  const ctx = probe.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, 32, 32);
  const d = ctx.getImageData(0, 0, 32, 32).data;
  let sum = 0;
  for (let i = 0; i < d.length; i += 4) sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  return sum / (d.length / 4);
}

function setButton(on) {
  $('#cam-toggle', el).innerHTML = on ? `${icon('videocam_off')}<span>Stop camera</span>` : `${icon('videocam')}<span>Start camera</span>`;
  $('#scan-fallback', el).hidden = on;
}

function clearPhoto() {
  const img = $('#scan-photo', el);
  if (img.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
  img.removeAttribute('src');
  img.hidden = true;
}

function stop() {
  run++;
  clearTimeout(timer);
  stream?.getTracks().forEach(t => t.stop());
  stream = null;
  video.srcObject = null;
  learning = null;
  taking = false;
  progress(null);
  setButton(false);
  status('Camera is off');
}

async function start() {
  const myRun = ++run;
  clearPhoto();
  $('#result', el).hidden = true;
  const btn = $('#cam-toggle', el);
  btn.disabled = true;
  status('Asking for camera permission…');
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 640 }, facingMode: 'user' } });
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
    const r = await faceapi.detectSingleFace(video, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.45 }))
      .withFaceLandmarks().withFaceExpressions();
    if (myRun !== run) return;
    if (taking) { /* the countdown owns the status line */ }
    else if (!r) {
      status(brightness(video) < 55 ? 'It is too dark. Turn towards a light.' : 'No face found. Look straight at the camera.');
    } else if (r.detection.box.width < video.videoWidth * 0.14) {
      status('Move a little closer.');
    } else if (!facingCamera(r.landmarks)) {
      status('Look straight at the camera.');
    } else if (learning) {
      learning.push({ ...r.expressions });
      progress(learning.length / NEEDED);
      status('Keep a relaxed, natural face…');
      if (learning.length >= NEEDED) {
        write('face', steady(learning));
        learning = null;
        frames = [];
        progress(null);
        drawCalibration();
        window.toast('Learned your relaxed face');
      }
    } else {
      frames = [...frames, { ...r.expressions }].slice(-NEEDED); // recent frames only, so it follows changes
      progress(frames.length < NEEDED ? frames.length / NEEDED : null);
      if (frames.length < 5) status(`Reading your expression… ${frames.length} of 5`);
      else {
        show(personal(steady(frames)));
        status(brightness(video) < 55 ? 'Face found. More light would help.'
          : frames.length < NEEDED ? 'Getting clearer. Hold still.' : 'Reading is steady.');
      }
    }
  } catch {
    if (!taking) status('Trouble reading this frame. Retrying…');
  }
  if (myRun === run) timer = setTimeout(() => detect(myRun), 150);
}

function show(scores) {
  const avg = Object.entries(scores).map(([k, v]) => [fromFace(k), v]).sort((a, b) => b[1] - a[1]);
  current = { mood: avg[0][0], confidence: avg[0][1] };
  $('#result', el).hidden = false;
  $('#result-name', el).textContent = `${mood(current.mood).emoji} ${mood(current.mood).label}`;
  const [, [second, secondScore]] = avg;
  $('#result-note', el).textContent = current.confidence < 0.5
    ? `Not very clear: it could also be ${mood(second).label.toLowerCase()}. If this is wrong, choose below.`
    : secondScore > 0.2 ? `With a little ${mood(second).label.toLowerCase()} too.` : 'A fairly clear expression.';
  const lead = current.confidence - secondScore;
  const quality = current.confidence >= 0.7 && lead >= 0.4 ? 'Clear reading' : lead >= 0.2 ? 'Fair reading' : 'Unsure reading';
  $('#quality', el).textContent = quality;
  $('#quality', el).dataset.level = quality.split(' ')[0].toLowerCase();
  $('#result-bars', el).innerHTML = avg.slice(0, 3).map(([k, v]) => `
    <div class="bar-row"><span>${mood(k).label}</span><i><b style="width:${Math.round(v * 100)}%;background:${mood(k).color}"></b></i><span>${Math.round(v * 100)}%</span></div>`).join('');
}

/* A copy no larger than 1024 pixels, so big phone pictures are quick to read. */
function toCanvas(source, width, height, margin = 0) {
  const k = Math.min(1, 1024 / (Math.max(width, height) * (1 + 2 * margin)));
  const c = Object.assign(document.createElement('canvas'), { width: width * k * (1 + 2 * margin), height: height * k * (1 + 2 * margin) });
  const g = c.getContext('2d');
  g.fillStyle = '#777';
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(source, width * k * margin, height * k * margin, width * k, height * k);
  return c;
}

/* The biggest face in a picture. A very close face is missed unless there is space around it. */
async function findFace(picture) {
  for (const margin of [0, 0.8]) {
    const canvas = toCanvas(picture, picture.width, picture.height, margin);
    const faces = await faceapi.detectAllFaces(canvas, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.4 })).withFaceLandmarks().withFaceExpressions();
    const area = f => f.detection.box.width * f.detection.box.height;
    if (faces.length) return { canvas, count: faces.length, face: faces.sort((a, b) => area(b) - area(a))[0] };
  }
  return null;
}

/* Careful reading of one or more still pictures of the same moment. */
async function analyse(pictures, myRun) {
  status('Reading your expression… The first time downloads about 30 MB.');
  const [sharp] = await Promise.all([loadDeep().then(() => true, () => false), loadModels('ssdMobilenetv1')]);
  const readings = [];
  let count = 0;
  for (const picture of pictures) {
    const found = await findFace(picture);
    if (myRun !== run) return;
    if (!found) continue;
    count = Math.max(count, found.count);
    const deep = sharp ? await readDeep(found.canvas, found.face.detection.box).catch(() => null) : null;
    /* The two models make different mistakes, so a mix reads better than either one alone. */
    const quick = { ...found.face.expressions };
    const scores = deep ? Object.fromEntries(Object.keys(quick).map(k => [k, 0.65 * deep[k] + 0.35 * quick[k]])) : quick;
    readings.push({ scores, deep: !!deep });
    if (myRun !== run) return;
  }
  if (!readings.length) return status('No face found. Face the light, look straight, and try again.');
  const best = readings.some(r => r.deep) ? readings.filter(r => r.deep) : readings;
  show(steady(best.map(r => r.scores)));
  status((count > 1 ? 'Several faces found, showing the biggest. ' : '')
    + (best[0].deep ? 'Read with the detailed model.' : 'Read with the quick model. Check your internet for the detailed one.'));
}

function showPicture(src, mirrored) {
  const img = $('#scan-photo', el);
  img.src = src;
  img.classList.toggle('mirrored', mirrored);
  img.hidden = false;
  $('#scan-fallback', el).hidden = true;
  return img;
}

async function readPhoto(file) {
  stop();
  clearPhoto();
  const myRun = run;
  $('#result', el).hidden = true;
  $('#saved', el).hidden = true;
  try {
    const img = showPicture(URL.createObjectURL(file), false);
    await img.decode();
    await analyse([toCanvas(img, img.naturalWidth, img.naturalHeight)], myRun);
  } catch {
    if (myRun !== run) return;
    clearPhoto();
    $('#scan-fallback', el).hidden = false;
    status('That photo could not be read. Try another one.');
  }
}

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

/* Count down, take three quick pictures, then study them. */
async function takePhoto() {
  const btn = $('#snap', el);
  btn.disabled = true;
  $('#saved', el).hidden = true;
  try {
    if (!stream) await start();
    if (!stream) return;
    let myRun = run;
    taking = true;
    learning = null;
    progress(null);
    $('#result', el).hidden = true;
    loadDeep().catch(() => {}); // start downloading during the countdown
    $('.scanner-wrap', el).scrollIntoView({ block: 'start', behavior: 'smooth' });
    for (const n of [3, 2, 1]) {
      status(`Look at the camera… ${n}`);
      await wait(800);
      if (myRun !== run) return;
    }
    const pictures = [];
    for (let i = 0; i < 3; i++) {
      pictures.push(toCanvas(video, video.videoWidth, video.videoHeight));
      await wait(200);
      if (myRun !== run) return;
    }
    stop();
    myRun = run;
    showPicture(pictures[1].toDataURL('image/jpeg', 0.9), true);
    await analyse(pictures, myRun);
  } catch {
    status('The photo could not be read. Try again.');
  } finally {
    btn.disabled = false;
  }
}

function save(key, source, confidence) {
  addMood(key, source, confidence);
  $('#saved', el).hidden = false;
  $('#saved-text', el).textContent = `Saved: ${MOODS[key].emoji} ${MOODS[key].label}. Check-in streak: ${streak()} ${streak() === 1 ? 'day' : 'days'}.`;
  followUp($('#follow-up', el), moods().at(-1));
  $('#saved', el).scrollIntoView({ block: 'start', behavior: 'smooth' });
}

$('#cam-toggle', el).addEventListener('click', () => (stream ? stop() : start()));
$('#snap', el).addEventListener('click', takePhoto);
$('#photo-pick', el).addEventListener('click', () => $('#photo-file', el).click());
$('#photo-file', el).addEventListener('change', e => {
  const [file] = e.target.files;
  e.target.value = ''; // the same photo can be chosen again
  if (file) readPhoto(file);
});
$('#calib-start', el).addEventListener('click', async () => {
  if (!stream) await start();
  if (!stream) return;
  learning = [];
  $('#result', el).hidden = true;
  $('.scanner-wrap', el).scrollIntoView({ block: 'start', behavior: 'smooth' });
});
$('#calib-reset', el).addEventListener('click', () => { write('face', null); drawCalibration(); window.toast('Forgotten'); });
drawCalibration();
$('#use-face', el).addEventListener('click', () => current && save(current.mood, 'camera', current.confidence));
$$('.mood-pick .chip', el).forEach(b => b.addEventListener('click', () => {
  selectChip($('.mood-pick', el), b);
  save(b.dataset.mood, 'manual');
}));

onPage('scan', null, () => { stop(); clearPhoto(); $('#scan-fallback', el).hidden = false; $('#result', el).hidden = true; });
onPage('scan', () => { $('#saved', el).hidden = true; drawCalibration(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && stream) stop(); });
