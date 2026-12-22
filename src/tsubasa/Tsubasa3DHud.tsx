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
import { FormationEditor } from './FormationEditor';
import { SavedFormations, loadSavedFormations, saveFormations } from './formations';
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

  return (
    <>
      {/* TOP BROADCAST SCOREBOARD BAR */}
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-start justify-between gap-2 p-3 sm:p-4">
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onExit}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B0F17]/80 px-3 py-2 text-xs font-semibold text-slate-200 backdrop-blur-md transition-colors hover:bg-white/15 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Thoát</span>
          </button>
          <button
            type="button"
            onClick={onOpenLab}
            className="flex items-center gap-1.5 rounded-lg border border-sky-400/30 bg-[#0B0F17]/80 px-3 py-2 text-xs font-semibold text-sky-200 backdrop-blur-md transition-colors hover:bg-sky-500/20 cursor-pointer"
          >
            <Flame className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Phòng Tsubasa</span>
          </button>
        </div>

        {/* Scoreboard */}
        <div className="pointer-events-auto flex flex-col items-center">
          <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-[#0B0F17]/85 px-4 py-2 shadow-xl backdrop-blur-md sm:gap-5 sm:px-5">
            <div className="flex items-center gap-2 text-right">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                  {match.homeName}
                </p>
                <p className="text-[10px] font-mono text-slate-400">
                  {match.homePresetLabel}
                </p>
              </div>
              <span className="h-3 w-3 rounded-sm bg-sky-400 ring-1 ring-white/40" />
            </div>

            <div className="flex flex-col items-center px-1">
              <div className="font-mono text-2xl font-extrabold leading-none tabular-nums text-white sm:text-3xl">
                {match.homeScore} <span className="text-slate-500">-</span> {match.awayScore}
              </div>
              <span className="mt-1 font-mono text-[10px] tabular-nums text-slate-300">
                Lượt {match.turnNumber}/{match.maxTurns}
              </span>
            </div>

            <div className="flex items-center gap-2 text-left">
              <span className="h-3 w-3 rounded-sm bg-orange-500 ring-1 ring-white/40" />
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-orange-300">
                  {match.awayName}
                </p>
                <p className="text-[10px] font-mono text-slate-400">
                  {match.awayPresetLabel}
                </p>
              </div>
            </div>
          </div>

          {/* Active kicker & action line */}
          <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-white/10 bg-[#0B0F17]/75 px-3 py-1 text-[11px] backdrop-blur-md">
            <span className={`font-bold ${badge.color}`}>{badge.label}</span>
            <span className="text-slate-500">·</span>
            <span className="font-semibold text-white">
              {match.activeKickerName} #{match.activeKickerNumber}
            </span>
            <span className="text-slate-400">({match.activeKickerRole})</span>
          </div>
        </div>

        {/* Right utility */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowStats((v) => !v)}
            className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#0B0F17]/80 px-2.5 py-2 text-xs font-semibold text-slate-200 backdrop-blur-md hover:bg-white/15 cursor-pointer"
          >
            <span className="hidden sm:inline">Thống kê</span>
            {showStats ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="rounded-lg border border-white/15 bg-[#0B0F17]/80 p-2 text-slate-200 backdrop-blur-md hover:bg-white/15 cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Expandable Stats & Play Log Drawer */}
      {showStats && (
        <div className="fixed right-3 top-20 z-30 w-72 rounded-xl border border-white/15 bg-[#0B0F17]/90 p-3.5 text-xs text-slate-200 shadow-2xl backdrop-blur-md sm:right-4">
          <div className="grid grid-cols-3 gap-1 border-b border-white/10 pb-2 text-center font-mono text-[11px]">
            <span className="font-bold text-sky-300">Nankatsu</span>
            <span className="text-slate-400">Chỉ số</span>
            <span className="font-bold text-orange-300">All-Stars</span>
            <span className="tabular-nums">{match.homeStats.shots}</span>
            <span className="text-slate-400">Sút</span>
            <span className="tabular-nums">{match.awayStats.shots}</span>
            <span className="tabular-nums">{match.homeStats.passes}</span>
            <span className="text-slate-400">Chuyền</span>
            <span className="tabular-nums">{match.awayStats.passes}</span>
            <span className="tabular-nums">{match.homeStats.skills}</span>
            <span className="text-slate-400">Skill</span>
            <span className="tabular-nums">{match.awayStats.skills}</span>
            <span className="tabular-nums">{match.homeStats.corners}</span>
            <span className="text-slate-400">Phạt góc</span>
            <span className="tabular-nums">{match.awayStats.corners}</span>
            <span className="tabular-nums">{match.homeStats.throwIns}</span>
            <span className="text-slate-400">Sút biên</span>
            <span className="tabular-nums">{match.awayStats.throwIns}</span>
          </div>
          <p className="mt-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Diễn biến gần nhất
          </p>
          <div className="mt-1.5 max-h-40 space-y-1.5 overflow-y-auto pr-1 text-[11px]">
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
          <div className="flex flex-col items-center gap-2 rounded-2xl border border-amber-400/40 bg-[#0B0F17]/92 px-6 py-4 text-center shadow-2xl backdrop-blur-md">
            <p className="font-display text-2xl font-extrabold uppercase tracking-wide text-amber-300">
              Hết Trận! {match.homeScore} - {match.awayScore}
            </p>
            <p className="text-xs text-slate-200">{match.lastEventText}</p>
            <div className="mt-1 flex items-center gap-2">
              <button
                type="button"
                onClick={onRestart}
                className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-bold text-white hover:bg-sky-500 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đá lại</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="rounded-lg border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
              >
                Về game gốc
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BOTTOM CAMERA & MATCH CONTROL BAR */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex flex-col items-center gap-2 p-3 sm:p-4">
        {/* Live commentary line */}
        {match.lastEventText && (
          <div className="max-w-xl rounded-lg border border-white/10 bg-[#0B0F17]/80 px-3.5 py-1.5 text-center text-xs text-slate-100 backdrop-blur-md">
            {match.lastEventText}
          </div>
        )}

        {/* Controls dock */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/15 bg-[#0B0F17]/85 px-3 py-2 shadow-2xl backdrop-blur-md">
          {/* Camera Tracking Selector */}
          <div className="flex items-center gap-1 rounded-xl bg-black/40 p-1">
            <Camera className="mx-1.5 h-3.5 w-3.5 text-sky-300" />
            {CAMERA_MODES.map((cam) => {
              const active = match.cameraMode === cam.id;
              return (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => onCameraChange(cam.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {cam.label}
                </button>
              );
            })}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowPresets((v) => !v)}
                className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  GAME_PRESETS.some((p) => p.id === match.cameraMode)
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                Góc sân
              </button>
              {showPresets && (
                <div className="absolute bottom-10 right-0 flex flex-col gap-1 rounded-xl border border-white/15 bg-[#0B0F17]/95 p-1.5 shadow-2xl">
                  {GAME_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onCameraChange(preset.id);
                        setShowPresets(false);
                      }}
                      className={`rounded-lg px-3 py-1.5 text-left text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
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

          {/* Match Playback & Tactics */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onTogglePause}
              className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20 cursor-pointer"
            >
              {match.paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span>{match.paused ? 'Tiếp tục' : 'Tạm dừng'}</span>
            </button>

            <button
              type="button"
              onClick={onRestart}
              className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/20 cursor-pointer"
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
              className="flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Đội hình</span>
            </button>

            <button
              type="button"
              onClick={onTriggerSkill}
              className="flex items-center gap-1 rounded-lg bg-orange-500 px-2.5 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-orange-400 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Kích hoạt Skill</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleAutoCinematic(!match.autoCinematic)}
              className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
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
                className="rounded-lg border border-white/15 bg-[#0B0F17] px-2 py-1.5 text-[11px] font-mono text-slate-200 focus:outline-none cursor-pointer"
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

      {/* Formation Editor Overlay over live 3D pitch */}
      {showFormations && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-white/15 bg-[#0F141E] p-5 shadow-2xl">
            <FormationEditor
              initialFormations={formations}
              onApply={(next) => handleSaveFormations(next)}
              onClose={() => setShowFormations(false)}
            />
          </div>
        </div>
      )}

      {/* 5–10s Fullscreen Skill Cinematic Cut-in over real 3D pitch */}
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
