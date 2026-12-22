import React, { useRef, useState } from 'react';
import { Check, RotateCcw, Users, X } from 'lucide-react';
import {
  applyPresetToSlots,
  cloneSlots,
  FORMATION_PRESETS,
  FormationSlot,
  getDefaultFormations,
  SavedFormations,
  TeamSide,
} from './formations';

interface FormationEditorProps {
  initialFormations: SavedFormations;
  onApply: (next: SavedFormations, resetMatch: boolean) => void;
  onClose: () => void;
}

const ROLE_LABELS: Record<FormationSlot['role'], string> = {
  GK: 'Thủ môn',
  DF: 'Hậu vệ',
  MF: 'Tiền vệ',
  FW: 'Tiền đạo',
};

export const FormationEditor: React.FC<FormationEditorProps> = ({
  initialFormations,
  onApply,
  onClose,
}) => {
  const [draft, setDraft] = useState<SavedFormations>(() => ({
    homePresetId: initialFormations.homePresetId,
    awayPresetId: initialFormations.awayPresetId,
    home: cloneSlots(initialFormations.home),
    away: cloneSlots(initialFormations.away),
  }));
  const [activeTeam, setActiveTeam] = useState<TeamSide>('home');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const pitchRef = useRef<HTMLDivElement | null>(null);

  const slots = activeTeam === 'home' ? draft.home : draft.away;
  const activePresetId = activeTeam === 'home' ? draft.homePresetId : draft.awayPresetId;

  const updateTeamSlots = (
    team: TeamSide,
    updater: (prev: FormationSlot[]) => FormationSlot[],
    presetId?: string
  ) => {
    setDraft((prev) =>
      team === 'home'
        ? {
            ...prev,
            home: updater(prev.home),
            homePresetId: presetId ?? prev.homePresetId,
          }
        : {
            ...prev,
            away: updater(prev.away),
            awayPresetId: presetId ?? prev.awayPresetId,
          }
    );
  };

  const movePlayerToPointer = (slotId: string, clientX: number, clientY: number) => {
    const el = pitchRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const rawX = (clientX - rect.left) / rect.width;
    const rawY = (clientY - rect.top) / rect.height;

    // Quy đổi ngược về hệ tọa độ chuẩn hóa của từng đội (home tấn công phải, away tấn công trái)
    const teamRx = activeTeam === 'home' ? rawX : 1 - rawX;
    const teamRy = activeTeam === 'home' ? rawY : 1 - rawY;

    updateTeamSlots(
      activeTeam,
      (prev) =>
        prev.map((s) => {
          if (s.id !== slotId) return s;
          if (s.role === 'GK') {
            return {
              ...s,
              rx: Math.max(0.04, Math.min(0.11, teamRx)),
              ry: Math.max(0.32, Math.min(0.68, teamRy)),
            };
          }
          const clampedX = Math.max(0.13, Math.min(0.82, teamRx));
          const clampedY = Math.max(0.1, Math.min(0.9, teamRy));
          const derivedRole: FormationSlot['role'] =
            clampedX < 0.27 ? 'DF' : clampedX < 0.43 ? 'MF' : 'FW';
          return {
            ...s,
            rx: clampedX,
            ry: clampedY,
            role: derivedRole,
          };
        }),
      'custom'
    );
  };

  const handlePointerDown = (e: React.PointerEvent, slotId: string) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDraggingId(slotId);
    setSelectedId(slotId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!draggingId) return;
    movePlayerToPointer(draggingId, e.clientX, e.clientY);
  };

  const handlePointerUp = () => {
    setDraggingId(null);
  };

  const handlePitchClick = (e: React.MouseEvent) => {
    if (!selectedId || draggingId) return;
    movePlayerToPointer(selectedId, e.clientX, e.clientY);
  };

  const handleSelectPreset = (presetId: string) => {
    updateTeamSlots(
      activeTeam,
      (prev) => applyPresetToSlots(prev, presetId),
      presetId
    );
  };

  const handleResetAll = () => {
    setDraft(getDefaultFormations());
    setSelectedId(null);
  };

  return (
    <div className="rounded-xl border border-sky-400/30 bg-[#0D131F] p-4 sm:p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h3 className="flex items-center gap-2 font-display text-2xl font-bold text-white">
            <Users className="h-5 w-5 text-sky-400" />
            <span>Sắp xếp đội hình 6v6</span>
          </h3>
          <p className="text-xs text-slate-400">
            Kéo thả cầu thủ trực tiếp trên sa bàn (hoặc chọn cầu thủ rồi bấm vào vị trí mới). Sau mỗi bàn thắng, toàn bộ đội hình sẽ tự quay về đúng vị trí đã xếp.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng sắp xếp đội hình"
          className="rounded-lg p-2 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Chọn đội & sơ đồ mẫu */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg bg-[#070B12] p-1">
          <button
            type="button"
            onClick={() => {
              setActiveTeam('home');
              setSelectedId(null);
            }}
            className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-bold cursor-pointer ${
              activeTeam === 'home'
                ? 'bg-sky-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-xs bg-white border border-blue-500" />
            <span>Nankatsu SC</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTeam('away');
              setSelectedId(null);
            }}
            className={`flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-bold cursor-pointer ${
              activeTeam === 'away'
                ? 'bg-orange-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-xs bg-slate-900 border border-orange-500" />
            <span>World All-Stars</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] text-slate-400 mr-1">Sơ đồ mẫu:</span>
          {FORMATION_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset.id)}
              title={preset.description}
              className={`rounded-md px-2.5 py-1 text-xs font-mono font-bold cursor-pointer border ${
                activePresetId === preset.id
                  ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                  : 'border-white/12 bg-[#070B12] text-slate-300 hover:border-white/30'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Sa bàn kéo thả */}
        <div className="lg:col-span-8">
          <div
            ref={pitchRef}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onClick={handlePitchClick}
            className="relative aspect-[920/520] w-full overflow-hidden rounded-xl border border-white/15 bg-[#14532D] select-none touch-none cursor-crosshair"
          >
            {/* Sọc cỏ */}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-10">
              {Array.from({ length: 10 }).map((_, i) => (
                <div
                  key={i}
                  className={i % 2 === 0 ? 'bg-emerald-900/40' : 'bg-emerald-800/35'}
                />
              ))}
            </div>

            {/* Đường kẻ sân */}
            <svg
              viewBox="0 0 920 520"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <rect
                x="14"
                y="14"
                width="892"
                height="492"
                fill="none"
                stroke="rgba(255,255,255,0.72)"
                strokeWidth="2.5"
              />
              <line
                x1="460"
                y1="14"
                x2="460"
                y2="506"
                stroke="rgba(255,255,255,0.65)"
                strokeWidth="2"
              />
              <circle
                cx="460"
                cy="260"
                r="60"
                fill="none"
                stroke="rgba(255,255,255,0.65)"
                strokeWidth="2"
              />
              <rect
                x="14"
                y="135"
                width="130"
                height="250"
                fill="none"
                stroke="rgba(255,255,255,0.65)"
                strokeWidth="2"
              />
              <rect
                x="776"
                y="135"
                width="130"
                height="250"
                fill="none"
                stroke="rgba(255,255,255,0.65)"
                strokeWidth="2"
              />
              {/* Mũi tên hướng tấn công */}
              <text
                x="460"
                y="38"
                textAnchor="middle"
                fill="rgba(255,255,255,0.65)"
                fontSize="16"
                fontWeight="700"
              >
                {activeTeam === 'home'
                  ? 'Nankatsu SC tấn công sang PHẢI →'
                  : '← World All-Stars tấn công sang TRÁI'}
              </text>
            </svg>

            {/* Bóng mờ quân bài giấy đội đối phương để dễ căn chỉnh */}
            {(activeTeam === 'home' ? draft.away : draft.home).map((op) => {
              const opLeft = (activeTeam === 'home' ? 1 - op.rx : op.rx) * 100;
              const opTop = (activeTeam === 'home' ? 1 - op.ry : op.ry) * 100;
              return (
                <div
                  key={op.id}
                  style={{ left: `${opLeft}%`, top: `${opTop}%` }}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 h-8 w-5 rounded-[3px] border border-white/35 bg-black/35 opacity-55 flex items-center justify-center text-[9px] font-mono text-white/80"
                >
                  {op.number}
                </div>
              );
            })}

            {/* Các quân bài giấy đội đang xếp (kéo thả được) */}
            {slots.map((slot) => {
              const leftPct = (activeTeam === 'home' ? slot.rx : 1 - slot.rx) * 100;
              const topPct = (activeTeam === 'home' ? slot.ry : 1 - slot.ry) * 100;
              const isSelected = selectedId === slot.id;
              return (
                <button
                  key={slot.id}
                  type="button"
                  onPointerDown={(e) => handlePointerDown(e, slot.id)}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-grab active:cursor-grabbing focus:outline-none"
                >
                  <div
                    className={`relative flex h-10 w-6 items-center justify-center rounded-[3px] border-2 border-white font-mono text-xs font-extrabold shadow-lg transition-transform ${
                      isSelected ? 'scale-115 ring-2 ring-amber-300' : 'hover:scale-105'
                    }`}
                    style={{
                      backgroundColor: slot.jerseyPrimary,
                      color: slot.textColor,
                    }}
                  >
                    <span
                      className="pointer-events-none absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 opacity-80"
                      style={{ backgroundColor: slot.jerseyAccent }}
                    />
                    <span className="relative z-10">{slot.number}</span>
                  </div>
                  <span className="mt-0.5 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white whitespace-nowrap">
                    {slot.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Danh sách tọa độ / vai trò */}
        <div className="flex flex-col justify-between gap-3 lg:col-span-4">
          <div className="space-y-2 rounded-xl border border-white/10 bg-[#070B12] p-3">
            <p className="text-xs font-semibold text-white">
              Đội hình {activeTeam === 'home' ? 'Nankatsu SC' : 'World All-Stars'} ({activePresetId === 'custom' ? 'Tùy chỉnh' : activePresetId})
            </p>
            <div className="space-y-1.5">
              {slots.map((slot) => {
                const isSelected = selectedId === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => setSelectedId(slot.id)}
                    className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-2 text-left text-xs cursor-pointer ${
                      isSelected
                        ? 'border-amber-300/70 bg-amber-500/10'
                        : 'border-white/8 bg-[#111827] hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="flex h-6 w-6 items-center justify-center rounded-full border-2 font-mono text-[10px] font-bold"
                        style={{
                          backgroundColor: slot.jerseyPrimary,
                          borderColor: slot.jerseyAccent,
                          color: slot.textColor,
                        }}
                      >
                        {slot.number}
                      </span>
                      <div>
                        <p className="font-semibold text-white leading-none">{slot.name}</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {ROLE_LABELS[slot.role]}
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                      X:{Math.round(slot.rx * 100)}% Y:{Math.round(slot.ry * 100)}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => onApply(draft, true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-sky-600 py-2.5 text-xs font-bold text-white hover:bg-sky-500 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>Áp dụng &amp; Đá lại trận</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onApply(draft, false)}
                className="rounded-lg border border-white/15 bg-[#131926] py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
              >
                Lưu vị trí sau Goal
              </button>
              <button
                type="button"
                onClick={handleResetAll}
                className="flex items-center justify-center gap-1 rounded-lg border border-white/15 bg-[#131926] py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Mặc định</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
