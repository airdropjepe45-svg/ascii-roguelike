/** Shared map dimensions and authored content for the mountain route. */
export const W = 30;
export const H = 15;

export const REGION_DEFS = [
  { name: 'Pinewake Trailhead', subtitle: 'The last warm roof', palette: { rock: '#39433d', snow: '#d9e2d4', accent: '#d69c62', sky: '#82968b' } },
  { name: 'Raven Mile', subtitle: 'Black wings mark the gusts', palette: { rock: '#3d4247', snow: '#dce4e8', accent: '#b88454', sky: '#8799a8' } },
  { name: 'Blueglass Shelf', subtitle: 'A cave keeps the old light', palette: { rock: '#344957', snow: '#dcebf0', accent: '#80bdca', sky: '#8caab7' } },
  { name: 'The Listening Firs', subtitle: 'Branches lean before the wind', palette: { rock: '#34443f', snow: '#dce5dc', accent: '#a5bd86', sky: '#91a69a' } },
  { name: 'Crampon Stair', subtitle: 'Iron teeth meet blue ice', palette: { rock: '#46525c', snow: '#e3edf0', accent: '#c08f65', sky: '#a1b5c4' } },
  { name: 'Scree of Bells', subtitle: 'Every stone tells on you', palette: { rock: '#524b48', snow: '#e6e1dc', accent: '#d5ad68', sky: '#a5a1a0' } },
  { name: 'The Rope Throat', subtitle: 'A black cut in the ridge', palette: { rock: '#383c48', snow: '#d8e0e8', accent: '#c58c6b', sky: '#8895a8' } },
  { name: 'Whiteout Basin', subtitle: 'The weather forgets your tracks', palette: { rock: '#56616a', snow: '#edf2f0', accent: '#a4c5ca', sky: '#a9bac3' } },
  { name: 'Callstone Crown', subtitle: 'The mountain answers in breath', palette: { rock: '#4a4651', snow: '#eee8e5', accent: '#d7a76f', sky: '#a69baa' } },
];

export const FOE_DEFS = {
  wolf: { glyph: 'w', name: 'grey wolf', hp: 4, dmg: 2 },
  ibex: { glyph: 'i', name: 'ice ibex', hp: 5, dmg: 3 },
  crow: { glyph: 'c', name: 'thieving crow', hp: 2, dmg: 0 },
  warden: { glyph: 'W', name: 'ridge warden', hp: 7, dmg: 3 },
  hollowback: { glyph: 'H', name: 'Hollowback', hp: 12, dmg: 4 },
};

export const GEAR_DEFS = {
  crampons: { glyph: 'C', label: 'crampons' },
  rope: { glyph: 'R', label: 'climbing rope' },
  lantern: { glyph: 'L', label: 'blue lantern' },
};

export const QUEST_DEFS = [
  { kind: 'relic', title: 'Carry the Listening Shard', goal: 'take the shard from Callstone Crown' },
  { kind: 'curse', title: 'Quiet the Wind-Curse', goal: 'break the shrine at Callstone Crown' },
  { kind: 'beast', title: 'Drive Out the Hollowback', goal: 'defeat or drive off the Hollowback' },
];

export const WIND_DIRS = {
  E: { x: 1, y: 0, label: 'east', arrow: '→' },
  S: { x: 0, y: 1, label: 'south', arrow: '↓' },
  W: { x: -1, y: 0, label: 'west', arrow: '←' },
  N: { x: 0, y: -1, label: 'north', arrow: '↑' },
};

export const TILE_INFO = {
  '#': { name: 'rock wall', blocked: true }, '^': { name: 'peak', blocked: true },
  T: { name: 'pine', blocked: true }, '.': { name: 'path', blocked: false },
  '*': { name: 'deep snow', blocked: false }, '~': { name: 'ice', blocked: false },
  ':': { name: 'scree', blocked: false }, '=': { name: 'bridge', blocked: false },
  '!': { name: 'clue cairn', blocked: false }, '>': { name: 'east pass', blocked: false },
  '<': { name: 'west pass', blocked: false }, I: { name: 'icefall gate', blocked: true },
  O: { name: 'chasm', blocked: true }, D: { name: 'cave floor', blocked: false },
  R: { name: 'avalanche rubble', blocked: true }, S: { name: 'shrine', blocked: false },
  h: { name: 'trailhead', blocked: false },
};
