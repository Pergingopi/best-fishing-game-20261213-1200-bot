// render.js — every pixel of Lantern Tide: sky, water, the three spots, the
// angler, line physics visuals, HUD panel, tension meter and overlays.
// main.js owns state and rules; this file only reads state and draws it.

import { SPOTS, skyAt, sunAt, formatClock, phaseName } from './world.js';
import { RARITY } from './species.js';
import { GEAR, nextPrice, MAX_LEVEL } from './shop.js';
import { drawFish } from './fish.js';

export const W = 1280, H = 720;
export const PANEL_X = 968;          // right-hand log/shop panel starts here
export const WATER_Y = 468;
const FONT = '"Segoe UI", system-ui, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';

export function fisherBase(spot) {
  return spot === 2 ? { x: 196, feetY: 404 } : { x: 188, feetY: 452 };
}

/** Rod tip position; the rod bends toward the fish as tension climbs. */
export function rodTip(s) {
  const f = fisherBase(s.spot);
  const hand = { x: f.x + 26, y: f.feetY - 96 };
  let angle = -0.72 + s.aim * 0.55;                       // aim raises/lowers the cast
  if (s.mode === 'fight') angle = -0.55 + (s.tension / 100) * 0.5;
  if (s.mode === 'charging') angle = -0.72 - s.power * 0.35;
  const len = 168;
  return { hand, tip: { x: hand.x + Math.cos(angle) * len, y: hand.y + Math.sin(angle) * len }, angle };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, { font = FONT, weight = 400, align = 'left' } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

// ---------------------------------------------------------------- scenery

function drawSky(ctx, s, t) {
  const sky = skyAt(s.hour);
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, sky.top); g.addColorStop(1, sky.horizon);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, PANEL_X, WATER_Y);

  // Stars fade in after dusk.
  const night = Math.min(1, Math.max(0, (s.hour - 19.6) / 1.2));
  if (night > 0) {
    ctx.fillStyle = `rgba(255,255,255,${0.85 * night})`;
    for (let i = 0; i < 90; i++) {
      const sx = (i * 173.3) % PANEL_X, sy = (i * 97.7) % 300;
      const tw = 0.5 + 0.5 * Math.sin(t * 2 + i * 1.7);
      ctx.globalAlpha = night * (0.35 + 0.65 * tw);
      ctx.fillRect(sx, sy, i % 7 === 0 ? 2.4 : 1.4, i % 7 === 0 ? 2.4 : 1.4);
    }
    ctx.globalAlpha = 1;
    // Moon.
    const mx = 800, my = 92;
    const mg = ctx.createRadialGradient(mx, my, 8, mx, my, 90);
    mg.addColorStop(0, `rgba(230,238,255,${0.5 * night})`); mg.addColorStop(1, 'rgba(230,238,255,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, 90, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#eef2fb';
    ctx.beginPath(); ctx.arc(mx, my, 27, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(180,195,220,0.6)';
    for (const [cx, cy, cr] of [[-8, -4, 6], [9, 7, 4.5], [3, -12, 3.5]]) {
      ctx.beginPath(); ctx.arc(mx + cx, my + cy, cr, 0, Math.PI * 2); ctx.fill();
    }
  }

  const sun = sunAt(s.hour, PANEL_X, WATER_Y);
  if (sun) {
    const glow = ctx.createRadialGradient(sun.x, sun.y, 10, sun.x, sun.y, 230);
    glow.addColorStop(0, sky.glow); glow.addColorStop(1, 'rgba(255,220,160,0)');
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 230, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff3d0';
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffe9ae';
    ctx.beginPath(); ctx.arc(sun.x, sun.y, 24, 0, Math.PI * 2); ctx.fill();
  }

  // Clouds drift with the weather's wind (blurred so the blobs merge).
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.filter = 'blur(7px)';
  for (const c of s.clouds) {
    const cx = ((c.x + t * c.speed * s.weather.wind) % (PANEL_X + 260)) - 130;
    ctx.globalAlpha = c.alpha * (1 - night * 0.75);
    for (const [ox, oy, r] of [[0, 0, 34], [34, 6, 26], [-36, 8, 24], [12, -12, 24]]) {
      ctx.beginPath();
      ctx.ellipse(cx + ox * c.scale, c.y + oy * c.scale, r * c.scale * 1.5, r * c.scale * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.filter = 'none';
  ctx.globalAlpha = 1;

  // Birds at dawn and golden hour.
  if ((s.hour < 9 || (s.hour > 16.5 && s.hour < 19.5))) {
    ctx.strokeStyle = 'rgba(40,50,70,0.7)';
    ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const bx = ((i * 211 + t * 26) % (PANEL_X + 80)) - 40;
      const by = 90 + i * 26 + Math.sin(t * 1.3 + i) * 7;
      const flap = Math.sin(t * 7 + i * 2) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 11, by - flap); ctx.quadraticCurveTo(bx - 4, by + 3, bx, by);
      ctx.quadraticCurveTo(bx + 4, by + 3, bx + 11, by - flap);
      ctx.stroke();
    }
  }

  // Layered hills / headlands.
  const spot = SPOTS[s.spot];
  ctx.fillStyle = spot.hill; ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= PANEL_X; x += 24)
    ctx.lineTo(x, WATER_Y - 96 - Math.sin(x * 0.006 + s.spot * 2.1) * 52 - Math.sin(x * 0.017) * 18);
  ctx.lineTo(PANEL_X, WATER_Y); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= PANEL_X; x += 24)
    ctx.lineTo(x, WATER_Y - 40 - Math.sin(x * 0.009 + 3 + s.spot) * 34 - Math.sin(x * 0.023) * 9);
  ctx.lineTo(PANEL_X, WATER_Y); ctx.closePath(); ctx.fill();
  ctx.globalAlpha = 1;
}

function drawWater(ctx, s, t) {
  const spot = SPOTS[s.spot];
  const sky = skyAt(s.hour);
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, spot.water[0]); g.addColorStop(1, spot.water[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_Y, PANEL_X, H - WATER_Y);
  // Horizon sheen from the sky.
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = sky.horizon;
  ctx.fillRect(0, WATER_Y, PANEL_X, 10);
  ctx.globalAlpha = 1;

  // Sun glitter column.
  const sun = sunAt(s.hour, PANEL_X, WATER_Y);
  if (sun) {
    for (let i = 0; i < 46; i++) {
      const y = WATER_Y + 12 + i * 5.2;
      const spread = 14 + i * 2.6;
      const x = sun.x + Math.sin(t * 2.4 + i * 2.7) * spread * 0.55;
      ctx.strokeStyle = `rgba(255,226,160,${0.5 - i * 0.009})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(x - spread * 0.4, y); ctx.lineTo(x + spread * 0.4, y); ctx.stroke();
    }
  }

  // Rolling wave strokes.
  for (let row = 0; row < 9; row++) {
    const y = WATER_Y + 22 + row * 27;
    ctx.strokeStyle = `rgba(255,255,255,${0.16 - row * 0.012})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= PANEL_X; x += 16) {
      const yy = y + Math.sin(x * 0.02 + t * (1.1 + row * 0.13) + row * 1.9) * 3.2;
      x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // Ambient fish gliding under the surface.
  for (const f of s.ambient) {
    const fx = f.x + Math.sin(t * f.speed + f.phase) * 60;
    const fy = WATER_Y + 46 + f.depth * 150 + Math.sin(t * 0.9 + f.phase) * 8;
    drawFish(ctx, f.species, fx, fy, 30 + f.depth * 26, Math.cos(t * f.speed + f.phase) >= 0 ? 1 : -1,
      t * 5 + f.phase, { alpha: 0.4, silhouette: true });
  }
}

function drawForeground(ctx, s, t) {
  const f = fisherBase(s.spot);
  if (s.spot === 0) {
    // Wooden pier: deck planks, posts into the water, rope rail.
    ctx.fillStyle = '#6e4f33';
    ctx.fillRect(0, f.feetY, 300, 16);
    ctx.fillStyle = '#7d5a3a';
    for (let x = 4; x < 300; x += 34) ctx.fillRect(x, f.feetY, 30, 5);
    ctx.fillStyle = '#543c26';
    for (const px of [26, 128, 232, 288]) ctx.fillRect(px, f.feetY + 10, 13, 150);
    ctx.strokeStyle = 'rgba(230,215,180,0.75)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(8, f.feetY - 52);
    ctx.quadraticCurveTo(150, f.feetY - 30, 296, f.feetY - 52); ctx.stroke();
    ctx.fillStyle = '#543c26';
    ctx.fillRect(6, f.feetY - 56, 8, 56); ctx.fillRect(292, f.feetY - 56, 8, 56);
  } else if (s.spot === 1) {
    // Mangrove bank: mud shelf, arching roots, canopy overhead.
    ctx.fillStyle = '#4a3d2c';
    ctx.beginPath();
    ctx.moveTo(0, f.feetY + 6); ctx.lineTo(310, f.feetY + 6);
    ctx.quadraticCurveTo(340, WATER_Y + 40, 300, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5d4a33'; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      ctx.lineWidth = 9 - i;
      ctx.beginPath();
      ctx.moveTo(40 + i * 46, f.feetY - 66 + i * 8);
      ctx.quadraticCurveTo(70 + i * 48, WATER_Y + 30, 96 + i * 44, WATER_Y + 96);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(38,84,58,0.92)';
    for (const [cx, cy, r] of [[40, 26, 92], [170, 8, 110], [300, 34, 78], [96, 66, 66]]) {
      ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.35, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(64,128,84,0.85)';
    for (const [cx, cy, r] of [[90, 40, 58], [230, 30, 64]]) {
      ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.3, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    // Rocky cliff shoulder above deep water.
    ctx.fillStyle = '#5a5f74';
    ctx.beginPath();
    ctx.moveTo(0, f.feetY); ctx.lineTo(268, f.feetY);
    ctx.lineTo(330, WATER_Y + 66); ctx.lineTo(306, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6d7290';
    ctx.beginPath();
    ctx.moveTo(0, f.feetY); ctx.lineTo(268, f.feetY); ctx.lineTo(296, WATER_Y + 30);
    ctx.lineTo(120, WATER_Y + 6); ctx.lineTo(0, WATER_Y - 6); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(30,34,52,0.5)'; ctx.lineWidth = 3;
    for (const [x1, y1, x2, y2] of [[60, 430, 150, 520], [180, 420, 250, 560], [30, 520, 130, 640]]) {
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(90,140,90,0.9)';
    for (let i = 0; i < 14; i++) {
      const gx = 16 + i * 19, gy = f.feetY - 2;
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx + 3, gy - 16, gx + 8, gy - 20);
      ctx.quadraticCurveTo(gx + 6, gy - 8, gx + 9, gy); ctx.fill();
    }
  }

  // Reeds in the near corners.
  ctx.strokeStyle = 'rgba(24,52,44,0.9)'; ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const x = PANEL_X - 14 - i * 13, sway = Math.sin(t * 1.4 + i) * 5;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, H);
    ctx.quadraticCurveTo(x + sway * 0.4, H - 70, x + sway, H - 118 - (i % 4) * 16); ctx.stroke();
  }

  drawLanternPost(ctx, s, t);
  drawAngler(ctx, s, t);
}

function drawLanternPost(ctx, s, t) {
  const f = fisherBase(s.spot);
  const x = f.x - 92, topY = f.feetY - 148;
  ctx.fillStyle = '#4a3623';
  ctx.fillRect(x, topY, 8, 148);
  ctx.fillRect(x, topY, 34, 7);
  const night = Math.min(1, Math.max(0, (s.hour - 17.8) / 1.6)) * 0.92 + 0.04;
  const flicker = 0.9 + Math.sin(t * 11) * 0.05 + Math.sin(t * 23.7) * 0.05;
  const lx = x + 30, ly = topY + 22;
  const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, 120);
  glow.addColorStop(0, `rgba(255,196,96,${0.55 * night * flicker})`);
  glow.addColorStop(1, 'rgba(255,196,96,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(lx, ly, 120, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#33241a'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 30, topY + 7); ctx.lineTo(lx, ly - 12); ctx.stroke();
  ctx.fillStyle = '#2e2118';
  rr(ctx, lx - 11, ly - 13, 22, 27, 4); ctx.fill();
  ctx.fillStyle = `rgba(255,214,130,${0.55 + 0.45 * night})`;
  rr(ctx, lx - 7, ly - 9, 14, 19, 3); ctx.fill();
  ctx.fillStyle = '#fff2c8';
  ctx.beginPath(); ctx.ellipse(lx, ly + 2, 3.4, 6 * flicker, 0, 0, Math.PI * 2); ctx.fill();
}

function drawAngler(ctx, s, t) {
  const f = fisherBase(s.spot);
  const bob = Math.sin(t * 1.6) * 1.6;
  const hipY = f.feetY - 52 + bob, shoulderY = f.feetY - 96 + bob;
  ctx.lineCap = 'round';
  // Legs + boots.
  ctx.strokeStyle = '#3d4a5c'; ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(f.x - 4, hipY); ctx.lineTo(f.x - 16, f.feetY - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(f.x + 6, hipY); ctx.lineTo(f.x + 20, f.feetY - 4); ctx.stroke();
  ctx.fillStyle = '#2b2119';
  ctx.fillRect(f.x - 28, f.feetY - 7, 24, 7);
  ctx.fillRect(f.x + 12, f.feetY - 7, 26, 7);
  // Coat.
  ctx.fillStyle = '#b5563c';
  ctx.beginPath();
  ctx.moveTo(f.x - 20, hipY + 12);
  ctx.quadraticCurveTo(f.x - 24, shoulderY + 6, f.x - 12, shoulderY - 4);
  ctx.lineTo(f.x + 16, shoulderY - 4);
  ctx.quadraticCurveTo(f.x + 26, shoulderY + 20, f.x + 20, hipY + 12);
  ctx.quadraticCurveTo(f.x, hipY + 20, f.x - 20, hipY + 12);
  ctx.fill();
  ctx.fillStyle = '#9c4630';
  ctx.fillRect(f.x - 20, hipY + 2, 42, 7); // belt
  // Scarf.
  ctx.fillStyle = '#e8b64c';
  ctx.beginPath(); ctx.ellipse(f.x + 2, shoulderY - 2, 15, 7, 0.15, 0, Math.PI * 2); ctx.fill();
  const scarfWave = Math.sin(t * 2.6) * 5;
  ctx.beginPath();
  ctx.moveTo(f.x - 10, shoulderY);
  ctx.quadraticCurveTo(f.x - 34, shoulderY + 10 + scarfWave, f.x - 40, shoulderY + 30 + scarfWave);
  ctx.lineTo(f.x - 26, shoulderY + 34 + scarfWave);
  ctx.quadraticCurveTo(f.x - 20, shoulderY + 16, f.x - 4, shoulderY + 8);
  ctx.fill();
  // Head + hat.
  ctx.fillStyle = '#e8b58c';
  ctx.beginPath(); ctx.arc(f.x + 4, shoulderY - 20, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#31556b';
  ctx.beginPath(); ctx.ellipse(f.x + 4, shoulderY - 30, 25, 7, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(f.x + 4, shoulderY - 32, 15, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#e8b64c'; ctx.fillRect(f.x - 11, shoulderY - 34, 30, 5);
  // Arms to the rod handle.
  const { hand } = rodTip(s);
  ctx.strokeStyle = '#a34c34'; ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(f.x + 12, shoulderY + 8);
  ctx.quadraticCurveTo(f.x + 34, shoulderY + 26, hand.x, hand.y + bob * 0.4); ctx.stroke();
  ctx.strokeStyle = '#8f4028';
  ctx.beginPath(); ctx.moveTo(f.x + 8, shoulderY + 14);
  ctx.quadraticCurveTo(f.x + 28, shoulderY + 38, hand.x - 14, hand.y + 16); ctx.stroke();
  ctx.fillStyle = '#e8b58c';
  ctx.beginPath(); ctx.arc(hand.x, hand.y + bob * 0.4, 6.5, 0, Math.PI * 2); ctx.fill();
  // Creel basket at the feet.
  ctx.fillStyle = '#8a6a42';
  ctx.beginPath();
  ctx.moveTo(f.x - 66, f.feetY - 26); ctx.lineTo(f.x - 30, f.feetY - 26);
  ctx.lineTo(f.x - 36, f.feetY); ctx.lineTo(f.x - 60, f.feetY); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,42,24,0.7)'; ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(f.x - 66 + i * 2, f.feetY - 26 + i * 7);
    ctx.lineTo(f.x - 30 - i * 2, f.feetY - 26 + i * 7); ctx.stroke();
  }
  if (s.catches.length > 0) { // a tail poking out of the creel
    ctx.fillStyle = '#7fa8b8';
    ctx.beginPath();
    ctx.moveTo(f.x - 48, f.feetY - 26); ctx.lineTo(f.x - 60, f.feetY - 46);
    ctx.lineTo(f.x - 46, f.feetY - 40); ctx.lineTo(f.x - 36, f.feetY - 48);
    ctx.lineTo(f.x - 38, f.feetY - 26); ctx.closePath(); ctx.fill();
  }
}

// ---------------------------------------------------------------- line & fish

function drawLineAndBobber(ctx, s, t) {
  const { hand, tip } = rodTip(s);
  // Rod blank, bending with tension.
  const bend = s.mode === 'fight' ? s.tension / 100 : s.mode === 'charging' ? s.power * 0.6 : 0.08;
  ctx.strokeStyle = '#4a3220'; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const t0 = i / 5, t1 = (i + 1) / 5;
    const bendAt = u => ({
      x: hand.x + (tip.x - hand.x) * u + Math.sin(u * Math.PI * 0.5) * bend * 26,
      y: hand.y + (tip.y - hand.y) * u + u * u * bend * 34,
    });
    const a = bendAt(t0), b = bendAt(t1);
    ctx.lineWidth = 5.5 - i * 0.85;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  }
  // Reel.
  ctx.fillStyle = '#c9a24d';
  ctx.beginPath(); ctx.arc(hand.x - 4, hand.y + 13, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a6a2a';
  ctx.beginPath(); ctx.arc(hand.x - 4, hand.y + 13, 3.4, 0, Math.PI * 2); ctx.fill();

  const target = s.lineTarget;
  if (!target) return;
  const dist = Math.hypot(target.x - tip.x, target.y - tip.y);
  const taut = s.mode === 'fight' ? s.tension / 100 : 0.15;
  const sag = dist * 0.14 * (1 - taut * 0.92);
  const midX = (tip.x + target.x) / 2, midY = Math.max(tip.y, target.y) + sag * 0.4 + sag * 0.35;
  ctx.strokeStyle = s.mode === 'fight' && s.tension > 82
    ? 'rgba(255,90,70,0.95)' : 'rgba(245,250,255,0.85)';
  ctx.lineWidth = s.mode === 'fight' ? 2.2 : 1.6;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(midX, midY, target.x, target.y);
  ctx.stroke();

  if (s.mode === 'casting' || s.mode === 'waiting' || s.mode === 'bite') {
    // Bobber: red top, white belly, dipping on nibbles.
    const dip = s.mode === 'bite' ? 7 : s.nibble > 0 ? Math.sin(t * 30) * 3 : Math.sin(t * 2.2) * 2;
    const bx = target.x, by = target.y + dip;
    ctx.fillStyle = '#f4f1e6';
    ctx.beginPath(); ctx.ellipse(bx, by + 3, 8, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8433a';
    ctx.beginPath(); ctx.ellipse(bx, by - 2, 8, 6, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#d8433a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(bx, by - 6); ctx.lineTo(bx, by - 15); ctx.stroke();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.arc(bx, by - 16, 3.4, 0, Math.PI * 2); ctx.fill();
  }
  if (s.mode === 'bite') {
    const pop = 1 + Math.sin(t * 18) * 0.12;
    ctx.save();
    ctx.translate(target.x + 26, target.y - 58);
    ctx.scale(pop, pop);
    ctx.fillStyle = '#ffd34d';
    ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 5;
    ctx.font = `900 54px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.strokeText('!', 0, 0);
    ctx.fillText('!', 0, 0);
    ctx.restore();
    text(ctx, 'HOOK IT!  [Space / Click]', target.x + 26, target.y - 92, 19, '#ffffff',
      { weight: 800, align: 'center' });
  }
}

function drawRipplesAndParticles(ctx, s) {
  for (const r of s.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - r.age / r.life)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 8 + r.age * 46, (8 + r.age * 46) * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const p of s.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- HUD

function drawAimGuide(ctx, s) {
  if (s.mode !== 'aim' && s.mode !== 'charging') return;
  const { tip } = rodTip(s);
  const power = s.mode === 'charging' ? s.power : 0.45;
  const vx = (260 + power * 430) * s.stats.castReach * Math.cos(s.aim * 0.5);
  const vy = -(300 + power * 260) + s.aim * 190;
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  let x = tip.x, y = tip.y, dx = vx, dy = vy;
  for (let i = 0; i < 26; i++) {
    const dt = 0.055;
    dy += 620 * dt; x += dx * dt; y += dy * dt;
    if (y > WATER_Y + 6) break;
    if (i % 2 === 0) { ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); }
  }
  if (s.mode === 'charging') {
    // Power arc around the angler.
    const f = fisherBase(s.spot);
    ctx.strokeStyle = 'rgba(10,25,35,0.55)'; ctx.lineWidth = 13;
    ctx.beginPath(); ctx.arc(f.x + 30, f.feetY - 90, 74, -2.4, -0.5); ctx.stroke();
    const grad = ctx.createLinearGradient(f.x - 40, 0, f.x + 110, 0);
    grad.addColorStop(0, '#7fd08a'); grad.addColorStop(0.65, '#ffd34d'); grad.addColorStop(1, '#ff7a5c');
    ctx.strokeStyle = grad;
    ctx.beginPath(); ctx.arc(f.x + 30, f.feetY - 90, 74, -2.4, -2.4 + s.power * 1.9); ctx.stroke();
    text(ctx, 'POWER', f.x + 30, f.feetY - 176, 15, '#ffffff', { weight: 800, align: 'center' });
    if (s.power > 0.92) text(ctx, 'PERFECT ZONE', f.x + 30, f.feetY - 196, 15, '#ffd34d', { weight: 800, align: 'center' });
  }
}

function drawFightHud(ctx, s, t) {
  if (s.mode !== 'fight' || !s.hooked) return;
  const x = 292, y = 646, w = 470, h = 26;
  ctx.fillStyle = 'rgba(8,22,32,0.72)';
  rr(ctx, x - 16, y - 64, w + 32, 112, 14); ctx.fill();
  text(ctx, 'LINE TENSION', x, y - 38, 16, '#cfe4ee', { weight: 800 });
  const hint = s.hooked.pattern === 'surge' ? 'IT SURGES — RELEASE!'
    : s.hooked.pattern === 'telegraph' ? 'It gathers itself… ease off'
    : s.hooked.pattern === 'rest' ? 'It rests — REEL! [hold Space]' : 'Steady… reel in bursts';
  text(ctx, hint, x + w, y - 38, 16,
    s.hooked.pattern === 'surge' ? '#ff8a70' : '#ffd34d', { weight: 800, align: 'right' });
  // Zones: green safe, amber strain, red snap.
  const zones = [[0, 0.55, '#57b96a'], [0.55, 0.82, '#e8b64c'], [0.82, 1, '#d8433a']];
  for (const [a, b, c] of zones) {
    ctx.fillStyle = c;
    ctx.fillRect(x + a * w, y, (b - a) * w, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 6); ctx.stroke();
  const nx = x + (s.tension / 100) * w;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(nx, y - 9); ctx.lineTo(nx - 8, y - 22); ctx.lineTo(nx + 8, y - 22); ctx.closePath(); ctx.fill();
  ctx.fillRect(nx - 2, y - 4, 4, h + 8);
  if (s.tension > 82) {
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 16);
    text(ctx, '⚠ LINE ABOUT TO SNAP ⚠', x + w / 2, y + h + 24, 17, '#ff8a70', { weight: 900, align: 'center' });
    ctx.globalAlpha = 1;
  }
  // Fish stamina + distance.
  text(ctx, `${s.hooked.species.name} stamina`, x, y + h + 24, 14, '#cfe4ee', { weight: 700 });
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  rr(ctx, x + 168, y + h + 11, 190, 12, 6); ctx.fill();
  ctx.fillStyle = '#5fb6e8';
  rr(ctx, x + 168, y + h + 11, 190 * Math.max(0, s.hooked.stamina), 12, 6); ctx.fill();
  text(ctx, `${Math.max(0, s.hooked.dist).toFixed(1)} m`, x + w, y + h + 24, 15, '#ffffff',
    { weight: 800, align: 'right' });
}

function drawPanel(ctx, s) {
  const x = PANEL_X;
  const g = ctx.createLinearGradient(x, 0, W, 0);
  g.addColorStop(0, '#12242f'); g.addColorStop(1, '#0b1a23');
  ctx.fillStyle = g;
  ctx.fillRect(x, 0, W - x, H);
  ctx.fillStyle = '#e8b64c';
  ctx.fillRect(x, 0, 3, H);
  const px = x + 22, pw = W - x - 44;

  text(ctx, '🏮 LANTERN TIDE', px, 42, 27, '#f4d58a', { font: SERIF, weight: 700 });
  text(ctx, `${SPOTS[s.spot].name} · ${formatClock(s.hour)} ${phaseName(s.hour)}`, px, 68, 16, '#cfe4ee', { weight: 700 });
  text(ctx, `${s.weather.name} · Day ${s.day}`, px, 90, 14, '#8fb2c4');

  // Spot tabs.
  SPOTS.forEach((spot, i) => {
    const tx = px + i * ((pw + 8) / 3);
    ctx.fillStyle = i === s.spot ? '#e8b64c' : 'rgba(255,255,255,0.10)';
    rr(ctx, tx, 104, pw / 3 - 6, 30, 8); ctx.fill();
    text(ctx, `${i + 1} ${spot.name.split(' ')[0]}`, tx + (pw / 3 - 6) / 2, 124, 14,
      i === s.spot ? '#23180a' : '#cfe4ee', { weight: 800, align: 'center' });
  });

  // The catch counter the whole day is judged by.
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  rr(ctx, px, 148, pw, 86, 12); ctx.fill();
  text(ctx, 'CATCHES', px + 16, 176, 15, '#8fb2c4', { weight: 800 });
  text(ctx, String(s.catches.length), px + 16, 222, 46, '#ffffff', { weight: 900 });
  text(ctx, `basket ${s.basketValue}c`, px + 96, 196, 17, '#ffd34d', { weight: 800 });
  text(ctx, `coins ${s.coins}c`, px + 96, 220, 17, '#7fd08a', { weight: 800 });

  // Catch log, newest first.
  text(ctx, 'CATCH LOG', px, 262, 15, '#8fb2c4', { weight: 800 });
  if (s.catches.length === 0)
    text(ctx, 'No fish yet — cast into the light.', px, 288, 15, '#6d8a9c');
  s.catches.slice(-5).reverse().forEach((c, i) => {
    const y = 288 + i * 30;
    ctx.fillStyle = RARITY[c.species.rarity].color;
    ctx.beginPath(); ctx.arc(px + 7, y - 5, 6, 0, Math.PI * 2); ctx.fill();
    text(ctx, c.species.name, px + 22, y, 16, '#eef6fa', { weight: 700 });
    text(ctx, `${c.kg.toFixed(2)} kg · ${c.value}c`, px + pw, y, 15, '#ffd34d',
      { weight: 700, align: 'right' });
  });

  const qy = 452;
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  rr(ctx, px, qy, pw, 58, 12); ctx.fill();
  text(ctx, s.questDone ? '✓ QUEST COMPLETE' : 'DAILY QUEST', px + 14, qy + 23, 13,
    s.questDone ? '#7fd08a' : '#8fb2c4', { weight: 800 });
  text(ctx, `${Math.min(s.quest.metric(s), s.quest.target)}/${s.quest.target} · +${s.quest.reward}c`,
    px + pw - 14, qy + 23, 14, '#ffd34d', { weight: 800, align: 'right' });
  text(ctx, s.quest.text, px + 14, qy + 46, 16, '#eef6fa', { weight: 700 });

  // Mini shop: next upgrade prices always on screen.
  text(ctx, 'SHOP  [S]  — next upgrades', px, 542, 15, '#8fb2c4', { weight: 800 });
  GEAR.forEach((gear, i) => {
    const y = 568 + i * 27;
    const lvl = s.gear[gear.id];
    const price = nextPrice(gear, lvl);
    text(ctx, `${gear.icon} ${gear.tiers[lvl]}`, px, y, 15, '#eef6fa');
    text(ctx, price === null ? 'MAX' : `→ ${price}c`, px + pw, y, 15,
      price !== null && s.coins >= price ? '#7fd08a' : '#8fb2c4', { weight: 800, align: 'right' });
  });
  text(ctx, 'Hold click/Space: cast · H help · R restart', px, 700, 13.5, '#6d8a9c');
}

// ---------------------------------------------------------------- overlays

export function shopLayout() {
  const x = 150, y = 96, w = 668;
  const rows = GEAR.map((gear, i) => ({ gear, x: x + 28, y: y + 150 + i * 84, w: w - 56, h: 72 }));
  return {
    x, y, w, h: 540, rows,
    sell: { x: x + 28, y: y + 492, w: 300, h: 40 },
    close: { x: x + w - 190, y: y + 492, w: 162, h: 40 },
  };
}

function drawShop(ctx, s) {
  if (!s.shopOpen) return;
  ctx.fillStyle = 'rgba(4,14,20,0.62)';
  ctx.fillRect(0, 0, PANEL_X, H);
  const L = shopLayout();
  ctx.fillStyle = '#142a36';
  rr(ctx, L.x, L.y, L.w, L.h, 18); ctx.fill();
  ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 2.5;
  rr(ctx, L.x, L.y, L.w, L.h, 18); ctx.stroke();
  text(ctx, '⚓ Harbour Shop', L.x + 28, L.y + 50, 32, '#f4d58a', { font: SERIF, weight: 700 });
  text(ctx, `coins ${s.coins}c   ·   basket ${s.basketValue}c (${s.basket.length} fish)   ·   day's catch value ${s.dayValue}c`,
    L.x + 28, L.y + 82, 17, '#cfe4ee', { weight: 700 });
  text(ctx, 'Sell the basket, then upgrade — every tier changes how the fishing feels.',
    L.x + 28, L.y + 108, 15, '#8fb2c4');
  for (const row of L.rows) {
    const lvl = s.gear[row.gear.id];
    const price = nextPrice(row.gear, lvl);
    const afford = price !== null && s.coins >= price;
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    rr(ctx, row.x, row.y, row.w, row.h, 12); ctx.fill();
    text(ctx, `${row.gear.icon} ${row.gear.tiers[lvl]}`, row.x + 18, row.y + 30, 20, '#ffffff', { weight: 800 });
    text(ctx, row.gear.blurb(lvl), row.x + 18, row.y + 56, 14.5, '#8fb2c4');
    // Level pips.
    for (let i = 0; i <= MAX_LEVEL; i++) {
      ctx.fillStyle = i <= lvl ? '#e8b64c' : 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(row.x + 330 + i * 22, row.y + 26, 7, 0, Math.PI * 2); ctx.fill();
    }
    if (price === null) {
      text(ctx, 'MAX TIER', row.x + row.w - 18, row.y + 42, 18, '#e8b64c', { weight: 900, align: 'right' });
    } else {
      ctx.fillStyle = afford ? '#57b96a' : 'rgba(255,255,255,0.14)';
      rr(ctx, row.x + row.w - 208, row.y + 14, 190, 44, 10); ctx.fill();
      text(ctx, `Buy ${row.gear.tiers[lvl + 1]}`, row.x + row.w - 113, row.y + 34, 15,
        afford ? '#0c2412' : '#8fb2c4', { weight: 800, align: 'center' });
      text(ctx, `${price}c`, row.x + row.w - 113, row.y + 52, 15,
        afford ? '#0c2412' : '#ffd34d', { weight: 900, align: 'center' });
    }
  }
  ctx.fillStyle = s.basket.length ? '#e8b64c' : 'rgba(255,255,255,0.14)';
  rr(ctx, L.sell.x, L.sell.y, L.sell.w, L.sell.h, 10); ctx.fill();
  text(ctx, `Sell basket · +${s.basketValue}c`, L.sell.x + L.sell.w / 2, L.sell.y + 27, 18,
    s.basket.length ? '#23180a' : '#8fb2c4', { weight: 900, align: 'center' });
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  rr(ctx, L.close.x, L.close.y, L.close.w, L.close.h, 10); ctx.fill();
  text(ctx, 'Back to fishing [S]', L.close.x + L.close.w / 2, L.close.y + 27, 16, '#eef6fa',
    { weight: 800, align: 'center' });
}

function drawCatchCard(ctx, s, t) {
  if (s.mode !== 'caught' || !s.catchCard) return;
  const c = s.catchCard;
  ctx.fillStyle = 'rgba(4,14,20,0.45)';
  ctx.fillRect(0, 0, PANEL_X, H);
  const x = 238, y = 128, w = 492, h = 420;
  ctx.fillStyle = '#142a36';
  rr(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = RARITY[c.species.rarity].color; ctx.lineWidth = 3.5;
  rr(ctx, x, y, w, h, 20); ctx.stroke();
  text(ctx, '✦ CATCH! ✦', x + w / 2, y + 52, 24, '#f4d58a',
    { font: SERIF, weight: 700, align: 'center' });
  // Watery stage for the fish portrait.
  const g = ctx.createLinearGradient(0, y + 70, 0, y + 250);
  g.addColorStop(0, SPOTS[s.spot].water[0]); g.addColorStop(1, SPOTS[s.spot].water[1]);
  ctx.fillStyle = g;
  rr(ctx, x + 28, y + 70, w - 56, 178, 14); ctx.fill();
  drawFish(ctx, c.species, x + w / 2, y + 158 + Math.sin(t * 2) * 5,
    120 + Math.min(60, c.kg * 6), 1, t * 4, { glowPulse: t });
  text(ctx, c.species.name, x + w / 2, y + 296, 36, '#ffffff',
    { font: SERIF, weight: 700, align: 'center' });
  text(ctx, RARITY[c.species.rarity].label.toUpperCase(), x + w / 2, y + 326, 17,
    RARITY[c.species.rarity].color, { weight: 900, align: 'center' });
  text(ctx, `${c.kg.toFixed(2)} kg    ·    worth ${c.value}c    ·    catch #${s.catches.length}`,
    x + w / 2, y + 360, 20, '#ffd34d', { weight: 800, align: 'center' });
  text(ctx, 'Click / Space — back to the water', x + w / 2, y + 396, 15, '#8fb2c4',
    { align: 'center' });
}

function drawHelp(ctx, s) {
  if (!s.helpOpen) return;
  ctx.fillStyle = 'rgba(4,14,20,0.68)';
  ctx.fillRect(0, 0, PANEL_X, H);
  const x = 196, y = 92, w = 576, h = 520;
  ctx.fillStyle = '#142a36';
  rr(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 2.5;
  rr(ctx, x, y, w, h, 18); ctx.stroke();
  text(ctx, '🏮 How to fish Lantern Tide', x + 32, y + 54, 30, '#f4d58a', { font: SERIF, weight: 700 });
  const lines = [
    ['Aim', 'Mouse or ← → sets the cast angle.'],
    ['Cast', 'Hold Click / Space to charge power, release to cast.'],
    ['', 'Full power reaches deep water where rare fish wait.'],
    ['Bite', 'Watch the bobber. On “!” click / Space fast to hook.'],
    ['Fight', 'Hold to reel, release when it surges. Keep tension'],
    ['', 'out of the red or the line snaps. Tire it out, then land it.'],
    ['Spots', 'Keys 1 · 2 · 3 — pier, mangrove, cliff. Species and'],
    ['', 'weather change with place and hour; dawn/dusk bite best.'],
    ['Shop', 'S sells your basket and buys rod / reel / bait / line.'],
    ['Day', 'Fish 05:30–22:00. Finish the daily quest for a bonus.'],
    ['Keys', 'H help · R restart day · P pause'],
  ];
  lines.forEach(([k, v], i) => {
    const ly = y + 104 + i * 34;
    if (k) text(ctx, k, x + 32, ly, 18, '#ffd34d', { weight: 900 });
    text(ctx, v, x + 118, ly, 18, '#eef6fa');
  });
  text(ctx, 'Press H or click to close', x + w / 2, y + h - 26, 15, '#8fb2c4', { align: 'center' });
}

function drawDayEnd(ctx, s) {
  if (!s.dayEnd) return;
  ctx.fillStyle = 'rgba(4,10,24,0.66)';
  ctx.fillRect(0, 0, PANEL_X, H);
  const x = 244, y = 120, w = 480, h = 440;
  ctx.fillStyle = '#142a36';
  rr(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 3;
  rr(ctx, x, y, w, h, 20); ctx.stroke();
  text(ctx, `🌙 Day ${s.day} — lanterns out`, x + w / 2, y + 62, 32, '#f4d58a',
    { font: SERIF, weight: 700, align: 'center' });
  const best = s.catches.reduce((a, c) => (!a || c.value > a.value ? c : a), null);
  const rows = [
    ['Fish caught', String(s.catches.length)],
    ['Catch value', `${s.dayValue}c`],
    ['Coins in purse', `${s.coins}c`],
    ['Best catch', best ? `${best.species.name} · ${best.kg.toFixed(2)} kg · ${best.value}c` : '—'],
    ['Quest', s.questDone ? `complete (+${s.quest.reward}c)` : 'unfinished'],
    ['Day score', String(s.dayValue + s.catches.length * 25 + (s.questDone ? s.quest.reward : 0))],
  ];
  rows.forEach(([k, v], i) => {
    const ly = y + 128 + i * 44;
    text(ctx, k, x + 44, ly, 19, '#8fb2c4', { weight: 700 });
    text(ctx, v, x + w - 44, ly, 19, '#ffffff', { weight: 800, align: 'right' });
  });
  text(ctx, 'Click / Space — start the next dawn', x + w / 2, y + h - 34, 16, '#ffd34d',
    { weight: 800, align: 'center' });
}

function drawToastAndHints(ctx, s) {
  if (s.message && s.messageT > 0) {
    ctx.font = `800 21px ${FONT}`;
    const w = ctx.measureText(s.message).width + 44;
    ctx.fillStyle = 'rgba(8,22,32,0.78)';
    rr(ctx, (PANEL_X - w) / 2, 26, w, 44, 22); ctx.fill();
    text(ctx, s.message, PANEL_X / 2, 55, 21, '#ffffff', { weight: 800, align: 'center' });
  }
  const hints = {
    aim: 'Aim with mouse / ←→ · hold Click or Space to charge the cast · 1-3 change spot · S shop',
    charging: 'Release to cast — full power finds deep water!',
    waiting: 'Waiting… watch the bobber. Small dips are nibbles; strike on the “!”',
    fight: '',
    caught: '',
  };
  const hint = hints[s.mode];
  if (hint && !s.shopOpen && !s.helpOpen && !s.dayEnd) {
    ctx.fillStyle = 'rgba(8,22,32,0.62)';
    rr(ctx, 120, H - 46, PANEL_X - 240, 34, 17); ctx.fill();
    text(ctx, hint, PANEL_X / 2, H - 23, 15.5, '#eef6fa', { weight: 700, align: 'center' });
  }
  if (s.paused) {
    ctx.fillStyle = 'rgba(4,14,20,0.55)';
    ctx.fillRect(0, 0, PANEL_X, H);
    text(ctx, '⏸ Paused — P to resume', PANEL_X / 2, H / 2, 36, '#ffffff',
      { font: SERIF, weight: 700, align: 'center' });
  }
}

/** Draw one full frame. `t` is seconds since load (animation clock). */
export function drawFrame(ctx, s, t) {
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, s, t);
  drawWater(ctx, s, t);

  // Approaching / hooked fish in the water column.
  if (s.mode === 'waiting' || s.mode === 'bite' || s.mode === 'casting') {
    if (s.approach) {
      const a = s.approach;
      drawFish(ctx, a.species, a.x, WATER_Y + 34 + Math.sin(t * 3) * 4, 44,
        a.x < s.bobber.x ? 1 : -1, t * 6, { alpha: 0.75 });
    }
  }
  if (s.mode === 'fight' && s.hooked) {
    const h = s.hooked;
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.angle);
    drawFish(ctx, h.species, 0, 0, h.size, h.facing, t * 9, { glowPulse: t });
    ctx.restore();
  }

  drawForeground(ctx, s, t);
  drawRipplesAndParticles(ctx, s);
  drawAimGuide(ctx, s);
  drawLineAndBobber(ctx, s, t);
  drawFightHud(ctx, s, t);
  drawPanel(ctx, s);
  drawCatchCard(ctx, s, t);
  drawShop(ctx, s);
  drawHelp(ctx, s);
  drawDayEnd(ctx, s);
  drawToastAndHints(ctx, s);
}
