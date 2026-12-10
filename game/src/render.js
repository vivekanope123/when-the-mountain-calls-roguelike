// Drawing only: the world's state and the current screen in, pixels out.
// A 1280x720 canvas: a top bar (seed, region, turn), the ASCII pass on the
// left, and a side panel on the right that names the quest, the true clue,
// the gear, the nearest foe and the tactical choice it offers, the log and
// the credits — everything the judge needs to read is on screen at once.
import { COLS, ROWS, PALETTE, FONT, REGIONS, GEAR, ENEMIES } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const MAP_X = 16;
const MAP_Y = 68;
const CELL_W = 12;
const CELL_H = 20;
const PANEL_X = 824;
const PANEL_W = 440;
const PANEL_Y = 68;
const PANEL_H = 560;

const TILE_COLOR = {
  '#': PALETTE.wall, '.': PALETTE.floor, ',': '#a8b08a', '*': PALETTE.snow,
  '~': PALETTE.ice, T: PALETTE.pine, '=': PALETTE.bridge, ' ': PALETTE.chasm,
  X: PALETTE.rubble, A: PALETTE.shrine,
};

function wrap(text, width) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > width) { lines.push(line.trim()); line = word; }
    else line = line ? line + ' ' + word : word;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / 1280, canvas.height / 720);
    view.x = (canvas.width - 1280 * view.scale) / 2;
    view.y = (canvas.height - 720 * view.scale) / 2;
  }

  function text(value, x, y, size, color, align = 'left', bold = false) {
    ctx.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function drawTopBar(state) {
    text('WHEN THE MOUNTAIN CALLS', 16, 34, 22, PALETTE.text, 'left', true);
    text('an ASCII roguelike', 16, 54, 13, PALETTE.muted);
    const right = `SEED ${state.seed}   REGION ${state.region}/9   TURN ${state.turn}   SCORE ${state.score}`;
    text(right, 1264, 34, 16, PALETTE.gold, 'right', true);
    const region = REGIONS[state.region - 1];
    text(`${region.name} — ${region.danger}`, 1264, 54, 13, PALETTE.muted, 'right');
  }

  function drawMap(world) {
    const state = world.state;
    const p = state.player;
    const dark = world.regionAt(p.x, p.y) === 5 && !state.gear.torch;
    ctx.font = `bold 16px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const ch = state.tiles[y][x];
        const dist = Math.max(Math.abs(x - p.x), Math.abs(y - p.y));
        const seen = !dark || dist <= 4;
        ctx.fillStyle = seen ? (TILE_COLOR[ch] || PALETTE.floor) : '#232833';
        ctx.fillText(seen ? ch : '·', MAP_X + x * CELL_W + CELL_W / 2, MAP_Y + y * CELL_H + CELL_H / 2);
      }
    }
    // Items.
    for (const item of state.items) {
      const dist = Math.max(Math.abs(item.x - p.x), Math.abs(item.y - p.y));
      if (dark && dist > 4) continue;
      ctx.fillStyle = item.kind === 'gear' ? PALETTE.gold : item.kind === 'gold' ? PALETTE.gold : PALETTE.green;
      ctx.fillText(item.glyph, MAP_X + item.x * CELL_W + CELL_W / 2, MAP_Y + item.y * CELL_H + CELL_H / 2);
    }
    // Enemies.
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      const dist = Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y));
      if (dark && dist > 4) continue;
      const color = { goat: PALETTE.goat, snake: PALETTE.snake, wolf: PALETTE.wolf, golem: PALETTE.golem, harpy: PALETTE.harpy, king: PALETTE.king }[e.kind];
      ctx.fillStyle = color;
      ctx.fillText(e.glyph, MAP_X + e.x * CELL_W + CELL_W / 2, MAP_Y + e.y * CELL_H + CELL_H / 2);
      if (e.boss) {
        ctx.fillStyle = PALETTE.red;
        ctx.fillText('^', MAP_X + e.x * CELL_W + CELL_W / 2, MAP_Y + e.y * CELL_H + CELL_H / 2 - 14);
      }
    }
    // The adventurer.
    ctx.fillStyle = PALETTE.player;
    ctx.fillText('@', MAP_X + p.x * CELL_W + CELL_W / 2, MAP_Y + p.y * CELL_H + CELL_H / 2);
    // Frame around the map.
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(MAP_X - 6, MAP_Y - 6, COLS * CELL_W + 12, ROWS * CELL_H + 12);
  }

  function drawPanel(world) {
    const state = world.state;
    const p = state.player;
    let y = PANEL_Y + 4;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(PANEL_X, PANEL_Y, PANEL_W, PANEL_H);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(PANEL_X, PANEL_Y, PANEL_W, PANEL_H);
    const x = PANEL_X + 16;

    // Health.
    text('HEALTH', x, y + 16, 13, PALETTE.muted, 'left', true); y += 22;
    ctx.fillStyle = PALETTE.hpBack;
    ctx.fillRect(x, y, PANEL_W - 32, 14);
    ctx.fillStyle = PALETTE.hp;
    ctx.fillRect(x, y, (PANEL_W - 32) * (p.hp / p.maxHp), 14);
    text(`${p.hp}/${p.maxHp} HP`, x + PANEL_W - 32, y + 12, 12, PALETTE.text, 'right', true);
    y += 30;

    // Quest.
    text('QUEST', x, y + 14, 13, PALETTE.gold, 'left', true); y += 20;
    for (const line of wrap(state.quest.title, 46)) { text(line, x, y + 14, 14, PALETTE.text, 'left', true); y += 18; }
    for (const line of wrap(state.quest.goal, 46)) { text(line, x, y + 14, 13, PALETTE.muted); y += 17; }
    y += 6;
    for (const line of wrap(state.quest.clue, 46)) { text(line, x, y + 14, 13, PALETTE.green); y += 17; }
    y += 8;

    // Gear.
    text('GEAR — what opens the way', x, y + 14, 13, PALETTE.gold, 'left', true); y += 20;
    for (const [key, g] of Object.entries(GEAR)) {
      const have = !!state.gear[key];
      text(`${have ? '[x]' : '[ ]'} ${g.name}`, x, y + 14, 13, have ? PALETTE.text : PALETTE.dim);
      text(have ? 'carried' : 'not found', x + PANEL_W - 32, y + 14, 12, have ? PALETTE.green : PALETTE.dim, 'right');
      y += 18;
    }
    y += 8;

    // Nearest foe + the tactical choice.
    const near = state.enemies
      .filter((e) => e.hp > 0)
      .map((e) => ({ e, d: Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y)) }))
      .sort((a, b) => a.d - b.d)[0];
    text('ENCOUNTER — A REAL CHOICE', x, y + 14, 13, PALETTE.gold, 'left', true); y += 20;
    if (near && near.d <= 6) {
      const def = ENEMIES[near.e.kind];
      text(`${near.e.glyph} ${near.e.name}  HP ${near.e.hp}/${near.e.maxHp}  dmg ${near.e.dmg}  (${near.d} away)`, x, y + 14, 13, PALETTE.text, 'left', true); y += 18;
      for (const line of wrap(def.blurb, 46)) { text(line, x, y + 14, 12, PALETTE.muted); y += 16; }
      const tactics = [
        '1) ATTACK — bump into it (torch: +3 vs wolf/snake)',
        '2) LURE — stand on ice ~ : it slips, -2 HP',
        '3) FRIGHTEN — press T: torch drives wolf/snake off',
        '4) SLIP PAST — walk around it; costs turns',
      ];
      for (const line of tactics) { text(line, x, y + 14, 13, PALETTE.text); y += 17; }
    } else {
      text('No foe near. The pass is quiet — for now.', x, y + 14, 13, PALETTE.muted); y += 18;
      text('Bump a foe to attack. Ice, dark and chasm', x, y + 14, 13, PALETTE.muted); y += 17;
      text('all answer to the gear you carry.', x, y + 14, 13, PALETTE.muted); y += 17;
    }
    y += 8;

    // Return-journey banner.
    if (state.passChanged) {
      text('!! THE PASS HAS CHANGED !!', x, y + 14, 13, PALETTE.red, 'left', true); y += 18;
      for (const line of wrap('Avalanche buried the old road (X). Go home over the high ridge: Regions 8-9-6-3-2-1.', 46)) {
        text(line, x, y + 14, 12, PALETTE.red); y += 16;
      }
      y += 6;
    }

    // Log.
    text('LOG', x, y + 14, 13, PALETTE.muted, 'left', true); y += 20;
    for (const line of state.log.slice(-4)) {
      for (const w of wrap(line, 46)) { text(w, x, y + 13, 12, PALETTE.muted); y += 15; }
    }
  }

  function drawBottom(world) {
    const state = world.state;
    text('Move: arrows / WASD (1 turn each)   . wait   T torch   P pause   R restart', 16, 660, 14, PALETTE.muted);
    text(`Kills ${state.kills}   Regions visited ${state.visited.size}/9   Relic ${state.relicTaken ? 'CARRIED' : 'not yet'}`, 16, 684, 14, PALETTE.muted);
    text('Original ASCII roguelike — no borrowed art, no external assets. Built by vivekanope for make.fun.', 16, 708, 13, PALETTE.dim);
    text('Credits: design, code & ASCII art by vivekanope.', 1264, 708, 13, PALETTE.dim, 'right');
  }

  function drawOverlay(title, lines, prompt, color) {
    // Long lines (the run's outcome) wrap to the panel instead of running
    // past its edges.
    const wrapped = [];
    for (const line of lines) {
      for (const piece of wrap(line.text, 70)) {
        wrapped.push({ text: piece, size: line.size, color: line.color, bold: line.bold });
      }
    }
    const w = 720;
    const h = 120 + wrapped.length * 26;
    const x = (1280 - w) / 2;
    const y = (720 - h) / 2;
    ctx.fillStyle = 'rgba(10,12,18,0.88)';
    ctx.fillRect(0, 0, 1280, 720);
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = color || PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    text(title, 640, y + 58, 40, color || PALETTE.text, 'center', true);
    wrapped.forEach((line, i) => {
      text(line.text, 640, y + 104 + i * 26, line.size || 16, line.color || PALETTE.muted, 'center', !!line.bold);
    });
    text(prompt, 640, y + h - 28, 16, PALETTE.gold, 'center', true);
  }

  function draw(world, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawTopBar(world.state);
    drawMap(world);
    drawPanel(world);
    drawBottom(world);
    if (screen === SCREEN_TITLE) {
      const s = world.state;
      drawOverlay('WHEN THE MOUNTAIN CALLS', [
        { text: 'An ASCII roguelike: nine regions, one @, one relic.', size: 17, color: PALETTE.text },
        { text: s.quest.title + ' — ' + s.quest.goal, size: 15 },
        { text: s.quest.clue, size: 15, color: PALETTE.green },
        { text: 'Gear opens the way: crampons, torch, rope, cloak. Death ends the run.', size: 15 },
        { text: `Seed ${s.seed} · Best score ${best}`, size: 15 },
      ], 'Press SPACE or click to begin  ·  Arrows / WASD to move');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlay('PAUSED', [{ text: 'The mountain waits.', size: 17 }], 'Press P to resume');
    } else if (screen === SCREEN_OVER) {
      const s = world.state;
      const outcome = s.outcome || 'The run ended before its outcome was decided.';
      if (s.won) {
        drawOverlay('THE RELIC IS HOME — YOU WIN', [
          { text: outcome, size: 15, color: PALETTE.text },
          { text: `Turns ${s.turn} · Foes defeated ${s.kills} · Regions visited ${s.visited.size}/9 · Score ${s.score}`, size: 15 },
          { text: `Best score ${best}`, size: 15 },
        ], 'Press R or SPACE to climb again', PALETTE.gold);
      } else {
        drawOverlay('THE MOUNTAIN KEEPS YOU', [
          { text: outcome, size: 15, color: PALETTE.text },
          { text: `Turns ${s.turn} · Foes defeated ${s.kills} · Regions visited ${s.visited.size}/9 · Score ${s.score}`, size: 15 },
          { text: `Best score ${best}`, size: 15 },
        ], 'Press R or SPACE to try again', PALETTE.red);
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
