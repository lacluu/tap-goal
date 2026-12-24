import {
  BALL_RADIUS,
  BallBody,
  CardCollider,
  GOAL_BLOCKER_CORNER_RX,
  GOAL_BLOCKER_CORNER_RY,
  GOAL_DEPTH,
  GOAL_HEIGHT,
  GOAL_WIDTH,
  GoalBlockerPanel,
  GoalTargetDef,
  PITCH_LENGTH,
  PITCH_WIDTH,
  POST_RADIUS,
  PhysicsEvent,
  TARGET_GOAL_Z,
} from '../types/game';

const TARGET_POSTS: ReadonlyArray<{ x: number; z: number }> = [
  { x: -GOAL_WIDTH / 2, z: TARGET_GOAL_Z },
  { x: GOAL_WIDTH / 2, z: TARGET_GOAL_Z },
];

const SOUTH_GOAL_Z = PITCH_LENGTH / 2;
const SOUTH_POSTS: ReadonlyArray<{ x: number; z: number }> = [
  { x: -GOAL_WIDTH / 2, z: SOUTH_GOAL_Z },
  { x: GOAL_WIDTH / 2, z: SOUTH_GOAL_Z },
];

const BLOCKER_Z = TARGET_GOAL_Z + 0.02;
const BLOCKER_HALF_D = 0.032;

export class CollisionManager {
  /**
   * Resolves ball vs 3D height-aware rotated OBB cardstock colliders, goal-mouth blocker
   * panels, goalposts, 3D crossbar, net pocket (including roof net), side rails, and OOB.
   */
  resolveStep(
    ball: BallBody,
    obstacles: CardCollider[],
    sideRails: boolean,
    goalAlreadyScored: boolean,
    events: PhysicsEvent[],
    goalBlockers: GoalBlockerPanel[] = [],
    goalTargets: GoalTargetDef[] = [],
    hitTargetIds?: Set<string>,
    dualGoal = false,
    extraObstacle: CardCollider | null = null
  ): {
    scored: boolean;
    scoredGoalSide?: 'north' | 'south';
    outOfBounds: boolean;
    missReason?: string;
  } {
    let scored = false;
    let scoredGoalSide: 'north' | 'south' | undefined;
    let outOfBounds = false;
    let missReason: string | undefined;

    // 1. Rotated 3D OBB card colliders (skipped cleanly if ball clears card height!)
    for (let i = 0; i < obstacles.length; i++) {
      this.resolveCardCollision(ball, obstacles[i], events);
    }
    if (extraObstacle) {
      this.resolveCardCollision(ball, extraObstacle, events);
    }

    // 1b. 3D Goal-Mouth Blocker Panels (supports solid panels & curved quarter-ellipse corner cutouts)
    if (goalBlockers.length > 0 && !goalAlreadyScored) {
      for (let i = 0; i < goalBlockers.length; i++) {
        const p = goalBlockers[i];
        const cz = Math.max(
          BLOCKER_Z - BLOCKER_HALF_D,
          Math.min(BLOCKER_Z + BLOCKER_HALF_D, ball.z)
        );
        const dz = ball.z - cz;

        if (p.shape === 'corners' && p.openCorners && p.openCorners.length > 0) {
          // Check if ball center lies inside or near one of the open corner quarter-ellipses
          const rx = GOAL_BLOCKER_CORNER_RX;
          const ry = GOAL_BLOCKER_CORNER_RY;
          let handledInsideCutout = false;

          for (let c = 0; c < p.openCorners.length; c++) {
            const corner = p.openCorners[c];
            const cornerX = corner === 'tl' || corner === 'bl' ? p.minX : p.maxX;
            const cornerY = corner === 'tl' || corner === 'tr' ? p.maxY : p.minY;
            const ex = (ball.x - cornerX) / rx;
            const ey = (ball.y - cornerY) / ry;
            const rNorm = Math.hypot(ex, ey);

            if (rNorm < 1.0) {
              // Ball center is inside this open quarter-ellipse cutout:
              // find closest point on the curved ellipse rim and bounce only if sphere clips it
              let t = Math.atan2(ey, ex);
              for (let iter = 0; iter < 3; iter++) {
                const ct = Math.cos(t);
                const st = Math.sin(t);
                const px = cornerX + rx * ct;
                const py = cornerY + ry * st;
                const dxE = px - ball.x;
                const dyE = py - ball.y;
                const dpx = -rx * st;
                const dpy = ry * ct;
                const f = dxE * dpx + dyE * dpy;
                const df = dpx * dpx + dpy * dpy - (dxE * rx * ct + dyE * ry * st);
                if (Math.abs(df) > 1e-6) t -= f / df;
              }
              const rimX = cornerX + rx * Math.cos(t);
              const rimY = cornerY + ry * Math.sin(t);
              const rdx = ball.x - rimX;
              const rdy = ball.y - rimY;
              const rimDistSq = rdx * rdx + rdy * rdy + dz * dz;

              if (rimDistSq < BALL_RADIUS * BALL_RADIUS) {
                const dist = Math.sqrt(Math.max(1e-8, rimDistSq));
                const nx = rdx / dist;
                const ny = rdy / dist;
                const nz = dz / dist;
                const pen = BALL_RADIUS - dist;

                ball.x += nx * pen;
                ball.y = Math.max(BALL_RADIUS, ball.y + ny * pen);
                ball.z += nz * pen;

                const vn = ball.vx * nx + ball.vy * ny + ball.vz * nz;
                if (vn < 0) {
                  const impactSpeed = Math.abs(vn);
                  const rest = 0.78;
                  ball.vx -= (1 + rest) * vn * nx;
                  ball.vy -= (1 + rest) * vn * ny;
                  ball.vz -= (1 + rest) * vn * nz;
                  events.push({
                    type: 'blocker_hit',
                    x: ball.x,
                    y: ball.y,
                    z: ball.z,
                    speed: impactSpeed,
                  });
                }
              }
              handledInsideCutout = true;
              break;
            }
          }

          if (handledInsideCutout) {
            continue;
          }
        }

        // Solid board slab collision
        const cx = Math.max(p.minX, Math.min(p.maxX, ball.x));
        const cy = Math.max(p.minY, Math.min(p.maxY, ball.y));
        const dx = ball.x - cx;
        const dy = ball.y - cy;
        const distSq = dx * dx + dy * dy + dz * dz;

        if (distSq < BALL_RADIUS * BALL_RADIUS) {
          let nx = 0;
          let ny = 0;
          let nz = 1;
          let pen = 0;

          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            nx = dx / dist;
            ny = dy / dist;
            nz = dz / dist;
            pen = BALL_RADIUS - dist;
          } else {
            nz = ball.z >= BLOCKER_Z ? 1 : -1;
            pen = BLOCKER_RADIUS_FALLBACK(BALL_RADIUS);
          }

          ball.x += nx * pen;
          ball.y = Math.max(BALL_RADIUS, ball.y + ny * pen);
          ball.z += nz * pen;

          const vn = ball.vx * nx + ball.vy * ny + ball.vz * nz;
          if (vn < 0) {
            const impactSpeed = Math.abs(vn);
            const rest = 0.78;
            ball.vx -= (1 + rest) * vn * nx;
            ball.vy -= (1 + rest) * vn * ny;
            ball.vz -= (1 + rest) * vn * nz;
            events.push({
              type: 'blocker_hit',
              x: ball.x,
              y: ball.y,
              z: ball.z,
              speed: impactSpeed,
            });
          }
        }
      }
    }

    // 2. Vertical Goalpost collisions (North Goal -Z, and South Goal +Z in dualGoal mode)
    const postMinDist = BALL_RADIUS + POST_RADIUS;
    if (ball.y - BALL_RADIUS < GOAL_HEIGHT + POST_RADIUS) {
      const postSets = dualGoal ? [...TARGET_POSTS, ...SOUTH_POSTS] : TARGET_POSTS;
      for (let i = 0; i < postSets.length; i++) {
        const post = postSets[i];
        const dx = ball.x - post.x;
        const dz = ball.z - post.z;
        const distSq = dx * dx + dz * dz;
        if (distSq > 0 && distSq < postMinDist * postMinDist) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const nz = dz / dist;
          ball.x += nx * (postMinDist - dist);
          ball.z += nz * (postMinDist - dist);

          const vn = ball.vx * nx + ball.vz * nz;
          if (vn < 0) {
            const impactSpeed = Math.abs(vn);
            ball.vx -= (1 + 0.85) * vn * nx;
            ball.vz -= (1 + 0.85) * vn * nz;
            events.push({
              type: 'post_hit',
              x: post.x,
              y: ball.y,
              z: post.z,
              speed: impactSpeed,
            });
          }
        }
      }
    }

    // 3. 3D Horizontal Crossbar collision at North Goal (-Z) and South Goal (+Z)
    if (Math.abs(ball.x) <= GOAL_WIDTH / 2 + BALL_RADIUS) {
      const crossbarZs = dualGoal ? [TARGET_GOAL_Z, SOUTH_GOAL_Z] : [TARGET_GOAL_Z];
      for (let cbi = 0; cbi < crossbarZs.length; cbi++) {
        const cbZ = crossbarZs[cbi];
        const dz = ball.z - cbZ;
        const dy = ball.y - GOAL_HEIGHT;
        const distSq = dz * dz + dy * dy;
        if (distSq > 0 && distSq < postMinDist * postMinDist) {
          const dist = Math.sqrt(distSq);
          const nz = dz / dist;
          const ny = dy / dist;
          ball.z += nz * (postMinDist - dist);
          ball.y += ny * (postMinDist - dist);

          const vn = ball.vz * nz + ball.vy * ny;
          if (vn < 0) {
            const impactSpeed = Math.abs(vn);
            ball.vz -= (1 + 0.84) * vn * nz;
            ball.vy -= (1 + 0.84) * vn * ny;
            events.push({
              type: 'post_hit',
              x: ball.x,
              y: GOAL_HEIGHT,
              z: cbZ,
              speed: impactSpeed,
            });
          }
        }
      }
    }

    // 3b. Bonus Goal Target Rings near the goal mouth plane
    if (goalTargets.length > 0 && !goalAlreadyScored) {
      const targetPlaneZ = TARGET_GOAL_Z - 0.1;
      if (Math.abs(ball.z - targetPlaneZ) <= BALL_RADIUS + 0.32) {
        for (let tIdx = 0; tIdx < goalTargets.length; tIdx++) {
          const tgt = goalTargets[tIdx];
          if (hitTargetIds?.has(tgt.id)) continue;
          const distXY = Math.hypot(ball.x - tgt.x, ball.y - tgt.y);
          if (distXY <= tgt.radius + BALL_RADIUS * 0.58) {
            hitTargetIds?.add(tgt.id);
            events.push({
              type: 'target_hit',
              x: tgt.x,
              y: tgt.y,
              z: targetPlaneZ,
              speed: Math.hypot(ball.vx, ball.vy, ball.vz),
              obstacleId: tgt.id,
              bonusPoints: tgt.bonusPoints,
            });
          }
        }
      }
    }

    // 4. Goal Line, Net Pocket (including roof net), & Over-Crossbar / Out-of-Bounds
    const halfW = PITCH_WIDTH / 2;
    const halfL = PITCH_LENGTH / 2;
    const goalHalfW = GOAL_WIDTH / 2;
    const inGoalMouthX = Math.abs(ball.x) < goalHalfW - POST_RADIUS;
    const underCrossbar = ball.y < GOAL_HEIGHT - POST_RADIUS * 0.4;

    if (ball.z < TARGET_GOAL_Z && inGoalMouthX) {
      if (underCrossbar || goalAlreadyScored) {
        if (!goalAlreadyScored && ball.z <= TARGET_GOAL_Z - BALL_RADIUS) {
          scored = true;
          scoredGoalSide = 'north';
          events.push({
            type: 'goal',
            x: ball.x,
            y: ball.y,
            z: ball.z,
            speed: Math.hypot(ball.vx, ball.vy, ball.vz),
          });
        }

        const netBackZ = TARGET_GOAL_Z - GOAL_DEPTH + BALL_RADIUS;
        if (ball.z < netBackZ) {
          ball.z = netBackZ;
          ball.vz = Math.abs(ball.vz) * 0.22;
          ball.vx *= 0.5;
          ball.spinY *= 0.3;
        }
        if (ball.x - BALL_RADIUS < -goalHalfW + POST_RADIUS) {
          ball.x = -goalHalfW + POST_RADIUS + BALL_RADIUS;
          ball.vx = Math.abs(ball.vx) * 0.28;
        } else if (ball.x + BALL_RADIUS > goalHalfW - POST_RADIUS) {
          ball.x = goalHalfW - POST_RADIUS - BALL_RADIUS;
          ball.vx = -Math.abs(ball.vx) * 0.28;
        }
        if (ball.y + BALL_RADIUS > GOAL_HEIGHT) {
          ball.y = GOAL_HEIGHT - BALL_RADIUS;
          ball.vy = -Math.abs(ball.vy) * 0.28;
        }
        return { scored, scoredGoalSide, outOfBounds };
      } else {
        if (ball.z < TARGET_GOAL_Z - BALL_RADIUS * 1.4) {
          outOfBounds = true;
          missReason = 'Shot flew over the crossbar.';
          events.push({
            type: 'out_of_bounds',
            x: ball.x,
            y: ball.y,
            z: ball.z,
            speed: Math.hypot(ball.vx, ball.vy, ball.vz),
            reason: missReason,
          });
        }
        return { scored, scoredGoalSide, outOfBounds, missReason };
      }
    }

    if (dualGoal && ball.z > SOUTH_GOAL_Z && inGoalMouthX) {
      if (underCrossbar || goalAlreadyScored) {
        if (!goalAlreadyScored && ball.z >= SOUTH_GOAL_Z + BALL_RADIUS) {
          scored = true;
          scoredGoalSide = 'south';
          events.push({
            type: 'goal',
            x: ball.x,
            y: ball.y,
            z: ball.z,
            speed: Math.hypot(ball.vx, ball.vy, ball.vz),
          });
        }

        const southBackZ = SOUTH_GOAL_Z + GOAL_DEPTH - BALL_RADIUS;
        if (ball.z > southBackZ) {
          ball.z = southBackZ;
          ball.vz = -Math.abs(ball.vz) * 0.22;
          ball.vx *= 0.5;
          ball.spinY *= 0.3;
        }
        if (ball.x - BALL_RADIUS < -goalHalfW + POST_RADIUS) {
          ball.x = -goalHalfW + POST_RADIUS + BALL_RADIUS;
          ball.vx = Math.abs(ball.vx) * 0.28;
        } else if (ball.x + BALL_RADIUS > goalHalfW - POST_RADIUS) {
          ball.x = goalHalfW - POST_RADIUS - BALL_RADIUS;
          ball.vx = -Math.abs(ball.vx) * 0.28;
        }
        if (ball.y + BALL_RADIUS > GOAL_HEIGHT) {
          ball.y = GOAL_HEIGHT - BALL_RADIUS;
          ball.vy = -Math.abs(ball.vy) * 0.28;
        }
        return { scored, scoredGoalSide, outOfBounds };
      } else {
        if (ball.z > SOUTH_GOAL_Z + BALL_RADIUS * 1.4) {
          outOfBounds = true;
          missReason = 'Shot flew over the crossbar.';
          events.push({
            type: 'out_of_bounds',
            x: ball.x,
            y: ball.y,
            z: ball.z,
            speed: Math.hypot(ball.vx, ball.vy, ball.vz),
            reason: missReason,
          });
        }
        return { scored, scoredGoalSide, outOfBounds, missReason };
      }
    }

    // Side touchlines (x = ±halfW)
    if (sideRails) {
      if (ball.y - BALL_RADIUS < 0.35) {
        if (ball.x - BALL_RADIUS < -halfW) {
          ball.x = -halfW + BALL_RADIUS;
          const speed = Math.abs(ball.vx);
          ball.vx = speed * 0.84;
          events.push({ type: 'rail_hit', x: ball.x, y: ball.y, z: ball.z, speed });
        } else if (ball.x + BALL_RADIUS > halfW) {
          ball.x = halfW - BALL_RADIUS;
          const speed = Math.abs(ball.vx);
          ball.vx = -speed * 0.84;
          events.push({ type: 'rail_hit', x: ball.x, y: ball.y, z: ball.z, speed });
        }
      } else if (ball.x < -halfW - BALL_RADIUS || ball.x > halfW + BALL_RADIUS) {
        outOfBounds = true;
        missReason = 'Ball sailed out over the side rail.';
        events.push({
          type: 'out_of_bounds',
          x: ball.x,
          y: ball.y,
          z: ball.z,
          speed: Math.hypot(ball.vx, ball.vy, ball.vz),
          reason: missReason,
        });
        return { scored, outOfBounds, missReason };
      }
    } else {
      if (ball.x < -halfW - BALL_RADIUS || ball.x > halfW + BALL_RADIUS) {
        outOfBounds = true;
        missReason = 'Ball went out of bounds.';
        events.push({
          type: 'out_of_bounds',
          x: ball.x,
          y: ball.y,
          z: ball.z,
          speed: Math.hypot(ball.vx, ball.vy, ball.vz),
          reason: missReason,
        });
        return { scored, outOfBounds, missReason };
      }
    }

    // Goal-line out-of-bounds outside the goal mouth (z < -halfL or z > +halfL)
    if (!goalAlreadyScored) {
      const hitNorthLine = ball.z < -halfL - BALL_RADIUS && !inGoalMouthX;
      const hitSouthLine = dualGoal
        ? ball.z > halfL + BALL_RADIUS && !inGoalMouthX
        : ball.z > halfL + BALL_RADIUS;
      if (hitNorthLine || hitSouthLine) {
        outOfBounds = true;
        missReason = 'Ball went past the goal line.';
        events.push({
          type: 'out_of_bounds',
          x: ball.x,
          y: ball.y,
          z: ball.z,
          speed: Math.hypot(ball.vx, ball.vy, ball.vz),
          reason: missReason,
        });
      }
    }

    return { scored, scoredGoalSide, outOfBounds, missReason };
  }

  private resolveCardCollision(
    ball: BallBody,
    card: CardCollider,
    events: PhysicsEvent[]
  ) {
    // True 3D height clearance check: airborne ball flies over obstacle cards
    if (ball.y - BALL_RADIUS >= card.height) {
      return;
    }

    const cosA = Math.cos(card.angle);
    const sinA = Math.sin(card.angle);

    const relX = ball.x - card.x;
    const relZ = ball.z - card.z;

    const localX = relX * cosA - relZ * sinA;
    const localZ = relX * sinA + relZ * cosA;

    const clampedX = Math.max(-card.halfW, Math.min(card.halfW, localX));
    const clampedZ = Math.max(-card.halfD, Math.min(card.halfD, localZ));

    const diffX = localX - clampedX;
    const diffZ = localZ - clampedZ;
    const distSq = diffX * diffX + diffZ * diffZ;

    if (distSq < BALL_RADIUS * BALL_RADIUS) {
      let localNx = 0;
      let localNz = 0;
      let pen = 0;

      if (distSq > 1e-8) {
        const dist = Math.sqrt(distSq);
        localNx = diffX / dist;
        localNz = diffZ / dist;
        pen = BALL_RADIUS - dist;
      } else {
        const dxEdge = card.halfW - Math.abs(localX);
        const dzEdge = card.halfD - Math.abs(localZ);
        if (dxEdge < dzEdge) {
          localNx = localX >= 0 ? 1 : -1;
          pen = dxEdge + BALL_RADIUS;
        } else {
          localNz = localZ >= 0 ? 1 : -1;
          pen = dzEdge + BALL_RADIUS;
        }
      }

      const worldNx = localNx * cosA + localNz * sinA;
      const worldNz = -localNx * sinA + localNz * cosA;

      ball.x += worldNx * pen;
      ball.z += worldNz * pen;

      const vn = ball.vx * worldNx + ball.vz * worldNz;
      if (vn < 0) {
        const restitution = card.restitution;
        const impactSpeed = Math.abs(vn);

        const tx = -worldNz;
        const tz = worldNx;
        const vt = ball.vx * tx + ball.vz * tz;

        if (card.role === 'teammate') {
          // 2-touch wall-pass: redirect toward the goal mouth with crisp first-time pass pace
          const prevVx = ball.vx - (1 + restitution) * vn * worldNx;
          const prevVz = ball.vz - (1 + restitution) * vn * worldNz;
          const refSpeed = Math.hypot(prevVx, prevVz);
          const targetAngleX = Math.max(-1.05, Math.min(1.05, ball.x * 0.25));
          const toGoalX = targetAngleX - ball.x;
          const toGoalZ = TARGET_GOAL_Z - 0.5 - ball.z;
          const toGoalLen = Math.max(0.001, Math.hypot(toGoalX, toGoalZ));
          const gx = toGoalX / toGoalLen;
          const gz = toGoalZ / toGoalLen;

          const rx = refSpeed > 0.05 ? prevVx / refSpeed : gx;
          const rz = refSpeed > 0.05 ? prevVz / refSpeed : gz;
          const mixX = rx * 0.42 + gx * 0.58;
          const mixZ = rz * 0.42 + gz * 0.58;
          const mixLen = Math.max(0.001, Math.hypot(mixX, mixZ));
          const passSpeed = Math.min(18.5, Math.max(11.5, refSpeed * 1.12));

          ball.vx = (mixX / mixLen) * passSpeed;
          ball.vz = (mixZ / mixLen) * passSpeed;
          ball.vy = Math.max(ball.vy, 1.15);
          ball.spinY *= 0.45;

          card.hitFlash = Math.min(1, impactSpeed / 8);
          card.tiltVelX -= worldNz * impactSpeed * 0.35;
          card.tiltVelZ += worldNx * impactSpeed * 0.35;

          events.push({
            type: 'teammate_pass',
            x: ball.x,
            y: ball.y,
            z: ball.z,
            speed: passSpeed,
            obstacleId: card.id,
            bonusPoints: 150,
          });
        } else {
          ball.vx -= (1 + restitution) * vn * worldNx;
          ball.vz -= (1 + restitution) * vn * worldNz;

          // Preserve geometric reflection angle cleanly across multi-card bounces
          ball.spinY = Math.max(
            -6.2,
            Math.min(6.2, ball.spinY * 0.85 - vt * 0.018)
          );

          card.hitFlash = Math.min(1, impactSpeed / 10);
          card.tiltVelX -= worldNz * impactSpeed * 0.35;
          card.tiltVelZ += worldNx * impactSpeed * 0.35;

          events.push({
            type: 'card_hit',
            x: ball.x,
            y: ball.y,
            z: ball.z,
            speed: impactSpeed,
            obstacleId: card.id,
          });
        }
      }
    }
  }

  /**
   * Checks if a candidate striker placement overlaps any obstacle card or is outside the pitch.
   */
  isPlacementValid(
    x: number,
    z: number,
    ballX: number,
    ballZ: number,
    obstacles: CardCollider[],
    minDist: number,
    maxDist: number
  ): boolean {
    const distToBall = Math.hypot(x - ballX, z - ballZ);
    if (distToBall < minDist || distToBall > maxDist) return false;

    const halfW = PITCH_WIDTH / 2 - 0.35;
    const halfL = PITCH_LENGTH / 2 - 0.35;
    if (x < -halfW || x > halfW || z < -halfL || z > halfL) return false;

    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      const clearance = Math.max(obs.halfW, obs.halfD) + 0.5;
      if (Math.hypot(x - obs.x, z - obs.z) < clearance) {
        return false;
      }
    }

    return true;
  }
}

function BLOCKER_RADIUS_FALLBACK(radius: number): number {
  return radius + BLOCKER_HALF_D;
}
