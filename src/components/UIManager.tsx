import React, { useEffect, useState } from 'react';
import {
  ArrowUp,
  Award,
  Bookmark,
  Calendar,
  CalendarCheck2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Clock,
  CloudLightning,
  CloudRain,
  Coins,
  Compass,
  Crosshair,
  Edit3,
  Eye,
  Flame,
  Gift,
  Grid,
  HelpCircle,
  Lightbulb,
  Link2,
  Map as MapIcon,
  Menu,
  MoveHorizontal,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Shield,
  Shirt,
  ShoppingBag,
  Sliders,
  Sparkles,
  Star,
  Sun,
  Target,
  Trash2,
  Trophy,
  Users,
  Vibrate,
  Video,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import {
  BALL_VERSIONS,
  CUP_BRACKET_ROUNDS,
  DEFAULT_LIGHTING_LEVEL,
  FULL_MATCH_FORMATIONS,
  PITCH_THEMES,
  STADIUM_LIGHTING_PRESETS,
  WEATHER_MODE_DEFS,
} from '../catalog/items';
import {
  DAILY_CHECKIN_REWARDS,
  GAME_EVENTS,
  canClaimDailyCheckIn,
  countClaimableEvents,
  countClaimableQuestsAndMissions,
} from '../catalog/rewards';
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
import { Tsubasa3DHud } from '../tsubasa/Tsubasa3DHud';
import { TsubasaSimulatorModal } from '../tsubasa/TsubasaSimulatorModal';
import { TsubasaSkillOverlay } from '../tsubasa/TsubasaSkillOverlay';
import { Tsubasa3DMatchSnapshot } from '../tsubasa/tsubasa3dTypes';
import {
  BroadcastModal,
  RewardRevealData,
  RewardRevealOverlay,
} from './BroadcastPrimitives';
import { CheckInModal } from './CheckInModal';
import { EventsModal } from './EventsModal';
import { LobbyQuestTracker } from './LobbyQuestTracker';
import { LockerModal } from './LockerModal';
import { MapEditorDock } from './MapEditorDock';
import { QuestsModal } from './QuestsModal';
import { ReplayDock } from './ReplayDock';
import { StageMapModal } from './StageMapModal';
import { SavedShotsModal } from './SavedShotsModal';
import { ShopModal } from './ShopModal';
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
  const [showShop, setShowShop] = useState(false);
  const [showCheckIn, setShowCheckIn] = useState(false);
  const [showEvents, setShowEvents] = useState(false);
  const [showQuests, setShowQuests] = useState(false);
  const [showTsubasaLab, setShowTsubasaLab] = useState(false);
  const [tsubasaOverlayEnabled, setTsubasaOverlayEnabled] = useState(false);
  const [tsubasaPreferredPlayerId, setTsubasaPreferredPlayerId] = useState<string | null>(null);
  const [tsubasa3DMatch, setTsubasa3DMatch] = useState<Tsubasa3DMatchSnapshot | null>(null);
  const [showModeMenu, setShowModeMenu] = useState(false);

  useEffect(() => {
    if (!controller) return;
    return controller.subscribeTsubasa3D((next) => setTsubasa3DMatch(next));
  }, [controller]);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [mobileControlsExpanded, setMobileControlsExpanded] = useState(false);
  const [rewardReveal, setRewardReveal] = useState<RewardRevealData | null>(null);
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
    z: -18.4,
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

  const dailyCheckInReady = canClaimDailyCheckIn(saveData);
  const claimableEventsCount = countClaimableEvents(saveData);
  const claimableQuestsCount = countClaimableQuestsAndMissions(saveData);
  const totalQuickNotifications =
    (dailyCheckInReady ? 1 : 0) + claimableEventsCount + claimableQuestsCount;
  const modeLabelMap: Record<string, string> = {
    challenge: 'Challenge',
    practice: 'Practice',
    shootout: 'Shootout',
    full_match: '6v6 Match',
    daily: 'Daily',
    cup: 'Cup',
  };

  const resolveCatalogItemKind = (
    itemId?: string
  ): 'player' | 'ball' | 'pitch' | undefined => {
    if (!itemId) return undefined;
    if (BALL_VERSIONS.some((b) => b.id === itemId)) return 'ball';
    if (PITCH_THEMES.some((p) => p.id === itemId)) return 'pitch';
    return 'player';
  };

  const handleOpenGiftBoxWithReveal = () => {
    const res = controller?.openGiftBox() ?? {
      ok: false,
      summary: 'Game chưa sẵn sàng.',
    };
    if (res.ok) {
      setRewardReveal({
        source: 'gift_box',
        title: 'Mở Hộp Quà Bí Ẩn',
        summary: res.summary,
        unlockedItemId: res.unlockedItemId,
        unlockedItemKind: res.unlockedItemKind,
      });
    }
    return res;
  };

  const handleClaimCheckInWithReveal = () => {
    const res = controller?.claimDailyCheckIn() ?? {
      ok: false,
      day: 1,
      summary: 'Game chưa sẵn sàng.',
    };
    if (res.ok) {
      const def = DAILY_CHECKIN_REWARDS.find((r) => r.day === res.day);
      const itemId = def?.reward.itemId;
      setRewardReveal({
        source: 'checkin',
        title: `Điểm Danh Ngày ${res.day}`,
        summary: res.summary,
        unlockedItemId: itemId,
        unlockedItemKind: resolveCatalogItemKind(itemId),
      });
    }
    return res;
  };

  const handleClaimEventWithReveal = (eventId: string) => {
    const res = controller?.claimEventReward(eventId) ?? {
      ok: false,
      summary: 'Game chưa sẵn sàng.',
    };
    if (res.ok) {
      const evt = GAME_EVENTS.find((e) => e.id === eventId);
      const itemId = evt?.reward.itemId;
      setRewardReveal({
        source: 'event',
        title: 'Phần Thưởng Sự Kiện',
        summary: res.summary,
        unlockedItemId: itemId,
        unlockedItemKind: resolveCatalogItemKind(itemId),
      });
    }
    return res;
  };

  const handleClaimMissionWithReveal = (missionId: string) => {
    const res = controller?.claimDailyMission(missionId) ?? {
      ok: false,
      summary: 'Game chưa sẵn sàng.',
    };
    if (res.ok) {
      setRewardReveal({
        source: 'quest',
        title: 'Hoàn Thành Nhiệm Vụ Ngày',
        summary: res.summary,
      });
    }
    return res;
  };

  const handleClaimMilestoneWithReveal = (milestoneId: string) => {
    const res = controller?.claimDailyMilestone(milestoneId) ?? {
      ok: false,
      summary: 'Game chưa sẵn sàng.',
    };
    if (res.ok) {
      setRewardReveal({
        source: 'quest',
        title: 'Mở Rương Năng Động',
        summary: res.summary,
        unlockedItemId: res.unlockedCardId,
        unlockedItemKind: res.unlockedCardId ? 'player' : undefined,
      });
    }
    return res;
  };

  const handleClaimCareerQuestWithReveal = (questId: string) => {
    const res = controller?.claimCareerQuest(questId) ?? {
      ok: false,
      summary: 'Game chưa sẵn sàng.',
    };
    if (res.ok) {
      setRewardReveal({
        source: 'quest',
        title: 'Săn Thẻ Cầu Thủ Thành Công',
        summary: res.summary,
        unlockedItemId: res.unlockedCardId,
        unlockedItemKind: res.unlockedCardId ? 'player' : undefined,
      });
    }
    return res;
  };

  if (tsubasa3DMatch?.active) {
    return (
      <>
        <Tsubasa3DHud
          match={tsubasa3DMatch}
          muted={saveData.soundMuted}
          onCameraChange={(mode) => controller?.setTsubasa3DCameraMode(mode)}
          onTogglePause={() =>
            controller?.setTsubasa3DPaused(!tsubasa3DMatch.paused)
          }
          onRestart={() => controller?.startTsubasa3DMatch()}
          onTriggerSkill={() => controller?.triggerTsubasa3DSkillNow()}
          onToggleAutoCinematic={(enabled) =>
            controller?.setTsubasa3DAutoCinematic(enabled)
          }
          onDurationChange={(sec) =>
            controller?.setTsubasa3DCinematicDuration(sec)
          }
          onConfirmCinematic={() => controller?.confirmTsubasa3DSkillLaunch()}
          onApplyFormations={(next) => controller?.applyTsubasa3DFormations(next)}
          onToggleMute={() => controller?.toggleMute()}
          onOpenLab={() => setShowTsubasaLab(true)}
          onExit={() => controller?.stopTsubasa3DMatch()}
        />
        {showTsubasaLab && (
          <TsubasaSimulatorModal
            overlayEnabled={tsubasaOverlayEnabled}
            preferredPlayerId={tsubasaPreferredPlayerId}
            onToggleOverlay={setTsubasaOverlayEnabled}
            onChangePreferredPlayer={setTsubasaPreferredPlayerId}
            onStart3DMatch={(formations) => {
              setShowTsubasaLab(false);
              controller?.startTsubasa3DMatch(formations);
            }}
            onClose={() => setShowTsubasaLab(false)}
          />
        )}
      </>
    );
  }

  return (
    <>
      {/* Click-away layer for open top-bar menus */}
      {(showModeMenu || showToolsMenu) && (
        <div
          className="fixed inset-0 z-10"
          onClick={() => {
            setShowModeMenu(false);
            setShowToolsMenu(false);
          }}
        />
      )}

      {/* Single-Row Esports Broadcast Top Bar */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-5 sm:py-3">
        {/* Zone 1 (Left): Brand & Stage Selector */}
        <div className="pointer-events-auto flex min-w-0 items-center gap-2 rounded-xl broadcast-glass px-3 py-2 shrink-0 sm:gap-2.5 sm:px-3.5">
          <span className="font-display text-lg font-extrabold italic tracking-wide text-white whitespace-nowrap shrink-0 sm:text-xl">
            <span className="sm:hidden">PS3D</span>
            <span className="hidden sm:inline">PAPER STRIKE 3D</span>
          </span>
          <span className="h-4 w-px bg-white/15 shrink-0" aria-hidden="true" />
          <button
            type="button"
            disabled={isReplay}
            onClick={() => setShowLevelSelect(true)}
            className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Grid className="h-3.5 w-3.5 shrink-0 text-sky-400" />
            <span className="font-mono tabular-nums text-sky-300">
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
            <span className="hidden md:inline text-slate-500">·</span>
            <span className="hidden md:inline max-w-[150px] truncate text-slate-100">
              {currentLevel.title}
            </span>
          </button>
        </div>

        {/* Zone 2 (Center): Broadcast Scoreboard OR Stage Meta */}
        {!isEditor && !isReplay && isShootout && shootout && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-xl broadcast-glass px-2.5 py-1.5 text-xs sm:gap-3 sm:px-3.5">
            <div className="flex items-center gap-1.5">
              <span
                className={`font-bold ${
                  shootout.turn === 'p1' ? 'text-sky-400' : 'text-slate-300'
                }`}
              >
                P1
              </span>
              <div className="hidden sm:flex items-center gap-1">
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

            <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#070B12] px-2.5 py-1 font-mono text-sm font-extrabold text-white tabular-nums">
              <span className="text-sky-400">{shootout.p1Score}</span>
              <span className="text-slate-500">-</span>
              <span className="text-amber-400">{shootout.p2Score}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="hidden sm:flex items-center gap-1">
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

            <span className="hidden lg:inline-block font-mono text-[10px] font-bold text-slate-300 tabular-nums">
              {shootout.round > 5 ? `SD ${shootout.round}` : `R${shootout.round}/5`}
            </span>
          </div>
        )}

        {!isEditor && !isReplay && isCup && cup && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-amber-400/30 broadcast-glass px-2.5 py-1.5 text-xs sm:gap-2.5 sm:px-3.5">
            <span className="hidden md:inline font-display text-xs font-extrabold tracking-wider text-amber-300 uppercase">
              {cup.roundName}
            </span>
            <div className="flex items-center gap-1.5">
              <span
                className={`font-bold ${
                  cup.turn === 'p1' ? 'text-sky-400' : 'text-slate-300'
                }`}
              >
                YOU
              </span>
              <div className="hidden sm:flex items-center gap-1">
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

            <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#070B12] px-2 py-0.5 font-mono text-sm font-extrabold text-white tabular-nums">
              <span className="text-sky-400">{cup.playerScore}</span>
              <span className="text-slate-500">-</span>
              <span className="text-amber-400">{cup.cpuScore}</span>
            </div>

            <div className="flex items-center gap-1.5">
              <div className="hidden sm:flex items-center gap-1">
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
                className={`max-w-[70px] truncate font-bold ${
                  cup.turn === 'cpu' ? 'text-amber-400' : 'text-slate-300'
                }`}
              >
                {cup.opponentName}
              </span>
            </div>

            <span className="hidden xl:inline font-mono text-[10px] font-bold text-emerald-400 tabular-nums">
              {cup.totalCupPoints} pts
            </span>
          </div>
        )}

        {!isEditor && !isReplay && isFullMatch && fullMatch && (
          <div className="pointer-events-auto flex items-center gap-2 rounded-xl broadcast-glass px-2.5 py-1.5 text-xs sm:gap-3 sm:px-3.5">
            <div className="flex items-center gap-1 font-mono text-[11px] font-bold text-slate-300 tabular-nums">
              <span className="text-sky-300">{fullMatch.half === 1 ? '1H' : '2H'}</span>
              <span className="text-slate-600">·</span>
              <span className="text-white">
                {formatMatchClock(fullMatch.halfSecondsLeft)}
              </span>
            </div>

            <span className="hidden sm:inline h-4 w-px bg-white/12" aria-hidden="true" />

            <div className="flex items-center gap-1.5">
              <span
                className={`hidden md:inline font-bold ${
                  fullMatch.turn === 'p1' ? 'text-sky-400' : 'text-slate-300'
                }`}
              >
                {fullMatch.team1.name}
              </span>
              <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#070B12] px-2 py-0.5 font-mono text-sm font-extrabold text-white tabular-nums">
                <span className="text-sky-400">{fullMatch.team1.score}</span>
                <span className="text-slate-500">-</span>
                <span className="text-amber-400">{fullMatch.team2.score}</span>
              </div>
              <span
                className={`hidden md:inline font-bold ${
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

            <span className="hidden xl:inline font-mono text-[11px] text-slate-400 tabular-nums">
              TO {fullMatch.team1.pausesLeft}·{fullMatch.team2.pausesLeft}
            </span>
          </div>
        )}

        {!isEditor && !isReplay && !isShootout && !isCup && !isFullMatch && (
          <div className="pointer-events-auto hidden xl:flex items-center gap-3 rounded-xl broadcast-glass px-4 py-2 text-xs text-slate-300">
            <span className="font-semibold text-white">{currentLevel.category}</span>
            {currentLevel.goalBlocker && currentLevel.goalBlocker !== 'none' && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-sky-300 font-semibold">
                  {GOAL_BLOCKER_LABELS[currentLevel.goalBlocker]}
                </span>
              </>
            )}
            <span aria-hidden="true" className="text-slate-600">·</span>
            {isChallenge || isDaily ? (
              <span className="font-mono tabular-nums">
                Lượt đặt:{' '}
                <strong
                  className={
                    snapshot.repositionsLeft === 0
                      ? 'text-rose-400'
                      : 'text-emerald-400'
                  }
                >
                  {snapshot.hasUsedInitialPlacement
                    ? snapshot.repositionsLeft
                    : `${snapshot.repositionsLeft}+1`}
                </strong>
              </span>
            ) : (
              <span className="font-semibold text-emerald-400">
                Practice · Dự đoán quỹ đạo
              </span>
            )}
            {currentLevel.goalTargets && currentLevel.goalTargets.length > 0 && (
              <>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="flex items-center gap-1 text-amber-300 font-semibold">
                  <Target className="h-3 w-3" />
                  <span>
                    {currentLevel.goalTargets.length} Vòng thưởng
                  </span>
                </span>
              </>
            )}
          </div>
        )}

        {/* Zone 3 (Right): Compact Single-Row Coins + Mode + Quick Features Hub */}
        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          {isTestingCustom && !isEditor && (
            <button
              type="button"
              onClick={() => controller?.returnFromTestToEditor()}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Về Map Studio</span>
            </button>
          )}

          {!isEditor && !isReplay && (
            <>
              {/* Coins & Shop Shortcut */}
              <button
                type="button"
                onClick={() => {
                  setShowModeMenu(false);
                  setShowToolsMenu(false);
                  setShowShop(true);
                }}
                title="Cửa hàng trang bị & Hộp quà"
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-400/30 broadcast-glass px-2.5 py-1.5 text-xs font-bold text-amber-300 transition-colors hover:border-amber-400/60 hover:text-amber-200 cursor-pointer whitespace-nowrap sm:px-3"
              >
                <Coins className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span className="font-mono tabular-nums">
                  {saveData.points.toLocaleString('vi-VN')}
                </span>
                <ShoppingBag className="h-3.5 w-3.5 hidden sm:inline text-amber-200" />
              </button>

              {/* Mode Selector */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setShowToolsMenu(false);
                    setShowModeMenu((v) => !v);
                  }}
                  className="flex min-h-[38px] items-center gap-1 rounded-xl broadcast-glass px-2.5 py-1.5 text-xs font-bold text-white transition-colors hover:border-sky-400/45 cursor-pointer whitespace-nowrap sm:px-3"
                >
                  <span>{modeLabelMap[snapshot.mode] ?? 'Mode'}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                </button>

                {showModeMenu && (
                  <div className="animate-drawer-in absolute right-0 top-12 z-40 w-52 overflow-hidden rounded-2xl broadcast-glass p-1.5">
                    {(
                      [
                        { id: 'challenge', label: 'Challenge (80 Màn)', icon: Grid },
                        { id: 'practice', label: 'Practice (Tự do)', icon: Crosshair },
                        { id: 'shootout', label: 'Penalty Shootout', icon: Trophy },
                        { id: 'full_match', label: '6v6 Full Match', icon: Users },
                        { id: 'daily', label: 'Daily Challenge', icon: Calendar },
                        { id: 'cup', label: 'Knockout Cup', icon: Award },
                      ] as const
                    ).map((m) => {
                      const Icon = m.icon;
                      const active = snapshot.mode === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setShowModeMenu(false);
                            handleToggleMode(m.id);
                          }}
                          className={`flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold cursor-pointer ${
                            active
                              ? 'bg-sky-600 text-white'
                              : 'text-slate-200 hover:bg-white/10'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {snapshot.hasReplayAvailable && (
                <button
                  type="button"
                  onClick={() => controller?.openReplay()}
                  title="Xem lại pha bóng quay chậm"
                  className="hidden sm:flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl border border-amber-400/35 broadcast-glass p-2 text-amber-300 hover:border-amber-400/60 cursor-pointer"
                >
                  <Video className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowHint(false);
                  controller?.resetCurrentLevel();
                }}
                title="Đặt lại màn chơi"
                className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl broadcast-glass p-2 text-slate-200 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </>
          )}

          {/* Quick Features Hub Launcher */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setShowModeMenu(false);
                setShowToolsMenu((v) => !v);
              }}
              aria-label="Mở menu tính năng nhanh"
              className={`relative flex min-h-[38px] items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap sm:px-3 ${
                showToolsMenu
                  ? 'bg-sky-600 text-white border border-sky-400'
                  : totalQuickNotifications > 0
                  ? 'broadcast-glass border-emerald-400/45 text-white hover:border-emerald-400/75'
                  : 'broadcast-glass text-slate-200 hover:text-white'
              }`}
            >
              <Menu className="h-4 w-4" />
              <span className="hidden md:inline">Tính năng</span>
              {totalQuickNotifications > 0 && (
                <span className="font-mono text-[11px] font-extrabold text-amber-300 tabular-nums">
                  ({totalQuickNotifications})
                </span>
              )}
            </button>

            {showToolsMenu && (
              <div className="animate-drawer-in absolute right-0 top-12 z-40 max-h-[80dvh] w-[308px] sm:w-[348px] overflow-y-auto broadcast-scroll rounded-2xl broadcast-glass p-3">
                {!isEditor && !isReplay && (
                  <>
                    <div className="mb-2 flex items-center justify-between px-1">
                      <span className="font-display text-sm font-extrabold tracking-wider text-slate-300 uppercase">
                        Trung Tâm Tính Năng
                      </span>
                      {tsubasaOverlayEnabled && (
                        <span className="font-mono text-[10px] font-bold text-sky-300">
                          Tsubasa Radar: BẬT
                        </span>
                      )}
                    </div>

                    {/* Primary Feature Grid (2x2) */}
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowToolsMenu(false);
                          setShowCheckIn(true);
                        }}
                        className={`flex min-h-[56px] flex-col justify-between rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                          dailyCheckInReady
                            ? 'border-emerald-400/45 bg-emerald-500/14 text-white hover:bg-emerald-500/22'
                            : 'broadcast-card text-slate-200 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <CalendarCheck2 className="h-4 w-4 text-emerald-400" />
                          {dailyCheckInReady && (
                            <span className="font-mono text-[10px] font-extrabold text-emerald-300">
                              Sẵn sàng
                            </span>
                          )}
                        </div>
                        <span className="mt-1.5 text-xs font-bold">Điểm danh 7N</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowToolsMenu(false);
                          setShowEvents(true);
                        }}
                        className={`flex min-h-[56px] flex-col justify-between rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                          claimableEventsCount > 0
                            ? 'border-pink-400/45 bg-pink-500/14 text-white hover:bg-pink-500/22'
                            : 'broadcast-card text-slate-200 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <Gift className="h-4 w-4 text-pink-400" />
                          {claimableEventsCount > 0 && (
                            <span className="font-mono text-[10px] font-extrabold text-pink-300 tabular-nums">
                              {claimableEventsCount} quà
                            </span>
                          )}
                        </div>
                        <span className="mt-1.5 text-xs font-bold">Sự kiện &amp; Quà</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowToolsMenu(false);
                          setShowQuests(true);
                        }}
                        className={`flex min-h-[56px] flex-col justify-between rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                          claimableQuestsCount > 0
                            ? 'border-sky-400/50 bg-sky-500/16 text-white hover:bg-sky-500/25'
                            : 'broadcast-card text-slate-200 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <ClipboardList className="h-4 w-4 text-sky-400" />
                          {claimableQuestsCount > 0 && (
                            <span className="font-mono text-[10px] font-extrabold text-sky-300 tabular-nums">
                              {claimableQuestsCount} nhận
                            </span>
                          )}
                        </div>
                        <span className="mt-1.5 text-xs font-bold">Nhiệm vụ &amp; Thẻ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowToolsMenu(false);
                          setShowTsubasaLab(true);
                        }}
                        className={`flex min-h-[56px] flex-col justify-between rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                          tsubasaOverlayEnabled
                            ? 'border-orange-400/55 bg-orange-500/18 text-white hover:bg-orange-500/26'
                            : 'broadcast-card text-slate-200 hover:border-sky-400/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <Flame className="h-4 w-4 text-orange-400" />
                          <span className="font-mono text-[10px] font-bold text-orange-300">
                            {tsubasaOverlayEnabled ? 'ON' : 'LAB'}
                          </span>
                        </div>
                        <span className="mt-1.5 text-xs font-bold">Captain Tsubasa</span>
                      </button>
                    </div>

                    {/* Collection & Tools List */}
                    <div className="mt-2.5 space-y-1 border-t border-white/10 pt-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setShowToolsMenu(false);
                          setShowShop(true);
                        }}
                        className="flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/8 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <ShoppingBag className="h-4 w-4 text-amber-400" />
                          <span>Cửa hàng &amp; Hộp quà</span>
                        </span>
                        <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                          {saveData.giftBoxCount > 0 ? `${saveData.giftBoxCount} hộp` : 'FO4'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowToolsMenu(false);
                          setShowLocker(true);
                        }}
                        className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/8 cursor-pointer"
                      >
                        <Shirt className="h-4 w-4 text-sky-400" />
                        <span>Tủ đồ (Cards, Bóng, Sân)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowToolsMenu(false);
                          controller?.enterMapEditor();
                        }}
                        className="flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/8 cursor-pointer"
                      >
                        <MapIcon className="h-4 w-4 text-amber-400" />
                        <span>Map Studio (Tự tạo sân)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowToolsMenu(false);
                          setShowTrophies(true);
                        }}
                        className="flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/8 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <Trophy className="h-4 w-4 text-amber-400" />
                          <span>Phòng Cúp &amp; BXH</span>
                        </span>
                        <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                          {saveData.cupTrophies} cúp
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowToolsMenu(false);
                          setShowSavedShots(true);
                        }}
                        className="flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/8 cursor-pointer"
                      >
                        <span className="flex items-center gap-2.5">
                          <Bookmark className="h-4 w-4 text-emerald-400" />
                          <span>Cú sút đã lưu</span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                          {saveData.savedShots.length}
                        </span>
                      </button>

                      {snapshot.hasReplayAvailable && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowToolsMenu(false);
                            controller?.openReplay();
                          }}
                          className="sm:hidden flex min-h-[40px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-white/8 cursor-pointer"
                        >
                          <Video className="h-4 w-4" />
                          <span>Xem lại pha bóng (Replay)</span>
                        </button>
                      )}
                    </div>
                  </>
                )}

                <div className="mt-2 space-y-1 border-t border-white/10 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowToolsMenu(false);
                      setShowPitchLight((v) => !v);
                    }}
                    className="flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/8 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      {snapshot.activeWeather === 'storm' ? (
                        <CloudLightning className="h-4 w-4 text-indigo-300" />
                      ) : snapshot.activeWeather === 'rain' ? (
                        <CloudRain className="h-4 w-4 text-sky-300" />
                      ) : snapshot.activeWeather === 'breezy' ? (
                        <Wind className="h-4 w-4 text-cyan-300" />
                      ) : (
                        <Sun className="h-4 w-4 text-amber-300" />
                      )}
                      <span>Thời tiết &amp; Ánh sáng</span>
                    </span>
                    <span className="font-mono text-[10px] text-cyan-300 tabular-nums">
                      {snapshot.wind.speedKmh > 0 ? `${snapshot.wind.speedKmh} km/h` : 'Êm'}
                    </span>
                  </button>

                  <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => controller?.toggleMute()}
                      className="flex min-h-[38px] items-center justify-between rounded-xl border border-white/10 bg-[#0A0F1A] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-white/25 cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        {saveData.soundMuted ? (
                          <VolumeX className="h-3.5 w-3.5 text-slate-400" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                        <span>Âm</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {saveData.soundMuted ? 'OFF' : 'ON'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => controller?.toggleHaptics()}
                      className="flex min-h-[38px] items-center justify-between rounded-xl border border-white/10 bg-[#0A0F1A] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-white/25 cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <Vibrate
                          className={`h-3.5 w-3.5 ${
                            saveData.hapticsEnabled === false
                              ? 'text-slate-400'
                              : 'text-amber-400'
                          }`}
                        />
                        <span>Rung</span>
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {saveData.hapticsEnabled === false ? 'OFF' : 'ON'}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setShowToolsMenu(false);
                      setShowHelp(true);
                    }}
                    className="flex min-h-[38px] w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/8 hover:text-white cursor-pointer"
                  >
                    <HelpCircle className="h-4 w-4" />
                    <span>Hướng dẫn chơi</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Compact Collapsible Lobby Quest Tracker (HUD Left Side) */}
      {!isEditor &&
        !isReplay &&
        snapshot.state !== 'SIMULATING' &&
        !showShop &&
        !showQuests &&
        !showLevelSelect &&
        !showLocker &&
        !showTrophies &&
        !showCheckIn &&
        !showEvents &&
        !showTsubasaLab && (
          <LobbyQuestTracker
            saveData={saveData}
            onClaimMission={handleClaimMissionWithReveal}
            onClaimMilestone={handleClaimMilestoneWithReveal}
            onClaimQuest={handleClaimCareerQuestWithReveal}
            onOpenModal={() => setShowQuests(true)}
          />
        )}

      {/* Quick Weather, Wind Gusts, Stadium Lighting & Pitch Surface Popover */}
      {showPitchLight && (
        <div className="animate-drawer-in pointer-events-auto fixed right-3 top-16 z-30 max-h-[82vh] w-[calc(100vw-24px)] max-w-80 overflow-y-auto broadcast-scroll rounded-2xl broadcast-glass p-4 sm:right-5">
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
          <div className="pointer-events-none absolute inset-x-0 top-14 sm:top-16 z-10 flex justify-center px-3">
            <div className="pointer-events-auto flex max-w-full items-center gap-2.5 rounded-xl broadcast-glass px-3 py-1.5 text-[11px] sm:text-xs text-slate-200">
              <span className="truncate">{statusGuidance}</span>
              {!currentLevel.isCustom && !isCup && !isShootout && !isFullMatch && (
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  className="flex items-center gap-1 text-amber-300 hover:text-amber-200 font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>{showHint ? 'Ẩn gợi ý' : 'Gợi ý'}</span>
                </button>
              )}
            </div>
          </div>
        )}

      {/* Shot Bonus Toast (1-2 Wall-Pass or Goal Target Ring) */}
      {snapshot.shotBonusBanner && !isEditor && !isReplay && (
        <div className="pointer-events-none absolute inset-x-0 top-24 z-20 flex justify-center px-4">
          <div className="flex items-center gap-2 rounded-xl border border-amber-400/50 broadcast-glass px-4 py-1.5 text-xs font-bold tracking-wide text-amber-300">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            <span>{snapshot.shotBonusBanner}</span>
          </div>
        </div>
      )}

      {showHint && !isEditor && !isReplay && (
        <div className="pointer-events-none absolute inset-x-0 top-26 z-10 flex justify-center px-4">
          <div className="pointer-events-auto max-w-lg rounded-xl border border-amber-400/35 broadcast-glass px-4 py-2.5 text-xs text-amber-100">
            <div className="flex items-start justify-between gap-3">
              <p>{currentLevel.hint}</p>
              {!isChallenge && !isDaily && !currentLevel.isCustom && (
                <button
                  type="button"
                  onClick={() => controller?.applyPracticeHintSetup()}
                  className="shrink-0 rounded-lg bg-amber-500/20 px-2.5 py-1 font-semibold text-amber-200 hover:bg-amber-500/30 cursor-pointer whitespace-nowrap"
                >
                  Thử thế sút
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Goal Flash Banner */}
      {snapshot.state === 'GOAL' && (
        <div className="pointer-events-none absolute inset-x-0 top-28 z-20 flex justify-center px-4">
          <div className="animate-goal-pop rounded-2xl border border-emerald-400/45 broadcast-glass px-10 py-4 text-center shadow-[0_20px_50px_rgba(16,185,129,0.28)]">
            <p className="font-display text-5xl font-extrabold italic tracking-wider text-emerald-400">
              GOAL!
            </p>
            <p className="mt-1 text-xs font-semibold text-slate-200">
              {isFullMatch && fullMatch
                ? `${
                    fullMatch.lastGoalTeam === 'p2'
                      ? fullMatch.team2.name
                      : fullMatch.team1.name
                  } ghi bàn!`
                : `Hoàn thành ${currentLevel.title}`}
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
        <div className="pointer-events-none fixed inset-x-0 bottom-2.5 sm:bottom-3 z-20 flex flex-col items-center px-2.5 sm:px-3">
          <button
            type="button"
            onClick={() => setDockOpen((prev) => !prev)}
            className="pointer-events-auto mb-1.5 flex items-center gap-1.5 rounded-xl broadcast-glass px-3 py-1 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            {dockOpen ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>Thu gọn HUD</span>
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>Hiện điều khiển</span>
              </>
            )}
          </button>

          {dockOpen && isKeeperSetup && (shootout || cup) && (
            <div className="pointer-events-auto flex w-full max-w-[780px] flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/35 broadcast-glass px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-amber-200">
                <Shield className="h-4 w-4 text-amber-400 shrink-0" />
                <span className="font-bold">
                  {isCup && cup
                    ? `Phòng ngự vs ${cup.opponentName} — Thủ môn của bạn`
                    : shootout?.opponent === 'cpu'
                    ? 'Đặt vị trí Thủ môn'
                    : shootout?.turn === 'p1'
                    ? 'Player 2 đặt Thủ môn'
                    : 'Player 1 đặt Thủ môn'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-[11px] text-slate-300">
                  <span>Vị trí X</span>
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
                  <span>Góc</span>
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
                  <span className="w-8 font-mono text-amber-300 tabular-nums">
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
                className="min-h-[42px] rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
              >
                {isCup || shootout?.opponent === 'cpu'
                  ? 'Sẵn sàng cản phá'
                  : 'Khóa Thủ môn'}
              </button>
            </div>
          )}

          {dockOpen && !isKeeperSetup && (
            <div className="pointer-events-auto flex w-full max-w-[1040px] flex-col gap-2 rounded-2xl broadcast-glass px-3 py-2.5 sm:px-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                {/* Group 1 & 2: Precision Tuning (Collapsed behind 1 tap on narrow mobile <640px, always shown on sm+) */}
                <div
                  className={`${
                    mobileControlsExpanded ? 'flex' : 'hidden sm:flex'
                  } w-full sm:w-auto flex-wrap items-center gap-1.5 pb-1 sm:pb-0 border-b border-white/10 sm:border-b-0`}
                >
                  <button
                    type="button"
                    onClick={handleCycleCamera}
                    title="Đổi góc Camera (Mặc định / Thấp / Cao / Cạnh)"
                    className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-white/12 bg-[#070B12] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-white/25 hover:text-white cursor-pointer whitespace-nowrap"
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
                      title="Chọn hướng mặt thẻ khi đặt xuống sân"
                      className={`min-h-[36px] rounded-xl border px-2.5 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                        snapshot.placementFaceMode === 'goal'
                          ? 'border-amber-400/45 bg-amber-500/20 text-amber-200'
                          : 'border-white/12 bg-[#070B12] text-slate-200 hover:border-white/25'
                      }`}
                    >
                      Ngắm: {snapshot.placementFaceMode === 'ball' ? 'Bóng' : 'Khung thành'}
                    </button>
                  )}

                  {isFullMatch && fullMatch && fullMatchControlTeamObj && (
                    <div
                      className="flex items-center rounded-xl border border-white/12 bg-[#070B12] p-0.5"
                      title="Chiến thuật chạy chỗ không bóng (Auto / Tấn công / Phòng thủ)"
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
                              className={`min-h-[32px] rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                                active
                                  ? modeOpt === 'attack'
                                    ? 'bg-emerald-600 text-white'
                                    : modeOpt === 'defend'
                                    ? 'bg-amber-500 text-slate-950'
                                    : 'bg-sky-600 text-white'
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
                    className="flex items-center rounded-xl border border-white/12 bg-[#070B12] p-0.5"
                    title="Kỹ thuật sút (Thường / Topspin Dip / Knuckleball)"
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
                          className={`min-h-[32px] rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-45 ${
                            active
                              ? tech.id === 'topspin'
                                ? 'bg-emerald-600 text-white'
                                : tech.id === 'knuckle'
                                ? 'bg-amber-500 text-slate-950'
                                : 'bg-sky-600 text-white'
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
                      title="Xóa vị trí đặt thẻ hiện tại"
                      className="flex min-h-[36px] items-center gap-1 rounded-xl border border-white/12 bg-[#070B12] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-rose-400/40 hover:text-rose-300 cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Gỡ thẻ</span>
                    </button>
                  )}

                  {/* Paper Contact Edge */}
                  <div
                    className="flex min-h-[36px] items-center gap-1 rounded-xl border border-white/12 bg-[#070B12] px-2 py-1"
                    title="Chỉnh mép tiếp xúc của thẻ giấy (Trái / Giữa / Phải)"
                  >
                    <MoveHorizontal className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                    <span className="text-[11px] text-slate-400">Cạnh</span>
                    <button
                      type="button"
                      disabled={!canAdjust}
                      onClick={() => controller?.setStrikerEdgeOffset(-0.46)}
                      className={`rounded-md px-2 py-1 text-[10px] font-extrabold cursor-pointer disabled:opacity-40 ${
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
                      aria-label="Điểm chạm cạnh thẻ giấy"
                      className="w-16 accent-amber-400 disabled:opacity-40 cursor-pointer"
                    />
                    <button
                      type="button"
                      disabled={!canAdjust}
                      onClick={() => controller?.setStrikerEdgeOffset(0)}
                      className={`rounded-md px-2 py-1 text-[10px] font-extrabold cursor-pointer disabled:opacity-40 ${
                        Math.abs(snapshot.strikerEdgeOffset) <= 0.18
                          ? 'bg-sky-600 text-white'
                          : 'bg-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      C
                    </button>
                    <button
                      type="button"
                      disabled={!canAdjust}
                      onClick={() => controller?.setStrikerEdgeOffset(0.46)}
                      className={`rounded-md px-2 py-1 text-[10px] font-extrabold cursor-pointer disabled:opacity-40 ${
                        snapshot.strikerEdgeOffset > 0.18
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      R
                    </button>
                  </div>

                  {/* Card Angle */}
                  <div className="flex min-h-[36px] items-center gap-1 rounded-xl border border-white/12 bg-[#070B12] px-2 py-1">
                    <Compass className="h-3.5 w-3.5 text-sky-400 shrink-0" />
                    <button
                      type="button"
                      disabled={!canAdjust}
                      onClick={() =>
                        controller?.setStrikerAngleDeg(
                          fullMatchBaseDeg +
                            Math.max(-85, displayAngleDeg - 4)
                        )
                      }
                      className="rounded px-1.5 py-1 text-[11px] font-mono text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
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
                      aria-label="Góc thẻ tiền đạo"
                      className="w-20 accent-sky-400 disabled:opacity-40 cursor-pointer"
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
                      className="rounded px-1.5 py-1 text-[11px] font-mono text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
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
                      title="Xoay thẳng mặt thẻ về tâm bóng"
                      className="rounded p-1 text-slate-300 hover:bg-slate-800 hover:text-white disabled:opacity-40 cursor-pointer"
                    >
                      <Crosshair className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Group 3 (Always Visible Primary Action Strip): Mobile Tuning Toggle + Loft + Power + Pause + Shoot */}
                <div className="flex flex-1 min-w-[240px] items-center justify-between sm:justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setMobileControlsExpanded((v) => !v)}
                    className={`sm:hidden flex min-h-[42px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold cursor-pointer shrink-0 ${
                      mobileControlsExpanded
                        ? 'border-sky-400 bg-sky-600/25 text-sky-200'
                        : 'border-white/12 bg-[#070B12] text-slate-200'
                    }`}
                  >
                    <Sliders className="h-3.5 w-3.5 text-sky-400" />
                    <span>{mobileControlsExpanded ? 'Gọn' : 'Chỉnh'}</span>
                  </button>

                  <div className="hidden xs:flex sm:flex flex-col items-end text-[11px] leading-tight whitespace-nowrap shrink-0">
                    <span className="text-slate-400">Độ bổng</span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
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
                      <span>{isPractice ? 'Lực thử' : 'Lực sút'}</span>
                      <span className="font-mono font-extrabold tabular-nums text-amber-300">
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
                        aria-label="Lực sút xem trước"
                        className="mt-1 w-full accent-emerald-400 cursor-pointer"
                      />
                    ) : (
                      <div className="relative mt-1.5 h-2.5 w-full overflow-hidden rounded-sm border border-white/12 bg-[#070B12]">
                        <div
                          className="h-full transition-all duration-75"
                          style={{
                            width: `${powerPct}%`,
                            backgroundColor:
                              powerPct > 82
                                ? '#EF4444'
                                : powerPct > 45
                                ? '#F59E0B'
                                : '#0EA5E9',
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
                      title="Tạm dừng đổi sơ đồ hoặc thay cầu thủ dự bị (tối đa 5 lần/đội)"
                      className="flex min-h-[42px] items-center gap-1 rounded-xl border border-white/15 bg-[#070B12] px-2.5 py-2 text-xs font-bold text-slate-200 hover:border-amber-400/45 hover:text-amber-200 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Pause className="h-3.5 w-3.5 text-amber-400" />
                      <span>({fullMatchControlTeamObj.pausesLeft})</span>
                    </button>
                  )}

                  {isCpuTurn ? (
                    <div className="flex min-h-[42px] items-center rounded-xl border border-amber-400/35 bg-amber-500/15 px-3.5 py-2 text-xs font-bold text-amber-300 whitespace-nowrap">
                      Lượt CPU...
                    </div>
                  ) : !snapshot.hasPlacedStriker ? (
                    <button
                      type="button"
                      onClick={() => controller?.autoPlaceBehindBall()}
                      className="min-h-[42px] rounded-xl bg-slate-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-600 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Đặt cầu thủ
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
                      className={`min-h-[42px] rounded-xl px-4 py-2 text-xs font-extrabold tracking-wide text-white transition-colors whitespace-nowrap shrink-0 select-none touch-none cursor-pointer disabled:opacity-45 shadow-lg ${
                        snapshot.state === 'CHARGING'
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-sky-600 hover:bg-sky-500'
                      }`}
                    >
                      {snapshot.state === 'CHARGING'
                        ? 'Thả để Sút!'
                        : 'Giữ để Sút'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Level Complete / Daily Challenge Complete Modal */}
      {snapshot.state === 'LEVEL_COMPLETE' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04060A]/75 p-4 backdrop-blur-xs">
          <div className="animate-modal-in w-full max-w-sm rounded-2xl broadcast-glass p-6 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              {isDaily
                ? `Daily Challenge Cleared · ${snapshot.dailyDateKey}`
                : currentLevel.isCustom
                ? 'Hoàn thành Map Tự Tạo'
                : `Hoàn thành Stage #${currentLevel.id}`}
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
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04060A]/75 p-4 backdrop-blur-xs">
          <div className="animate-modal-in w-full max-w-sm rounded-2xl broadcast-glass p-6 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-rose-400">
              Hết lượt đặt thẻ
            </p>
            <h2 className="mt-1 font-display text-3xl font-extrabold tracking-wide text-white">
              Cú Sút Chưa Vào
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

      {/* Isometric Stage Map & Real 3D Screenshot Preview Modal */}
      {showLevelSelect && (
        <StageMapModal
          levels={levels}
          currentLevel={currentLevel}
          saveData={saveData}
          controller={controller}
          onSelectLevel={handleSelectLevel}
          onPlayCustomLevel={handlePlayCustomLevel}
          onOpenEditor={(custom) => controller?.enterMapEditor(custom)}
          onDeleteCustomLevel={(customId) => controller?.deleteCustomLevel(customId)}
          onClose={() => setShowLevelSelect(false)}
        />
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
        <BroadcastModal
          title="Penalty Shootout"
          subtitle="5 lượt sút mỗi đội + Sudden Death"
          icon={<Trophy className="h-5 w-5 text-amber-400" />}
          accentHex="#F59E0B"
          maxWidthClass="max-w-sm"
          zIndexClass="z-30"
          onClose={() => setShowShootoutPicker(false)}
        >
          <div className="space-y-3 p-5">
            <button
              type="button"
              onClick={() => handleStartShootout('cpu')}
              className="flex min-h-[64px] w-full items-center justify-between rounded-xl border border-sky-500/40 bg-sky-500/14 p-3.5 text-left transition-colors hover:bg-sky-500/24 cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-white">1P vs CPU</p>
                <p className="text-[11px] text-slate-300">
                  Luân phiên sút &amp; chỉnh thủ môn đấu với AI
                </p>
              </div>
              <Trophy className="h-5 w-5 text-amber-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => handleStartShootout('p2')}
              className="flex min-h-[64px] w-full items-center justify-between rounded-xl border border-amber-500/40 bg-amber-500/14 p-3.5 text-left transition-colors hover:bg-amber-500/24 cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-white">
                  2P Cùng Máy (Pass &amp; Play)
                </p>
                <p className="text-[11px] text-slate-300">
                  Một người đặt Thủ môn, người kia kéo thẻ dứt điểm
                </p>
              </div>
              <Users className="h-5 w-5 text-amber-300 shrink-0" />
            </button>
          </div>
        </BroadcastModal>
      )}

      {/* Shootout Match Winner Modal */}
      {isShootout && shootout?.phase === 'MATCH_OVER' && shootout.winner && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04060A]/75 p-4 backdrop-blur-xs">
          <div className="animate-modal-in w-full max-w-sm rounded-2xl broadcast-glass p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <Trophy className="h-6 w-6" />
            </div>
            <p className="mt-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              Kết Quả Luân Lưu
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
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04060A]/75 p-4 backdrop-blur-xs">
            <div className="animate-modal-in w-full max-w-md rounded-2xl broadcast-glass p-6 text-center">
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
        <BroadcastModal
          title="6v6 Full Match"
          subtitle="2 hiệp × 3 phút · Shot Clock 15s · Hòa đá Luân lưu"
          icon={<Users className="h-5 w-5 text-sky-400" />}
          accentHex="#0EA5E9"
          maxWidthClass="max-w-sm"
          zIndexClass="z-30"
          onClose={() => setShowFullMatchPicker(false)}
        >
          <div className="space-y-3 p-5">
            <button
              type="button"
              onClick={() => handleStartFullMatch('cpu')}
              className="flex min-h-[64px] w-full items-center justify-between rounded-xl border border-sky-500/40 bg-sky-500/14 p-3.5 text-left transition-colors hover:bg-sky-500/24 cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-white">1P vs CPU</p>
                <p className="text-[11px] text-slate-300">
                  Dẫn dắt Blue XI (6v6) đối đầu Crimson CPU
                </p>
              </div>
              <Trophy className="h-5 w-5 text-amber-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => handleStartFullMatch('p2')}
              className="flex min-h-[64px] w-full items-center justify-between rounded-xl border border-indigo-400/40 bg-indigo-500/14 p-3.5 text-left transition-colors hover:bg-indigo-500/24 cursor-pointer"
            >
              <div>
                <p className="text-sm font-bold text-white">
                  2P Cùng Máy (Pass &amp; Play)
                </p>
                <p className="text-[11px] text-slate-300">
                  Cầu thủ gần bóng nhất tiếp tục sút từ điểm bóng dừng
                </p>
              </div>
              <Users className="h-5 w-5 text-indigo-300 shrink-0" />
            </button>
          </div>
        </BroadcastModal>
      )}

      {/* 6v6 Full Match Tactical Pause Modal (Formations & Substitutions) */}
      {isFullMatch &&
        fullMatch &&
        fullMatch.phase === 'PAUSED' &&
        fullMatch.pausedByTeam &&
        fullMatchPausedTeamObj && (
          <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04060A]/75 p-4 backdrop-blur-xs">
            <div className="animate-modal-in flex max-h-[88dvh] w-full max-w-xl flex-col overflow-y-auto broadcast-scroll rounded-2xl broadcast-glass p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    Tạm Dừng Chiến Thuật · Còn {fullMatchPausedTeamObj.pausesLeft} lượt
                  </p>
                  <h2 className="font-display text-2xl font-extrabold tracking-wide text-white">
                    {fullMatchPausedTeamObj.name} · Đội hình &amp; Thay người
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => controller?.resumeFullMatch()}
                  className="flex min-h-[42px] items-center gap-1.5 rounded-xl bg-sky-600 px-4 py-2 text-xs font-extrabold text-white hover:bg-sky-500 cursor-pointer whitespace-nowrap"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Tiếp tục trận</span>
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
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04060A]/75 p-4 backdrop-blur-xs">
          <div className="animate-modal-in w-full max-w-sm rounded-2xl broadcast-glass p-6 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
              Hết Hiệp 1
            </p>
            <h2 className="mt-1 font-display text-3xl font-extrabold tracking-wide text-white">
              Nghỉ Giữa Hiệp
            </h2>
            <div className="mt-4 flex items-center justify-center gap-4 rounded-xl border border-white/10 bg-[#070B12] py-3 font-mono text-2xl font-extrabold text-white tabular-nums">
              <span className="text-sm font-sans text-slate-300">
                {fullMatch.team1.name}
              </span>
              <span className="text-sky-400">{fullMatch.team1.score}</span>
              <span className="text-slate-500">-</span>
              <span className="text-amber-400">{fullMatch.team2.score}</span>
              <span className="text-sm font-sans text-slate-300">
                {fullMatch.team2.name}
              </span>
            </div>
            <p className="mt-3 text-xs text-slate-400">
              {fullMatch.team2.name} giao bóng mở đầu Hiệp 2 tại vòng tròn giữa sân.
            </p>
            <button
              type="button"
              onClick={() => controller?.startFullMatchSecondHalf()}
              className="mt-5 min-h-[44px] w-full rounded-xl bg-sky-600 py-2.5 text-xs font-extrabold text-white hover:bg-sky-500 cursor-pointer"
            >
              Bắt Đầu Hiệp 2 (03:00)
            </button>
          </div>
        </div>
      )}

      {/* 6v6 Full-Time Result & Penalty Shootout Tiebreaker Modal */}
      {isFullMatch && fullMatch && fullMatch.phase === 'MATCH_OVER' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04060A]/75 p-4 backdrop-blur-xs">
          <div className="animate-modal-in w-full max-w-sm rounded-2xl broadcast-glass p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
              <Trophy className="h-6 w-6" />
            </div>
            <p className="mt-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              Chung Cuộc · 6v6 Full Match
            </p>
            <h2 className="mt-1 font-display text-3xl font-extrabold tracking-wide text-white">
              {fullMatch.winner === 'p1'
                ? `${fullMatch.team1.name} Thắng!`
                : fullMatch.winner === 'p2'
                ? `${fullMatch.team2.name} Thắng!`
                : 'Hòa Sau 2 Hiệp!'}
            </h2>

            <div className="mt-4 flex items-center justify-center gap-4 rounded-xl border border-white/10 bg-[#070B12] py-3 font-mono text-2xl font-extrabold text-white tabular-nums">
              <span className="text-sky-400">{fullMatch.team1.score}</span>
              <span className="text-slate-500">-</span>
              <span className="text-amber-400">{fullMatch.team2.score}</span>
            </div>

            <div className="mt-4 flex flex-col gap-2">
              {fullMatch.winner === 'draw' && (
                <button
                  type="button"
                  onClick={() => controller?.startTiebreakerShootoutFromFullMatch()}
                  className="min-h-[44px] w-full rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer"
                >
                  Đá Luân Lưu Phân Định
                </button>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => controller?.startFullMatch(fullMatch.opponent)}
                  className="min-h-[42px] flex-1 rounded-xl bg-sky-600 py-2.5 text-xs font-bold text-white hover:bg-sky-500 cursor-pointer"
                >
                  Đá lại
                </button>
                <button
                  type="button"
                  onClick={() => controller?.setMode('challenge')}
                  className="min-h-[42px] flex-1 rounded-xl border border-white/15 bg-[#070B12] py-2.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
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
        <BroadcastModal
          title="Hướng Dẫn Chơi Paper Strike 3D"
          subtitle="Điều khiển kéo thả thẻ giấy, xoáy bóng & các chế độ thi đấu"
          icon={<HelpCircle className="h-5 w-5 text-sky-400" />}
          maxWidthClass="max-w-md"
          zIndexClass="z-30"
          onClose={() => setShowHelp(false)}
        >
          <div className="flex-1 overflow-y-auto broadcast-scroll p-5 sm:p-6">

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
              className="mt-6 min-h-[44px] w-full rounded-xl bg-sky-600 py-2.5 text-xs font-bold text-white hover:bg-sky-500 cursor-pointer"
            >
              Quay lại sân đấu
            </button>
          </div>
        </BroadcastModal>
      )}

      {/* Cửa Hàng Trang Bị (Shop) */}
      {showShop && (
        <ShopModal
          saveData={saveData}
          onBuyItem={(id) =>
            controller?.purchaseShopItem(id) ?? {
              ok: false,
              message: 'Game chưa sẵn sàng.',
            }
          }
          onOpenGiftBox={handleOpenGiftBoxWithReveal}
          onEquipItem={(kind, itemId) => {
            if (kind === 'player') controller?.selectPlayerVersion(itemId);
            if (kind === 'ball') controller?.selectBallVersion(itemId);
            if (kind === 'pitch') controller?.selectPitchTheme(itemId);
          }}
          onClaimDailyMission={handleClaimMissionWithReveal}
          onClaimDailyMilestone={handleClaimMilestoneWithReveal}
          onClaimCareerQuest={handleClaimCareerQuestWithReveal}
          onClose={() => setShowShop(false)}
        />
      )}

      {/* Nhiệm Vụ Hằng Ngày & Chuỗi Săn Thẻ (Lobby Modal) */}
      {showQuests && (
        <QuestsModal
          saveData={saveData}
          onClaimMission={handleClaimMissionWithReveal}
          onClaimMilestone={handleClaimMilestoneWithReveal}
          onClaimQuest={handleClaimCareerQuestWithReveal}
          onEquipPlayer={(playerId) => controller?.selectPlayerVersion(playerId)}
          onOpenShop={() => setShowShop(true)}
          onClose={() => setShowQuests(false)}
        />
      )}

      {/* Điểm Danh Hằng Ngày */}
      {showCheckIn && (
        <CheckInModal
          saveData={saveData}
          onClaim={handleClaimCheckInWithReveal}
          onClose={() => setShowCheckIn(false)}
        />
      )}

      {/* Sự Kiện & Nhiệm Vụ */}
      {showEvents && (
        <EventsModal
          saveData={saveData}
          onClaimEvent={handleClaimEventWithReveal}
          onClose={() => setShowEvents(false)}
        />
      )}

      {/* Phần Tách Riêng: Phòng Giả Lập Captain Tsubasa */}
      {showTsubasaLab && (
        <TsubasaSimulatorModal
          overlayEnabled={tsubasaOverlayEnabled}
          preferredPlayerId={tsubasaPreferredPlayerId}
          onToggleOverlay={setTsubasaOverlayEnabled}
          onChangePreferredPlayer={setTsubasaPreferredPlayerId}
          onStart3DMatch={(formations) => {
            setShowTsubasaLab(false);
            controller?.startTsubasa3DMatch(formations);
          }}
          onClose={() => setShowTsubasaLab(false)}
        />
      )}

      {/* Radar Nhận Diện Skill Tsubasa trên sân 3D (chỉ bật khi người chơi chọn) */}
      {tsubasaOverlayEnabled && !isEditor && !isReplay && !showTsubasaLab && (
        <TsubasaSkillOverlay
          snapshot={snapshot}
          preferredPlayerId={tsubasaPreferredPlayerId}
          muted={saveData.soundMuted}
          onToggleMute={() => controller?.toggleMute()}
          onVisualSkillChange={(skillId) =>
            controller?.setTsubasaVisualSkillEffect(skillId)
          }
          onOpenLab={() => setShowTsubasaLab(true)}
          onDisable={() => setTsubasaOverlayEnabled(false)}
        />
      )}

      {/* Màn hình công bố mở quà & nhận thưởng */}
      {rewardReveal && (
        <RewardRevealOverlay
          reward={rewardReveal}
          onEquip={(kind, itemId) => {
            if (kind === 'player') controller?.selectPlayerVersion(itemId);
            if (kind === 'ball') controller?.selectBallVersion(itemId);
            if (kind === 'pitch') controller?.selectPitchTheme(itemId);
          }}
          onClose={() => setRewardReveal(null)}
        />
      )}
    </>
  );
};
