import {
  AIR_DRAG,
  BALL_RADIUS,
  BallBody,
  CARD_HALF_W,
  CardCollider,
  FIXED_DT,
  GRAVITY,
  GoalBlockerPanel,
  MAGNUS_COEFF,
  MAX_SHOT_SPEED,
  MAX_SPIN,
  MIN_SHOT_SPEED,
  PhysicsEvent,
  ROLLING_FRICTION,
  SPIN_DECAY,
  computeLoftRatioFromDistance,
} from '../types/game';
import { CollisionManager } from './CollisionManager';

export type ShotImpulse =
  | {
      hit: true;
      vx: number;
      vz: number;
      spinY: number;
      hopVy: number;
      loftRatio: number;
    }
  | {
      hit: false;
      reason: string;
      loftRatio: number;
    };

export class PhysicsEngine {
  private readonly collisionManager = new CollisionManager();
  private accumulator = 0;

  resetAccumulator() {
    this.accumulator = 0;
  }

  /**
   * Simulates the physical forward sweep of the paper card's front cardstock edge
   * against the 3D ball sphere. If the card is placed too far away or angled away
   * so its front lip never contacts the ball, returns { hit: false } (whiff).
   */
  computeShotImpulse(
    strikerX: number,
    strikerZ: number,
    cardAngle: number,
    ballX: number,
    ballZ: number,
    powerRatio: number
  ): ShotImpulse {
    const clampedPower = Math.max(0.05, Math.min(1, powerRatio));
    const dx = ballX - strikerX;
    const dz = ballZ - strikerZ;
    const dist = Math.max(0.001, Math.hypot(dx, dz));
    const toBallX = dx / dist;
    const toBallZ = dz / dist;

    // Distance-driven loft (closer = higher chip, farther = flat ground drive)
    const loftRatio = computeLoftRatioFromDistance(dist);

    // Card forward snap axis (angle=0 -> -Z) and lateral right axis
    const snapX = -Math.sin(cardAngle);
    const snapZ = -Math.cos(cardAngle);
    const rightX = Math.cos(cardAngle);
    const rightZ = -Math.sin(cardAngle);

    // Project ball center into striker card's local frame
    const localFwd = dx * snapX + dz * snapZ;
    const localRight = dx * rightX + dz * rightZ;
    const maxSweep = 0.84 + 0.56 * clampedPower;

    if (localFwd <= 0.03) {
      return {
        hit: false,
        reason: 'Card snapped away from the ball — aim toward the ball.',
        loftRatio,
      };
    }

    // Closest point on the swept front striking lip [-CARD_HALF_W, CARD_HALF_W] x [0.08, maxSweep]
    const cx = Math.max(-CARD_HALF_W, Math.min(CARD_HALF_W, localRight));
    const cz = Math.max(0.08, Math.min(maxSweep, localFwd));
    const rx = localRight - cx;
    const rz = localFwd - cz;
    const edgeDist = Math.hypot(rx, rz);

    if (edgeDist >= BALL_RADIUS) {
      return {
        hit: false,
        reason:
          Math.abs(localRight) > CARD_HALF_W + BALL_RADIUS * 0.85
            ? 'Card angled too wide and missed the ball.'
            : 'Striker placed too far — card snapped short of the ball.',
        loftRatio,
      };
    }

    // Physical contact normal in card local space:
    // - Across the flat cardstock lip (|localRight| <= CARD_HALF_W), normal drives straight forward (+snap)
    // - On the outer cardstock corners ("mép giấy"), sphere-vs-corner normal angles smoothly forward-and-outward
    let nxL = 0;
    let nzL = 1;
    if (Math.abs(rx) > 1e-4 && localFwd <= maxSweep) {
      const clampedNx = Math.max(-0.82, Math.min(0.82, (rx / BALL_RADIUS) * 0.86));
      nxL = clampedNx;
      nzL = Math.sqrt(Math.max(0.18, 1 - clampedNx * clampedNx));
    } else if (edgeDist > 1e-4) {
      nxL = rx / edgeDist;
      nzL = rz / edgeDist;
    }

    const worldNx = nxL * rightX + nzL * snapX;
    const worldNz = nxL * rightZ + nzL * snapZ;

    // Grazing paper edges or extreme tip reaches transfer slightly less forward speed
    const cornerOverlap =
      Math.max(0, Math.abs(localRight) - CARD_HALF_W) / BALL_RADIUS;
    const reachRatio = Math.max(
      0,
      (localFwd - (maxSweep - 0.12)) / (0.12 + BALL_RADIUS)
    );
    const efficiency = Math.max(
      0.72,
      1 - 0.18 * cornerOverlap - 0.12 * reachRatio
    );

    const baseSpeed =
      (MIN_SHOT_SPEED + clampedPower * (MAX_SHOT_SPEED - MIN_SHOT_SPEED)) *
      efficiency;
    const horizSpeed = baseSpeed * (1 - 0.17 * loftRatio);
    const hopVy =
      loftRatio > 0.01
        ? loftRatio * (3.3 + 4.35 * clampedPower) * efficiency
        : clampedPower > 0.78
        ? (clampedPower - 0.78) * 2.2
        : 0;

    // Blend edge normal with center line (stronger deflection on outer paper-edge strikes)
    const edgeWeight = Math.min(0.86, 0.65 + cornerOverlap * 0.22);
    let dirX = worldNx * edgeWeight + toBallX * (1 - edgeWeight);
    let dirZ = worldNz * edgeWeight + toBallZ * (1 - edgeWeight);
    const dirLen = Math.hypot(dirX, dirZ);
    if (dirLen < 1e-4) {
      dirX = toBallX;
      dirZ = toBallZ;
    } else {
      dirX /= dirLen;
      dirZ /= dirLen;
    }

    // Off-center impact across face or outer paper edge generates Magnus curve spin
    const baseLateral = localRight / Math.max(0.42, dist);
    const edgeBoost =
      cornerOverlap > 0
        ? Math.sign(localRight) * cornerOverlap * 0.45
        : 0;
    const lateralNorm = Math.max(-1, Math.min(1, baseLateral + edgeBoost));
    const spinY = Math.max(
      -MAX_SPIN,
      Math.min(
        MAX_SPIN,
        lateralNorm * 2.25 * MAX_SPIN * (0.45 + 0.55 * clampedPower)
      )
    );

    return {
      hit: true,
      vx: dirX * horizSpeed,
      vz: dirZ * horizSpeed,
      spinY,
      hopVy,
      loftRatio,
    };
  }

  /**
   * Advances physics with a fixed timestep (120 Hz) to guarantee zero tunneling.
   */
  stepFrame(
    ball: BallBody,
    obstacles: CardCollider[],
    dt: number,
    sideRails: boolean,
    goalAlreadyScored: boolean,
    goalBlockers: GoalBlockerPanel[] = [],
    wind = 0
  ): {
    isMoving: boolean;
    scored: boolean;
    outOfBounds: boolean;
    missReason?: string;
    events: PhysicsEvent[];
  } {
    const clampedDt = Math.min(dt, 0.05);
    this.accumulator += clampedDt;

    const events: PhysicsEvent[] = [];
    let scored = false;
    let outOfBounds = false;
    let missReason: string | undefined;

    while (this.accumulator >= FIXED_DT) {
      this.accumulator -= FIXED_DT;
      const res = this.stepFixed(
        ball,
        obstacles,
        FIXED_DT,
        sideRails,
        goalAlreadyScored || scored,
        events,
        goalBlockers, wind
      );
      if (res.scored) scored = true;
      if (res.outOfBounds) {
        outOfBounds = true;
        if (res.missReason) missReason = res.missReason;
      }
    }

    const speedSq = ball.vx * ball.vx + ball.vz * ball.vz;
    const isMoving =
      speedSq > 0.015 ||
      Math.abs(ball.vy) > 0.05 ||
      ball.y > BALL_RADIUS + 0.015;

    if (!isMoving) {
      ball.vx = 0;
      ball.vz = 0;
      ball.vy = 0;
      ball.y = BALL_RADIUS;
      ball.spinY = 0;
    }

    return { isMoving, scored, outOfBounds, missReason, events };
  }

  stepFixed(
    ball: BallBody,
    obstacles: CardCollider[],
    dt: number,
    sideRails: boolean,
    goalAlreadyScored: boolean,
    events: PhysicsEvent[],
    goalBlockers: GoalBlockerPanel[] = [],
    wind = 0
  ): { scored: boolean; outOfBounds: boolean; missReason?: string } {
    // Magnus curve lateral acceleration perpendicular to velocity: (-vz, vx)
    const speed = Math.hypot(ball.vx, ball.vz);
    if (speed > 0.35 && Math.abs(ball.spinY) > 0.01) {
      const curveScale = MAGNUS_COEFF * ball.spinY;
      const ax = (-ball.vz / speed) * curveScale * speed * 0.45;
      const az = (ball.vx / speed) * curveScale * speed * 0.45;
      ball.vx += ax * dt;
      ball.vz += az * dt;
    }

    ball.vx += wind * Math.min(1, Math.max(0, (ball.y - BALL_RADIUS) / 0.8)) * dt;

    // Integrate 3D position
    ball.x += ball.vx * dt;
    ball.z += ball.vz * dt;

    // Airborne vs ground drag
    const isAirborne = ball.y > BALL_RADIUS + 0.015;
    const dragRate = isAirborne ? AIR_DRAG : ROLLING_FRICTION;
    const linearDrag = Math.exp(-dragRate * dt);
    ball.vx *= linearDrag;
    ball.vz *= linearDrag;
    ball.spinY *= Math.exp(-(isAirborne ? SPIN_DECAY * 0.45 : SPIN_DECAY) * dt);

    // Parabolic gravity & pitch turf bounce
    if (isAirborne || ball.vy !== 0) {
      ball.vy -= GRAVITY * dt;
      ball.y += ball.vy * dt;
      if (ball.y <= BALL_RADIUS) {
        ball.y = BALL_RADIUS;
        if (Math.abs(ball.vy) > 0.85) {
          ball.vy = -ball.vy * 0.52;
          // Turf impact dampens horizontal speed slightly
          ball.vx *= 0.94;
          ball.vz *= 0.94;
        } else {
          ball.vy = 0;
        }
      }
    }

    // Update obstacle card spring wobble
    for (let i = 0; i < obstacles.length; i++) {
      const c = obstacles[i];
      if (
        c.tiltX !== 0 ||
        c.tiltZ !== 0 ||
        c.tiltVelX !== 0 ||
        c.tiltVelZ !== 0
      ) {
        const k = 95;
        const d = 10;
        c.tiltVelX += (-k * c.tiltX - d * c.tiltVelX) * dt;
        c.tiltVelZ += (-k * c.tiltZ - d * c.tiltVelZ) * dt;
        c.tiltX += c.tiltVelX * dt;
        c.tiltZ += c.tiltVelZ * dt;
        if (
          Math.abs(c.tiltX) < 0.001 &&
          Math.abs(c.tiltVelX) < 0.001 &&
          Math.abs(c.tiltZ) < 0.001 &&
          Math.abs(c.tiltVelZ) < 0.001
        ) {
          c.tiltX = 0;
          c.tiltZ = 0;
          c.tiltVelX = 0;
          c.tiltVelZ = 0;
        }
      }
      if (c.hitFlash > 0) {
        c.hitFlash = Math.max(0, c.hitFlash - dt * 3.5);
      }
    }

    return this.collisionManager.resolveStep(
      ball,
      obstacles,
      sideRails,
      goalAlreadyScored,
      events,
      goalBlockers
    );
  }
}
