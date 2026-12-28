/* A picture of the last seven days, drawn on this device, to save or share. */
import { moods, dayKey, daysAgo, streak } from './store.js';
import { mood } from './moods.js';

function draw() {
  const c = Object.assign(document.createElement('canvas'), { width: 1080, height: 1350 });
  const g = c.getContext('2d');
  const back = g.createLinearGradient(0, 0, 1080, 1350);
  back.addColorStop(0, '#0b2a2e');
  back.addColorStop(1, '#081216');
  g.fillStyle = back;
  g.fillRect(0, 0, 1080, 1350);
  const text = (value, x, y, size, colour = '#e8f4f4', weight = 700) => {
    g.fillStyle = colour;
    g.font = `${weight} ${size}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.fillText(value, x, y);
  };

  const saved = moods();
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = daysAgo(6 - i);
    return { day, last: saved.filter(m => dayKey(m.ts) === dayKey(day)).at(-1) };
  });
  const all = saved.filter(m => m.ts >= daysAgo(6).setHours(0, 0, 0, 0));
  const counts = all.reduce((acc, m) => ({ ...acc, [m.mood]: (acc[m.mood] || 0) + 1 }), {});
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];

  text('EAM MIRROR', 540, 130, 36, '#2dd4bf', 800);
  text('My week in moods', 540, 230, 72, '#ffffff', 800);
  text(top ? mood(top).emoji : '🌱', 540, 520, 220);
  text(top ? `Mostly ${mood(top).label.toLowerCase()}` : 'A fresh start', 540, 640, 60);
  week.forEach(({ day, last }, i) => {
    const x = 105 + i * 145;
    g.beginPath();
    g.arc(x, 840, 60, 0, Math.PI * 2);
    g.fillStyle = last ? `${mood(last.mood).color}44` : '#ffffff10';
    g.fill();
    if (last) text(mood(last.mood).emoji, x, 862, 62);
    text(day.toLocaleDateString('en-IN', { weekday: 'short' }), x, 950, 30, '#9fb8b8', 600);
  });
  text(`${all.length} check-ins  ·  ${streak()} day streak`, 540, 1100, 44);
  text('A wellbeing companion, not a medical tool', 540, 1270, 30, '#9fb8b8', 500);
  return c;
}

export async function shareWeek() {
  const blob = await new Promise(resolve => draw().toBlob(resolve, 'image/png'));
  const file = new File([blob], 'my-week-in-moods.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file], title: 'My week in moods' });
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: file.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  window.toast('Picture saved to your downloads');
}
