// World construction: nine open mountain regions, not corridors. Each region
// is real ground first — rock outcrops, pine stands, ice lakes, deep snow,
// noisy scree — with a worn trail threaded through it and verified walkable.
// Two regions are cut clean across: an icefall only crampons climb, and a
// chasm only a rope crosses, so the gear in the pack truly gates the pass.
import { W, H, REGION_DEFS, FOE_DEFS, QUEST_DEFS } from './data.js';
import { makeRng, hashSeed } from './random.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
// What each stretch of the pass is made of: [obstacle, ground patches, foes].
const TERRAIN = [
  ['T', ['*', '*'], ['wolf', 'crow', 'wolf']],
  ['T', [':', '*'], ['crow', 'wolf', 'crow', 'wolf']],
  ['#', ['D', '~'], ['wolf', 'ibex', 'crow']],
  ['T', ['*', ':'], ['wolf', 'wolf', 'ibex', 'crow']],
  ['^', ['~', '~', '*'], ['ibex', 'wolf', 'ibex', 'crow']],
  ['^', [':', ':', '*'], ['ibex', 'crow', 'wolf', 'warden']],
  ['#', [':', '~'], ['warden', 'ibex', 'wolf']],
  ['^', ['*', '*', '~'], ['wolf', 'ibex', 'wolf', 'warden']],
  ['^', ['~', '*'], ['warden', 'wolf', 'ibex']],
];

function flood(grid, start, passable) {
  const seen = new Set([`${start.x},${start.y}`]), queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const { x, y } = queue[i];
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(key) || !passable(nx, ny)) continue;
      seen.add(key); queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

// A soft-edged patch of one ground type, so ice reads as a lake, not confetti.
function patch(grid, rng, ch, cx, cy, rx, ry) {
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
    if (d < 1 && rng.chance(1.15 - d)) grid[y][x] = ch;
  }
}

function makeRegion(index, rng) {
  const [obstacle, grounds, foeKinds] = TERRAIN[index];
  const grid = Array.from({ length: H }, () => Array(W).fill('.'));
  for (const g of grounds) for (let i = 0; i < 4; i++)
    patch(grid, rng, g, 3 + rng.int(W - 6), 2 + rng.int(H - 4), 2.5 + rng.int(3), 1.4 + rng.int(2));
  for (let i = 0; i < 17; i++) // outcrops and pine stands you must walk around
    patch(grid, rng, rng.chance(0.7) ? obstacle : '#', 2 + rng.int(W - 4), 1 + rng.int(H - 2), 1.2 + rng.int(2), 0.9 + rng.int(2));
  for (let x = 0; x < W; x++) { grid[0][x] = x % 3 ? '^' : '#'; grid[H - 1][x] = x % 4 ? '^' : '#'; }
  for (let y = 0; y < H; y++) { grid[y][0] = '#'; grid[y][W - 1] = '#'; }

  const entry = { x: 1, y: 6 + rng.int(4) };
  const exit = index === 8 ? null : { x: 28, y: 5 + rng.int(5) };
  const end = exit || { x: 25, y: 7 };
  // The worn trail: straight out of the pass, then wandering with the contour.
  const trail = [];
  let { x, y } = entry;
  while (x < end.x) {
    trail.push({ x, y });
    if (x > 7 && rng.chance(0.42)) y += Math.sign(end.y - y) || (rng.chance(0.5) ? 1 : -1);
    else if (x > 7 && rng.chance(0.2)) y += rng.chance(0.5) ? 1 : -1;
    y = Math.max(2, Math.min(H - 3, y)); x++;
  }
  while (y !== end.y) { trail.push({ x, y }); y += Math.sign(end.y - y); }
  trail.push({ ...end });
  for (const p of trail) { grid[p.y][p.x] = '.'; if (rng.chance(0.6)) grid[Math.min(H - 2, p.y + 1)][p.x] = '.'; }

  // The two cuts across the pass. One gate tile, on the trail, or nothing.
  if (index === 4) {
    const gx = 20, gate = trail.find(p => p.x === gx) || { x: gx, y: 7 };
    for (let yy = 1; yy < H - 1; yy++) { grid[yy][gx] = yy % 2 ? '^' : '#'; grid[yy][gx - 1] = '~'; grid[yy][gx + 1] = '~'; }
    grid[gate.y][gx] = 'I'; grid[gate.y][gx - 1] = '~'; grid[gate.y][gx + 1] = '.';
  }
  if (index === 6) {
    const gx = 17, gate = trail.find(p => p.x === gx) || { x: gx, y: 7 };
    for (let yy = 1; yy < H - 1; yy++) { grid[yy][gx] = 'O'; grid[yy][gx + 1] = 'O'; }
    grid[gate.y][gx] = 'O'; grid[gate.y][gx + 1] = '=';
  }
  if (index === 1) { const p = trail[Math.floor(trail.length * 0.45)]; grid[p.y][p.x] = '!'; }
  grid[entry.y][entry.x] = index === 0 ? 'h' : '<';
  if (exit) grid[exit.y][exit.x] = '>';

  const open = [];
  for (let yy = 1; yy < H - 1; yy++) for (let xx = 2; xx < W - 1; xx++)
    if ('.*~:D'.includes(grid[yy][xx]) && Math.abs(xx - entry.x) + Math.abs(yy - entry.y) > 6) open.push({ x: xx, y: yy });
  const taken = new Set(), foes = [];
  foeKinds.forEach((kind, n) => {
    let p = rng.pick(open);
    for (let t = 0; t < 30 && taken.has(`${p.x},${p.y}`); t++) p = rng.pick(open);
    taken.add(`${p.x},${p.y}`);
    const d = FOE_DEFS[kind];
    foes.push({ id: `${index}-${n}-${kind}`, kind, glyph: d.glyph, name: d.name, ...p,
      hp: d.hp, maxHp: d.hp, dmg: d.dmg, state: 'sleep', blindTurns: 0, intent: 'asleep' });
  });
  return { index, ...REGION_DEFS[index], tiles: grid.map(r => r.join('')), foes, items: [],
    entry, exit, changed: false, trail };
}

const GLYPHS = { salt: 's', jerky: 'j', bell: 'b', relic: '◆', crampons: 'C', rope: 'R', lantern: 'L' };
function placeItem(region, kind, rng, nearX = null) {
  const used = new Set([...region.items, ...region.foes].map(p => `${p.x},${p.y}`));
  const spots = region.trail.filter(p => !used.has(`${p.x},${p.y}`) && p.x > 2 && p.x < 28
    && '.*~:D'.includes(region.tiles[p.y][p.x]));
  const pool = nearX === null ? spots : [...spots].sort((a, b) => Math.abs(a.x - nearX) - Math.abs(b.x - nearX)).slice(0, 5);
  const p = rng.pick(pool.length ? pool : spots);
  region.items.push({ x: p.x, y: p.y, kind, glyph: GLYPHS[kind], label: kind });
  return p;
}

function addGuaranteedContent(regions, quest, rng) {
  placeItem(regions[2], 'lantern', rng, 9);
  placeItem(regions[3], 'crampons', rng, 14);   // before the icefall, always
  placeItem(regions[5], 'rope', rng, 15);       // before the chasm, always
  regions.forEach((r, i) => {
    placeItem(r, i % 2 ? 'jerky' : 'salt', rng);
    if (i % 2 === 0) placeItem(r, 'bell', rng);
    if (i > 4) placeItem(r, 'jerky', rng);
  });
  placeItem(regions[7], 'salt', rng, 22);       // the curse can always be paid for
  if (quest.kind === 'relic') placeItem(regions[8], 'relic', rng, 25);
  if (quest.kind === 'curse') {
    const p = regions[8].trail[regions[8].trail.length - 2];
    setTile(regions[8], p.x, p.y, 'S');
  }
  if (quest.kind === 'beast') {
    const d = FOE_DEFS.hollowback, p = regions[8].trail[regions[8].trail.length - 3];
    regions[8].foes.push({ id: '8-hollowback', kind: 'hollowback', glyph: d.glyph, name: d.name,
      x: p.x, y: p.y, hp: d.hp, maxHp: d.hp, dmg: d.dmg, state: 'sleep', blindTurns: 0, intent: 'asleep' });
  }
}

const CLUES = {
  relic: 'The Listening Shard sings on Callstone Crown, region 9. Crampons in the Firs (4) climb the icefall; a rope in the Scree (6) crosses the chasm.',
  curse: 'Salt breaks the shrine on Callstone Crown, region 9 — keep one pinch. Crampons in the Firs (4); a rope in the Scree (6).',
  beast: 'The Hollowback dens on Callstone Crown, region 9, and fears a downwind blow. Crampons in the Firs (4); a rope in the Scree (6).',
};

export function newGame(seed = 1) {
  const numericSeed = typeof seed === 'number' ? Math.abs(Math.floor(seed)) : hashSeed(seed);
  const rng = makeRng(numericSeed);
  const quest = { ...QUEST_DEFS[numericSeed % 3], regionIndex: 8, done: false };
  const regions = REGION_DEFS.map((_, i) => makeRegion(i, rng));
  addGuaranteedContent(regions, quest, rng);
  return {
    seed: numericSeed, turn: 0, phase: 'out', regionIndex: 0, regions,
    player: { x: regions[0].entry.x, y: regions[0].entry.y, hp: 12, maxHp: 12, breath: 6, maxBreath: 6,
      gear: { crampons: false, rope: false, lantern: false }, salt: 2, bells: 1, jerky: 1, relic: false },
    quest, clue: CLUES[quest.kind], clueKnown: false,
    wind: { dir: 'E', next: 'S', turnsLeft: 7 },
    log: ['The ridge inhales. The wind has a vote.'],
    kills: 0, steps: 0, gearFound: [], causeOfDeath: null, storm: false,
  };
}

export function regionOf(state) { return state.regions[state.regionIndex]; }
export function tileAt(region, x, y) { return x < 0 || y < 0 || x >= W || y >= H ? '#' : region.tiles[y][x]; }
export function setTile(region, x, y, ch) {
  region.tiles[y] = region.tiles[y].slice(0, x) + ch + region.tiles[y].slice(x + 1);
}
export function isBlocked(state, region, x, y) {
  const t = tileAt(region, x, y);
  if (t === 'I') return !state.player.gear.crampons;
  if (t === 'O') return !state.player.gear.rope;
  return '#^TR'.includes(t);
}

// The storm rewrites the way home: avalanches bury stretches of your own
// trail, ice spreads over the path, wolves come down hungry — and a flood
// fill proves every region still crosses, or the rubble is taken back.
export function changePassForReturn(state) {
  state.storm = true;
  const rng = makeRng(state.seed ^ 0x5eed);
  for (const region of state.regions) {
    const buried = [];
    for (const p of region.trail) {
      if (p.x < 3 || p.x > 27 || tileAt(region, p.x, p.y) !== '.') continue;
      if (rng.chance(0.16)) { setTile(region, p.x, p.y, 'R'); buried.push(p);
        if (tileAt(region, p.x, p.y + 1) === '.') { setTile(region, p.x, p.y + 1, 'R'); buried.push({ x: p.x, y: p.y + 1 }); } }
      else if (rng.chance(0.2)) setTile(region, p.x, p.y, '~');
    }
    const crosses = () => {
      const reach = flood(region.tiles, region.entry, (x, y) => !isBlocked(state, region, x, y));
      return !region.exit || reach.has(`${region.exit.x},${region.exit.y}`);
    };
    while (!crosses() && buried.length) { const p = buried.pop(); setTile(region, p.x, p.y, '.'); }
    for (let n = 0; n < 2; n++) {
      const spots = region.trail.filter(p => tileAt(region, p.x, p.y) === '.' && p.x > 6);
      if (!spots.length) break;
      const p = rng.pick(spots), d = FOE_DEFS.wolf;
      region.foes.push({ id: `storm-${region.index}-${n}`, kind: 'wolf', glyph: d.glyph,
        name: 'storm wolf', x: p.x, y: p.y, hp: d.hp, maxHp: d.hp, dmg: d.dmg,
        state: 'hunt', blindTurns: 0, intent: 'has your scent' });
    }
    region.changed = true;
  }
  state.wind.turnsLeft = Math.min(state.wind.turnsLeft, 4);
}
