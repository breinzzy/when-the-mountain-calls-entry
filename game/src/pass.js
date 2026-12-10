// pass.js — the seeded mountain pass: nine connected regions, their corridors, hazards,
// gear, clues, rations and foes. One seed builds one pass, always the same way.
import { REGIONS, TILE } from './config.js';
import { createRandom, rollInt } from './random.js';
import { gearForHazard } from './gear.js';

export const GRID_W = 72;
export const GRID_H = 27;

// Region rectangles: 3 columns x 3 rows of rooms with rock between them.
function regionRect(id) {
  const r = Math.floor((id - 1) / 3);
  const c = (id - 1) % 3;
  return { x0: 1 + c * 24, y0: 1 + r * 9, w: 22, h: 7, cx: 1 + c * 24 + 11, cy: 1 + r * 9 + 3 };
}

export function regionAt(x, y) {
  for (const region of REGIONS) {
    const rect = regionRect(region.id);
    if (x >= rect.x0 && x < rect.x0 + rect.w && y >= rect.y0 && y < rect.y0 + rect.h) return region.id;
  }
  return 0; // corridor or rock
}

/** Is this tile walkable with the gear carried? Rock never is; ice needs crampons, gap needs rope. */
export function isPassable(tile, carried) {
  if (tile === TILE.ROCK || tile === TILE.RUBBLE) return false;
  if (tile === TILE.ICE) return carried.includes('crampons');
  if (tile === TILE.GAP) return carried.includes('rope');
  return true;
}

/** The hazard a tile is, for the legend and the bump message. */
export function hazardOf(tile) {
  if (tile === TILE.ICE) return 'ice';
  if (tile === TILE.GAP) return 'gap';
  if (tile === TILE.DARK) return 'dark';
  if (tile === TILE.RUBBLE) return 'rubble';
  return null;
}

export function generatePass(seed) {
  const random = createRandom(seed);
  const grid = [];
  for (let y = 0; y < GRID_H; y += 1) grid.push(new Array(GRID_W).fill(TILE.ROCK));

  const set = (x, y, tile) => { if (x >= 0 && x < GRID_W && y >= 0 && y < GRID_H) grid[y][x] = tile; };
  const get = (x, y) => (x < 0 || x >= GRID_W || y < 0 || y >= GRID_H ? TILE.ROCK : grid[y][x]);

  // Carve the nine region rooms.
  for (const region of REGIONS) {
    const rect = regionRect(region.id);
    for (let y = rect.y0; y < rect.y0 + rect.h; y += 1) {
      for (let x = rect.x0; x < rect.x0 + rect.w; x += 1) set(x, y, TILE.FLOOR);
    }
    // A few shrubs and a trail through each room, for texture.
    for (let i = 0; i < 5; i += 1) {
      set(rect.x0 + 1 + rollInt(random, rect.w - 2), rect.y0 + 1 + rollInt(random, rect.h - 2), TILE.SHRUB);
    }
    for (let x = rect.x0 + 2; x < rect.x0 + rect.w - 2; x += 1) {
      if (random() < 0.4) set(x, rect.cy, TILE.TRAIL);
    }
  }

  // Corridors between grid neighbours: horizontal, then vertical.
  function hCorridor(r, c) {
    const left = regionRect(r * 3 + c + 1);
    const right = regionRect(r * 3 + c + 2);
    for (let x = left.x0 + left.w; x < right.x0; x += 1) set(x, left.cy, TILE.TRAIL);
  }
  function vCorridor(r, c) {
    const top = regionRect(r * 3 + c + 1);
    const bottom = regionRect((r + 1) * 3 + c + 1);
    for (let y = top.y0 + top.h; y < bottom.y0; y += 1) set(top.cx, y, TILE.TRAIL);
  }
  for (let r = 0; r < 3; r += 1) for (let c = 0; c < 2; c += 1) hCorridor(r, c);
  for (let r = 0; r < 2; r += 1) for (let c = 0; c < 3; c += 1) vCorridor(r, c);

  // Gear-gated hazards, on the corridors the route must use.
  // Scree Field -> Wind Gap (down): ice. Wind Gap -> Old Shrine (west): gap.
  // Frozen Falls -> Bear Hollow (down): dark.
  const gap36 = regionRect(3).cx;
  set(gap36, 8, TILE.ICE); set(gap36, 9, TILE.ICE);
  const gap65 = regionRect(6).cy;
  set(47, gap65, TILE.GAP); set(48, gap65, TILE.GAP);
  const dark47 = regionRect(4).cx;
  set(dark47, 17, TILE.DARK); set(dark47, 18, TILE.DARK);
  // Ice inside the Frozen Falls, and one chasm tile in the Wind Gap: gates you can see.
  const falls = regionRect(4);
  set(falls.x0 + 14, falls.cy - 1, TILE.ICE); set(falls.x0 + 15, falls.cy, TILE.ICE); set(falls.x0 + 14, falls.cy + 1, TILE.ICE);
  const wind = regionRect(6);
  set(wind.cx, wind.cy, TILE.GAP);
  // Scree: loud ground in the Scree Field.
  const scree = regionRect(3);
  for (let i = 0; i < 6; i += 1) set(scree.x0 + 3 + rollInt(random, 14), scree.y0 + 1 + rollInt(random, 5), ':');

  // Entities: gear, clues, the quest prize, food and oil.
  const entities = [];
  const place = (regionId, kind, key, dx, dy) => {
    const rect = regionRect(regionId);
    const x = rect.x0 + dx + rollInt(random, 3);
    const y = rect.y0 + dy + rollInt(random, 2);
    entities.push({ kind, key, x, y, taken: false });
    return { x, y };
  };
  place(2, 'gear', 'crampons', 15, 4);
  place(3, 'gear', 'rope', 4, 1);
  place(6, 'gear', 'lantern', 15, 4);
  place(5, 'gear', 'salt', 4, 4);
  place(7, 'gear', 'bell', 15, 1);
  place(4, 'clue', 'true', 3, 1);   // carved stone at the Frozen Falls
  place(2, 'clue', 'false', 4, 4);  // torn note on the Goat Trail
  place(1, 'ration', null, 18, 5);
  place(3, 'ration', null, 17, 1);
  place(5, 'ration', null, 17, 5);
  place(7, 'ration', null, 3, 5);
  place(9, 'ration', null, 3, 1);
  place(2, 'oil', null, 18, 1);
  place(6, 'oil', null, 3, 4);
  const vault = regionRect(8);
  entities.push({ kind: 'quest', key: null, x: vault.cx, y: vault.cy, taken: false });

  // Foes, two per region where they live (one bear, one boss at the vault).
  const foes = [];
  const foeAt = (regionId, kind, dx, dy) => {
    const rect = regionRect(regionId);
    const x = rect.x0 + dx + rollInt(random, 4);
    const y = rect.y0 + dy + rollInt(random, 3);
    foes.push({ kind, x, y, hp: kind === 'beast' ? 12 : kind === 'bear' ? 9 : kind === 'wolf' ? 5 : kind === 'wraith' ? 4 : 3, state: 'roam', turns: 0 });
  };
  foeAt(1, 'goat', 14, 2); foeAt(2, 'goat', 10, 4); foeAt(2, 'goat', 16, 1);
  foeAt(3, 'goat', 12, 4); foeAt(4, 'wolf', 10, 2); foeAt(5, 'wolf', 14, 4);
  foeAt(6, 'wolf', 8, 2); foeAt(6, 'wolf', 16, 4); foeAt(7, 'bear', 10, 3);
  foeAt(8, 'wraith', 6, 2); foeAt(8, 'wraith', 16, 4); foeAt(9, 'wraith', 10, 2);
  foeAt(8, 'beast', 11, 1);

  const startRect = regionRect(1);
  const exitRect = regionRect(9);
  return {
    grid, get, set, entities, foes, regionRect,
    start: { x: startRect.x0 + 2, y: startRect.cy },
    exit: { x: exitRect.x0 + exitRect.w - 3, y: exitRect.cy },
    vault: { x: vault.cx, y: vault.cy },
    gearForHazard,
  };
}
