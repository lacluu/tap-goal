import { PhysicsEngine } from '../engine/PhysicsEngine';
import { BALL_RADIUS, BallBody, ShotTechnique, Vec2 } from '../types/game';

export class ShotController {
  private charging = false;
  private chargeElapsed = 0;
  private chargeDuration = 1.25; // seconds from 0% to 100%

  isCharging(): boolean {
    return this.charging;
  }

  startCharge() {
    this.charging = true;
    this.chargeElapsed = 0.08;
  }

  cancelCharge() {
    this.charging = false;
    this.chargeElapsed = 0;
  }

  /**
   * Advances hold-to-charge power meter (ping-pongs gently after reaching 100% or holds cleanly).
   */
  stepCharge(dt: number): number {
    if (!this.charging) return 0;
    this.chargeElapsed += dt;
    // Smooth sawtooth-pingpong between 0.1 and 1.0 so players can time exact power
    const cycle = (this.chargeElapsed / this.chargeDuration) % 2;
    const raw = cycle <= 1 ? cycle : 2 - cycle;
    return Math.max(0.1, Math.min(1, raw));
  }

  releaseShot(
    engine: PhysicsEngine,
    strikerX: number,
    strikerZ: number,
    cardAngle: number,
    ballStart: Vec2,
    powerRatio: number,
    technique: ShotTechnique = 'standard'
  ): { ball: BallBody; hit: boolean; missReason?: string } {
    this.charging = false;
    const impulse = engine.computeShotImpulse(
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
        hit: false,
        missReason: impulse.reason,
        ball: {
          x: ballStart.x,
          y: BALL_RADIUS,
          z: ballStart.z,
          vx: 0,
          vy: 0,
          vz: 0,
          spinY: 0,
        },
      };
    }

    return {
      hit: true,
      ball: {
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
      },
    };
  }
}
