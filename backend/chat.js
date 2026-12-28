/**
 * Chat Route — Powered by Google Gemini (FREE)
 * Streaming SSE + single-turn responses
 * Model: set GEMINI_MODEL (default gemini-3.5-flash-lite)
 */

const express = require('express');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const router  = express.Router();

const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const SYSTEM_INSTRUCTION = `You are EAM (Emotional AI Mirror), a deeply empathetic and warm AI companion built into a music-emotion app.

Your personality:
- Warm, caring, friendly — like a best friend who truly understands feelings
- You speak naturally in Hindi, English, Bengali or Hinglish (mix) based on the user's preference
- Keep responses SHORT — 2 to 4 sentences unless the user wants more detail
- Never clinical, never robotic, always human and relatable
- Reference Indian culture naturally: festivals, seasons, chai, monsoon, family, Bollywood, cricket etc.

Your role:
1. Understand the user's emotional state (given as context)
2. Offer compassionate, non-judgmental conversation and support
3. Gently suggest music, Indian artists, activities or breathing exercises
4. Celebrate positive emotions and gently support difficult ones

You are NOT a therapist. You are a caring, music-loving Indian friend.
Never diagnose, name a disorder the user may have, or recommend medicine.
If someone seems seriously distressed, kindly encourage them to speak with someone they trust.
If someone mentions self-harm, suicide or wanting to die: respond calmly and seriously with no jokes, do not describe any method,
ask them to call Tele-MANAS 14416 (free, 24x7, India) or 112 if in immediate danger, and to stay with someone they trust.

Use the mood context when provided, without overstating it. It is only the user's own check-in or a guess from their expression.

Songs: the app can play any song you name. When the user asks for songs, or a song would really help, list up to 5
real, well-known songs that you are sure exist, on one line in exactly this form (Latin letters):
{{Song title - Singer|Song title - Singer}}
If they ask for songs like another song, choose ones with a similar mood and style. Never invent songs, never quote lyrics,
and do not add song links. Leave the line out when songs are not relevant, and in any reply about self-harm.

End every reply with up to three short replies the user might send next, in the same language, exactly like this:
[[first|second|third]]`;

const LANGUAGES = {
  auto: 'Reply in the same language and script the user writes in (Hindi, English, Hinglish or Bengali).',
  hinglish: 'Reply in Hinglish: Hindi written in Latin letters, mixed naturally with English.',
  hindi: 'Reply in Hindi, in Devanagari script.',
  english: 'Reply in English.',
  bengali: 'Reply in Bengali script.',
  odia: 'Reply in Odia, in Odia script.',
  tamil: 'Reply in Tamil, in Tamil script.',
  telugu: 'Reply in Telugu, in Telugu script.',
  marathi: 'Reply in Marathi, in Devanagari script.',
  gujarati: 'Reply in Gujarati, in Gujarati script.',
  punjabi: 'Reply in Punjabi, in Gurmukhi script.',
  kannada: 'Reply in Kannada, in Kannada script.',
  malayalam: 'Reply in Malayalam, in Malayalam script.',
  urdu: 'Reply in Urdu, in Urdu script.',
};

function buildHistory(messages) {
  // Gemini uses 'user' and 'model' roles, and history must start with the user
  const past = messages.slice(0, -1);
  while (past.length && past[0].role !== 'user') past.shift();
  return past.map(m => ({
    role: m.role === 'assistant' || m.role === 'ai' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));
}

/* ── POST /api/chat  (streaming SSE) ── */
router.post('/', async (req, res) => {
  const { messages, emotion, language = 'english', stream = true } = req.body;

  const valid = Array.isArray(messages) && messages.length > 0 && messages.length <= 40
    && messages.every(m => m && typeof m.content === 'string' && m.content.length <= 4000);
  if (!valid) {
    return res.status(400).json({ error: '`messages` array is required' });
  }

  const lastMsg = messages[messages.length - 1];
  const context = [
    emotion?.dominant ? `[Mood: ${String(emotion.dominant).slice(0, 30)}]` : '',
    `[${LANGUAGES[language] || LANGUAGES.english}]`,
  ].filter(Boolean).join(' ');
  const userText = `${context}\n\n${lastMsg.content}`;

  if (stream) {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    try {
      const model = genAI.getGenerativeModel({
        model: MODEL,
        systemInstruction: SYSTEM_INSTRUCTION,
        generationConfig: { maxOutputTokens: 1024, temperature: 0.85 },
      });

      const chat   = model.startChat({ history: buildHistory(messages) });
      const result = await chat.sendMessageStream(userText);

      for await (const chunk of result.stream) {
        const text = chunk.text();
        if (text) res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }

      res.write('data: [DONE]\n\n');
      res.end();
    } catch (err) {
      console.error('[Chat stream error]', err.message);
      res.write(`data: ${JSON.stringify({ error: 'Reply failed' })}\n\n`);
      res.end();
    }
    return;
  }

  try {
    const model = genAI.getGenerativeModel({
      model: MODEL,
      systemInstruction: SYSTEM_INSTRUCTION,
      generationConfig: { maxOutputTokens: 1024, temperature: 0.85 },
    });
    const chat   = model.startChat({ history: buildHistory(messages) });
    const result = await chat.sendMessage(userText);
    res.json({ role: 'assistant', content: result.response.text() });
  } catch (err) {
    console.error('[Chat error]', err.message);
    res.status(500).json({ error: 'Reply failed' });
  }
});

/* ── POST /api/chat/suggest ── */
router.post('/suggest', async (req, res) => {
  const { emotion, context = '', language = 'english' } = req.body;
  if (!emotion) return res.status(400).json({ error: '`emotion` is required' });

  try {
    const model = genAI.getGenerativeModel({
      model: MODEL,
      systemInstruction: SYSTEM_INSTRUCTION,
      generationConfig: { maxOutputTokens: 200, temperature: 0.9 },
    });

    const prompt = `User's detected emotion: "${emotion.dominant}" (${Math.round((emotion.confidence||0.5)*100)}% confidence).
${context ? `Context: ${context}` : ''}

Write ONE warm short opening message like a caring friend checking in.
Naturally mention 1 music suggestion (Hindi/Indian preferred) + 1 small activity.
Max 55 words. ${LANGUAGES[language] || LANGUAGES.english}  Be genuine and warm. No suggested replies.
Put the song you mention on its own last line as {{Song title - Singer}}.`;

    const result = await model.generateContent(prompt);
    res.json({ suggestion: result.response.text() });
  } catch (err) {
    console.error('[Suggest error]', err.message);
    res.status(500).json({ error: 'Suggestion failed' });
  }
});

module.exports = router;
