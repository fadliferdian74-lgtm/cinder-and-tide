// ai.js — the house sparring partner: a small state machine that reads the
// fight the way a patient player does. It walks into its own fighter's
// preferred range (a brawler crowds, a spear-fighter keeps her distance),
// guards when a strike is coming at it, and spends spirit on a special only
// from range where the special actually reaches. It makes mistakes on a
// timer — reacting a few ticks late and sometimes picking the honest jab
// over the perfect punish — so a human can learn it and beat it.

export class Controller {
  constructor() {
    this.thinkT = 0;
    this.plan = { move: 0, guard: false };
    this.queued = null; // an attack kind waiting for its moment
  }

  intent(me, foe, rng) {
    const out = { move: 0, jump: false, guard: false, light: false, heavy: false, special: false, dash: 0 };
    const dist = Math.abs(foe.x - me.x);
    const toward = Math.sign(foe.x - me.x) || 1;
    const myReach = me.def.reach.heavy;

    this.thinkT -= 1;
    if (this.thinkT <= 0) {
      this.thinkT = 7 + Math.floor(rng() * 9); // re-decide every 7–15 ticks
      this.plan = this.decide(me, foe, dist, toward, rng);
    }

    // Defence first: a live enemy strike nearby means guard, most of the time.
    const foeStriking = foe.attack && foe.attack.t <= foe.attack.move.startup + 2;
    if (foeStriking && dist < foe.def.reach.heavy + 46 && !me.airborne) {
      if (rng() < 0.78) {
        out.guard = true;
        return out;
      }
    }

    out.move = this.plan.move;
    out.guard = this.plan.guard && dist < myReach + 30;

    if (this.queued && !me.busy && !me.airborne) {
      out[this.queued] = true;
      this.queued = null;
    }
    if (this.plan.jumpIn && !me.airborne && !me.busy) {
      out.jump = true;
      out.move = toward;
      this.plan.jumpIn = false;
      this.plan.airLightAt = 12;
    }
    if (this.plan.airLightAt !== undefined) {
      this.plan.airLightAt -= 1;
      if (this.plan.airLightAt <= 0 && me.airborne) {
        out.light = true;
        delete this.plan.airLightAt;
      }
    }
    return out;
  }

  decide(me, foe, dist, toward, rng) {
    const plan = { move: 0, guard: false };
    const sweet = me.def.reach.light * 0.9; // where this fighter wants to live

    if (me.busy) return plan;

    if (dist > sweet + 26) {
      plan.move = toward;
      if (dist > 300 && rng() < 0.1) plan.jumpIn = true;
      if (me.def.id === 'tide' && dist < me.def.reach.special && me.meter >= 50 && rng() < 0.3) {
        this.queued = 'special'; // the spear speaks from downtown
      }
      return plan;
    }
    if (dist < sweet * 0.55) {
      // Crowded: mostly step back out to striking range, sometimes jab out.
      if (rng() < 0.6) plan.move = -toward;
      else this.queued = 'light';
      return plan;
    }
    // In range: strike, weighted by what this body does best.
    const roll = rng();
    if (me.meter >= 50 && dist <= me.def.reach.special * 0.92 && roll < 0.3) this.queued = 'special';
    else if (roll < 0.62) this.queued = 'light';
    else this.queued = 'heavy';
    if (rng() < 0.22) plan.guard = true; // patience between exchanges
    return plan;
  }
}

// A coin-flip brain for the attract mode: two Controllers already read the
// fight; demo mode simply lets both sides use one, at a gentler tempo.
export function demoIntent(controller, me, foe, rng) {
  const intent = controller.intent(me, foe, rng);
  if (rng() < 0.25) {
    intent.light = false;
    intent.heavy = false;
    intent.special = false;
  }
  return intent;
}
