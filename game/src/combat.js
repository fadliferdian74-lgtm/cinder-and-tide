// combat.js — bodies in motion: the Fighter class and how a strike lands.
//
// A Fighter is a small state machine. It is either free (walking, jumping,
// guarding, dashing, starting a strike), mid-strike (counting through the
// move's startup, active and recovery frames from fighters.js), stunned
// (hitstun or blockstun), or down (ko). The Match in main.js owns the round;
// this file owns everything one body does, and the one question two bodies
// ask each other: did that strike connect?

import { moveFor } from './fighters.js';

export const ARENA = { floor: 452, left: 56, right: 904 };
const GRAVITY = 0.72;
const MIN_GAP = 6;

export class Fighter {
  constructor(def, x, facing) {
    this.def = def;
    this.homeX = x;
    this.facing = facing;
    this.roundsWon = 0;
    this.reset();
  }

  reset() {
    this.x = this.homeX;
    this.y = ARENA.floor;
    this.vx = 0;
    this.vy = 0;
    this.hp = this.def.hp;
    this.meter = 25; // a little spirit in hand, so a special is never far away
    this.state = 'free'; // free | hitstun | blockstun | ko
    this.stateT = 0;
    this.attack = null; // { kind, move, t, hasHit }
    this.guarding = false;
    this.dashT = 0;
    this.airStruck = false;
    this.flashT = 0; // white flash right after being hit (render reads this)
    this.blockFlashT = 0;
  }

  get airborne() {
    return this.y < ARENA.floor - 0.5;
  }

  get busy() {
    return this.state !== 'free' || this.attack !== null;
  }

  // The rectangle a strike must touch: the body, feet at this.y.
  hurtbox() {
    const w = this.def.width;
    const h = this.state === 'ko' ? 26 : this.def.height;
    return { x0: this.x - w / 2, x1: this.x + w / 2, y0: this.y - h, y1: this.y };
  }

  // The rectangle this fighter's live strike covers, or null between frames.
  hitbox() {
    if (!this.attack || this.attack.hasHit) return null;
    const { move, t } = this.attack;
    if (t <= move.startup || t > move.startup + move.active) return null;
    const near = this.x + this.facing * (this.def.width / 2 - 4);
    const far = near + this.facing * move.reach;
    const top = this.airborne ? this.y - this.def.height * 0.72 : this.y - this.def.height * 0.82;
    return {
      x0: Math.min(near, far),
      x1: Math.max(near, far),
      y0: top,
      y1: top + 44,
      move,
      kind: this.attack.kind,
    };
  }

  startAttack(kind) {
    const move = moveFor(this.def, kind);
    if (move.meter > 0 && this.meter < move.meter) return false;
    this.meter -= move.meter;
    this.attack = { kind, move, t: 0, hasHit: false };
    this.guarding = false;
    if (kind === 'special') this.vx = this.facing * 4.2; // specials step in
    return true;
  }

  // intent: { move:-1|0|1, jump, guard, light, heavy, special, dash:-1|0|1 }
  step(intent, foe) {
    if (this.flashT > 0) this.flashT -= 1;
    if (this.blockFlashT > 0) this.blockFlashT -= 1;
    if (this.state === 'ko') return;

    // Stun counts down and the body only slides.
    if (this.state === 'hitstun' || this.state === 'blockstun') {
      this.stateT -= 1;
      if (this.stateT <= 0) this.state = 'free';
      this.slide();
      this.gravity();
      return;
    }

    // A strike in flight runs its frames; the feet mostly stay planted.
    if (this.attack) {
      this.attack.t += 1;
      const { move } = this.attack;
      if (this.attack.t > move.startup + move.active + move.recovery) this.attack = null;
      if (this.attack && this.attack.kind === 'special') this.slide();
      else this.vx = 0;
      this.gravity();
      return;
    }

    // Free: face the foe on the ground, then act on intent.
    if (!this.airborne) this.facing = foe.x >= this.x ? 1 : -1;
    this.guarding = intent.guard && !this.airborne;

    if (intent.dash !== 0 && !this.airborne) {
      this.dashT = 9;
      this.vx = intent.dash * this.def.dashSpeed;
    } else if (this.dashT > 0) {
      this.dashT -= 1;
    } else if (this.guarding) {
      this.vx = 0;
    } else {
      this.vx = intent.move * this.def.walkSpeed * (this.airborne ? 0.72 : 1);
    }

    if (intent.jump && !this.airborne && !this.guarding) {
      this.vy = this.def.jumpVel;
      this.y -= 1;
      this.airStruck = false;
    }

    if (!this.guarding) {
      if (this.airborne) {
        if (intent.light && !this.airStruck) {
          if (this.startAttack('air')) this.airStruck = true;
        }
      } else if (intent.light) this.startAttack('light');
      else if (intent.heavy) this.startAttack('heavy');
      else if (intent.special) this.startAttack('special');
    }

    this.x += this.vx;
    this.gravity();
    this.keepInside();
    this.keepApart(foe);
  }

  slide() {
    this.x += this.vx;
    this.vx *= 0.82;
    if (Math.abs(this.vx) < 0.05) this.vx = 0;
    this.keepInside();
  }

  gravity() {
    if (this.airborne || this.vy < 0) {
      this.vy += GRAVITY;
      this.y += this.vy;
      if (this.y >= ARENA.floor) {
        this.y = ARENA.floor;
        this.vy = 0;
      }
    }
  }

  keepInside() {
    const half = this.def.width / 2;
    this.x = Math.max(ARENA.left + half, Math.min(ARENA.right - half, this.x));
  }

  keepApart(foe) {
    if (foe.state === 'ko') return;
    const min = this.def.width / 2 + foe.def.width / 2 + MIN_GAP;
    const dx = foe.x - this.x;
    if (Math.abs(dx) < min && Math.abs(foe.y - this.y) < 60) {
      const push = (min - Math.abs(dx)) / 2 * Math.sign(dx || 1);
      this.x -= push;
      foe.x += push;
      this.keepInside();
      foe.keepInside();
    }
  }
}

// Did attacker's live strike touch defender? If so, apply it and describe it.
// Returns null, or { kind, blocked, damage, x, y } for effects and sound.
export function resolveStrike(attacker, defender) {
  const box = attacker.hitbox();
  if (!box) return null;
  const hurt = defender.hurtbox();
  if (box.x1 < hurt.x0 || box.x0 > hurt.x1 || box.y1 < hurt.y0 || box.y0 > hurt.y1) return null;

  attacker.attack.hasHit = true;
  const move = box.move;
  const facingHit = Math.sign(defender.x - attacker.x) || attacker.facing;
  const blocked = defender.guarding && !defender.airborne
    && (defender.state === 'free' || defender.state === 'blockstun');
  const damage = blocked ? Math.max(1, Math.ceil(move.damage * 0.1)) : move.damage;

  defender.hp = Math.max(0, defender.hp - damage);
  defender.vx = facingHit * move.push * 0.55;
  attacker.meter = Math.min(100, attacker.meter + move.damage * 1.1);
  defender.meter = Math.min(100, defender.meter + move.damage * 0.7);

  const at = { x: (Math.max(box.x0, hurt.x0) + Math.min(box.x1, hurt.x1)) / 2, y: (box.y0 + box.y1) / 2 };
  if (defender.hp <= 0) {
    defender.state = 'ko';
    defender.attack = null;
    defender.vx = facingHit * 7;
  } else if (blocked) {
    defender.state = 'blockstun';
    defender.stateT = move.blockstun;
    defender.blockFlashT = 6;
  } else {
    defender.state = 'hitstun';
    defender.stateT = move.stun;
    defender.attack = null;
    defender.flashT = 5;
  }
  return { kind: box.kind, blocked, damage, hitstop: move.hitstop, ...at };
}
