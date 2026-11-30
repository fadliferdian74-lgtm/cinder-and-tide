// input.js — the keyboard, and nothing else.
//
// One Keyboard class owns every key the game listens to. Each player gets a
// map of named actions to physical keys; the class reports, per action,
// whether it is held, and whether it was pressed on this exact tick (the
// edge), because a fighting game lives on edges: a strike pressed during
// recovery must not leak out later, and a dash is two taps of the same
// direction inside a short window, which `tapped` detects per player.

export const P1_KEYS = {
  left: ['KeyA'],
  right: ['KeyD'],
  jump: ['KeyW'],
  guard: ['KeyS'],
  light: ['KeyF'],
  heavy: ['KeyG'],
  special: ['KeyH'],
};

export const P2_KEYS = {
  left: ['ArrowLeft'],
  right: ['ArrowRight'],
  jump: ['ArrowUp'],
  guard: ['ArrowDown'],
  light: ['Comma', 'Numpad1'],
  heavy: ['Period', 'Numpad2'],
  special: ['Slash', 'Numpad3'],
};

const DASH_WINDOW = 16; // ticks between the two taps of a dash

export class Keyboard {
  constructor(target) {
    this.down = new Set();
    this.pressedEdges = new Set();
    this.lastTap = new Map(); // "player:dir" -> tick of the previous tap
    this.dashFlags = new Set(); // "player:dir" set on the tick a dash fires
    this.tick = 0;
    target.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      if (e.code.startsWith('Arrow')) e.preventDefault();
      this.down.add(e.code);
      this.pressedEdges.add(e.code);
    });
    target.addEventListener('keyup', (e) => this.down.delete(e.code));
    target.addEventListener('blur', () => this.down.clear());
  }

  held(map, action) {
    return map[action].some((code) => this.down.has(code));
  }

  pressed(map, action) {
    return map[action].some((code) => this.pressedEdges.has(code));
  }

  // Call once per fighter per tick: returns -1, 0 or 1 when a dash fires.
  dashDirection(playerId, map) {
    for (const [action, dir] of [['left', -1], ['right', 1]]) {
      if (!this.pressed(map, action)) continue;
      const key = `${playerId}:${dir}`;
      const prev = this.lastTap.get(key);
      this.lastTap.set(key, this.tick);
      if (prev !== undefined && this.tick - prev <= DASH_WINDOW) {
        this.lastTap.delete(key);
        return dir;
      }
    }
    return 0;
  }

  // Called by the game loop at the very end of each tick.
  endTick() {
    this.pressedEdges.clear();
    this.tick += 1;
  }
}
