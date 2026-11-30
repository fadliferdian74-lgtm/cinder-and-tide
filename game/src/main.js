// main.js — the match itself: screens, rounds, the clock, and the loop.
//
// A Match is a small state machine over phases — title, intro (ROUND n …
// FIGHT!), fight, over (K.O. or TIME UP), matchEnd — first fighter to take
// two rounds takes the duel. This file owns everything between the bodies:
// hitstop (the frozen frames that make a hit land), the ghost damage still
// draining out of a health bar, sparks and floating damage, the timer, and
// whose controller — a human's keys, the house AI, or a second house AI in
// demo mode — feeds each fighter its intent every tick.

import { Keyboard, P1_KEYS, P2_KEYS } from './input.js';
import { Fighter, resolveStrike } from './combat.js';
import { FIGHTERS } from './fighters.js';
import { Controller, demoIntent } from './ai.js';
import { SoundKit } from './audio.js';
import { buildScene } from './shots.js';
import {
  drawStage, drawFighter, drawFigure, drawHUD, drawEffects,
  drawBanner, drawTitleScreen, drawMatchEnd, VIEW,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const demoMode = params.get('demo') === '1';

const kb = new Keyboard(window);
const sound = new SoundKit();
window.addEventListener('keydown', () => sound.unlock(), { once: false });

let seed = 987654321;
function rng() {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
}

const ROUND_TICKS = 60 * 60; // a sixty-second round
const WINS_NEEDED = 2;

function newMatch(mode) {
  const a = new Fighter(FIGHTERS[0], 300, 1);
  const b = new Fighter(FIGHTERS[1], 660, -1);
  return {
    fighters: [a, b],
    ghost: [a.hp, b.hp],
    timeLeft: ROUND_TICKS,
    mode, // 'ai' | 'versus' | 'demo'
    modeLabel: mode === 'versus' ? 'VERSUS — ONE KEYBOARD' : mode === 'demo' ? 'ATTRACT — THE HOUSE PLAYS ITSELF' : 'ONE PLAYER — VS THE HOUSE',
    phase: 'intro',
    phaseT: 0,
    round: 1,
    banner: '',
    bannerSub: '',
    hitstop: 0,
    winner: null,
    fx: { particles: [], rings: [], floaters: [] },
    controllers: [new Controller(), new Controller()],
    frozen: false,
  };
}

let match = newMatch('ai');
match.phase = 'title';
let titleT = 0;

if (demoMode) match = newMatch('demo');
if (shotName) match = buildScene(shotName);

// ---------- intents ----------

const IDLE = { move: 0, jump: false, guard: false, light: false, heavy: false, special: false, dash: 0 };

function humanIntent(map, id) {
  return {
    move: (kb.held(map, 'right') ? 1 : 0) - (kb.held(map, 'left') ? 1 : 0),
    jump: kb.pressed(map, 'jump'),
    guard: kb.held(map, 'guard'),
    light: kb.pressed(map, 'light'),
    heavy: kb.pressed(map, 'heavy'),
    special: kb.pressed(map, 'special'),
    dash: kb.dashDirection(id, map),
  };
}

function intentFor(i) {
  const me = match.fighters[i];
  const foe = match.fighters[1 - i];
  if (match.mode === 'versus') return humanIntent(i === 0 ? P1_KEYS : P2_KEYS, me.def.id);
  if (match.mode === 'ai') {
    if (i === 0) return humanIntent(P1_KEYS, me.def.id);
    return match.controllers[1].intent(me, foe, rng);
  }
  return demoIntent(match.controllers[i], me, foe, rng);
}

// ---------- effects ----------

function spawnHit(at, attacker, result) {
  const color = result.blocked ? '#bfe9ff' : attacker.def.accent;
  const n = result.blocked ? 8 : result.kind === 'light' ? 10 : 16;
  for (let i = 0; i < n; i += 1) {
    const a = rng() * Math.PI * 2;
    const v = 1.5 + rng() * 4.5;
    match.fx.particles.push({
      x: at.x, y: at.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1,
      life: 16 + rng() * 12, maxLife: 28, color,
    });
  }
  match.fx.rings.push({ x: at.x, y: at.y, r: 8, life: 12, maxLife: 14, color });
  match.fx.floaters.push({
    x: at.x, y: at.y - 56, life: 34, maxLife: 38,
    text: result.blocked ? `GUARDED · ${result.damage}` : String(result.damage),
    color: result.blocked ? '#bfe9ff' : '#ffd9a0',
  });
}

function stepEffects() {
  const fx = match.fx;
  fx.particles = fx.particles.filter((p) => (p.life -= 1) > 0);
  for (const p of fx.particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.16;
  }
  fx.rings = fx.rings.filter((r) => (r.life -= 1) > 0);
  for (const r of fx.rings) r.r += 2.4;
  fx.floaters = fx.floaters.filter((d) => (d.life -= 1) > 0);
  for (const d of fx.floaters) d.y -= 0.7;
}

// ---------- the fight ----------

function startRound() {
  for (const f of match.fighters) {
    const won = f.roundsWon;
    f.reset();
    f.roundsWon = won;
  }
  match.ghost = [match.fighters[0].hp, match.fighters[1].hp];
  match.timeLeft = ROUND_TICKS;
  match.phase = 'intro';
  match.phaseT = 0;
  match.winner = null;
  match.fx = { particles: [], rings: [], floaters: [] };
}

function endRound(winner, how) {
  match.winner = winner;
  if (winner) winner.roundsWon += 1;
  match.banner = how;
  match.bannerSub = winner ? `${winner.def.name} takes round ${match.round}` : 'no winner — the round is replayed';
  match.phase = 'over';
  match.phaseT = 0;
  if (how === 'K.O.') sound.ko();
}

function stepFight() {
  if (match.hitstop > 0) {
    match.hitstop -= 1;
    return;
  }
  const [a, b] = match.fighters;
  const before = [a.attack, b.attack];
  a.step(intentFor(0), b);
  b.step(intentFor(1), a);

  // Sounds for strikes that just left the hand, and whiffs that find air.
  match.fighters.forEach((f, i) => {
    if (f.attack && before[i] !== f.attack) {
      if (f.attack.kind === 'special') sound.special();
    }
    if (f.attack && !f.attack.hasHit && f.attack.t === f.attack.move.startup + 1) sound.whiff();
  });

  for (const [atk, def] of [[a, b], [b, a]]) {
    const hit = resolveStrike(atk, def);
    if (hit) {
      match.hitstop = Math.max(match.hitstop, hit.hitstop);
      spawnHit(hit, atk, hit);
      if (hit.blocked) sound.block();
      else sound.hit(hit.kind !== 'light');
    }
  }

  match.timeLeft -= 1;
  if (a.hp <= 0 || b.hp <= 0) {
    endRound(a.hp <= 0 ? b : a, 'K.O.');
  } else if (match.timeLeft <= 0) {
    endRound(a.hp === b.hp ? null : a.hp > b.hp ? a : b, 'TIME UP');
  }
}

function stepMatch() {
  match.phaseT += 1;
  switch (match.phase) {
    case 'intro': {
      const [a, b] = match.fighters;
      a.step(IDLE, b);
      b.step(IDLE, a);
      match.banner = match.phaseT < 52 ? `ROUND ${match.round}` : 'FIGHT!';
      match.bannerSub = match.phaseT < 52 ? `${a.def.name}  vs  ${b.def.name}` : '';
      if (match.phaseT === 52) sound.bell();
      if (match.phaseT > 78) {
        match.phase = 'fight';
        match.phaseT = 0;
      }
      break;
    }
    case 'fight':
      stepFight();
      break;
    case 'over': {
      const [a, b] = match.fighters;
      a.step(IDLE, b);
      b.step(IDLE, a);
      if (match.phaseT > 165) {
        if (match.winner && match.winner.roundsWon >= WINS_NEEDED) {
          match.phase = 'matchEnd';
          match.phaseT = 0;
        } else {
          if (match.winner) match.round += 1;
          startRound();
        }
      }
      break;
    }
    default:
      break;
  }
  // Ghost bars trail the true health, so damage reads as a draining wound.
  match.fighters.forEach((f, i) => {
    if (match.ghost[i] > f.hp) match.ghost[i] = Math.max(f.hp, match.ghost[i] - 0.22);
  });
  stepEffects();
}

// ---------- drawing ----------

function draw() {
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  drawStage(ctx, titleT);
  const [a, b] = match.fighters;

  if (match.phase === 'title') {
    ctx.save();
    ctx.translate(a.x, a.y);
    drawFigure(ctx, a.def, 'idle', 0, titleT, false, false);
    ctx.restore();
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(-1, 1);
    drawFigure(ctx, b.def, 'idle', 0, titleT, false, false);
    ctx.restore();
    drawTitleScreen(ctx, FIGHTERS, titleT, 'sound on first key · M mutes');
    return;
  }

  drawFighter(ctx, a, titleT);
  drawFighter(ctx, b, titleT);
  drawEffects(ctx, match.fx);
  drawHUD(ctx, match);

  if (match.phase === 'intro') drawBanner(ctx, match.banner, match.bannerSub, match.phaseT, true);
  if (match.phase === 'over') drawBanner(ctx, match.banner, match.bannerSub, Math.min(match.phaseT, 30), true);
  if (match.phase === 'matchEnd') drawMatchEnd(ctx, match.winner, match.phaseT);
}

// ---------- the loop ----------

let shotT = 0;
function frame() {
  titleT += 1;
  if (shotName) {
    // Hold the posed moment; re-pose it every ninety ticks so its sparks
    // are alive whenever the shutter falls.
    shotT += 1;
    stepEffects();
    if (shotT > 90) {
      match = buildScene(shotName);
      shotT = 0;
    }
    draw();
  } else if (match.phase === 'title') {
    if (kb.pressedEdges.has('Enter')) {
      match = newMatch('ai');
    } else if (kb.pressedEdges.has('Digit2')) {
      match = newMatch('versus');
    }
    draw();
  } else if (match.phase === 'matchEnd') {
    match.phaseT += 1;
    stepEffects();
    if (kb.pressedEdges.has('Enter') || (match.mode === 'demo' && match.phaseT > 220)) {
      match = newMatch(match.mode);
    }
    draw();
  } else {
    stepMatch();
    draw();
  }
  if (kb.pressedEdges.has('KeyM')) sound.toggleMute();
  kb.endTick();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
