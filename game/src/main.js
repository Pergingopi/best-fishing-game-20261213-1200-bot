// main.js — Lantern Tide game state and rules: aiming and casting, the bite,
// catches, shop, quest and day. The fight itself (patterns, tension,
// stamina) is simulated by FightSession in fight.js; this file referees it.
// Drawing is render.js; data is species.js / world.js / shop.js.

import { FightSession } from './fight.js';
import { SPOTS, DAY_START, DAY_END, DAY_SECONDS, rollWeather, QUESTS } from './world.js';
import { rollCatch, speciesById, SPECIES } from './species.js';
import { statsFrom, nextPrice } from './shop.js';
import { drawFrame, rodTip, shopLayout, W, H, PANEL_X, WATER_Y } from './render.js';
import { ensureAudio, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
let rngState = seed >>> 0 || 7;
function rng() { // mulberry32 — deterministic for ?seed= and screenshot shots
  rngState = (rngState + 0x6d2b79f5) >>> 0;
  let z = rngState;
  z = Math.imul(z ^ (z >>> 15), z | 1);
  z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
  return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
}
const rand = (a, b) => a + rng() * (b - a);

const s = {
  spot: 0, hour: DAY_START, day: 1, weather: rollWeather(rng),
  mode: 'aim', aim: 0, power: 0, powerDir: 1,
  bobber: { x: 0, y: 0, vx: 0, vy: 0 },
  lineTarget: null, approach: null, fight: null, catchCard: null,
  nibble: 0, biteTimer: 0, biteWindow: 0,
  castQuality: 0, castDist: 0,
  catches: [], basket: [], coins: 40,
  gear: { rod: 0, reel: 0, bait: 0, line: 0 },
  quest: QUESTS[0], questDone: false,
  shopOpen: false, helpOpen: false, paused: false, dayEnd: false,
  message: '', messageT: 0, ripples: [], particles: [],
  clouds: Array.from({ length: 7 }, (_, i) => ({
    x: rng() * PANEL_X, y: 46 + rng() * 150, scale: rand(0.7, 1.5),
    speed: rand(4, 11), alpha: rand(0.35, 0.8),
  })),
  ambient: Array.from({ length: 6 }, (_, i) => ({
    x: 380 + rng() * 520, depth: rng(), speed: rand(0.05, 0.13),
    phase: rng() * 9, species: SPECIES[i % SPECIES.length],
  })),
  shotMode: false,
};
Object.defineProperties(s, {
  // The renderer reads the hooked fish and tension straight off the state;
  // both live on the FightSession while a fight is running.
  hooked: { get: () => (s.fight ? s.fight.fish : null) },
  tension: { get: () => (s.fight ? s.fight.tension : 0) },
  stats: { get: () => statsFrom(s.gear) },
  basketValue: { get: () => s.basket.reduce((a, c) => a + c.value, 0) },
  dayValue: { get: () => s.catches.reduce((a, c) => a + c.value, 0) },
});

function toast(msg, seconds = 2.6) { s.message = msg; s.messageT = seconds; }

function splash(x, y, n = 16, color = 'rgba(230,245,255,0.9)') {
  for (let i = 0; i < n; i++) {
    s.particles.push({
      x, y, vx: rand(-90, 90), vy: rand(-230, -60), r: rand(1.6, 4),
      age: 0, life: rand(0.35, 0.8), color,
    });
  }
  s.ripples.push({ x, y: WATER_Y + 8, age: 0, life: 1.6 });
}

// ------------------------------------------------------------------ flow

function startCharge() {
  if (s.mode !== 'aim' || s.shopOpen || s.helpOpen || s.dayEnd) return;
  s.mode = 'charging'; s.power = 0; s.powerDir = 1;
}

function releaseCast() {
  if (s.mode !== 'charging') return;
  const { tip } = rodTip(s);
  const p = s.power;
  s.castQuality = p > 0.9 ? 1 : p > 0.72 ? 0.65 : p * 0.6;
  s.bobber = {
    x: tip.x, y: tip.y,
    vx: (260 + p * 430) * s.stats.castReach * Math.cos(s.aim * 0.5),
    vy: -(300 + p * 260) + s.aim * 190,
  };
  s.mode = 'casting';
  sfx.cast();
  if (p > 0.92) toast('Perfect cast — deep water!');
}

function landBobber() {
  s.bobber.y = WATER_Y + 6;
  s.castDist = Math.max(6, (s.bobber.x - 300) / 11);
  splash(s.bobber.x, WATER_Y + 4, 18);
  sfx.splash();
  const dawnDusk = (s.hour < 9 || s.hour > 16.5) ? 1.35 : 1;
  const wait = rand(2.6, 6.5) / (s.weather.bite * s.stats.biteSpeed * dawnDusk);
  s.biteTimer = wait;
  s.mode = 'waiting';
  s.approach = null;
}

function beginBite() {
  const rolled = rollCatch(rng, s.spot, s.hour, s.stats.baitLevel, s.castQuality);
  s.pendingCatch = rolled;
  s.mode = 'bite';
  s.biteWindow = s.stats.hookWindow;
  splash(s.bobber.x, WATER_Y + 2, 10);
  sfx.bite();
}

function hookFish() {
  const c = s.pendingCatch;
  s.fight = FightSession.hook(c, s.castDist, s.bobber.x, WATER_Y, rand);
  s.mode = 'fight';
  s.approach = null;
  splash(s.bobber.x, WATER_Y + 4, 22);
  sfx.hook();
  toast(`${c.species.name} on the line! Hold to reel — release on surges.`, 3.2);
}

function landFish() {
  const c = { species: s.hooked.species, kg: s.hooked.kg, value: s.hooked.value, spot: s.spot };
  s.catches.push(c);
  s.basket.push(c);
  s.catchCard = c;
  s.fight = null;
  s.lineTarget = null;
  s.mode = 'caught';
  splash(330, WATER_Y + 2, 26);
  sfx.fanfare(c.species.rarity);
  if (!s.questDone && s.quest.metric(s) >= s.quest.target) {
    s.questDone = true;
    s.coins += s.quest.reward;
    setTimeout(() => toast(`Quest complete: +${s.quest.reward}c`), 600);
  }
}

function loseFish(reason) {
  const name = s.hooked ? s.hooked.species.name : 'The fish';
  s.fight = null; s.lineTarget = null; s.mode = 'aim';
  if (reason === 'snap') { sfx.snap(); toast(`💥 Line snapped! The ${name} is gone. Upgrade line or release sooner.`, 3.4); }
  else { sfx.escape(); toast(`The ${name} shook the hook and slipped away…`, 3); }
}

function newDay() {
  s.day += 1;
  s.hour = DAY_START;
  s.catches = []; s.basket = [];
  s.quest = QUESTS[Math.floor(rng() * QUESTS.length)];
  s.questDone = false;
  s.weather = rollWeather(rng);
  s.dayEnd = false; s.mode = 'aim'; s.fight = null; s.lineTarget = null;
  toast(`Day ${s.day} — ${s.weather.name.toLowerCase()} skies over ${SPOTS[s.spot].name}.`);
}

function restartRun() {
  s.day = 0; s.coins = 40;
  s.gear = { rod: 0, reel: 0, bait: 0, line: 0 };
  newDay();
}

// ------------------------------------------------------------------ update

const keys = new Set();
let pointerHeld = false;
const reeling = () => pointerHeld || keys.has(' ');

// Referee one frame of the fight: hand FightSession the input and gear,
// play the effects it asks for, and settle the outcome it returns.
function updateFight(dt) {
  const outcome = s.fight.step(dt, {
    hold: reeling(),
    stats: s.stats,
    rand,
    waterY: WATER_Y,
    now: performance.now(),
    fx: {
      surge: x => { sfx.surge(); splash(x, WATER_Y + 4, 14); },
      reel: () => sfx.reel(),
      leap: x => splash(x, WATER_Y + 4, 12),
      ripple: x => s.ripples.push({ x, y: WATER_Y + 8, age: 0, life: 1.2 }),
    },
  });
  if (outcome === 'land') return landFish();
  if (outcome) return loseFish(outcome); // 'snap' | 'escape'
  s.lineTarget = s.fight.lineTarget;
}

function update(dt) {
  for (const p of s.particles) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 640 * dt; }
  s.particles = s.particles.filter(p => p.age < p.life);
  for (const r of s.ripples) r.age += dt;
  s.ripples = s.ripples.filter(r => r.age < r.life);
  if (s.messageT > 0) s.messageT -= dt;
  if (s.shotMode || s.paused || s.helpOpen || s.shopOpen) return;

  if (!s.dayEnd) {
    s.hour += dt * (DAY_END - DAY_START) / DAY_SECONDS;
    if (s.hour >= DAY_END) {
      s.hour = DAY_END; s.dayEnd = true;
      s.mode = 'aim'; s.fight = null; s.lineTarget = null;
    }
  }

  if (keys.has('arrowleft')) s.aim = Math.max(-1, s.aim - dt * 1.4);
  if (keys.has('arrowright')) s.aim = Math.min(1, s.aim + dt * 1.4);

  switch (s.mode) {
    case 'charging':
      s.power += s.powerDir * dt * 1.15;
      if (s.power >= 1) { s.power = 1; s.powerDir = -1; }
      if (s.power <= 0.04 && s.powerDir < 0) { s.power = 0.04; s.powerDir = 1; }
      break;
    case 'casting': {
      const b = s.bobber;
      b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      s.lineTarget = { x: b.x, y: b.y };
      if (b.y >= WATER_Y + 6 && b.vy > 0) { b.x = Math.min(b.x, PANEL_X - 60); landBobber(); }
      break;
    }
    case 'waiting': {
      s.lineTarget = { x: s.bobber.x, y: s.bobber.y };
      s.biteTimer -= dt;
      s.nibble = Math.max(0, s.nibble - dt);
      if (s.biteTimer < 1.6 && !s.approach) {
        const preview = rollCatch(rng, s.spot, s.hour, s.stats.baitLevel, s.castQuality);
        s.approach = { species: preview.species, x: s.bobber.x + rand(120, 190) };
        s.pendingCatch = preview;
      }
      if (s.approach) {
        s.approach.x += (s.bobber.x - s.approach.x) * dt * 0.9;
        if (Math.random() < dt * 0.8) { s.nibble = 0.35; sfx.nibble(); s.ripples.push({ x: s.bobber.x, y: WATER_Y + 8, age: 0, life: 1 }); }
      }
      if (s.biteTimer <= 0) beginBite();
      break;
    }
    case 'bite':
      s.lineTarget = { x: s.bobber.x, y: s.bobber.y };
      s.biteWindow -= dt;
      if (s.biteWindow <= 0) {
        s.mode = 'aim'; s.lineTarget = null; s.approach = null;
        toast('Too slow — it felt the hook and vanished.');
        sfx.escape();
      }
      break;
    case 'fight':
      updateFight(dt);
      break;
  }
}

// ------------------------------------------------------------------ input

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}

function press() {
  ensureAudio();
  if (s.helpOpen) { s.helpOpen = false; return; }
  if (s.dayEnd) { newDay(); return; }
  if (s.mode === 'caught') { s.mode = 'aim'; s.catchCard = null; return; }
  if (s.mode === 'bite') { hookFish(); return; }
  if (s.mode === 'aim' && !s.shopOpen) startCharge();
}

function release() {
  if (s.mode === 'charging') releaseCast();
}

canvas.addEventListener('pointerdown', e => {
  const p = canvasPos(e);
  ensureAudio();
  if (s.shopOpen) { shopClick(p); return; }
  // Spot tabs live in the panel.
  if (p.x > PANEL_X && p.y > 100 && p.y < 140) {
    const idx = Math.min(2, Math.floor((p.x - PANEL_X - 22) / ((W - PANEL_X - 36) / 3)));
    setSpot(idx);
    return;
  }
  pointerHeld = true;
  press();
});
window.addEventListener('pointerup', () => { pointerHeld = false; release(); });
canvas.addEventListener('pointermove', e => {
  const p = canvasPos(e);
  if (s.mode === 'aim' || s.mode === 'charging')
    s.aim = Math.max(-1, Math.min(1, (p.y - 330) / 260));
});

function setSpot(i) {
  if (i === s.spot || s.mode === 'fight') return;
  s.spot = i;
  s.mode = 'aim'; s.lineTarget = null; s.approach = null;
  toast(`${SPOTS[i].name} — ${SPOTS[i].note}`, 3.6);
}

function shopClick(p) {
  const L = shopLayout();
  const inside = r => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
  if (inside(L.close)) { s.shopOpen = false; return; }
  if (inside(L.sell) && s.basket.length) {
    s.coins += s.basketValue;
    toast(`Sold ${s.basket.length} fish for ${s.basketValue}c`);
    s.basket = [];
    sfx.coin();
    return;
  }
  for (const row of L.rows) {
    if (!inside(row)) continue;
    const price = nextPrice(row.gear, s.gear[row.gear.id]);
    if (price !== null && s.coins >= price) {
      s.coins -= price;
      s.gear[row.gear.id] += 1;
      toast(`${row.gear.tiers[s.gear[row.gear.id]]} — ${row.gear.blurb(s.gear[row.gear.id])}`, 3.2);
      sfx.buy();
    } else if (price !== null) {
      toast(`Need ${price}c — sell fish or catch more.`);
    }
    return;
  }
}

window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === ' ' || k.startsWith('arrow')) e.preventDefault();
  if (e.repeat) return;
  keys.add(k);
  ensureAudio();
  if (k === 'h') { s.helpOpen = !s.helpOpen; return; }
  if (k === 'p') { s.paused = !s.paused; return; }
  if (k === 'r') { restartRun(); return; }
  if (k === 's' && s.mode !== 'fight') { s.shopOpen = !s.shopOpen; return; }
  if (['1', '2', '3'].includes(k)) { setSpot(Number(k) - 1); return; }
  if (k === ' ') press();
});
window.addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  keys.delete(k);
  if (k === ' ') release();
});

// ------------------------------------------------------------------ shots
// Deterministic scenes for screenshots: the real renderer, frozen state.

function fakeCatch(id, kg, value, spot) {
  return { species: speciesById(id), kg, value, spot };
}

function applyShot(name) {
  s.shotMode = true;
  if (name === 'fight') {
    s.spot = 2; s.hour = 18.35;
    s.gear = { rod: 1, reel: 1, bait: 1, line: 1 };
    s.coins = 186;
    s.catches = [fakeCatch('cliffbass', 2.41, 118, 2), fakeCatch('lanternfish', 0.42, 27, 2), fakeCatch('tidemackerel', 1.73, 161, 2)];
    s.basket = [...s.catches];
    s.quest = QUESTS[1];
    const sp = speciesById('stormmarlin');
    s.mode = 'fight';
    s.fight = FightSession.posed({
      species: sp, kg: 8.4, value: 2016, size: 104, stamina: 0.42, dist: 34,
      x: 716, y: 352, facing: -1, angle: -0.42, pattern: 'surge', patternT: 1, leap: 1, leapT: 9,
    }, 68);
    s.lineTarget = { x: 636, y: 388 }; // the marlin's mouth, rotated with its leap
    splash(716, WATER_Y + 4, 30);
    s.ripples.push({ x: 716, y: WATER_Y + 10, age: 0.25, life: 1.6 }, { x: 640, y: WATER_Y + 16, age: 0.5, life: 1.6 });
    toast('Storm Marlin on the line! Hold to reel — release on surges.', 99);
  } else if (name === 'cast') {
    s.spot = 0; s.hour = 6.45;
    s.gear = { rod: 1, reel: 0, bait: 1, line: 0 };
    s.coins = 94;
    s.catches = [fakeCatch('dawnminnow', 0.31, 6, 0), fakeCatch('pierperch', 1.12, 27, 0)];
    s.basket = [...s.catches];
    s.mode = 'casting';
    s.bobber = { x: 648, y: 238, vx: 420, vy: 60 };
    s.lineTarget = { x: 648, y: 238 };
    s.approach = { species: speciesById('copperdace'), x: 742 };
    s.ripples.push({ x: 742, y: WATER_Y + 10, age: 0.3, life: 1.6 });
    toast('Perfect cast — deep water!', 99);
  } else if (name === 'catch') {
    s.spot = 1; s.hour = 7.2;
    s.gear = { rod: 1, reel: 1, bait: 2, line: 0 };
    s.coins = 231;
    s.catches = [fakeCatch('mangrovecat', 1.94, 71, 1), fakeCatch('reedpike', 1.37, 58, 1),
      fakeCatch('pierperch', 0.88, 21, 1), fakeCatch('emberkoi', 1.86, 248, 1)];
    s.basket = [...s.catches];
    s.quest = QUESTS[2]; s.questDone = true;
    s.mode = 'caught';
    s.catchCard = s.catches[3];
  } else if (name === 'shop') {
    s.spot = 0; s.hour = 17.6;
    s.gear = { rod: 1, reel: 1, bait: 1, line: 0 };
    s.coins = 342;
    s.catches = [fakeCatch('pierperch', 1.24, 29, 0), fakeCatch('copperdace', 0.74, 21, 0), fakeCatch('cliffbass', 3.08, 149, 2)];
    s.basket = [...s.catches];
    s.shopOpen = true;
    s.mode = 'aim';
  }
}

const shot = params.get('shot');
if (shot) applyShot(shot);
else toast('🏮 Lantern Tide — hold Click to charge your first cast. H for help.', 4.5);

// ------------------------------------------------------------------ loop

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  drawFrame(ctx, s, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
