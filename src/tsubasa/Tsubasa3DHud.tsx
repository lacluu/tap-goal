import React, { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Film,
  Flame,
  LayoutGrid,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ALL_TSUBASA_SKILLS, getTsubasaPlayerById } from './characters';
import { FormationEditor } from './FormationEditor';
import { SavedFormations, loadSavedFormations, saveFormations } from './formations';
import { TsubasaAnimeVfxOverlay } from './TsubasaAnimeVfxOverlay';
import { TsubasaSkillCinematic } from './TsubasaSkillCinematic';
import { Tsubasa3DMatchSnapshot, TsubasaCameraChoice } from './tsubasa3dTypes';

interface Tsubasa3DHudProps {
  match: Tsubasa3DMatchSnapshot;
  muted: boolean;
  onCameraChange: (mode: TsubasaCameraChoice) => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onTriggerSkill: () => void;
  onToggleAutoCinematic: (enabled: boolean) => void;
  onDurationChange: (sec: number) => void;
  onConfirmCinematic: () => void;
  onApplyFormations: (formations: SavedFormations) => void;
  onToggleMute: () => void;
  onOpenLab: () => void;
  onExit: () => void;
}

const CAMERA_MODES: Array<{ id: TsubasaCameraChoice; label: string }> = [
  { id: 'striker', label: 'Theo cầu thủ' },
  { id: 'ball', label: 'Theo bóng' },
  { id: 'goal', label: 'Theo cầu môn' },
  { id: 'free', label: 'Free' },
];

const GAME_PRESETS: Array<{ id: TsubasaCameraChoice; label: string }> = [
  { id: 'default', label: 'Mặc định' },
  { id: 'low', label: 'Thấp' },
  { id: 'top', label: 'Trên cao' },
  { id: 'side', label: 'Cạnh sân' },
];

const ACTION_BADGES: Record<string, { label: string; color: string }> = {
  kickoff: { label: 'GIAO BÓNG', color: 'text-sky-300' },
  pass: { label: 'CHUYỀN', color: 'text-emerald-300' },
  shoot: { label: 'SÚT', color: 'text-amber-300' },
  skill: { label: 'TUYỆT KỸ', color: 'text-orange-300' },
  corner: { label: 'PHẠT GÓC', color: 'text-yellow-300' },
  throw_in: { label: 'SÚT BIÊN', color: 'text-cyan-300' },
  goal_kick: { label: 'PHÁT BÓNG LÊN', color: 'text-slate-200' },
  gk_restart: { label: 'GK CẦM BÓNG', color: 'text-emerald-200' },
};

const DURATION_OPTIONS = [5, 6.5, 8, 10];

export const Tsubasa3DHud: React.FC<Tsubasa3DHudProps> = ({
  match,
  muted,
  onCameraChange,
  onTogglePause,
  onRestart,
  onTriggerSkill,
  onToggleAutoCinematic,
  onDurationChange,
  onConfirmCinematic,
  onApplyFormations,
  onToggleMute,
  onOpenLab,
  onExit,
}) => {
  const [showStats, setShowStats] = useState(false);
  const [showFormations, setShowFormations] = useState(false);
  const [showPresets, setShowPresets] = useState(false);
  const [formations, setFormations] = useState<SavedFormations>(() => loadSavedFormations());

  const badge = ACTION_BADGES[match.actionKind] ?? ACTION_BADGES.pass;

  const handleSaveFormations = (next: SavedFormations) => {
    setFormations(next);
    saveFormations(next);
    onApplyFormations(next);
    setShowFormations(false);
  };

  const activeFlightSkill = match.activeSkillId
    ? ALL_TSUBASA_SKILLS.find((entry) => entry.skill.id === match.activeSkillId)?.skill ?? null
    : null;
  const activeFlightPlayer = match.activeSkillPlayerId
    ? getTsubasaPlayerById(match.activeSkillPlayerId)
    : null;

  return (
    <>
      {/* TOP BROADCAST SCOREBOARD BAR */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between gap-2 p-2.5 sm:p-4">
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onExit}
            className="broadcast-glass flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:bg-white/15 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Thoát</span>
          </button>
          <button
            type="button"
            onClick={onOpenLab}
            className="broadcast-glass flex min-h-[38px] items-center gap-1.5 rounded-xl border-sky-400/35 px-3 py-1.5 text-xs font-bold text-sky-200 transition-colors hover:bg-sky-500/20 cursor-pointer"
          >
            <Flame className="h-3.5 w-3.5 text-orange-400" />
            <span className="hidden md:inline">Phòng Tsubasa</span>
          </button>
        </div>

        {/* TV Scoreboard */}
        <div className="pointer-events-auto flex flex-col items-center">
          <div className="broadcast-glass flex items-center gap-3 rounded-2xl px-4 py-2 sm:gap-5 sm:px-5">
            <div className="flex items-center gap-2 text-right">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                  {match.homeName}
                </p>
                <p className="font-mono text-[10px] text-slate-400">
                  {match.homePresetLabel}
                </p>
              </div>
              <span className="h-3.5 w-3.5 rounded-sm bg-sky-400 ring-1 ring-white/40" />
            </div>

            <div className="flex flex-col items-center px-1">
              <div className="font-display text-2xl font-extrabold leading-none tabular-nums text-white sm:text-3xl">
                {match.homeScore} <span className="text-slate-500">-</span> {match.awayScore}
              </div>
              <span className="mt-0.5 font-mono text-[10px] font-semibold tabular-nums text-slate-300">
                Lượt {match.turnNumber}/{match.maxTurns}
              </span>
            </div>

            <div className="flex items-center gap-2 text-left">
              <span className="h-3.5 w-3.5 rounded-sm bg-orange-500 ring-1 ring-white/40" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-orange-300">
                  {match.awayName}
                </p>
                <p className="font-mono text-[10px] text-slate-400">
                  {match.awayPresetLabel}
                </p>
              </div>
            </div>
          </div>

          <div className="broadcast-glass mt-1.5 flex items-center gap-2 rounded-xl px-3 py-1 text-[11px]">
            <span className={`font-extrabold ${badge.color}`}>{badge.label}</span>
            <span className="text-slate-500">·</span>
            <span className="font-bold text-white">
              {match.activeKickerName} #{match.activeKickerNumber}
            </span>
            <span className="hidden sm:inline text-slate-400">({match.activeKickerRole})</span>
          </div>
        </div>

        {/* Right utility */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowStats((v) => !v)}
            className="broadcast-glass flex min-h-[38px] items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/15 cursor-pointer"
          >
            <span className="hidden sm:inline">Thống kê</span>
            {showStats ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="broadcast-glass flex min-h-[38px] min-w-[38px] items-center justify-center rounded-xl p-2 text-slate-200 hover:bg-white/15 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Expandable Stats & Play Log Drawer */}
      {showStats && (
        <div className="broadcast-glass animate-drawer-in fixed right-3 top-20 z-30 w-72 rounded-2xl p-4 text-xs text-slate-200 sm:right-4">
          <div className="grid grid-cols-3 gap-1.5 border-b border-white/10 pb-2.5 text-center font-mono text-[11px]">
            <span className="font-bold text-sky-300">Nankatsu</span>
            <span className="text-slate-400">Chỉ số</span>
            <span className="font-bold text-orange-300">All-Stars</span>
            <span className="font-bold tabular-nums">{match.homeStats.shots}</span>
            <span className="text-slate-400">Sút</span>
            <span className="font-bold tabular-nums">{match.awayStats.shots}</span>
            <span className="font-bold tabular-nums">{match.homeStats.passes}</span>
            <span className="text-slate-400">Chuyền</span>
            <span className="font-bold tabular-nums">{match.awayStats.passes}</span>
            <span className="font-bold tabular-nums">{match.homeStats.skills}</span>
            <span className="text-slate-400">Skill</span>
            <span className="font-bold tabular-nums">{match.awayStats.skills}</span>
            <span className="font-bold tabular-nums">{match.homeStats.corners}</span>
            <span className="text-slate-400">Phạt góc</span>
            <span className="font-bold tabular-nums">{match.awayStats.corners}</span>
            <span className="font-bold tabular-nums">{match.homeStats.throwIns}</span>
            <span className="text-slate-400">Sút biên</span>
            <span className="font-bold tabular-nums">{match.awayStats.throwIns}</span>
          </div>
          <p className="mt-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Diễn biến gần nhất
          </p>
          <div className="mt-1.5 max-h-44 space-y-1.5 overflow-y-auto broadcast-scroll pr-1 text-[11px]">
            {match.logs.map((log) => (
              <div key={log.id} className="leading-snug text-slate-300">
                <span className="font-mono text-slate-500">#{log.turn}</span>{' '}
                <span
                  className={
                    log.team === 'p1'
                      ? 'text-sky-200'
                      : log.team === 'p2'
                      ? 'text-orange-200'
                      : 'text-amber-200'
                  }
                >
                  {log.text}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Match Ended Banner */}
      {match.phase === 'ended' && (
        <div className="fixed inset-x-0 top-28 z-30 flex justify-center px-4">
          <div className="broadcast-glass animate-modal-in flex flex-col items-center gap-2.5 rounded-2xl border-amber-400/45 px-7 py-5 text-center">
            <p className="font-display text-3xl font-extrabold uppercase tracking-wide text-amber-300">
              Hết Trận! {match.homeScore} - {match.awayScore}
            </p>
            <p className="text-xs text-slate-200">{match.lastEventText}</p>
            <div className="mt-1.5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-sky-600 px-5 py-2 text-xs font-extrabold text-white hover:bg-sky-500 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đá lại</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="min-h-[40px] rounded-xl border border-white/15 bg-white/10 px-5 py-2 text-xs font-bold text-white hover:bg-white/20 cursor-pointer"
              >
                Về game gốc
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM CAMERA & MATCH CONTROL BAR */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 p-2.5 sm:p-4">
        {match.lastEventText && (
          <div className="broadcast-glass max-w-xl rounded-xl px-4 py-1.5 text-center text-xs font-medium text-slate-100">
            {match.lastEventText}
          </div>
        )}

        <div className="broadcast-glass pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-2xl px-3 py-2">
          <div className="flex max-w-full items-center gap-1 overflow-x-auto scrollbar-none rounded-xl bg-black/45 p-1">
            <Camera className="mx-1.5 h-3.5 w-3.5 shrink-0 text-sky-300" />
            {CAMERA_MODES.map((cam) => {
              const active = match.cameraMode === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => onCameraChange(cam.id)}
                  className={`min-h-[34px] shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {cam.label}
                </button>
              );
            })}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setShowPresets((v) => !v)}
                className={`min-h-[34px] rounded-lg px-2.5 py-1 text-[11px] font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  GAME_PRESETS.some((p) => p.id === match.cameraMode)
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                Góc sân
              </button>
              {showPresets && (
                <div className="broadcast-glass absolute bottom-10 right-0 flex flex-col gap-1 rounded-xl p-1.5">
                  {GAME_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onCameraChange(preset.id);
                        setShowPresets(false);
                      }}
                      className={`min-h-[34px] rounded-lg px-3 py-1.5 text-left text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                        match.cameraMode === preset.id
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <span className="hidden h-5 w-px bg-white/15 sm:block" />

          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={onTogglePause}
              className="flex min-h-[36px] items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-white/20 cursor-pointer"
            >
              {match.paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span>{match.paused ? 'Tiếp tục' : 'Tạm dừng'}</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="flex min-h-[36px] items-center gap-1 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-white/20 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Đá lại</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFormations(loadSavedFormations());
                setShowFormations(true);
              }}
              className="flex min-h-[36px] items-center gap-1 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Đội hình</span>
            </button>

            <button
              type="button"
              onClick={onTriggerSkill}
              className="flex min-h-[36px] items-center gap-1 rounded-xl bg-orange-500 px-3 py-1.5 text-[11px] font-extrabold text-slate-950 hover:bg-orange-400 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Kích hoạt Skill</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleAutoCinematic(!match.autoCinematic)}
              className={`flex min-h-[36px] items-center gap-1 rounded-xl border px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                match.autoCinematic
                  ? 'border-sky-400/40 bg-sky-500/20 text-sky-200'
                  : 'border-white/15 bg-white/5 text-slate-400'
              }`}
            >
              <Film className="h-3.5 w-3.5" />
              <span>{match.autoCinematic ? 'Video: Bật' : 'Video: Tắt'}</span>
            </button>

            {match.autoCinematic && (
              <select
                value={match.cinematicDurationSec}
                onChange={(e) => onDurationChange(Number(e.target.value))}
                aria-label="Thời lượng video tuyệt kỹ"
                className="min-h-[36px] rounded-xl border border-white/15 bg-[#080C14] px-2.5 py-1.5 text-[11px] font-mono font-bold text-slate-200 focus:outline-none cursor-pointer"
              >
                {DURATION_OPTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}s
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {showFormations && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#04060A]/80 p-0 sm:items-center sm:p-4 backdrop-blur-sm">
          <div className="broadcast-glass animate-modal-in max-h-[93dvh] w-full max-w-4xl overflow-y-auto broadcast-scroll rounded-t-2xl sm:rounded-2xl p-4 sm:p-5">
            <FormationEditor
              initialFormations={formations}
              onApply={(next) => handleSaveFormations(next)}
              onClose={() => setShowFormations(false)}
            />
          </div>
        </div>
      )}

      {match.phase === 'simulating' &&
        match.actionKind === 'skill' &&
        !match.pendingCinematic &&
        activeFlightSkill &&
        activeFlightPlayer && (
          <TsubasaAnimeVfxOverlay
            player={activeFlightPlayer}
            skill={activeFlightSkill}
            triggerKey={match.turnNumber}
            durationMs={3200}
          />
        )}

      {match.pendingCinematic && (
        <TsubasaSkillCinematic
          player={match.pendingCinematic.player}
          skill={match.pendingCinematic.skill}
          durationSec={match.cinematicDurationSec}
          muted={muted}
          onToggleMute={onToggleMute}
          onComplete={onConfirmCinematic}
        />
      )}
    </>
  );
};
