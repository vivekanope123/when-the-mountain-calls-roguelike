// When the Mountain Calls — tuning, palette, regions, enemies, quests.
// Every number the game balances on lives here, so the rules in world.js
// read like rules and this file reads like a design sheet.

export const COLS = 66;
export const ROWS = 28;

// The pass is a 3x3 grid of regions. Region (col,row): x0 = 1 + col*22,
// y0 = 1 + row*9, each 20 wide and 8 tall; the gaps between them are walls
// that corridors cut through.
export const REGION_W = 20;
export const REGION_H = 8;

export const REGIONS = [
  { id: 1, name: 'Base Camp',     theme: 'camp',    danger: 'Safe ground. The fire is warm.',        gear: null },
  { id: 2, name: 'Goat Meadow',   theme: 'meadow',  danger: 'Open grass. Goats graze.',             gear: 'crampons' },
  { id: 3, name: 'Pine Wood',     theme: 'forest',  danger: 'Tall pines. Something rustles.',       gear: 'torch' },
  { id: 4, name: 'Ice Bridge',    theme: 'ice',     danger: 'ICE: crampons needed to cross.',       gear: null },
  { id: 5, name: 'Dark Cave',     theme: 'cave',    danger: 'DARK: a torch is needed to see.',      gear: null },
  { id: 6, name: 'The Chasm',     theme: 'chasm',   danger: 'A rope bridge, down. Rope repairs it.', gear: 'rope' },
  { id: 7, name: 'Sun Shrine',    theme: 'shrine',  danger: 'The shrine. The Mountain King waits.',  gear: null },
  { id: 8, name: 'Blizzard Ridge',theme: 'blizzard',danger: 'BLIZZARD: a warm cloak is needed.',    gear: 'cloak' },
  { id: 9, name: 'The Summit',    theme: 'summit',  danger: 'Thin air. Harpies circle.',            gear: null },
];

export const GEAR = {
  crampons: { name: 'Crampons',   glyph: '/', blurb: 'Iron teeth for the ice. Ice tiles open.' },
  torch:    { name: 'Torch',      glyph: '*', blurb: 'Fire in the dark. +3 damage vs wolf & snake.' },
  rope:     { name: 'Rope',       glyph: '~', blurb: 'Repairs the rope bridge over the chasm.' },
  cloak:    { name: 'Warm Cloak', glyph: '^', blurb: 'Thick wool. The blizzard cannot bite.' },
};

// One quest per seed. Seed 1 (the staged seed) is the relic quest.
export const QUESTS = [
  { key: 'relic', title: 'Recover the Sun Relic',
    goal: 'Take the Sun Relic from the Sun Shrine (Region 7) and carry it home to Base Camp (Region 1).',
    clue: 'CLUE (true): the relic sleeps in the Shrine of Region 7 — the old goatherd\'s song was true.',
    targetRegion: 7 },
  { key: 'curse', title: 'Break the Mountain Curse',
    goal: 'Reach the Sun Altar (Region 7), break the curse with the Sun Relic, and return to Base Camp.',
    clue: 'CLUE (true): only the Sun Relic, kept in the Shrine of Region 7, can break the curse.',
    targetRegion: 7 },
  { key: 'beast', title: 'Drive Out the Mountain King',
    goal: 'Defeat the Mountain King in the Sun Shrine (Region 7), then return to Base Camp alive.',
    clue: 'CLUE (true): the King nests in the Shrine of Region 7 — strike when he turns from the altar.',
    targetRegion: 7 },
];

export const ENEMIES = {
  goat:  { glyph: 'g', name: 'Mountain Goat', hp: 6,  dmg: 2, score: 10, speed: 1, chase: 3, blurb: 'Wanders. Headbutts when cornered.' },
  snake: { glyph: 's', name: 'Rock Snake',    hp: 5,  dmg: 2, score: 10, speed: 2, chase: 4, blurb: 'Fast. Strikes, then coils away.' },
  wolf:  { glyph: 'w', name: 'Snow Wolf',     hp: 9,  dmg: 3, score: 15, speed: 1, chase: 5, blurb: 'Hunts in the open. Fears fire.' },
  golem: { glyph: 'G', name: 'Stone Golem',   hp: 16, dmg: 4, score: 25, speed: 0, chase: 4, blurb: 'Slow, heavy, blocks the narrow pass.' },
  harpy: { glyph: 'h', name: 'Harpy',         hp: 8,  dmg: 3, score: 20, speed: 1, chase: 4, blurb: 'Flies over ice and chasm. No terrain stops it.', flies: true },
  king:  { glyph: 'M', name: 'Mountain King', hp: 30, dmg: 5, score: 100, speed: 0, chase: 5, blurb: 'BOSS: crowned in stone, guards the relic.', boss: true },
};

// What spawns in each region (region id -> [kind, count]). Difficulty rises
// with the region number: later regions hit harder and in greater numbers.
export const SPAWNS = {
  1: [['goat', 1]],
  2: [['goat', 2]],
  3: [['snake', 2], ['wolf', 1]],
  4: [['wolf', 2]],
  5: [['snake', 2], ['harpy', 1]],
  6: [['golem', 1], ['snake', 1]],
  7: [['king', 1], ['golem', 1]],
  8: [['wolf', 1], ['harpy', 1]],
  9: [['golem', 1], ['harpy', 1]],
};

export const PLAYER = { maxHp: 30, baseDmg: 5, torchBonus: 3 };

export const PALETTE = {
  backdrop: '#0d0f14', panel: '#171b24', panelEdge: '#3a4356',
  text: '#e8e4d8', muted: '#9aa3b2', dim: '#5c6474',
  gold: '#f2c94c', red: '#e5534b', green: '#7dc98a', blue: '#6fb3e8',
  hp: '#e5534b', hpBack: '#2a1a1a',
  floor: '#b9b3a4', wall: '#6d7686', snow: '#dfe8f2', ice: '#7fd4e8',
  pine: '#6fae6a', cave: '#8a7f70', shrine: '#f2c94c', chasm: '#1a1d26',
  bridge: '#c98a4b', rubble: '#e5534b', player: '#ffd94d',
  goat: '#c9b896', snake: '#8fd07a', wolf: '#c9d4e8', golem: '#a8a29a',
  harpy: '#d08fd0', king: '#ff7a4d',
};

export const FONT = '"IBM Plex Mono", "DejaVu Sans Mono", "Courier New", monospace';
export const BEST_KEY = 'mountain-calls.best';
