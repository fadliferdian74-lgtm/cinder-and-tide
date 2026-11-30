// fighters.js — the two duelists of Cinder & Tide, as data.
//
// The matchup is the game: CINDER is a short, wide brawler whose fists are
// fast and heavy but reach barely past his own shoulder; TIDE is a lean
// spear-dancer who strikes from half a screen away yet pays for every miss
// with long recovery. Every move below is priced in frames — startup before
// it can hit, active frames while its hitbox is live, recovery before the
// fighter may act again — plus its reach in pixels and its damage. A player
// who learns these numbers can read the fight; that is the depth we ship.
//
// Frame data is at 60 ticks per second. `hitstop` is how long the whole
// fight freezes when the move lands (the "feel" budget), `push` how far the
// victim slides, `meter` how much spirit the move costs (specials only).

export const TICK = 60;

export const MOVES = {
  light:  { startup: 5,  active: 4,  recovery: 9,  damage: 5,  hitstop: 3, push: 6,  stun: 11, blockstun: 6,  meter: 0 },
  heavy:  { startup: 13, active: 5,  recovery: 20, damage: 11, hitstop: 6, push: 14, stun: 17, blockstun: 10, meter: 0 },
  special:{ startup: 10, active: 8,  recovery: 24, damage: 14, hitstop: 7, push: 20, stun: 20, blockstun: 12, meter: 50 },
  air:    { startup: 6,  active: 6,  recovery: 12, damage: 7,  hitstop: 4, push: 10, stun: 13, blockstun: 7,  meter: 0 },
};

export const FIGHTERS = [
  {
    id: 'cinder',
    name: 'CINDER',
    title: 'the Ember Brawler',
    // Body plan: wide and low. `reach` is added to each move's base range.
    height: 118,
    width: 54,
    walkSpeed: 3.1,
    dashSpeed: 9.5,
    jumpVel: -13.5,
    hp: 100,
    reach: { light: 52, heavy: 66, special: 118, air: 56 },
    // Palette — ember oranges on charcoal cloth.
    skin: '#c97b4a',
    main: '#e2542a',
    dark: '#8f2f16',
    accent: '#ffb03a',
    hair: '#ff7a2f',
    weapon: 'fists',
    specialName: 'EMBER RUSH',
    taunt: 'Burn bright, fall fast.',
  },
  {
    id: 'tide',
    name: 'TIDE',
    title: 'the Spear Dancer',
    // Body plan: tall and narrow; the spear buys reach, the frame pays recovery.
    height: 128,
    width: 40,
    walkSpeed: 3.5,
    dashSpeed: 10.5,
    jumpVel: -14.5,
    hp: 100,
    reach: { light: 84, heavy: 108, special: 150, air: 88 },
    // Palette — sea teals on deep blue cloth.
    skin: '#e0b48c',
    main: '#1f8ea3',
    dark: '#0f5568',
    accent: '#7fe7d2',
    hair: '#123a5e',
    weapon: 'spear',
    specialName: 'RIPTIDE THRUST',
    taunt: 'The wave always arrives.',
  },
];

// Per-fighter recovery tax: Tide's long weapons take longer to come back.
// Applied as a multiplier on the recovery of heavy and special moves only,
// so her lights stay honest jabs and her big swings are the gamble.
export const RECOVERY_TAX = { cinder: 1.0, tide: 1.35 };

export function moveFor(fighter, kind) {
  const base = MOVES[kind];
  const tax = kind === 'heavy' || kind === 'special' ? RECOVERY_TAX[fighter.id] : 1;
  return {
    ...base,
    recovery: Math.round(base.recovery * tax),
    reach: fighter.reach[kind],
  };
}
