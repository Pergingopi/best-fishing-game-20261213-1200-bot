// world.js — the three fishing spots, the day clock, weather and sky palettes.
// Pure helpers: main.js owns the mutable state, render.js draws what these return.

export const SPOTS = [
  { name: 'Dawn Pier',      sub: 'wooden pier · calm shallows',
    water: ['#2e6f8e', '#173f57'], hill: '#3a5a6b', accent: '#ffb84d',
    note: 'Minnows and perch at first light; the lanternfish rise at dusk.' },
  { name: 'Mangrove Hollow', sub: 'brackish roots · still water',
    water: ['#2f6b5e', '#143c34'], hill: '#2c4a3e', accent: '#9fe8b0',
    note: 'Catfish and pike hide in the roots; ember koi feed at dawn.' },
  { name: 'Dusk Cliff',     sub: 'open sea · deep drop-off',
    water: ['#31598c', '#122c4c'], hill: '#3c4668', accent: '#ff9d7a',
    note: 'Bass, mackerel and marlin — big water, big fights, bring line.' },
];

export const DAY_START = 5.5;   // 05:30
export const DAY_END = 22;      // 22:00, lanterns out
export const DAY_SECONDS = 420; // a full day in seven real minutes

export function formatClock(hour) {
  const h = Math.floor(hour), m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function phaseName(hour) {
  if (hour < 7) return 'Dawn';
  if (hour < 11) return 'Morning';
  if (hour < 15) return 'Midday';
  if (hour < 17.5) return 'Afternoon';
  if (hour < 19.5) return 'Golden hour';
  if (hour < 20.8) return 'Dusk';
  return 'Night';
}

// Sky keyframes: [hour, top, horizon, sunGlow]
const SKY = [
  [5.5,  '#2b3a67', '#f2a56b', '#ffd9a0'],
  [7.5,  '#5f9fd6', '#f7d9a8', '#fff0c8'],
  [11,   '#4a90d9', '#cfe8f4', '#ffffff'],
  [15,   '#4f8fd0', '#d8ecf2', '#fff6da'],
  [17.5, '#5a7fc0', '#f6c177', '#ffe3ae'],
  [19,   '#4a4a86', '#f28c5e', '#ffb37a'],
  [20.3, '#23264f', '#8a5a7a', '#e8a37a'],
  [22,   '#0d1230', '#2c3464', '#cdd8ff'],
];

function hexLerp(a, b, t) {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16));
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`;
}

/** Interpolated sky colours for an hour of day. */
export function skyAt(hour) {
  let i = 0;
  while (i < SKY.length - 2 && hour > SKY[i + 1][0]) i++;
  const [h0, top0, hor0, glow0] = SKY[i];
  const [h1, top1, hor1, glow1] = SKY[i + 1];
  const t = Math.min(1, Math.max(0, (hour - h0) / (h1 - h0)));
  return { top: hexLerp(top0, top1, t), horizon: hexLerp(hor0, hor1, t), glow: hexLerp(glow0, glow1, t) };
}

/** Sun position along its arc; returns null once it has set. */
export function sunAt(hour, width, horizonY) {
  const t = (hour - 5.5) / (20.2 - 5.5);
  if (t < 0 || t > 1) return null;
  return { x: 90 + t * (width - 260), y: horizonY - Math.sin(t * Math.PI) * 300 - 24, t };
}

export const WEATHERS = [
  { name: 'Clear',  bite: 1.0,  wind: 0.2 },
  { name: 'Breeze', bite: 1.1,  wind: 1.0 },
  { name: 'Overcast', bite: 1.25, wind: 0.5 },
  { name: 'Drizzle', bite: 1.4, wind: 0.7 },
];

export function rollWeather(rng) {
  const r = rng();
  return WEATHERS[r < 0.45 ? 0 : r < 0.7 ? 1 : r < 0.88 ? 2 : 3];
}

/** Daily quest pool; reward is paid in coins on completion. */
export const QUESTS = [
  { id: 'five',   text: 'Land 5 fish today',        target: 5,   reward: 60,  metric: s => s.catches.length },
  { id: 'value',  text: 'Catch 300c of fish',       target: 300, reward: 90,  metric: s => s.dayValue },
  { id: 'rare',   text: 'Land a Rare or better',    target: 1,   reward: 120, metric: s => s.catches.filter(c => ['rare','epic','legendary'].includes(c.species.rarity)).length },
  { id: 'heavy',  text: 'Land a fish over 3 kg',    target: 1,   reward: 100, metric: s => s.catches.filter(c => c.kg > 3).length },
  { id: 'spots',  text: 'Catch fish at 2 spots',    target: 2,   reward: 80,  metric: s => new Set(s.catches.map(c => c.spot)).size },
];
