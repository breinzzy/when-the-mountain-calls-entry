// gear.js — the gear found in the pass and the dangers each piece opens.
// Gear is the decision economy of the game: a hazard tile bars the way until its gear is
// carried, so the route you take is the gear you chose to pick up.
import { GEAR } from './config.js';

/** The gear pieces, in the order the pass hands them out. */
export function gearList() {
  return Object.keys(GEAR);
}

/** Does the carried gear open this hazard? ('ice', 'gap', 'dark', 'curse', 'beast'.) */
export function gearOpens(carried, hazard) {
  if (!hazard) return true;
  for (const key of carried) {
    if (GEAR[key] && GEAR[key].opens === hazard) return true;
  }
  return false;
}

/** The gear piece that opens a hazard, or null when none does. */
export function gearForHazard(hazard) {
  for (const key of Object.keys(GEAR)) {
    if (GEAR[key].opens === hazard) return key;
  }
  return null;
}

/** The short line the HUD prints for one carried piece. */
export function gearLine(key) {
  return GEAR[key] ? GEAR[key].name : key.toUpperCase();
}
