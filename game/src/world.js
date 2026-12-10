// When the Mountain Calls — the rules, with no drawing and no browser in it:
// the seeded nine-region pass, the quest, gear-gated danger, turn-based
// combat, the boss, the avalanche that changes the pass on the way back,
// and the win/lose conditions. step() advances one player turn and returns
// what happened as bit flags, so the caller can react without the world
// knowing about screens or keys.
import { COLS, ROWS, REGION_W, REGION_H, REGIONS, GEAR, QUESTS, ENEMIES, SPAWNS, PLAYER } from './config.js';
import { makeRng } from './random.js';

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_QUEST = 4;
export const EVENT_OVER = 8;
export const EVENT_WIN = 16;

function regionRect(id) {
  const col = (id - 1) % 3;
  const row = Math.floor((id - 1) / 3);
  return { x0: 1 + col * 22, y0: 1 + row * 9, w: REGION_W, h: REGION_H };
}

function floorChar(theme, rng) {
  switch (theme) {
    case 'camp': return rng.chance(0.25) ? '*' : '.';
    case 'meadow': return rng.chance(0.3) ? ',' : '.';
    case 'forest': return rng.chance(0.2) ? ',' : '.';
    case 'ice': return rng.chance(0.55) ? '~' : '.';
    case 'blizzard': case 'summit': return rng.chance(0.4) ? '*' : '.';
    default: return '.';
  }
}

export function createWorld(seed) {
  let rng = makeRng(seed);
  // Seed 1 is the relic quest: (seed + 2) % 3 maps 1 -> relic, 2 -> curse, 3 -> beast.
  const quest = QUESTS[(seed + 2) % 3];
  const tiles = [];
  const corridors = [];
  const enemies = [];
  const items = [];
  const log = [];
  const state = {
    seed, quest, tiles, corridors, enemies, items, log,
    player: { x: 0, y: 0, hp: PLAYER.maxHp, maxHp: PLAYER.maxHp },
    gear: {}, turn: 0, score: 0, kills: 0,
    region: 1, visited: new Set([1]),
    relicTaken: false, passChanged: false,
    won: false, dead: false, outcome: '', bossDead: false,
    best: 0,
  };

  function inBounds(x, y) { return x >= 0 && x < COLS && y >= 0 && y < ROWS; }
  function tileAt(x, y) { return inBounds(x, y) ? tiles[y][x] : '#'; }
  function setTile(x, y, c) { if (inBounds(x, y)) tiles[y][x] = c; }

  function regionAt(x, y) {
    for (const r of REGIONS) {
      const rc = regionRect(r.id);
      if (x >= rc.x0 && x < rc.x0 + rc.w && y >= rc.y0 && y < rc.y0 + rc.h) return r.id;
    }
    return 0;
  }

  function randomFloorIn(regionId) {
    const rc = regionRect(regionId);
    for (let tries = 0; tries < 200; tries += 1) {
      const x = rc.x0 + rng.int(rc.w);
      const y = rc.y0 + rng.int(rc.h);
      const t = tileAt(x, y);
      if (t === '.' || t === ',' || t === '*' || t === '~') return { x, y };
    }
    return { x: rc.x0 + 2, y: rc.y0 + 2 };
  }

  function build() {
    // Rebuild into the same arrays the rules close over, so reset() can
    // rebuild the pass without orphaning any of them.
    tiles.length = 0;
    enemies.length = 0;
    items.length = 0;
    corridors.length = 0;
    for (let y = 0; y < ROWS; y += 1) tiles.push(new Array(COLS).fill('#'));
    // Rooms.
    for (const r of REGIONS) {
      const rc = regionRect(r.id);
      for (let y = rc.y0; y < rc.y0 + rc.h; y += 1) {
        for (let x = rc.x0; x < rc.x0 + rc.w; x += 1) setTile(x, y, floorChar(r.theme, rng));
      }
    }
    // Pine trees in the wood (impassable trunks, sparse so the wood stays open).
    {
      const rc = regionRect(3);
      for (let i = 0; i < 14; i += 1) {
        const p = randomFloorIn(3);
        if (p.x > rc.x0 + 1 && p.y > rc.y0 + 1) setTile(p.x, p.y, 'T');
      }
    }
    // The chasm in region 6: a void band with one rope bridge.
    {
      const rc = regionRect(6);
      const bandY = rc.y0 + 3;
      const bridgeX = rc.x0 + 10;
      for (let x = rc.x0; x < rc.x0 + rc.w; x += 1) {
        setTile(x, bandY, ' ');
        setTile(x, bandY + 1, ' ');
      }
      setTile(bridgeX, bandY, '=');
      setTile(bridgeX, bandY + 1, '=');
      state.bridgeX = bridgeX;
      state.bandY = bandY;
    }
    // Corridors between neighbouring regions (recorded, so the avalanche
    // can later block exactly the road the player came in on).
    function hCorridor(leftId, rightId) {
      const a = regionRect(leftId); const b = regionRect(rightId);
      const y = a.y0 + 1 + rng.int(a.h - 2);
      const cells = [];
      for (let x = a.x0 + a.w; x < b.x0; x += 1) { setTile(x, y, '.'); cells.push([x, y]); }
      corridors.push({ a: leftId, b: rightId, cells });
    }
    function vCorridor(topId, bottomId) {
      const a = regionRect(topId); const b = regionRect(bottomId);
      const x = a.x0 + 2 + rng.int(a.w - 4);
      const cells = [];
      for (let y = a.y0 + a.h; y < b.y0; y += 1) { setTile(x, y, '.'); cells.push([x, y]); }
      corridors.push({ a: topId, b: bottomId, cells });
    }
    hCorridor(1, 2); hCorridor(2, 3); hCorridor(4, 5); hCorridor(5, 6); hCorridor(7, 8); hCorridor(8, 9);
    vCorridor(1, 4); vCorridor(2, 5); vCorridor(3, 6); vCorridor(4, 7); vCorridor(5, 8); vCorridor(6, 9);
    // The Sun Altar in region 7, where the relic waits.
    {
      const rc = regionRect(7);
      setTile(rc.x0 + 10, rc.y0 + 2, 'A');
      state.altar = { x: rc.x0 + 10, y: rc.y0 + 2 };
    }
    // Gear, along the road in the order the pass demands it. The rope must
    // lie on the near side of the chasm (north of the void band), or the
    // bridge it repairs could never be reached.
    const gearSpots = { crampons: 2, torch: 3, rope: 6, cloak: 8 };
    for (const [kind, regionId] of Object.entries(gearSpots)) {
      let p = randomFloorIn(regionId);
      if (kind === 'rope') {
        const rc = regionRect(6);
        for (let tries = 0; tries < 200 && p.y >= state.bandY; tries += 1) p = randomFloorIn(6);
        if (p.y >= state.bandY) p = { x: rc.x0 + 3, y: rc.y0 + 1 };
      }
      items.push({ kind: 'gear', gear: kind, x: p.x, y: p.y, glyph: GEAR[kind].glyph, name: GEAR[kind].name });
    }
    // Potions, herbs and gold, scattered through the pass.
    const scatter = [['potion', 8], ['herb', 8], ['gold', 7]];
    for (const [kind, count] of scatter) {
      for (let i = 0; i < count; i += 1) {
        const regionId = 1 + rng.int(9);
        const p = randomFloorIn(regionId);
        items.push({ kind, x: p.x, y: p.y,
          glyph: kind === 'potion' ? '!' : kind === 'herb' ? '+' : '$',
          name: kind === 'potion' ? 'Mountain Potion (+15 HP)' : kind === 'herb' ? 'Healing Herb (+8 HP)' : 'Gold (+5 score)' });
      }
    }
    // Enemies, by the region tables in config.js.
    for (const [regionId, table] of Object.entries(SPAWNS)) {
      for (const [kind, count] of table) {
        for (let i = 0; i < count; i += 1) {
          const p = randomFloorIn(Number(regionId));
          const def = ENEMIES[kind];
          enemies.push({ kind, glyph: def.glyph, name: def.name, x: p.x, y: p.y,
            hp: def.hp, maxHp: def.hp, dmg: def.dmg, score: def.score,
            chase: def.chase, speed: def.speed, flies: !!def.flies, boss: !!def.boss, moved: false });
        }
      }
    }
    // The adventurer starts at Base Camp.
    const start = regionRect(1);
    state.player.x = start.x0 + 10;
    state.player.y = start.y0 + 4;
    state.player.hp = state.player.maxHp;
  }

  function say(text) {
    log.push(text);
    if (log.length > 5) log.shift();
  }

  function enemyAt(x, y) {
    return enemies.find((e) => e.x === x && e.y === y && e.hp > 0);
  }

  function itemAt(x, y) {
    return items.find((i) => i.x === x && i.y === y);
  }

  function passableForPlayer(x, y) {
    const t = tileAt(x, y);
    if (t === '#' || t === 'T' || t === 'X' || t === ' ') return { ok: false, why: t === ' ' ? 'The chasm yawns below. The rope bridge is the only way.' : t === 'X' ? 'Avalanche rubble blocks the way.' : 'Solid rock.' };
    if (t === '~' && !state.gear.crampons) return { ok: false, why: 'Black ice! You need crampons to cross.' };
    if (t === '=' && !state.gear.rope) return { ok: false, why: 'The rope bridge is down. You need rope to repair it.' };
    return { ok: true };
  }

  function attackPlayer(e) {
    let dmg = e.dmg;
    const rid = regionAt(state.player.x, state.player.y);
    if (rid === 5 && !state.gear.torch) dmg += 1; // struck from the dark
    state.player.hp -= dmg;
    say(`${e.name} hits you for ${dmg}. (${state.player.hp}/${state.player.maxHp} HP)`);
    if (state.player.hp <= 0) {
      state.player.hp = 0;
      state.dead = true;
      state.outcome = `Slain by ${e.name} in ${REGIONS[state.region - 1].name}, turn ${state.turn}. The mountain keeps its relic.`;
    }
    return EVENT_HIT;
  }

  function enemiesAct() {
    let events = 0;
    const p = state.player;
    for (const e of enemies) {
      if (e.hp <= 0 || state.dead || state.won) continue;
      // Stone Golems and the King move only every other turn: slow, heavy.
      if (e.speed === 0 && state.turn % 2 === 1) continue;
      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      if (dist === 1) { events |= attackPlayer(e); continue; }
      if (dist > e.chase) {
        // Wander.
        if (rng.chance(0.5)) {
          const nx = e.x + rng.int(3) - 1;
          const ny = e.y + rng.int(3) - 1;
          if (enemyStepOk(e, nx, ny)) { e.x = nx; e.y = ny; }
        }
        continue;
      }
      // Chase: step along the axis that closes the gap most.
      const steps = Math.abs(dx) >= Math.abs(dy)
        ? [[Math.sign(dx), 0], [0, Math.sign(dy)]]
        : [[0, Math.sign(dy)], [Math.sign(dx), 0]];
      for (const [sx, sy] of steps) {
        const nx = e.x + sx;
        const ny = e.y + sy;
        if (nx === p.x && ny === p.y) { events |= attackPlayer(e); break; }
        if (enemyStepOk(e, nx, ny)) {
          // Lure tactic: a beast chasing you onto the ice slips and hurts itself.
          if (tileAt(nx, ny) === '~' && !e.flies && rng.chance(0.5)) {
            e.hp -= 2;
            say(`${e.name} slips on the ice! (-2 HP)`);
            if (e.hp <= 0) { killEnemy(e); }
          } else {
            e.x = nx; e.y = ny;
          }
          break;
        }
      }
    }
    return events;
  }

  function enemyStepOk(e, x, y) {
    const t = tileAt(x, y);
    if (enemyAt(x, y)) return false;
    if (e.flies) return t !== '#' && t !== 'T' && t !== 'X';
    if (t === '#' || t === 'T' || t === 'X' || t === ' ' || t === '=') return false;
    if (t === 'A') return false;
    return true;
  }

  function killEnemy(e) {
    e.hp = 0;
    state.kills += 1;
    state.score += e.score;
    say(`${e.name} is defeated! (+${e.score} score)`);
    if (e.boss) {
      state.bossDead = true;
      say('The Mountain King falls. The shrine is yours.');
    }
  }

  function applyAvalanche() {
    state.passChanged = true;
    // Block exactly the road the player came in on: the R4-R7 and R4-R5 passes.
    for (const c of corridors) {
      const key = [c.a, c.b].sort((a, b) => a - b).join('-');
      if (key === '4-7' || key === '4-5') {
        for (const [x, y] of c.cells) setTile(x, y, 'X');
      }
    }
    // The storm drives new wolves into the high regions.
    for (const regionId of [8, 6]) {
      const p = randomFloorIn(regionId);
      const def = ENEMIES.wolf;
      enemies.push({ kind: 'wolf', glyph: def.glyph, name: def.name, x: p.x, y: p.y,
        hp: def.hp, maxHp: def.hp, dmg: def.dmg, score: def.score,
        chase: def.chase, speed: def.speed, flies: false, boss: false, moved: false });
    }
    say('*** THE PASS HAS CHANGED *** Avalanche! The old road is buried. Find the way home through the high ridge.');
  }

  function pickup() {
    const p = state.player;
    const item = itemAt(p.x, p.y);
    if (!item) return 0;
    items.splice(items.indexOf(item), 1);
    if (item.kind === 'gear') {
      state.gear[item.gear] = true;
      say(`You take the ${item.name}. ${GEAR[item.gear].blurb}`);
    } else if (item.kind === 'potion') {
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 15);
      say(`Mountain Potion: +15 HP. (${state.player.hp}/${state.player.maxHp})`);
    } else if (item.kind === 'herb') {
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 8);
      say(`Healing Herb: +8 HP. (${state.player.hp}/${state.player.maxHp})`);
    } else if (item.kind === 'gold') {
      state.score += 5;
      say('Gold glints in the snow. (+5 score)');
    }
    return EVENT_PICKUP;
  }

  function checkWin() {
    if (state.relicTaken && state.region === 1 && !state.won) {
      state.won = true;
      state.score += 200;
      state.outcome = `THE RELIC IS HOME. You carried the Sun Relic out of the pass in ${state.turn} turns, ${state.kills} foes defeated, score ${state.score}. The mountain is quiet.`;
      return EVENT_WIN;
    }
    return 0;
  }

  function step(action) {
    if (state.dead || state.won) return 0;
    let events = 0;
    const p = state.player;

    if (action.throwTorch) {
      state.turn += 1;
      if (!state.gear.torch) { say('You have no torch to brandish.'); }
      else {
        const target = enemies.find((e) => e.hp > 0 && (e.kind === 'wolf' || e.kind === 'snake')
          && Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) === 1);
        if (!target) say('No wolf or snake close enough to frighten.');
        else {
          // Flee: shove the beast away from the player, trying the straight
          // line first, then either side if the way is blocked.
          const away = [Math.sign(target.x - p.x), Math.sign(target.y - p.y)];
          const dirs = [away, [-away[1], away[0]], [away[1], -away[0]], [-away[0], -away[1]]];
          for (const [dx, dy] of dirs) {
            let moved = false;
            for (let i = 0; i < 3; i += 1) {
              const nx = target.x + dx;
              const ny = target.y + dy;
              if (enemyStepOk(target, nx, ny)) { target.x = nx; target.y = ny; moved = true; } else break;
            }
            if (moved) break;
          }
          say(`You brandish the torch — the ${target.name} yelps and backs off!`);
        }
      }
      events |= enemiesAct();
      return events | checkWin();
    }

    if (action.wait) {
      state.turn += 1;
      say('You catch your breath. (wait)');
      events |= enemiesAct();
      return events | checkWin();
    }

    const nx = p.x + (action.dx || 0);
    const ny = p.y + (action.dy || 0);
    const foe = enemyAt(nx, ny);
    if (foe) {
      // Bump to attack.
      state.turn += 1;
      let dmg = PLAYER.baseDmg;
      if (state.gear.torch && (foe.kind === 'wolf' || foe.kind === 'snake')) dmg += PLAYER.torchBonus;
      foe.hp -= dmg;
      say(`You strike the ${foe.name} for ${dmg}. (${Math.max(0, foe.hp)}/${foe.maxHp} HP)`);
      if (foe.hp <= 0) { killEnemy(foe); events |= EVENT_PICKUP; }
      events |= enemiesAct();
      return events | checkWin();
    }
    const gate = passableForPlayer(nx, ny);
    if (!gate.ok) { say(gate.why); return 0; }
    p.x = nx; p.y = ny;
    state.turn += 1;
    const rid = regionAt(nx, ny);
    if (rid !== 0 && rid !== state.region) {
      state.region = rid;
      if (!state.visited.has(rid)) {
        state.visited.add(rid);
        say(`— Region ${rid}/9: ${REGIONS[rid - 1].name}. ${REGIONS[rid - 1].danger}`);
      } else {
        say(`— Back in ${REGIONS[rid - 1].name} (Region ${rid}/9).`);
      }
    }
    // The altar: taking the relic changes the pass behind you.
    if (nx === state.altar.x && ny === state.altar.y && !state.relicTaken) {
      state.relicTaken = true;
      state.score += 100;
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + 10);
      say('You lift the SUN RELIC from the altar! (+100 score) Its warmth steadies you. (+10 HP) Now — get home.');
      events |= EVENT_QUEST;
      applyAvalanche();
    }
    // The blizzard bites without a cloak — every other turn, so a hurt
    // climber can still push through to the cloak itself.
    if (state.region === 8 && !state.gear.cloak && state.turn % 2 === 0) {
      state.player.hp -= 1;
      say(`The blizzard bites. (-1 HP, ${state.player.hp}/${state.player.maxHp})`);
      if (state.player.hp <= 0) {
        state.player.hp = 0;
        state.dead = true;
        state.outcome = `Frozen on Blizzard Ridge, turn ${state.turn}. The mountain keeps its relic.`;
        return EVENT_OVER;
      }
    }
    events |= pickup();
    events |= enemiesAct();
    if (state.dead) return EVENT_OVER;
    return events | checkWin();
  }

  function reset() {
    // Rebuild the same seeded pass from scratch, in place: fresh dice,
    // fresh fields, and build() refilling the very arrays the rules close
    // over. (Swapping in another world's arrays would orphan them: the
    // rules would keep fighting the old world's foes.)
    rng = makeRng(seed);
    state.gear = {};
    state.turn = 0;
    state.score = 0;
    state.kills = 0;
    state.region = 1;
    state.visited = new Set([1]);
    state.relicTaken = false;
    state.passChanged = false;
    state.won = false;
    state.dead = false;
    state.outcome = '';
    state.bossDead = false;
    log.length = 0;
    build();
    say(`Seed ${seed} — ${quest.title}.`);
    say(quest.clue);
    say('Find gear, reach the Sun Shrine (Region 7), bring the relic home.');
  }

  build();
  say(`Seed ${seed} — ${quest.title}.`);
  say(quest.clue);
  say('Find gear, reach the Sun Shrine (Region 7), bring the relic home.');

  return {
    state, step, reset, tileAt, regionAt, enemyAt, itemAt,
    regionRect, altar: () => state.altar,
  };
}
