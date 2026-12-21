# Paper Strike 3D — Physics Engine Specification

## 1. Fixed Timestep & Anti-Tunneling

The simulation runs inside `PhysicsEngine.stepFrame(dt)` using an accumulator stepping at **`FIXED_DT = 1 / 120` seconds (120 Hz)**. Even at `MAX_SHOT_SPEED = 24.5 u/s`, the ball advances at most `~0.20` units per substep (`< BALL_RADIUS = 0.235`), preventing high-speed shots from tunneling through thin obstacle cards, angled rebound boards, or goalposts.

## 2. Swept Cardstock Front-Edge Contact, Loft & Spin

Unlike arcade teleportation, shots are computed from the physical forward sweep of the folded paper card's front lip (`[-CARD_HALF_W, +CARD_HALF_W]` along `snapDir = (-sin(cardAngle), -cos(cardAngle))`) when compressed and released:

1. **Swept Contact Test (Whiff Detection)**:
   Project the ball center into the striker's local frame `(localRight, localFwd)`. As the paper tent flattens and lunges forward by `maxSweep = 0.84 + 0.56 * p`, we find the closest point on the swept rectangle `[-CARD_HALF_W, CARD_HALF_W] × [0.12, maxSweep]`.
   - If `localFwd <= 0.05` or `edgeDist >= BALL_RADIUS`, the card **whiffs** without touching the ball (`"Striker placed too far — card snapped short of the ball."` or `"Card angled too wide and missed the ball."`).
2. **Distance-Driven Loft (`loftRatio`)**:
   `loftRatio = clamp((LOFT_CUTOFF_DIST - dist) / (LOFT_CUTOFF_DIST - PLACEMENT_MIN_DIST), 0, 1)` where `PLACEMENT_MIN_DIST = 0.56` and `LOFT_CUTOFF_DIST = 1.28`.
   - `dist = 0.56` -> `100%` High Chip (sloped front flap wedges under the ball's lower hemisphere); `dist >= 1.28` -> `0%` Ground Drive.
3. **Contact Efficiency, Speed & Direction**:
   Corner grazes or extreme tip reaches scale momentum transfer via `efficiency ∈ [0.72, 1.0]`.
   `baseSpeed = (MIN_SHOT_SPEED + p * (MAX_SHOT_SPEED - MIN_SHOT_SPEED)) * efficiency`, `horizSpeed = baseSpeed * (1 - 0.17 * loftRatio)`, `hopVy = loftRatio * (3.3 + 4.35 * p) * efficiency`.
   Launch direction blends the swept contact normal `(worldNx, worldNz)` (`0.65`) with center-to-center `toBall` (`0.35`).
4. **Spin (`spinY`)**: Off-center contact `lateralNorm = clamp(localRight / max(0.42, dist), -1, 1)` generates tangential Magnus spin:
   `spinY = clamp(lateralNorm * 2.25 * MAX_SPIN * (0.45 + 0.55 * p), -MAX_SPIN, +MAX_SPIN)`
   - Negative `spinY` curves **left**; positive `spinY` curves **right**.

## 3. 3D Parabolic Flight, Magnus Curve & Drag

At each fixed substep `dt`:
- **Magnus Lateral Acceleration**: Perpendicular to normalized velocity `(vx / speed, vz / speed)`:
  `a_lat = MAGNUS_COEFF * spinY * speed * 0.45` applied along `(-vz / speed, vx / speed)`.
- **Airborne vs. Ground Drag**: Airborne (`ball.y > BALL_RADIUS + 0.015`) uses low `AIR_DRAG = 0.26` and slower spin decay (`0.45 * SPIN_DECAY`); ground roll uses `ROLLING_FRICTION = 1.05` and `SPIN_DECAY = 0.72`.
- **Gravity & Turf Bounce**: `ball.vy -= GRAVITY * dt` (`GRAVITY = 15.5`). Upon contacting the turf (`ball.y <= BALL_RADIUS`), vertical restitution is `0.52` (with `0.94` horizontal speed retention).

## 4. 3D Height-Aware Rotated OBB Collision

Every defender (`CARD_HEIGHT = 0.88`), goalkeeper (`0.88`), and rebound board (`BOARD_HEIGHT = 0.58`) uses a rotated 3D **Oriented Bounding Box (OBB)** defined by `(x, z, angle, halfW, halfD, height)`:
1. **Height Clearance**: If `ball.y - BALL_RADIUS >= card.height`, the airborne ball cleanly clears the card's top fold with zero collision.
2. Otherwise, transform ball center `(ball.x - card.x, ball.z - card.z)` into the card's local frame by rotating `-card.angle`, find the closest clamped point and outward normal, separate overlap, reflect velocity with `restitution` (`0.80` cards / `0.90` boards), update tangential spin, and inject a spring wobble (`tiltVelX`, `tiltVelZ`).

## 5. Goal, 3D Crossbar & Over-Bar Detection

- **Vertical Goalposts & Horizontal Crossbar**: Circular colliders at `(±GOAL_WIDTH / 2, TARGET_GOAL_Z)` (`restitution = 0.85`, active below `GOAL_HEIGHT + POST_RADIUS`) plus a 3D `(z, y)` crossbar cylinder at `(z = TARGET_GOAL_Z, y = GOAL_HEIGHT = 1.24)` (`restitution = 0.84`).
- **Goal Validated**: Triggered strictly when the ball enters the goal mouth (`|x| < GOAL_WIDTH / 2 - POST_RADIUS`), passes **under** the crossbar (`ball.y < GOAL_HEIGHT - POST_RADIUS * 0.4`), and crosses the goal line (`ball.z <= TARGET_GOAL_Z - BALL_RADIUS`). Side, back, and roof net damping (`0.22–0.28`) catches the ball inside the pocket.
- **Over-Crossbar & Out-of-Bounds**: Crossing `TARGET_GOAL_Z` above `GOAL_HEIGHT` flags `"Shot flew over the crossbar."`; levels with `sideRails: true` bounce below rail height (`0.35`) and detect sailing over high rails.

## 6. Practice Mode Parity

`TrajectoryPredictor.predict()` clones obstacle colliders and executes `PhysicsEngine.stepFixed()` directly. Predicted 3D spherical arc paths and rebound rings match live 3D simulation trajectories 1:1.
