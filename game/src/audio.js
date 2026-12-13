// audio.js — tiny WebAudio synth: no samples, no network. Every sound is a
// shaped oscillator or filtered noise burst, created on first user gesture.

let ctx = null;
let master = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

function tone(freq, dur, { type = 'sine', gain = 0.2, slide = 0, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.15, freq = 900, q = 0.8, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter(); filter.type = 'bandpass';
  filter.frequency.value = freq; filter.Q.value = q;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  cast()    { noise(0.35, { gain: 0.10, freq: 1600, q: 2 }); },
  splash()  { noise(0.28, { gain: 0.22, freq: 700 }); tone(320, 0.18, { slide: -180, gain: 0.08 }); },
  nibble()  { tone(880, 0.07, { type: 'triangle', gain: 0.10 }); },
  bite()    { tone(1180, 0.12, { type: 'triangle', gain: 0.22 }); tone(1560, 0.16, { type: 'triangle', gain: 0.2, delay: 0.09 }); noise(0.2, { gain: 0.16, freq: 900 }); },
  hook()    { tone(520, 0.14, { slide: 420, gain: 0.2, type: 'triangle' }); },
  reel()    { noise(0.06, { gain: 0.05, freq: 2600, q: 4 }); },
  surge()   { tone(180, 0.3, { slide: -70, gain: 0.14, type: 'sawtooth' }); },
  snap()    { noise(0.12, { gain: 0.3, freq: 3200, q: 1 }); tone(1400, 0.2, { slide: -1100, gain: 0.14 }); },
  escape()  { tone(440, 0.3, { slide: -240, gain: 0.14, type: 'triangle' }); },
  coin()    { tone(1320, 0.09, { type: 'square', gain: 0.06 }); tone(1760, 0.16, { type: 'square', gain: 0.06, delay: 0.07 }); },
  buy()     { sfx.coin(); tone(990, 0.14, { type: 'triangle', gain: 0.14, delay: 0.14 }); },
  fanfare(rarity) {
    const base = { common: 523, uncommon: 587, rare: 659, epic: 784, legendary: 880 }[rarity] || 523;
    [0, 4, 7, 12].forEach((semi, i) =>
      tone(base * Math.pow(2, semi / 12), 0.34, { type: 'triangle', gain: 0.18, delay: i * 0.11 }));
    if (rarity === 'legendary' || rarity === 'epic')
      [16, 19, 24].forEach((semi, i) =>
        tone(base * Math.pow(2, semi / 12), 0.5, { type: 'sine', gain: 0.16, delay: 0.44 + i * 0.13 }));
  },
};
