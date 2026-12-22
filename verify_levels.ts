import { LEVELS } from './src/levels/levels';
import { LevelManager } from './src/managers/LevelManager';
import { PhysicsEngine } from './src/engine/PhysicsEngine';
import { CollisionManager } from './src/engine/CollisionManager';
import { BALL_RADIUS, BallBody, FIXED_DT, PLACEMENT_MAX_DIST, PLACEMENT_MIN_DIST } from './src/types/game';

const lm = new LevelManager();
const engine = new PhysicsEngine();
const cm = new CollisionManager();

function testShot(lvl: any, strikerX: number, strikerZ: number, angleDeg: number, power: number): boolean {
  const obstacles = lm.buildCollidersForLevel(lvl);
  if (!cm.isPlacementValid(strikerX, strikerZ, lvl.ballStart.x, lvl.ballStart.z, obstacles, PLACEMENT_MIN_DIST - 0.01, PLACEMENT_MAX_DIST)) {
    return false;
  }
  const impulse = engine.computeShotImpulse(
    strikerX,
    strikerZ,
    (angleDeg * Math.PI) / 180,
    lvl.ballStart.x,
    lvl.ballStart.z,
    power
  );
  if (!impulse.hit) return false;
  const blockers = lm.buildGoalBlockersForLevel(lvl);
  const ball: BallBody = {
    x: lvl.ballStart.x,
    y: BALL_RADIUS,
    z: lvl.ballStart.z,
    vx: impulse.vx,
    vy: impulse.hopVy,
    vz: impulse.vz,
    spinY: impulse.spinY,
  };
  const events: any[] = [];
  for (let s = 0; s < Math.floor(6.5 / FIXED_DT); s++) {
    const res = engine.stepFixed(ball, obstacles, FIXED_DT, lvl.sideRails, false, events, blockers, lvl.wind);
    if (res.scored) return true;
    if (res.outOfBounds) break;
    if (ball.vx * ball.vx + ball.vz * ball.vz < 0.01 && Math.abs(ball.vy) < 0.05 && ball.y <= BALL_RADIUS + 0.01) break;
  }
  return false;
}

for (const lvl of LEVELS) {
  const v = lvl.verifiedShot;
  if (testShot(lvl, v.strikerX, v.strikerZ, v.angleDeg, v.power)) continue;

  let found: any = null;
  const bx = lvl.ballStart.x;
  const bz = lvl.ballStart.z;
  const dists = [0.60, 0.72, 1.0, 1.32];
  const offXs = [0, -0.25, 0.25, -0.45, 0.45];
  const angles = [0, -8, 8, -16, 16, -24, 24, -32, 32, -40, 40, -48, 48, -56, 56, -4, 4, -12, 12, -20, 20, -28, 28];
  const powers = [0.66, 0.74, 0.82, 0.90, 0.58, 0.96, 0.50];

  outer: for (const d of dists) {
    for (const ox of offXs) {
      const sx = Number((bx + ox).toFixed(2));
      const sz = Number((bz + d).toFixed(2));
      for (const p of powers) {
        for (const a of angles) {
          if (testShot(lvl, sx, sz, a, p)) {
            found = { strikerX: sx, strikerZ: sz, angleDeg: a, power: p };
            break outer;
          }
        }
      }
    }
  }
  console.log(`Level ${lvl.id} (${lvl.title}) [${lvl.goalBlocker}]:`, found ?? 'NOT FOUND');
}
