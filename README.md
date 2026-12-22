# Paper Strike 3D

A 3D tabletop paper football puzzle game built with **Three.js**, **TypeScript**, **React**, and **Tailwind CSS**.

## Gameplay

- **Rotate & Observe**: Drag anywhere on the table to orbit 360°, scroll or pinch to zoom, or switch camera presets (`Default`, `Low`, `Top`, `Side`).
- **Place Your Striker (Distance-Based Loft)**: Click inside the placement ring around the ball to position your folded V-tent paper striker. Placing close to the ball (`0.56–1.28`) produces a **3D lofted chip** over walls and keepers; placing farther back (`≥ 1.28`) drives a flat ground shot.
- **Angle & Curve**: Adjust the striker card's angle to slice across the ball and generate left or right Magnus spin.
- **Compress & Release**: Press and hold **Hold to Shoot** (or hold directly on the striker card) to flatten the hinged paper tent and charge power, then release to strike.
- **Challenge vs. Practice**: Complete 73 handcrafted puzzles using 1 free placement + 3 repositions in Challenge Mode, or switch to Practice Mode for unlimited attempts and a live 3D trajectory arc preview.

## Project Structure

- `/src/types/game.ts` — Shared dimensions, constants, and TypeScript contracts
- `/src/engine/` — Independent `PhysicsEngine`, `CollisionManager`, and `TrajectoryPredictor`
- `/src/levels/levels.ts` — 73 data-driven puzzle levels (including dedicated aerial chip & lob stages)
- `/src/managers/` — `LevelManager`, `GameStateManager`, `LocalStorageManager`, `AudioManager`
- `/src/controllers/` — `GameController`, `CameraController`, `PaperPlayerController`, `BallController`, `ShotController`
- `/src/assets/` — Procedural 3D models and CanvasTexture generators
- `/src/components/UIManager.tsx` — Minimalist HUD, level selector, and controls dock
- `/docs/` — `ARCHITECTURE.md`, `PHYSICS_ENGINE.md`, `QA_REPORT.md`

## Run & Build

```bash
npm install
npm run dev      # Start development server on port 3000
npm run lint     # Type-check with TypeScript (tsc --noEmit)
npm run build    # Build production bundle into dist/
npx tsx verify_levels.ts  # Simulate each level’s stored shot
```

The level verifier prints a level only when its stored shot fails. An empty run means every stored shot scored. See the [QA report](docs/QA_REPORT.md) for the latest results.

## Online matches

Run the client and the room server together with `npm run build` followed by `npm run online`. Open `http://127.0.0.1:4175/?online` to choose a campaign map and create a room. For remote play, expose this production server through HTTPS with WebSocket support. The invite uses the same host as the creator’s browser.

Players join by name and press **Ready**. The server validates each shot and sends the same recording to its viewers. Reloading the same tab restores the seat. Rooms live in memory and expire after an hour with everyone disconnected or when the server restarts.

| Mode | Rules |
| --- | --- |
| Shot Duel | Two players alternate five shots each on the selected map. Equal scores finish as a draw. |
| Penalty Shootout | On a symmetric pitch the attacker locks a shot and the defender locks a keeper position in secret. After five pairs, a tie goes to paired sudden death. |
| Build the Wall | The defender places and locks three paper cards in the marked zone. The attacker gets two shots at the same wall. Each player designs two walls. |
| Knockout Cup | Eight players have up to three shots per 30-second round. One player drops out each round. Players tied for last get one target shot on an open goal, repeated for any remaining tie. Eliminated players can follow a finalist. |

Campaign levels **71–73** introduce a desk fan and a paper ribbon. The breeze affects airborne balls in live play, Practice predictions and online replays. Run `npx tsx --test server/match.test.ts` to check wind, defense and tournament rules.
