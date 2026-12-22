import React, { useState } from 'react';
import {
  ArrowUp,
  Award,
  Bookmark,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  CloudLightning,
  CloudRain,
  Compass,
  Crosshair,
  Edit3,
  Eye,
  Flame,
  Grid,
  HelpCircle,
  Lightbulb,
  Link2,
  Map as MapIcon,
  MoveHorizontal,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Shield,
  Shirt,
  Sparkles,
  Star,
  Sun,
  Target,
  Trash2,
  Trophy,
  Users,
  Video,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import {
  CUP_BRACKET_ROUNDS,
  DEFAULT_LIGHTING_LEVEL,
  FULL_MATCH_FORMATIONS,
  PITCH_THEMES,
  STADIUM_LIGHTING_PRESETS,
  WEATHER_MODE_DEFS,
} from '../catalog/items';
import { EditorDraft, GameController } from '../controllers/GameController';
import { GameSnapshot } from '../managers/GameStateManager';
import {
  CameraViewPreset,
  CustomLevelData,
  FullMatchFormationId,
  FullMatchOpponent,
  FullMatchTacticalMode,
  GOAL_BLOCKER_LABELS,
  LevelData,
  SaveData,
  ShootoutOpponent,
  ShotTechnique,
} from '../types/game';
import { LockerModal } from './LockerModal';
import { MapEditorDock } from './MapEditorDock';
import { MapThumbnail } from './MapThumbnail';
import { ReplayDock } from './ReplayDock';
import { SavedShotsModal } from './SavedShotsModal';
import { TrophyLeaderboardModal } from './TrophyLeaderboardModal';

interface UIManagerProps {
  controller: GameController | null;
  snapshot: GameSnapshot;
  saveData: SaveData;
  levels: LevelData[];
  currentLevel: LevelData;
  editorDraft: EditorDraft | null;
}

const CHAPTERS: Array<{ label: string; minId: number; maxId: number }> = [
  { label: 'All (1–80)', minId: 1, maxId: 80 },
  { label: 'Core (1–15)', minId: 1, maxId: 15 },
  { label: 'Corners (16–25)', minId: 16, maxId: 25 },
  { label: 'Split Goal (26–35)', minId: 26, maxId: 35 },
  { label: 'High/Low (36–45)', minId: 36, maxId: 45 },
  { label: 'Banks (46–55)', minId: 46, maxId: 55 },
  { label: 'Finals (56–65)', minId: 56, maxId: 65 },
  { label: 'Bounce Lab (66–70)', minId: 66, maxId: 70 },
  { label: 'Pro Tactics (71–80)', minId: 71, maxId: 80 },
];

const TECHNIQUE_OPTIONS: Array<{
  id: ShotTechnique;
  label: string;
  hint: string;
}> = [
  { id: 'standard', label: 'Std', hint: 'Standard curl & loft balance' },
  { id: 'topspin', label: 'Dip', hint: 'Topspin dip: clears walls then drops fast under the bar' },
  { id: 'knuckle', label: 'Knuck', hint: 'Knuckleball: low spin with unpredictable late wobble' },
];

export const UIManager: React.FC<UIManagerProps> = ({
  controller,
  snapshot,
  saveData,
  levels,
  currentLevel,
  editorDraft,
}) => {
  const [dockOpen, setDockOpen] = useState(true);
  const [showLevelSelect, setShowLevelSelect] = useState(false);
  const [levelTab, setLevelTab] = useState<'campaign' | 'custom'>('campaign');
  const [chapterIdx, setChapterIdx] = useState(0);
  const [showLocker, setShowLocker] = useState(false);
  const [showTrophies, setShowTrophies] = useState(false);
  const [showPitchLight, setShowPitchLight] = useState(false);
  const [showSavedShots, setShowSavedShots] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [shotSavedFlash, setShotSavedFlash] = useState(false);
  const [shotSharedFlash, setShotSharedFlash] = useState(false);
  const [activeCam, setActiveCam] = useState<CameraViewPreset>('default');
  const [showShootoutPicker, setShowShootoutPicker] = useState(false);
  const [showFullMatchPicker, setShowFullMatchPicker] = useState(false);
  const [selectedSubStarterId, setSelectedSubStarterId] = useState<string | null>(
    null
  );
  const [cupKeeperPose, setCupKeeperPoseState] = useState({
    x: 0,
    z: -7.65,
    angleDeg: 0,
  });

  const powerPct = Math.round(snapshot.chargePower * 100);
  const loftPct = Math.round(snapshot.loftRatio * 100);
  const loftLabel =
    loftPct === 0 ? 'Ground' : loftPct <= 55 ? 'Low Loft' : 'High Chip';
  const isChallenge = snapshot.mode === 'challenge';
  const isPractice = snapshot.mode === 'practice';
  const isShootout = snapshot.mode === 'shootout';
  const isDaily = snapshot.mode === 'daily';
  const isCup = snapshot.mode === 'cup';
  const isFullMatch = snapshot.mode === 'full_match';
  const shootout = snapshot.shootout;
  const cup = snapshot.cup;
  const fullMatch = snapshot.fullMatch;
  const isKeeperSetup =
    (isShootout && shootout?.phase === 'KEEPER_SETUP') ||
    (isCup && cup?.phase === 'KEEPER_SETUP');
  const isCpuTurn =
    (isShootout && shootout?.opponent === 'cpu' && shootout?.turn === 'p2') ||
    (isCup && cup?.turn === 'cpu' && cup?.phase === 'STRIKER_AIM') ||
    (isFullMatch &&
      fullMatch?.opponent === 'cpu' &&
      fullMatch?.turn === 'p2');
  const isEditor = snapshot.state === 'EDITOR';
  const isReplay = snapshot.state === 'REPLAY';
  const isTestingCustom = controller?.isTestingCustomMap() ?? false;

  const liveCupKeeperPose =
    isCup && cup?.phase === 'KEEPER_SETUP'
      ? controller?.getCupKeeperPose() ?? cupKeeperPose
      : cupKeeperPose;

  const fullMatchBaseDeg =
    isFullMatch && fullMatch?.turn === 'p2' ? 180 : 0;
  const displayAngleDeg =
    fullMatchBaseDeg === 180
      ? (((snapshot.strikerAngleDeg - 180 + 540) % 360) - 180)
      : snapshot.strikerAngleDeg;

  const formatMatchClock = (secs: number) => {
    const s = Math.max(0, Math.ceil(secs));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const canAdjust =
    snapshot.hasPlacedStriker &&
    !isKeeperSetup &&
    !(isShootout && shootout?.phase !== 'STRIKER_AIM') &&
    !(isCup && cup?.phase !== 'STRIKER_AIM') &&
    !(isFullMatch && fullMatch?.phase !== 'AIMING') &&
    !isCpuTurn &&
    (snapshot.state === 'AIMING' || snapshot.state === 'CHARGING');
  const canClearStriker =
    snapshot.hasPlacedStriker &&
    snapshot.state === 'AIMING' &&
    !isFullMatch &&
    !isKeeperSetup &&
    !isCpuTurn &&
    (!(isChallenge || isDaily) || snapshot.repositionsLeft > 0);

  const CAM_ORDER: CameraViewPreset[] = ['default', 'low', 'top', 'side'];
  const CAM_LABELS: Record<CameraViewPreset, string> = {
    default: 'Default',
    low: 'Low',
    top: 'Top',
    side: 'Side',
  };

  const handleCycleCamera = () => {
    const nextIdx = (CAM_ORDER.indexOf(activeCam) + 1) % CAM_ORDER.length;
    const nextPreset = CAM_ORDER[nextIdx];
    setActiveCam(nextPreset);
    controller?.setCameraPreset(nextPreset);
  };

  const handleSelectLevel = (id: number) => {
    setShowLevelSelect(false);
    setShowHint(false);
    controller?.loadLevel(id);
  };

  const handlePlayCustomLevel = (c: CustomLevelData) => {
    setShowLevelSelect(false);
    setShowHint(false);
    controller?.loadCustomLevel(c, 'challenge');
  };

  const handleToggleMode = (
    mode: 'challenge' | 'practice' | 'shootout' | 'full_match' | 'daily' | 'cup'
  ) => {
    if (mode === 'shootout') {
      setShowFullMatchPicker(false);
      setShowShootoutPicker(true);
      return;
    }
    if (mode === 'full_match') {
      setShowShootoutPicker(false);
      setShowFullMatchPicker(true);
      return;
    }
    setShowShootoutPicker(false);
    setShowFullMatchPicker(false);
    setShowHint(false);
    if (mode === 'cup') {
      controller?.startCupTournament(0);
      return;
    }
    if (mode === 'daily') {
      controller?.startDailyChallenge();
      return;
    }
    controller?.setMode(mode);
  };

  const handleStartShootout = (opponent: ShootoutOpponent) => {
    setShowShootoutPicker(false);
    setShowHint(false);
    controller?.startShootout(opponent);
  };

  const handleStartFullMatch = (opponent: FullMatchOpponent) => {
    setShowFullMatchPicker(false);
    setShowHint(false);
    setSelectedSubStarterId(null);
    controller?.startFullMatch(opponent);
  };

  const handleShootDown = (e: React.PointerEvent) => {
    e.preventDefault();
    if (!controller) return;
    if (!snapshot.hasPlacedStriker) {
      controller.autoPlaceBehindBall();
      return;
    }
    controller.beginChargeShot();
  };

  const handleShootUp = (e: React.PointerEvent) => {
    e.preventDefault();
    if (snapshot.state === 'CHARGING') {
      controller?.releaseChargeShot();
    }
  };

  const handleSaveEditor = () => {
    const res = controller?.saveEditorDraft();
    if (res) {
      setSavedNotice('Saved to My Maps!');
      window.setTimeout(() => setSavedNotice(''), 2200);
    }
  };

  const statusGuidance =
    isEditor || isReplay
      ? ''
      : isFullMatch && fullMatch
      ? fullMatch.phase === 'PAUSED' ||
        fullMatch.phase === 'HALFTIME' ||
        fullMatch.phase === 'MATCH_OVER'
        ? ''
        : fullMatch.statusText
      : isCup && cup
      ? cup.phase === 'ROUND_WIN' ||
        cup.phase === 'ROUND_LOSS' ||
        cup.phase === 'CHAMPION'
        ? ''
        : cup.statusText
      : isShootout && shootout
      ? shootout.phase === 'MATCH_OVER'
        ? ''
        : shootout.statusText
      : snapshot.state === 'PLACING'
      ? 'Click inside the ring to place striker — closer chips higher, farther drives flat'
      : snapshot.state === 'AIMING'
      ? snapshot.outcomeReason
        ? `${snapshot.outcomeReason} Pull back on card or hold Shoot.`
        : 'Pull back directly on the striker card to aim & shoot, or tune controls below'
      : snapshot.state === 'CHARGING'
      ? snapshot.isSlingDragging
        ? 'Pull back & steer to aim — drag back to center to cancel, release to kick!'
        : 'Charging power — release to strike!'
      : snapshot.state === 'SIMULATING'
      ? 'Ball in play...'
      : snapshot.state === 'GOAL'
      ? 'GOAL!'
      : '';

  const activeChapter = CHAPTERS[chapterIdx] ?? CHAPTERS[0];
  const filteredLevels = levels.filter(
    (l) => l.id >= activeChapter.minId && l.id <= activeChapter.maxId
  );

  const replayHistory = controller?.getReplayHistory() ?? [];
  const activeReplayRec = controller?.replayController.getActiveRecording();

  const fullMatchControlTeam: 'p1' | 'p2' =
    isFullMatch && fullMatch?.opponent === 'p2' ? fullMatch.turn : 'p1';
  const fullMatchControlTeamObj = fullMatch
    ? fullMatchControlTeam === 'p1'
      ? fullMatch.team1
      : fullMatch.team2
    : null;
  const fullMatchPausedTeamObj =
    fullMatch && fullMatch.pausedByTeam
      ? fullMatch.pausedByTeam === 'p1'
        ? fullMatch.team1
        : fullMatch.team2
      : null;

  return (
    <>
      {/* Top Minimalist Header */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
        {/* Left: Brand & Level Selector */}
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-lg border border-white/12 bg-[#16191F]/94 px-3.5 py-2 shadow-sm">
          <span className="font-display text-xl font-extrabold italic tracking-wide text-white whitespace-nowrap shrink-0">
            PAPER STRIKE 3D
          </span>
          <span className="h-4 w-px bg-white/15" aria-hidden="true" />
          <button
            type="button"
            disabled={isReplay}
            onClick={() => setShowLevelSelect(true)}
            className="flex items-center gap-1.5 text-xs font-medium text-slate-200 hover:text-white disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Grid className="h-3.5 w-3.5 text-blue-400" />
            <span className="font-mono tabular-nums">
              {isFullMatch
                ? '6V6'
                : isDaily
                ? 'DAILY'
                : isCup
                ? 'CUP'
                : currentLevel.isCustom
                ? 'CUSTOM'
                : `${String(currentLevel.id).padStart(2, '0')}/${levels.length}`}
            </span>
            <span className="hidden sm:inline text-slate-400">·</span>
            <span className="hidden sm:inline max-w-[160px] truncate">
              {currentLevel.title}
            </span>
          </button>
        </div>

        {/* Center: Campaign Meta OR Penalty Shootout OR Knockout Cup Scoreboard */}
        {!isEditor && !isReplay && isShootout && shootout && (
          <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-white/15 bg-[#16191F]/96 px-3.5 py-1.5 text-xs shadow-md">
            <div className="flex items-center gap-1.5">
              <span
                className={`font-bold ${
                  shootout.turn === 'p1' ? 'text-blue-400' : 'text-slate-300'
                }`}
              >
                P1
              </span>
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.max(5, shootout.round) }).map(
                  (_, i) => {
                    const mark = shootout.p1Marks[i];
                    return (
                      <span
                        key={i}
                        className={`h-2.5 w-2.5 rounded-full border ${
                          mark === 'goal'
                            ? 'border-emerald-400 bg-emerald-400'
                            : mark === 'miss'
                            ? 'border-rose-400 bg-rose-500/80'
                            : 'border-slate-600 bg-transparent'
                        }`}
                      />
                    );
                  }
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 rounded-md bg-[#0F1115] px-2.5 py-1 font-mono text-sm font-extrabold text-white tabular-nums">
              <span className="text-blue-400">{shootout.p1Score}</span>
              <span className="text-slate-500">-</span>
              <span className="text-amber-400">{shootout.p2Score}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.max(5, shootout.round) }).map(
                  (_, i) => {
                    const mark = shootout.p2Marks[i];
                    return (
                      <span
                        key={i}
                        className={`h-2.5 w-2.5 rounded-full border ${
                          mark === 'goal'
                            ? 'border-emerald-400 bg-emerald-400'
                            : mark === 'miss'
                            ? 'border-rose-400 bg-rose-500/80'
                            : 'border-slate-600 bg-transparent'
                        }`}
                      />
                    );
                  }
                )}
              </div>
              <span
                className={`font-bold ${
                  shootout.turn === 'p2' ? 'text-amber-400' : 'text-slate-300'
                }`}
              >
                {shootout.opponent === 'cpu' ? 'CPU' : 'P2'}
              </span>
            </div>

            <span className="hidden sm:inline-block rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {shootout.round > 5 ? `SD ${shootout.round}` : `R${shootout.round}/5`}
            </span>
          </div>
        )}

        {!isEditor && !isReplay && isCup && cup && (
          <div className="pointer-events-auto flex items-center gap-2.5 rounded-lg border border-amber-400/25 bg-[#16191F]/96 px-3.5 py-1.5 text-xs shadow-md">
            <span className="hidden sm:inline rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
              {cup.roundName}
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className={`font-bold ${
                  cup.turn === 'p1' ? 'text-blue-400' : 'text-slate-300'
                }`}
              >
                YOU
              </span>
              <div className="flex items-center gap-1">
                {Array.from({
                  length: Math.max(cup.kicksPerTeam, cup.playerMarks.length),
                }).map((_, i) => {
                  const mark = cup.playerMarks[i];
                  return (
                    <span
                      key={i}
                      className={`h-2.5 w-2.5 rounded-full border ${
                        mark === 'goal'
                          ? 'border-emerald-400 bg-emerald-400'
                          : mark === 'miss'
                          ? 'border-rose-400 bg-rose-500/80'
                          : 'border-slate-600 bg-transparent'
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-1.5 rounded-md bg-[#0F1115] px-2 py-0.5 font-mono text-sm font-extrabold text-white tabular-nums">
              <span className="text-blue-400">{cup.playerScore}</span>
              <span className="text-slate-500">-</span>
              <span className="text-amber-400">{cup.cpuScore}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1">
                {Array.from({
                  length: Math.max(cup.kicksPerTeam, cup.cpuMarks.length),
                }).map((_, i) => {
                  const mark = cup.cpuMarks[i];
                  return (
                    <span
                      key={i}
                      className={`h-2.5 w-2.5 rounded-full border ${
                        mark === 'goal'
                          ? 'border-emerald-400 bg-emerald-400'
                          : mark === 'miss'
                          ? 'border-rose-400 bg-rose-500/80'
                          : 'border-slate-600 bg-transparent'
                      }`}
                    />
                  );
                })}
              </div>
              <span
                className={`max-w-[85px] truncate font-bold ${
                  cup.turn === 'cpu' ? 'text-amber-400' : 'text-slate-300'
                }`}
              >
                {cup.opponentName}
              </span>
            </div>

            <span className="hidden md:inline font-mono text-[10px] font-bold text-emerald-400 tabular-nums">
              {cup.totalCupPoints} pts
            </span>
          </div>
        )}

        {!isEditor && !isReplay && isFullMatch && fullMatch && (
          <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-white/15 bg-[#16191F]/96 px-3.5 py-1.5 text-xs shadow-md">
            <div className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-slate-300 tabular-nums">
              <span>{fullMatch.half === 1 ? '1H' : '2H'}</span>
              <span className="text-slate-500">·</span>
              <span className="text-white">
                {formatMatchClock(fullMatch.halfSecondsLeft)}
              </span>
            </div>

            <span className="h-4 w-px bg-white/12" aria-hidden="true" />

            <div className="flex items-center gap-2">
              <span
                className={`font-bold ${
                  fullMatch.turn === 'p1' ? 'text-blue-400' : 'text-slate-300'
                }`}
              >
                {fullMatch.team1.name}
              </span>
              <div className="flex items-center gap-1.5 rounded-md bg-[#0F1115] px-2.5 py-0.5 font-mono text-sm font-extrabold text-white tabular-nums">
                <span className="text-blue-400">{fullMatch.team1.score}</span>
                <span className="text-slate-500">-</span>
                <span className="text-amber-400">{fullMatch.team2.score}</span>
              </div>
              <span
                className={`font-bold ${
                  fullMatch.turn === 'p2' ? 'text-amber-400' : 'text-slate-300'
                }`}
              >
                {fullMatch.team2.name}
              </span>
            </div>

            <span className="h-4 w-px bg-white/12" aria-hidden="true" />

            <div
              className={`flex items-center gap-1 font-mono text-xs font-bold tabular-nums ${
                Math.ceil(fullMatch.turnSecondsLeft) <= 5
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }`}
              title="15s Shot Clock"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>{Math.ceil(fullMatch.turnSecondsLeft)}s</span>
            </div>

            <span className="hidden lg:inline font-mono text-[11px] text-slate-400 tabular-nums">
              TO {fullMatch.team1.pausesLeft}·{fullMatch.team2.pausesLeft}
            </span>
          </div>
        )}

        {!isEditor && !isReplay && !isShootout && !isCup && !isFullMatch && (
          <div className="pointer-events-auto hidden xl:flex items-center gap-3 rounded-lg border border-white/12 bg-[#16191F]/94 px-4 py-2 text-xs text-slate-300 shadow-sm">
            <span className="font-medium text-white">{currentLevel.category}</span>
            {currentLevel.goalBlocker && currentLevel.goalBlocker !== 'none' && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-sky-300 font-medium">
                  {GOAL_BLOCKER_LABELS[currentLevel.goalBlocker]}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            {isChallenge || isDaily ? (
              <span className="font-mono tabular-nums">
                Placements:{' '}
                <strong
                  className={
                    snapshot.repositionsLeft === 0
                      ? 'text-red-400'
                      : 'text-emerald-400'
                  }
                >
                  {snapshot.hasUsedInitialPlacement
                    ? snapshot.repositionsLeft
                    : `${snapshot.repositionsLeft}+1`}
                </strong>
              </span>
            ) : (
              <span className="font-medium text-emerald-400">
                Practice · Trajectory Preview
              </span>
            )}
            {currentLevel.goalTargets && currentLevel.goalTargets.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="flex items-center gap-1 text-amber-300 font-medium">
                  <Target className="h-3 w-3" />
                  <span>
                    {currentLevel.goalTargets.length} Ring
                    {currentLevel.goalTargets.length > 1 ? 's' : ''}
                  </span>
                </span>
              </>
            )}
            {currentLevel.sideRails && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300">Side Rails</span>
              </>
            )}
          </div>
        )}

        {/* Right: Locker + Studio + Trophies + Shots + Replay + Modes + Reset + Weather + Sound + Help */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 shrink-0">
          {isTestingCustom && !isEditor && (
            <button
              type="button"
              onClick={() => controller?.returnFromTestToEditor()}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span>Back to Editor</span>
            </button>
          )}

          {!isEditor && !isReplay && (
            <>
              <button
                type="button"
                onClick={() => setShowLocker(true)}
                className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#16191F]/94 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-[#222730] hover:text-white cursor-pointer whitespace-nowrap"
              >
                <Shirt className="h-3.5 w-3.5 text-sky-400" />
                <span className="hidden sm:inline">Locker</span>
              </button>

              <button
                type="button"
                onClick={() => controller?.enterMapEditor()}
                className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#16191F]/94 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-[#222730] hover:text-white cursor-pointer whitespace-nowrap"
              >
                <MapIcon className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden sm:inline">Studio</span>
              </button>

              <button
                type="button"
                onClick={() => setShowTrophies(true)}
                title="Trophy Room & Ranked Standings"
                className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#16191F]/94 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-[#222730] hover:text-white cursor-pointer whitespace-nowrap"
              >
                <Trophy className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden md:inline">Trophies</span>
                {saveData.cupTrophies > 0 && (
                  <span className="rounded bg-amber-500/20 px-1 font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                    {saveData.cupTrophies}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowSavedShots(true)}
                className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#16191F]/94 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-[#222730] hover:text-white cursor-pointer whitespace-nowrap"
              >
                <Bookmark className="h-3.5 w-3.5 text-emerald-400" />
                <span className="hidden md:inline">
                  Shots ({saveData.savedShots.length})
                </span>
              </button>

              {snapshot.hasReplayAvailable && (
                <button
                  type="button"
                  onClick={() => controller?.openReplay()}
                  className="flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-[#16191F]/94 px-2.5 py-2 text-xs font-medium text-amber-300 hover:bg-[#222730] cursor-pointer whitespace-nowrap"
                >
                  <Video className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Replay</span>
                </button>
              )}

              <div className="flex items-center rounded-lg border border-white/12 bg-[#16191F]/94 p-1">
                <button
                  type="button"
                  onClick={() => handleToggleMode('challenge')}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    isChallenge
                      ? 'bg-[#2563EB] text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Challenge
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleMode('practice')}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    isPractice
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Practice
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleMode('shootout')}
                  className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    isShootout
                      ? 'bg-amber-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Shootout
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleMode('full_match')}
                  className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    isFullMatch
                      ? 'bg-indigo-600 text-white font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Users className="h-3 w-3 hidden sm:inline" />
                  <span>6v6</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleMode('daily')}
                  className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    isDaily
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Calendar className="h-3 w-3 hidden sm:inline" />
                  <span>Daily</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleMode('cup')}
                  className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    isCup
                      ? 'bg-orange-500 text-slate-950 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  <Award className="h-3 w-3 hidden sm:inline" />
                  <span>Cup</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowHint(false);
                  controller?.resetCurrentLevel();
                }}
                title="Reset Level"
                className="flex items-center gap-1 rounded-lg border border-white/12 bg-[#16191F]/94 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-[#222730] hover:text-white cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Reset</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setShowPitchLight((v) => !v)}
            title="Weather, Wind Gusts & Stadium Lighting"
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium cursor-pointer whitespace-nowrap ${
              showPitchLight
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                : 'border-white/12 bg-[#16191F]/94 text-slate-200 hover:bg-[#222730] hover:text-white'
            }`}
          >
            {snapshot.activeWeather === 'storm' ? (
              <CloudLightning className="h-3.5 w-3.5 text-indigo-300" />
            ) : snapshot.activeWeather === 'rain' ? (
              <CloudRain className="h-3.5 w-3.5 text-sky-300" />
            ) : snapshot.activeWeather === 'breezy' ? (
              <Wind className="h-3.5 w-3.5 text-cyan-300" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-amber-300" />
            )}
            {snapshot.wind.speedKmh > 0 ? (
              <span className="flex items-center gap-1 font-mono text-[11px] tabular-nums">
                <ArrowUp
                  className="h-3 w-3 text-cyan-300 transition-transform duration-300"
                  style={{ transform: `rotate(${snapshot.wind.angleDeg}deg)` }}
                />
                <span>{snapshot.wind.speedKmh} km/h</span>
              </span>
            ) : (
              <span className="hidden md:inline text-[11px] text-slate-300">
                Calm
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => controller?.toggleMute()}
            aria-label={saveData.soundMuted ? 'Unmute sound' : 'Mute sound'}
            className="rounded-lg border border-white/12 bg-[#16191F]/94 p-2 text-slate-200 hover:bg-[#222730] hover:text-white cursor-pointer"
          >
            {saveData.soundMuted ? (
              <VolumeX className="h-4 w-4 text-slate-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-emerald-400" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowHelp(true)}
            aria-label="Controls and Rules"
            className="rounded-lg border border-white/12 bg-[#16191F]/94 p-2 text-slate-200 hover:bg-[#222730] hover:text-white cursor-pointer"
          >
            <HelpCircle className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Quick Weather, Wind Gusts, Stadium Lighting & Pitch Surface Popover */}
      {showPitchLight && (
        <div className="pointer-events-auto fixed right-4 top-16 z-30 max-h-[82vh] w-80 overflow-y-auto rounded-xl border border-white/15 bg-[#16191F]/98 p-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-white">
              <Wind className="h-3.5 w-3.5 text-cyan-300" />
              <span>Atmosphere &amp; Stadium Light</span>
            </span>
            <button
              type="button"
              onClick={() => setShowPitchLight(false)}
              className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Weather & Wind Section */}
          <div className="mt-3 rounded-lg border border-white/10 bg-[#0F1115] p-2.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-200">
                Weather &amp; Wind Gusts
              </span>
              <div className="flex items-center gap-1.5">
                {snapshot.wind.speedKmh > 0 ? (
                  <span className="flex items-center gap-1 font-mono text-cyan-300 tabular-nums">
                    <ArrowUp
                      className="h-3 w-3"
                      style={{
                        transform: `rotate(${snapshot.wind.angleDeg}deg)`,
                      }}
                    />
                    {snapshot.wind.speedKmh} km/h
                  </span>
                ) : (
                  <span className="font-mono text-slate-400">Calm (0 km/h)</span>
                )}
                <button
                  type="button"
                  onClick={() => controller?.rollNewWindGust()}
                  title="Roll a fresh wind gust direction & strength"
                  className="flex items-center gap-1 rounded border border-white/12 bg-[#16191F] px-1.5 py-0.5 text-[10px] text-slate-200 hover:text-white cursor-pointer"
                >
                  <RefreshCw className="h-2.5 w-2.5" />
                  <span>Gust</span>
                </button>
              </div>
            </div>

            <div className="mt-2 grid grid-cols-5 gap-1">
              {WEATHER_MODE_DEFS.map((wd) => {
                const active = snapshot.weatherMode === wd.id;
                return (
                  <button
                    key={wd.id}
                    type="button"
                    onClick={() => controller?.setWeatherMode(wd.id)}
                    title={wd.description}
                    className={`flex flex-col items-center gap-1 rounded-md border py-1.5 text-[10px] font-medium cursor-pointer ${
                      active
                        ? 'border-sky-400 bg-sky-500/20 text-white'
                        : 'border-white/10 bg-[#16191F] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {wd.id === 'dynamic' ? (
                      <Sparkles className="h-3.5 w-3.5 text-sky-300" />
                    ) : wd.id === 'clear' ? (
                      <Sun className="h-3.5 w-3.5 text-amber-300" />
                    ) : wd.id === 'breezy' ? (
                      <Wind className="h-3.5 w-3.5 text-cyan-300" />
                    ) : wd.id === 'rain' ? (
                      <CloudRain className="h-3.5 w-3.5 text-blue-300" />
                    ) : (
                      <CloudLightning className="h-3.5 w-3.5 text-indigo-300" />
                    )}
                    <span>{wd.shortLabel}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[10px] text-slate-400">
              Airborne chips catch crosswinds and curve mid-flight; corner flags show wind direction.
            </p>
          </div>

          {/* Stadium Lighting Presets */}
          <div className="mt-3">
            <p className="text-[11px] font-semibold text-slate-300">
              Stadium Lighting
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {STADIUM_LIGHTING_PRESETS.map((lp) => {
                const active = lp.id === snapshot.lightingPresetId;
                return (
                  <button
                    key={lp.id}
                    type="button"
                    onClick={() => controller?.setLightingPreset(lp.id)}
                    className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-left text-[11px] cursor-pointer ${
                      active
                        ? 'border-amber-400 bg-amber-500/20 text-white'
                        : 'border-white/10 bg-[#0F1115] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <span
                      className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border border-white/25"
                      style={{ backgroundColor: lp.swatchHex }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: lp.accentHex }}
                      />
                    </span>
                    <span className="truncate">{lp.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Brightness / Glare Intensity Slider */}
          <div className="mt-3">
            <div className="flex items-center justify-between text-[11px] text-slate-300">
              <span>Lighting Intensity</span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-amber-300">
                  {Math.round(saveData.lightingLevel * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() =>
                    controller?.setLightingLevel(DEFAULT_LIGHTING_LEVEL)
                  }
                  className="text-[10px] text-slate-400 hover:text-white underline cursor-pointer"
                >
                  78%
                </button>
              </div>
            </div>
            <input
              type="range"
              min={35}
              max={130}
              step={1}
              value={Math.round(saveData.lightingLevel * 100)}
              onChange={(e) =>
                controller?.setLightingLevel(Number(e.target.value) / 100)
              }
              aria-label="Quick stadium lighting intensity"
              className="mt-1.5 w-full accent-amber-400 cursor-pointer"
            />
          </div>

          {/* Pitch Surface */}
          <div className="mt-3">
            <p className="text-[11px] font-semibold text-slate-300">
              Pitch Surface
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {PITCH_THEMES.map((pt) => {
                const active = pt.id === saveData.selectedPitchId;
                return (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => controller?.selectPitchTheme(pt.id)}
                    className={`flex items-center gap-2 rounded-md border px-2 py-1.5 text-left text-[11px] cursor-pointer ${
                      active
                        ? 'border-blue-500 bg-blue-500/20 text-white'
                        : 'border-white/10 bg-[#0F1115] text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-sm border-2"
                      style={{
                        backgroundColor: pt.stripeDark,
                        borderColor: pt.borderMid,
                      }}
                    />
                    <span className="truncate">{pt.name.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Guidance Prompt & Hint Strip */}
      {statusGuidance &&
        snapshot.state !== 'LEVEL_COMPLETE' &&
        snapshot.state !== 'FAILED' && (
          <div className="pointer-events-none absolute inset-x-0 top-16 z-10 flex justify-center px-4">
            <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-white/10 bg-[#16191F]/90 px-3.5 py-1.5 text-xs text-slate-200 shadow-sm">
              <span>{statusGuidance}</span>
              {!currentLevel.isCustom && !isCup && !isShootout && !isFullMatch && (
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  className="flex items-center gap-1 text-amber-300 hover:text-amber-200 font-medium cursor-pointer whitespace-nowrap"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>{showHint ? 'Hide Hint' : 'Hint'}</span>
                </button>
              )}
            </div>
          </div>
        )}

      {/* Shot Bonus Toast (1-2 Wall-Pass or Goal Target Ring) */}
      {snapshot.shotBonusBanner && !isEditor && !isReplay && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-20 flex justify-center px-4">
          <div className="flex items-center gap-2 rounded-lg border border-amber-400/50 bg-[#16191F]/96 px-4 py-1.5 text-xs font-bold tracking-wide text-amber-300 shadow-lg">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>{snapshot.shotBonusBanner}</span>
          </div>
        </div>
      )}

      {showHint && !isEditor && !isReplay && (
        <div className="pointer-events-none absolute inset-x-0 top-26 z-10 flex justify-center px-4">
          <div className="pointer-events-auto max-w-lg rounded-lg border border-amber-400/30 bg-[#16191F]/95 px-4 py-2.5 text-xs text-amber-100 shadow-md">
            <div className="flex items-start justify-between gap-3">
              <p>{currentLevel.hint}</p>
              {!isChallenge && !isDaily && !currentLevel.isCustom && (
                <button
                  type="button"
                  onClick={() => controller?.applyPracticeHintSetup()}
                  className="shrink-0 rounded-md bg-amber-500/20 px-2.5 py-1 font-medium text-amber-200 hover:bg-amber-500/30 cursor-pointer whitespace-nowrap"
                >
                  Load Setup
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Goal Flash Banner */}
      {snapshot.state === 'GOAL' && (
        <div className="pointer-events-none absolute inset-x-0 top-28 z-20 flex justify-center px-4">
          <div className="animate-goal-pop rounded-xl border border-emerald-400/40 bg-[#16191F]/96 px-10 py-4 text-center shadow-2xl">
            <p className="font-display text-5xl font-extrabold italic tracking-wider text-emerald-400">
              GOAL!
            </p>
            <p className="mt-1 text-xs font-medium text-slate-300">
              {isFullMatch && fullMatch
                ? `${
                    fullMatch.lastGoalTeam === 'p2'
                      ? fullMatch.team2.name
                      : fullMatch.team1.name
                  } Scores!`
                : `${currentLevel.title} Cleared`}
            </p>
          </div>
        </div>
      )}

      {/* Map Editor Dock */}
      {isEditor && editorDraft && (
        <MapEditorDock
          draft={editorDraft}
          savedNotice={savedNotice}
          onUpdateDraft={(patch) => controller?.updateEditorDraft(patch)}
          onUpdateObstacle={(id, patch) =>
            controller?.updateEditorObstacle(id, patch)
          }
          onDeleteObstacle={(id) => controller?.deleteEditorObstacle(id)}
          onTestPlay={() => controller?.testPlayEditorDraft()}
          onSave={handleSaveEditor}
          onExit={() => controller?.exitMapEditor()}
        />
      )}

      {/* Multi-Angle Slow-Motion Replay Dock */}
      {isReplay && (
        <ReplayDock
          paused={snapshot.replayPaused}
          speed={snapshot.replaySpeed}
          angle={snapshot.replayAngle}
          progress={snapshot.replayProgress}
          duration={snapshot.replayDuration}
          outcomeLabel={snapshot.replayOutcomeLabel}
          history={replayHistory}
          activeRecordingId={activeReplayRec?.id}
          canSaveShot={Boolean(activeReplayRec?.shotSetup)}
          onTogglePause={() => controller?.toggleReplayPause()}
          onSetSpeed={(s) => controller?.setReplaySpeed(s)}
          onSetAngle={(a) => controller?.setReplayCameraAngle(a)}
          onSeek={(p) => controller?.seekReplayProgress(p)}
          onSelectRecording={(id) => controller?.openReplay(id)}
          onSaveShot={() => Boolean(controller?.saveActiveShot())}
          onCopyShareLink={() => Boolean(controller?.copyActiveShotShareLink())}
          onClose={() => controller?.closeReplay()}
        />
      )}

      {/* Collapsible Bottom Control Dock (Gameplay Mode) */}
      {!isEditor && !isReplay && (
        <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex flex-col items-center px-3">
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            className="pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-md border border-white/12 bg-[#16191F]/94 px-3 py-1 text-xs font-medium text-slate-300 hover:bg-[#222730] hover:text-white cursor-pointer"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>Hide Controls</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>Show Controls</span>
              </>
            )}
          </button>

          {dockOpen && isKeeperSetup && (shootout || cup) && (
            <div className="pointer-events-auto flex w-full max-w-[780px] flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-[#16191F]/96 px-4 py-3 shadow-xl">
              <div className="flex items-center gap-2 text-xs text-amber-200">
                <Shield className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="font-semibold">
                  {isCup && cup
                    ? `Defend vs ${cup.opponentName} — Your Keeper`
                    : shootout?.opponent === 'cpu'
                    ? 'Your Keeper Setup'
                    : shootout?.turn === 'p1'
                    ? 'Player 2 Keeper Setup'
                    : 'Player 1 Keeper Setup'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-[11px] text-slate-300">
                  <span>Position X</span>
                  <input
                    type="range"
                    min={-138}
                    max={138}
                    step={4}
                    value={Math.round(
                      (isCup
                        ? liveCupKeeperPose.x
                        : shootout?.keeperX ?? 0) * 100
                    )}
                    onChange={(e) => {
                      const nx = Number(e.target.value) / 100;
                      if (isCup) {
                        const nextPose = { ...liveCupKeeperPose, x: nx };
                        setCupKeeperPoseState(nextPose);
                        controller?.setCupKeeperPose(
                          nextPose.x,
                          nextPose.z,
                          nextPose.angleDeg
                        );
                      } else if (shootout) {
                        controller?.setShootoutKeeperPose(
                          nx,
                          shootout.keeperZ,
                          shootout.keeperAngleDeg
                        );
                      }
                    }}
                    className="w-24 accent-amber-400 cursor-pointer"
                  />
                </label>

                <label className="flex items-center gap-2 text-[11px] text-slate-300">
                  <span>Angle</span>
                  <input
                    type="range"
                    min={-32}
                    max={32}
                    step={2}
                    value={
                      isCup
                        ? liveCupKeeperPose.angleDeg
                        : shootout?.keeperAngleDeg ?? 0
                    }
                    onChange={(e) => {
                      const na = Number(e.target.value);
                      if (isCup) {
                        const nextPose = { ...liveCupKeeperPose, angleDeg: na };
                        setCupKeeperPoseState(nextPose);
                        controller?.setCupKeeperPose(
                          nextPose.x,
                          nextPose.z,
                          nextPose.angleDeg
                        );
                      } else if (shootout) {
                        controller?.setShootoutKeeperPose(
                          shootout.keeperX,
                          shootout.keeperZ,
                          na
                        );
                      }
                    }}
                    className="w-20 accent-amber-400 cursor-pointer"
                  />
                  <span className="w-8 font-mono text-amber-300">
                    {isCup
                      ? liveCupKeeperPose.angleDeg
                      : shootout?.keeperAngleDeg ?? 0}
                    °
                  </span>
                </label>
              </div>

              <button
                type="button"
                onClick={() =>
                  isCup
                    ? controller?.confirmCupKeeperSetup()
                    : controller?.confirmShootoutKeeperSetup()
                }
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
              >
                {isCup || shootout?.opponent === 'cpu'
                  ? 'Defend Kick'
                  : 'Lock Keeper'}
              </button>
            </div>
          )}

          {dockOpen && !isKeeperSetup && (
            <div className="pointer-events-auto flex w-full max-w-[1040px] flex-wrap items-center justify-between gap-2 rounded-xl border border-white/12 bg-[#16191F]/95 px-3.5 py-2.5 shadow-xl">
              {/* Group 1: Cam + Aim Face + Shot Technique + Clear */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCycleCamera}
                  title="Cycle Camera View (Default / Low / Top / Side)"
                  className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0F1115] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-white/25 hover:text-white cursor-pointer whitespace-nowrap"
                >
                  <Eye className="h-3.5 w-3.5 text-sky-400" />
                  <span>Cam: {CAM_LABELS[activeCam]}</span>
                </button>

                {!isFullMatch && (
                  <button
                    type="button"
                    onClick={() =>
                      controller?.setPlacementFaceMode(
                        snapshot.placementFaceMode === 'ball' ? 'goal' : 'ball'
                      )
                    }
                    title="Toggle whether clicking places striker facing Ball center or Goal Line"
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap ${
                      snapshot.placementFaceMode === 'goal'
                        ? 'border-amber-400/40 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-[#0F1115] text-slate-200 hover:border-white/25'
                    }`}
                  >
                    Aim: {snapshot.placementFaceMode === 'ball' ? 'Ball' : 'Goal'}
                  </button>
                )}

                {isFullMatch && fullMatch && fullMatchControlTeamObj && (
                  <div
                    className="flex items-center rounded-lg border border-white/10 bg-[#0F1115] p-0.5"
                    title="Off-ball team movement stance (Auto switches by possession, or lock Attack / Defend)"
                  >
                    {(['auto', 'attack', 'defend'] as FullMatchTacticalMode[]).map(
                      (modeOpt) => {
                        const active =
                          fullMatchControlTeamObj.tacticalMode === modeOpt;
                        const label =
                          modeOpt === 'auto'
                            ? `Auto (${fullMatchControlTeamObj.resolvedStance === 'attack' ? 'ATK' : 'DEF'})`
                            : modeOpt === 'attack'
                            ? 'Attack'
                            : 'Defend';
                        return (
                          <button
                            key={modeOpt}
                            type="button"
                            onClick={() =>
                              controller?.setFullMatchTactics(
                                fullMatchControlTeam,
                                modeOpt
                              )
                            }
                            className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                              active
                                ? modeOpt === 'attack'
                                  ? 'bg-emerald-600 text-white'
                                  : modeOpt === 'defend'
                                  ? 'bg-amber-500 text-slate-950'
                                  : 'bg-indigo-600 text-white'
                                : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      }
                    )}
                  </div>
                )}

                {/* Shot Technique Selector */}
                <div
                  className="flex items-center rounded-lg border border-white/10 bg-[#0F1115] p-0.5"
                  title="Select Shot Technique (Standard / Topspin Dip / Knuckleball)"
                >
                  {TECHNIQUE_OPTIONS.map((tech) => {
                    const active = snapshot.shotTechnique === tech.id;
                    return (
                      <button
                        key={tech.id}
                        type="button"
                        disabled={
                          isCpuTurn ||
                          snapshot.state === 'SIMULATING' ||
                          snapshot.state === 'GOAL'
                        }
                        onClick={() => controller?.setShotTechnique(tech.id)}
                        title={tech.hint}
                        className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-45 ${
                          active
                            ? tech.id === 'topspin'
                              ? 'bg-emerald-600 text-white'
                              : tech.id === 'knuckle'
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-blue-600 text-white'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {tech.label}
                      </button>
                    );
                  })}
                </div>

                {canClearStriker && (
                  <button
                    type="button"
                    onClick={() => controller?.clearStrikerPlacement()}
                    title="Clear current striker placement"
                    className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0F1115] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-red-400/40 hover:text-red-300 cursor-pointer whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              {/* Group 2: Paper Contact Edge + Card Angle */}
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0F1115] px-2 py-1"
                  title="Slide striker laterally to hit with Left Edge, Center, or Right Edge"
                >
                  <MoveHorizontal className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                  <span className="text-[11px] text-slate-400">Edge</span>
                  <button
                    type="button"
                    disabled={!canAdjust}
                    onClick={() => controller?.setStrikerEdgeOffset(-0.46)}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer disabled:opacity-40 ${
                      snapshot.strikerEdgeOffset < -0.18
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    L
                  </button>
                  <input
                    type="range"
                    min={-56}
                    max={56}
                    step={2}
                    disabled={!canAdjust}
                    value={Math.round(snapshot.strikerEdgeOffset * 100)}
                    onChange={(e) =>
                      controller?.setStrikerEdgeOffset(
                        Number(e.target.value) / 100
                      )
                    }
                    aria-label="Paper card contact edge offset"
                    className="w-16 accent-amber-400 disabled:opacity-40 cursor-pointer"
                  />
                  <button
                    type="button"
                    disabled={!canAdjust}
                    onClick={() => controller?.setStrikerEdgeOffset(0)}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer disabled:opacity-40 ${
                      Math.abs(snapshot.strikerEdgeOffset) <= 0.18
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    C
                  </button>
                  <button
                    type="button"
                    disabled={!canAdjust}
                    onClick={() => controller?.setStrikerEdgeOffset(0.46)}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer disabled:opacity-40 ${
                      snapshot.strikerEdgeOffset > 0.18
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    R
                  </button>
                </div>

                <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0F1115] px-2 py-1">
                  <Compass className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                  <button
                    type="button"
                    disabled={!canAdjust}
                    onClick={() =>
                      controller?.setStrikerAngleDeg(
                        fullMatchBaseDeg +
                          Math.max(-85, displayAngleDeg - 4)
                      )
                    }
                    className="rounded px-1 py-0.5 text-[11px] font-mono text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  >
                    -4°
                  </button>
                  <input
                    type="range"
                    min={-85}
                    max={85}
                    step={1}
                    disabled={!canAdjust}
                    value={Math.max(-85, Math.min(85, displayAngleDeg))}
                    onChange={(e) =>
                      controller?.setStrikerAngleDeg(
                        fullMatchBaseDeg + Number(e.target.value)
                      )
                    }
                    aria-label="Striker card angle"
                    className="w-20 accent-blue-500 disabled:opacity-40 cursor-pointer"
                  />
                  <button
                    type="button"
                    disabled={!canAdjust}
                    onClick={() =>
                      controller?.setStrikerAngleDeg(
                        fullMatchBaseDeg +
                          Math.min(85, displayAngleDeg + 4)
                      )
                    }
                    className="rounded px-1 py-0.5 text-[11px] font-mono text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  >
                    +4°
                  </button>
                  <span className="w-8 text-right font-mono text-[11px] tabular-nums text-slate-200">
                    {displayAngleDeg}°
                  </span>
                  <button
                    type="button"
                    disabled={!canAdjust}
                    onClick={() => controller?.aimStrikerAtBall()}
                    title="Center angle toward ball"
                    className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-40 cursor-pointer"
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Group 3: Loft + Power + Shoot + Full Match Pause */}
              <div className="flex flex-1 min-w-[235px] items-center justify-end gap-2.5">
                <div className="flex flex-col items-end text-[11px] leading-tight whitespace-nowrap shrink-0">
                  <span className="text-slate-400">Loft</span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      loftPct === 0
                        ? 'text-slate-300'
                        : loftPct <= 55
                        ? 'text-sky-300'
                        : 'text-amber-300'
                    }`}
                  >
                    {loftLabel} · {loftPct}%
                  </span>
                </div>

                <div className="flex flex-col flex-1 max-w-[140px]">
                  <div className="flex items-center justify-between text-[11px] text-slate-300">
                    <span>{isPractice ? 'Preview' : 'Power'}</span>
                    <span className="font-mono font-bold tabular-nums text-amber-300">
                      {powerPct}%
                    </span>
                  </div>
                  {isPractice && canAdjust ? (
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={1}
                      value={powerPct}
                      onChange={(e) =>
                        controller?.setPreviewPower(Number(e.target.value) / 100)
                      }
                      aria-label="Preview shot power"
                      className="mt-1 w-full accent-emerald-400 cursor-pointer"
                    />
                  ) : (
                    <div className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-xs border border-white/10 bg-[#0A0C10]">
                      <div
                        className="h-full transition-all duration-75"
                        style={{
                          width: `${powerPct}%`,
                          backgroundColor:
                            powerPct > 82
                              ? '#EF4444'
                              : powerPct > 45
                              ? '#F59E0B'
                              : '#3B82F6',
                        }}
                      />
                      <span className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-white/20" />
                      <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-white/20" />
                      <span className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-white/20" />
                    </div>
                  )}
                </div>

                {isFullMatch && fullMatch && fullMatchControlTeamObj && (
                  <button
                    type="button"
                    disabled={
                      fullMatch.phase !== 'AIMING' ||
                      fullMatchControlTeamObj.pausesLeft <= 0 ||
                      isCpuTurn
                    }
                    onClick={() => {
                      setSelectedSubStarterId(null);
                      controller?.pauseFullMatch(fullMatchControlTeam);
                    }}
                    title="Call tactical pause to switch formation or substitute bench players (max 5 per team)"
                    className="flex items-center gap-1 rounded-lg border border-white/12 bg-[#0F1115] px-2.5 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/40 hover:text-amber-200 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Pause className="h-3.5 w-3.5 text-amber-400" />
                    <span>Pause ({fullMatchControlTeamObj.pausesLeft})</span>
                  </button>
                )}

                {isCpuTurn ? (
                  <div className="rounded-lg border border-amber-400/30 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-300 whitespace-nowrap">
                    CPU Turn...
                  </div>
                ) : !snapshot.hasPlacedStriker ? (
                  <button
                    type="button"
                    onClick={() => controller?.autoPlaceBehindBall()}
                    className="rounded-lg bg-slate-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-600 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Place Striker
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={
                      !canAdjust ||
                      (snapshot.state !== 'AIMING' &&
                        snapshot.state !== 'CHARGING')
                    }
                    onPointerDown={handleShootDown}
                    onPointerUp={handleShootUp}
                    onPointerLeave={handleShootUp}
                    onPointerCancel={handleShootUp}
                    className={`rounded-lg px-4 py-2 text-xs font-bold tracking-wide text-white transition-colors whitespace-nowrap shrink-0 select-none touch-none cursor-pointer disabled:opacity-45 ${
                      snapshot.state === 'CHARGING'
                        ? 'bg-amber-600'
                        : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                    }`}
                  >
                    {snapshot.state === 'CHARGING'
                      ? 'Release!'
                      : 'Hold to Shoot'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Level Complete / Daily Challenge Complete Modal */}
      {snapshot.state === 'LEVEL_COMPLETE' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#16191F] p-6 text-center shadow-2xl">
            <p className="text-xs font-medium text-emerald-400">
              {isDaily
                ? `Daily Challenge Cleared · ${snapshot.dailyDateKey}`
                : currentLevel.isCustom
                ? 'Custom Map Cleared'
                : `Level ${currentLevel.id} Complete`}
            </p>
            <h2 className="mt-1 font-display text-3xl font-extrabold tracking-wide text-white">
              {currentLevel.title}
            </h2>

            {isDaily ? (
              <div className="mt-4 flex items-center justify-center gap-3 rounded-lg border border-sky-400/30 bg-sky-500/10 px-4 py-3">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">
                    Daily Score
                  </p>
                  <p className="font-mono text-2xl font-extrabold text-emerald-400 tabular-nums">
                    {snapshot.dailyScore}
                  </p>
                </div>
                <span className="h-8 w-px bg-white/10" aria-hidden="true" />
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-slate-400">
                    Streak
                  </p>
                  <p className="flex items-center justify-center gap-1 font-mono text-xl font-bold text-orange-400 tabular-nums">
                    <Flame className="h-4 w-4" />
                    <span>{saveData.dailyStreak}d</span>
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex justify-center gap-2">
                {[1, 2, 3].map((s) => {
                  const earned =
                    snapshot.repositionsUsed === 0
                      ? 3
                      : snapshot.repositionsUsed <= 1
                      ? 2
                      : 1;
                  return (
                    <Star
                      key={s}
                      className={`h-7 w-7 ${
                        s <= earned
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-slate-700'
                      }`}
                    />
                  );
                })}
              </div>
            )}

            <p className="mt-3 text-xs text-slate-300">
              {isChallenge || isDaily
                ? `Repositions used: ${snapshot.repositionsUsed} / 3`
                : 'Completed in Practice Mode'}
            </p>

            {snapshot.hasReplayAvailable && (
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => controller?.openReplay()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/15 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                >
                  <Video className="h-4 w-4" />
                  <span>Watch Slow-Mo Replay</span>
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (controller?.saveActiveShot()) {
                        setShotSavedFlash(true);
                        window.setTimeout(() => setShotSavedFlash(false), 2000);
                      }
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/15 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                  >
                    {shotSavedFlash ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" />
                    )}
                    <span>{shotSavedFlash ? 'Saved!' : 'Save Shot'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (controller?.copyActiveShotShareLink()) {
                        setShotSharedFlash(true);
                        window.setTimeout(() => setShotSharedFlash(false), 2000);
                      }
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/15 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 cursor-pointer"
                  >
                    {shotSharedFlash ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" />
                    )}
                    <span>{shotSharedFlash ? 'Copied Link!' : 'Share Shot'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="mt-3 flex gap-3">
              <button
                type="button"
                onClick={() => controller?.resetCurrentLevel()}
                className="flex-1 rounded-lg border border-white/15 bg-[#0F1115] py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                Play Again
              </button>
              {isDaily ? (
                <button
                  type="button"
                  onClick={() => setShowTrophies(true)}
                  className="flex-1 rounded-lg bg-sky-600 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
                >
                  Standings
                </button>
              ) : isTestingCustom ? (
                <button
                  type="button"
                  onClick={() => controller?.returnFromTestToEditor()}
                  className="flex-1 rounded-lg bg-amber-500 py-2.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 cursor-pointer"
                >
                  Back to Editor
                </button>
              ) : !currentLevel.isCustom && currentLevel.id < levels.length ? (
                <button
                  type="button"
                  onClick={() => handleSelectLevel(currentLevel.id + 1)}
                  className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#2563EB] py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
                >
                  <span>Next Level</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowLevelSelect(true)}
                  className="flex-1 rounded-lg bg-emerald-600 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                >
                  All Levels
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Level Failed Modal */}
      {snapshot.state === 'FAILED' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#16191F] p-6 text-center shadow-2xl">
            <p className="text-xs font-medium text-red-400">
              Out of Repositions
            </p>
            <h2 className="mt-1 font-display text-3xl font-extrabold tracking-wide text-white">
              Shot Missed
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              {snapshot.outcomeReason || 'Try a different placement or spin angle.'}
            </p>

            {snapshot.hasReplayAvailable && (
              <div className="mt-4 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => controller?.openReplay()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/15 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                >
                  <Video className="h-4 w-4" />
                  <span>Inspect Replay</span>
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (controller?.saveActiveShot()) {
                        setShotSavedFlash(true);
                        window.setTimeout(() => setShotSavedFlash(false), 2000);
                      }
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/15 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25 cursor-pointer"
                  >
                    {shotSavedFlash ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Bookmark className="h-3.5 w-3.5" />
                    )}
                    <span>{shotSavedFlash ? 'Saved!' : 'Save Shot'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (controller?.copyActiveShotShareLink()) {
                        setShotSharedFlash(true);
                        window.setTimeout(() => setShotSharedFlash(false), 2000);
                      }
                    }}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/15 py-1.5 text-xs font-semibold text-sky-300 hover:bg-sky-500/25 cursor-pointer"
                  >
                    {shotSharedFlash ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" />
                    )}
                    <span>{shotSharedFlash ? 'Copied Link!' : 'Share'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="mt-3 flex gap-3">
              <button
                type="button"
                onClick={() => {
                  controller?.setMode('practice');
                  controller?.resetCurrentLevel();
                }}
                className="flex-1 rounded-lg border border-white/15 bg-[#0F1115] py-2.5 text-xs font-semibold text-emerald-300 hover:bg-slate-800 cursor-pointer"
              >
                Practice Mode
              </button>
              <button
                type="button"
                onClick={() => controller?.resetCurrentLevel()}
                className="flex-1 rounded-lg bg-[#2563EB] py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                Try Again
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Level Select & My Custom Maps Modal */}
      {showLevelSelect && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-white/15 bg-[#16191F] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                  Select Tabletop Challenge
                </h2>
                <p className="text-xs text-slate-400">
                  {levels.length} campaign levels + {saveData.customLevels.length} saved custom maps
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowLevelSelect(false)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Campaign vs Custom Maps Tabs */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setLevelTab('campaign')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    levelTab === 'campaign'
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#0F1115] text-slate-300 hover:text-white'
                  }`}
                >
                  Campaign ({levels.length})
                </button>
                <button
                  type="button"
                  onClick={() => setLevelTab('custom')}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                    levelTab === 'custom'
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#0F1115] text-slate-300 hover:text-white'
                  }`}
                >
                  My Custom Maps ({saveData.customLevels.length})
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowLevelSelect(false);
                  controller?.enterMapEditor();
                }}
                className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
              >
                <MapIcon className="h-3.5 w-3.5" />
                <span>Create New Map</span>
              </button>
            </div>

            {levelTab === 'campaign' ? (
              <>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {CHAPTERS.map((ch, idx) => (
                    <button
                      key={ch.label}
                      type="button"
                      onClick={() => setChapterIdx(idx)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                        chapterIdx === idx
                          ? 'bg-slate-700 text-white'
                          : 'bg-[#0F1115] text-slate-400 hover:text-white'
                      }`}
                    >
                      {ch.label}
                    </button>
                  ))}
                </div>

                <div className="mt-4 grid flex-1 grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredLevels.map((lvl) => {
                    const prog = saveData.levels[lvl.id];
                    const isActive = !currentLevel.isCustom && lvl.id === currentLevel.id;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => handleSelectLevel(lvl.id)}
                        className={`flex items-stretch gap-3 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'border-blue-500 bg-blue-500/15'
                            : 'border-white/10 bg-[#0F1115] hover:border-white/25 hover:bg-[#1B1F27]'
                        }`}
                      >
                        <MapThumbnail
                          ballStart={lvl.ballStart}
                          obstacles={lvl.obstacles}
                          sideRails={lvl.sideRails}
                          goalBlocker={lvl.goalBlocker}
                          goalTargets={lvl.goalTargets}
                          className="h-24 w-16 shrink-0 border border-white/10"
                        />
                        <div className="flex min-w-0 flex-1 flex-col justify-between py-0.5">
                          <div>
                            <div className="flex items-center justify-between text-xs text-slate-400">
                              <span className="font-mono tabular-nums">
                                #{String(lvl.id).padStart(2, '0')}
                              </span>
                              <div className="flex gap-0.5">
                                {[1, 2, 3].map((s) => (
                                  <Star
                                    key={s}
                                    className={`h-3 w-3 ${
                                      prog && s <= prog.stars
                                        ? 'fill-amber-400 text-amber-400'
                                        : 'text-slate-700'
                                    }`}
                                  />
                                ))}
                              </div>
                            </div>
                            <p className="mt-1 truncate font-display text-base font-bold text-white leading-tight">
                              {lvl.title}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-400">
                              {lvl.category}
                              {lvl.goalBlocker && lvl.goalBlocker !== 'none'
                                ? ` · ${GOAL_BLOCKER_LABELS[lvl.goalBlocker]}`
                                : ''}
                            </p>
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-[10px] font-mono text-slate-400">
                            <span>{lvl.obstacles.length} cards</span>
                            {lvl.sideRails && (
                              <span className="text-amber-300">· Rails</span>
                            )}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="mt-4 flex-1 overflow-y-auto pr-1">
                {saveData.customLevels.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#0F1115] py-12 text-center">
                    <MapIcon className="h-8 w-8 text-slate-500" />
                    <p className="mt-2 text-sm font-medium text-slate-300">
                      No custom maps saved on this device yet
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Design your own defenders, goal blockers, and rebound boards in Map Studio.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {saveData.customLevels.map((c) => (
                      <div
                        key={c.customId}
                        className="flex gap-3 rounded-lg border border-white/10 bg-[#0F1115] p-3"
                      >
                        <MapThumbnail
                          ballStart={c.ballStart}
                          obstacles={c.obstacles}
                          sideRails={c.sideRails}
                          goalBlocker={c.goalBlocker}
                          className="h-26 w-18 shrink-0 border border-white/10"
                        />
                        <div className="flex min-w-0 flex-1 flex-col justify-between">
                          <div>
                            <p className="truncate font-display text-lg font-bold text-white">
                              {c.title}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slate-400">
                              {c.obstacles.length} pieces · {GOAL_BLOCKER_LABELS[c.goalBlocker]}
                              {c.sideRails ? ' · Side Rails' : ''}
                            </p>
                          </div>
                          <div className="mt-3 flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handlePlayCustomLevel(c)}
                              className="flex flex-1 items-center justify-center gap-1 rounded bg-[#2563EB] py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
                            >
                              <Play className="h-3.5 w-3.5" />
                              <span>Play</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowLevelSelect(false);
                                controller?.enterMapEditor(c);
                              }}
                              className="rounded border border-white/15 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => controller?.deleteCustomLevel(c.customId)}
                              className="rounded border border-red-400/25 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-500/20 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {levelTab === 'campaign' && (
              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                <button
                  type="button"
                  onClick={() =>
                    handleSelectLevel(Math.max(1, currentLevel.id - 1))
                  }
                  disabled={currentLevel.isCustom || currentLevel.id <= 1}
                  className="flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleSelectLevel(
                      Math.min(levels.length, currentLevel.id + 1)
                    )
                  }
                  disabled={
                    currentLevel.isCustom || currentLevel.id >= levels.length
                  }
                  className="flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Locker Modal (Cards, Balls, Stadium Light, Weather & Pitches) */}
      {showLocker && (
        <LockerModal
          saveData={saveData}
          selectedPlayerId={saveData.selectedPlayerId}
          selectedBallId={saveData.selectedBallId}
          selectedPitchId={saveData.selectedPitchId}
          selectedLightingPresetId={snapshot.lightingPresetId}
          selectedWeatherId={snapshot.weatherMode}
          lightingLevel={saveData.lightingLevel}
          onSelectPlayer={(id) => controller?.selectPlayerVersion(id)}
          onSelectBall={(id) => controller?.selectBallVersion(id)}
          onSelectPitch={(id) => controller?.selectPitchTheme(id)}
          onSelectLightingPreset={(id) => controller?.setLightingPreset(id)}
          onSelectWeather={(id) => controller?.setWeatherMode(id)}
          onChangeLighting={(lvl) => controller?.setLightingLevel(lvl)}
          onClose={() => setShowLocker(false)}
        />
      )}

      {/* Trophy Room & Ranked Standings Modal */}
      {showTrophies && (
        <TrophyLeaderboardModal
          saveData={saveData}
          totalCampaignLevels={levels.length}
          onStartCup={() => controller?.startCupTournament(0)}
          onStartDaily={() => controller?.startDailyChallenge()}
          onClose={() => setShowTrophies(false)}
        />
      )}

      {/* Saved Shots & Share Lab Modal */}
      {showSavedShots && (
        <SavedShotsModal
          savedShots={saveData.savedShots}
          levels={levels}
          onWatchReplay={(shot) => {
            setShowSavedShots(false);
            controller?.playSavedShot(shot);
          }}
          onLoadSetup={(shot) => {
            setShowSavedShots(false);
            controller?.loadSavedShotSetup(shot);
          }}
          onDeleteShot={(id) => controller?.deleteSavedShot(id)}
          onImportShot={(codeOrUrl) => {
            const res = controller?.importSharedShot(codeOrUrl) ?? null;
            if (res) setShowSavedShots(false);
            return res;
          }}
          onClose={() => setShowSavedShots(false)}
        />
      )}

      {/* Shootout Match Setup Modal */}
      {showShootoutPicker && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#16191F] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                Penalty Shootout
              </h2>
              <button
                type="button"
                onClick={() => setShowShootoutPicker(false)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              5 kicks each + Sudden Death. Place your striker and pull back on
              the card to beat the keeper!
            </p>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => handleStartShootout('cpu')}
                className="flex w-full items-center justify-between rounded-xl border border-blue-500/35 bg-blue-500/15 p-3.5 text-left hover:bg-blue-500/25 cursor-pointer"
              >
                <div>
                  <p className="text-sm font-bold text-white">VS CPU</p>
                  <p className="text-[11px] text-slate-300">
                    Take turns shooting &amp; positioning your keeper against AI
                  </p>
                </div>
                <Trophy className="h-5 w-5 text-amber-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => handleStartShootout('p2')}
                className="flex w-full items-center justify-between rounded-xl border border-amber-500/35 bg-amber-500/15 p-3.5 text-left hover:bg-amber-500/25 cursor-pointer"
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    2P Pass &amp; Play
                  </p>
                  <p className="text-[11px] text-slate-300">
                    One player places the Keeper, then passes to the Striker
                  </p>
                </div>
                <Users className="h-5 w-5 text-amber-300 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shootout Match Winner Modal */}
      {isShootout && shootout?.phase === 'MATCH_OVER' && shootout.winner && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#16191F] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
              <Trophy className="h-6 w-6" />
            </div>
            <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
              Shootout Complete
            </p>
            <h2 className="mt-1 font-display text-3xl font-extrabold tracking-wide text-white">
              {shootout.winner === 'p1'
                ? 'Player 1 Wins!'
                : shootout.opponent === 'cpu'
                ? 'CPU Wins!'
                : 'Player 2 Wins!'}
            </h2>

            <div className="mt-4 flex items-center justify-center gap-4 rounded-lg bg-[#0F1115] py-3 font-mono text-2xl font-extrabold text-white">
              <span className="text-blue-400">{shootout.p1Score}</span>
              <span className="text-slate-500">-</span>
              <span className="text-amber-400">{shootout.p2Score}</span>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              {snapshot.hasReplayAvailable && (
                <button
                  type="button"
                  onClick={() => controller?.openReplay()}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/15 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                >
                  <Video className="h-4 w-4" />
                  <span>Watch Final Kick Replay</span>
                </button>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => controller?.startShootout(shootout.opponent)}
                  className="flex-1 rounded-lg bg-[#2563EB] py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
                >
                  Rematch
                </button>
                <button
                  type="button"
                  onClick={() => controller?.setMode('challenge')}
                  className="flex-1 rounded-lg border border-white/15 bg-[#0F1115] py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  Campaign
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Knockout Cup Bracket Progress / Champion Modal */}
      {isCup &&
        cup &&
        (cup.phase === 'ROUND_WIN' ||
          cup.phase === 'ROUND_LOSS' ||
          cup.phase === 'CHAMPION') && (
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
            <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#16191F] p-6 text-center shadow-2xl">
              <div
                className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${
                  cup.phase === 'ROUND_LOSS'
                    ? 'bg-rose-500/20 text-rose-400'
                    : 'bg-amber-500/20 text-amber-400'
                }`}
              >
                <Trophy className="h-6 w-6" />
              </div>

              <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                {cup.phase === 'CHAMPION'
                  ? 'Knockout Cup Champion!'
                  : cup.phase === 'ROUND_WIN'
                  ? `${cup.roundName} Cleared`
                  : `Knocked Out · ${cup.roundName}`}
              </p>
              <h2 className="mt-1 font-display text-3xl font-extrabold tracking-wide text-white">
                {cup.phase === 'CHAMPION'
                  ? 'Trophy Claimed!'
                  : cup.phase === 'ROUND_WIN'
                  ? `Beat ${cup.opponentName}`
                  : `${cup.opponentName} Advances`}
              </h2>

              {/* 4-Round Bracket Strip */}
              <div className="mt-4 grid grid-cols-4 gap-1.5 text-[10px]">
                {CUP_BRACKET_ROUNDS.map((r, idx) => {
                  const passed =
                    cup.phase === 'CHAMPION'
                      ? idx <= 3
                      : cup.phase === 'ROUND_WIN'
                      ? idx <= cup.roundIndex
                      : idx < cup.roundIndex;
                  const currentLoss =
                    cup.phase === 'ROUND_LOSS' && idx === cup.roundIndex;
                  return (
                    <div
                      key={r.roundName}
                      className={`rounded-md border px-1.5 py-1.5 font-semibold ${
                        passed
                          ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                          : currentLoss
                          ? 'border-rose-400/40 bg-rose-500/15 text-rose-300'
                          : 'border-white/10 bg-[#0F1115] text-slate-500'
                      }`}
                    >
                      {r.roundName.replace('Round of 16', 'R16').replace('Quarter-Final', 'QF').replace('Semi-Final', 'SF').replace('Grand Final', 'Final')}
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-center gap-4 rounded-lg bg-[#0F1115] py-3 font-mono text-xl font-extrabold text-white">
                <span className="text-blue-400">{cup.playerScore}</span>
                <span className="text-slate-500">-</span>
                <span className="text-amber-400">{cup.cpuScore}</span>
                <span className="h-5 w-px bg-white/10" aria-hidden="true" />
                <span className="text-sm text-emerald-400 tabular-nums">
                  {cup.totalCupPoints} pts
                </span>
              </div>

              {cup.phase === 'CHAMPION' && (
                <p className="mt-3 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 py-2 text-[11px] font-medium text-amber-200">
                  Unlocked Prestige Rewards: Champions Velvet Pitch, CORONA #99 &amp; Royal Crown Ball!
                </p>
              )}

              <div className="mt-4 flex flex-col gap-2">
                {snapshot.hasReplayAvailable && (
                  <button
                    type="button"
                    onClick={() => controller?.openReplay()}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/15 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                  >
                    <Video className="h-4 w-4" />
                    <span>Watch Final Kick Replay</span>
                  </button>
                )}

                <div className="flex gap-2">
                  {cup.phase === 'ROUND_WIN' ? (
                    <button
                      type="button"
                      onClick={() => controller?.advanceCupRound()}
                      className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-amber-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                    >
                      <span>
                        Next: {CUP_BRACKET_ROUNDS[cup.roundIndex + 1]?.roundName}
                      </span>
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => controller?.startCupTournament(0)}
                      className="flex-1 rounded-lg bg-[#2563EB] py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      {cup.phase === 'CHAMPION' ? 'Play Cup Again' : 'Retry Cup'}
                    </button>
                  )}

                  {cup.phase === 'CHAMPION' && (
                    <button
                      type="button"
                      onClick={() => setShowTrophies(true)}
                      className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-2.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25 cursor-pointer"
                    >
                      Trophies
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => controller?.setMode('challenge')}
                    className="rounded-lg border border-white/15 bg-[#0F1115] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                  >
                    Campaign
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

      {/* 6v6 Full Match Setup Modal */}
      {showFullMatchPicker && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#16191F] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                6v6 Full Match
              </h2>
              <button
                type="button"
                onClick={() => setShowFullMatchPicker(false)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Two 3-minute halves, 15s shot clock, closest player kicks next,
              and 5 tactical pauses per team. Ties go to Penalty Shootout.
            </p>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => handleStartFullMatch('cpu')}
                className="flex w-full items-center justify-between rounded-xl border border-blue-500/35 bg-blue-500/15 p-3.5 text-left hover:bg-blue-500/25 cursor-pointer"
              >
                <div>
                  <p className="text-sm font-bold text-white">1P vs CPU</p>
                  <p className="text-[11px] text-slate-300">
                    Lead Blue XI (6v6) against Crimson CPU with tactical AI
                  </p>
                </div>
                <Trophy className="h-5 w-5 text-amber-400 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => handleStartFullMatch('p2')}
                className="flex w-full items-center justify-between rounded-xl border border-indigo-400/35 bg-indigo-500/15 p-3.5 text-left hover:bg-indigo-500/25 cursor-pointer"
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    2P Pass &amp; Play
                  </p>
                  <p className="text-[11px] text-slate-300">
                    Take turns kicking from wherever the ball stops or rebounds
                  </p>
                </div>
                <Users className="h-5 w-5 text-indigo-300 shrink-0" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6v6 Full Match Tactical Pause Modal (Formations & Substitutions) */}
      {isFullMatch &&
        fullMatch &&
        fullMatch.phase === 'PAUSED' &&
        fullMatch.pausedByTeam &&
        fullMatchPausedTeamObj && (
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
            <div className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-y-auto rounded-xl border border-white/15 bg-[#16191F] p-5 shadow-2xl">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-amber-300">
                    Tactical Timeout · {fullMatchPausedTeamObj.pausesLeft} Pauses Left
                  </p>
                  <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                    {fullMatchPausedTeamObj.name} Tactics &amp; Subs
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => controller?.resumeFullMatch()}
                  className="flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Resume Match</span>
                </button>
              </div>

              {/* Formation Presets */}
              <div className="mt-4">
                <p className="text-xs font-semibold text-slate-300">
                  Formation Preset
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {FULL_MATCH_FORMATIONS.map((f) => {
                    const active = fullMatchPausedTeamObj.formationId === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() =>
                          controller?.applyFullMatchFormation(
                            fullMatch.pausedByTeam!,
                            f.id as FullMatchFormationId
                          )
                        }
                        className={`rounded-lg border p-2.5 text-left cursor-pointer ${
                          active
                            ? 'border-blue-500 bg-blue-500/20 text-white'
                            : 'border-white/10 bg-[#0F1115] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <p className="font-mono text-xs font-bold text-amber-300">
                          {f.shapeLabel}
                        </p>
                        <p className="mt-0.5 text-xs font-semibold text-white">
                          {f.name}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Substitutions: Click Starter -> Click Bench Player */}
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold text-slate-300">
                    On Pitch (Select to Sub Out)
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {fullMatchPausedTeamObj.starters
                      .filter((s) => s.role !== 'gk')
                      .map((s) => {
                        const selected = selectedSubStarterId === s.id;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() =>
                              setSelectedSubStarterId(selected ? null : s.id)
                            }
                            className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-xs cursor-pointer ${
                              selected
                                ? 'border-amber-400 bg-amber-500/20 text-white'
                                : 'border-white/10 bg-[#0F1115] text-slate-200 hover:border-white/25'
                            }`}
                          >
                            <span className="font-mono font-bold text-slate-400">
                              #{s.number}
                            </span>
                            <span className="flex-1 px-2 text-left font-semibold">
                              {s.name}
                            </span>
                            <span className="text-[10px] uppercase text-slate-400">
                              {s.role}
                            </span>
                          </button>
                        );
                      })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-slate-300">
                    Bench Substitutes{' '}
                    {selectedSubStarterId
                      ? '(Click to Bring On)'
                      : '(Select Starter First)'}
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {fullMatchPausedTeamObj.bench.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        disabled={!selectedSubStarterId}
                        onClick={() => {
                          if (!selectedSubStarterId) return;
                          controller?.substituteFullMatchPlayer(
                            fullMatch.pausedByTeam!,
                            selectedSubStarterId,
                            b.id
                          );
                          setSelectedSubStarterId(null);
                        }}
                        className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-[#0F1115] px-3 py-2 text-xs text-slate-200 hover:border-emerald-400/40 hover:bg-emerald-500/10 disabled:opacity-45 cursor-pointer"
                      >
                        <span className="font-mono font-bold text-emerald-400">
                          #{b.number}
                        </span>
                        <span className="flex-1 px-2 text-left font-semibold">
                          {b.name}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {b.traitLabel}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

      {/* 6v6 Halftime Modal */}
      {isFullMatch && fullMatch && fullMatch.phase === 'HALFTIME' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#16191F] p-6 text-center shadow-2xl">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
              End of 1st Half
            </p>
            <h2 className="mt-1 font-display text-3xl font-extrabold tracking-wide text-white">
              Halftime Break
            </h2>
            <div className="mt-4 flex items-center justify-center gap-4 rounded-lg bg-[#0F1115] py-3 font-mono text-2xl font-extrabold text-white tabular-nums">
              <span className="text-sm font-sans text-slate-300">
                {fullMatch.team1.name}
              </span>
              <span className="text-blue-400">{fullMatch.team1.score}</span>
              <span className="text-slate-500">-</span>
              <span className="text-amber-400">{fullMatch.team2.score}</span>
              <span className="text-sm font-sans text-slate-300">
                {fullMatch.team2.name}
              </span>
            </div>
            <p className="mt-3 text-xs text-slate-400">
              {fullMatch.team2.name} takes 2nd Half kickoff from center circle.
            </p>
            <button
              type="button"
              onClick={() => controller?.startFullMatchSecondHalf()}
              className="mt-5 w-full rounded-lg bg-[#2563EB] py-2.5 text-xs font-bold text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              Start 2nd Half (03:00)
            </button>
          </div>
        </div>
      )}

      {/* 6v6 Full-Time Result & Penalty Shootout Tiebreaker Modal */}
      {isFullMatch && fullMatch && fullMatch.phase === 'MATCH_OVER' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#16191F] p-6 text-center shadow-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20 text-amber-400">
              <Trophy className="h-6 w-6" />
            </div>
            <p className="mt-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
              Full-Time · 6v6 Match
            </p>
            <h2 className="mt-1 font-display text-3xl font-extrabold tracking-wide text-white">
              {fullMatch.winner === 'p1'
                ? `${fullMatch.team1.name} Wins!`
                : fullMatch.winner === 'p2'
                ? `${fullMatch.team2.name} Wins!`
                : 'Draw After 2 Halves!'}
            </h2>

            <div className="mt-4 flex items-center justify-center gap-4 rounded-lg bg-[#0F1115] py-3 font-mono text-2xl font-extrabold text-white tabular-nums">
              <span className="text-blue-400">{fullMatch.team1.score}</span>
              <span className="text-slate-500">-</span>
              <span className="text-amber-400">{fullMatch.team2.score}</span>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              {fullMatch.winner === 'draw' && (
                <button
                  type="button"
                  onClick={() => controller?.startTiebreakerShootoutFromFullMatch()}
                  className="w-full rounded-lg bg-amber-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
                >
                  Decide by Penalty Shootout
                </button>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => controller?.startFullMatch(fullMatch.opponent)}
                  className="flex-1 rounded-lg bg-[#2563EB] py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
                >
                  Rematch
                </button>
                <button
                  type="button"
                  onClick={() => controller?.setMode('challenge')}
                  className="flex-1 rounded-lg border border-white/15 bg-[#0F1115] py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                >
                  Campaign
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Rules & Controls Modal */}
      {showHelp && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#16191F] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                How to Play Paper Strike 3D
              </h2>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs leading-relaxed text-slate-300">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  1. Pull-Back Sling, Techniques &amp; Card Edge
                </h3>
                <p>
                  <strong>Left-click</strong> inside the ring to place your card,
                  then <strong>left-drag back on the card</strong> to aim and
                  shoot. Use <strong>Edge (L/C/R)</strong> to curl shots and switch
                  between <strong>Std</strong>, <strong>Dip</strong> (topspin drop),
                  and <strong>Knuck</strong> (knuckleball wobble).{' '}
                  <strong>Right-drag</strong> anywhere to orbit the camera.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  2. Distance Loft, 1-2 Wall-Passes &amp; Bonus Rings
                </h3>
                <p>
                  Place close behind the ball to chip high; farther back for flat
                  lasers. Ricochet off teal <strong>1-2 Teammate</strong> cards to
                  bend attacks forward, and thread floating{' '}
                  <strong>Goal Target Rings</strong> for bonus Daily &amp; Cup points.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  3. 6v6 Full Match, Shootout, Daily &amp; Cup
                </h3>
                <p>
                  Play <strong>6v6</strong> full matches (2×3m halves, 15s shot
                  clock, closest player kicks next, Auto/Attack/Defend runs, 5
                  tactical pauses with subs, Shootout on draw), solve 80{' '}
                  <strong>Challenge</strong> puzzles, or win the{' '}
                  <strong>Knockout Cup</strong>.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  4. Dynamic Weather, Stadium Lighting &amp; Studio
                </h3>
                <p>
                  Watch the <strong>Wind Compass</strong> and corner flags—wind
                  curves lofted balls mid-air while rain speeds up turf. Customize
                  kits, balls, lighting, and custom levels in{' '}
                  <strong>Locker</strong> &amp; <strong>Studio</strong>.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="mt-6 w-full rounded-lg bg-[#2563EB] py-2.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              Back to Pitch
            </button>
          </div>
        </div>
      )}
    </>
  );
};
