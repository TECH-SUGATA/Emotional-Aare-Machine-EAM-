<div align="center">

# 🪞 Emotional Aware Machine (EAM)

**A mood companion: check in, listen, talk, write, breathe.**

[Live demo](https://tech-sugata.github.io/Emotional-Aare-Machine-EAM-/) • [Report a bug](https://github.com/TECH-SUGATA/Emotional-Aare-Machine-EAM-/issues) • [Request a feature](https://github.com/TECH-SUGATA/Emotional-Aare-Machine-EAM-/issues)

</div>

> EAM is a wellbeing companion, not a medical tool. It does not diagnose or treat anything.
> In India, Tele-MANAS (14416) offers free 24×7 mental health support. In an emergency call 112.

## Features

- Optional login (email or Google) with Firebase, or use it without an account
- Onboarding that explains camera use before asking for permission
- Home screen with today's mood and quick actions
- Facial expression scan on the device (`face-api.js`), or manual mood choice
- AI chat (Gemini) in Hindi, English, Hinglish or Bengali, with suggested replies and crisis help
- Song recommendations by mood and language, played with the YouTube player
- Play, pause, next, previous, shuffle, repeat, queue, favourites and history
- Mood journal, daily check-in streak, weekly and monthly charts
- Breathing patterns and a grounding exercise
- Five themes, text size and reduced-motion settings
- Privacy screen with data export and delete
- Optional sync between devices (Turso database), off until you turn it on
- Installable web app with offline support

## Project structure

```text
├── index.html              App shell
├── styles.css              All styles
├── offline.html            Shown when nothing can be loaded offline
├── manifest.webmanifest    Install information
├── sw.js                   Service worker (offline cache)
├── icons/                  App icons
├── js/
│   ├── app.js              Background, navigation, toasts
│   ├── store.js            Data kept in the browser
│   ├── api.js              Backend requests and error messages
│   ├── config.js           Your Firebase web config (empty = no login)
│   ├── auth.js             Firebase login
│   ├── sync.js             Optional sync
│   ├── player.js           YouTube player and queue
│   ├── moods.js            Mood list
│   ├── safety.js           Crisis phrase check and help
│   ├── ui.js, a11y.js, pwa.js, shell.js
│   └── views/              One file per screen
├── server.js               Express server (API and frontend files)
├── chat.js                 /api/chat
├── music.js                /api/music
├── sync.js                 /api/sync (Turso)
├── LICENSE                 MIT
├── package.json
└── .env.example
```

## Run it locally

Requires Node.js 18 or newer, plus free API keys for [Gemini](https://aistudio.google.com) and the [YouTube Data API v3](https://console.developers.google.com).

```bash
git clone https://github.com/TECH-SUGATA/Emotional-Aare-Machine-EAM-.git
cd Emotional-Aare-Machine-EAM-
npm install
cp .env.example .env     # then add your keys to .env
npm start
```

Open http://localhost:3000. The camera works on `localhost` or HTTPS only.

Never commit `.env`. The server only serves the frontend files it lists, so `.env` and backend code are not downloadable from it.

## Turn on login (optional, free)

1. In the [Firebase console](https://console.firebase.google.com), create a project.
2. Authentication → Sign-in method: enable **Email/Password** and **Google**.
3. Authentication → Settings → Authorised domains: add `tech-sugata.github.io` (and your backend domain if you open the app there).
4. Project settings → Your apps → add a **Web app**, then copy `apiKey`, `authDomain`, `projectId` and `appId` into `js/config.js` and commit.

The web config is meant to be public. Never commit a service account key.

## Turn on sync (optional, free)

Needs login set up first.

1. At [turso.tech](https://turso.tech), create a database and a database token.
2. On your backend host (Render → Environment), set `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` and `FIREBASE_PROJECT_ID`, then redeploy. The table is created automatically.
3. In the app: log in → Settings → **Sync across devices**.

Keep the Turso token on the server only. `/api/health` shows `sync: true` when the settings are present.

## Deploying

- **Frontend:** GitHub Pages can serve this repository from the root of `main`.
- **Backend:** pages on `github.io` call the backend URL set in `js/api.js`. Change it if you host your own.
- **Backend settings:** `GEMINI_API_KEY`, `YOUTUBE_API_KEY`, and optionally `GEMINI_MODEL` (default `gemini-3.5-flash-lite`), `ALLOWED_ORIGINS` (for example `https://tech-sugata.github.io`) and `PORT`.

If you add a new frontend file, list it in `sw.js`. A new file in the repository root must also be listed in `server.js`.

## Privacy

- Camera video is analysed on the device and never uploaded or saved.
- Moods, journal, favourites, history and settings stay in the browser (`localStorage`), kept separately for each account.
- With login turned on, Firebase stores the email, name and sign-in details. It does not receive moods or notes.
- With sync turned on by the user, moods, check-ins, favourites, history and settings (and journal notes, if chosen) are stored in your Turso database. They are not end-to-end encrypted. **Delete my data** removes the cloud copy too.
- Chat messages and today's mood go to Google Gemini. On the free tier Google may use them and human reviewers may read them, and users must be 18 or older. Check the [current terms](https://ai.google.dev/gemini-api/terms), including the rules for the UK and Europe, before sharing your app.
- Music searches go to YouTube. Fonts and the face model load from Google Fonts and jsDelivr.

## Limits

- The free YouTube API tier allows about 100 searches a day. One new mood and language choice uses up to 4. Results are cached.
- Music pauses when you leave the Music screen, because YouTube's player must stay visible.
- Expression detection is a guess and can be wrong. So can the AI and the crisis phrase check.
- Free backend hosts may sleep when idle, so the first request can take a minute.

## Developed by

**Sugata Nayak**, Full Stack Developer and AI/ML Builder.

If this project is useful to you, star it, fork it or share it.

## License

[MIT](LICENSE)
