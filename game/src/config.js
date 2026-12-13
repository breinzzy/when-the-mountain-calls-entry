// config.js — the one place for every number, name and colour in When the Mountain Calls.
// Nothing here draws or decides: it only names the pieces the other files play with.
export const VIEW = { cols: 72, rows: 27, cellW: 12, cellH: 16, topBar: 26, mapX: 8, mapY: 30, hudX: 884, hudW: 388 };

export const TILE = {
  ROCK: '#', FLOOR: '.', TRAIL: ',', ICE: '~', GAP: '=', DARK: ' ', RUBBLE: '%', SHRUB: '"',
};

export const COLOURS = {
  bg: '#10131c', panel: '#161a26', panelEdge: '#2a3040', text: '#ece5d0', dim: '#a49e8d',
  bright: '#fff3d0', gold: '#e8b93c', red: '#e05a4e', green: '#7dc383', blue: '#6fb3e0',
  rock: '#7a8095', floor: '#c9bfa5', trail: '#8f8875', ice: '#7fd4e0', gap: '#e09a4b',
  dark: '#3a3f52', rubble: '#c2a15a', player: '#ffd94a', enemy: '#ff6b5e', beast: '#ff8c42',
  wraith: '#b9a7ff', gear: '#ffd94a', clue: '#7fd4e0', quest: '#ff5d8f', banner: '#ffb347',
};

// Biome tints: each region paints its floor in its own colour, bright inside vision and
// a readable dim past it, so the nine regions read as nine places at thumbnail size.
export const BIOMES = {
  1: { floor: '#5fae6b', dim: '#3f6547' }, // Pine Gate — pine green
  2: { floor: '#a8b545', dim: '#717a3c' }, // Goat Trail — meadow
  3: { floor: '#c2b299', dim: '#85775f' }, // Scree Field — scree tan
  4: { floor: '#7fd4e0', dim: '#4d828b' }, // Frozen Falls — ice cyan
  5: { floor: '#a78bda', dim: '#6a5a8f' }, // Old Shrine — shrine violet
  6: { floor: '#7d9cc4', dim: '#526886' }, // Wind Gap — wind slate
  7: { floor: '#d09a5f', dim: '#855f38' }, // Bear Hollow — hollow brown
  8: { floor: '#e06ba8', dim: '#8f476b' }, // Hollow Vault — vault magenta
  9: { floor: '#e8b93c', dim: '#947828' }, // Summit Gate — summit gold
};

// The nine regions of Kaldera Pass, in reading order. Region 8 is always the quest site;
// region 5 (Old Shrine) is always the decoy the false clue points at.
export const REGIONS = [
  { id: 1, name: 'PINE GATE', short: 'Pine Gate', hazard: null, foe: 'goat' },
  { id: 2, name: 'GOAT TRAIL', short: 'Goat Trail', hazard: null, foe: 'goat' },
  { id: 3, name: 'SCREE FIELD', short: 'Scree Field', hazard: 'scree', foe: 'goat' },
  { id: 4, name: 'FROZEN FALLS', short: 'Frozen Falls', hazard: 'ice', foe: 'wolf' },
  { id: 5, name: 'OLD SHRINE', short: 'Old Shrine', hazard: null, foe: 'wolf' },
  { id: 6, name: 'WIND GAP', short: 'Wind Gap', hazard: 'gap', foe: 'wolf' },
  { id: 7, name: 'BEAR HOLLOW', short: 'Bear Hollow', hazard: 'dark', foe: 'bear' },
  { id: 8, name: 'HOLLOW VAULT', short: 'Hollow Vault', hazard: 'dark', foe: 'wraith' },
  { id: 9, name: 'SUMMIT GATE', short: 'Summit Gate', hazard: null, foe: 'wraith' },
];

// The three quests one seed can set. Each names its prize, its tool and its end.
export const QUESTS = {
  relic: {
    key: 'relic', verb: 'RECOVER THE SUN DISK', prize: 'SUN DISK',
    need: null, needText: 'carry it out through the Summit Gate',
    trueClue: 'TRUE CLUE: the shrine bell rings for thieves. The Sun Disk sleeps in the HOLLOW VAULT, past Bear Hollow.',
    falseClue: 'TORN NOTE (lies): "the relic is at the Old Shrine — follow the bell."',
    doneText: 'THE SUN DISK IS YOURS. Now get out alive.',
  },
  curse: {
    key: 'curse', verb: 'BREAK THE WHITE CURSE', prize: 'WHITE CURSE',
    need: 'salt', needText: 'needs SALT at the vault',
    trueClue: 'TRUE CLUE: salt breaks it, and the curse sits in the HOLLOW VAULT — the shrine only echoes it.',
    falseClue: 'TORN NOTE (lies): "the curse lives at the Old Shrine — break the bell."',
    doneText: 'THE WHITE CURSE BREAKS. The pass breathes again.',
  },
  beast: {
    key: 'beast', verb: 'DRIVE OUT THE PALE BEAR', prize: 'PALE BEAR',
    need: 'bell', needText: 'needs the BELL at the vault',
    trueClue: 'TRUE CLUE: the Pale Bear dens in the HOLLOW VAULT. Ring the bell there — the shrine bell only wakes it.',
    falseClue: 'TORN NOTE (lies): "the beast nests at the Old Shrine — hunt it there."',
    doneText: 'THE PALE BEAR IS GONE. The pass is quiet.',
  },
};

// Gear: what it is, where it is found, and which danger it opens.
export const GEAR = {
  crampons: { name: 'CRAMPONS', glyph: '!', foundIn: 2, opens: 'ice', text: 'Crampons: cross the Frozen Falls ice.' },
  rope: { name: 'ROPE', glyph: '!', foundIn: 3, opens: 'gap', text: 'Rope: cross the Wind Gap chasm.' },
  lantern: { name: 'LANTERN', glyph: '!', foundIn: 6, opens: 'dark', text: 'Lantern: see in Bear Hollow dark.' },
  salt: { name: 'SALT', glyph: '!', foundIn: 5, opens: 'curse', text: 'Salt: breaks the White Curse.' },
  bell: { name: 'BELL', glyph: '!', foundIn: 7, opens: 'beast', text: 'Bell: drives out the Pale Bear.' },
};

// Ordinary foes. hp/dmg are the numbers the choice panel quotes.
export const FOES = {
  goat: { glyph: 'g', name: 'MOUNTAIN GOAT', hp: 3, dmg: 1, speed: 1, colour: '#c9b896' },
  wolf: { glyph: 'w', name: 'GREY WOLF', hp: 5, dmg: 2, speed: 2, colour: '#9aa3b2' },
  bear: { glyph: 'B', name: 'BROWN BEAR', hp: 9, dmg: 3, speed: 1, colour: '#b98a5a' },
  wraith: { glyph: 'W', name: 'SNOW WRAITH', hp: 4, dmg: 2, speed: 2, colour: '#b9a7ff' },
  beast: { glyph: 'B', name: 'PALE BEAR', hp: 12, dmg: 3, speed: 1, colour: '#ff8c42' },
};

export const PLAYER = { hp: 12, atk: 3, rations: 4, oil: 3 };
export const STEP = 1; // one keyboard turn = one step for everything
export const HERO = { name: 'DARA', age: 27, job: 'salt porter of Kaldera', why: 'her brother\u2019s caravan never came home' };
