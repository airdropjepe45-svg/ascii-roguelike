// Boot, keyboard, and the turn loop. A roguelike needs no clock: the mountain
// moves only when you do, so every keypress is one whole turn and the screen
// is redrawn from state alone.
import { newGame } from './world.js';
import { move, act } from './rules.js';
import { draw, VIEW } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed')) || 732;
let state = newGame(seed);
const ui = { help: false };
if (params.get('shot')) state = stageShot(params.get('shot'), seed);

function fit() {
  const scale = Math.min(innerWidth / VIEW.width, innerHeight / VIEW.height);
  canvas.width = VIEW.width; canvas.height = VIEW.height;
  canvas.style.width = VIEW.width * scale + 'px';
  canvas.style.height = VIEW.height * scale + 'px';
  draw(ctx, state, ui);
}
addEventListener('resize', fit);

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0],
  k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};
const ACTIONS = { f: 'strike', b: 'brace', x: 'salt', g: 'bell', e: 'eat', '.': 'wait', ' ': 'wait' };

addEventListener('keydown', (event) => {
  const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (key === '?') { ui.help = !ui.help; }
  else if (key === 'r') { seed = seed * 31 + 17; state = newGame(seed); ui.help = false; }
  else if (ui.help) { ui.help = false; }
  else if (state.phase === 'won' || state.phase === 'dead') { /* the run is over; R only */ }
  else if (MOVES[key]) move(state, ...MOVES[key]);
  else if (ACTIONS[key]) act(state, ACTIONS[key]);
  else return;
  event.preventDefault();
  draw(ctx, state, ui);
  document.getElementById('status').textContent =
    `Region ${state.regionIndex + 1} of 9. ${state.log[state.log.length - 1] || ''}`;
});

// Clicking a fight card plays that card — mouse players get the same choice.
canvas.addEventListener('click', (event) => {
  const r = canvas.getBoundingClientRect();
  const x = (event.clientX - r.left) * VIEW.width / r.width;
  const y = (event.clientY - r.top) * VIEW.height / r.height;
  if (y < 636 || y > 740 || state.phase === 'won' || state.phase === 'dead') return;
  const i = Math.floor((x - 24) / 312);
  if (i >= 0 && i < 4) { act(state, ['strike', 'brace', 'salt', 'bell'][i]); draw(ctx, state, ui); }
});

fit();
