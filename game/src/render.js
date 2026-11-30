// render.js — everything the eye gets: the stage, the fighters, the HUD,
// the sparks. All of it is drawn in code on a 960x540 canvas; there are no
// image assets. Fighters are procedural figures built from their body plan
// in fighters.js — Cinder wide and low with bare fists, Tide tall and lean
// with a spear — posed each tick from their state: idle sway, walk cycle,
// the wind-up, extension and slump of every strike, a guard that shows its
// shield when it catches a blow, the lean of a body that has been hit, and
// the flat sprawl of a knockout.

import { ARENA } from './combat.js';

export const VIEW = { w: 960, h: 540 };

// ---------- stage ----------

export function drawStage(ctx, t) {
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA.floor);
  sky.addColorStop(0, '#2b1d4e');
  sky.addColorStop(0.55, '#7a2e4d');
  sky.addColorStop(1, '#e2703a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  // Low sun and a scatter of early stars.
  ctx.fillStyle = '#ffd9a0';
  ctx.beginPath();
  ctx.arc(742, 256, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (let i = 0; i < 26; i += 1) {
    const x = (i * 173) % 960;
    const y = (i * 89) % 170;
    ctx.fillRect(x, y, 2, 2);
  }

  // Far rooftops: pagoda silhouettes that stay quiet behind the fighters.
  rooftop(ctx, 30, 356, 210, 96, '#3a2350');
  rooftop(ctx, 640, 342, 250, 110, '#3a2350');
  rooftop(ctx, 300, 372, 300, 80, '#2c1a40');

  // Lanterns on a sagging wire, swaying a little.
  ctx.strokeStyle = 'rgba(20,10,30,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.quadraticCurveTo(480, 150, 960, 84);
  ctx.stroke();
  for (let i = 0; i < 7; i += 1) {
    const x = 80 + i * 133;
    const y = 108 + Math.sin(i * 1.7) * 8 + Math.sin(t / 40 + i) * 2 + (i % 2) * 10;
    ctx.strokeStyle = 'rgba(20,10,30,0.8)';
    ctx.beginPath();
    ctx.moveTo(x, y - 14);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.fillStyle = i % 2 ? '#ffb03a' : '#ff7a5c';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,220,150,0.85)';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 4, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // The rooftop the duel is fought on: boards, a lit edge, darkness below.
  ctx.fillStyle = '#4b2f3f';
  ctx.fillRect(0, ARENA.floor, VIEW.w, VIEW.h - ARENA.floor);
  ctx.fillStyle = '#6b4256';
  ctx.fillRect(0, ARENA.floor, VIEW.w, 8);
  ctx.fillStyle = '#ffb03a';
  ctx.fillRect(0, ARENA.floor, VIEW.w, 2);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 2;
  for (let x = 24; x < VIEW.w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, ARENA.floor + 14);
    ctx.lineTo(x - 10, VIEW.h);
    ctx.stroke();
  }
}

function rooftop(ctx, x, base, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, base - h, w, h);
  ctx.beginPath(); // swept roof cap
  ctx.moveTo(x - 16, base - h);
  ctx.lineTo(x + w / 2, base - h - 26);
  ctx.lineTo(x + w + 16, base - h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,176,58,0.75)'; // one lit window each
  ctx.fillRect(x + w * 0.3, base - h * 0.55, 12, 16);
  ctx.fillRect(x + w * 0.62, base - h * 0.4, 12, 16);
}

// ---------- fighters ----------

function poseOf(f) {
  if (f.state === 'ko') return { pose: 'ko', ext: 0 };
  if (f.state === 'hitstun') return { pose: 'hit', ext: 0 };
  if (f.attack) {
    const { move, t } = f.attack;
    const kind = f.attack.kind === 'air' ? 'air' : f.attack.kind;
    if (t <= move.startup) return { pose: kind, ext: -0.35 * (1 - t / move.startup) };
    if (t <= move.startup + move.active) return { pose: kind, ext: 1 };
    const left = move.startup + move.active + move.recovery - t;
    return { pose: kind, ext: Math.max(0, left / move.recovery) * 0.7 };
  }
  if (f.guarding || f.state === 'blockstun') return { pose: 'guard', ext: 0 };
  if (f.airborne) return { pose: 'air', ext: 0 };
  if (Math.abs(f.vx) > 0.4 && f.dashT <= 0) return { pose: 'walk', ext: 0 };
  if (f.dashT > 0) return { pose: 'dash', ext: 0 };
  return { pose: 'idle', ext: 0 };
}

export function drawFighter(ctx, f, t) {
  // Ground shadow first, in stage space.
  ctx.fillStyle = 'rgba(10,4,18,0.4)';
  ctx.beginPath();
  ctx.ellipse(f.x, ARENA.floor + 10, f.def.width * 0.9, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  const { pose, ext } = poseOf(f);
  drawFigure(ctx, f.def, pose, ext, t, f.flashT > 0, f.blockFlashT > 0);
  ctx.restore();
}

// The one drawing routine for a duelist, shared by the fight and the title
// screen. Local space: feet at (0,0), the fighter faces +x, up is -y.
export function drawFigure(ctx, def, pose, ext, t, flash, blockFlash) {
  const H = def.height;
  const W = def.width;
  const ink = flash ? '#ffffff' : def.dark;
  const cloth = flash ? '#ffffff' : def.main;
  const skin = flash ? '#ffffff' : def.skin;
  const accent = flash ? '#ffffff' : def.accent;

  if (pose === 'ko') {
    // Flat on the boards: body along the ground, head at the back, stars out.
    ctx.fillStyle = cloth;
    ctx.fillRect(-W * 0.9, -24, W * 1.5, 20);
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(-W * 0.95, -16, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.fillRect(W * 0.55, -14, 26, 9); // one leg kicked out
    ctx.fillRect(W * 0.3, -6, 26, 9);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) star(ctx, -W * 0.9 + Math.sin(t / 9 + i * 2.1) * 16, -44 + Math.cos(t / 11 + i) * 4, 4);
    return;
  }

  const bob = pose === 'idle' ? Math.sin(t / 16) * 2 : 0;
  const lean = pose === 'hit' ? -0.16 : pose === 'heavy' || pose === 'special' ? 0.12 * ext : pose === 'dash' ? 0.22 : 0;
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(lean);

  const hipY = -H * 0.46;
  const shoulderY = -H * 0.86;

  // Legs. Walk cycles them, air tucks them, a dash stretches them out.
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  const stride = pose === 'walk' ? Math.sin(t / 4.5) * 13 : pose === 'dash' ? 16 : 6;
  const liftA = pose === 'air' ? -16 : pose === 'walk' ? Math.max(0, Math.sin(t / 4.5)) * -7 : 0;
  const liftB = pose === 'air' ? -8 : pose === 'walk' ? Math.max(0, -Math.sin(t / 4.5)) * -7 : 0;
  leg(ctx, -4, hipY, -stride, liftA, W);
  leg(ctx, 6, hipY, stride, liftB, W);

  // Torso: a tapered block, wider for the brawler by his body plan.
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(-W * 0.42, hipY);
  ctx.lineTo(W * 0.42, hipY);
  ctx.lineTo(W * 0.34, shoulderY);
  ctx.lineTo(-W * 0.34, shoulderY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = accent; // sash
  ctx.fillRect(-W * 0.42, hipY - 8, W * 0.84, 7);

  // Head and hair.
  const headY = shoulderY - 13;
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(2, headY, 12.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#ffffff' : def.hair;
  if (def.id === 'cinder') {
    for (let i = -1; i <= 1; i += 1) { // flame spikes
      ctx.beginPath();
      ctx.moveTo(i * 8 - 4, headY - 8);
      ctx.lineTo(i * 8 + 1, headY - 24 - (i === 0 ? 5 : 0));
      ctx.lineTo(i * 8 + 6, headY - 8);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    ctx.beginPath(); // cap + long ponytail
    ctx.arc(2, headY - 2, 12.5, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = flash ? '#ffffff' : def.hair;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-8, headY - 4);
    ctx.quadraticCurveTo(-22, headY + 16, -16, headY + 38 + Math.sin(t / 13) * 3);
    ctx.stroke();
  }

  drawArms(ctx, def, pose, ext, t, skin, ink, accent);
  ctx.restore();

  // The guard's shield, drawn unrotated so it always faces the blow.
  if (pose === 'guard') {
    ctx.strokeStyle = blockFlash ? accent : 'rgba(230,240,255,0.35)';
    ctx.lineWidth = blockFlash ? 5 : 3;
    ctx.beginPath();
    ctx.arc(W * 0.62, -H * 0.55, 34, -1.1, 1.1);
    ctx.stroke();
  }
}

function leg(ctx, x, hipY, stride, lift, W) {
  // A leg is a thick stroke from the hip joint down to its foot; stride
  // swings the foot forward or back, lift raises it off the boards.
  ctx.lineWidth = Math.max(8, W * 0.22);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, hipY);
  ctx.lineTo(x + stride, lift - 3);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const ang = (i * Math.PI) / 4;
    const rad = i % 2 ? r * 0.4 : r;
    const px = x + Math.cos(ang) * rad;
    const py = y + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
}

// ---------- arms and weapons, posed by the strike ----------

function drawArms(ctx, def, pose, ext, t, skin, ink, accent) {
  const H = def.height;
  const W = def.width;
  const shoulderY = -H * 0.82;
  ctx.lineCap = 'round';

  const arm = (x0, y0, x1, y1, wdt) => {
    ctx.strokeStyle = skin;
    ctx.lineWidth = wdt;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
  };
  const fist = (x, y, r) => {
    ctx.fillStyle = def.id === 'cinder' ? accent : skin;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const spear = (x0, y0, x1, y1) => {
    ctx.strokeStyle = '#caa06a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.fillStyle = '#e8f4f2'; // the spearhead
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x1 - 14, y1 - 5);
    ctx.lineTo(x1 - 14, y1 + 5);
    ctx.closePath();
    ctx.fill();
  };

  const reachNow = (kind) => def.reach[kind] * Math.max(0, ext);

  if (def.weapon === 'fists') {
    const fr = W * 0.30; // front shoulder
    const bk = -W * 0.26; // back shoulder
    if (pose === 'light' || pose === 'air') {
      const x = fr + 16 + reachNow('light');
      arm(fr, shoulderY, x, shoulderY + 6, 11);
      fist(x + 6, shoulderY + 6, 11);
      arm(bk, shoulderY, bk - 8, shoulderY + 26, 10);
      fist(bk - 10, shoulderY + 28, 9);
    } else if (pose === 'heavy') {
      // Both fists swing down together in an overhead arc.
      const x = fr + 10 + reachNow('heavy') * 0.8;
      const y = shoulderY + 6 + ext * 22;
      arm(fr, shoulderY, x, y, 12);
      arm(bk, shoulderY, x - 8, y + 6, 11);
      fist(x + 6, y, 13);
      fist(x - 4, y + 8, 11);
    } else if (pose === 'special') {
      // The whole man becomes the punch: both fists levelled, flame trail.
      const x = fr + 14 + reachNow('special') * 0.55;
      arm(fr, shoulderY, x, shoulderY + 2, 12);
      arm(bk, shoulderY, x - 12, shoulderY + 10, 11);
      fist(x + 7, shoulderY + 2, 13);
      fist(x - 6, shoulderY + 10, 11);
      if (ext > 0.4) {
        ctx.fillStyle = 'rgba(255,120,40,0.5)';
        for (let i = 0; i < 3; i += 1) {
          ctx.beginPath();
          ctx.arc(-W * 0.5 - i * 16, shoulderY + 8 + i * 5, 9 - i * 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (pose === 'guard') {
      arm(fr, shoulderY, fr + 12, shoulderY + 18, 11);
      fist(fr + 14, shoulderY + 20, 10);
      arm(bk, shoulderY, fr + 2, shoulderY + 30, 10);
      fist(fr + 4, shoulderY + 32, 9);
    } else if (pose === 'hit') {
      arm(fr, shoulderY, fr + 4, shoulderY - 20, 10);
      fist(fr + 5, shoulderY - 24, 9);
      arm(bk, shoulderY, bk - 12, shoulderY - 8, 10);
      fist(bk - 14, shoulderY - 10, 9);
    } else {
      const sway = Math.sin(t / 16) * 2;
      arm(fr, shoulderY, fr + 12, shoulderY + 22 + sway, 10);
      fist(fr + 14, shoulderY + 25 + sway, 10);
      arm(bk, shoulderY, bk - 6, shoulderY + 26 - sway, 10);
      fist(bk - 8, shoulderY + 29 - sway, 9);
    }
    return;
  }

  // Tide and her spear: two hands on the shaft, the point does the talking.
  const gripY = shoulderY + 16;
  if (pose === 'light' || pose === 'air') {
    const tip = W * 0.3 + 30 + reachNow('light');
    spear(-W * 0.34, gripY + 14, tip, gripY - 2);
    arm(W * 0.24, shoulderY, W * 0.3 + 12, gripY, 8);
    arm(-W * 0.2, shoulderY, -W * 0.3, gripY + 12, 8);
  } else if (pose === 'heavy') {
    // A wide sweep: the spear comes over the top and down across the body.
    const tipX = W * 0.3 + reachNow('heavy') * 0.85;
    const tipY = ext > 0.7 ? gripY + 26 : gripY - 30;
    spear(-W * 0.4, gripY - 18, tipX, tipY);
    arm(W * 0.24, shoulderY, W * 0.28, gripY - 6, 8);
    arm(-W * 0.2, shoulderY, -W * 0.34, gripY - 14, 8);
  } else if (pose === 'special') {
    // Riptide Thrust: levelled, fully extended, a line of foam behind it.
    const tip = W * 0.3 + 26 + reachNow('special');
    spear(-W * 0.5, gripY + 4, tip, gripY + 4);
    arm(W * 0.24, shoulderY, W * 0.34, gripY + 2, 8);
    arm(-W * 0.2, shoulderY, -W * 0.42, gripY + 4, 8);
    if (ext > 0.4) {
      ctx.fillStyle = 'rgba(127,231,210,0.5)';
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.arc(-W * 0.55 - i * 15, gripY + 2 + i * 4, 8 - i * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (pose === 'guard') {
    spear(W * 0.34, gripY - 34, W * 0.4, gripY + 36); // shaft planted as a wall
    arm(W * 0.24, shoulderY, W * 0.36, gripY - 8, 8);
    arm(-W * 0.2, shoulderY, W * 0.3, gripY + 14, 8);
  } else if (pose === 'hit') {
    spear(-W * 0.5, gripY - 26, W * 0.42, gripY - 40);
    arm(W * 0.24, shoulderY, W * 0.1, gripY - 22, 8);
    arm(-W * 0.2, shoulderY, -W * 0.34, gripY - 20, 8);
  } else {
    const sway = Math.sin(t / 16) * 2;
    spear(-W * 0.36, gripY + 18, W * 0.52, gripY - 20 + sway);
    arm(W * 0.24, shoulderY, W * 0.2, gripY + 2, 8);
    arm(-W * 0.2, shoulderY, -W * 0.28, gripY + 14, 8);
  }
  ctx.lineCap = 'butt';
}

// ---------- HUD ----------

export function drawHUD(ctx, match) {
  const [a, b] = match.fighters;
  healthBar(ctx, 26, 22, 374, a, match.ghost[0], false);
  healthBar(ctx, VIEW.w - 26 - 374, 22, 374, b, match.ghost[1], true);

  // The clock, in a ring between the bars.
  ctx.fillStyle = '#17102a';
  ctx.beginPath();
  ctx.arc(480, 40, 27, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffb03a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = match.timeLeft <= 600 ? '#ff8a7a' : '#f5edd8';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(Math.max(0, Math.ceil(match.timeLeft / 60))), 480, 42);

  // Round pips under each name.
  pips(ctx, 30, 76, a);
  pips(ctx, VIEW.w - 30, 76, b, true);

  // The mode, small, so a screenshot says what game this is.
  ctx.fillStyle = 'rgba(245,237,216,0.55)';
  ctx.font = 'italic 12px Georgia, serif';
  ctx.fillText(match.modeLabel, 480, 84);
  ctx.textBaseline = 'alphabetic';
}

function healthBar(ctx, x, y, w, f, ghost, mirror) {
  ctx.textBaseline = 'alphabetic';
  // Name and title above the bar. The name's width is measured while the
  // bold font is still set — measuring after the switch to italic would
  // under-read it and the title would land on top of the name.
  ctx.font = 'bold 16px Georgia, serif';
  const nameW = ctx.measureText(f.def.name).width;
  ctx.fillStyle = '#f5edd8';
  ctx.textAlign = mirror ? 'right' : 'left';
  ctx.fillText(f.def.name, mirror ? x + w : x, y - 6);
  ctx.font = 'italic 11px Georgia, serif';
  ctx.fillStyle = 'rgba(245,237,216,0.6)';
  ctx.fillText(f.def.title, mirror ? x + w - nameW - 8 : x + nameW + 8, y - 6);

  // Bar shell, ghost (the damage still draining), then true health.
  ctx.fillStyle = '#160d1e';
  roundRect(ctx, x, y, w, 20, 4);
  ctx.fill();
  const frac = (v) => Math.max(0, v / f.def.hp);
  ctx.fillStyle = '#e8ddba';
  barFill(ctx, x, y, w, 20, frac(ghost), mirror);
  ctx.fillStyle = f.hp > 30 ? f.def.main : '#e23a2a';
  barFill(ctx, x, y, w, 20, frac(f.hp), mirror);
  ctx.strokeStyle = '#0d0817';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, 20, 4);
  ctx.stroke();

  // Spirit meter under the health: specials cost 50, and the bar says so.
  const my = y + 26;
  ctx.fillStyle = '#160d1e';
  roundRect(ctx, x, my, w, 7, 3);
  ctx.fill();
  ctx.fillStyle = f.meter >= 50 ? f.def.accent : '#5b7f8c';
  barFill(ctx, x, my, w, 7, f.meter / 100, mirror);
  if (f.meter >= 50) {
    ctx.fillStyle = 'rgba(245,237,216,0.75)';
    ctx.font = '9px Georgia, serif';
    ctx.textAlign = mirror ? 'right' : 'left';
    ctx.fillText(`${f.def.specialName} READY`, mirror ? x + w : x, my + 17);
  }
}

function barFill(ctx, x, y, w, h, frac, mirror) {
  if (frac <= 0) return;
  const fw = w * Math.min(1, frac);
  roundRect(ctx, mirror ? x + w - fw : x, y, fw, h, 3);
  ctx.fill();
}

function pips(ctx, x, y, f, mirror = false) {
  for (let i = 0; i < 2; i += 1) {
    const cx = mirror ? x - 10 - i * 20 : x + 10 + i * 20;
    ctx.beginPath();
    ctx.arc(cx, y, 6, 0, Math.PI * 2);
    ctx.fillStyle = i < f.roundsWon ? f.def.accent : 'rgba(245,237,216,0.2)';
    ctx.fill();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------- effects: sparks, rings, floating damage ----------

export function drawEffects(ctx, fx) {
  for (const p of fx.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.strokeStyle = p.color;
    ctx.globalAlpha = a;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  for (const r of fx.rings) {
    const a = Math.max(0, r.life / r.maxLife);
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = a * 0.9;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  for (const d of fx.floaters) {
    const a = Math.max(0, d.life / d.maxLife);
    ctx.globalAlpha = a;
    ctx.font = 'bold 17px Georgia, serif';
    ctx.fillStyle = d.color;
    ctx.fillText(d.text, d.x, d.y);
  }
  ctx.globalAlpha = 1;
}

// ---------- banners and screens ----------

export function drawBanner(ctx, big, small, t, span) {
  const p = Math.min(1, t / 10);
  const scale = 0.7 + 0.3 * p;
  ctx.save();
  ctx.translate(480, 218);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, t / 6);
  ctx.font = 'bold 64px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#160d1e';
  ctx.strokeText(big, 0, 0);
  ctx.fillStyle = '#ffb03a';
  ctx.fillText(big, 0, 0);
  if (small) {
    ctx.font = 'italic 19px Georgia, serif';
    ctx.fillStyle = '#f5edd8';
    ctx.fillText(small, 0, 36);
  }
  ctx.restore();
  if (span) ctx.globalAlpha = 1;
}

export function drawTitleScreen(ctx, defs, t, modeLabel) {
  ctx.fillStyle = 'rgba(16,8,26,0.45)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.font = 'bold 74px Georgia, serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = '#160d1e';
  ctx.strokeText('CINDER & TIDE', 480, 128);
  const grad = ctx.createLinearGradient(300, 80, 660, 130);
  grad.addColorStop(0, '#ffb03a');
  grad.addColorStop(0.55, '#ff7a5c');
  grad.addColorStop(1, '#7fe7d2');
  ctx.fillStyle = grad;
  ctx.fillText('CINDER & TIDE', 480, 128);
  ctx.font = 'italic 20px Georgia, serif';
  ctx.fillStyle = '#f5edd8';
  ctx.fillText('a two-player rooftop duel — first to take two rounds', 480, 162);

  ctx.font = '15px Georgia, serif';
  ctx.fillStyle = 'rgba(245,237,216,0.92)';
  ctx.fillText('ENTER — fight the computer      2 — two players, one keyboard', 480, 420);
  ctx.fillStyle = 'rgba(245,237,216,0.66)';
  ctx.font = '13.5px Georgia, serif';
  ctx.fillText('P1  A/D move · W jump · S guard · F jab · G heavy · H Ember Rush · double-tap to dash', 480, 448);
  ctx.fillText('P2  ←/→ move · ↑ jump · ↓ guard · , jab · . heavy · / Riptide Thrust', 480, 470);
  ctx.fillText(modeLabel, 480, 502);
}

export function drawMatchEnd(ctx, winner, t) {
  ctx.fillStyle = 'rgba(16,8,26,0.35)';
  ctx.fillRect(0, 120, VIEW.w, 210);
  ctx.textAlign = 'center';
  ctx.font = 'bold 58px Georgia, serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#160d1e';
  const line = `${winner.def.name} WINS`;
  ctx.strokeText(line, 480, 208);
  ctx.fillStyle = winner.def.accent;
  ctx.fillText(line, 480, 208);
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillStyle = '#f5edd8';
  ctx.fillText(`“${winner.def.taunt}”`, 480, 244);
  if (Math.floor(t / 28) % 2 === 0) {
    ctx.font = '16px Georgia, serif';
    ctx.fillText('ENTER — run it back', 480, 292);
  }
}
