// quest.js — one seed, one quest. The seed picks the quest (relic, curse or beast) and the
// quest names its prize, the gear it needs and the two clues: the TRUE clue carved in stone
// (found at the Frozen Falls) and the FALSE note (found on the Goat Trail) that points at the
// decoy, the Old Shrine. Trusting the wrong clue wastes the run.
import { QUESTS } from './config.js';

const QUEST_KEYS = ['relic', 'curse', 'beast'];

/** The quest this seed sets, with its texts and its requirement. */
export function questForSeed(seed) {
  const key = QUEST_KEYS[((seed % 3) + 3) % 3];
  const quest = QUESTS[key];
  return {
    key,
    verb: quest.verb,
    prize: quest.prize,
    need: quest.need,
    needText: quest.needText,
    trueClue: quest.trueClue,
    falseClue: quest.falseClue,
    doneText: quest.doneText,
    targetRegion: 8,
    decoyRegion: 5,
  };
}

/** The one-line quest the HUD shows at a glance. */
export function questLine(quest) {
  return `QUEST ${quest.key === 'relic' ? '1' : quest.key === 'curse' ? '2' : '3'}/3: ${quest.verb}`;
}
