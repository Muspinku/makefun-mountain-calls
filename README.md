# When the Mountain Calls — ASCII Roguelike

![competition](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)
![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Muspinku/makefun-mountain-calls/rank.svg)
![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Muspinku/makefun-mountain-calls/reward.svg)

An original desktop-browser ASCII roguelike, built for the make.fun bounty [When the Mountain Calls: The ASCII Roguelike](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890).

You are one adventurer, `@`, climbing a seeded mountain pass of nine connected regions. Each seed rolls exactly one quest: recover the Sun-Idol, break the frost curse, or drive out the Ridge Wyrm. A carved waystone tells the one true clue — which region, and which gear. Gear found in the pass opens the way: a lantern thaws frozen gates, a pickaxe breaks ice walls, a bell shatters crystal, a hook swings you over chasms. Every enemy shows its next move a turn ahead, so every ordinary fight is a real decision: fight, step aside, or spend something to turn the ground itself against your foe. Finish the quest and the mountain answers — the pass changes behind you, and you must walk home through the new mountain.

## How to run locally

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

## Controls

- Move: Arrow keys, WASD, or vi keys (h j k l y u b n) — one key, one turn
- Wait: Space or `.`
- Gear: press 1–3, then a direction key when the gear needs one (Space uses it where you stand)
- Inspect a tile: X (or click the tile)
- Help: `?`
- Pause: P
- Start / restart: Enter

## Seed

The default seed is `MOUNTAIN-1`. Type a different seed on the title screen, or open the game with `?seed=YOUR-SEED`. The same seed and the same keys always build the same mountain.

## Screenshots

The four staged scenes live in `shots.json` and are driven by `?shot=<name>&seed=14` in `game/src/shots.js`. Each scene plays the real rules forward from a fresh world with a deterministic autopilot — nothing is hand-placed.

## Notes

- All art is original ASCII; no third-party assets; no network use.
- The world logic in `game/src/world.js` has no browser dependencies and can be exercised headlessly — see `test-headless.mjs` (100-seed connectivity, quest and clue solvability, determinism, and permadeath checks).
