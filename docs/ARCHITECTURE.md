# Paper Strike 3D — System Architecture

## Overview

Paper Strike 3D separates **pure deterministic simulation**, **data-driven puzzle levels**, **Three.js 3D rendering/controllers**, and **React HUD presentation** into decoupled modules. No level-specific logic is hardcoded inside the engine or controllers.

## Module Breakdown

### 1. Core Types (`/src/types/game.ts`)
Defines immutable tabletop dimensions (`PITCH_WIDTH`, `PITCH_LENGTH`, `GOAL_WIDTH`, `BALL_RADIUS`), state machine states (`GameState`), level schemas (`LevelData`, `ObstacleCardDef`), physics bodies (`BallBody`, `CardCollider`), and trajectory results (`TrajectoryResult`).

### 2. Independent Physics & Trajectory Layer (`/src/engine/`)
- **`PhysicsEngine.ts`**: Pure TypeScript simulation loop operating at a fixed `120 Hz` timestep (`FIXED_DT = 1/120`). Computes shot velocity, distance-to-loft vertical impulse (`hopVy`), and spin from striker placement, card angle, and power; integrates Magnus curve acceleration, airborne drag vs. rolling friction, parabolic gravity with turf bounce, spin decay, and obstacle card spring wobble. Has zero dependency on Three.js.
- **`CollisionManager.ts`**: Resolves ball vs 3D height-aware rotated Oriented Bounding Box (OBB) cardstock colliders (`CARD_HEIGHT = 0.88`, `BOARD_HEIGHT = 0.58`), vertical goalposts, 3D horizontal crossbar (`GOAL_HEIGHT = 1.24`), rear/roof net pocket damping, optional side rails, out-of-bounds / over-crossbar detection, and placement ring validity (`isPlacementValid`).
- **`TrajectoryPredictor.ts`**: Executes headless 3D rollouts using `PhysicsEngine.stepFixed` returning `Vec3[]` arc points, `rebounds`, `outcome`, and `loftRatio` so Practice Mode 3D arc trajectories and rebound markers match live shots 1:1.

### 3. Level Data & State Managers (`/src/levels/` & `/src/managers/`)
- **`levels.ts`**: Pure declarative catalog of 15 original levels (`First Strike` through `Crossbar Precision`, including dedicated aerial chip/lob stages 13–15), each storing ball position, obstacle/keeper/board definitions, side-rail flags, hint copy, and a physics-verified `verifiedShot`.
- **`LevelManager.ts`**: Loads levels and constructs 3D `CardCollider[]` instances without hardcoding level rules.
- **`GameStateManager.ts`**: Observable finite state machine managing `PLACING`, `AIMING`, `CHARGING`, `SIMULATING`, `GOAL`, `FAILED`, and `LEVEL_COMPLETE`, tracking live `loftRatio`, and enforcing 1 free placement + 3 Challenge Mode repositions (unlimited in Practice Mode).
- **`LocalStorageManager.ts`**: Persists unlocked level progression, 1–3 star ratings, best reposition counts, and audio mute preference.
- **`AudioManager.ts`**: 100% procedural Web Audio API synthesizer for card placement, cardstock snap, obstacle clack, goalpost clang, miss cue, and goal fanfare.

### 4. 3D Rendering & Input Controllers (`/src/controllers/` & `/src/assets/`)
- **`textures.ts` & `models.ts`**: Procedural `CanvasTexture` generators (carpet, printed pitch mat, jersey cards, rebound boards, ball, goal net) and composite 3D `THREE.Group` models, including the **hinged deformable inverted-V paper card** whose top crease drops and bottom edges splay outward under charge compression.
- **`CameraController.ts`**: Wraps Three.js `OrbitControls` for 360° orbit, zoom, polar tilt limits, damped camera presets (`default`, `low`, `top`, `side`), and screen-to-pitch raycasting.
- **`PaperPlayerController.ts`**: Controls striker placement, angle orientation, hold-compression deformation, snap-release spring animation, and obstacle card wobble synchronization.
- **`BallController.ts`**: Synchronizes 3D ball coordinates, rolling rotation, and vertical hop shadow scaling.
- **`ShotController.ts`**: Manages hold-to-charge timing and converts striker state into `BallBody` launch impulses.
- **`GameController.ts`**: Coordinates scene setup (`RoomEnvironment`, 3-point lighting, software-WebGL `afterDraw` pacing), pointer disambiguation (orbit drag vs placement click vs hold-on-card charge), trajectory preview instances, confetti particles, and cleanup.

### 5. UI Layer (`/src/components/UIManager.tsx` & `/src/App.tsx`)
Minimalist HUD prioritizing the full-viewport 3D tabletop: top level/reposition header, collapsible bottom controls dock (camera views, card angle slider/buttons, power meter, hold-to-shoot CTA), level select grid, and win/fail modals.
