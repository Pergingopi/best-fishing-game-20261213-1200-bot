// fish.js — procedural fish painter. Every species is drawn from its shape
// proportions, palette and pattern: body, forked tail, dorsal + pectoral fins,
// gill curve, eye, and stripes / spots / bands / glow dots clipped to the body.
// drawFish(ctx, species, x, y, size, facing, swimPhase, opts)

function bodyPath(ctx, L, H, eel, ray) {
  ctx.beginPath();
  if (ray) { // wide diamond wings
    ctx.moveTo(L * 0.55, 0);
    ctx.quadraticCurveTo(L * 0.1, -H * 2.6, -L * 0.45, -H * 0.4);
    ctx.quadraticCurveTo(-L * 0.2, 0, -L * 0.45, H * 0.4);
    ctx.quadraticCurveTo(L * 0.1, H * 2.6, L * 0.55, 0);
  } else if (eel) { // long ribbon with a pointed head
    ctx.moveTo(L * 0.55, 0);
    ctx.bezierCurveTo(L * 0.2, -H, -L * 0.25, -H * 0.8, -L * 0.55, 0);
    ctx.bezierCurveTo(-L * 0.25, H * 0.8, L * 0.2, H, L * 0.55, 0);
  } else {
    ctx.moveTo(L * 0.52, 0);
    ctx.bezierCurveTo(L * 0.34, -H, -L * 0.18, -H * 0.92, -L * 0.42, -H * 0.18);
    ctx.quadraticCurveTo(-L * 0.46, 0, -L * 0.42, H * 0.18);
    ctx.bezierCurveTo(-L * 0.18, H * 0.92, L * 0.34, H, L * 0.52, 0);
  }
  ctx.closePath();
}

export function drawFish(ctx, sp, x, y, size, facing = 1, phase = 0, opts = {}) {
  const { alpha = 1, silhouette = false, glowPulse = 0 } = opts;
  const L = size * sp.shape.len;
  const H = size * sp.shape.tall;
  const wiggle = Math.sin(phase) * 0.10;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(facing, 1);
  ctx.rotate(wiggle * 0.5);
  ctx.globalAlpha = alpha;

  const body = silhouette ? 'rgba(10,30,45,0.55)' : sp.body;
  const belly = silhouette ? 'rgba(10,30,45,0.35)' : sp.belly;
  const fin = silhouette ? 'rgba(10,30,45,0.5)' : sp.fin;

  // Tail (forked), wagging against the body.
  ctx.save();
  ctx.translate(-L * 0.42, 0);
  ctx.rotate(Math.sin(phase + 0.9) * 0.35);
  ctx.fillStyle = fin;
  const tw = L * 0.24 * sp.shape.tail + size * 0.09;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-tw * 0.7, -H * 0.8, -tw, -H * 0.88);
  ctx.quadraticCurveTo(-tw * 0.62, 0, -tw, H * 0.88);
  ctx.quadraticCurveTo(-tw * 0.7, H * 0.8, 0, 0);
  ctx.fill();
  ctx.restore();

  // Ray whip tail / marlin bill / catfish whiskers.
  ctx.strokeStyle = fin; ctx.lineCap = 'round';
  if (sp.ray) {
    ctx.lineWidth = Math.max(1.5, size * 0.035);
    ctx.beginPath(); ctx.moveTo(-L * 0.4, 0);
    ctx.quadraticCurveTo(-L * 0.85, H * 0.8, -L * 1.25, H * 1.6 + Math.sin(phase) * 4); ctx.stroke();
  }
  if (sp.bill) {
    ctx.lineWidth = Math.max(2, size * 0.05);
    ctx.beginPath(); ctx.moveTo(L * 0.5, -H * 0.1); ctx.lineTo(L * 0.95, -H * 0.28); ctx.stroke();
  }
  if (sp.whiskers && !silhouette) {
    ctx.lineWidth = Math.max(1, size * 0.025);
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(L * 0.48, H * 0.15 * s);
      ctx.quadraticCurveTo(L * 0.75, H * 0.5 * s, L * 0.92, H * 0.75 * s); ctx.stroke();
    }
  }

  // Dorsal fin.
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(L * 0.12, -H * 0.82);
  ctx.quadraticCurveTo(-L * 0.05, -H * 1.38, -L * 0.28, -H * 0.78);
  ctx.quadraticCurveTo(-L * 0.05, -H * 0.62, L * 0.12, -H * 0.82);
  ctx.fill();

  // Body with a back-to-belly gradient.
  const grad = ctx.createLinearGradient(0, -H, 0, H);
  grad.addColorStop(0, body); grad.addColorStop(0.55, body); grad.addColorStop(1, belly);
  bodyPath(ctx, L, H, sp.eel, sp.ray);
  ctx.fillStyle = grad;
  ctx.fill();

  // Pattern, clipped inside the body.
  if (!silhouette && sp.pattern !== 'plain') {
    ctx.save();
    bodyPath(ctx, L, H, sp.eel, sp.ray);
    ctx.clip();
    if (sp.pattern === 'stripes') {
      ctx.fillStyle = fin; ctx.globalAlpha = alpha * 0.55;
      for (let i = 0; i < 5; i++) {
        const sx = L * (0.28 - i * 0.16);
        ctx.beginPath();
        ctx.moveTo(sx, -H); ctx.lineTo(sx - L * 0.07, H); ctx.lineTo(sx - L * 0.13, H); ctx.lineTo(sx - L * 0.06, -H);
        ctx.fill();
      }
    } else if (sp.pattern === 'bands') {
      ctx.fillStyle = fin; ctx.globalAlpha = alpha * 0.5;
      for (let i = 0; i < 4; i++) ctx.fillRect(L * (0.2 - i * 0.19), -H, L * 0.08, H * 2);
    } else if (sp.pattern === 'spots') {
      ctx.fillStyle = sp.fin; ctx.globalAlpha = alpha * 0.65;
      const seeds = [[0.25,-0.3],[0.05,0.25],[-0.12,-0.35],[-0.28,0.1],[0.38,0.2],[-0.02,-0.05],[0.15,0.45],[-0.2,0.5]];
      for (const [px, py] of seeds) {
        ctx.beginPath();
        ctx.ellipse(px * L, py * H, size * 0.09, size * 0.07, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (sp.pattern === 'glow') {
      const pulse = 0.65 + 0.35 * Math.sin(glowPulse * 3 + phase);
      ctx.fillStyle = '#ffe9a8';
      ctx.shadowColor = '#ffcf6e'; ctx.shadowBlur = 14 * pulse;
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.arc(L * (0.34 - i * 0.15), H * 0.42, Math.max(1.6, size * 0.045), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    }
    ctx.restore();
    ctx.globalAlpha = alpha;
  }

  // Pectoral fin, gill curve, eye, mouth.
  ctx.fillStyle = fin;
  ctx.save();
  ctx.translate(L * 0.16, H * 0.3);
  ctx.rotate(0.7 + Math.sin(phase * 1.4) * 0.25);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-size * 0.28, size * 0.1, -size * 0.34, size * 0.3);
  ctx.quadraticCurveTo(-size * 0.1, size * 0.3, 0, 0);
  ctx.fill();
  ctx.restore();

  if (!silhouette) {
    ctx.strokeStyle = 'rgba(20,40,50,0.35)';
    ctx.lineWidth = Math.max(1, size * 0.03);
    ctx.beginPath();
    ctx.arc(L * 0.3, 0, H * 0.72, -1.1, 1.1);
    ctx.stroke();
    // Eye with a highlight.
    ctx.fillStyle = '#14202a';
    ctx.beginPath(); ctx.arc(L * 0.36, -H * 0.28, Math.max(1.8, size * 0.07), 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(L * 0.38, -H * 0.34, Math.max(0.8, size * 0.028), 0, Math.PI * 2); ctx.fill();
    // Mouth.
    ctx.strokeStyle = 'rgba(20,40,50,0.5)';
    ctx.beginPath(); ctx.arc(L * 0.5, H * 0.12, size * 0.07, 0.4, 2.2); ctx.stroke();
  }
  ctx.restore();
}
