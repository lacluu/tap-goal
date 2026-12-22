import { PhysicsEngine } from './PhysicsEngine';
import { LevelManager } from '../managers/LevelManager';
import {
  BALL_RADIUS,
  FIXED_DT,
  TARGET_GOAL_Z,
  type BallBody,
  type LevelData,
  type PhysicsEvent,
  type ReplayFrame,
  type ReplayRecording,
  type ShotSetupParams,
} from '../types/game';

const levelManager = new LevelManager();

export function simulateShotToRecording(
  level: LevelData,
  setup: ShotSetupParams,
): ReplayRecording {
  const engine = new PhysicsEngine();
  const angleRad = (setup.angleDeg * Math.PI) / 180;
  const impulse = engine.computeShotImpulse(
    setup.strikerX,
    setup.strikerZ,
    angleRad,
    level.ballStart.x,
    level.ballStart.z,
    setup.power,
  );

  const simObstacles = levelManager.buildCollidersForLevel(level);
  const blockers = levelManager.buildGoalBlockersForLevel(level);

  const ball: BallBody = impulse.hit
    ? {
        x: level.ballStart.x,
        y: BALL_RADIUS,
        z: level.ballStart.z,
        vx: impulse.vx,
        vy: impulse.hopVy,
        vz: impulse.vz,
        spinY: impulse.spinY,
      }
    : {
        x: level.ballStart.x,
        y: BALL_RADIUS,
        z: level.ballStart.z,
        vx: 0,
        vy: 0,
        vz: 0,
        spinY: 0,
      };

  const frames: ReplayFrame[] = [];
  const allEvents: PhysicsEvent[] = [];
  const stepEvents: PhysicsEvent[] = [];

  let ballRx = 0;
  let ballRy = 0;
  let ballRz = 0;
  let snapTilt = 0.26 + setup.power * 0.28;
  let snapTiltVel = -4.6 - setup.power * 4.8;
  let snapLunge = 0.22 + setup.power * 0.38;
  let snapLungeVel = -1.8 - setup.power * 2.4;
  let netShake = 0;
  let scored = false;
  let goalCrossing: ReplayRecording['goalCrossing'];
  let outOfBounds = false;
  let outcomeLabel = impulse.hit
    ? 'Shot stopped short of the goal.'
    : impulse.reason;
  let postGoalSteps = 0;
  let settleSteps = 0;

  const maxSteps = Math.floor(6.5 / FIXED_DT);
  for (let s = 0; s < maxSteps; s++) {
    const t = (s + 1) * FIXED_DT;

    if (impulse.hit) {
      stepEvents.length = 0;
      const prevX = ball.x,
        prevY = ball.y,
        prevZ = ball.z;
      const res = engine.stepFixed(
        ball,
        simObstacles,
        FIXED_DT,
        level.sideRails,
        scored,
        stepEvents,
        blockers,
        level.wind,
      );
      if (prevZ >= TARGET_GOAL_Z && ball.z < TARGET_GOAL_Z) {
        const t = (TARGET_GOAL_Z - prevZ) / (ball.z - prevZ);
        goalCrossing = {
          x: prevX + t * (ball.x - prevX),
          y: prevY + t * (ball.y - prevY),
        };
      }
      if (stepEvents.length > 0) {
        allEvents.push(...stepEvents);
      }
      if (res.scored && !scored) {
        scored = true;
        netShake = 1.0;
        outcomeLabel = 'GOAL!';
      }
      if (res.outOfBounds && !scored) {
        outOfBounds = true;
        outcomeLabel = res.missReason ?? 'Ball went out of bounds.';
      }
    }

    ballRx += (ball.vz * FIXED_DT) / BALL_RADIUS;
    ballRz -= (ball.vx * FIXED_DT) / BALL_RADIUS;
    ballRy += ball.spinY * FIXED_DT * 2.2;

    snapTiltVel += (-120 * snapTilt - 11.5 * snapTiltVel) * FIXED_DT;
    snapTilt += snapTiltVel * FIXED_DT;
    snapLungeVel += (-95 * snapLunge - 14 * snapLungeVel) * FIXED_DT;
    snapLunge += snapLungeVel * FIXED_DT;
    netShake *= Math.exp(-5.5 * FIXED_DT);

    if (s % 2 === 0) {
      frames.push({
        t,
        ballX: ball.x,
        ballY: ball.y,
        ballZ: ball.z,
        ballRx,
        ballRy,
        ballRz,
        strikerX: setup.strikerX,
        strikerZ: setup.strikerZ,
        strikerAngle: angleRad,
        strikerVisible: true,
        strikerCompression: 0,
        strikerTilt: snapTilt,
        strikerLunge: Math.max(-0.08, snapLunge),
        netShake,
        obstacleTilts: simObstacles.map((c) => ({
          tiltX: c.tiltX,
          tiltZ: c.tiltZ,
        })),
      });
    }

    if (!impulse.hit && t >= 0.48) break;
    if (scored) {
      postGoalSteps++;
      if (postGoalSteps >= Math.floor(1.35 / FIXED_DT)) break;
    } else if (outOfBounds) {
      break;
    } else if (impulse.hit) {
      const speedSq = ball.vx * ball.vx + ball.vz * ball.vz;
      if (
        speedSq < 0.015 &&
        Math.abs(ball.vy) < 0.05 &&
        ball.y <= BALL_RADIUS + 0.015
      ) {
        settleSteps++;
        if (settleSteps >= Math.floor(0.35 / FIXED_DT)) break;
      } else {
        settleSteps = 0;
      }
    }
  }

  const reboundsCount = allEvents.filter(
    (ev) =>
      ev.type === 'card_hit' ||
      ev.type === 'rail_hit' ||
      ev.type === 'post_hit' ||
      ev.type === 'blocker_hit',
  ).length;

  return {
    goalCrossing: scored ? goalCrossing : undefined,
    id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    levelId: level.id,
    levelTitle: level.title,
    outcome: scored ? 'goal' : 'miss',
    outcomeLabel,
    duration: frames.length > 0 ? frames[frames.length - 1].t : 0.5,
    frames,
    events: allEvents,
    strikerX: setup.strikerX,
    strikerZ: setup.strikerZ,
    strikerAngle: angleRad,
    ballStart: { ...level.ballStart },
    shotSetup: setup,
    reboundsCount,
  };
}
