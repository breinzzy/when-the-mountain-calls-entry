// combat.js — what happens when the player picks one of the encounter's choices.
// Every resolution rolls the seeded dice once, so the same choice in the same spot always
// ends the same way. A choice is a gamble with a visible price, never a free pass.
import { FOES } from './config.js';

/**
 * Resolve one choice against `foe`. Returns the log lines the game prints.
 * fight: one roll against the quoted win chance; winning still costs a swipe.
 * sneak: one roll; failing means the foe hits first, hard.
 * lure: always works, costs one ration. gear: the free answer the gear bought.
 */
export function resolveChoice(state, foe, choiceKey, random) {
  const def = FOES[foe.kind];
  const lines = [];
  if (choiceKey === 'fight') {
    const roundsToKill = Math.ceil(foe.hp / 3);
    const hitsTaken = Math.max(0, roundsToKill - 1);
    const winChance = Math.max(35, Math.min(95, 95 - hitsTaken * 12 - (def.dmg - 1) * 8));
    if (random() * 100 < winChance) {
      foe.hp = 0;
      foe.state = 'dead';
      const cost = Math.ceil((hitsTaken * def.dmg) / 2);
      state.player.hp = Math.max(0, state.player.hp - cost);
      lines.push(`You fight the ${def.name} and win — it takes a swipe (${cost} HP).`);
    } else {
      foe.hp = 1;
      foe.state = 'alert';
      const cost = hitsTaken * def.dmg + def.dmg;
      state.player.hp = Math.max(0, state.player.hp - cost);
      lines.push(`The ${def.name} bloodies you (${cost} HP) — it stands, wounded, at 1 HP.`);
    }
  } else if (choiceKey === 'sneak') {
    let win = 62;
    if (state.torch === 'low') win += 12;
    if (state.torch === 'doused') win += 20;
    if (state.torch === 'high') win -= 22;
    const tile = state.pass.get(state.player.x, state.player.y);
    if (tile === ':') win -= 18;
    if (tile === ' ' && !state.carried.includes('lantern')) win += 6;
    win = Math.max(10, Math.min(95, win));
    if (random() * 100 < win) {
      foe.state = 'fled';
      foe.x = Math.max(1, foe.x + (foe.x > state.player.x ? 4 : -4));
      lines.push(`You slip past the ${def.name} unseen. It never knew you were there.`);
    } else {
      foe.state = 'alert';
      lines.push(`Scree betrays you — the ${def.name} turns, alert. It gets its hit next.`);
    }
  } else if (choiceKey === 'lure') {
    if (state.rations <= 0) {
      lines.push('No rations left to lure with.');
      return lines;
    }
    state.rations -= 1;
    foe.state = 'fled';
    foe.x = Math.max(1, foe.x + (foe.x > state.player.x ? 5 : -5));
    lines.push(`You toss a ration. The ${def.name} wanders off after it. (-1 ration)`);
  } else if (choiceKey === 'gear') {
    if (foe.kind === 'beast') {
      foe.state = 'fled';
      lines.push('You ring the bell. The Pale Bear flees the sound.');
    } else if (foe.kind === 'wraith') {
      foe.hp = 0;
      foe.state = 'dead';
      lines.push('You throw salt. The wraith stills and fades.');
    }
  }
  return lines;
}
