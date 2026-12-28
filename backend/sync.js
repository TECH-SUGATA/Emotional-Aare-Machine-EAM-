/* /api/sync: keeps one signed-in person's data in a Turso database.
   Needs TURSO_DATABASE_URL, TURSO_AUTH_TOKEN and FIREBASE_PROJECT_ID. Without them it answers 503. */
const express = require('express');
const crypto = require('crypto');

const router = express.Router();

const configured = () => !!(process.env.TURSO_DATABASE_URL && process.env.FIREBASE_PROJECT_ID);

/* ── Who is asking: a Firebase ID token, checked against Google's public keys ── */
const KEYS = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let jwks = null;

async function signedIn(req, res, next) {
  if (!configured()) return res.status(503).json({ error: 'Sync is not set up' });
  const token = (req.get('authorization') || '').replace(/^Bearer /, '');
  if (!token) return res.status(401).json({ error: 'Log in first' });
  try {
    const { jwtVerify, createRemoteJWKSet } = require('jose');
    jwks ||= createRemoteJWKSet(new URL(KEYS));
    const project = process.env.FIREBASE_PROJECT_ID;
    const { payload } = await jwtVerify(token, jwks, {
      algorithms: ['RS256'], audience: project, issuer: `https://securetoken.google.com/${project}`,
    });
    if (!payload.sub) throw new Error('No subject');
    req.uid = payload.sub;
    next();
  } catch {
    res.status(401).json({ error: 'Log in again' });
  }
}

/* ── Database ── */
let ready = null;
function database() {
  ready ||= (async () => {
    const { createClient } = require('@libsql/client');
    const db = createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN });
    await db.execute(`CREATE TABLE IF NOT EXISTS user_data (
      uid TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, updated_at INTEGER NOT NULL,
      PRIMARY KEY (uid, key))`);
    return db;
  })().catch(err => { ready = null; throw err; });
  return ready;
}

const put = (uid, key, value) => ({
  sql: `INSERT INTO user_data (uid, key, value, updated_at) VALUES (?, ?, ?, ?)
        ON CONFLICT (uid, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
  args: [uid, key, JSON.stringify(value), Date.now()],
});

/* ── Cleaning what arrives ── */
const list = x => (Array.isArray(x) ? x : []);
const object = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const text = (x, max) => (typeof x === 'string' ? x.slice(0, max) : '');
const number = x => (Number.isFinite(x) ? x : 0);

function flat(x) { // keeps short plain fields only
  return Object.fromEntries(Object.entries(object(x)).slice(0, 20)
    .filter(([, v]) => ['string', 'number', 'boolean'].includes(typeof v))
    .map(([k, v]) => [k.slice(0, 30), typeof v === 'string' ? v.slice(0, 400) : v]));
}
const track = x => (typeof object(x).videoId === 'string' && /^[\w-]{1,40}$/.test(x.videoId) ? flat(x) : null);
const note = x => (number(object(x).id) && typeof x.text === 'string' ? {
  id: x.id, date: text(x.date, 40), text: text(x.text, 4000), mood: text(x.mood || x.emotion, 20),
  ...(number(x.updatedAt) && { updatedAt: x.updatedAt }),
  ...(Array.isArray(x.tags) && { tags: x.tags.slice(0, 10).map(t => text(t, 30)) }),
} : null);
const moodEntry = x => (number(object(x).ts) && typeof x.mood === 'string' ? flat(x) : null);
const day = x => (/^\d{4}-\d{2}-\d{2}$/.test(x) ? x : null);
const stamps = x => Object.fromEntries(Object.entries(object(x)).slice(-1000).filter(([k, v]) => k.length <= 40 && number(v)));

/* ── Merging ── */
/* Both sides, one entry per id, the newer copy wins. */
function union(a, b, clean, idOf, timeOf, max) {
  const found = new Map();
  for (const raw of [...list(a), ...list(b)]) {
    const item = clean(raw);
    if (!item) continue;
    const id = idOf(item), old = found.get(id);
    if (!old || timeOf(item) >= timeOf(old)) found.set(id, item);
  }
  return [...found.values()].sort((x, y) => timeOf(y) - timeOf(x)).slice(0, max);
}
function newestStamps(a, b) {
  const out = stamps(a);
  for (const [k, v] of Object.entries(stamps(b))) out[k] = Math.max(v, out[k] || 0);
  return out;
}

function merge(stored, sent, withJournal) {
  const deleted = {
    journal: newestStamps(object(stored.deleted).journal, object(sent.deleted).journal),
    favs: newestStamps(object(stored.deleted).favs, object(sent.deleted).favs),
  };
  const mine = flat(sent.settings), theirs = flat(stored.settings);
  const out = {
    deleted,
    settings: number(mine.updatedAt) > number(theirs.updatedAt) || !stored.settings ? mine : theirs,
    moods: union(stored.moods, sent.moods, moodEntry, m => `${m.ts}:${m.mood}`, m => number(m.u) || m.ts, 2000)
      .sort((x, y) => x.ts - y.ts),
    checkins: [...new Set([...list(stored.checkins), ...list(sent.checkins)].filter(day))].sort().slice(-800),
    favs: union(stored.favs, sent.favs, track, t => t.videoId, t => number(t.addedAt), 300)
      .filter(t => !(deleted.favs[t.videoId] >= number(t.addedAt))),
    history: union(stored.history, sent.history, track, t => t.videoId, t => number(t.ts), 100),
  };
  if (withJournal) {
    const changed = e => e.updatedAt || e.id;
    out.journal = union(stored.journal, sent.journal, note, e => e.id, changed, 500)
      .filter(e => !(deleted.journal[e.id] >= changed(e)))
      .sort((x, y) => y.id - x.id);
  }
  return out;
}

/* ── Routes ── */
const wrap = fn => (req, res) => fn(req, res).catch(err => {
  console.error('[Sync]', err.message);
  res.status(502).json({ error: 'The database is not reachable' });
});

router.post('/', signedIn, wrap(async (req, res) => {
  const { epoch = null, data, includeJournal, dropJournal } = object(req.body);
  const db = await database();
  const tx = await db.transaction('write');
  try {
    const { rows } = await tx.execute({ sql: 'SELECT key, value FROM user_data WHERE uid = ?', args: [req.uid] });
    const stored = Object.fromEntries(rows.map(r => [r.key, JSON.parse(r.value)]));
    const current = stored.epoch || crypto.randomUUID();
    // The cloud copy was deleted since this device last synced: it must not bring the old data back.
    const replaced = !!(epoch && stored.epoch && epoch !== stored.epoch);
    const merged = merge(stored, replaced ? {} : object(data), includeJournal === true);

    const writes = Object.entries(merged).map(([key, value]) => put(req.uid, key, value));
    writes.push(put(req.uid, 'epoch', current));
    if (dropJournal === true) writes.push({ sql: "DELETE FROM user_data WHERE uid = ? AND key = 'journal'", args: [req.uid] });
    await tx.batch(writes);
    await tx.commit();
    res.json({ epoch: current, replaced, data: merged });
  } finally {
    tx.close();
  }
}));

/* Removes everything stored for this person. Only a random marker stays, so other devices do not upload it again. */
router.delete('/', signedIn, wrap(async (req, res) => {
  const db = await database();
  await db.batch([
    { sql: 'DELETE FROM user_data WHERE uid = ?', args: [req.uid] },
    put(req.uid, 'epoch', crypto.randomUUID()),
  ], 'write');
  res.json({ deleted: true });
}));

module.exports = router;
module.exports.configured = configured;
