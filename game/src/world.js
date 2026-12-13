// world.js — the game's rules and state, with no drawing and no browser in it.
// One keyboard turn moves the adventurer one cell; the pass answers: foes step, torches
// burn, gear opens the way, the quest completes, the pass changes, and death ends the run.
import { FOES, GEAR, PLAYER, QUESTS, REGIONS } from './config.js';
import { createRandom } from './random.js';
import { questForSeed } from './quest.js';
import { generatePass, isPassable, hazardOf, regionAt } from './pass.js';
import { adjacentFoe, detectionRadius } from './encounters.js';
import { resolveChoice } from './combat.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WON = 'won';

export function createWorld(seed) {
  const random = createRandom(seed);
  const quest = questForSeed(seed);
  let pass = generatePass(seed);
  const state = {
    seed, quest, pass,
    player: { x: pass.start.x, y: pass.start.y, hp: PLAYER.hp, maxHp: PLAYER.hp },
    rations: PLAYER.rations, oil: PLAYER.oil,
    carried: [], torch: 'low', turn: 0,
    visited: new Set([1]), log: [], choice: null,
    questDone: false, changed: false, storm: false,
    screen: SCREEN_TITLE, outcome: null, clueTrue: false, clueFalse: false,
  };

  function log(line) {
    state.log.push(line);
    if (state.log.length > 40) state.log.shift();
  }

  function regionName(id) {
    const region = REGIONS.find((r) => r.id === id);
    return region ? region.name : 'THE PASS';
  }

  // Fresh state for this seed, built without recursing into createWorld.
  function freshState() {
    return {
      player: { x: pass.start.x, y: pass.start.y, hp: PLAYER.hp, maxHp: PLAYER.hp },
      rations: PLAYER.rations, oil: PLAYER.oil,
      carried: [], torch: 'low', turn: 0,
      visited: new Set([1]), log: [], choice: null,
      questDone: false, changed: false, storm: false,
      screen: SCREEN_PLAY, outcome: null, clueTrue: false, clueFalse: false,
    };
  }

  function reset() {
    pass = generatePass(seed);
    state.pass = pass;
    const fresh = freshState();
    Object.keys(fresh).forEach((k) => { state[k] = fresh[k]; });
    state.screen = SCREEN_PLAY;
  }

  // The debrief grade: how the crossing went, from what the run actually did.
  function grade() {
    const score = state.visited.size * 10 + state.carried.length * 8
      + (state.questDone ? 40 : 0) + Math.max(0, state.player.hp) * 2 - Math.floor(state.turn / 10);
    if (score >= 140) return 'S';
    if (score >= 110) return 'A';
    if (score >= 80) return 'B';
    if (score >= 50) return 'C';
    return 'D';
  }

  function die(cause) {
    state.screen = SCREEN_OVER;
    state.outcome = {
      cause,
      turns: state.turn,
      regions: state.visited.size,
      gear: [...state.carried],
      questDone: state.questDone,
      seed: state.seed,
      grade: grade(),
      hp: 0,
      rations: state.rations,
    };
    log(`You die: ${cause}.`);
  }

  /** The avalanche: the pass changes on the way back. The old road is rubble; a new low */
  /** road opens; wraiths move in; the storm cuts vision. */
  function avalanche() {
    if (state.changed) return;
    state.changed = true;
    state.storm = true;
    pass.set(47, 22, '%'); pass.set(48, 22, '%');
    pass.set(47, 25, '.'); pass.set(48, 25, '.');
    const hollow = pass.regionRect(7);
    pass.set(hollow.x0 + 8, hollow.cy, '%'); pass.set(hollow.x0 + 9, hollow.cy + 1, '%');
    for (let i = 0; i < 3; i += 1) {
      pass.foes.push({ kind: 'wraith', x: 56 + i * 3, y: 21 + (i % 2), hp: 4, state: 'roam', turns: 0 });
    }
    log('THE PASS HAS CHANGED — rockfall blocks the old road; a low road opens; the storm comes in.');
  }

  function pickUp() {
    const { x, y } = state.player;
    for (const entity of pass.entities) {
      if (entity.taken || entity.x !== x || entity.y !== y) continue;
      if (entity.kind === 'gear') {
        entity.taken = true;
        state.carried.push(entity.key);
        log(`Picked up ${GEAR[entity.key].name}. ${GEAR[entity.key].text}`);
      } else if (entity.kind === 'clue' && entity.key === 'true') {
        entity.taken = true;
        state.clueTrue = true;
        log(quest.trueClue);
      } else if (entity.kind === 'clue' && entity.key === 'false') {
        entity.taken = true;
        state.clueFalse = true;
        log(quest.falseClue);
      } else if (entity.kind === 'ration') {
        entity.taken = true;
        state.rations += 1;
        log('Found a ration. (+1 food)');
      } else if (entity.kind === 'oil') {
        entity.taken = true;
        state.oil += 1;
        log('Found torch oil. (+1 oil)');
      } else if (entity.kind === 'quest') {
        if (quest.need && !state.carried.includes(quest.need)) {
          log(`The ${quest.prize} is here — but it ${quest.needText}.`);
          return;
        }
        entity.taken = true;
        state.questDone = true;
        log(quest.doneText);
        avalanche();
      }
    }
  }

  function foeStep(foe) {
    const dx = state.player.x - foe.x;
    const dy = state.player.y - foe.y;
    const dist = Math.abs(dx) + Math.abs(dy);
    const def = FOES[foe.kind];
    if (foe.state === 'fled') {
      // A fled foe wanders away from the player.
      const stepX = dx === 0 ? 0 : -Math.sign(dx);
      const stepY = dy === 0 ? 0 : -Math.sign(dy);
      const nx = foe.x + (Math.abs(dx) >= Math.abs(dy) ? stepX : 0);
      const ny = foe.y + (Math.abs(dx) >= Math.abs(dy) ? 0 : stepY);
      if (pass.get(nx, ny) !== '#' && pass.get(nx, ny) !== '%') { foe.x = nx; foe.y = ny; }
      return;
    }
    if (dist <= detectionRadius(state, foe) || foe.state === 'alert') {
      // Hunt: one step closer, preferring the longer axis.
      const stepX = dx === 0 ? 0 : Math.sign(dx);
      const stepY = dy === 0 ? 0 : Math.sign(dy);
      const tryX = Math.abs(dx) >= Math.abs(dy);
      const nx = foe.x + (tryX ? stepX : 0);
      const ny = foe.y + (tryX ? 0 : stepY);
      const tile = pass.get(nx, ny);
      if (tile !== '#' && tile !== '%' && !(nx === state.player.x && ny === state.player.y)) { foe.x = nx; foe.y = ny; }
    } else if (random() < 0.3) {
      // Roam: a lazy step to a neighbouring floor.
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      const [sx, sy] = dirs[Math.floor(random() * dirs.length)];
      const tile = pass.get(foe.x + sx, foe.y + sy);
      if (tile !== '#' && tile !== '%' && !(foe.x + sx === state.player.x && foe.y + sy === state.player.y)) {
        foe.x += sx; foe.y += sy;
      }
    }
  }

  function enemyTurns(skipFoe) {
    for (const foe of pass.foes) {
      if (foe.state === 'dead' || foe === skipFoe) continue;
      const distBefore = Math.abs(foe.x - state.player.x) + Math.abs(foe.y - state.player.y);
      foeStep(foe);
      const dist = Math.abs(foe.x - state.player.x) + Math.abs(foe.y - state.player.y);
      if (dist === 1 && distBefore === 1) {
        // Already beside you when its turn began: it hits. A foe that only just
        // closed in opens a choice instead — you always get to answer it.
        const def = FOES[foe.kind];
        state.player.hp = Math.max(0, state.player.hp - def.dmg);
        log(`The ${def.name} hits you for ${def.dmg} HP.`);
        if (state.player.hp <= 0) {
          die(`slain by a ${def.name.toLowerCase()} in ${regionName(regionAt(state.player.x, state.player.y))}`);
          return;
        }
      } else if (dist === 1 && distBefore > 1) {
        state.choice = foe;
        log(`A ${FOES[foe.kind].name} closes in — choose: 1 fight, 2 sneak, 3 lure${(foe.kind === 'beast' && state.carried.includes('bell')) || (foe.kind === 'wraith' && state.carried.includes('salt')) ? ', 4 gear' : ''}.`);
        return;
      }
    }
  }

  /**
   * One keyboard turn. dx/dy move, (0,0) waits. Returns 'choice' while an encounter is
   * open (movement waits for the pick), 'moved', 'blocked', 'over' or 'won'.
   */
  function step(dx, dy) {
    if (state.screen !== SCREEN_PLAY) return state.screen;
    if (state.choice) return 'choice';
    const nx = state.player.x + dx;
    const ny = state.player.y + dy;
    const tile = pass.get(nx, ny);
    if (dx !== 0 || dy !== 0) {
      if (!isPassable(tile, state.carried)) {
        const hazard = hazardOf(tile);
        if (hazard === 'ice') log('Ice bars the way — you need CRAMPONS (Goat Trail).');
        else if (hazard === 'gap') log('A chasm bars the way — you need ROPE (Scree Field).');
        else if (hazard === 'rubble') log('Rockfall blocks the old road. The pass has changed — find the low road.');
        else log('Rock bars the way.');
        return 'blocked';
      }
      state.player.x = nx;
      state.player.y = ny;
    }
    state.turn += 1;
    const region = regionAt(nx, ny);
    if (region > 0 && !state.visited.has(region)) {
      state.visited.add(region);
      log(`Region ${region}/9 — ${regionName(region)}.`);
    }
    pickUp();
    if (state.screen !== SCREEN_PLAY) return state.screen;
    if (nx === pass.exit.x && ny === pass.exit.y) {
      if (state.questDone) {
        state.screen = SCREEN_WON;
        state.outcome = { cause: 'escaped through the Summit Gate', turns: state.turn, regions: state.visited.size, gear: [...state.carried], questDone: true, seed: state.seed, grade: grade(), hp: state.player.hp, rations: state.rations };
        log('You walk out of the Summit Gate, alive, the quest done.');
        return 'won';
      }
      log('The Summit Gate is shut until the quest is done.');
    }
    const foe = adjacentFoe(state);
    if (foe) {
      state.choice = foe;
      log(`A ${FOES[foe.kind].name} is beside you — choose: 1 fight, 2 sneak, 3 lure${(foe.kind === 'beast' && state.carried.includes('bell')) || (foe.kind === 'wraith' && state.carried.includes('salt')) ? ', 4 gear' : ''}.`);
      return 'choice';
    }
    enemyTurns();
    return state.screen === SCREEN_PLAY ? 'moved' : state.screen;
  }

  /** Answer the open encounter with 1 fight, 2 sneak, 3 lure or 4 gear. */
  function choose(num) {
    if (!state.choice) return 'moved';
    const foe = state.choice;
    const key = num === 1 ? 'fight' : num === 2 ? 'sneak' : num === 3 ? 'lure' : 'gear';
    const lines = resolveChoice(state, foe, key, random);
    lines.forEach(log);
    state.choice = null;
    if (state.player.hp <= 0) {
      die(`slain by a ${FOES[foe.kind].name.toLowerCase()} in ${regionName(regionAt(state.player.x, state.player.y))}`);
      return 'over';
    }
    // The answered foe does not hit again this round — its answer was the choice.
    enemyTurns(foe);
    const next = adjacentFoe(state);
    if (next && state.screen === SCREEN_PLAY) {
      state.choice = next;
      return 'choice';
    }
    return state.screen === SCREEN_PLAY ? 'moved' : state.screen;
  }

  function cycleTorch() {
    state.torch = state.torch === 'low' ? 'high' : state.torch === 'high' ? 'doused' : 'low';
    log(`Torch ${state.torch.toUpperCase()} — ${state.torch === 'high' ? 'far sight, easily seen' : state.torch === 'low' ? 'a careful flame' : 'dark: unseen, near-blind'}.`);
  }

  reset();
  state.screen = SCREEN_TITLE;
  log(`${QUESTS[quest.key].verb} — seed ${seed}. ${quest.trueClue}`);
  return { state, reset, step, choose, cycleTorch, die, log, regionName };
}
