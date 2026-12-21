import React, { useState } from 'react';
import {
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Crosshair,
  Edit3,
  Eye,
  Grid,
  HelpCircle,
  Lightbulb,
  Link2,
  Map as MapIcon,
  MoveHorizontal,
  Play,
  RotateCcw,
  Shirt,
  Star,
  Sun,
  Trash2,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { DEFAULT_LIGHTING_LEVEL, PITCH_THEMES } from '../catalog/items';
import { EditorDraft, GameController } from '../controllers/GameController';
import { GameSnapshot } from '../managers/GameStateManager';
import {
  CameraViewPreset,
  CustomLevelData,
  GOAL_BLOCKER_LABELS,
  LevelData,
  SaveData,
} from '../types/game';
import { LockerModal } from './LockerModal';
import { MapEditorDock } from './MapEditorDock';
import { MapThumbnail } from './MapThumbnail';
import { ReplayDock } from './ReplayDock';
import { SavedShotsModal } from './SavedShotsModal';

interface UIManagerProps {
  controller: GameController | null;
  snapshot: GameSnapshot;
  saveData: SaveData;
  levels: LevelData[];
  currentLevel: LevelData;
  editorDraft: EditorDraft | null;
}

const CHAPTERS: Array<{ label: string; minId: number; maxId: number }> = [
  { label: 'All (1–70)', minId: 1, maxId: 70 },
  { label: 'Core (1–15)', minId: 1, maxId: 15 },
  { label: 'Corners (16–25)', minId: 16, maxId: 25 },
  { label: 'Split Goal (26–35)', minId: 26, maxId: 35 },
  { label: 'High/Low (36–45)', minId: 36, maxId: 45 },
  { label: 'Banks (46–55)', minId: 46, maxId: 55 },
  { label: 'Finals (56–65)', minId: 56, maxId: 65 },
  { label: 'Bounce Lab (66–70)', minId: 66, maxId: 70 },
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
  const [showPitchLight, setShowPitchLight] = useState(false);
  const [showSavedShots, setShowSavedShots] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [shotSavedFlash, setShotSavedFlash] = useState(false);
  const [shotSharedFlash, setShotSharedFlash] = useState(false);
  const [activeCam, setActiveCam] = useState<CameraViewPreset>('default');

  const powerPct = Math.round(snapshot.chargePower * 100);
  const loftPct = Math.round(snapshot.loftRatio * 100);
  const loftLabel =
    loftPct === 0 ? 'Ground' : loftPct <= 55 ? 'Low Loft' : 'High Chip';
  const isChallenge = snapshot.mode === 'challenge';
  const isEditor = snapshot.state === 'EDITOR';
  const isReplay = snapshot.state === 'REPLAY';
  const isTestingCustom = controller?.isTestingCustomMap() ?? false;

  const canAdjust =
    snapshot.hasPlacedStriker &&
    (snapshot.state === 'AIMING' || snapshot.state === 'CHARGING');
  const canClearStriker =
    snapshot.hasPlacedStriker &&
    snapshot.state === 'AIMING' &&
    (!isChallenge || snapshot.repositionsLeft > 0);

  const handleCameraPreset = (preset: CameraViewPreset) => {
    setActiveCam(preset);
    controller?.setCameraPreset(preset);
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

  const handleToggleMode = (mode: 'challenge' | 'practice') => {
    controller?.setMode(mode);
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
      : snapshot.state === 'PLACING'
      ? 'Click inside the ring to place striker — closer chips higher, farther drives flat'
      : snapshot.state === 'AIMING'
      ? snapshot.outcomeReason
        ? `${snapshot.outcomeReason} Adjust placement or angle, then hold Shoot.`
        : 'Tune striker angle, then hold Shoot (or hold directly on the card)'
      : snapshot.state === 'CHARGING'
      ? 'Charging power — release to strike!'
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
              {currentLevel.isCustom
                ? 'CUSTOM'
                : `${String(currentLevel.id).padStart(2, '0')}/${levels.length}`}
            </span>
            <span className="hidden sm:inline text-slate-400">·</span>
            <span className="hidden sm:inline max-w-[160px] truncate">
              {currentLevel.title}
            </span>
          </button>
        </div>

        {/* Center: Unboxed Level Metadata & Goal Cover Tag */}
        {!isEditor && !isReplay && (
          <div className="pointer-events-auto hidden lg:flex items-center gap-3 rounded-lg border border-white/12 bg-[#16191F]/94 px-4 py-2 text-xs text-slate-300 shadow-sm">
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
            {isChallenge ? (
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
            {currentLevel.sideRails && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-300">Side Rails</span>
              </>
            )}
          </div>
        )}

        {/* Right: Locker + Map Studio + Replay + Mode + Reset + Sound + Help */}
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
                <span className="hidden sm:inline">Map Studio</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSavedShots(true)}
                className="flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#16191F]/94 px-2.5 py-2 text-xs font-medium text-slate-200 hover:bg-[#222730] hover:text-white cursor-pointer whitespace-nowrap"
              >
                <Bookmark className="h-3.5 w-3.5 text-emerald-400" />
                <span className="hidden sm:inline">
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
                    !isChallenge
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Practice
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
                <span className="hidden md:inline">Reset</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setShowPitchLight((v) => !v)}
            title="Pitch Themes & Lighting"
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-medium cursor-pointer ${
              showPitchLight
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                : 'border-white/12 bg-[#16191F]/94 text-slate-200 hover:bg-[#222730] hover:text-white'
            }`}
          >
            <Sun className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden md:inline">
              {Math.round(saveData.lightingLevel * 100)}%
            </span>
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

      {/* Quick Pitch Theme & Lighting Brightness Popover */}
      {showPitchLight && (
        <div className="pointer-events-auto fixed right-4 top-16 z-30 w-72 rounded-xl border border-white/15 bg-[#16191F]/98 p-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 text-xs font-bold text-white">
              <Sun className="h-3.5 w-3.5 text-amber-300" />
              <span>Pitch &amp; Lighting</span>
            </span>
            <button
              type="button"
              onClick={() => setShowPitchLight(false)}
              className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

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
                  72%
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

          <div className="mt-3">
            <p className="text-[11px] font-medium text-slate-300">Pitch Surface</p>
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
              {!currentLevel.isCustom && (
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

      {showHint && !isEditor && !isReplay && (
        <div className="pointer-events-none absolute inset-x-0 top-26 z-10 flex justify-center px-4">
          <div className="pointer-events-auto max-w-lg rounded-lg border border-amber-400/30 bg-[#16191F]/95 px-4 py-2.5 text-xs text-amber-100 shadow-md">
            <div className="flex items-start justify-between gap-3">
              <p>{currentLevel.hint}</p>
              {!isChallenge && !currentLevel.isCustom && (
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
              {currentLevel.title} Cleared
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

          {dockOpen && (
            <div className="pointer-events-auto flex w-full max-w-[1060px] flex-wrap items-center justify-between gap-3 rounded-xl border border-white/12 bg-[#16191F]/95 px-4 py-3 shadow-xl">
              {/* Camera View Presets */}
              <div className="flex items-center gap-2">
                <span className="flex items-center gap-1 text-xs text-slate-400 whitespace-nowrap">
                  <Eye className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Cam</span>
                </span>
                <div className="flex items-center gap-1 rounded-lg bg-[#0F1115] p-1">
                  {(['default', 'low', 'top', 'side'] as CameraViewPreset[]).map(
                    (preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handleCameraPreset(preset)}
                        className={`px-2 py-1 text-xs font-medium capitalize rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          activeCam === preset
                            ? 'bg-slate-700 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {preset}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* Placement Aim Mode + Striker Angle + Paper Edge Offset + Clear */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Place facing mode: face Ball vs face Goal (lets clicks strike off-center edge) */}
                <div
                  className="flex items-center rounded-md border border-white/10 bg-[#0F1115] p-0.5 text-[11px]"
                  title="Choose whether clicking places the card facing the ball center or facing the goal"
                >
                  <button
                    type="button"
                    onClick={() => controller?.setPlacementFaceMode('ball')}
                    className={`rounded px-1.5 py-0.5 font-medium cursor-pointer ${
                      snapshot.placementFaceMode === 'ball'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Face Ball
                  </button>
                  <button
                    type="button"
                    onClick={() => controller?.setPlacementFaceMode('goal')}
                    className={`rounded px-1.5 py-0.5 font-medium cursor-pointer ${
                      snapshot.placementFaceMode === 'goal'
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Goal Line
                  </button>
                </div>

                {/* Paper Edge ("Mép giấy") Lateral Contact Shift */}
                <div className="flex items-center gap-1 rounded-md border border-white/10 bg-[#0F1115] px-2 py-1">
                  <MoveHorizontal className="h-3.5 w-3.5 text-amber-300" />
                  <span className="text-[11px] text-slate-400">Edge</span>
                  <button
                    type="button"
                    disabled={!canAdjust}
                    onClick={() => controller?.setStrikerEdgeOffset(-0.46)}
                    title="Line up Left Paper Edge with ball"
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
                    className="w-16 sm:w-20 accent-amber-400 disabled:opacity-40 cursor-pointer"
                  />
                  <button
                    type="button"
                    disabled={!canAdjust}
                    onClick={() => controller?.setStrikerEdgeOffset(0)}
                    title="Center of paper card"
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
                    title="Line up Right Paper Edge with ball"
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold cursor-pointer disabled:opacity-40 ${
                      snapshot.strikerEdgeOffset > 0.18
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    R
                  </button>
                </div>

                {/* Striker Angle */}
                <div className="flex items-center gap-1.5">
                  <span className="flex items-center gap-1 text-xs text-slate-400 whitespace-nowrap">
                    <Compass className="h-3.5 w-3.5" />
                  </span>
                  <button
                    type="button"
                    disabled={!canAdjust}
                    onClick={() =>
                      controller?.setStrikerAngleDeg(snapshot.strikerAngleDeg - 4)
                    }
                    className="rounded-md bg-[#0F1115] px-1.5 py-1 text-xs font-mono text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  >
                    -4°
                  </button>
                  <input
                    type="range"
                    min={-85}
                    max={85}
                    step={1}
                    disabled={!canAdjust}
                    value={Math.max(-85, Math.min(85, snapshot.strikerAngleDeg))}
                    onChange={(e) =>
                      controller?.setStrikerAngleDeg(Number(e.target.value))
                    }
                    aria-label="Striker card angle"
                    className="w-20 sm:w-24 accent-blue-500 disabled:opacity-40 cursor-pointer"
                  />
                  <button
                    type="button"
                    disabled={!canAdjust}
                    onClick={() =>
                      controller?.setStrikerAngleDeg(snapshot.strikerAngleDeg + 4)
                    }
                    className="rounded-md bg-[#0F1115] px-1.5 py-1 text-xs font-mono text-slate-200 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                  >
                    +4°
                  </button>
                  <span className="w-9 text-right font-mono text-xs tabular-nums text-slate-200">
                    {snapshot.strikerAngleDeg}°
                  </span>
                  <button
                    type="button"
                    disabled={!canAdjust}
                    onClick={() => controller?.aimStrikerAtBall()}
                    title="Center angle toward ball"
                    className="rounded-md border border-white/10 bg-[#0F1115] p-1.5 text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!canClearStriker}
                    onClick={() => controller?.clearStrikerPlacement()}
                    title={
                      isChallenge && snapshot.repositionsLeft === 0
                        ? 'No repositions remaining'
                        : 'Clear current striker placement'
                    }
                    className="flex items-center gap-1 rounded-md border border-white/10 bg-[#0F1115] px-2 py-1.5 text-xs font-medium text-slate-200 hover:border-red-400/40 hover:text-red-300 disabled:opacity-35 whitespace-nowrap cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear</span>
                  </button>
                </div>
              </div>

              {/* Loft Readout + Physical Power Gauge & Hold-to-Shoot Button */}
              <div className="flex flex-1 min-w-[260px] items-center justify-end gap-3">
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

                <div className="flex flex-col flex-1 max-w-[160px]">
                  <div className="flex items-center justify-between text-[11px] text-slate-300">
                    <span>{isChallenge ? 'Shot Power' : 'Preview Power'}</span>
                    <span className="font-mono font-bold tabular-nums text-amber-300">
                      {powerPct}%
                    </span>
                  </div>
                  {!isChallenge && canAdjust ? (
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

                {!snapshot.hasPlacedStriker ? (
                  <button
                    type="button"
                    onClick={() => controller?.autoPlaceBehindBall()}
                    className="rounded-lg bg-slate-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-600 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Place Striker
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={
                      snapshot.state !== 'AIMING' &&
                      snapshot.state !== 'CHARGING'
                    }
                    onPointerDown={handleShootDown}
                    onPointerUp={handleShootUp}
                    onPointerLeave={handleShootUp}
                    onPointerCancel={handleShootUp}
                    className={`rounded-lg px-5 py-2.5 text-xs font-bold tracking-wide text-white transition-colors whitespace-nowrap shrink-0 select-none touch-none cursor-pointer disabled:opacity-45 ${
                      snapshot.state === 'CHARGING'
                        ? 'bg-amber-600'
                        : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                    }`}
                  >
                    {snapshot.state === 'CHARGING'
                      ? 'Release to Shoot!'
                      : 'Hold to Shoot'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Level Complete Modal */}
      {snapshot.state === 'LEVEL_COMPLETE' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
          <div className="w-full max-w-sm rounded-xl border border-white/15 bg-[#16191F] p-6 text-center shadow-2xl">
            <p className="text-xs font-medium text-emerald-400">
              {currentLevel.isCustom
                ? 'Custom Map Cleared'
                : `Level ${currentLevel.id} Complete`}
            </p>
            <h2 className="mt-1 font-display text-3xl font-extrabold tracking-wide text-white">
              {currentLevel.title}
            </h2>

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

            <p className="mt-3 text-xs text-slate-300">
              {isChallenge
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
              {isTestingCustom ? (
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

      {/* Locker Modal (Cards, Balls & Pitches Catalog) */}
      {showLocker && (
        <LockerModal
          selectedPlayerId={saveData.selectedPlayerId}
          selectedBallId={saveData.selectedBallId}
          selectedPitchId={saveData.selectedPitchId}
          lightingLevel={saveData.lightingLevel}
          onSelectPlayer={(id) => controller?.selectPlayerVersion(id)}
          onSelectBall={(id) => controller?.selectBallVersion(id)}
          onSelectPitch={(id) => controller?.selectPitchTheme(id)}
          onChangeLighting={(lvl) => controller?.setLightingLevel(lvl)}
          onClose={() => setShowLocker(false)}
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
                  1. Rotate &amp; Observe Goal Blockers
                </h3>
                <p>
                  Drag anywhere on the stadium to orbit 360°. Some goals feature
                  blocked corners, vertical halves (requiring a low drive or
                  high chip), or partial splits.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  2. Place, Clear &amp; Angle Your Die-Cut Striker
                </h3>
                <p>
                  Click inside the ring around the ball to place your folded
                  paper striker (use <strong>Clear</strong> to pick another
                  spot). Closer to the ball chips higher; farther back drives
                  flat. Placing outside the inner reach ring or angled wide will
                  whiff!
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  3. Compress, Release &amp; Slow-Mo Replay
                </h3>
                <p>
                  Hold <strong>Hold to Shoot</strong> (or hold directly on the
                  card) to compress the fold and charge power. After any shot,
                  click <strong>Replay</strong> to review slow-motion angles
                  like TV Broadcast, Behind Striker, Goal Cam, or Touchline.
                </p>
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">
                  4. Locker &amp; Map Studio
                </h3>
                <p>
                  Swap striker kits and match balls anytime in{' '}
                  <strong>Locker</strong>, or build and test-play your own
                  puzzles in <strong>Map Studio</strong>.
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
