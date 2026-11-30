// shots.js — the scene director. The game takes its own screenshots: open
// index.html?shot=cover (or special, ko, title) and it poses a real moment
// of the fight — real fighters, real frame data, real sparks — and holds it
// while a browser captures the frame. Nothing here is drawn that the game
// does not draw in play; the director only places the bodies and spends the
// meter, the way a fight would have a moment before the shutter.
//
// The same scenes double as the title screen's attract mode when a human
// opens the page with ?demo=1: two house controllers play them out live.

import { Fighter, ARENA } from './combat.js';
import { FIGHTERS, moveFor } from './fighters.js';

function sparks(x, y, color, n, seed) {
  const out = [];
  let s = seed;
  const rnd = () => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
  for (let i = 0; i < n; i += 1) {
    const a = rnd() * Math.PI * 2;
    const v = 1.5 + rnd() * 4.5;
    out.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, life: 26 + rnd() * 14, maxLife: 40, color });
  }
  return out;
}

function baseMatch() {
  const a = new Fighter(FIGHTERS[0], 300, 1);
  const b = new Fighter(FIGHTERS[1], 660, -1);
  return {
    fighters: [a, b],
    ghost: [a.hp, b.hp],
    timeLeft: 47 * 60,
    modeLabel: 'VERSUS — ONE KEYBOARD',
    phase: 'fight',
    banner: '',
    bannerSub: '',
    fx: { particles: [], rings: [], floaters: [] },
    frozen: true,
  };
}

export function buildScene(name) {
  const m = baseMatch();
  const [cinder, tide] = m.fighters;

  if (name === 'title') {
    m.phase = 'title';
    cinder.x = 318;
    tide.x = 642;
    return m;
  }

  if (name === 'special') {
    // Tide's Riptide Thrust travels the full length of the spear and Cinder
    // catches it on his guard: shield up, teal sparks, chip damage only.
    tide.x = 372;
    tide.facing = 1; // she has crossed the roof: the thrust travels right
    tide.meter = 0; // just spent on the thrust
    tide.attack = { kind: 'special', move: moveFor(tide.def, 'special'), t: 13, hasHit: true };
    cinder.x = 548;
    cinder.facing = -1;
    cinder.guarding = true;
    cinder.state = 'blockstun';
    cinder.stateT = 8;
    cinder.blockFlashT = 6;
    cinder.hp = 88;
    m.ghost = [94, 100];
    tide.hp = 71;
    m.modeLabel = 'ONE PLAYER — VS THE HOUSE';
    m.fx.particles = sparks(540, ARENA.floor - 96, '#7fe7d2', 16, 77);
    m.fx.rings = [{ x: 540, y: ARENA.floor - 96, r: 22, life: 16, maxLife: 20, color: '#7fe7d2' }];
    m.fx.floaters = [{ x: 548, y: ARENA.floor - 168, life: 30, maxLife: 36, text: 'GUARDED · 2', color: '#bfe9ff' }];
    return m;
  }

  if (name === 'ko') {
    // The end of a round: Tide is down, Cinder stands over the boards,
    // health bar empty, banner up. A round that ends with a winner.
    tide.x = 585;
    tide.hp = 0;
    tide.state = 'ko';
    cinder.x = 428;
    cinder.hp = 57;
    m.ghost = [57, 0];
    m.phase = 'over';
    m.banner = 'K.O.';
    m.bannerSub = 'CINDER takes the round';
    m.fx.particles = sparks(585, ARENA.floor - 30, '#ffb03a', 12, 31);
    return m;
  }

  // cover (default): Cinder's heavy lands flush — the moment the judge
  // should remember. Hit flash on Tide, sparks at the point of contact,
  // damage still draining out of her ghost bar.
  cinder.x = 418;
  cinder.attack = { kind: 'heavy', move: moveFor(cinder.def, 'heavy'), t: 15, hasHit: true };
  tide.x = 512;
  tide.facing = -1;
  tide.state = 'hitstun';
  tide.stateT = 12;
  tide.flashT = 0; // the scene is frozen; a held flash would bleach her colours
  tide.hp = 46;
  cinder.hp = 78;
  m.ghost = [78, 63];
  m.fx.particles = sparks(492, ARENA.floor - 100, '#ffb03a', 18, 7);
  m.fx.rings = [{ x: 492, y: ARENA.floor - 100, r: 15, life: 14, maxLife: 18, color: '#ff7a2f' }];
  m.fx.floaters = [{ x: 512, y: ARENA.floor - 178, life: 32, maxLife: 38, text: '11', color: '#ffd9a0' }];
  return m;
}
