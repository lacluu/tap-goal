import React from 'react';
import {
  Check,
  Circle,
  Play,
  Save,
  Shield,
  Sliders,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { EditorDraft, EditorTool } from '../controllers/GameController';
import {
  GOAL_BLOCKER_LABELS,
  GoalBlockerPreset,
  ObstacleCardDef,
} from '../types/game';

interface MapEditorDockProps {
  draft: EditorDraft;
  savedNotice: string;
  onUpdateDraft: (patch: Partial<EditorDraft>) => void;
  onUpdateObstacle: (id: string, patch: Partial<ObstacleCardDef>) => void;
  onDeleteObstacle: (id: string) => void;
  onTestPlay: () => void;
  onSave: () => void;
  onExit: () => void;
}

const TOOLS: Array<{ id: EditorTool; label: string; icon: React.ReactNode }> = [
  { id: 'ball', label: 'Đặt Bóng', icon: <Circle className="h-3.5 w-3.5" /> },
  { id: 'defender', label: '+ Hậu vệ', icon: <UserPlus className="h-3.5 w-3.5" /> },
  { id: 'teammate', label: '+ Bật tường', icon: <Users className="h-3.5 w-3.5" /> },
  { id: 'keeper', label: '+ Thủ môn', icon: <Shield className="h-3.5 w-3.5" /> },
  { id: 'board', label: '+ Tường chắn', icon: <Sliders className="h-3.5 w-3.5" /> },
  { id: 'select', label: 'Chọn', icon: <Check className="h-3.5 w-3.5" /> },
  { id: 'erase', label: 'Xóa', icon: <Trash2 className="h-3.5 w-3.5" /> },
];

const BLOCKER_PRESETS = Object.keys(GOAL_BLOCKER_LABELS) as GoalBlockerPreset[];

export const MapEditorDock: React.FC<MapEditorDockProps> = ({
  draft,
  savedNotice,
  onUpdateDraft,
  onUpdateObstacle,
  onDeleteObstacle,
  onTestPlay,
  onSave,
  onExit,
}) => {
  const selectedObs = draft.obstacles.find(
    (o) => o.id === draft.selectedObstacleId
  );

  return (
    <>
      {/* Top Map Designer Bar */}
      <div className="pointer-events-none absolute inset-x-0 top-16 z-20 flex justify-center px-3">
        <div className="pointer-events-auto flex max-w-full flex-wrap items-center gap-2.5 rounded-2xl broadcast-glass px-3.5 py-2 text-xs">
          <span className="font-display text-sm font-extrabold tracking-wider text-amber-300 uppercase">
            Map Studio
          </span>
          <input
            type="text"
            value={draft.title}
            maxLength={28}
            onChange={(e) => onUpdateDraft({ title: e.target.value })}
            placeholder="Tên bản đồ"
            className="w-36 sm:w-44 rounded-lg border border-white/15 bg-[#070B12] px-2.5 py-1.5 text-xs font-medium text-white focus:border-sky-400 focus:outline-none"
          />

          <label className="flex items-center gap-1.5 text-slate-300">
            <span className="hidden sm:inline">Khung thành:</span>
            <select
              value={draft.goalBlocker}
              onChange={(e) =>
                onUpdateDraft({
                  goalBlocker: e.target.value as GoalBlockerPreset,
                })
              }
              className="rounded-lg border border-white/15 bg-[#070B12] px-2 py-1.5 text-xs text-white cursor-pointer focus:border-sky-400 focus:outline-none"
            >
              {BLOCKER_PRESETS.map((preset) => (
                <option key={preset} value={preset}>
                  {GOAL_BLOCKER_LABELS[preset]}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => onUpdateDraft({ sideRails: !draft.sideRails })}
            className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
              draft.sideRails
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                : 'border-white/12 bg-[#070B12] text-slate-300'
            }`}
          >
            Biên nảy: {draft.sideRails ? 'BẬT' : 'TẮT'}
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateDraft({ enableGoalTargets: !draft.enableGoalTargets })
            }
            className={`min-h-[34px] rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
              draft.enableGoalTargets
                ? 'border-teal-400/50 bg-teal-500/20 text-teal-200'
                : 'border-white/12 bg-[#070B12] text-slate-300'
            }`}
          >
            Vòng thưởng: {draft.enableGoalTargets ? 'BẬT' : 'TẮT'}
          </button>

          {savedNotice && (
            <span className="font-semibold text-emerald-400">{savedNotice}</span>
          )}
        </div>
      </div>

      {/* Bottom Placement & Selected Piece Dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex justify-center px-3">
        <div className="pointer-events-auto flex w-full max-w-[1060px] flex-col gap-2.5 rounded-2xl broadcast-glass px-3.5 py-3 sm:px-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Placement Tools */}
            <div className="flex max-w-full items-center gap-1.5 overflow-x-auto scrollbar-none">
              {TOOLS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onUpdateDraft({ tool: t.id })}
                  className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    draft.tool === t.id
                      ? t.id === 'erase'
                        ? 'bg-rose-600 text-white'
                        : 'bg-sky-600 text-white'
                      : 'border border-white/10 bg-[#070B12] text-slate-300 hover:text-white'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={onTestPlay}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 cursor-pointer whitespace-nowrap"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Chơi thử</span>
              </button>
              <button
                type="button"
                onClick={onSave}
                className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-sky-400/40 bg-sky-600/25 px-3.5 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-600/40 cursor-pointer whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Lưu Map</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex min-h-[38px] items-center gap-1 rounded-xl border border-white/15 bg-[#070B12] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap"
              >
                <X className="h-3.5 w-3.5" />
                <span>Thoát</span>
              </button>
            </div>
          </div>

          {/* Selected Obstacle Properties Row */}
          {selectedObs ? (
            <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-2 text-xs text-slate-300">
              <span className="font-bold text-white uppercase">
                Đang chọn · {selectedObs.role}:
              </span>
              {selectedObs.role !== 'board' && (
                <>
                  <label className="flex items-center gap-1.5">
                    <span>Tên</span>
                    <input
                      type="text"
                      maxLength={12}
                      value={selectedObs.name}
                      onChange={(e) =>
                        onUpdateObstacle(selectedObs.id, {
                          name: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-28 rounded-lg border border-white/15 bg-[#070B12] px-2 py-1 text-xs text-white"
                    />
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span>#</span>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      value={selectedObs.number}
                      onChange={(e) =>
                        onUpdateObstacle(selectedObs.id, {
                          number: Math.max(1, Math.min(99, Number(e.target.value) || 1)),
                        })
                      }
                      className="w-16 rounded-lg border border-white/15 bg-[#070B12] px-2 py-1 font-mono text-xs text-white"
                    />
                  </label>
                </>
              )}
              <label className="flex items-center gap-2">
                <span>Xoay góc</span>
                <input
                  type="range"
                  min={-90}
                  max={90}
                  step={5}
                  value={selectedObs.angleDeg}
                  onChange={(e) =>
                    onUpdateObstacle(selectedObs.id, {
                      angleDeg: Number(e.target.value),
                    })
                  }
                  className="w-28 accent-sky-400 cursor-pointer"
                />
                <span className="w-9 font-mono tabular-nums text-white">
                  {selectedObs.angleDeg}°
                </span>
              </label>
              <button
                type="button"
                onClick={() => onDeleteObstacle(selectedObs.id)}
                className="ml-auto flex items-center gap-1 rounded-lg bg-rose-600/20 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-600/35 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Xóa mảnh</span>
              </button>
            </div>
          ) : (
            <p className="border-t border-white/10 pt-2 text-[11px] text-slate-400">
              Bấm trực tiếp lên sân cỏ 3D để đặt công cụ đang chọn ({draft.obstacles.length} mảnh đã đặt).
            </p>
          )}
        </div>
      </div>
    </>
  );
};
