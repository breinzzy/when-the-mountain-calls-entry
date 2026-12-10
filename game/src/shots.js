// shots.js — the screenshot scenes behind ?shot=cover|quest|return|death.
// Each one plays the real rules forward from a fresh world for a fixed script, steered by
// a simple autopilot (breadth-first path to the next objective, a fixed policy for the
// encounters it meets), so the frame is what a short game really looks like and the same
// seed always gives the same frame.
import { isPassable } from './pass.js';

const MAX_TURNS = 900;

/** Breadth-first path from the player to (tx, ty), avoiding rock, gated tiles and live foes. */
function bfsPath(state, tx, ty) {
  const pass = state.pass;
  const start = { x: state.player.x, y: state.player.y };
  if (start.x === tx && start.y === ty) return [];
  const key = (x, y) => `${x},${y}`;
  const seen = new Set([key(start.x, start.y)]);
  const queue = [{ x: start.x, y: start.y, path: [] }];
  const foeAt = (x, y) => pass.foes.some((f) => f.state !== 'dead' && f.state !== 'fled' && f.x === x && f.y === y);
  while (queue.length > 0) {
    const node = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = node.x + dx;
      const ny = node.y + dy;
      if (nx < 0 || nx >= 72 || ny < 0 || ny >= 27) continue;
      if (seen.has(key(nx, ny))) continue;
      if (!isPassable(pass.get(nx, ny), state.carried)) continue;
      if (foeAt(nx, ny)) continue;
      const path = [...node.path, { dx, dy }];
      if (nx === tx && ny === ty) return path;
      seen.add(key(nx, ny));
      queue.push({ x: nx, y: ny, path });
    }
  }
  return null;
}

/** A passable cell beside `foe`, the cell to stand on to open the encounter. */
function besideFoe(state, foe) {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = foe.x + dx;
    const y = foe.y + dy;
    if (!isPassable(state.pass.get(x, y), state.carried)) continue;
    if (state.pass.foes.some((f) => f.state !== 'dead' && f.state !== 'fled' && f.x === x && f.y === y)) continue;
    return { x, y };
  }
  return null;
}

/** The nearest live foe to the player, by Manhattan distance. */
function nearestFoe(state, kind) {
  let best = null;
  let bestDist = 999;
  for (const foe of state.pass.foes) {
    if (foe.state === 'dead' || foe.state === 'fled') continue;
    if (kind && foe.kind !== kind) continue;
    const d = Math.abs(foe.x - state.player.x) + Math.abs(foe.y - state.player.y);
    if (d < bestDist) { bestDist = d; best = foe; }
  }
  return best;
}

/**
 * Drive the world: follow `objectives` in order (each a function of state returning an
 * {x, y} or null when that objective is done), answering every encounter with `policy`
 * ('careful': lure when food allows, else sneak; 'reckless': always fight).
 * Stops early when `stop` (a function of state) is true. Returns the turns driven.
 */
function drive(world, objectives, policy, stop) {
  const state = world.state;
  let turns = 0;
  let objectiveIndex = 0;
  while (turns < MAX_TURNS) {
    if (stop && stop(state)) break;
    if (state.screen !== 'play') break;
    if (state.choice) {
      let num = 2;
      if (policy === 'reckless') num = 1;
      else if (policy === 'careful') num = state.rations > 2 ? 3 : 2;
      world.choose(num);
      turns += 1;
      continue;
    }
    if (objectiveIndex >= objectives.length) break;
    const target = objectives[objectiveIndex](state);
    if (!target) { objectiveIndex += 1; continue; }
    const path = bfsPath(state, target.x, target.y);
    if (!path) { objectiveIndex += 1; continue; }
    if (path.length === 0) { objectiveIndex += 1; continue; }
    const result = world.step(path[0].dx, path[0].dy);
    turns += 1;
    if (result === 'blocked') { objectiveIndex += 1; }
  }
  return turns;
}

function entityTarget(kind, key) {
  return (state) => {
    const entity = state.pass.entities.find((e) => e.kind === kind && (key === undefined || e.key === key) && !e.taken);
    return entity ? { x: entity.x, y: entity.y } : null;
  };
}

function info(state) {
  return {
    screen: state.screen,
    hp: state.player.hp,
    turn: state.turn,
    questDone: state.questDone,
    changed: state.changed,
    choiceOpen: !!state.choice,
    gear: [...state.carried],
    log: state.log.slice(-3),
  };
}

/**
 * Set `world` to the named scene and return the screen to draw and a summary for the
 * screenshot harness. cover: mid-pass, choice open against a wolf. quest: the true clue
 * just read. return: the quest done, the pass changed, on the low road back. death: a
 * reckless run that ends with the mountain keeping its porter.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  state.screen = 'play';
  if (name === 'quest') {
    drive(world, [entityTarget('gear', 'crampons'), entityTarget('gear', 'rope'), entityTarget('clue', 'true')], 'careful', (s) => s.clueTrue);
    return { screen: 'play', info: info(state) };
  }
  if (name === 'return') {
    drive(world, [
      entityTarget('gear', 'crampons'), entityTarget('gear', 'rope'), entityTarget('gear', 'salt'),
      entityTarget('clue', 'true'), entityTarget('gear', 'bell'), entityTarget('quest'),
    ], 'careful', (s) => s.questDone);
    // Walk the low road back toward the Summit Gate, a few turns into the changed pass.
    const exit = { x: state.pass.exit.x, y: state.pass.exit.y };
    let steps = 0;
    while (steps < 8 && state.screen === 'play' && !state.choice) {
      const path = bfsPath(state, exit.x, exit.y);
      if (!path || path.length === 0) break;
      world.step(path[0].dx, path[0].dy);
      steps += 1;
    }
    return { screen: 'play', info: info(state) };
  }
  if (name === 'death') {
    // Reckless: hunt every foe and always fight. The mountain answers.
    drive(world, [
      (s) => { const foe = nearestFoe(s); return foe ? besideFoe(s, foe) : null; },
    ], 'reckless', (s) => s.screen !== 'play');
    // If the hunt somehow left the porter standing, keep hunting until it ends.
    let guard = 0;
    while (state.screen === 'play' && guard < 400) {
      if (state.choice) { world.choose(1); guard += 1; continue; }
      const foe = nearestFoe(state);
      if (!foe) break;
      const spot = besideFoe(state, foe);
      if (!spot) break;
      const path = bfsPath(state, spot.x, spot.y);
      if (!path || path.length === 0) { world.step(0, 0); guard += 1; continue; }
      world.step(path[0].dx, path[0].dy);
      guard += 1;
    }
    return { screen: state.screen, info: info(state) };
  }
  // cover: gear up, read the true clue, then stand beside a wolf with the choice open.
  drive(world, [entityTarget('gear', 'crampons'), entityTarget('gear', 'rope'), entityTarget('clue', 'true')], 'careful', (s) => s.clueTrue && s.carried.includes('crampons') && s.carried.includes('rope'));
  if (!state.choice) {
    const foe = nearestFoe(state, 'wolf') || nearestFoe(state);
    if (foe) {
      const spot = besideFoe(state, foe);
      if (spot) {
        const path = bfsPath(state, spot.x, spot.y);
        if (path) {
          for (const step of path) {
            if (state.choice) break;
            world.step(step.dx, step.dy);
          }
        }
      }
    }
  }
  return { screen: 'play', info: info(state) };
}
