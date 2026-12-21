import {
  GameMode,
  GameState,
  MAX_REPOSITIONS,
  ReplayCameraAngle,
  ReplaySpeed,
} from '../types/game';

export interface GameSnapshot {
  levelId: number;
  customLevelId: string | null;
  levelTitle: string;
  levelCategory: string;
  mode: GameMode;
  state: GameState;
  hasPlacedStriker: boolean;
  hasUsedInitialPlacement: boolean;
  repositionsLeft: number;
  repositionsUsed: number;
  chargePower: number; // 0..1
  strikerAngleDeg: number; // -85..+85
  strikerEdgeOffset: number; // -0.58..+0.58 (negative = Left Edge, 0 = Center, positive = Right Edge)
  placementFaceMode: 'ball' | 'goal';
  loftRatio: number; // 0..1
  outcomeReason: string;
  // Replay UI fields
  hasReplayAvailable: boolean;
  replayCount: number;
  replayPaused: boolean;
  replaySpeed: ReplaySpeed;
  replayAngle: ReplayCameraAngle;
  replayProgress: number;
  replayOutcomeLabel: string;
  replayDuration: number;
  returnStateFromReplay: GameState;
}

export class GameStateManager {
  private snapshot: GameSnapshot = {
    levelId: 1,
    customLevelId: null,
    levelTitle: 'First Strike',
    levelCategory: 'Straight Shot',
    mode: 'challenge',
    state: 'PLACING',
    hasPlacedStriker: false,
    hasUsedInitialPlacement: false,
    repositionsLeft: MAX_REPOSITIONS,
    repositionsUsed: 0,
    chargePower: 0.65,
    strikerAngleDeg: 0,
    strikerEdgeOffset: 0,
    placementFaceMode: 'ball',
    loftRatio: 0,
    outcomeReason: '',
    hasReplayAvailable: false,
    replayCount: 0,
    replayPaused: false,
    replaySpeed: 0.5,
    replayAngle: 'broadcast',
    replayProgress: 0,
    replayOutcomeLabel: '',
    replayDuration: 0,
    returnStateFromReplay: 'AIMING',
  };

  private listeners = new Set<(snap: GameSnapshot) => void>();

  getSnapshot(): GameSnapshot {
    return { ...this.snapshot };
  }

  subscribe(listener: (snap: GameSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit() {
    const copy = this.getSnapshot();
    this.listeners.forEach((fn) => fn(copy));
  }

  startLevel(
    levelId: number,
    mode: GameMode,
    meta?: { customLevelId?: string | null; title?: string; category?: string }
  ) {
    this.snapshot = {
      ...this.snapshot,
      levelId,
      customLevelId: meta?.customLevelId ?? null,
      levelTitle: meta?.title ?? this.snapshot.levelTitle,
      levelCategory: meta?.category ?? this.snapshot.levelCategory,
      mode,
      state: 'PLACING',
      hasPlacedStriker: false,
      hasUsedInitialPlacement: false,
      repositionsLeft: MAX_REPOSITIONS,
      repositionsUsed: 0,
      chargePower: 0.68,
      strikerAngleDeg: 0,
      strikerEdgeOffset: 0,
      loftRatio: 0,
      outcomeReason: '',
    };
    this.emit();
  }

  enterEditorMode() {
    this.snapshot.state = 'EDITOR';
    this.snapshot.hasPlacedStriker = false;
    this.snapshot.outcomeReason = '';
    this.emit();
  }

  setMode(mode: GameMode) {
    this.snapshot.mode = mode;
    this.emit();
  }

  onStrikerPlaced() {
    const isInitialFree = !this.snapshot.hasUsedInitialPlacement;
    if (!isInitialFree && this.snapshot.mode === 'challenge') {
      this.snapshot.repositionsLeft = Math.max(
        0,
        this.snapshot.repositionsLeft - 1
      );
      this.snapshot.repositionsUsed += 1;
    }
    this.snapshot.hasUsedInitialPlacement = true;
    this.snapshot.hasPlacedStriker = true;
    this.snapshot.state = 'AIMING';
    this.emit();
  }

  clearStrikerPlacement(): boolean {
    if (!this.snapshot.hasPlacedStriker || this.snapshot.state !== 'AIMING') {
      return false;
    }
    if (
      this.snapshot.mode === 'challenge' &&
      this.snapshot.repositionsLeft <= 0
    ) {
      return false;
    }
    this.snapshot.hasPlacedStriker = false;
    this.snapshot.state = 'PLACING';
    this.snapshot.strikerEdgeOffset = 0;
    this.snapshot.loftRatio = 0;
    this.snapshot.outcomeReason = '';
    this.emit();
    return true;
  }

  canReposition(): boolean {
    if (this.snapshot.mode === 'practice') return true;
    if (!this.snapshot.hasUsedInitialPlacement) return true;
    return this.snapshot.repositionsLeft > 0;
  }

  setAngleDeg(deg: number) {
    this.snapshot.strikerAngleDeg = deg;
    this.emit();
  }

  setPlacementFaceMode(mode: 'ball' | 'goal') {
    if (this.snapshot.placementFaceMode === mode) return;
    this.snapshot.placementFaceMode = mode;
    this.emit();
  }

  setStrikerEdgeOffset(offset: number) {
    const clamped = Math.max(-0.58, Math.min(0.58, Number(offset.toFixed(3))));
    if (Math.abs(this.snapshot.strikerEdgeOffset - clamped) < 0.002) return;
    this.snapshot.strikerEdgeOffset = clamped;
    this.emit();
  }

  setLoftRatio(ratio: number) {
    const clamped = Math.max(0, Math.min(1, ratio));
    if (Math.abs(this.snapshot.loftRatio - clamped) < 0.005) return;
    this.snapshot.loftRatio = clamped;
    this.emit();
  }

  beginCharging() {
    if (this.snapshot.state !== 'AIMING' && this.snapshot.state !== 'PLACING') {
      return;
    }
    this.snapshot.state = 'CHARGING';
    this.snapshot.chargePower = 0.08;
    this.emit();
  }

  updateChargePower(power: number) {
    this.snapshot.chargePower = Math.max(0.05, Math.min(1, power));
    this.emit();
  }

  beginSimulation() {
    this.snapshot.state = 'SIMULATING';
    this.emit();
  }

  markGoal() {
    this.snapshot.state = 'GOAL';
    this.snapshot.outcomeReason = 'Goal scored!';
    this.emit();
  }

  markComplete() {
    this.snapshot.state = 'LEVEL_COMPLETE';
    this.emit();
  }

  markShotMissed(reason: string) {
    if (this.snapshot.mode === 'practice') {
      this.snapshot.state = 'AIMING';
      this.snapshot.outcomeReason = reason;
      this.emit();
      return;
    }

    if (this.snapshot.repositionsLeft > 0) {
      this.snapshot.repositionsLeft -= 1;
      this.snapshot.repositionsUsed += 1;
      this.snapshot.state = 'AIMING';
      this.snapshot.outcomeReason = reason;
      this.emit();
    } else {
      this.snapshot.state = 'FAILED';
      this.snapshot.outcomeReason = reason;
      this.emit();
    }
  }

  setReplayAvailability(count: number, latestLabel: string, duration: number) {
    this.snapshot.hasReplayAvailable = count > 0;
    this.snapshot.replayCount = count;
    this.snapshot.replayOutcomeLabel = latestLabel;
    this.snapshot.replayDuration = duration;
    this.emit();
  }

  enterReplay(label: string, duration: number) {
    const cur = this.snapshot.state;
    this.snapshot.returnStateFromReplay =
      cur === 'LEVEL_COMPLETE' || cur === 'FAILED' || cur === 'AIMING' || cur === 'PLACING'
        ? cur
        : 'AIMING';
    this.snapshot.state = 'REPLAY';
    this.snapshot.replayPaused = false;
    this.snapshot.replaySpeed = 0.5;
    this.snapshot.replayAngle = 'broadcast';
    this.snapshot.replayProgress = 0;
    this.snapshot.replayOutcomeLabel = label;
    this.snapshot.replayDuration = duration;
    this.emit();
  }

  exitReplay() {
    this.snapshot.state = this.snapshot.returnStateFromReplay;
    this.emit();
  }

  setReplayPaused(paused: boolean) {
    this.snapshot.replayPaused = paused;
    this.emit();
  }

  setReplaySpeed(speed: ReplaySpeed) {
    this.snapshot.replaySpeed = speed;
    this.emit();
  }

  setReplayAngle(angle: ReplayCameraAngle) {
    if (this.snapshot.replayAngle === angle) return;
    this.snapshot.replayAngle = angle;
    this.emit();
  }

  setReplayProgress(progress: number) {
    if (Math.abs(this.snapshot.replayProgress - progress) < 0.008) return;
    this.snapshot.replayProgress = progress;
    this.emit();
  }
}
