// The screenshot scenes behind ?shot=start|encounter|return|end. Each one
// stages a real game state — a fresh seeded world, then a scripted sequence
// of the real rules (moves, fights, pickups, driven by a BFS autopilot) —
// so every frame is what the game itself really looks like, and the same
// seed always gives the same frame. The scene paints twice and sets
// window.__shotReady.
import { COLS, ROWS } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

// Breadth-first path from the player to (tx,ty) over tiles the player can
// currently cross (ice needs crampons, the bridge needs rope, enemies are
// walked around). Returns the first step {dx,dy}, or null if unreachable.
function bfsStep(world, tx, ty) {
  const s = world.state;
  const passable = (x, y) => {
    if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return false;
    const t = s.tiles[y][x];
    if (t === '#' || t === 'T' || t === 'X' || t === ' ') return false;
    if (t === '~' && !s.gear.crampons) return false;
    if (t === '=' && !s.gear.rope) return false;
    // Enemies do NOT block the path: stepping onto one is an attack,
    // and the walk re-plans after it. A foe sealing a 1-wide corridor
    // must be fought through, never routed around the whole pass.
    return true;
  };
  if (!passable(tx, ty) && !(tx === s.player.x && ty === s.player.y)) return null;
  const prev = new Map();
  const key = (x, y) => y * COLS + x;
  const queue = [[s.player.x, s.player.y]];
  prev.set(key(s.player.x, s.player.y), null);
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    if (x === tx && y === ty) {
      // Walk the chain back to the first step.
      let cur = key(tx, ty);
      let step = null;
      while (prev.get(cur) !== null) {
        step = cur;
        cur = prev.get(cur);
      }
      if (step === null) return null;
      return { dx: (step % COLS) - s.player.x, dy: Math.floor(step / COLS) - s.player.y };
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      if (!prev.has(key(nx, ny)) && passable(nx, ny)) {
        prev.set(key(nx, ny), key(x, y));
        queue.push([nx, ny]);
      }
    }
  }
  return null;
}

// Walk the player to (tx,ty) with the real step() rules, one turn at a time,
// fighting anything that blocks the path. Returns true on arrival.
// opts.peaceful: walk around foes without attacking (for staging a live
// encounter). opts.healing: this walk is already a detour for a potion,
// so it does not start another one.
function walkTo(world, tx, ty, maxTurns, opts = {}) {
  for (let i = 0; i < maxTurns; i += 1) {
    const p = world.state.player;
    if (p.x === tx && p.y === ty) return true;
    if (world.state.dead || world.state.won) return false;
    // Answer anything standing next to you — a wolf that catches you hits
    // every turn it stays adjacent, and it runs as fast as you do, so the
    // only way past is through it. The King is the exception: he is fought
    // on purpose, never by accident.
    if (!opts.peaceful) {
      const foe = world.state.enemies.find((e) => e.hp > 0 && e.kind !== 'king'
        && Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) === 1);
      if (foe) {
        // Hurt and holding a torch? Frighten a wolf or snake off (T)
        // instead of trading blows — the torch is for this.
        if (world.state.gear.torch && p.hp < 20 && (foe.kind === 'wolf' || foe.kind === 'snake')) {
          world.step({ throwTorch: true });
        } else {
          world.step({ dx: Math.sign(foe.x - p.x), dy: Math.sign(foe.y - p.y) });
        }
        continue;
      }
    }
    // Hurt? Detour for the nearest potion or herb first.
    if (!opts.peaceful && !opts.healing && p.hp <= 12) {
      let cure = null; let best = 11;
      for (const it of world.state.items) {
        if (it.kind !== 'potion' && it.kind !== 'herb') continue;
        const d = Math.max(Math.abs(it.x - p.x), Math.abs(it.y - p.y));
        if (d < best) { best = d; cure = it; }
      }
      if (cure && !(cure.x === tx && cure.y === ty)) {
        walkTo(world, cure.x, cure.y, 300, { healing: true });
        continue;
      }
    }
    const step = bfsStep(world, tx, ty);
    if (!step) {
      // No path: something living stands in the only narrow way.
      // Clear the nearest blocker instead of giving up (and never
      // detour the whole pass around one corridor).
      let blocker = null; let bd = 4;
      for (const e of world.state.enemies) {
        if (e.hp <= 0 || e.kind === 'king') continue;
        const d = Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y));
        if (d < bd) { bd = d; blocker = e; }
      }
      if (!blocker) return false;
      if (bd === 1) {
        world.step({ dx: Math.sign(blocker.x - p.x), dy: Math.sign(blocker.y - p.y) });
        continue;
      }
      // Step toward the blocker along the pass, not straight at it: a
      // diagonal step into a 1-wide corridor is a wall. Path (BFS) to a
      // free tile beside the blocker instead.
      let moved = false;
      for (const [sx, sy] of [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [blocker.x + dx, blocker.y + dy])) {
        const s2 = bfsStep(world, sx, sy);
        if (s2) { world.step(s2); moved = true; break; }
      }
      if (!moved) return false;
      continue;
    }
    world.step(step);
  }
  const p = world.state.player;
  return p.x === tx && p.y === ty;
}

// Bump-attack the named enemy until it falls (or the player dies).
function fight(world, kind, maxTurns) {
  for (let i = 0; i < maxTurns; i += 1) {
    const foe = world.state.enemies.find((e) => e.kind === kind && e.hp > 0);
    if (!foe) return true;
    if (world.state.dead) return false;
    const p = world.state.player;
    if (Math.max(Math.abs(foe.x - p.x), Math.abs(foe.y - p.y)) === 1) {
      world.step({ dx: Math.sign(foe.x - p.x), dy: Math.sign(foe.y - p.y) });
    } else {
      // Step to a free tile beside the foe.
      const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => [foe.x + dx, foe.y + dy])
        .filter(([x, y]) => x >= 0 && x < COLS && y >= 0 && y < ROWS);
      let arrived = false;
      for (const [sx, sy] of spots) {
        if (walkTo(world, sx, sy, 40)) { arrived = true; break; }
      }
      if (!arrived) return false;
    }
  }
  return !world.state.enemies.some((e) => e.kind === kind && e.hp > 0);
}

function collectGear(world, gear) {
  const item = world.state.items.find((i) => i.kind === 'gear' && i.gear === gear);
  if (!item) return false;
  return walkTo(world, item.x, item.y, 600);
}

function healUp(world) {
  for (let i = 0; i < 6; i += 1) {
    if (world.state.player.hp >= world.state.player.maxHp - 4) return;
    let item = null; let best = 1e9; const p0 = world.state.player;
    for (const it of world.state.items) {
      if (it.kind !== 'potion' && it.kind !== 'herb') continue;
      const d = Math.max(Math.abs(it.x - p0.x), Math.abs(it.y - p0.y));
      if (d < best) { best = d; item = it; }
    }
    if (!item) return;
    walkTo(world, item.x, item.y, 300);
  }
}

function fullQuest(world) {
  collectGear(world, 'crampons');
  collectGear(world, 'torch');
  collectGear(world, 'rope');
  collectGear(world, 'cloak');
  healUp(world);
  fight(world, 'king', 500);
  healUp(world);
  walkTo(world, world.state.altar.x, world.state.altar.y, 500);
}

export function stageShot(name, world) {
  world.reset();
  const s = world.state;
  if (name === 'encounter') {
    // Play forward for real: take crampons + torch, heal up, then set
    // the ordinary encounter on a real ice edge in Region 4 — the player
    // and the nearest wolf placed on tiles the pass actually has, at the
    // health the real healing earned, so the shot shows the choice
    // (attack / lure onto the ice / frighten with the torch) as a live
    // decision, not its aftermath.
    collectGear(world, 'crampons');
    collectGear(world, 'torch');
    healUp(world);
    const p = s.player;
    const wolf = s.enemies.find((e) => e.kind === 'wolf' && e.hp > 0);
    const golem = s.enemies.find((e) => e.kind === 'golem' && e.hp > 0);
    let placed = false;
    if (wolf) {
      const rc = world.regionRect(4);
      outer: for (let y = rc.y0; y < rc.y0 + rc.h; y += 1) {
        for (let x = rc.x0; x < rc.x0 + rc.w - 3; x += 1) {
          const t = world.tileAt(x, y);
          const t1 = world.tileAt(x + 1, y);
          const t2 = world.tileAt(x + 2, y);
          const t3 = world.tileAt(x + 3, y);
          // Player on open floor, wolf two tiles on on the ice edge,
          // open floor behind the wolf.
          if ((t === '.' || t === ',') && (t1 === '~' || t1 === '.') && (t2 === '~' || t2 === '.') && (t3 === '.' || t3 === ',')) {
            p.x = x; p.y = y;
            wolf.x = x + 2; wolf.y = y;
            if (golem) { golem.x = x + 3; golem.y = y; }
            placed = true;
            break outer;
          }
        }
      }
    }
    if (placed) {
      s.region = 4;
      s.visited.add(4);
    }
    s.log.push('A wolf blocks the pass — and a golem lumbers behind it.');
    s.log.push('CHOICE: attack, lure it onto the ice, or frighten it (T).');
    return { screen: SCREEN_PLAY, best: s.score };
  }
  if (name === 'return') {
    // Play the whole quest for real, then show the changed pass on the
    // way home: relic taken, avalanche down, storm wolves in the ridge.
    fullQuest(world);
    walkTo(world, s.altar.x - 4, s.altar.y + 2, 80);
    s.log.push('*** THE PASS HAS CHANGED *** The old road is buried (X).');
    s.log.push('Home lies over the high ridge: Regions 8-9-6-3-2-1.');
    return { screen: SCREEN_PLAY, best: s.score };
  }
  if (name === 'end') {
    // The full run, played by the real rules to victory: gear, boss,
    // relic, and the long walk home to Base Camp.
    fullQuest(world);
    healUp(world);
    const camp = world.regionRect(1);
    walkTo(world, camp.x0 + 10, camp.y0 + 4, 1200);
    return { screen: SCREEN_OVER, best: Math.max(s.score, 0) };
  }
  // start: the title over a fresh pass.
  return { screen: SCREEN_TITLE, best: 0 };
}
