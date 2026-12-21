# Paper Strike 3D

A 3D tabletop paper football puzzle game built with **Three.js**, **TypeScript**, **React**, and **Tailwind CSS**.

## Gameplay

- **Rotate & Observe**: Drag anywhere on the table to orbit 360°, scroll or pinch to zoom, or switch camera presets (`Default`, `Low`, `Top`, `Side`).
- **Place Your Striker (Distance-Based Loft)**: Click inside the placement ring around the ball to position your folded V-tent paper striker. Placing close to the ball (`0.56–1.28`) produces a **3D lofted chip** over walls and keepers; placing farther back (`≥ 1.28`) drives a flat ground shot.
- **Angle & Curve**: Adjust the striker card's angle to slice across the ball and generate left or right Magnus spin.
- **Compress & Release**: Press and hold **Hold to Shoot** (or hold directly on the striker card) to flatten the hinged paper tent and charge power, then release to strike.
- **Challenge vs. Practice**: Complete 15 handcrafted puzzles using 1 free placement + 3 repositions in Challenge Mode, or switch to Practice Mode for unlimited attempts and a live 3D trajectory arc preview.

## Project Structure

- `/src/types/game.ts` — Shared dimensions, constants, and TypeScript contracts
- `/src/engine/` — Independent `PhysicsEngine`, `CollisionManager`, and `TrajectoryPredictor`
- `/src/levels/levels.ts` — 15 data-driven puzzle levels (including dedicated aerial chip & lob stages)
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
```
