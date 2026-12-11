/** Turn rules: movement, combat, weather, items, and the return journey. */
import { W, H, WIND_DIRS, FOE_DEFS } from './data.js';
import { regionOf, tileAt, setTile, isBlocked, changePassForReturn } from './world.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const bracedPlayers = new WeakSet();

function log(state, line) {
  state.log.push(line);
  if (state.log.length > 8) state.log.splice(0, state.log.length - 8);
}
function distance(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); }
function foeDistance(state, foe) { return distance(state.player, foe); }
function livingFoes(region) { return region.foes.filter(foe => foe.hp > 0 && foe.state !== 'flee'); }

export function nearestFoe(state) {
  const region = regionOf(state);
  return livingFoes(region).sort((a, b) => foeDistance(state, a) - foeDistance(state, b))[0] || null;
}

export function windBonus(state, dx, dy) {
  const wind = WIND_DIRS[state.wind.dir];
  const dot = dx * wind.x + dy * wind.y;
  return dot > 0 ? 1 : dot < 0 ? -1 : 0;
}

// Your scent rides the wind: a foe downwind of you smells you coming.
function scentReaches(state, foe) {
  const wind = WIND_DIRS[state.wind.dir];
  return (foe.x - state.player.x) * wind.x + (foe.y - state.player.y) * wind.y > 0;
}

export function foeIntent(state, foe) {
  if (foe.state === 'blind' || foe.blindTurns > 0) return 'blinded, misses this turn';
  if (foe.state === 'sleep') return scentReaches(state, foe) ? 'asleep, your scent carries' : 'asleep, scent blown away';
  if (foe.kind === 'crow') return foeDistance(state, foe) <= 1 ? 'steals 1 supply' : 'circles for supplies';
  if (foe.kind === 'ibex') {
    if (foe.intent.startsWith('charges')) return foe.intent;
    const dx = state.player.x - foe.x, dy = state.player.y - foe.y;
    return (dx === 0 || dy === 0) ? `charges ${dx ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north')}` : 'wanders, seeks a line';
  }
  if (foe.kind === 'warden' && state.turn % 2 === 1) return 'holds the ridge';
  return `bites for ${foe.dmg}`;
}

function touchFoe(state, foe) {
  if (foe.state === 'sleep') {
    const range = foe.kind === 'wolf' ? (scentReaches(state, foe) ? 7 : 3) : 4;
    if (foeDistance(state, foe) <= range) { foe.state = 'hunt'; foe.intent = 'has your scent'; log(state, `${foe.name} lifts its head.`); }
  }
}

function damagePlayer(state, amount, source) {
  const damage = bracedPlayers.has(state) ? Math.max(1, Math.ceil(amount / 2)) : amount;
  bracedPlayers.delete(state);
  state.player.hp -= damage;
  log(state, `${source} hits for ${damage}.`);
  if (state.player.hp <= 0) {
    state.player.hp = 0; state.phase = 'dead'; state.causeOfDeath = `Killed by the ${source} in ${regionOf(state).name}, out of breath and out of salt.`;
    log(state, `The mountain keeps you: ${source}.`);
  }
}

function moveFoeToward(foe, player, region, state) {
  const options = DIRS.map(([dx, dy]) => ({ x: foe.x + dx, y: foe.y + dy, d: Math.abs(player.x - foe.x - dx) + Math.abs(player.y - foe.y - dy) }))
    .filter(p => !isBlocked(state, region, p.x, p.y) && !(p.x === player.x && p.y === player.y))
    .sort((a, b) => a.d - b.d);
  if (options.length) { foe.x = options[0].x; foe.y = options[0].y; }
}

function foeTurn(state) {
  const region = regionOf(state);
  for (const foe of livingFoes(region)) {
    if (state.phase === 'dead') break;
    if (foe.blindTurns > 0 || foe.state === 'blind') {
      foe.blindTurns = Math.max(0, foe.blindTurns - 1);
      if (!foe.blindTurns) foe.state = 'hunt';
      foe.intent = 'blinded, misses this turn';
      continue;
    }
    touchFoe(state, foe);
    if (foe.state !== 'hunt') continue;
    if (foe.kind === 'crow') {
      if (foeDistance(state, foe) <= 1) {
        if (state.player.jerky > 0) state.player.jerky--;
        else if (state.player.salt > 0) state.player.salt--;
        foe.state = 'flee'; log(state, 'A crow steals and darts into cloud.');
      } else moveFoeToward(foe, state.player, region, state);
      continue;
    }
    if (foe.kind === 'ibex') {
      const dx = state.player.x - foe.x, dy = state.player.y - foe.y;
      if (foe.intent.startsWith('charges')) {
        const stepX = Math.sign(dx), stepY = Math.sign(dy);
        if (dx === 0 || dy === 0) {
          for (let i = 1; i <= 3; i++) {
            const x = foe.x + stepX * i, y = foe.y + stepY * i;
            if (isBlocked(state, region, x, y)) break;
            if (x === state.player.x && y === state.player.y) { damagePlayer(state, 3, foe.name); break; }
          }
        }
        moveFoeToward(foe, state.player, region, state); foe.intent = 'seeks a line';
      } else {
        foe.intent = (dx === 0 || dy === 0) ? `charges ${dx ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north')}` : 'wanders';
      }
      continue;
    }
    if (foe.kind === 'warden' && state.turn % 2 === 1) { foe.intent = 'holds the ridge'; continue; }
    if (foeDistance(state, foe) <= 1) damagePlayer(state, foe.dmg, foe.name);
    else moveFoeToward(foe, state.player, region, state);
    foe.intent = `bites for ${foe.dmg}`;
  }
}

function rotateWind(state) {
  const directions = ['E', 'S', 'W', 'N'];
  const i = directions.indexOf(state.wind.dir);
  state.wind.dir = state.wind.next;
  state.wind.next = directions[(directions.indexOf(state.wind.dir) + 1) % directions.length];
  state.wind.turnsLeft = state.storm ? 4 : 7;
  log(state, `Wind veers ${WIND_DIRS[state.wind.dir].label}.`);
}
function advanceTurn(state) {
  state.turn++;
  state.wind.turnsLeft--;
  if (state.wind.turnsLeft <= 0) rotateWind(state);
  foeTurn(state);
}

function collectAtPlayer(state) {
  const region = regionOf(state);
  for (let i = region.items.length - 1; i >= 0; i--) {
    const item = region.items[i];
    if (item.x !== state.player.x || item.y !== state.player.y) continue;
    if (['crampons', 'rope', 'lantern'].includes(item.kind)) {
      state.player.gear[item.kind] = true;
      if (!state.gearFound.includes(item.kind)) state.gearFound.push(item.kind);
      log(state, `You take the ${item.label}.`);
    } else if (item.kind === 'salt') { state.player.salt++; log(state, 'You pocket a pinch of salt.'); }
    else if (item.kind === 'jerky') { state.player.jerky++; log(state, 'You find a strip of jerky.'); }
    else if (item.kind === 'bell') { state.player.bells++; log(state, 'A small bell, still warm.'); }
    else if (item.kind === 'relic') { state.player.relic = true; state.quest.done = true; log(state, 'The Listening Shard hums in your hand.'); }
    region.items.splice(i, 1);
  }
  if (state.regionIndex === 1 && tileAt(region, state.player.x, state.player.y) === '!') {
    state.clueKnown = true; log(state, state.clue);
  }
  if (state.quest.kind === 'curse' && state.regionIndex === 8 && tileAt(region, state.player.x, state.player.y) === 'S' && !state.quest.done) {
    // The curse is broken by salt action, never by merely stepping on the shrine.
  }
}

function checkQuest(state) {
  if (!state.quest.done || state.phase !== 'out') return;
  state.phase = 'return';
  changePassForReturn(state);
  log(state, 'The summit answers. Turn home through the storm.');
}

function tryPassage(state, tile) {
  if (tile === '>' && state.regionIndex < 8) {
    state.regionIndex++; state.player.x = state.regions[state.regionIndex].entry.x; state.player.y = state.regions[state.regionIndex].entry.y;
    log(state, `You cross into ${regionOf(state).name}.`); collectAtPlayer(state); return true;
  }
  if (tile === '<' && state.regionIndex > 0) {
    const previous = state.regions[state.regionIndex - 1];
    state.regionIndex--; state.player.x = previous.exit.x; state.player.y = previous.exit.y;
    log(state, `You descend into ${regionOf(state).name}.`); collectAtPlayer(state); return true;
  }
  if (tile === 'h' && state.phase === 'return') { state.phase = 'won'; log(state, 'Home. The wind has spent its vote.'); return true; }
  return false;
}

export function move(state, dx, dy) {
  if (state.phase === 'dead' || state.phase === 'won' || Math.abs(dx) + Math.abs(dy) !== 1) return false;
  const region = regionOf(state), x = state.player.x + dx, y = state.player.y + dy;
  const tile = tileAt(region, x, y);
  if (isBlocked(state, region, x, y)) { log(state, tile === 'I' ? 'Blue ice bars the pass.' : tile === 'O' ? 'The chasm needs a rope.' : 'Stone denies the step.'); return false; }
  const foe = livingFoes(region).find(f => f.x === x && f.y === y);
  if (foe) { return strike(state, foe, dx, dy); }
  state.player.x = x; state.player.y = y; state.steps++;
  if (tile === '*' && state.player.breath > 0) { state.player.breath--; log(state, 'Deep snow steals a breath.'); }
  if (tile === ':') for (const f of livingFoes(region)) if (foeDistance(state, f) <= 5 && f.state === 'sleep') { f.state = 'hunt'; log(state, 'Scree clatters. Something wakes.'); }
  if (tile === '~' && !state.player.gear.crampons) {
    const wind = WIND_DIRS[state.wind.dir], sx = Math.sign(wind.x), sy = Math.sign(wind.y);
    const slideX = x + sx, slideY = y + sy;
    if (!isBlocked(state, region, slideX, slideY) && !livingFoes(region).some(f => f.x === slideX && f.y === slideY)) {
      state.player.x = slideX; state.player.y = slideY; log(state, `Ice slides you ${wind.label}.`);
    }
  }
  collectAtPlayer(state);
  if (tryPassage(state, tileAt(region, state.player.x, state.player.y))) { /* passage handled */ }
  checkQuest(state);
  advanceTurn(state);
  return true;
}

function strike(state, foe, dx, dy) {
  if (state.player.breath <= 0) { log(state, 'No breath to strike.'); return false; }
  state.player.breath--;
  const damage = Math.max(1, 3 + windBonus(state, dx, dy));
  foe.hp -= damage;
  log(state, `You strike ${foe.name} for ${damage}.`);
  if (foe.hp <= 0) {
    state.kills++; foe.state = 'flee'; log(state, `${foe.name} falls quiet.`);
    if (foe.kind === 'hollowback') state.quest.done = true;
  } else if (foe.kind === 'hollowback' && foe.hp <= 2) {
    foe.state = 'flee'; state.quest.done = true; log(state, 'The Hollowback flees into the white.');
  }
  checkQuest(state); advanceTurn(state); return true;
}

export function act(state, action) {
  if (state.phase === 'dead' || state.phase === 'won') return false;
  const foe = nearestFoe(state);
  if (action === 'strike') {
    if (!foe || foeDistance(state, foe) > 1) return false;
    const dx = Math.sign(foe.x - state.player.x), dy = Math.sign(foe.y - state.player.y);
    return strike(state, foe, dx, dy);
  }
  if (action === 'brace') { bracedPlayers.add(state); state.player.breath = Math.min(state.player.maxBreath, state.player.breath + 2); log(state, 'You brace; the next blow softens.'); }
  else if (action === 'salt') {
    const target = livingFoes(regionOf(state)).filter(f => foeDistance(state, f) <= 3).sort((a, b) => foeDistance(state, a) - foeDistance(state, b))[0];
    if (state.player.salt < 1) return false;
    const region = regionOf(state);
    if (state.quest.kind === 'curse' && state.regionIndex === 8) {
      let shrine = null;
      for (let y = 0; y < H && !shrine; y++) for (let x = 0; x < W; x++) if (tileAt(region, x, y) === 'S' && distance(state.player, { x, y }) <= 1) { shrine = { x, y }; break; }
      if (shrine) { state.player.salt--; state.quest.done = true; log(state, 'Salt hisses; the wind-curse breaks.'); checkQuest(state); advanceTurn(state); return true; }
    }
    if (!target) return false;
    state.player.salt--; target.state = 'blind'; target.blindTurns = 3; log(state, `Salt blinds ${target.name}.`);
  } else if (action === 'bell') {
    if (state.player.bells < 1) return false;
    state.player.bells--; state.wind.dir = state.wind.next;
    const dirs = ['E', 'S', 'W', 'N']; state.wind.next = dirs[(dirs.indexOf(state.wind.dir) + 1) % 4]; state.wind.turnsLeft = state.storm ? 4 : 7;
    for (const f of livingFoes(regionOf(state))) if ((f.kind === 'crow' || f.kind === 'wolf') && foeDistance(state, f) <= 4) { f.state = 'flee'; log(state, `${f.name} scatters from the bell.`); }
    log(state, `The bell pulls wind ${WIND_DIRS[state.wind.dir].label}.`);
  } else if (action === 'eat') {
    if (state.player.jerky < 1 || state.player.hp >= state.player.maxHp) return false;
    state.player.jerky--; state.player.hp = Math.min(state.player.maxHp, state.player.hp + 4); log(state, 'Jerky and salt warm your blood.');
  } else if (action === 'wait') { state.player.breath = Math.min(state.player.maxBreath, state.player.breath + 2); log(state, 'You rest; the ridge exhales.'); }
  else return false;
  advanceTurn(state);
  return true;
}

function adjacentTarget(state) {
  return livingFoes(regionOf(state)).filter(f => foeDistance(state, f) <= 1).sort((a, b) => foeDistance(state, a) - foeDistance(state, b))[0] || null;
}
function short(text, max) { return text.length <= max ? text : text.slice(0, max - 1) + '…'; }

export function fightOptions(state) {
  const foe = adjacentTarget(state) || nearestFoe(state);
  const p = state.player, wind = WIND_DIRS[state.wind.dir], next = WIND_DIRS[state.wind.next];
  if (!foe) return [
    { key: 'F', label: 'NO FOE IN REACH', detail: 'the trail is yours — for now', cost: 'free', ok: false },
    { key: 'B', label: 'BRACE & BREATHE', detail: `+2 breath (now ${p.breath}/${p.maxBreath})`, cost: '1 turn of weather', ok: true },
    { key: 'X', label: 'KEEP THE SALT', detail: `${p.salt} pinches — the shrine may want one`, cost: 'nothing', ok: false },
    { key: 'G', label: `BELL: WIND ${next.arrow}`, detail: `veer it now instead of in ${state.wind.turnsLeft}`, cost: `1 of ${p.bells} bells`, ok: p.bells > 0 },
  ];
  const dx = Math.sign(foe.x - p.x), dy = Math.sign(foe.y - p.y);
  const bonus = windBonus(state, dx, dy), damage = Math.max(1, 3 + bonus);
  const adjacent = foeDistance(state, foe) <= 1, kills = damage >= foe.hp;
  const soon = state.wind.turnsLeft <= 2;
  return [
    { key: 'F',
      label: `STRIKE ${bonus > 0 ? 'DOWNWIND ' + wind.arrow : bonus < 0 ? 'UPWIND ' + wind.arrow : 'ACROSS THE WIND'}`,
      detail: !adjacent ? `${foe.name} is ${foeDistance(state, foe)} tiles off — close first`
        : kills ? `${damage} dmg kills the ${foe.name} before it bites`
        : `${damage} dmg, it lives on ${foe.hp - damage} and ${foeIntent(state, foe)}`,
      cost: p.breath ? `1 breath (of ${p.breath})${kills ? '' : ` + ${foe.dmg} HP back`}` : 'NO BREATH LEFT',
      ok: adjacent && p.breath > 0 },
    { key: 'B', label: 'BRACE & BREATHE',
      detail: soon ? `+2 breath, half damage — wind veers ${next.arrow} in ${state.wind.turnsLeft}`
        : `+2 breath, halve the ${foe.dmg}-HP bite`,
      cost: 'it keeps the initiative', ok: true },
    { key: 'X', label: 'SALT IN ITS EYES',
      detail: !p.salt ? 'the pouch is empty' : foeDistance(state, foe) <= 3 ? `blind 3 turns: walk past, or finish it` : 'out of throwing range (3)',
      cost: !p.salt ? 'none left' : state.quest.kind === 'curse' && !state.quest.done ? `1 of ${p.salt} salt — shrine needs one` : `1 of ${p.salt} salt`,
      ok: p.salt > 0 && foeDistance(state, foe) <= 3 },
    { key: 'G', label: `BELL: VEER WIND ${next.arrow}`,
      detail: !p.bells ? 'no bell left to ring' : bonus < 0 ? `turn an upwind fight around, scatter wolves` : `spend your good wind to scatter it`,
      cost: `1 of ${p.bells} bells`, ok: p.bells > 0 },
  ];
}
