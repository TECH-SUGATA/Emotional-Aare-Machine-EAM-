/* The moods used across the app. "music" is the backend playlist that fits each one. */
export const MOODS = {
  happy: { label: 'Happy', emoji: '😊', color: '#ffb347', music: 'happy' },
  calm: { label: 'Calm', emoji: '😌', color: '#00f5a0', music: 'calm' },
  neutral: { label: 'Neutral', emoji: '😐', color: '#8892aa', music: 'neutral' },
  energetic: { label: 'Energetic', emoji: '⚡', color: '#ff8a3d', music: 'energetic' },
  romantic: { label: 'Romantic', emoji: '🥰', color: '#ff6fa5', music: 'romantic' },
  surprised: { label: 'Surprised', emoji: '😲', color: '#22d3ee', music: 'surprised' },
  sad: { label: 'Sad', emoji: '😢', color: '#60a5fa', music: 'sad' },
  anxious: { label: 'Anxious', emoji: '😟', color: '#bf5fff', music: 'anxious' },
  angry: { label: 'Angry', emoji: '😠', color: '#ff4d6d', music: 'angry' },
  disgusted: { label: 'Uneasy', emoji: '😖', color: '#84cc16', music: 'disgusted' },
};
/* "Focused" is a music goal only, not a mood to check in with. */
const MUSIC_ONLY = { focused: { label: 'Focused', emoji: '🎯', color: '#22d3ee', music: 'focused' } };

/* face-api calls it "fearful"; the app calls it "anxious". */
export const fromFace = name => (name === 'fearful' ? 'anxious' : name);
export const mood = key => MOODS[fromFace(key)] || MUSIC_ONLY[key] || MOODS.neutral;

export const moodChips = (selected, group = 'Mood') => `
  <div class="mood-pick" role="group" aria-label="${group}">
    ${Object.entries(MOODS).map(([k, m]) => `<button type="button" class="chip${k === selected ? ' on' : ''}" data-mood="${k}" aria-pressed="${k === selected}"><span aria-hidden="true">${m.emoji}</span> ${m.label}</button>`).join('')}
  </div>`;

export function selectChip(container, button) {
  container.querySelectorAll('.chip').forEach(c => {
    c.classList.toggle('on', c === button);
    c.setAttribute('aria-pressed', c === button);
  });
}
