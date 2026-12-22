# Paper Strike 3D — QA & Verification Report

## Stored shots

All 73 built-in levels scored with their stored `verifiedShot` in the physics simulation. The verifier checked striker placement and contact, then advanced the ball at 120 Hz with the level’s colliders, side rails, goal blockers and per-level wind.

The update corrected the shots for levels 3, 5, 6, 8, 10, 12, 19, 20, 21, 23, 24, 25, 47, 48, 51, 53, 58, 61, and 62. The final run of `npx tsx verify_levels.ts` printed no levels, so no shot required a fallback search.

## Previously checked mechanics

- **Physical Card Contact & Whiff Detection**: Swept cardstock front-edge vs ball sphere check verified; placing too far (`1.85` units) or angled too wide (`72°`) triggers a realistic snap whiff (`outcome: 'whiff'`) without moving the ball.
- **Two-Part Folded Paper Cards**: Separate **Front Chest** (crest, kit emblem, sponsor print) and **Back** (player name & bold squad number) cardstock panels joined at a top crease hinge with forward snap-lunge animation.
- **Clear Striker & 3-Reposition Budget**: **Clear** button removes the active card back to placement mode while preserving `hasUsedInitialPlacement` and the max 3-reposition limit (blocked when `repositionsLeft === 0`).
- **Distance-Driven 3D Loft & Crossbar Physics**: Placing flush next to the ball (`0.56–1.28`) produces up to `100%` lofted chip trajectory clearing `0.88`-tall cards cleanly; `98%` full-power close chips trigger `"Shot flew over the crossbar."` while calibrated power dips beneath `GOAL_HEIGHT = 1.24`.
- **Anti-Tunneling**: Fixed 120 Hz timestep handles max-power (`24.5 u/s`) shots against narrow `0.28`-unit rebound boards, defenders, goalposts, and the 3D crossbar without pass-through.

## Build and type checks

- `npm run lint` (`tsc --noEmit`): Passed with zero errors.
- `npm run build` (`vite build`): Passed with zero warnings.

## Multiplayer and wind

- The automated match tests cover secret lock order, keeper saves, paired sudden death, wall placement bounds, four fixed wall layouts, late and duplicate Cup shots, target tie-breaks and elimination through round seven. The wind regression compares opposite winds on chips and ground shots, and checks a Practice trajectory sample against the replay.
- Two independent browser sessions played all eight wall-mode shots and reloaded between shots. The penalty test used the public room link and compared replay frames on both clients. The original Shot Duel still completed ten alternating turns.
- Eight independent WebSocket clients completed a seven-round Cup on the real 30-second clock, including a three-way tie, a reconnect and spectator playback. A separate phone-sized browser session verified the Cup controls, reload, spectator selector and opening a wind map from the gallery.
