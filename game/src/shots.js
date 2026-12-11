// The four screenshot scenes behind ?shot=cover|summit|storm|end. Each starts
// from a real seeded game, walks the pack and the weather to a moment a player
// actually meets, and lets the ordinary renderer draw it — the fight cards are
// computed by fightOptions from that state, never written for the camera.
import { newGame, changePassForReturn, tileAt } from './world.js';
import { act } from './rules.js';

// Gear a player would honestly be carrying by this region, clue included.
function arrived(state, region, turn) {
  state.regionIndex = region; state.turn = turn; state.clueKnown = true;
  state.player.gear.lantern = region >= 2;
  state.player.gear.crampons = region >= 4;
  state.player.gear.rope = region >= 6;
  state.gearFound = ['lantern', 'crampons', 'rope'].slice(0, (region >= 2) + (region >= 4) + (region >= 6));
  return state.regions[region];
}
function onTrail(region, x) {
  return [...region.trail].filter(p => '.*~:D'.includes(tileAt(region, p.x, p.y)))
    .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
}
function stand(state, p) { state.player.x = p.x; state.player.y = p.y; }
function bring(region, kind, x, y, hp = null) {
  const foe = region.foes.find(f => f.kind === kind) || region.foes[0];
  foe.x = x; foe.y = y; foe.state = 'hunt'; if (hp) foe.hp = hp;
  return foe;
}

export function stageShot(name, seed = 733) {
  const state = newGame(seed);           // 733: the wind-curse seed
  if (name === 'summit') {
    const r = arrived(state, 8, 214);
    Object.assign(state.player, { hp: 8, breath: 4, salt: 1, bells: 1, jerky: 1 });
    state.wind = { dir: 'S', next: 'W', turnsLeft: 3 };
    const p = onTrail(r, 20); stand(state, p);
    bring(r, 'warden', p.x + 2, p.y);
    state.kills = 6;
    state.log.push('The shrine ticks like cooling iron. One pinch of salt left.');
    return state;
  }
  if (name === 'storm') {
    const r = arrived(state, 4, 268);
    state.quest.done = true; state.phase = 'return'; state.player.gear.rope = true; state.gearFound = ['lantern','crampons','rope'];
    changePassForReturn(state);          // avalanches, ice, storm wolves
    Object.assign(state.player, { hp: 6, breath: 3, salt: 0, bells: 1, jerky: 1 });
    state.wind = { dir: 'W', next: 'N', turnsLeft: 2 };
    const p = onTrail(r, 23); stand(state, p);
    const wolf = r.foes.find(f => f.name === 'storm wolf') || r.foes[0];
    wolf.x = p.x - 3; wolf.y = p.y; wolf.state = 'hunt';
    state.kills = 8;
    state.log.push('Your old trail is under the avalanche. Home is west.');
    return state;
  }
  if (name === 'end') {
    const r = arrived(state, 7, 187);
    Object.assign(state.player, { hp: 1, breath: 0, salt: 0, bells: 0, jerky: 0 });
    const p = onTrail(r, 15); stand(state, p);
    bring(r, 'wolf', p.x + 1, p.y);
    state.kills = 5;
    act(state, 'wait');                  // a real death, by the real rules
    return state;
  }
  // Cover: an ordinary wolf, and not one free way past it. The wind is in
  // your face, breath is short, the shrine wants your salt, and there is
  // exactly one bell. Two turns from now the wind veers and every price moves.
  const r = arrived(state, 4, 96);
  Object.assign(state.player, { hp: 7, breath: 2, salt: 2, bells: 1, jerky: 1 });
  state.wind = { dir: 'W', next: 'N', turnsLeft: 2 };
  const p = onTrail(r, 14); stand(state, p);
  bring(r, 'wolf', p.x + 1, p.y);
  bring(r, 'crow', p.x + 4, Math.max(1, p.y - 3));
  state.kills = 3;
  state.log.push('Wind in your face, breath short, the icefall ahead.');
  return state;
}
