import { LEVELS } from './levels';
import type { DuelState, Position } from '../types/duel';
import { TARGET_GOAL_Z, type LevelData } from '../types/game';
export const keeperZ = TARGET_GOAL_Z + 0.33;
export function matchPitch(
  s: Pick<DuelState, 'mode' | 'levelId' | 'defense' | 'target'>,
  pieces: Position[] = s.defense,
): LevelData {
  const base = LEVELS.find((l) => l.id === s.levelId)!;
  if (s.mode === 'cup' && s.target) return LEVELS[0]; // Open goal for a target tie-break.
  if (s.mode !== 'penalty' && s.mode !== 'wall') return base;
  const keeper = s.mode === 'penalty';
  return {
    ...LEVELS[0],
    title: keeper ? 'Penalty Shootout' : 'Build the Wall',
    obstacles: (keeper && !pieces.length ? [{ x: 0, z: keeperZ }] : pieces).map(
      (p, i) => ({
        ...p,
        id: 'defense' + i,
        angleDeg: 0,
        number: keeper ? 1 : i + 2,
        name: keeper ? 'KEEPER' : 'WALL',
        role: keeper ? 'keeper' : 'defender',
        teamColor: keeper ? 'slate' : 'red',
      }),
    ),
  };
}
