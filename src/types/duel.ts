import type { ReplayRecording } from './game';

export interface DuelPlayer {
  name: string;
  ready: boolean;
  connected: boolean;
  goals: number;
  attempts: number;
  out: boolean;
  used: number;
  roundGoals: number;
}

export interface DuelState {
  mode: MatchMode;
  round: number;
  stage: number;
  deadline: number;
  tied: number[];
  target?: Target;
  defense: Position[];
  keeperLocked: boolean;
  shotLocked: boolean;
  winner: number | null;
  levelId: number;
  players: DuelPlayer[];
  phase: 'lobby' | 'build' | 'aim' | 'replay' | 'finished';
  turns: number;
  replay: ReplayRecording | null;
  replayElapsed: number;
  lastOutcome: string;
}

export type MatchMode = 'duel' | 'penalty' | 'wall' | 'cup';
export type Position = { x: number; z: number };
export type Target = { x: number; y: number };
export const MODE_LABELS: Record<MatchMode, string> = {
  duel: 'Shot Duel',
  penalty: 'Penalty Shootout',
  wall: 'Build the Wall',
  cup: 'Knockout Cup · 8 players',
};
export const MATCH_RULES: Record<MatchMode, string> = {
  duel: 'Five shots each. Take turns on the same map.',
  penalty: 'Lock your shot or keeper in secret. Five pairs, then sudden death.',
  wall: 'Place three defenders. Your opponent gets two shots per wall. Two walls each.',
  cup: 'Three shots in 30 seconds. Lowest score drops out. Ties go to target shots.',
};
export const capacity = (mode: MatchMode) => (mode === 'cup' ? 8 : 2);
export const shooter = (s: DuelState) =>
  s.mode === 'wall' ? Math.floor(s.turns / 2) % 2 : s.turns % 2;
export function allowedShot(s: DuelState, seat: number) {
  if (s.phase !== 'aim') return false;
  if (s.mode !== 'cup') return seat === shooter(s) && !s.shotLocked;
  const p = s.players[seat];
  return (
    !p.out &&
    (!s.tied.length || s.tied.includes(seat)) &&
    p.used < (s.tied.length ? 1 : 3)
  );
}
export function validWall(points: Position[]) {
  return (
    Array.isArray(points) &&
    points.length === 3 &&
    points.every(
      (p, i) =>
        p &&
        Number.isFinite(p.x) &&
        Number.isFinite(p.z) &&
        Math.abs(p.x) <= 3.55 &&
        p.z >= -4.8 &&
        p.z <= -2.2 &&
        points
          .slice(0, i)
          .every((q) => Math.hypot(q.x - p.x, q.z - p.z) >= 1.15),
    )
  );
}
