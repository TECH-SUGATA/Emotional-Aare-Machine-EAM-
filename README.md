<a id="top"></a>

<div align="center">

<a href="https://emotional-aware-machine.vercel.app/"><img src="docs/banner.png" alt="EAM Mirror, the Emotional Aware Machine: mood scan, music, chat, journal and calm" width="100%"></a>

<br>

<a href="https://emotional-aware-machine.vercel.app/"><img src="https://img.shields.io/badge/Open%20the%20app-14b8a6?style=for-the-badge&logo=vercel&logoColor=white" alt="Open the app"></a> <a href="https://github.com/TECH-SUGATA/Emotional-Aare-Machine-EAM-/issues"><img src="https://img.shields.io/badge/Report%20a%20bug-e5484d?style=for-the-badge&logo=github&logoColor=white" alt="Report a bug"></a> <a href="https://github.com/TECH-SUGATA/Emotional-Aare-Machine-EAM-/issues"><img src="https://img.shields.io/badge/Request%20a%20feature-7c3aed?style=for-the-badge&logo=github&logoColor=white" alt="Request a feature"></a>

<img src="https://img.shields.io/badge/JavaScript-c9a800?style=flat-square&logo=javascript&logoColor=white" alt="JavaScript"> <img src="https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js"> <img src="https://img.shields.io/badge/Express-222222?style=flat-square&logo=express&logoColor=white" alt="Express"> <img src="https://img.shields.io/badge/Gemini-4285F4?style=flat-square&logo=googlegemini&logoColor=white" alt="Gemini"> <img src="https://img.shields.io/badge/YouTube-FF0000?style=flat-square&logo=youtube&logoColor=white" alt="YouTube"> <img src="https://img.shields.io/badge/Firebase-DD2C00?style=flat-square&logo=firebase&logoColor=white" alt="Firebase"> <img src="https://img.shields.io/badge/Turso-0b7a63?style=flat-square&logo=turso&logoColor=white" alt="Turso"> <img src="https://img.shields.io/badge/ONNX-005CED?style=flat-square&logo=onnx&logoColor=white" alt="ONNX"> <img src="https://img.shields.io/badge/PWA-5A0FC8?style=flat-square&logo=pwa&logoColor=white" alt="PWA"> <img src="https://img.shields.io/badge/MIT_License-555555?style=flat-square&logo=opensourceinitiative&logoColor=white" alt="MIT License">

**[Features](#-features)** · **[Screenshots](#-screenshots)** · **[How it works](#-how-it-works)** · **[Get started](#-quick-start)** · **[API](#-api)** · **[Help](#-troubleshooting)** · **[Developer](#-developer)**

</div>

> [!IMPORTANT]
> EAM is a wellbeing companion, **not a medical tool**. It does not diagnose or treat anything.
> In India, **Tele-MANAS (14416)** offers free 24×7 mental health support. In an emergency, call **112**.

## 🌟 Overview

Most mood apps stop at recording how you feel. **EAM Mirror** also helps you do something with it: check in by face or by tap, then hear music that fits, talk it through, write it down or slow your breathing.

| 📱 Mobile first | 🔐 Private by design | 🆓 Free to run | 🇮🇳 Speaks your language |
| :---: | :---: | :---: | :---: |
| Installs like an app and opens offline | Faces are read on your device | Built on free tiers | 13 chat languages |

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

### 🎭 Mood check-in

- **Take photo** with a 3-2-1 countdown
- Live scan with reading quality
- Read a photo from your gallery
- Learns your relaxed face (live scan)
- Manual choice, energy and reasons

</td>
<td width="50%" valign="top">

### 🎵 Music

- Songs by mood and language
- **Mood journey** towards how you want to feel
- Voice and text search with filters
- Queue, shuffle, repeat
- Favourites and history

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 💬 Chat

- Gemini-powered replies
- Voice input and suggested replies
- Song suggestions you can play
- Crisis help when self-harm is mentioned

</td>
<td width="50%" valign="top">

### 📈 Reflect and unwind

- Mood journal and daily streak
- Weekly and monthly charts
- **Share my week** mood card
- Breathing and 5-4-3-2-1 grounding

</td>
</tr>
</table>

**Also included:** optional login and sync, five themes, text size and reduced motion, data export and delete.

<p align="right"><a href="#top">Back to top ↑</a></p>

## 📱 Screenshots

<table>
<tr><td align="center" width="33%"><img src="docs/screenshots/welcome.jpg" alt="Welcome screen" width="250"><br><b>Welcome</b></td><td align="center" width="33%"><img src="docs/screenshots/home.jpg" alt="Home screen" width="250"><br><b>Home</b></td><td align="center" width="33%"><img src="docs/screenshots/scan.jpg" alt="Mood scan screen" width="250"><br><b>Mood scan</b></td></tr>
<tr><td align="center" width="33%"><img src="docs/screenshots/music.jpg" alt="Music screen" width="250"><br><b>Music</b></td><td align="center" width="33%"><img src="docs/screenshots/calm.jpg" alt="Calm corner screen" width="250"><br><b>Calm corner</b></td><td align="center" width="33%"><img src="docs/screenshots/more.jpg" alt="More menu screen" width="250"><br><b>More menu</b></td></tr>
</table>

<p align="right"><a href="#top">Back to top ↑</a></p>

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

<p align="right"><a href="#top">Back to top ↑</a></p>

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

<details>
<summary><b>🔑 Turn on login with Firebase (optional)</b></summary>
<br>

1. In the [Firebase console](https://console.firebase.google.com), create a project.
2. Authentication → Sign-in method: enable **Email/Password** and **Google**.
3. Authentication → Settings → Authorised domains: add `tech-sugata.github.io` (and your backend domain if you open the app there).
4. Project settings → Your apps → add a **Web app**, then copy `apiKey`, `authDomain`, `projectId` and `appId` into `frontend/js/config.js` and commit.

The web config is meant to be public. Never commit a service account key.

</details>

<details>
<summary><b>☁️ Turn on sync with Turso (optional)</b></summary>
<br>

Needs login set up first.

1. At [turso.tech](https://turso.tech), create a database and a database token.
2. On your backend host (Render → Environment), set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` and `FIREBASE_PROJECT_ID`, then redeploy. The table is created automatically.
3. In the app: log in → Settings → **Sync across devices**.

Keep the Turso token on the server only. `/api/health` shows `sync: true` when the settings are present.

</details>

## 🚀 Deploy

<details>
<summary><b>Backend on Render</b></summary>
<br>

1. New → **Web Service** → connect this repository (or open your existing service → Settings).
2. **Root Directory:** `backend` · **Build:** `npm install` · **Start:** `npm start` · free plan.
3. Environment: `GEMINI_API_KEY`, `YOUTUBE_API_KEY`, `ALLOWED_ORIGINS` (your frontend addresses, comma separated, no trailing slash). For login sync also `FIREBASE_PROJECT_ID`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`.
4. Open `/api/health` on your Render address to check it.

</details>

<details>
<summary><b>Frontend on Vercel</b></summary>
<br>

1. Add New → **Project** → import this repository.
2. **Root Directory:** `frontend` · **Framework Preset:** Other · no build command.
3. Deploy, then add the Vercel address to `ALLOWED_ORIGINS` on Render and to Firebase's authorised domains.

If your Render address differs, change it in `frontend/js/api.js`.

GitHub Pages also still works from the root of `main`.

If you add a new frontend file, list it in `frontend/sw.js`.

</details>

## 🔌 API

| Method | Path | What it does |
| --- | --- | --- |
| `GET` | `/api/health` | Shows which services are set up |
| `POST` | `/api/chat` | Chat reply, streamed |
| `POST` | `/api/chat/suggest` | A short suggestion for a mood |
| `GET` | `/api/music/recommend?emotion=&language=&page=&short=` | Songs for a mood |
| `GET` | `/api/music/search?q=` | Search songs |
| `GET` | `/api/music/languages` | Music languages |
| `POST` `DELETE` | `/api/sync` | Sync or delete cloud data (sign-in required) |

Requests are rate limited per visitor.

<p align="right"><a href="#top">Back to top ↑</a></p>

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

## 🩺 Troubleshooting

| Problem | Try this |
| --- | --- |
| The camera does not start | Allow camera access in the browser's site settings. It needs HTTPS or `localhost`. |
| The first reply or search is slow | The free server sleeps when idle. Wait up to a minute. |
| Songs stop loading | The daily YouTube search limit may be used up. Try again the next day. |
| You still see the old version | Reload twice, or close and reopen the installed app. |
| Login does not appear | Add your Firebase web config to `frontend/js/config.js`. |
| Google sign-in fails | Add your site address under Firebase's authorised domains. |
| The browser reports a CORS error | Add your frontend address to `ALLOWED_ORIGINS`, without a trailing slash. |

## ❓ FAQ

<details>
<summary><b>Is it free?</b></summary>
<br>

Yes. Song search and chat use free services with daily limits, so they can pause for the day.

</details>

<details>
<summary><b>Is my photo saved or uploaded?</b></summary>
<br>

No. It is read on your device.

</details>

<details>
<summary><b>Can the mood reading be wrong?</b></summary>
<br>

Yes. It guesses an expression, not a feeling. You can always choose your mood yourself.

</details>

<details>
<summary><b>Do I need an account?</b></summary>
<br>

No. An account is only needed to sync between devices.

</details>

<details>
<summary><b>Why does music stop when I leave the Music screen?</b></summary>
<br>

YouTube requires its player to stay visible while it plays.

</details>

## ⏳ Limits

- The free YouTube API tier allows about 100 searches a day. A new song list or journey can use up to 3. Results are cached.
- Free backend hosts sleep when idle, so the first request can take a minute.
- Music pauses when you leave the Music screen, because YouTube's player must stay visible.
- AI replies, expression readings and the crisis phrase check can all be wrong.

## 🤝 Contributing

Found a problem or have an idea? [Open an issue](https://github.com/TECH-SUGATA/Emotional-Aare-Machine-EAM-/issues). To change the code, fork the repository, create a branch and open a pull request.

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

<p align="right"><a href="#top">Back to top ↑</a></p>
