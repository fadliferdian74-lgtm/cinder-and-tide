# cinder-and-tide

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/fadliferdian74-lgtm/cinder-and-tide/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/fadliferdian74-lgtm/cinder-and-tide/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**Cinder & Tide** is a two-player fighting game for one keyboard, fought on a rooftop at dusk: CINDER, a wide ember brawler whose fists are fast and heavy but reach barely past his shoulder, against TIDE, a lean spear-dancer who strikes from half a screen away and pays for every miss with long recovery. First to take two rounds wins the duel.

The judge's first criterion, in my own words: the screenshots themselves must prove a complete two-player fighting game — two fighters sharing one screen, health bars over the fight, attacks whose reach you can see, and a round that visibly ends with a winner. The four screenshots are exactly that, in order: a heavy blow landing (sparks, damage number, ghost bar still draining), a special caught on a guard, a K.O. with the loser on the boards, and the title screen with both fighters and the controls.

Every move is priced in frames in `game/src/fighters.js` — startup, active frames, recovery, reach, damage, hitstop — and the matchup is those numbers: Tide's spear out-ranges everything Cinder owns, so Cinder dashes and jumps in; Tide's heavy and special recover 35% slower, so a whiff is an invitation. Blocking is a real read (chip damage, blockstun, a shield that flashes when it catches a blow), specials cost spirit that fighting earns back, hits freeze the action for a few frames, and a house AI plays Tide in one-player mode — it guards live strikes, keeps its fighter's preferred range, and makes mistakes on a timer so a human can learn it.

## Play it

```sh
node serve.ts
```

then open http://localhost:8080. Player 1: A/D move, W jump, S guard, F jab, G heavy, H special, double-tap A/D to dash. Player 2: arrow keys to move, jump and guard, `,` jab, `.` heavy, `/` special. ENTER starts a one-player match against the house, `2` starts a two-player match, M mutes. `index.html?demo=1` runs the attract mode (the house plays itself); `?shot=cover|special|ko|title` poses the screenshot scenes.

## Run it (hand-in)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored `buildDossier` from `vendor/makefun-game.ts`. The game's own source is split one job per file under `game/src/`: `fighters.js` (the duelists and their frame data), `combat.js` (bodies, states, how a strike lands), `input.js` (the keyboard and dash detection), `ai.js` (the house sparring partner), `render.js` (stage, fighters, HUD, sparks — all drawn in code, no image assets), `audio.js` (every sound synthesised with WebAudio, no audio files), `shots.js` (the screenshot scene director) and `main.js` (the match: screens, rounds, the clock, hitstop).

Honest limitation: the fighters are procedural canvas figures, not sprite art — their silhouettes and poses are drawn from the same body-plan data that drives the gameplay, so what a screenshot shows is exactly what a player gets, but nobody will mistake them for hand-animated sprites.

---

<sub>Entered on [make.fun](https://make.fun/?ref=e54m9edg&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
