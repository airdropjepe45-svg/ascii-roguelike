// Everything the player sees, drawn on one 1280x800 canvas: the ASCII pass itself
// (big glyphs, coloured ground, wind streaks), the nine-region trail profile,
// quest and true clue, breath and wind forecast, the pack, and — the heart of
// the game — four cards that price the fight in front of you before you commit.
// No images: the mountain is type, which is the point of an ASCII roguelike.
import { W, H, WIND_DIRS } from './data.js';
import { regionOf } from './world.js';
import { fightOptions, foeIntent, nearestFoe } from './rules.js';

export const VIEW = { width: 1280, height: 800 };
const INK = '#0c1420', PANEL = '#14202f', LINE = '#2c4055', SNOW = '#e9eff4';
const DIM = '#93a7ba', AMBER = '#f4b64a', TEAL = '#57c7b8', RED = '#ef6a5a', ICE = '#9fd4e8';
const SERIF = 'Georgia, "DejaVu Serif", serif';
const SANS = '"DejaVu Sans", system-ui, sans-serif';
const MONO = '"DejaVu Sans Mono", ui-monospace, monospace';
const MAP = { x: 24, y: 132, tw: 26, th: 30 };

const TILE_STYLE = {
  '#': { fg: '#5d748c', bg: '#1a2839' }, '^': { fg: '#cfe0ee', bg: '#20334a' },
  T: { fg: '#3f8a6b', bg: '#12241f' }, '.': { fg: '#7d94ab', bg: '#1a2837' },
  '*': { fg: '#d7e6f2', bg: '#1d2c3f' }, '~': { fg: ICE, bg: '#17384a' },
  ':': { fg: '#b08a5e', bg: '#241d16' }, '=': { fg: '#c99a63', bg: '#2a2117' },
  '!': { fg: AMBER, bg: '#33270f' }, '>': { fg: '#0c1420', bg: AMBER },
  '<': { fg: '#0c1420', bg: '#7fa6c4' }, I: { fg: '#dff6ff', bg: '#1e5a74' },
  O: { fg: '#0a0f16', bg: '#05080d' }, D: { fg: '#6d7f95', bg: '#101722' },
  R: { fg: '#e8b08a', bg: '#3a2418' }, S: { fg: '#c99aff', bg: '#2b1d42' },
  h: { fg: '#0c1420', bg: TEAL },
};
const FOE_COLOUR = { wolf: RED, ibex: '#e8a34c', crow: '#b9c6ff', warden: '#c99aff', hollowback: '#ff4d6d' };

function text(c, s, x, y, size, colour = SNOW, font = SANS, weight = '', align = 'left') {
  c.fillStyle = colour; c.font = `${weight} ${size}px ${font}`; c.textAlign = align;
  c.textBaseline = 'alphabetic'; c.fillText(String(s), x, y); c.textAlign = 'left';
}
function box(c, x, y, w, h, fill = PANEL, edge = LINE) {
  c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, 10); c.fill();
  c.strokeStyle = edge; c.lineWidth = 1.5; c.stroke();
}
function wrap(c, s, x, y, max, size, colour, lh = size + 5, weight = '') {
  c.font = `${weight} ${size}px ${SANS}`;
  const words = String(s).split(' '); let line = '', yy = y;
  for (const w of words) {
    if (c.measureText(line + ' ' + w).width > max && line) { text(c, line, x, yy, size, colour, SANS, weight); line = w; yy += lh; }
    else line = line ? line + ' ' + w : w;
  }
  if (line) text(c, line, x, yy, size, colour, SANS, weight);
  return yy;
}
function bar(c, x, y, w, value, max, colour) {
  c.fillStyle = '#0a111b'; c.beginPath(); c.roundRect(x, y, w, 14, 7); c.fill();
  c.fillStyle = colour; c.beginPath();
  c.roundRect(x, y, Math.max(10, w * Math.max(0, value) / max), 14, 7); c.fill();
}

// The trail profile: nine summits, where you stand, and which way home lies.
function drawTrail(c, state) {
  const x0 = 560, w = 696, base = 104;
  const peaks = [20, 30, 26, 40, 37, 50, 46, 58, 68];
  c.strokeStyle = '#3d5a76'; c.lineWidth = 2; c.beginPath();
  state.regions.forEach((r, i) => {
    const x = x0 + (i + 0.5) * w / 9, y = base - peaks[i];
    if (i === 0) c.moveTo(x0 + 6, base);
    c.lineTo(x, y); c.lineTo(x + w / 18, base - peaks[i] * 0.45);
  });
  c.stroke();
  state.regions.forEach((r, i) => {
    const x = x0 + (i + 0.5) * w / 9, y = base - peaks[i], here = i === state.regionIndex;
    c.fillStyle = here ? AMBER : (i < state.regionIndex ? TEAL : '#46637f');
    c.beginPath(); c.arc(x, y, here ? 11 : 7, 0, 7); c.fill();
    text(c, i + 1, x, y + 5, here ? 14 : 11, '#0c1420', SANS, 'bold', 'center');
    if (here) text(c, '@', x, y - 18, 20, AMBER, MONO, 'bold', 'center');
  });
  text(c, state.phase === 'return' ? '◀ THE STORM — GET HOME' : 'THE PASS · 9 REGIONS ▶',
    x0 + w, 26, 15, state.phase === 'return' ? RED : DIM, SANS, 'bold', 'right');
}

function drawHeader(c, state) {
  const r = regionOf(state);
  text(c, 'WHEN THE MOUNTAIN CALLS', 24, 40, 30, SNOW, SERIF, 'bold');
  text(c, 'the wind has a vote', 26, 66, 18, AMBER, SERIF, 'italic');
  text(c, `${state.regionIndex + 1} / 9 · ${r.name}`, 24, 98, 21, TEAL, SANS, 'bold');
  text(c, `seed ${state.seed} · turn ${state.turn}`, 300, 98, 16, DIM);
  drawTrail(c, state);
}

// Wind is drawn, not just listed: streaks lean the way it blows.
function drawWindStreaks(c, state) {
  const d = WIND_DIRS[state.wind.dir];
  c.strokeStyle = state.storm ? 'rgba(239,106,90,.5)' : 'rgba(159,212,232,.38)';
  c.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const px = MAP.x + ((i * 137 + state.turn * 31) % (W * MAP.tw - 40)) + 20;
    const py = MAP.y + ((i * 89 + 40) % (H * MAP.th - 30)) + 15;
    c.beginPath(); c.moveTo(px, py);
    c.lineTo(px + d.x * 26 + (d.y ? 4 : 0), py + d.y * 26 + (d.x ? 3 : 0)); c.stroke();
  }
}

function drawMap(c, state) {
  const r = regionOf(state);
  box(c, MAP.x - 6, MAP.y - 6, W * MAP.tw + 12, H * MAP.th + 12, '#101a28', state.storm ? '#6b3a30' : LINE);
  c.textAlign = 'center';
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = r.tiles[y][x], st = TILE_STYLE[ch] || TILE_STYLE['.'];
    c.fillStyle = st.bg; c.fillRect(MAP.x + x * MAP.tw, MAP.y + y * MAP.th, MAP.tw - 1, MAP.th - 1);
    c.fillStyle = st.fg;
    c.font = `${'> <I!Sh'.includes(ch) ? 'bold' : ''} ${ch === '^' ? 22 : 20}px ${MONO}`;
    c.fillText(ch === '.' ? '·' : ch, MAP.x + x * MAP.tw + MAP.tw / 2, MAP.y + y * MAP.th + 22);
  }
  for (const it of r.items) {
    const x = MAP.x + it.x * MAP.tw + MAP.tw / 2, y = MAP.y + it.y * MAP.th;
    c.fillStyle = '#3a2c0d'; c.beginPath(); c.arc(x, y + 15, 12, 0, 7); c.fill();
    c.strokeStyle = AMBER; c.lineWidth = 1.5; c.stroke();
    text(c, it.glyph, x, y + 22, 18, AMBER, MONO, 'bold', 'center');
  }
  drawWindStreaks(c, state);
  for (const f of r.foes) {
    if (f.hp <= 0) continue;
    const x = MAP.x + f.x * MAP.tw + MAP.tw / 2, y = MAP.y + f.y * MAP.th;
    const col = FOE_COLOUR[f.kind] || RED;
    c.fillStyle = '#2a1418'; c.beginPath(); c.arc(x, y + 15, 13.5, 0, 7); c.fill();
    c.strokeStyle = col; c.lineWidth = f.state === 'hunt' ? 2.5 : 1.2; c.stroke();
    text(c, f.glyph, x, y + 23, 21, col, MONO, 'bold', 'center');
    for (let i = 0; i < f.maxHp; i++) {
      c.fillStyle = i < f.hp ? col : '#3a2b30';
      c.fillRect(x - f.maxHp * 3 + i * 6, y + 29, 4, 3);
    }
  }
  const p = state.player, px = MAP.x + p.x * MAP.tw + MAP.tw / 2, py = MAP.y + p.y * MAP.th;
  c.fillStyle = AMBER; c.beginPath(); c.arc(px, py + 15, 14.5, 0, 7); c.fill();
  c.strokeStyle = '#fff3d6'; c.lineWidth = 2; c.stroke();
  text(c, '@', px, py + 23, 23, '#191104', MONO, 'bold', 'center');
  c.textAlign = 'left';
  // Name the thing that is about to hurt you, on the map where it stands.
  const foe = nearestFoe(state);
  if (foe && Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y) <= 5) {
    const label = `${foe.glyph} ${foe.name} — ${foeIntent(state, foe)}`;
    c.font = `bold 16px ${SANS}`;
    const w = c.measureText(label).width + 20;
    const lx = Math.min(MAP.x + W * MAP.tw - w, Math.max(MAP.x, MAP.x + foe.x * MAP.tw - w / 2));
    const ly = MAP.y + foe.y * MAP.th > MAP.y + 70 ? MAP.y + foe.y * MAP.th - 40 : MAP.y + foe.y * MAP.th + 36;
    box(c, lx, ly, w, 30, 'rgba(38,16,18,.94)', RED);
    text(c, label, lx + 10, ly + 20, 16, '#ffd9d2', SANS, 'bold');
  }
}

function drawSide(c, state) {
  const x = 824, w = 432, p = state.player, r = regionOf(state);
  box(c, x, 126, w, 462);
  text(c, state.quest.done ? 'QUEST DONE — GO HOME' : 'THE ONE QUEST', x + 18, 156, 15, AMBER, SANS, 'bold');
  wrap(c, state.quest.title, x + 18, 182, w - 36, 20, SNOW, 24, 'bold');
  text(c, state.clueKnown ? 'TRUE CLUE' : 'CLUE — find the cairn ! in region 2', x + 18, 224, 14, TEAL, SANS, 'bold');
  if (state.clueKnown) wrap(c, '“' + state.clue + '”', x + 18, 248, w - 36, 16.5, '#c8d8e6', 21);
  else wrap(c, r.subtitle, x + 18, 248, w - 36, 16.5, DIM, 21);

  text(c, `HP ${p.hp}/${p.maxHp}`, x + 18, 322, 17, SNOW, SANS, 'bold');
  bar(c, x + 110, 308, 180, p.hp, p.maxHp, p.hp <= 4 ? RED : '#62c98a');
  text(c, `BREATH ${p.breath}/${p.maxBreath}`, x + 18, 352, 17, SNOW, SANS, 'bold');
  bar(c, x + 150, 338, 140, p.breath, p.maxBreath, ICE);

  // The wind compass: the single most important fact on the screen.
  const d = WIND_DIRS[state.wind.dir], n = WIND_DIRS[state.wind.next];
  box(c, x + 14, 366, w - 28, 84, state.storm ? '#2c1a1c' : '#102635', state.storm ? RED : '#2e5a6e');
  text(c, d.arrow, x + 62, 428, 58, state.storm ? RED : ICE, SANS, 'bold', 'center');
  text(c, `WIND ${d.label.toUpperCase()}`, x + 112, 396, 22, SNOW, SANS, 'bold');
  text(c, `downwind +1 dmg · scent rides the wind`, x + 112, 420, 15, '#bcd2e2');
  text(c, `veers ${n.arrow} ${n.label} in ${state.wind.turnsLeft} turns`, x + 112, 442, 15, AMBER, SANS, 'bold');

  text(c, 'THE PACK', x + 18, 480, 14, AMBER, SANS, 'bold');
  const gear = [
    [p.gear.crampons, 'crampons · icefall'], [p.gear.rope, 'rope · chasm'],
    [p.gear.lantern, 'lantern · dark'], [p.relic, 'THE RELIC'],
  ].filter(g => g[0]).map(g => g[1]);
  wrap(c, gear.length ? gear.join('   ') : 'empty — gear lies in the pass', x + 18, 504, w - 36, 16, SNOW, 20, 'bold');
  text(c, `salt ×${p.salt}    storm bells ×${p.bells}    jerky ×${p.jerky}  (E eats)`, x + 18, 548, 16, '#c8d8e6');
  text(c, state.log[state.log.length - 1] || '', x + 18, 576, 14.5, DIM);
}

// Four honest prices for one ordinary encounter. None is free; that is the game.
function drawOptions(c, state) {
  const foe = nearestFoe(state);
  text(c, foe ? `READ THE FIGHT — ${foe.name}, ${foe.hp} HP, ${foeIntent(state, foe)}` : 'READ THE GROUND',
    24, 624, 18, AMBER, SANS, 'bold');
  text(c, 'same wolf, different wind = different fight', 1256, 624, 15, DIM, SERIF, 'italic', 'right');
  fightOptions(state).forEach((o, i) => {
    const x = 24 + i * 312, y = 634, w = 296, h = 114;
    box(c, x, y, w, h, o.ok ? '#16242f' : '#131a24', o.ok ? '#3d6474' : '#263646');
    c.fillStyle = o.ok ? AMBER : '#41566c'; c.beginPath(); c.roundRect(x + 12, y + 12, 34, 34, 7); c.fill();
    text(c, o.key, x + 29, y + 37, 21, '#14100a', MONO, 'bold', 'center');
    wrap(c, o.label, x + 56, y + 30, w - 68, 18.5, o.ok ? SNOW : DIM, 21, 'bold');
    wrap(c, o.detail, x + 14, y + 68, w - 28, 15.5, '#bcd2e2', 19);
    text(c, o.cost, x + 14, y + 106, 14.5, o.ok ? RED : DIM, SANS, 'bold');
  });
}

function drawOutcome(c, state) {
  const won = state.phase === 'won';
  c.fillStyle = 'rgba(6,10,16,.82)'; c.fillRect(0, 0, VIEW.width, VIEW.height);
  box(c, 290, 150, 700, 470, '#121e2c', won ? TEAL : RED);
  text(c, won ? '@' : '†', 640, 260, 84, won ? AMBER : RED, MONO, 'bold', 'center');
  text(c, won ? 'YOU CAME DOWN ALIVE' : 'THE MOUNTAIN KEEPS YOU', 640, 322, 38, SNOW, SERIF, 'bold', 'center');
  wrap(c, won ? `${state.quest.title} — done, and the changed pass crossed back through the storm.`
    : (state.causeOfDeath || 'The pass closed over your footprints.'),
    360, 362, 560, 19, '#c8d8e6', 25);
  const rows = [
    [`seed ${state.seed}`, `${state.turn} turns`],
    [`reached region ${state.regionIndex + 1} / 9`, `${state.kills} foes beaten`],
    [`quest: ${state.quest.kind}`, state.quest.done ? 'quest done ✓' : 'quest unfinished'],
    [`gear found: ${state.gearFound.length}`, state.gearFound.slice(0, 3).join(', ') || 'none'],
  ];
  rows.forEach((row, i) => {
    text(c, row[0], 360, 442 + i * 34, 18, SNOW, SANS, 'bold');
    text(c, row[1], 920, 442 + i * 34, 18, DIM, SANS, '', 'right');
  });
  text(c, 'Death ends the run.   R — a new seed, a new quest', 640, 592, 18, AMBER, SANS, 'bold', 'center');
}

function drawHelp(c) {
  c.fillStyle = 'rgba(6,10,16,.88)'; c.fillRect(0, 0, VIEW.width, VIEW.height);
  box(c, 240, 110, 800, 560);
  text(c, 'HOW TO CROSS', 640, 170, 34, SNOW, SERIF, 'bold', 'center');
  const lines = [
    'Arrows / WASD / vi-keys — one turn at a time. Bump a foe to strike it.',
    'F strike · B brace (+2 breath) · X throw salt · G ring a storm bell',
    'E eat jerky · . wait · ? this page · R new run',
    '',
    'WIND: striking downwind hits +1, upwind −1. Wolves smell you 7 tiles',
    'down the wind, 3 otherwise. Ice slides you downwind without crampons.',
    'The forecast is honest — plan the turn the wind veers.',
    '',
    'BREATH: strikes and deep snow spend it, bracing restores it.',
    'GEAR GATES DANGER: crampons for the icefall, rope for the chasm.',
    'One quest per seed, one true clue, then the storm changes the way home.',
  ];
  lines.forEach((l, i) => text(c, l, 300, 222 + i * 34, 19, i < 3 ? SNOW : '#bcd2e2'));
}

export function draw(c, state, ui = {}) {
  c.fillStyle = INK; c.fillRect(0, 0, VIEW.width, VIEW.height);
  // A far ridge behind everything, in type.
  c.fillStyle = '#13202f'; c.font = `26px ${MONO}`;
  for (let i = 0; i < 60; i++) c.fillText(i % 3 ? '^' : '/', i * 23, 800 - (i * 37 % 26));
  drawHeader(c, state); drawMap(c, state); drawSide(c, state); drawOptions(c, state);
  text(c, 'arrows/WASD move · F B X G fight · E eat · ? help · R new seed', 24, 778, 15, DIM);
  text(c, 'original ASCII art & code · no asset packs', 1256, 778, 14, DIM, SANS, '', 'right');
  if (ui.help) drawHelp(c);
  if (state.phase === 'won' || state.phase === 'dead') drawOutcome(c, state);
}
