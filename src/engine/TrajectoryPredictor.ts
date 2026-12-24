import {
  BALL_RADIUS,
  BallBody,
  CardCollider,
  FIXED_DT,
  GoalBlockerPanel,
  GoalTargetDef,
  PhysicsEvent,
  ShotTechnique,
  TrajectoryResult,
  Vec2,
  Vec3,
  WindState,
} from '../types/game';
import { PhysicsEngine } from './PhysicsEngine';

export class TrajectoryPredictor {
  private readonly engine = new PhysicsEngine();

  /**
   * Simulates the exact shot using the shared PhysicsEngine so Practice Mode
   * dotted 3D preview and rebound markers match live shots 1:1.
   */
  predict(
    strikerX: number,
    strikerZ: number,
    cardAngle: number,
    ballStart: Vec2,
    powerRatio: number,
    obstacles: CardCollider[],
    sideRails: boolean,
    maxSeconds = 5.5,
    goalBlockers: GoalBlockerPanel[] = [],
    wind?: WindState,
    wetTurf = false,
    technique: ShotTechnique = 'standard',
    goalTargets: GoalTargetDef[] = [],
    motionStartTime = 0,
    keeperDiveSpeed = 0,
    dualGoal = false,
    activeKickerCollider: CardCollider | null = null
  ): TrajectoryResult {
    const impulse = this.engine.computeShotImpulse(
      strikerX,
      strikerZ,
      cardAngle,
      ballStart.x,
      ballStart.z,
      powerRatio,
      technique
    );

    if (!impulse.hit) {
      return {
        points: [{ x: ballStart.x, y: BALL_RADIUS, z: ballStart.z }],
        rebounds: [],
        outcome: 'whiff',
        missReason: impulse.reason,
        loftRatio: impulse.loftRatio,
      };
    }

    const ball: BallBody = {
      x: ballStart.x,
      y: BALL_RADIUS,
      z: ballStart.z,
      vx: impulse.vx,
      vy: impulse.hopVy,
      vz: impulse.vz,
      spinY: impulse.spinY,
      technique: impulse.technique,
      dipSpin: impulse.dipSpin,
      knucklePhase: impulse.knucklePhase,
    };

    // Clone obstacle colliders so preview does not mutate live visual wobble state
    const simObstacles: CardCollider[] = obstacles.map((o) => ({
      ...o,
      diveX: o.diveX ?? 0,
      hitFlash: 0,
      tiltX: 0,
      tiltZ: 0,
      tiltVelX: 0,
      tiltVelZ: 0,
    }));
    const simKickerCollider: CardCollider | null = activeKickerCollider
      ? {
          ...activeKickerCollider,
          diveX: 0,
          hitFlash: 0,
          tiltX: 0,
          tiltZ: 0,
          tiltVelX: 0,
          tiltVelZ: 0,
        }
      : null;

    const points: Vec3[] = [{ x: ball.x, y: ball.y, z: ball.z }];
    const rebounds: Vec3[] = [];
    const totalSteps = Math.floor(maxSeconds / FIXED_DT);
    const events: PhysicsEvent[] = [];
    const hitTargets = new Set<string>();

    let outcome: 'goal' | 'out' | 'stopped' = 'stopped';

    for (let step = 0; step < totalSteps; step++) {
      events.length = 0;
      const ft = (step + 1) * FIXED_DT;
      const res = this.engine.stepFixed(
        ball,
        simObstacles,
        FIXED_DT,
        sideRails,
        false,
        events,
        goalBlockers,
        wind,
        wetTurf,
        ft,
        goalTargets,
        hitTargets,
        motionStartTime + ft,
        keeperDiveSpeed,
        dualGoal,
        simKickerCollider
      );

      let pushedThisStep = false;
      for (let e = 0; e < events.length; e++) {
        const ev = events[e];
        if (
          ev.type === 'card_hit' ||
          ev.type === 'teammate_pass' ||
          ev.type === 'post_hit' ||
          ev.type === 'rail_hit' ||
          ev.type === 'blocker_hit'
        ) {
          rebounds.push({ x: ev.x, y: ev.y, z: ev.z });
          if (!pushedThisStep) {
            points.push({ x: ball.x, y: ball.y, z: ball.z });
            pushedThisStep = true;
          }
        }
      }

      if (step % 4 === 0 && !pushedThisStep) {
        points.push({ x: ball.x, y: ball.y, z: ball.z });
      }

      if (res.scored) {
        outcome = 'goal';
        points.push({ x: ball.x, y: ball.y, z: ball.z });
        break;
      }

      if (res.outOfBounds) {
        outcome = 'out';
        points.push({ x: ball.x, y: ball.y, z: ball.z });
        break;
      }

      const speedSq = ball.vx * ball.vx + ball.vz * ball.vz;
      if (
        speedSq <= 0.022 &&
        Math.abs(ball.vy) <= 0.05 &&
        ball.y <= BALL_RADIUS + 0.015
      ) {
        points.push({ x: ball.x, y: ball.y, z: ball.z });
        break;
      }
    }

    return {
      points,
      rebounds,
      outcome,
      loftRatio: impulse.loftRatio,
    };
  }
}
