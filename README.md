# When the Mountain Calls — an ASCII roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/vivekanope123/when-the-mountain-calls-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/vivekanope123/when-the-mountain-calls-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop browser ASCII roguelike: nine seeded regions, one `@`
adventurer, a relic, a curse of ice and dark, gear that opens the way, and a
pass that changes behind you. One keyboard turn at a time.

## The game

Seed 1 sets the quest: **Recover the Sun Relic** — take it from the Sun
Shrine (Region 7) and carry it home to Base Camp (Region 1). The true clue
is on screen from the first turn: the relic sleeps in the Shrine of Region 7,
and the old goatherd's song was true.

- **Nine connected regions** — Base Camp, Goat Meadow, Pine Wood, Ice Bridge,
  Dark Cave, The Chasm, Sun Shrine, Blizzard Ridge, The Summit — each with
  its own terrain, danger, and inhabitants.
- **Gear gates danger** — crampons for the ice, a torch for the dark cave
  (and +3 damage against wolves and snakes), rope to repair the bridge over
  the chasm, a warm cloak for the blizzard.
- **Five enemy kinds plus a boss** — Mountain Goat, Rock Snake, Snow Wolf,
  Stone Golem, Harpy, and the Mountain King (30 HP, guards the relic).
- **A real tactical choice in every ordinary encounter** — attack, lure a
  beast onto the ice where it slips (−2 HP), frighten a wolf or snake off
  with the torch (T), or slip past and pay in turns.
- **The pass changes on the way back** — taking the relic brings an avalanche
  down: the old road is buried under rubble (X), storm wolves move into the
  high regions, and home lies over the ridge (Regions 8-9-6-3-2-1).
- **Death ends the run** — and the run reports its outcome, with turns, foes
  defeated, regions visited, and score.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network, no dependencies: `game/index.html` and its ES
modules, plain static files. `?seed=N` fixes the pass; `?shot=start|encounter|return|end&seed=1`
stages the four screenshots in `screenshots/`.

## Controls

Move: arrows / WASD (1 turn each) · `.` wait · `T` brandish the torch ·
`P` pause · `R` restart · `Space` start.

## How it is built

```
main.ts            hand-in program: copies game/ + screenshots/ to /output
                   and writes dossier.json with the vendored make.fun library
serve.ts           tiny static server for local play
shots.json         the four staged screenshots and their ?shot= URLs
game/index.html    the page
game/src/config.js tuning, palette, regions, enemies, quests
game/src/random.js seeded RNG (mulberry32)
game/src/world.js  the rules: the pass, the quest, gear gates, combat,
                   the boss, the avalanche, win/lose
game/src/input.js  keyboard: one keypress is one turn
game/src/render.js drawing: the ASCII pass, the side panel (seed, region,
                   quest, true clue, gear, encounter, log), title/end
game/src/shots.js  the staged screenshot scenes, played by the real rules
game/src/main.js   boot and the one loop
vendor/makefun-game.ts  make.fun's game library (vendored, unchanged)
```

Verified end to end: a scripted playthrough of seed 1 (all four gear, the
boss duel, the relic, the changed pass, the walk home) wins in 276 turns,
score 565; all 20 seeds 1–20 generate fully connected passes; the four
screenshots are real renders of this code in Chromium at 1280×720.

## Credits

Original ASCII roguelike — design, code and ASCII art by vivekanope. No
borrowed art, no external assets, no forks or ports of existing roguelikes.

---

<sub>Entered on [make.fun](https://make.fun/?ref=9mfqd80q&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
