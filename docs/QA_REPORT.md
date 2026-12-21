# Paper Strike 3D — QA & Verification Report

## 1. Automated Physics Solvability Verification (15 / 15 Levels)

Every level in `/src/levels/levels.ts` was verified programmatically against `CollisionManager.isPlacementValid()` and `TrajectoryPredictor.predict()` (which executes `PhysicsEngine.stepFixed()` at 120 Hz):

| Level | Title | Category | Placement Valid | Outcome | Loft |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 01 | First Strike | Straight Shot | Pass | Goal | 0% |
| 02 | Corner Pocket | Angled Shot | Pass | Goal | 38% |
| 03 | Over the Wall | Free Kick | Pass | Goal | 0% |
| 04 | Banana Curl | Left / Right Curve | Pass | Goal | 92% |
| 05 | Keeper's Blind Spot | Goalkeeper | Pass | Goal | 0% |
| 06 | Cushion Bank | Wall Rebound | Pass | Goal | 0% |
| 07 | Needle Thread | Narrow Gap | Pass | Goal | 0% |
| 08 | Angled Board | Deflection Bank | Pass | Goal | 18% |
| 09 | Post & Curl | Curl + Post | Pass | Goal | 0% |
| 10 | Twin Ricochet | Multi-Rebound | Pass | Goal | 0% |
| 11 | Fortress Siege | Power & Spin | Pass | Goal | 92% |
| 12 | Championship Final | Grand Finale | Pass | Goal | 0% |
| 13 | Chip Over the Wall | Lofted Chip | Pass | Goal | 97% |
| 14 | Lob the Keeper | Aerial Lob | Pass | Goal | 97% |
| 15 | Crossbar Precision | Aerial Finale | Pass | Goal | 97% |

## 2. Core Mechanics Checklist

- **Physical Card Contact & Whiff Detection**: Swept cardstock front-edge vs ball sphere check verified; placing too far (`1.85` units) or angled too wide (`72°`) triggers a realistic snap whiff (`outcome: 'whiff'`) without moving the ball.
- **Two-Part Folded Paper Cards**: Separate **Front Chest** (crest, kit emblem, sponsor print) and **Back** (player name & bold squad number) cardstock panels joined at a top crease hinge with forward snap-lunge animation.
- **Clear Striker & 3-Reposition Budget**: **Clear** button removes the active card back to placement mode while preserving `hasUsedInitialPlacement` and the max 3-reposition limit (blocked when `repositionsLeft === 0`).
- **Distance-Driven 3D Loft & Crossbar Physics**: Placing flush next to the ball (`0.56–1.28`) produces up to `100%` lofted chip trajectory clearing `0.88`-tall cards cleanly; `98%` full-power close chips trigger `"Shot flew over the crossbar."` while calibrated power dips beneath `GOAL_HEIGHT = 1.24`.
- **Anti-Tunneling**: Fixed 120 Hz timestep handles max-power (`24.5 u/s`) shots against narrow `0.28`-unit rebound boards, defenders, goalposts, and the 3D crossbar without pass-through.

## 3. Build & Type Verification

- `npm run lint` (`tsc --noEmit`): Passed with zero errors.
- `npm run build` (`vite build`): Production bundle compiled cleanly with zero errors.
