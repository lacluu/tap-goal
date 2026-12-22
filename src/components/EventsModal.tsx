import React, { useState } from 'react';
import { Check, Gift, Sparkles, X } from 'lucide-react';
import { GAME_EVENTS } from '../catalog/rewards';
import { SaveData } from '../types/game';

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

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#12161F] shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <Sparkles className="h-5 w-5 text-pink-400" />
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-wide text-white">
                Sự Kiện &amp; Phần Thưởng
              </h2>
              <p className="text-xs text-slate-400">
                Hoàn thành nhiệm vụ để nhận Xu, Hộp quà, Cầu thủ &amp; Bóng phiên bản sự kiện
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng sự kiện"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3.5 overflow-y-auto p-6">
          {notice && (
            <div className="rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-4 py-2.5 text-xs font-medium text-emerald-200">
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
                className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#0B0E14] p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-slate-400">
                    {evt.periodLabel}
                    <span className="mx-1.5">·</span>
                    <span style={{ color: evt.accentHex }} className="font-semibold">
                      {evt.rewardText}
                    </span>
                  </p>
                  <h3 className="mt-0.5 font-display text-xl font-bold text-white">
                    {evt.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-300">
                    {evt.description}
                  </p>

                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#171C28]">
                      <div
                        className="h-full transition-all duration-200"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: claimed ? '#10B981' : evt.accentHex,
                        }}
                      />
                    </div>
                    <span className="font-mono text-xs tabular-nums text-slate-300">
                      {progress}/{evt.target} {evt.goalLabel}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 sm:pl-4">
                  {claimed ? (
                    <div className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-4 py-2 text-xs font-semibold text-emerald-300 whitespace-nowrap">
                      <Check className="h-3.5 w-3.5" />
                      <span>Đã nhận</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => handleClaim(evt.id)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 cursor-pointer whitespace-nowrap"
                    >
                      <Gift className="h-3.5 w-3.5" />
                      <span>{ready ? 'Nhận thưởng' : 'Đang tiến hành'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
