// render.js — drawing only: the world's state and the current screen in, pixels out.
// A fixed 1280x480 canvas: the ASCII map on the left, the quest and the choices on the
// right, so the whole game reads at a glance — and reads when the screenshot is shrunk.
import { COLOURS, FOES, GEAR, REGIONS, VIEW } from './config.js';
import { encounterChoices } from './encounters.js';
import { regionAt } from './pass.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WON = 'won';

const MAP_FONT = '13px "Courier New", monospace';
const HUD_FONT = '12px "Courier New", monospace';
const BIG_FONT = 'bold 15px "Courier New", monospace';
const TITLE_FONT = 'bold 34px "Courier New", monospace';

function wrap(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > width && line) { lines.push(line); line = word; }
    else line = (line + ' ' + word).trim();
  }
  if (line) lines.push(line);
  return lines;
}

function visionRadius(state) {
  let radius = state.torch === 'high' ? 9 : state.torch === 'low' ? 6 : 3;
  if (state.storm) radius -= 2;
  return Math.max(2, radius);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = 1280;
  canvas.height = 480;

  function text(value, x, y, font, color, align = 'left') {
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function cellGlyph(tile) {
    if (tile === ' ') return '.';
    return tile;
  }

  function tileColour(tile) {
    if (tile === '#') return COLOURS.rock;
    if (tile === '~') return COLOURS.ice;
    if (tile === '=') return COLOURS.gap;
    if (tile === ' ') return '#2e3448';
    if (tile === '%') return COLOURS.rubble;
    if (tile === '"') return COLOURS.green;
    if (tile === ':') return '#b8a888';
    if (tile === ',') return COLOURS.trail;
    return COLOURS.floor;
  }

  function drawTopBar(state) {
    ctx.fillStyle = COLOURS.panel;
    ctx.fillRect(0, 0, 1280, VIEW.topBar);
    text('WHEN THE MOUNTAIN CALLS', 10, 18, BIG_FONT, COLOURS.bright);
    const region = regionAt(state.player.x, state.player.y);
    const regionName = region > 0 ? REGIONS[region - 1].name : 'THE PASS';
    text(`SEED ${state.seed}   TURN ${state.turn}   REGION ${region || '—'}/9 ${regionName}`, 560, 18, HUD_FONT, COLOURS.text);
    if (state.storm) text('STORM — THE PASS HAS CHANGED', 1080, 18, HUD_FONT, COLOURS.banner, 'left');
  }

  function dimColour(tile) {
    // Past vision the map stays readable — dim, never black. The map must read at a glance.
    if (tile === '#') return '#3d4252';
    if (tile === '~') return '#4a6a72';
    if (tile === '=') return '#6b4f33';
    if (tile === ' ') return '#2e3448';
    if (tile === '%') return '#6b5f45';
    if (tile === '"') return '#4a6b4f';
    if (tile === ':') return '#7a6f5c';
    if (tile === ',') return '#4c483d';
    return '#6b6455';
  }

  function drawMap(state) {
    const { cellW, cellH, mapX, mapY } = VIEW;
    const radius = visionRadius(state);
    const px = state.player.x;
    const py = state.player.y;
    for (let y = 0; y < 27; y += 1) {
      for (let x = 0; x < 72; x += 1) {
        const tile = state.pass.get(x, y);
        const dist = Math.abs(x - px) + Math.abs(y - py);
        const seen = dist <= radius;
        ctx.font = MAP_FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = seen ? tileColour(tile) : dimColour(tile);
        ctx.fillText(cellGlyph(tile), mapX + x * cellW + cellW / 2, mapY + y * cellH + cellH / 2);
      }
    }
    // Region numbers, one per room, so the nine regions read at a glance.
    for (const region of REGIONS) {
      const rect = state.pass.regionRect(region.id);
      ctx.font = MAP_FONT;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#565d75';
      ctx.fillText(String(region.id), mapX + rect.x0 * cellW + cellW / 2, mapY + rect.y0 * cellH + cellH / 2);
    }
    // Entities (gear, clues, food, the prize) — hidden past vision.
    for (const entity of state.pass.entities) {
      if (entity.taken) continue;
      const dist = Math.abs(entity.x - px) + Math.abs(entity.y - py);
      if (dist > radius) continue;
      const cx = mapX + entity.x * cellW + cellW / 2;
      const cy = mapY + entity.y * cellH + cellH / 2;
      ctx.font = 'bold 13px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (entity.kind === 'gear') { ctx.fillStyle = COLOURS.gear; ctx.fillText('!', cx, cy); }
      else if (entity.kind === 'clue') { ctx.fillStyle = COLOURS.clue; ctx.fillText('%', cx, cy); }
      else if (entity.kind === 'quest') { ctx.fillStyle = COLOURS.quest; ctx.fillText('*', cx, cy); }
      else if (entity.kind === 'ration') { ctx.fillStyle = COLOURS.green; ctx.fillText('r', cx, cy); }
      else if (entity.kind === 'oil') { ctx.fillStyle = COLOURS.blue; ctx.fillText('o', cx, cy); }
    }
    // Foes — hidden past vision, and hidden in the dark without a lantern.
    for (const foe of state.pass.foes) {
      if (foe.state === 'dead' || foe.state === 'fled') continue;
      const dist = Math.abs(foe.x - px) + Math.abs(foe.y - py);
      if (dist > radius) continue;
      if (state.pass.get(foe.x, foe.y) === ' ' && !state.carried.includes('lantern')) continue;
      const def = FOES[foe.kind];
      ctx.font = 'bold 14px "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = def.colour;
      ctx.fillText(def.glyph, mapX + foe.x * cellW + cellW / 2, mapY + foe.y * cellH + cellH / 2);
    }
    // The adventurer.
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLOURS.player;
    ctx.fillText('@', mapX + px * cellW + cellW / 2, mapY + py * cellH + cellH / 2);
  }

  function drawChoicePanel(state) {
    if (!state.choice) return;
    const foe = state.choice;
    const info = encounterChoices(state, foe);
    const x = VIEW.mapX;
    const y = 348;
    const w = 864;
    const h = 112;
    ctx.fillStyle = 'rgba(18, 21, 29, 0.94)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = COLOURS.banner;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    text(`${info.def.name} BESIDE YOU — HP ${foe.hp} · hits ${info.def.dmg} · CHOOSE:`, x + 12, y + 24, BIG_FONT, COLOURS.banner);
    info.choices.forEach((choice, i) => {
      text(`${choice.num} ${choice.label} — ${choice.detail}`, x + 12, y + 50 + i * 22, HUD_FONT, i === 0 ? COLOURS.text : COLOURS.dim);
    });
  }

  function drawHud(state) {
    const x = VIEW.hudX;
    let y = 48;
    const line = (value, font, color) => { text(value, x, y, font || HUD_FONT, color || COLOURS.text); y += 17; };
    const quest = state.quest;
    line(`SEED ${state.seed}   TURN ${state.turn}`, BIG_FONT, COLOURS.bright);
    const region = regionAt(state.player.x, state.player.y);
    line(`REGION ${region || '—'}/9 — ${region > 0 ? REGIONS[region - 1].name : 'THE PASS'}`, HUD_FONT, COLOURS.text);
    y += 4;
    line(`QUEST: ${quest.verb}`, BIG_FONT, COLOURS.quest);
    if (quest.need) line(`needs ${GEAR[quest.need].name} at the vault`, HUD_FONT, COLOURS.dim);
    y += 2;
    wrap(state.clueTrue ? quest.trueClue : 'TRUE CLUE: find the carved stone at the Frozen Falls.', 52).forEach((l) => line(l, HUD_FONT, state.clueTrue ? COLOURS.clue : COLOURS.dim));
    if (state.clueFalse) wrap(quest.falseClue, 52).forEach((l) => line(l, HUD_FONT, COLOURS.dim));
    y += 4;
    const hpBar = '█'.repeat(Math.max(0, state.player.hp)) + '·'.repeat(Math.max(0, state.player.maxHp - state.player.hp));
    line(`HP ${hpBar} ${state.player.hp}/${state.player.maxHp}   FOOD ${state.rations}   OIL ${state.oil}`, HUD_FONT, COLOURS.text);
    line(`TORCH: ${state.torch.toUpperCase()} (T)   GEAR: ${state.carried.length ? state.carried.map((k) => GEAR[k].name).join(', ') : 'none yet'}`, HUD_FONT, COLOURS.text);
    y += 4;
    line('— LOG —', HUD_FONT, COLOURS.dim);
    state.log.slice(-5).forEach((entry) => wrap(entry, 52).slice(0, 2).forEach((l) => line(l, HUD_FONT, COLOURS.dim)));
    y += 4;
    line('@ you  g goat  w wolf  B bear  W wraith', HUD_FONT, COLOURS.dim);
    line('~ ice:CRAMPONS  = gap:ROPE  dark:LANTERN', HUD_FONT, COLOURS.dim);
    line('% clue  * prize  ! gear  r food  o oil', HUD_FONT, COLOURS.dim);
    y += 4;
    line('All art: original ASCII, drawn in code.', HUD_FONT, COLOURS.dim);
    line('No asset pack. No fork. (itch.io: none used)', HUD_FONT, COLOURS.dim);
  }

  function drawBottomBar() {
    ctx.fillStyle = COLOURS.panel;
    ctx.fillRect(0, 464, 1280, 16);
    text('Arrows / HJKL move · . wait · 1 fight · 2 sneak · 3 lure · 4 gear · T torch · R new seed · Enter start', 10, 477, '11px "Courier New", monospace', COLOURS.dim);
  }

  function drawTitle(state) {
    ctx.fillStyle = COLOURS.bg;
    ctx.fillRect(0, 0, 1280, 480);
    const mountain = ['        /\\', '       /  \\', '      / /\\ \\', '     / /  \\ \\', '    /_/    \\_\\', '   /          \\'];
    ctx.font = 'bold 20px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = COLOURS.rock;
    mountain.forEach((row, i) => ctx.fillText(row, 300, 130 + i * 24));
    text('WHEN THE MOUNTAIN CALLS', 640, 80, TITLE_FONT, COLOURS.bright, 'center');
    text('an ASCII roguelike in nine regions', 640, 112, BIG_FONT, COLOURS.dim, 'center');
    const lines = [
      `DARA, 27, salt porter of Kaldera, crosses the pass — ${state.quest.verb.toLowerCase()} —`,
      `because her brother's caravan never came home. One adventurer (@), one keyboard turn`,
      `at a time. Each seed sets one quest; a true clue points the way; gear opens the danger;`,
      `and the pass is changed when you turn back through it. Death ends the run.`,
      '',
      `SEED ${state.seed} — ${state.quest.verb} (${state.quest.need ? 'needs ' + GEAR[state.quest.need].name : 'carry it out'})`,
      '',
      'Arrows / HJKL move · . wait · 1 fight · 2 sneak · 3 lure · T torch · R new seed',
      'Every foe beside you offers a choice — fight, sneak or lure — with the odds shown.',
      '',
      'Press ENTER to cross the pass.',
    ];
    lines.forEach((row, i) => text(row, 640, 250 + i * 20, HUD_FONT, i === 5 ? COLOURS.quest : COLOURS.text, 'center'));
    text('All art: original ASCII, drawn in code. No asset pack. No fork.', 640, 462, HUD_FONT, COLOURS.dim, 'center');
  }

  function drawOutcome(state, title, titleColour) {
    ctx.fillStyle = 'rgba(13, 15, 20, 0.97)';
    ctx.fillRect(0, 0, 1280, 480);
    ctx.fillStyle = 'rgba(18, 21, 29, 0.98)';
    ctx.fillRect(240, 90, 800, 300);
    ctx.strokeStyle = titleColour;
    ctx.lineWidth = 2;
    ctx.strokeRect(241, 91, 798, 298);
    const outcome = state.outcome || { cause: '', turns: state.turn, regions: state.visited.size, gear: state.carried, questDone: state.questDone };
    text(title, 640, 150, TITLE_FONT, titleColour, 'center');
    const lines = [
      `${outcome.cause}`,
      '',
      `Turns: ${outcome.turns}   Regions visited: ${outcome.regions}/9   Gear found: ${outcome.gear.length ? outcome.gear.map((k) => GEAR[k].name).join(', ') : 'none'}`,
      `Quest: ${state.quest.verb} — ${outcome.questDone ? 'DONE' : 'not done'}   Seed: ${state.seed}`,
      '',
      'Press R for a new seed.',
    ];
    lines.forEach((row, i) => text(row, 640, 200 + i * 26, i === 0 ? BIG_FONT : HUD_FONT, i === 0 ? COLOURS.text : COLOURS.dim, 'center'));
  }

  /** Paint one frame for the screen the game is on. */
  function draw(state) {
    ctx.fillStyle = COLOURS.bg;
    ctx.fillRect(0, 0, 1280, 480);
    if (state.screen === SCREEN_TITLE) { drawTitle(state); return; }
    drawTopBar(state);
    drawMap(state);
    drawHud(state);
    drawChoicePanel(state);
    drawBottomBar();
    if (state.screen === SCREEN_OVER) drawOutcome(state, 'THE MOUNTAIN KEEPS YOU', COLOURS.red);
    else if (state.screen === SCREEN_WON) drawOutcome(state, 'YOU WALK OUT ALIVE', COLOURS.green);
  }

  return { draw };
}
