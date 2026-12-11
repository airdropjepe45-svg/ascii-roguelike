# When the Mountain Calls — the wind has a vote

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/airdropjepe45-svg/ascii-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/airdropjepe45-svg/ascii-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An entry for [make.fun's ASCII roguelike bounty](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).

One `@`, nine seeded regions, one quest — and a wind that will not sit still.
Most roguelikes price a fight once. Here the same wolf is a different fight
every few turns, because the wind veers on a forecast you can read:

- **Wind** — striking downwind hits +1, upwind −1. Your scent rides the wind:
  wolves down it smell you seven tiles off, three otherwise, so the safe side of a wolf changes.
  Ice slides you downwind unless you wear crampons. A storm bell veers the
  wind *now*, at the cost of the bell.
- **Breath** — strikes and deep snow spend it, bracing restores it. At zero
  breath you cannot strike at all, so a long fight is a budget, not a button.
- **Four honest prices** — every turn the game reads the fight in front of
  you and cards it: strike, brace, salt, bell, each with its real numbers
  computed from wind, breath, ground and pack. None is free, and which one
  is right changes as the forecast runs out.
- **One quest per seed** — recover a relic, break a curse, or drive out the
  Hollowback — with one true clue on a cairn in region 2.
- **Gear gates danger** — crampons for the icefall, a rope for the chasm,
  a lantern for the dark; salt blinds, bells turn weather, jerky is finite.
- **The changed way home** — finish the quest and the storm arrives:
  avalanches bury stretches of your old path (never sealing it), ice spreads,
  wolves come down, and the wind veers faster. Death ends the run and says how.

Wolves hunt by scent, ibex telegraph a charge, crows steal your food and
flee, wardens are slow and heavy. Every region is flood-fill verified
solvable for every seed; the engine ships with tests.

## Controls

Arrows / WASD / hjkl move one turn · **F** strike · **B** brace · **X** salt ·
**G** storm bell · **E** eat · **.** wait · **?** help · **R** new seed.
Clicking a fight card plays it.

## Run it

Static files, no build step and no network: serve `game/`, or run
`node serve.ts` and open http://localhost:8080. `?seed=732` picks a seed.

Original ASCII art and code; no asset packs, no libraries, no fork.
