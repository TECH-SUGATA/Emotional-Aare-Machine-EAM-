<div align="center">

<img src="frontend/icons/icon-192.png" alt="" width="96">

# Emotional Aware Machine

### EAM Mirror: check in, listen, talk, write and breathe

A mobile-first mood companion that reads facial expressions on your device,<br>
finds music for how you feel, and gives you a calm place to talk and reflect.

[![Live App](https://img.shields.io/badge/Live%20App-2dd4bf?style=for-the-badge&logo=vercel&logoColor=white)](https://emotional-aware-machine.vercel.app/) [![Node.js 18+](https://img.shields.io/badge/Node.js%2018+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org) [![PWA](https://img.shields.io/badge/PWA-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)](#-highlights) [![MIT License](https://img.shields.io/badge/MIT%20License-444444?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](LICENSE)

**[Open the app](https://emotional-aware-machine.vercel.app/)** &nbsp;•&nbsp; [GitHub Pages](https://tech-sugata.github.io/Emotional-Aare-Machine-EAM-/) &nbsp;•&nbsp; [Report a bug](https://github.com/TECH-SUGATA/Emotional-Aare-Machine-EAM-/issues) &nbsp;•&nbsp; [Request a feature](https://github.com/TECH-SUGATA/Emotional-Aare-Machine-EAM-/issues)

</div>

> [!IMPORTANT]
> EAM is a wellbeing companion, **not a medical tool**. It does not diagnose or treat anything.
> In India, **Tele-MANAS (14416)** offers free 24×7 mental health support. In an emergency, call **112**.

## 📱 Screenshots

<table>
<tr><td align="center" width="33%"><img src="docs/screenshots/welcome.jpg" alt="Welcome screen" width="250"><br><b>Welcome</b></td><td align="center" width="33%"><img src="docs/screenshots/home.jpg" alt="Home screen" width="250"><br><b>Home</b></td><td align="center" width="33%"><img src="docs/screenshots/scan.jpg" alt="Mood scan screen" width="250"><br><b>Mood scan</b></td></tr>
<tr><td align="center" width="33%"><img src="docs/screenshots/music.jpg" alt="Music screen" width="250"><br><b>Music</b></td><td align="center" width="33%"><img src="docs/screenshots/calm.jpg" alt="Calm corner screen" width="250"><br><b>Calm corner</b></td><td align="center" width="33%"><img src="docs/screenshots/more.jpg" alt="More menu screen" width="250"><br><b>More menu</b></td></tr>
</table>

## 📚 Contents

[Highlights](#-highlights) · [How it works](#-how-it-works) · [Tech stack](#-tech-stack) · [Quick start](#-quick-start) · [Configuration](#-configuration) · [Deploy](#-deploy) · [Project structure](#-project-structure) · [Privacy](#-privacy) · [Limits](#-limits) · [Developer](#-developer)

## ✨ Highlights

### 🎭 Mood check-in
- **Take photo:** a 3-2-1 countdown, three quick shots, then a careful reading by two models together
- **Live scan** with a reading-quality label (Clear, Fair or Unsure)
- **Read a photo** from your gallery
- **Learn my relaxed face** to adjust the live scan to you
- Choose your mood yourself at any time, with optional energy level and reasons

### 🎵 Music
- Songs by mood and language, with more on request
- **Mood journey:** a playlist that moves from how you feel towards how you want to feel
- Search any song or singer, by typing or by voice, with mood and language filters
- Play, pause, next, previous, shuffle, repeat, queue, favourites and history

### 💬 Chat
- AI chat powered by Gemini, in 13 languages with English by default
- Voice input and suggested replies
- Ask for songs and play them with one tap
- Crisis help appears if a message mentions self-harm

### 📈 Reflect and unwind
- Mood journal, daily check-in streak, weekly and monthly charts
- Simple patterns from your own check-ins
- **Share my week:** a mood card picture you can save or send
- Breathing patterns and a 5-4-3-2-1 grounding exercise

### ⚙️ Made to feel like an app
- Installable, with offline support
- Optional login (email or Google) and sync between devices
- Five themes, text size and reduced-motion settings
- Data export and delete from the Privacy screen

## 🧠 How it works

```mermaid
flowchart LR
  subgraph Device["Your device"]
    UI["EAM Mirror (PWA)"]
    FACE["Expression models"]
    STORE[("Local storage")]
  end
  subgraph Server["Express API on Render"]
    API["/api/chat · /api/music · /api/sync"]
  end
  UI --> FACE
  UI --> STORE
  UI --> API
  API --> GEMINI["Google Gemini"]
  API --> YT["YouTube Data API"]
  API -. optional .-> TURSO[("Turso database")]
  UI -. optional .-> FIREBASE["Firebase login"]
```

**Expression reading** happens in the browser. A quick model (`face-api.js`) drives the live scan. For photos it is combined with a detailed model, [HSEmotion](https://github.com/av-savchenko/face-emotion-recognition) EfficientNet-B0, run with ONNX Runtime Web. About 30 MB is downloaded the first time you take or read a photo.

> [!NOTE]
> Expression reading is a guess about a face, not about how someone feels. In a small test on 330 labelled faces, the combined reading averaged about 58–59% across seven expressions (about 50% with the quick model alone). Disgust and surprise are often missed. The mix was tuned on those same faces, so expect less in real use.

## 🛠 Tech stack

| Layer | Used |
| --- | --- |
| Frontend | HTML, CSS, vanilla JavaScript modules, Service Worker, Web Speech API |
| Face reading | face-api.js, HSEmotion (ONNX Runtime Web) |
| Backend | Node.js, Express, Helmet, rate limiting |
| AI and music | Google Gemini, YouTube Data API v3 and IFrame Player |
| Login and data | Firebase Authentication, Turso (libSQL), `localStorage` |
| Hosting | Vercel or GitHub Pages (frontend), Render (backend) |

## ⚡ Quick start

You need Node.js 18 or newer, and free API keys for [Gemini](https://aistudio.google.com) and the [YouTube Data API v3](https://console.developers.google.com).

```bash
git clone https://github.com/TECH-SUGATA/Emotional-Aare-Machine-EAM-.git
cd Emotional-Aare-Machine-EAM-/backend
npm install
cp .env.example .env     # add your keys to .env
npm start
```

Open http://localhost:3000. The camera and microphone work only on `localhost` or HTTPS.

## 🔧 Configuration

| Variable (backend) | Needed | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Chat |
| `YOUTUBE_API_KEY` | Yes | Song search and recommendations |
| `GEMINI_MODEL` | No | Use a different Gemini model |
| `ALLOWED_ORIGINS` | In production | Frontend addresses, comma separated, no trailing slash |
| `FIREBASE_PROJECT_ID` | For sync | Checks who is signed in |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | For sync | Cloud database |

> [!CAUTION]
> Never commit `.env`. The server makes only the `frontend/` folder public.

### Login with Firebase

1. In the [Firebase console](https://console.firebase.google.com), create a project.
2. Authentication → Sign-in method: enable **Email/Password** and **Google**.
3. Authentication → Settings → Authorised domains: add `tech-sugata.github.io` (and your backend domain if you open the app there).
4. Project settings → Your apps → add a **Web app**, then copy `apiKey`, `authDomain`, `projectId` and `appId` into `frontend/js/config.js` and commit.

The web config is meant to be public. Never commit a service account key.

### Sync with Turso

Needs login set up first.

1. At [turso.tech](https://turso.tech), create a database and a database token.
2. On your backend host (Render → Environment), set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` and `FIREBASE_PROJECT_ID`, then redeploy. The table is created automatically.
3. In the app: log in → Settings → **Sync across devices**.

Keep the Turso token on the server only. `/api/health` shows `sync: true` when the settings are present.

## 🚀 Deploy


### Backend on Render
1. New → **Web Service** → connect this repository (or open your existing service → Settings).
2. **Root Directory:** `backend` · **Build:** `npm install` · **Start:** `npm start` · free plan.
3. Environment: `GEMINI_API_KEY`, `YOUTUBE_API_KEY`, `ALLOWED_ORIGINS` (your frontend addresses, comma separated, no trailing slash). For login sync also `FIREBASE_PROJECT_ID`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`.
4. Open `/api/health` on your Render address to check it.

### Frontend on Vercel
1. Add New → **Project** → import this repository.
2. **Root Directory:** `frontend` · **Framework Preset:** Other · no build command.
3. Deploy, then add the Vercel address to `ALLOWED_ORIGINS` on Render and to Firebase's authorised domains.

If your Render address differs, change it in `frontend/js/api.js`.

GitHub Pages also still works from the root of `main`.

If you add a new frontend file, list it in `frontend/sw.js`.

## 📂 Project structure

```text
├── backend/                Express API (Render)
│   ├── server.js           Server; also serves frontend/ locally
│   ├── chat.js             /api/chat
│   ├── music.js            /api/music
│   ├── sync.js             /api/sync (Turso)
│   └── .env.example
├── frontend/               The app (Vercel or GitHub Pages)
│   ├── index.html, styles.css, offline.html
│   ├── manifest.webmanifest, sw.js, icons/
│   ├── models/             Detailed expression model and its licence
│   └── js/
│       ├── deepface.js     Photo reading
│       ├── recommend.js    Mood songs and journeys
│       ├── card.js         Weekly mood card
│       ├── config.js       Firebase web config (empty = no login)
│       └── views/          One file per screen
├── docs/screenshots/       Pictures used here
├── index.html, sw.js       Keep the old GitHub Pages link working
└── render.yaml             Render settings
```

## 🔒 Privacy

- Camera video and photos are read on the device and never uploaded or saved.
- **Learn my relaxed face** keeps a few expression numbers on the device.
- Voice input uses your browser's speech service, which may send audio to the browser maker.
- Moods, journal, favourites, history and settings stay in the browser (`localStorage`), kept separately for each account.
- With login turned on, Firebase stores the email, name and sign-in details. It does not receive moods or notes.
- With sync turned on by the user, moods, check-ins, favourites, history and settings (and journal notes, if chosen) are stored in your Turso database. They are not end-to-end encrypted. **Delete my data** removes the cloud copy too.
- Chat messages and today's mood go to Google Gemini. On the free tier Google may use them and human reviewers may read them, and users must be 18 or older. Check the [current terms](https://ai.google.dev/gemini-api/terms), including the rules for the UK and Europe, before sharing your app.
- Music searches go to YouTube. Fonts and the face model load from Google Fonts and jsDelivr.

## ⏳ Limits

- The free YouTube API tier allows about 100 searches a day. A new song list or journey can use up to 3. Results are cached.
- Free backend hosts sleep when idle, so the first request can take a minute.
- Music pauses when you leave the Music screen, because YouTube's player must stay visible.
- AI replies, expression readings and the crisis phrase check can all be wrong.

## 👨‍💻 Developer

<div align="center">

**Sugata Nayak**<br>
Full Stack Developer and AI/ML Builder

[![TECH-SUGATA](https://img.shields.io/badge/TECH-SUGATA-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/TECH-SUGATA)

[AetherOS](https://github.com/TECH-SUGATA/SpaceAetherOS) · [StockVision](https://live-stock-market-dashboard-app.vercel.app/markets) · [Aurevia](https://aurevia-swart-mu.vercel.app/)

If this project helped you, **⭐ star it**, fork it or share it.

</div>

## 📄 License

The code is released under the [MIT License](LICENSE). The detailed expression model is [Apache-2.0](frontend/models/LICENSE-emotion-model.txt); it was trained on the AffectNet research dataset, so check that dataset's terms before any commercial use.
