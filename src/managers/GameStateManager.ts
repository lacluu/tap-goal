import { getFullMatchFormation } from '../catalog/items';
import {
  CupMatchState,
  FullMatchFormationId,
  FullMatchState,
  FullMatchTacticalMode,
  GameMode,
  GameState,
  MAX_REPOSITIONS,
  ReplayCameraAngle,
  ReplaySpeed,
  ResolvedWeatherId,
  ShootoutOpponent,
  ShootoutState,
  ShotTechnique,
  StadiumLightingId,
  WeatherModeId,
  WindState,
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
  strikerEdgeOffset: number; // -0.58..+0.58
  placementFaceMode: 'ball' | 'goal';
  shotTechnique: ShotTechnique;
  loftRatio: number; // 0..1
  isSlingDragging: boolean;
  weatherMode: WeatherModeId;
  activeWeather: ResolvedWeatherId;
  lightingPresetId: StadiumLightingId;
  wind: WindState;
  outcomeReason: string;
  shotBonusBanner: string;
  dailyDateKey: string;
  dailyScore: number;
  shootout: ShootoutState | null;
  cup: CupMatchState | null;
  fullMatch: FullMatchState | null;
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
    shotTechnique: 'standard',
    loftRatio: 0,
    isSlingDragging: false,
    weatherMode: 'dynamic',
    activeWeather: 'breezy',
    lightingPresetId: 'daylight',
    wind: {
      x: 2.2,
      z: -0.4,
      gustStrength: 0.55,
      gustPhase: 0,
      speedKmh: 16,
      angleDeg: 100,
    },
    outcomeReason: '',
    shotBonusBanner: '',
    dailyDateKey: '',
    dailyScore: 0,
    shootout: null,
    cup: null,
    fullMatch: null,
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
    return {
      ...this.snapshot,
      wind: { ...this.snapshot.wind },
      shootout: this.snapshot.shootout
        ? {
            ...this.snapshot.shootout,
            p1Marks: [...this.snapshot.shootout.p1Marks],
            p2Marks: [...this.snapshot.shootout.p2Marks],
          }
        : null,
      cup: this.snapshot.cup
        ? {
            ...this.snapshot.cup,
            playerMarks: [...this.snapshot.cup.playerMarks],
            cpuMarks: [...this.snapshot.cup.cpuMarks],
          }
        : null,
      fullMatch: this.snapshot.fullMatch
        ? {
            ...this.snapshot.fullMatch,
            team1: {
              ...this.snapshot.fullMatch.team1,
              starters: this.snapshot.fullMatch.team1.starters.map((p) => ({
                ...p,
              })),
              bench: this.snapshot.fullMatch.team1.bench.map((b) => ({ ...b })),
            },
            team2: {
              ...this.snapshot.fullMatch.team2,
              starters: this.snapshot.fullMatch.team2.starters.map((p) => ({
                ...p,
              })),
              bench: this.snapshot.fullMatch.team2.bench.map((b) => ({ ...b })),
            },
          }
        : null,
    };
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
    meta?: {
      customLevelId?: string | null;
      title?: string;
      category?: string;
      dailyDateKey?: string;
    }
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
      isSlingDragging: false,
      outcomeReason: '',
      shotBonusBanner: '',
      dailyDateKey: meta?.dailyDateKey ?? '',
      dailyScore: 0,
      shootout: mode === 'shootout' ? this.snapshot.shootout : null,
      cup: mode === 'cup' ? this.snapshot.cup : null,
      fullMatch: mode === 'full_match' ? this.snapshot.fullMatch : null,
    };
    this.emit();
  }

  enterEditorMode() {
    this.snapshot.state = 'EDITOR';
    this.snapshot.hasPlacedStriker = false;
    this.snapshot.isSlingDragging = false;
    this.snapshot.outcomeReason = '';
    this.snapshot.shotBonusBanner = '';
    this.snapshot.shootout = null;
    this.snapshot.cup = null;
    this.snapshot.fullMatch = null;
    this.emit();
  }

  setMode(mode: GameMode) {
    this.snapshot.mode = mode;
    if (mode !== 'shootout') {
      this.snapshot.shootout = null;
    }
    if (mode !== 'cup') {
      this.snapshot.cup = null;
    }
    if (mode !== 'full_match') {
      this.snapshot.fullMatch = null;
    }
    this.emit();
  }

  setShotTechnique(technique: ShotTechnique) {
    if (this.snapshot.shotTechnique === technique) return;
    this.snapshot.shotTechnique = technique;
    this.emit();
  }

  setShotBonusBanner(text: string) {
    this.snapshot.shotBonusBanner = text;
    this.emit();
  }

  setDailyCompletionScore(score: number) {
    this.snapshot.dailyScore = score;
    this.emit();
  }

  setSlingDragging(active: boolean) {
    if (this.snapshot.isSlingDragging === active) return;
    this.snapshot.isSlingDragging = active;
    this.emit();
  }

  setAtmosphereState(
    weatherMode: WeatherModeId,
    activeWeather: ResolvedWeatherId,
    wind: WindState
  ) {
    this.snapshot.weatherMode = weatherMode;
    this.snapshot.activeWeather = activeWeather;
    this.snapshot.wind = { ...wind };
    this.emit();
  }

  setLightingPresetId(presetId: StadiumLightingId) {
    if (this.snapshot.lightingPresetId === presetId) return;
    this.snapshot.lightingPresetId = presetId;
    this.emit();
  }

  // --- Knockout Cup Mode State ---
  startCupRound(cup: CupMatchState) {
    this.snapshot = {
      ...this.snapshot,
      levelId: 980 + cup.roundIndex,
      customLevelId: null,
      levelTitle: `${cup.roundName} vs ${cup.opponentName}`,
      levelCategory: 'Knockout Cup',
      mode: 'cup',
      state: 'PLACING',
      hasPlacedStriker: false,
      hasUsedInitialPlacement: false,
      repositionsLeft: 99,
      repositionsUsed: 0,
      chargePower: 0.68,
      strikerAngleDeg: 0,
      strikerEdgeOffset: 0,
      loftRatio: 0,
      isSlingDragging: false,
      outcomeReason: '',
      shotBonusBanner: '',
      shootout: null,
      cup,
      fullMatch: null,
    };
    this.emit();
  }

  setCupTurnResult(
    scored: boolean,
    note: string,
    targetHitsDelta: number,
    wallPassDelta: number
  ) {
    const cup = this.snapshot.cup;
    if (!cup) return;

    if (cup.turn === 'p1') {
      cup.playerMarks.push(scored ? 'goal' : 'miss');
      if (scored) {
        cup.playerScore += 1;
        cup.totalCupPoints += 250 + cup.roundIndex * 100;
      }
      if (targetHitsDelta > 0) {
        cup.targetHits += targetHitsDelta;
        cup.totalCupPoints += targetHitsDelta * 200;
      }
      if (wallPassDelta > 0) {
        cup.totalCupPoints += wallPassDelta * 120;
      }
    } else {
      cup.cpuMarks.push(scored ? 'goal' : 'miss');
      if (scored) cup.cpuScore += 1;
    }

    const k = cup.kicksPerTeam;
    const pTaken = cup.playerMarks.length;
    const cTaken = cup.cpuMarks.length;
    let roundWinner: 'p1' | 'cpu' | null = null;

    if (pTaken <= k && cTaken <= k) {
      const pMax = cup.playerScore + (k - pTaken);
      const cMax = cup.cpuScore + (k - cTaken);
      if (cup.playerScore > cMax) roundWinner = 'p1';
      else if (cup.cpuScore > pMax) roundWinner = 'cpu';
    } else if (pTaken === cTaken && cup.playerScore !== cup.cpuScore) {
      roundWinner = cup.playerScore > cup.cpuScore ? 'p1' : 'cpu';
    }

    if (roundWinner === 'p1') {
      cup.totalCupPoints += 350 + cup.roundIndex * 150;
      cup.phase = cup.roundIndex >= 3 ? 'CHAMPION' : 'ROUND_WIN';
    } else if (roundWinner === 'cpu') {
      cup.phase = 'ROUND_LOSS';
    }
    cup.statusText = note;
    this.snapshot.outcomeReason = note;
    this.snapshot.state = scored ? 'GOAL' : 'AIMING';
    this.emit();
  }

  advanceCupTurn(nextTurn: 'p1' | 'cpu', statusText: string) {
    const cup = this.snapshot.cup;
    if (!cup) return;
    cup.turn = nextTurn;
    cup.phase = nextTurn === 'p1' ? 'STRIKER_AIM' : 'KEEPER_SETUP';
    cup.statusText = statusText;
    this.snapshot.state = 'PLACING';
    this.snapshot.hasPlacedStriker = false;
    this.snapshot.hasUsedInitialPlacement = false;
    this.snapshot.chargePower = 0.68;
    this.snapshot.strikerAngleDeg = 0;
    this.snapshot.strikerEdgeOffset = 0;
    this.snapshot.loftRatio = 0;
    this.snapshot.isSlingDragging = false;
    this.snapshot.outcomeReason = '';
    this.emit();
  }

  confirmCupKeeperSetup() {
    const cup = this.snapshot.cup;
    if (!cup || cup.phase !== 'KEEPER_SETUP') return;
    cup.phase = 'STRIKER_AIM';
    cup.statusText = `${cup.opponentName} lining up the kick...`;
    this.snapshot.state = 'AIMING';
    this.emit();
  }

  // --- Shootout Mode State ---
  startShootoutMatch(
    opponent: ShootoutOpponent,
    keeperX: number,
    keeperZ: number,
    keeperAngleDeg: number
  ) {
    const startsWithKeeperSetup = opponent === 'p2';
    this.snapshot = {
      ...this.snapshot,
      levelId: 990,
      customLevelId: null,
      levelTitle: opponent === 'cpu' ? 'Shootout vs CPU' : '2P Shootout',
      levelCategory: 'Penalty Shootout',
      mode: 'shootout',
      state: 'PLACING',
      hasPlacedStriker: false,
      hasUsedInitialPlacement: false,
      repositionsLeft: 99,
      repositionsUsed: 0,
      chargePower: 0.68,
      strikerAngleDeg: 0,
      strikerEdgeOffset: 0,
      loftRatio: 0,
      isSlingDragging: false,
      outcomeReason: '',
      shotBonusBanner: '',
      cup: null,
      fullMatch: null,
      shootout: {
        opponent,
        round: 1,
        turn: 'p1',
        phase: startsWithKeeperSetup ? 'KEEPER_SETUP' : 'STRIKER_AIM',
        p1Marks: [],
        p2Marks: [],
        p1Score: 0,
        p2Score: 0,
        winner: null,
        statusText: startsWithKeeperSetup
          ? 'Player 2: Position Keeper in the box, then Lock Keeper'
          : 'Player 1: Place striker & pull back on the card to shoot!',
        keeperX,
        keeperZ,
        keeperAngleDeg,
      },
    };
    this.emit();
  }

  updateShootoutKeeper(x: number, z: number, angleDeg: number) {
    if (!this.snapshot.shootout) return;
    this.snapshot.shootout.keeperX = x;
    this.snapshot.shootout.keeperZ = z;
    this.snapshot.shootout.keeperAngleDeg = angleDeg;
    this.emit();
  }

  confirmShootoutKeeperSetup() {
    const so = this.snapshot.shootout;
    if (!so || so.phase !== 'KEEPER_SETUP') return;
    so.phase = 'STRIKER_AIM';
    if (so.turn === 'p1') {
      so.statusText = 'Player 1: Place striker & pull back on the card to shoot!';
      this.snapshot.state = 'PLACING';
    } else if (so.opponent === 'p2') {
      so.statusText = 'Player 2: Place striker & pull back on the card to shoot!';
      this.snapshot.state = 'PLACING';
    } else {
      so.statusText = 'CPU lining up the penalty kick...';
      this.snapshot.state = 'AIMING';
    }
    this.emit();
  }

  setShootoutTurnResult(scored: boolean, note: string) {
    const so = this.snapshot.shootout;
    if (!so) return;

    if (so.turn === 'p1') {
      so.p1Marks.push(scored ? 'goal' : 'miss');
      if (scored) so.p1Score += 1;
    } else {
      so.p2Marks.push(scored ? 'goal' : 'miss');
      if (scored) so.p2Score += 1;
    }

    const p1Taken = so.p1Marks.length;
    const p2Taken = so.p2Marks.length;
    let winner: 'p1' | 'p2' | null = null;

    if (p1Taken <= 5 && p2Taken <= 5) {
      const p1Max = so.p1Score + (5 - p1Taken);
      const p2Max = so.p2Score + (5 - p2Taken);
      if (so.p1Score > p2Max) winner = 'p1';
      else if (so.p2Score > p1Max) winner = 'p2';
    } else if (p1Taken === p2Taken && so.p1Score !== so.p2Score) {
      winner = so.p1Score > so.p2Score ? 'p1' : 'p2';
    }

    so.winner = winner;
    so.phase = winner ? 'MATCH_OVER' : 'TURN_RESULT';
    so.statusText = note;
    this.snapshot.outcomeReason = note;
    this.snapshot.state = scored ? 'GOAL' : 'AIMING';
    this.emit();
  }

  advanceShootoutTurn(keeperX: number, keeperZ: number, keeperAngleDeg: number) {
    const so = this.snapshot.shootout;
    if (!so || so.winner) return;

    const nextTurn: 'p1' | 'p2' = so.turn === 'p1' ? 'p2' : 'p1';
    const nextRound = nextTurn === 'p1' ? so.round + 1 : so.round;
    const needsKeeperSetup = so.opponent === 'p2' || nextTurn === 'p2';

    so.turn = nextTurn;
    so.round = nextRound;
    so.phase = needsKeeperSetup ? 'KEEPER_SETUP' : 'STRIKER_AIM';
    so.keeperX = keeperX;
    so.keeperZ = keeperZ;
    so.keeperAngleDeg = keeperAngleDeg;
    so.statusText = needsKeeperSetup
      ? nextTurn === 'p1'
        ? 'Player 2: Position Keeper, then pass to Player 1'
        : so.opponent === 'cpu'
        ? 'Your Turn to Defend: Drag Keeper in box, then tap Defend!'
        : 'Player 1: Position Keeper, then pass to Player 2'
      : 'Player 1: Place striker & pull back on the card to shoot!';

    this.snapshot.state = 'PLACING';
    this.snapshot.hasPlacedStriker = false;
    this.snapshot.hasUsedInitialPlacement = false;
    this.snapshot.repositionsLeft = 99;
    this.snapshot.chargePower = 0.68;
    this.snapshot.strikerAngleDeg = 0;
    this.snapshot.strikerEdgeOffset = 0;
    this.snapshot.loftRatio = 0;
    this.snapshot.isSlingDragging = false;
    this.snapshot.outcomeReason = '';
    this.emit();
  }

  onStrikerPlaced() {
    const isInitialFree = !this.snapshot.hasUsedInitialPlacement;
    if (
      !isInitialFree &&
      (this.snapshot.mode === 'challenge' || this.snapshot.mode === 'daily')
    ) {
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
      (this.snapshot.mode === 'challenge' || this.snapshot.mode === 'daily') &&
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
    if (this.snapshot.mode === 'full_match') {
      return false;
    }
    if (this.snapshot.mode === 'shootout') {
      const so = this.snapshot.shootout;
      if (!so || so.phase !== 'STRIKER_AIM') return false;
      if (so.opponent === 'cpu' && so.turn === 'p2') return false;
      return true;
    }
    if (this.snapshot.mode === 'cup') {
      const cup = this.snapshot.cup;
      if (!cup || cup.phase !== 'STRIKER_AIM' || cup.turn !== 'p1') return false;
      return true;
    }
    if (this.snapshot.mode === 'practice') return true;
    if (!this.snapshot.hasUsedInitialPlacement) return true;
    return this.snapshot.repositionsLeft > 0;
  }

  // --- 6v6 Full Match State Mutators ---
  startFullMatchState(fm: FullMatchState) {
    this.snapshot = {
      ...this.snapshot,
      levelId: 970,
      customLevelId: null,
      levelTitle: fm.opponent === 'cpu' ? '6v6 Match vs CPU' : '6v6 2P Match',
      levelCategory: '6v6 Full Match',
      mode: 'full_match',
      state: 'AIMING',
      hasPlacedStriker: true,
      hasUsedInitialPlacement: true,
      repositionsLeft: 0,
      repositionsUsed: 0,
      chargePower: 0.68,
      strikerAngleDeg: fm.turn === 'p1' ? 0 : 180,
      strikerEdgeOffset: 0,
      loftRatio: 0,
      isSlingDragging: false,
      outcomeReason: '',
      shotBonusBanner: '',
      shootout: null,
      cup: null,
      fullMatch: fm,
    };
    this.emit();
  }

  setFullMatchTactics(team: 'p1' | 'p2', tacticalMode: FullMatchTacticalMode) {
    const fm = this.snapshot.fullMatch;
    if (!fm) return;
    const t = team === 'p1' ? fm.team1 : fm.team2;
    t.tacticalMode = tacticalMode;
    t.resolvedStance =
      tacticalMode === 'auto'
        ? fm.turn === team
          ? 'attack'
          : 'defend'
        : tacticalMode;
    this.emit();
  }

  pauseFullMatch(team: 'p1' | 'p2'): boolean {
    const fm = this.snapshot.fullMatch;
    if (!fm || fm.phase !== 'AIMING') return false;
    const t = team === 'p1' ? fm.team1 : fm.team2;
    if (t.pausesLeft <= 0) return false;
    t.pausesLeft -= 1;
    fm.pausedByTeam = team;
    fm.phase = 'PAUSED';
    fm.statusText = `${t.name} tactical timeout (${t.pausesLeft} pauses left)`;
    this.snapshot.isSlingDragging = false;
    this.emit();
    return true;
  }

  resumeFullMatch() {
    const fm = this.snapshot.fullMatch;
    if (!fm || fm.phase !== 'PAUSED') return;
    fm.pausedByTeam = null;
    fm.phase = 'AIMING';
    const activeTeam = fm.turn === 'p1' ? fm.team1 : fm.team2;
    const kicker = activeTeam.starters.find((s) => s.id === fm.activeKickerId);
    fm.statusText = `${activeTeam.name}: ${kicker?.name ?? 'Striker'} #${kicker?.number ?? 10} on the ball`;
    this.snapshot.state = 'AIMING';
    this.emit();
  }

  applyFullMatchFormation(team: 'p1' | 'p2', formationId: FullMatchFormationId) {
    const fm = this.snapshot.fullMatch;
    if (!fm) return;
    const t = team === 'p1' ? fm.team1 : fm.team2;
    const tmpl = getFullMatchFormation(formationId);
    const mirror = team === 'p1' ? 1 : -1;
    t.formationId = formationId;
    t.starters.forEach((slot, idx) => {
      const fSlot = tmpl.slots[idx];
      if (!fSlot) return;
      slot.role = fSlot.role;
      slot.baseX = Number((fSlot.baseX * mirror).toFixed(2));
      slot.baseZ = Number((fSlot.baseZ * mirror).toFixed(2));
      if (slot.id !== fm.activeKickerId) {
        slot.x = slot.baseX;
        slot.z = slot.baseZ;
      }
    });
    this.emit();
  }

  substituteFullMatchPlayer(
    team: 'p1' | 'p2',
    starterId: string,
    benchId: string
  ) {
    const fm = this.snapshot.fullMatch;
    if (!fm) return;
    const t = team === 'p1' ? fm.team1 : fm.team2;
    const sIdx = t.starters.findIndex((s) => s.id === starterId);
    const bIdx = t.bench.findIndex((b) => b.id === benchId);
    if (sIdx < 0 || bIdx < 0) return;
    const starter = t.starters[sIdx];
    if (starter.role === 'gk') return;
    const sub = t.bench[bIdx];

    const outgoingBench = {
      id: `sub_${starter.id}`,
      name: starter.name,
      number: starter.number,
      role: starter.role === 'def' || starter.role === 'mid' || starter.role === 'fwd' ? starter.role : ('mid' as const),
      traitLabel: 'Subbed Off',
    };
    t.starters[sIdx] = {
      ...starter,
      name: sub.name,
      number: sub.number,
    };
    t.bench[bIdx] = outgoingBench;
    this.emit();
  }

  updateFullMatchTimers(halfSecondsLeft: number, turnSecondsLeft: number) {
    const fm = this.snapshot.fullMatch;
    if (!fm) return;
    const prevHalf = Math.ceil(fm.halfSecondsLeft);
    const prevTurn = Math.ceil(fm.turnSecondsLeft);
    fm.halfSecondsLeft = Math.max(0, halfSecondsLeft);
    fm.turnSecondsLeft = Math.max(0, turnSecondsLeft);
    const nextHalf = Math.ceil(fm.halfSecondsLeft);
    const nextTurn = Math.ceil(fm.turnSecondsLeft);
    if (
      nextHalf !== prevHalf ||
      nextTurn !== prevTurn ||
      fm.halfSecondsLeft === 0 ||
      fm.turnSecondsLeft === 0
    ) {
      this.emit();
    }
  }

  patchFullMatch(
    updater: (fm: FullMatchState) => void,
    opts?: {
      nextState?: GameState;
      strikerAngleDeg?: number;
      chargePower?: number;
      loftRatio?: number;
      outcomeReason?: string;
    }
  ) {
    const fm = this.snapshot.fullMatch;
    if (!fm) return;
    updater(fm);
    if (opts?.nextState) this.snapshot.state = opts.nextState;
    if (typeof opts?.strikerAngleDeg === 'number') {
      this.snapshot.strikerAngleDeg = opts.strikerAngleDeg;
    }
    if (typeof opts?.chargePower === 'number') {
      this.snapshot.chargePower = opts.chargePower;
    }
    if (typeof opts?.loftRatio === 'number') {
      this.snapshot.loftRatio = opts.loftRatio;
    }
    if (typeof opts?.outcomeReason === 'string') {
      this.snapshot.outcomeReason = opts.outcomeReason;
    }
    this.emit();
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

  cancelCharging() {
    if (this.snapshot.state !== 'CHARGING') return;
    this.snapshot.state = this.snapshot.hasPlacedStriker ? 'AIMING' : 'PLACING';
    this.snapshot.isSlingDragging = false;
    this.snapshot.chargePower = 0.68;
    this.emit();
  }

  updateChargePower(power: number) {
    this.snapshot.chargePower = Math.max(0.05, Math.min(1, power));
    this.emit();
  }

  beginSimulation() {
    this.snapshot.isSlingDragging = false;
    this.snapshot.shotBonusBanner = '';
    if (this.snapshot.shootout) {
      this.snapshot.shootout.phase = 'SHOOTING';
      this.snapshot.shootout.statusText = 'Ball in play...';
    }
    if (this.snapshot.cup) {
      this.snapshot.cup.phase = 'SHOOTING';
      this.snapshot.cup.statusText = 'Ball in play...';
    }
    if (this.snapshot.fullMatch) {
      this.snapshot.fullMatch.phase = 'SHOOTING';
      this.snapshot.fullMatch.statusText = 'Ball in play...';
    }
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
    if (this.snapshot.mode === 'practice' || this.snapshot.mode === 'full_match') {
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
      cur === 'LEVEL_COMPLETE' ||
      cur === 'FAILED' ||
      cur === 'AIMING' ||
      cur === 'PLACING' ||
      cur === 'GOAL'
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
