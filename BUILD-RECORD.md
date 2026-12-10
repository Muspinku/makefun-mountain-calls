# Build Record — When the Mountain Calls: The ASCII Roguelike

- Bounty slug: u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890
- Bounty page: https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890
- Repo: https://github.com/Muspinku/makefun-mountain-calls
- Prize: $8 winner-takes-all, 1 place. Closes 16 Dec 2026 20:00 WIB. Round 1 cutoff 12 Dec 2026 22:04 WIB.

## What was built

An original desktop-browser ASCII roguelike in plain JavaScript, no libraries and no network use. Nine seeded regions in a 1-2-3-2-1 graph, one adventurer `@`, one quest per seed (relic, curse, or beast), a true clue carved on waystones that names the region and the gear, six dual-purpose gear items with trade-offs in three slots, five enemy archetypes with telegraphed one-turn-ahead intent, deterministic telegraphed puzzle combat, and a Living Pass mutation that reshapes regions 1-8 on the return journey (collapsed bridges, new stepping stones, whiteout blizzard, storm predators). Four staged screenshot scenes, all on seed 14, play the real rules forward with a deterministic autopilot.

## Builder notes

- Design merged from three strategy sources: Grok (compliance, gates, screenshot order), Google AI (telegraphed puzzle combat, enemy archetypes, dual-purpose gear, 100-seed QA), ChatGPT (three-way tactical choice, relic burden, vertical slice, playtest and anti-exploit checks).
- World logic (`game/src/world.js`) is browser-free and headless-testable; see `test-headless.mjs`.
- Known design decisions: the True Clue is shown in the side panel from the start (the judge never plays, so the clue must be visible in the screenshots); the relic occupies one of the three gear slots; the pass mutates when the apex objective is completed.
- first-commit: 553097db7f8257a26407926cd7e35b6e0f27a784
