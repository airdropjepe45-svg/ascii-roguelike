import assert from 'node:assert/strict';
import { W, H } from '../game/src/data.js';
import { newGame, regionOf, tileAt, isBlocked, changePassForReturn } from '../game/src/world.js';
import { act, move, fightOptions } from '../game/src/rules.js';

function reachable(region, blocked) {
  const start = region.entry;
  const seen = new Set([`${start.x},${start.y}`]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const { x, y } = queue[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, key = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(key) || blocked(nx, ny)) continue;
      seen.add(key); queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

const kinds = new Set();
for (let seed = 1; seed <= 40; seed++) {
  const state = newGame(seed);
  const copy = newGame(seed);
  assert.equal(state.regions.length, 9);
  assert.equal(state.quest.kind, ['relic', 'curse', 'beast'][seed % 3]);
  kinds.add(state.quest.kind);
  assert.deepEqual(state.regions.map(r => r.tiles), copy.regions.map(r => r.tiles));
  assert.equal(fightOptions(state).length, 4);
  for (const region of state.regions) {
    assert.equal(region.tiles.length, H);
    assert.ok(region.tiles.every(row => row.length === W));
    const gear = { crampons: true, rope: true, lantern: true };
    const reach = reachable(region, (x, y) => isBlocked({ player: { gear } }, region, x, y));
    if (region.exit) assert.ok(reach.has(`${region.exit.x},${region.exit.y}`), `seed ${seed}, region ${region.index} disconnected`);
  }
  assert.ok(state.regions[1].tiles.some(row => row.includes('!')));
  assert.ok(state.regions[7].items.some(item => item.kind === 'salt'));
  assert.ok(state.regions[2].items.some(item => item.kind === 'lantern'));
  assert.ok(state.regions[3].items.some(item => item.kind === 'crampons'));
  assert.ok(state.regions[5].items.some(item => item.kind === 'rope'));
  const ice = state.regions[4];
  const iceGate = ice.tiles.flatMap((row, y) => [...row].map((tile, x) => tile === 'I' ? { x, y } : null)).find(Boolean);
  assert.ok(iceGate && isBlocked(state, ice, iceGate.x, iceGate.y));
  const chasm = state.regions[6];
  const chasmGate = chasm.tiles.flatMap((row, y) => [...row].map((tile, x) => tile === 'O' ? { x, y } : null)).find(Boolean);
  assert.ok(chasmGate && isBlocked(state, chasm, chasmGate.x, chasmGate.y));
  changePassForReturn(state);
  for (const region of state.regions) {
    const reach = reachable(region, (x, y) => isBlocked({ player: { gear: { crampons: true, rope: true, lantern: true } } }, region, x, y));
    if (region.exit) assert.ok(reach.has(`${region.exit.x},${region.exit.y}`), `return blocked seed ${seed} region ${region.index}`);
  }
}
assert.deepEqual([...kinds].sort(), ['beast', 'curse', 'relic']);

const windState = newGame(9);
for (let i = 0; i < 7; i++) move(windState, 1, 0);
assert.notEqual(windState.wind.dir, 'E');

const deathState = newGame(5);
const region = regionOf(deathState);
const foe = region.foes.find(candidate => candidate.kind === 'wolf') || region.foes[0];
foe.kind = 'wolf'; foe.dmg = 2; foe.name = 'grey wolf';
foe.x = deathState.player.x + 1; foe.y = deathState.player.y; foe.state = 'hunt'; foe.blindTurns = 0;
deathState.player.hp = 1;
act(deathState, 'wait');
assert.equal(deathState.phase, 'dead');
assert.ok(deathState.causeOfDeath);
console.log('PASS: 40 seeded worlds, gates, gear, quests, wind, death, and return connectivity');
