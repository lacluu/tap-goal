import { LEVELS } from '../levels/levels';
import {
  BOARD_HALF_D,
  BOARD_HALF_W,
  BOARD_HEIGHT,
  CARD_HALF_D,
  CARD_HALF_W,
  CARD_HEIGHT,
  CardCollider,
  CustomLevelData,
  GoalBlockerPanel,
  LevelData,
  getGoalBlockerPanels,
} from '../types/game';

export class LevelManager {
  private readonly levels: LevelData[] = LEVELS;

  getAllLevels(): LevelData[] {
    return this.levels;
  }

  getLevelCount(): number {
    return this.levels.length;
  }

  getLevel(id: number): LevelData {
    return this.levels.find((l) => l.id === id) ?? this.levels[0];
  }

  customToLevelData(custom: CustomLevelData, id = 999): LevelData {
    return {
      id,
      customId: custom.customId,
      isCustom: true,
      title: custom.title || 'Custom Map',
      subtitle: 'Custom tabletop challenge',
      category: 'Custom Map',
      parRepositions: 1,
      ballStart: { ...custom.ballStart },
      obstacles: custom.obstacles.map((o) => ({ ...o })),
      sideRails: custom.sideRails,
      goalBlocker: custom.goalBlocker,
      hint: 'Custom map designed on this device.',
      verifiedShot: {
        strikerX: custom.ballStart.x,
        strikerZ: custom.ballStart.z + 1.0,
        angleDeg: 0,
        power: 0.65,
      },
    };
  }

  buildCollidersForLevel(level: LevelData): CardCollider[] {
    return level.obstacles.map((obs) => {
      const isBoard = obs.role === 'board';
      return {
        id: obs.id,
        x: obs.x,
        z: obs.z,
        baseX: obs.x,
        baseZ: obs.z,
        angle: (obs.angleDeg * Math.PI) / 180,
        halfW: isBoard ? BOARD_HALF_W : CARD_HALF_W,
        halfD: isBoard ? BOARD_HALF_D : CARD_HALF_D,
        height: isBoard ? BOARD_HEIGHT : CARD_HEIGHT,
        restitution: isBoard ? 0.9 : 0.8,
        role: obs.role,
        motion: obs.motion ? { ...obs.motion } : undefined,
        diveX: 0,
        hitFlash: 0,
        tiltX: 0,
        tiltZ: 0,
        tiltVelX: 0,
        tiltVelZ: 0,
      };
    });
  }

  buildGoalBlockersForLevel(level: LevelData): GoalBlockerPanel[] {
    return getGoalBlockerPanels(level.goalBlocker);
  }
}
