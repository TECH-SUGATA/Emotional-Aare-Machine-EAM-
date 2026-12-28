/**
 * Music Route — curated song lists searched on YouTube
 * Free: YouTube Data API v3 (free tier)
 */

const express = require('express');
const axios   = require('axios');
const router  = express.Router();

const YT_BASE = 'https://www.googleapis.com/youtube/v3';

/* ── Emotion → curated Indian song queries ── */
const EMOTION_PLAYLISTS = {
  happy: {
    hindi:        ['Kesariya Arijit Singh', 'Tum Hi Ho Arijit Singh', 'London Thumakda', 'Badtameez Dil', 'Gallan Goodiyan', 'Nagada Sang Dhol', 'Balam Pichkari', 'Dilliwali Girlfriend'],
    bengali:      ['Ei Moner Gohine Tumi', 'Mon Majhi Re', 'Tomake Chai Arijit Singh Bengali', 'Hawa Hawa Bengali', 'Sada Sada Kala Kala'],
    punjabi:      ['Proper Patola', 'Lamberghini Doorbeen', 'Morni Banke', 'Ik Vaari Aa', 'Naah Harrdy Sandhu', 'G.O.A.T Diljit Dosanjh'],
    tamil:        ['Rowdy Baby Maari 2', 'Kannaana Kanney', 'Aalaporan Tamizhan', 'Vaathi Coming'],
    instrumental: ['Shankar Ehsaan Loy instrumental', 'AR Rahman piano instrumental', 'Bollywood happy instrumental'],
    english:      ['Happy Pharrell Williams', 'Blinding Lights The Weeknd', 'Levitating Dua Lipa', 'Good as Hell Lizzo'],
  },
  sad: {
    hindi:        ['Channa Mereya Arijit Singh', 'Tujhe Kitna Chahne Lage', 'Agar Tum Saath Ho', 'Phir Le Aya Dil', 'Hamari Adhuri Kahani', 'Kabira YJHD Arijit', 'Main Rahoon Ya Na Rahoon Armaan Malik', 'Tera Yaar Hoon Main'],
    bengali:      ['Tumi Jake Bhalobaso Nachiketa', 'Ei Raat Tomar Aamar Shironamhin', 'Aamar Sonar Bangla Tagore', 'Eki Labonye Prabir'],
    punjabi:      ['Ranjha Shershaah B Praak', 'Dooriyan Love Aaj Kal', 'Aithey Aa'],
    tamil:        ['Munbe Vaa Sillunu Oru Kadhal', 'Venmathi Venmathiye', 'Nenjukkul Peidhidum'],
    instrumental: ['Sad Hindi instrumental piano', 'Melancholic Indian music', 'Sitar sad classical'],
    english:      ['Let Her Go Passenger', 'Fix You Coldplay', 'Someone Like You Adele', 'The Night We Met Lord Huron'],
  },
  angry: {
    hindi:        ['Zinda Hai Toh Tiger Zinda Hai', 'Malhari Bajirao Mastani', 'Khalibali Padmaavat', 'Swag Se Swagat', 'Ghungroo War', 'Jai Jai Shivshankar'],
    punjabi:      ['5 Taara Diljit', 'Ikk Kudi Udta Punjab', 'Sauda Khara Khara'],
    tamil:        ['Vaathi Coming Master', 'Beast Mode Thalapathy'],
    english:      ['Lose Yourself Eminem', 'Eye of the Tiger Survivor', 'Thunderstruck ACDC', 'Believer Imagine Dragons'],
    instrumental: ['Power intense instrumental', 'High energy Indian drums dhol'],
  },
  fearful: {
    hindi:        ['Namo Namo Kedarnath', 'Ik Onkar AR Rahman', 'Om Namah Shivaya mantra peaceful', 'Gayatri Mantra calm'],
    bengali:      ['Ananda Dhara Bahiche Tagore', 'Durga Durge Durgotinashini'],
    instrumental: ['432 Hz healing frequency music', 'Tibetan singing bowls meditation', 'Deep breathing relaxation music', 'Indian flute bansuri calm'],
    english:      ['Weightless Marconi Union', 'Solfeggio 528 Hz healing'],
  },
  disgusted: {
    hindi:        ['Shake It Off Hindi remix', 'Aankh Marey Simmba', 'Desi Girl Dostana', 'Dhoom 2 theme'],
    english:      ['Shake It Off Taylor Swift', 'Roar Katy Perry', 'Stronger Kanye West'],
    punjabi:      ['Jatt Di Clip 2 Sidhu Moosewala'],
  },
  surprised: {
    hindi:        ['Chammak Challo Ra One', 'Desi Girl Dostana', 'Bhaag DK Bose Delhi Belly', 'Drama Queen'],
    english:      ['Uptown Funk Bruno Mars', 'Happy Pharrell', 'Can\'t Stop the Feeling Justin Timberlake'],
    punjabi:      ['Muchh Rakhi Aa Pav Dharia'],
  },
  neutral: {
    hindi:        ['Ilahi YJHD Arijit Singh', 'Yeh Dooriyan Love Aaj Kal', 'Safar Jab Harry Met Sejal', 'Pichle Saat Dinon Mein', 'Tera Hone Laga Hoon Atif Aslam'],
    bengali:      ['Mon Majhi Re Bobby Hain', 'Ei Shohorer Sheshe Anupam Roy', 'Aamader Chhutiir Din'],
    instrumental: ['Morning raga Indian classical', 'Peaceful sitar music', 'Indian lofi chill beats'],
    english:      ['Circles Post Malone', 'Sunflower Post Malone Spider-Man', 'Watermelon Sugar Harry Styles'],
  },
  calm: {
    hindi:        ['Lag Ja Gale Lata Mangeshkar', 'O Re Piya Aaja Nachle', 'Tujhse Naraaz Nahin Zindagi', 'Sooraj Ki Baahon Mein', 'Raabta Agent Sasco', 'Tera Ban Jaunga Kabir Singh'],
    bengali:      ['Tumi Robe Nirobe Rabindra Sangeet', 'Aguner Poroshmoni', 'Aaj Ei Meghla Raat', 'Swapno Je Tor'],
    instrumental: ['Raag Yaman sitar evening', 'Ravi Shankar morning raga', 'Bansuri flute meditation', 'Veena classical peaceful'],
    english:      ['Weightless Marconi Union', 'Clair de Lune Debussy', 'River Joni Mitchell'],
  },
  energetic: {
    hindi:        ['Zinda Hai Toh Tiger Zinda Hai', 'Malhari Bajirao Mastani', 'Ghungroo War Hrithik', 'Khalibali Padmaavat', 'Swag Se Swagat Tiger Zinda Hai', 'Jai Jai Shivshankar War'],
    bengali:      ['Aalo Aalo Nachiketa', 'Tumi Aacho Tai'],
    punjabi:      ['G.O.A.T Diljit Dosanjh', 'Patiala Peg Diljit', '5 Taara Diljit', 'Proper Patola'],
    english:      ['Eye of the Tiger Survivor', 'Lose Yourself Eminem', 'Thunderstruck ACDC', 'Believer Imagine Dragons'],
  },
  romantic: {
    hindi:        ['Tum Se Hi Jab We Met', 'Jeene Laga Hoon Ramaiya Vastavaiya', 'Dil Dhadakne Do title', 'Pehla Nasha Jo Jeeta', 'Tere Bina Guru Arijit', 'Tera Ban Jaunga Arijit Kabir Singh'],
    bengali:      ['Lukochuri Mon Nachiketa', 'Tomari Hote Chai', 'Bhalobasha Mane', 'Chand Ke Paar Chalo Bengali'],
    punjabi:      ['Tenu Leke Salaam E Ishq', 'Yaar Anmulle Gurdas Maan'],
    english:      ['Perfect Ed Sheeran', 'All of Me John Legend', 'Thinking Out Loud Ed Sheeran'],
  },
  focused: {
    hindi:        ['AR Rahman instrumental focus', 'Slowed reverb Bollywood study', 'Hindi lofi beats study'],
    instrumental: ['Indian classical morning raga study', 'Raag Bhairav morning study', 'Tabla meditation rhythm focus'],
    english:      ['Lo-fi hip hop study beats', 'Chill study music ambient', 'Brain.fm focus music'],
  },
  anxious: {
    hindi:        ['Namo Namo Kedarnath AR Rahman', 'Ik Onkar Waheguru peaceful', 'Om Namah Shivaya mantra', 'Shiv Stuti calming'],
    bengali:      ['Ananda Dhara Bahiche Tagore', 'Tumi Robe Nirobe calm Rabindra Sangeet'],
    instrumental: ['432 Hz healing music anxiety', 'Tibetan singing bowls stress relief', 'Pranayama breathing music', 'Bansuri flute stress relief'],
    english:      ['Weightless Marconi Union stress', '40 Hz gamma waves focus calm'],
  },
};

const LANG_LABELS = {
  hindi: '🇮🇳 Hindi', bengali: '🎵 Bengali', punjabi: '🎤 Punjabi',
  tamil: '🎭 Tamil', telugu: '🎬 Telugu', english: '🎸 English',
  instrumental: '🎷 Instrumental', all: '🌐 All',
};

/* ── YouTube search helper (cached 24 h: the free tier allows about 100 searches a day) ── */
const CACHE_MS = 24 * 60 * 60 * 1000;
const searchCache = new Map();

async function ytSearch(query, maxResults = 6) {
  const cacheKey = `${maxResults}:${query}`;
  const hit = searchCache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.items;
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) throw new Error('YouTube API key not configured');

  const { data } = await axios.get(`${YT_BASE}/search`, {
    params: {
      part: 'snippet', q: query, type: 'video', videoEmbeddable: 'true',
      videoCategoryId: '10', maxResults,
      regionCode: 'IN', relevanceLanguage: 'hi', key,
    },
    timeout: 8000,
  });

  const items = (data.items || []).map(item => ({
    id:        item.id.videoId,
    videoId:   item.id.videoId,
    title:     item.snippet.title,
    artist:    item.snippet.channelTitle,
    thumbnail: item.snippet.thumbnails?.medium?.url || item.snippet.thumbnails?.default?.url,
  }));
  if (searchCache.size >= 500) searchCache.delete(searchCache.keys().next().value);
  searchCache.set(cacheKey, { at: Date.now(), items });
  return items;
}

/* Words that describe each mood on YouTube. With the language name they work for every language,
   including ones that have no hand-picked list above. */
const MOOD_QUERIES = {
  happy:     ['happy', 'feel good', 'cheerful dance'],
  sad:       ['sad emotional', 'heartbreak', 'soulful comforting'],
  angry:     ['powerful motivational', 'high energy rock', 'workout anthem'],
  fearful:   ['calming peaceful', 'soothing relaxing', 'devotional peaceful'],
  anxious:   ['calming peaceful', 'soothing relaxing', 'stress relief'],
  disgusted: ['refreshing upbeat', 'feel good', 'positive vibes'],
  surprised: ['party hits', 'trending upbeat', 'fun dance'],
  neutral:   ['chill', 'easy listening', 'popular melodious'],
  calm:      ['calm soft', 'peaceful acoustic', 'lofi relaxing'],
  energetic: ['energetic dance', 'party workout', 'upbeat hits'],
  romantic:  ['romantic love', 'love melodies', 'romantic duet'],
  focused:   ['focus instrumental', 'study lofi', 'concentration'],
};
const LANG_WORDS = { hindi: 'hindi', english: 'english', bengali: 'bengali', punjabi: 'punjabi', tamil: 'tamil', telugu: 'telugu', instrumental: 'instrumental' };

/* Video lengths, to leave out short clips and hour-long mixes. One cheap call for up to 50 videos. */
const lengths = new Map();
async function songLength(tracks) {
  const unknown = tracks.map(t => t.id).filter(id => !lengths.has(id)).slice(0, 50);
  if (unknown.length) {
    try {
      const { data } = await axios.get(`${YT_BASE}/videos`, {
        params: { part: 'contentDetails', id: unknown.join(','), key: process.env.YOUTUBE_API_KEY }, timeout: 8000,
      });
      for (const v of data.items || []) {
        const [, h = 0, m = 0, sec = 0] = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(v.contentDetails?.duration || '') || [];
        if (lengths.size >= 5000) lengths.delete(lengths.keys().next().value);
        lengths.set(v.id, h * 3600 + m * 60 + +sec);
      }
    } catch (err) {
      console.error('[Music length check]', err.message); // the list is still usable without it
    }
  }
  return tracks.filter(t => { const n = lengths.get(t.id); return !n || (n >= 90 && n <= 720); });
}

/* ── GET /api/music/recommend ──
   page=0,1,2 gives different songs. short=1 uses a single search (for mood journeys). */
router.get('/recommend', async (req, res) => {
  const emotion = String(req.query.emotion || 'neutral').toLowerCase();
  const asked = String(req.query.language || 'hindi').toLowerCase();
  const language = LANG_WORDS[asked] ? asked : 'hindi';
  const page = Math.min(Math.max(parseInt(req.query.page, 10) || 0, 0), 2);
  const words = MOOD_QUERIES[emotion] || MOOD_QUERIES.neutral;
  const lang = LANG_WORDS[language];

  let queries = [`${words[page]} ${lang} songs`];
  if (!req.query.short) {
    queries.push(`best ${words[(page + 1) % 3]} ${lang} music`);
    const picked = EMOTION_PLAYLISTS[emotion]?.[language];
    if (picked?.length) queries.push(picked[(Math.floor(Date.now() / CACHE_MS) + page) % picked.length]); // changes daily
  }

  try {
    const results = await Promise.allSettled(queries.map(q => ytSearch(q, 12)));
    // take one from each search in turn, so the list is varied from the top
    const lists = results.filter(r => r.status === 'fulfilled').map(r => r.value);
    const mixed = Array.from({ length: 12 }, (_, i) => lists.map(l => l[i])).flat()
      .filter(Boolean).filter((v, i, a) => v.id && a.findIndex(t => t.id === v.id) === i);
    const tracks = (await songLength(mixed)).slice(0, 30).map(t => ({ ...t, language }));

    const failed = results.find(r => r.status === 'rejected');
    if (!tracks.length && failed) {
      const reason = failed.reason?.response?.data?.error?.errors?.[0]?.reason || '';
      const quota = failed.reason?.response?.status === 429 || /quota|rateLimit/i.test(reason);
      console.error('[Music recommend error]', failed.reason?.message);
      return res.status(quota ? 429 : 502).json({ error: quota ? 'Daily song search limit reached' : 'Song search failed' });
    }

    res.json({ emotion, language, languageLabel: LANG_LABELS[language], page, tracks, totalFound: tracks.length });
  } catch (err) {
    console.error('[Music recommend error]', err.message);
    res.status(500).json({ error: 'Song search failed' });
  }
});

/* ── GET /api/music/search ──
   The daily search limit is shared by everyone, so each visitor gets a fair share of new searches.
   Repeated searches come from the cache and are not counted. */
const PER_VISITOR = 20;
let day = '', used = new Map();

router.get('/search', async (req, res) => {
  const q = String(req.query.q || '').trim().replace(/\s+/g, ' ').toLowerCase().slice(0, 80);
  if (q.length < 2) return res.status(400).json({ error: 'Type at least 2 letters' });

  const cached = searchCache.get(`12:${q}`);
  if (!cached || Date.now() - cached.at >= CACHE_MS) {
    const today = new Date().toISOString().slice(0, 10);
    if (today !== day) { day = today; used = new Map(); }
    const count = used.get(req.ip) || 0;
    if (count >= PER_VISITOR) return res.status(429).json({ error: 'Daily song search limit reached' });
    used.set(req.ip, count + 1);
  }

  try {
    const tracks = (await ytSearch(q, 12)).filter((v, i, a) => v.id && a.findIndex(t => t.id === v.id) === i);
    res.json({ tracks });
  } catch (err) {
    const reason = err.response?.data?.error?.errors?.[0]?.reason || '';
    const quota = err.response?.status === 429 || /quota|rateLimit/i.test(reason);
    console.error('[Music search error]', err.message);
    res.status(quota ? 429 : 502).json({ error: quota ? 'Daily song search limit reached' : 'Song search failed' });
  }
});

/* ── GET /api/music/languages ── */
router.get('/languages', (req, res) => {
  res.json({ languages: Object.entries(LANG_LABELS).map(([key, label]) => ({ key, label })) });
});

module.exports = router;
