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
  { id: 'ball', label: 'Place Ball', icon: <Circle className="h-3.5 w-3.5" /> },
  { id: 'defender', label: '+ Defender', icon: <UserPlus className="h-3.5 w-3.5" /> },
  { id: 'teammate', label: '+ 1-2 Pass', icon: <Users className="h-3.5 w-3.5" /> },
  { id: 'keeper', label: '+ Keeper', icon: <Shield className="h-3.5 w-3.5" /> },
  { id: 'board', label: '+ Board', icon: <Sliders className="h-3.5 w-3.5" /> },
  { id: 'select', label: 'Select', icon: <Check className="h-3.5 w-3.5" /> },
  { id: 'erase', label: 'Erase', icon: <Trash2 className="h-3.5 w-3.5" /> },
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
        <div className="pointer-events-auto flex flex-wrap items-center gap-3 rounded-xl border border-white/15 bg-[#16191F]/95 px-4 py-2 text-xs shadow-lg">
          <span className="font-display text-sm font-bold tracking-wider text-amber-300">
            MAP DESIGNER
          </span>
          <input
            type="text"
            value={draft.title}
            maxLength={28}
            onChange={(e) => onUpdateDraft({ title: e.target.value })}
            placeholder="Map Title"
            className="w-40 rounded-md border border-white/15 bg-[#0F1115] px-2.5 py-1 text-xs font-medium text-white"
          />

          <label className="flex items-center gap-1.5 text-slate-300">
            <span>Goal Cover:</span>
            <select
              value={draft.goalBlocker}
              onChange={(e) =>
                onUpdateDraft({
                  goalBlocker: e.target.value as GoalBlockerPreset,
                })
              }
              className="rounded-md border border-white/15 bg-[#0F1115] px-2 py-1 text-xs text-white cursor-pointer"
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
            className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
              draft.sideRails
                ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                : 'border-white/15 bg-[#0F1115] text-slate-300'
            }`}
          >
            Side Rails: {draft.sideRails ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() =>
              onUpdateDraft({ enableGoalTargets: !draft.enableGoalTargets })
            }
            className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
              draft.enableGoalTargets
                ? 'border-teal-400/50 bg-teal-500/20 text-teal-200'
                : 'border-white/15 bg-[#0F1115] text-slate-300'
            }`}
          >
            Bonus Rings: {draft.enableGoalTargets ? 'ON' : 'OFF'}
          </button>

          {savedNotice && (
            <span className="font-medium text-emerald-400">{savedNotice}</span>
          )}
        </div>
      </div>

      {/* Bottom Placement & Selected Piece Dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex justify-center px-3">
        <div className="pointer-events-auto flex w-full max-w-[1060px] flex-col gap-2.5 rounded-xl border border-white/15 bg-[#16191F]/96 px-4 py-3 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Placement Tools */}
            <div className="flex flex-wrap items-center gap-1.5">
              {TOOLS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onUpdateDraft({ tool: t.id })}
                  className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    draft.tool === t.id
                      ? t.id === 'erase'
                        ? 'bg-red-600 text-white'
                        : 'bg-[#2563EB] text-white'
                      : 'bg-[#0F1115] text-slate-300 hover:text-white'
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onTestPlay}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Test Play</span>
              </button>
              <button
                type="button"
                onClick={onSave}
                className="flex items-center gap-1.5 rounded-lg border border-blue-400/40 bg-blue-600/25 px-3.5 py-1.5 text-xs font-semibold text-blue-200 hover:bg-blue-600/40 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Map</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#0F1115] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>Exit</span>
              </button>
            </div>
          </div>

          {/* Selected Obstacle Properties Row */}
          {selectedObs ? (
            <div className="flex flex-wrap items-center gap-3 border-t border-white/10 pt-2 text-xs text-slate-300">
              <span className="font-semibold text-white uppercase">
                Selected {selectedObs.role}:
              </span>
              {selectedObs.role !== 'board' && (
                <>
                  <label className="flex items-center gap-1.5">
                    <span>Name</span>
                    <input
                      type="text"
                      maxLength={12}
                      value={selectedObs.name}
                      onChange={(e) =>
                        onUpdateObstacle(selectedObs.id, {
                          name: e.target.value.toUpperCase(),
                        })
                      }
                      className="w-28 rounded border border-white/15 bg-[#0F1115] px-2 py-0.5 text-xs text-white"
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
                      className="w-16 rounded border border-white/15 bg-[#0F1115] px-2 py-0.5 font-mono text-xs text-white"
                    />
                  </label>
                </>
              )}
              <label className="flex items-center gap-2">
                <span>Rotation</span>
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
                  className="w-28 accent-blue-500 cursor-pointer"
                />
                <span className="w-9 font-mono tabular-nums text-white">
                  {selectedObs.angleDeg}°
                </span>
              </label>
              <button
                type="button"
                onClick={() => onDeleteObstacle(selectedObs.id)}
                className="ml-auto flex items-center gap-1 rounded bg-red-600/20 px-2.5 py-1 text-xs font-medium text-red-300 hover:bg-red-600/35 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove</span>
              </button>
            </div>
          ) : (
            <p className="border-t border-white/10 pt-2 text-[11px] text-slate-400">
              Click anywhere on the pitch to place the selected tool ({draft.obstacles.length} pieces placed).
            </p>
          )}
        </div>
      </div>
    </>
  );
};
