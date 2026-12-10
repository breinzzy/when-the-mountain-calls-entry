// encounters.js — what an ordinary encounter offers. Every foe next to the adventurer
// opens a real choice, and the panel quotes the odds before the player picks:
//   1 FIGHT — win fast, but the foe hits back.
//   2 SNEAK — slip past on a quiet torch and good ground; failing means a fight at a disadvantage.
//   3 LURE — toss one ration and the foe wanders off, guaranteed, but rations are the run's food.
// A fourth line appears when gear answers the foe: the bell calms the beast, salt stills a wraith.
// The odds are computed from the live state, never invented: stance, terrain, gear and hit points.
import { FOES } from './config.js';

export const CHOICE_FIGHT = 'fight';
export const CHOICE_SNEAK = 'sneak';
export const CHOICE_LURE = 'lure';
export const CHOICE_GEAR = 'gear';

/** How far a foe notices the player: torch high +2, doused -2, scree +2, dark -3 without a lantern. */
export function detectionRadius(state, foe) {
  let radius = foe.kind === 'wolf' || foe.kind === 'wraith' ? 6 : 5;
  if (state.torch === 'high') radius += 2;
  if (state.torch === 'doused') radius -= 2;
  const tile = state.pass.get(foe.x, foe.y);
  if (tile === ':') radius += 2; // scree is loud underfoot
  if (tile === ' ' && !state.carried.includes('lantern')) radius -= 3;
  return Math.max(1, radius);
}

/** The foe next to the player, if any (the encounter that is open right now). */
export function adjacentFoe(state) {
  for (const foe of state.pass.foes) {
    if (foe.state === 'dead' || foe.state === 'fled') continue;
    if (Math.abs(foe.x - state.player.x) + Math.abs(foe.y - state.player.y) === 1) return foe;
  }
  return null;
}

/** The foe the player is about to step next to, for the panel's early warning. */
export function nearbyFoe(state) {
  let best = null;
  let bestDist = 99;
  for (const foe of state.pass.foes) {
    if (foe.state === 'dead' || foe.state === 'fled') continue;
    const d = Math.abs(foe.x - state.player.x) + Math.abs(foe.y - state.player.y);
    if (d < bestDist) { bestDist = d; best = foe; }
  }
  return bestDist <= 3 ? best : null;
}

/**
 * The choice an encounter offers, with the numbers the panel prints.
 * fightWin: chance to kill the foe before it lands a second hit. sneakWin: chance to slip
 * past unseen. lure always works but costs one ration. gear: the free answer when carried.
 */
export function encounterChoices(state, foe) {
  const def = FOES[foe.kind];
  const roundsToKill = Math.ceil(foe.hp / 3);
  const hitsTaken = Math.max(0, roundsToKill - 1);
  const fightWin = Math.max(35, Math.min(95, 95 - hitsTaken * 12 - (def.dmg - 1) * 8));
  let sneakWin = 62;
  if (state.torch === 'low') sneakWin += 12;
  if (state.torch === 'doused') sneakWin += 20;
  if (state.torch === 'high') sneakWin -= 22;
  const tile = state.pass.get(state.player.x, state.player.y);
  if (tile === ':') sneakWin -= 18; // scree gives you away
  if (tile === ' ' && !state.carried.includes('lantern')) sneakWin += 6;
  sneakWin = Math.max(10, Math.min(95, sneakWin));
  const choices = [
    { key: CHOICE_FIGHT, num: '1', label: 'FIGHT', detail: `win ${fightWin}% · take ~${hitsTaken * def.dmg} HP if it hits back` },
    { key: CHOICE_SNEAK, num: '2', label: 'SNEAK PAST', detail: `${sneakWin}% unseen on ${state.torch} torch · fail = fight hurt` },
    { key: CHOICE_LURE, num: '3', label: 'LURE WITH RATION', detail: `100% · costs 1 ration (${state.rations} left) · foe wanders off` },
  ];
  if (foe.kind === 'beast' && state.carried.includes('bell')) {
    choices.push({ key: CHOICE_GEAR, num: '4', label: 'RING THE BELL', detail: 'free · the Pale Bear flees the sound' });
  } else if (foe.kind === 'wraith' && state.carried.includes('salt')) {
    choices.push({ key: CHOICE_GEAR, num: '4', label: 'THROW SALT', detail: 'free · the wraith stills and fades' });
  }
  return { foe, def, fightWin, sneakWin, choices };
}
