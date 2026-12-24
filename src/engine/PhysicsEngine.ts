import {
  AIR_DRAG,
  BALL_RADIUS,
  BallBody,
  CARD_HALF_W,
  CardCollider,
  FIXED_DT,
  GRAVITY,
  GoalBlockerPanel,
  GoalTargetDef,
  MAGNUS_COEFF,
  MAX_SHOT_SPEED,
  MAX_SPIN,
  MIN_SHOT_SPEED,
  PITCH_WIDTH,
  PhysicsEvent,
  ROLLING_FRICTION,
  SPIN_DECAY,
  ShotTechnique,
  TARGET_GOAL_Z,
  WindState,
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
      technique: ShotTechnique;
      dipSpin: number;
      knucklePhase: number;
    }
  | {
      hit: false;
      reason: string;
      loftRatio: number;
    };

export class PhysicsEngine {
  private readonly collisionManager = new CollisionManager();
  private accumulator = 0;
  private flightTime = 0;
  private hitTargetsThisShot = new Set<string>();

  resetAccumulator() {
    this.accumulator = 0;
    this.flightTime = 0;
    this.hitTargetsThisShot.clear();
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
    powerRatio: number,
    technique: ShotTechnique = 'standard'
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

    let finalVx = dirX * horizSpeed;
    let finalVz = dirZ * horizSpeed;
    let finalHopVy = hopVy;
    let finalSpinY = spinY;
    let dipSpin = 0;
    let knucklePhase = 0;

    if (technique === 'topspin') {
      // Topspin Dip: adds climb lift + strong downward Magnus dip
      finalHopVy = Math.max(hopVy + 1.15, 2.35 + clampedPower * 1.45);
      finalVx *= 0.98;
      finalVz *= 0.98;
      finalSpinY *= 0.6;
      dipSpin = 4.6 + clampedPower * 4.2;
    } else if (technique === 'knuckle') {
      // Knuckleball: high straight velocity, minimal side spin, deterministic mid-air flutter
      finalVx *= 1.04;
      finalVz *= 1.04;
      finalSpinY *= 0.14;
      knucklePhase = strikerX * 1.7 + strikerZ * 0.9 + clampedPower * 4.3;
    }

    return {
      hit: true,
      vx: finalVx,
      vz: finalVz,
      spinY: finalSpinY,
      hopVy: finalHopVy,
      loftRatio,
      technique,
      dipSpin,
      knucklePhase,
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
    wind?: WindState,
    wetTurf = false,
    goalTargets: GoalTargetDef[] = [],
    motionStartTime = 0,
    keeperDiveSpeed = 0,
    dualGoal = false,
    activeKickerCollider: CardCollider | null = null
  ): {
    isMoving: boolean;
    scored: boolean;
    scoredGoalSide?: 'north' | 'south';
    outOfBounds: boolean;
    missReason?: string;
    events: PhysicsEvent[];
  } {
    const clampedDt = Math.min(dt, 0.05);
    this.accumulator += clampedDt;

    const events: PhysicsEvent[] = [];
    let scored = false;
    let scoredGoalSide: 'north' | 'south' | undefined;
    let outOfBounds = false;
    let missReason: string | undefined;

    while (this.accumulator >= FIXED_DT) {
      this.accumulator -= FIXED_DT;
      this.flightTime += FIXED_DT;
      const res = this.stepFixed(
        ball,
        obstacles,
        FIXED_DT,
        sideRails,
        goalAlreadyScored || scored,
        events,
        goalBlockers,
        wind,
        wetTurf,
        this.flightTime,
        goalTargets,
        this.hitTargetsThisShot,
        motionStartTime + this.flightTime,
        keeperDiveSpeed,
        dualGoal,
        activeKickerCollider
      );
      if (res.scored) {
        scored = true;
        if (res.scoredGoalSide) scoredGoalSide = res.scoredGoalSide;
      }
      if (res.outOfBounds) {
        outOfBounds = true;
        if (res.missReason) missReason = res.missReason;
      }
    }

    const speedSq = ball.vx * ball.vx + ball.vz * ball.vz;
    const isMoving =
      speedSq > 0.022 ||
      Math.abs(ball.vy) > 0.05 ||
      ball.y > BALL_RADIUS + 0.015;

    if (!isMoving) {
      ball.vx = 0;
      ball.vz = 0;
      ball.vy = 0;
      ball.y = BALL_RADIUS;
      ball.spinY = 0;
    }

    return { isMoving, scored, scoredGoalSide, outOfBounds, missReason, events };
  }

  stepFixed(
    ball: BallBody,
    obstacles: CardCollider[],
    dt: number,
    sideRails: boolean,
    goalAlreadyScored: boolean,
    events: PhysicsEvent[],
    goalBlockers: GoalBlockerPanel[] = [],
    wind?: WindState,
    wetTurf = false,
    flightTime = 0,
    goalTargets: GoalTargetDef[] = [],
    hitTargetIds?: Set<string>,
    motionTime = 0,
    keeperDiveSpeed = 0,
    dualGoal = false,
    activeKickerCollider: CardCollider | null = null
  ): {
    scored: boolean;
    scoredGoalSide?: 'north' | 'south';
    outOfBounds: boolean;
    missReason?: string;
  } {
    const isAirborne = ball.y > BALL_RADIUS + 0.015;

    // Wind gust aerodynamic force: lightweight paper ball curves mid-air;
    // once grounded on turf, grass friction dominates so the ball settles cleanly.
    if (
      isAirborne &&
      wind &&
      (Math.abs(wind.x) > 0.01 || Math.abs(wind.z) > 0.01)
    ) {
      const gustWave =
        1 + wind.gustStrength * 0.42 * Math.sin(flightTime * 4.4 + wind.gustPhase);
      const altBoost =
        1 + Math.min(0.65, Math.max(0, ball.y - BALL_RADIUS) * 0.65);
      const factor = gustWave * altBoost;
      ball.vx += wind.x * factor * dt;
      ball.vz += wind.z * factor * dt;

      // Crosswind slightly induces curved spin on lightweight ball
      const spd = Math.hypot(ball.vx, ball.vz);
      if (spd > 1.2) {
        const cross = (wind.x * -ball.vz + wind.z * ball.vx) / spd;
        ball.spinY = Math.max(
          -MAX_SPIN,
          Math.min(MAX_SPIN, ball.spinY + cross * 0.24 * dt)
        );
      }
    }

    // Magnus curve lateral acceleration perpendicular to velocity: (-vz, vx)
    const speed = Math.hypot(ball.vx, ball.vz);
    if (speed > 0.35 && Math.abs(ball.spinY) > 0.01) {
      const curveScale = MAGNUS_COEFF * ball.spinY;
      const ax = (-ball.vz / speed) * curveScale * speed * 0.45;
      const az = (ball.vx / speed) * curveScale * speed * 0.45;
      ball.vx += ax * dt;
      ball.vz += az * dt;
    }

    // Shot Technique aerodynamics: Topspin Dip & Knuckleball Flutter
    if (isAirborne && ball.technique === 'topspin' && (ball.dipSpin ?? 0) > 0.05) {
      ball.vy -= (ball.dipSpin ?? 0) * 1.05 * dt;
      ball.dipSpin = (ball.dipSpin ?? 0) * Math.exp(-0.5 * dt);
    } else if (isAirborne && ball.technique === 'knuckle' && speed > 4.0) {
      const kp = ball.knucklePhase ?? 0;
      const latWave = Math.sin(flightTime * 11.5 + kp) * 4.6;
      const vertWave = Math.cos(flightTime * 14.2 + kp * 1.3) * 2.5;
      ball.vx += (-ball.vz / speed) * latWave * dt;
      ball.vz += (ball.vx / speed) * latWave * dt;
      ball.vy += vertWave * dt;
    }

    // Integrate 3D position
    ball.x += ball.vx * dt;
    ball.z += ball.vz * dt;

    // Airborne vs ground drag (wet turf skids slightly further)
    const dragRate = isAirborne
      ? AIR_DRAG
      : ROLLING_FRICTION * (wetTurf ? 0.82 : 1.0);
    const linearDrag = Math.exp(-dragRate * dt);
    ball.vx *= linearDrag;
    ball.vz *= linearDrag;
    ball.spinY *= Math.exp(-(isAirborne ? SPIN_DECAY * 0.45 : SPIN_DECAY) * dt);

    // Subtle Coulomb turf rolling resistance at low speeds so grounded balls come to rest crisply
    if (!isAirborne) {
      const postSpeed = Math.hypot(ball.vx, ball.vz);
      if (postSpeed > 0 && postSpeed < 1.35) {
        const decel = (wetTurf ? 0.34 : 0.58) * dt;
        const nextSpeed = Math.max(0, postSpeed - decel);
        const scale = nextSpeed / postSpeed;
        ball.vx *= scale;
        ball.vz *= scale;
      }
    }

    // Parabolic gravity & pitch turf bounce
    if (isAirborne || ball.vy !== 0) {
      ball.vy -= GRAVITY * dt;
      ball.y += ball.vy * dt;
      if (ball.y <= BALL_RADIUS) {
        ball.y = BALL_RADIUS;
        if (Math.abs(ball.vy) > 0.85) {
          ball.vy = -ball.vy * (wetTurf ? 0.45 : 0.52);
          // Turf impact dampens horizontal speed slightly
          ball.vx *= wetTurf ? 0.96 : 0.94;
          ball.vz *= wetTurf ? 0.96 : 0.94;
        } else {
          ball.vy = 0;
        }
      }
    }

    // Update obstacle card patrol motion, reactive keeper dive, and spring wobble
    for (let i = 0; i < obstacles.length; i++) {
      const c = obstacles[i];
      if (c.motion) {
        const phase = c.motion.phase ?? 0;
        c.x = c.baseX + Math.sin(motionTime * c.motion.speed + phase) * c.motion.range;
      }

      const northThreat =
        c.role === 'keeper' &&
        c.baseZ < 0 &&
        keeperDiveSpeed > 0 &&
        !goalAlreadyScored &&
        ball.vz < -2.2 &&
        ball.z < TARGET_GOAL_Z + 8.5 &&
        ball.z > TARGET_GOAL_Z - 0.15;
      const southThreat =
        dualGoal &&
        c.role === 'keeper' &&
        c.baseZ > 0 &&
        keeperDiveSpeed > 0 &&
        !goalAlreadyScored &&
        ball.vz > 2.2 &&
        ball.z > -TARGET_GOAL_Z - 8.5 &&
        ball.z < -TARGET_GOAL_Z + 0.15;

      if (northThreat || southThreat) {
        const baseForDive = c.motion ? c.x : c.baseX;
        const desiredX = Math.max(-1.42, Math.min(1.42, ball.x));
        const delta = desiredX - (baseForDive + c.diveX);
        const stepDive = Math.sign(delta) * Math.min(Math.abs(delta), keeperDiveSpeed * dt);
        c.diveX = Math.max(-0.85, Math.min(0.85, c.diveX + stepDive));
        c.x = Math.max(-1.55, Math.min(1.55, baseForDive + c.diveX));
        c.tiltZ = Math.max(-0.34, Math.min(0.34, -Math.sign(stepDive || c.diveX) * 0.22));
      } else if (c.motion) {
        const patrolMaxX = PITCH_WIDTH / 2 - 0.55;
        c.x = Math.max(-patrolMaxX, Math.min(patrolMaxX, c.x));
      }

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

    const liveKickerCollider =
      activeKickerCollider && flightTime >= 0.05 ? activeKickerCollider : null;

    return this.collisionManager.resolveStep(
      ball,
      obstacles,
      sideRails,
      goalAlreadyScored,
      events,
      goalBlockers,
      goalTargets,
      hitTargetIds,
      dualGoal,
      liveKickerCollider
    );
  }
}
