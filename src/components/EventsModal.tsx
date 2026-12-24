import React, { useState } from 'react';
import { Check, Gift, Sparkles, Trophy } from 'lucide-react';
import { GAME_EVENTS } from '../catalog/rewards';
import { SaveData } from '../types/game';
import { BroadcastModal } from './BroadcastPrimitives';

interface EventsModalProps {
  saveData: SaveData;
  onClaimEvent: (eventId: string) => { ok: boolean; summary: string };
  onClose: () => void;
}

export const EventsModal: React.FC<EventsModalProps> = ({
  saveData,
  onClaimEvent,
  onClose,
}) => {
  const [notice, setNotice] = useState<string>('');

  const handleClaim = (eventId: string) => {
    const res = onClaimEvent(eventId);
    setNotice(res.summary);
  };

  const claimedCount = GAME_EVENTS.filter((e) =>
    saveData.claimedEventIds.includes(e.id)
  ).length;

  return (
    <BroadcastModal
      title="Sự Kiện & Phần Thưởng"
      subtitle="Hoàn thành mốc sự kiện để nhận Xu, Hộp quà, Cầu thủ & Bóng phiên bản đặc biệt"
      icon={<Sparkles className="h-5 w-5 text-pink-400" />}
      accentHex="#EC4899"
      maxWidthClass="max-w-3xl"
      closeLabel="Đóng sự kiện"
      onClose={onClose}
      headerRight={
        <div className="flex items-center gap-1.5 rounded-xl border border-pink-400/30 bg-[#080C14] px-3 py-1.5 text-xs font-mono font-bold text-pink-300 tabular-nums">
          <Trophy className="h-3.5 w-3.5" />
          <span>
            {claimedCount}/{GAME_EVENTS.length}
          </span>
        </div>
      }
    >
      <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto broadcast-scroll p-4 sm:p-6">
        {notice && (
          <div className="rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-4 py-2.5 text-xs font-semibold text-emerald-200">
            {notice}
          </div>
        )}

        {GAME_EVENTS.map((evt) => {
          const rawProgress = evt.getProgress(saveData);
          const progress = Math.min(evt.target, rawProgress);
          const pct = Math.round((progress / evt.target) * 100);
          const claimed = saveData.claimedEventIds.includes(evt.id);
          const ready = !claimed && rawProgress >= evt.target;

          return (
            <div
              key={evt.id}
              className="broadcast-card flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center"
              style={{
                borderColor: claimed
                  ? 'rgba(52, 211, 153, 0.38)'
                  : ready
                  ? `${evt.accentHex}88`
                  : undefined,
                boxShadow: ready
                  ? `0 0 24px ${evt.accentHex}24`
                  : undefined,
              }}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                  <span className="font-semibold text-slate-300">
                    {evt.periodLabel}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span style={{ color: evt.accentHex }} className="font-bold">
                    {evt.rewardText}
                  </span>
                </div>
                <h3 className="mt-1 font-display text-xl font-extrabold text-white leading-tight">
                  {evt.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  {evt.description}
                </p>

                <div className="mt-3 flex items-center gap-3">
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full border border-white/8 bg-[#080C14]">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: claimed ? '#10B981' : evt.accentHex,
                      }}
                    />
                  </div>
                  <span className="font-mono text-xs font-bold tabular-nums text-slate-200 whitespace-nowrap">
                    {progress}/{evt.target} {evt.goalLabel}
                  </span>
                </div>
              </div>

              <div className="shrink-0 sm:pl-3">
                {claimed ? (
                  <div className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/14 px-4 py-2 text-xs font-bold text-emerald-300 whitespace-nowrap">
                    <Check className="h-4 w-4" />
                    <span>Đã nhận</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => handleClaim(evt.id)}
                    className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer whitespace-nowrap"
                  >
                    <Gift className="h-4 w-4" />
                    <span>{ready ? 'Nhận thưởng' : 'Đang tiến hành'}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </BroadcastModal>
  );
};
