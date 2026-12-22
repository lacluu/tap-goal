import { simulateShotToRecording } from '../src/engine/simulateShotToRecording';
import { LevelManager } from '../src/managers/LevelManager';
import { CollisionManager } from '../src/engine/CollisionManager';
import {
  GOAL_WIDTH,
  CARD_HALF_W,
  PLACEMENT_MIN_DIST,
  PLACEMENT_MAX_DIST,
  type ReplayRecording,
  type ShotSetupParams,
} from '../src/types/game';
import { matchPitch, keeperZ } from '../src/levels/matchPitch';
import {
  allowedShot,
  shooter,
  validWall,
  type DuelState,
  type MatchMode,
  type Position,
} from '../src/types/duel';

type Shot = Pick<
  ShotSetupParams,
  'strikerX' | 'strikerZ' | 'angleDeg' | 'power'
>;
export const player = (name: string) => ({
  name,
  ready: false,
  connected: false,
  goals: 0,
  attempts: 0,
  out: false,
  used: 0,
  roundGoals: 0,
});
export class Match {
  readonly s: DuelState;
  private keeper: number | null = null;
  private shot: Shot | null = null;
  private distances = new Map<number, number>();
  readonly clips = new Map<number, { rec: ReplayRecording; start: number }>();
  replayStart = 0;
  constructor(mode: MatchMode, levelId: number, name: string) {
    this.s = {
      mode,
      levelId: mode === 'penalty' || mode === 'wall' ? 1 : levelId,
      players: [player(name)],
      phase: 'lobby',
      turns: 0,
      round: 1,
      stage: 0,
      deadline: 0,
      tied: [],
      defense: [],
      shotLocked: false,
      keeperLocked: false,
      winner: null,
      replay: null,
      replayElapsed: 0,
      lastOutcome: '',
    };
  }
  start(now: number) {
    if (this.s.mode === 'cup') this.startCupStage(now, []);
    else this.s.phase = this.s.mode === 'wall' ? 'build' : 'aim';
  }
  lockWall(seat: number, turn: number, points: Position[]) {
    const s = this.s;
    if (
      s.mode !== 'wall' ||
      s.phase !== 'build' ||
      seat === shooter(s) ||
      s.turns !== turn ||
      !validWall(points)
    )
      throw Error('Place three separated cards inside the marked area.');
    s.defense = points.map(({ x, z }) => ({ x, z }));
    s.phase = 'aim';
  }
  lockKeeper(seat: number, turn: number, x: number, now: number) {
    const s = this.s;
    if (
      s.mode !== 'penalty' ||
      s.phase !== 'aim' ||
      s.turns !== turn ||
      shooter(s) === seat ||
      s.keeperLocked ||
      !Number.isFinite(x) ||
      Math.abs(x) > GOAL_WIDTH / 2 - CARD_HALF_W
    )
      throw Error('Choose a position on the goal line.');
    this.keeper = x;
    s.keeperLocked = true;
    if (this.shot) this.resolve(shooter(s), this.shot, now);
  }
  shoot(
    seat: number,
    turn: number,
    stage: number,
    attempt: number,
    shot: Shot,
    now: number,
  ) {
    const s = this.s,
      p = s.players[seat];
    if (
      !allowedShot(s, seat) ||
      (s.mode === 'cup'
        ? stage !== s.stage || attempt !== p.used || now >= s.deadline
        : turn !== s.turns)
    )
      throw Error('This shot is no longer available.');
    const { strikerX, strikerZ, angleDeg, power } = shot;
    const level = matchPitch(s);
    if (
      ![strikerX, strikerZ, angleDeg, power].every(Number.isFinite) ||
      Math.abs(angleDeg) > 360 ||
      power < 0.05 ||
      power > 1 ||
      !new CollisionManager().isPlacementValid(
        strikerX,
        strikerZ,
        level.ballStart.x,
        level.ballStart.z,
        new LevelManager().buildCollidersForLevel(level),
        PLACEMENT_MIN_DIST - 0.04,
        PLACEMENT_MAX_DIST,
      )
    )
      throw Error('Invalid card position or power.');
    if (s.mode === 'penalty') {
      this.shot = { strikerX, strikerZ, angleDeg, power };
      s.shotLocked = true;
      if (!s.keeperLocked) return;
    }
    this.resolve(seat, { strikerX, strikerZ, angleDeg, power }, now);
  }
  private resolve(seat: number, shot: Shot, now: number) {
    const s = this.s,
      p = s.players[seat];
    if (s.mode === 'penalty') s.defense = [{ x: this.keeper!, z: keeperZ }];
    const level = matchPitch(s);
    const rec = simulateShotToRecording(level, {
      ...shot,
      levelId: level.id,
      levelTitle: level.title,
      playerId: 'classic',
      ballId: 'classic',
    });
    p.attempts++;
    if (rec.outcome === 'goal') p.goals++;
    s.lastOutcome = p.name + ' · ' + rec.outcomeLabel;
    if (s.mode === 'cup') {
      p.used++;
      if (s.tied.length) {
        const hit = rec.goalCrossing;
        this.distances.set(
          seat,
          hit
            ? Math.round(
                1000 * Math.hypot(hit.x - s.target!.x, hit.y - s.target!.y),
              )
            : Infinity,
        );
      } else if (rec.outcome === 'goal') p.roundGoals++;
      this.clips.set(seat, { rec, start: now });
      return;
    }
    s.turns++;
    s.replay = rec;
    s.phase = 'replay';
    this.replayStart = now;
    s.deadline = now + rec.duration * 1000 + 650;
  }
  tick(now: number) {
    const s = this.s;
    if (!s.deadline || now < s.deadline) return false;
    if (s.mode === 'cup') {
      this.endCupStage(now);
      return true;
    }
    s.deadline = 0;
    s.replay = null;
    s.shotLocked = false;
    s.keeperLocked = false;
    this.shot = null;
    this.keeper = null;
    const [a, b] = s.players;
    const done =
      s.mode === 'wall'
        ? s.turns === 8
        : s.mode === 'duel'
          ? s.turns === 10
          : s.turns >= 10 && s.turns % 2 === 0 && a.goals !== b.goals;
    if (done) {
      s.phase = 'finished';
      s.winner = a.goals === b.goals ? null : a.goals > b.goals ? 0 : 1;
    } else if (s.mode === 'wall' && s.turns % 2 === 0) {
      s.defense = [];
      s.phase = 'build';
    } else {
      if (s.mode === 'penalty') s.defense = [];
      s.phase = 'aim';
    }
    return true;
  }
  private startCupStage(now: number, tied: number[]) {
    const s = this.s;
    s.phase = 'aim';
    s.stage++;
    s.tied = tied;
    s.deadline = now + 30000;
    s.target = tied.length
      ? {
          x: [-0.95, 0.9, 0, -0.55, 0.55][s.stage % 5],
          y: s.stage % 2 ? 0.42 : 0.85,
        }
      : undefined;
    this.distances.clear();
    this.clips.clear();
    for (const p of s.players) {
      p.used = 0;
      if (!tied.length) p.roundGoals = 0;
    }
  }
  private endCupStage(now: number) {
    const s = this.s;
    const eligible = s.tied.length
      ? s.tied
      : s.players.flatMap((p, i) => (p.out ? [] : [i]));
    const score = (i: number) =>
      s.tied.length
        ? -(this.distances.get(i) ?? Infinity)
        : s.players[i].roundGoals;
    const bottom = Math.min(...eligible.map(score));
    const tied = eligible.filter((i) => score(i) === bottom);
    if (tied.length > 1) {
      this.startCupStage(now, tied);
      return;
    }
    const loser = tied[0];
    s.players[loser].out = true;
    s.lastOutcome = s.players[loser].name + ' eliminated';
    const alive = s.players.flatMap((p, i) => (p.out ? [] : [i]));
    if (alive.length === 1) {
      s.phase = 'finished';
      s.winner = alive[0];
      s.deadline = 0;
      s.target = undefined;
      s.tied = [];
      return;
    }
    s.round++;
    this.startCupStage(now, []);
  }
}
