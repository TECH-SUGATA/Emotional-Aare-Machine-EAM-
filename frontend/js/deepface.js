/* A stronger expression model (EfficientNet-B0 from HSEmotion, Apache-2.0) for photos.
   It runs on this device. About 30 MB is downloaded the first time, then kept. */
const ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.1/dist/';
const MODEL = new URL('../models/emotion-enet-b0.onnx', import.meta.url).href;
/* The model's classes, in order. "Contempt" has no matching mood here, so it is left out. */
const CLASSES = ['angry', null, 'disgusted', 'fearful', 'happy', 'neutral', 'sad', 'surprised'];

let session = null;

function loadRuntime() {
  if (window.ort) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = `${ORT}ort.wasm.min.js`;
    s.onload = resolve;
    s.onerror = () => { s.remove(); reject(new Error('onnxruntime')); };
    document.head.appendChild(s);
  });
}

export function loadDeep() {
  session ||= loadRuntime()
    .then(() => {
      ort.env.wasm.wasmPaths = ORT;
      ort.env.wasm.numThreads = 1;
      return ort.InferenceSession.create(MODEL);
    })
    .catch(e => { session = null; throw e; });
  return session;
}

const crop = Object.assign(document.createElement('canvas'), { width: 224, height: 224 });

/* The face box, resized to 224×224 and normalised the way the model was trained. */
function pixels(source, box, mirror) {
  const g = crop.getContext('2d', { willReadFrequently: true });
  g.save();
  g.fillStyle = '#000';
  g.fillRect(0, 0, 224, 224);
  g.translate(112, 112);
  g.scale((mirror ? -224 : 224) / box.width, 224 / box.height);
  g.drawImage(source, -(box.x + box.width / 2), -(box.y + box.height / 2));
  g.restore();
  const data = g.getImageData(0, 0, 224, 224).data;
  const out = new Float32Array(3 * 224 * 224);
  const mean = [0.485, 0.456, 0.406], spread = [0.229, 0.224, 0.225];
  for (let i = 0; i < 224 * 224; i++) {
    for (let c = 0; c < 3; c++) out[c * 224 * 224 + i] = (data[i * 4 + c] / 255 - mean[c]) / spread[c];
  }
  return out;
}

/* Scores for one face, averaged over the picture and its mirror image. */
export async function readDeep(source, box) {
  const model = await loadDeep();
  const total = Object.fromEntries(CLASSES.filter(Boolean).map(k => [k, 0]));
  for (const mirror of [false, true]) {
    const input = new ort.Tensor('float32', pixels(source, box, mirror), [1, 3, 224, 224]);
    const result = await model.run({ [model.inputNames[0]]: input });
    const raw = Array.from(result[model.outputNames[0]].data).slice(0, CLASSES.length);
    const top = Math.max(...raw);
    raw.forEach((v, i) => { if (CLASSES[i]) total[CLASSES[i]] += Math.exp(v - top); });
  }
  const sum = Object.values(total).reduce((a, b) => a + b, 0);
  return Object.fromEntries(Object.entries(total).map(([k, v]) => [k, v / sum]));
}
