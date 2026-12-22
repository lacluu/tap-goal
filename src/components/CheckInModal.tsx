import React, { useState } from 'react';
import { CalendarCheck2, Check, Gift, X } from 'lucide-react';
import {
  DAILY_CHECKIN_REWARDS,
  canClaimDailyCheckIn,
} from '../catalog/rewards';
import { SaveData } from '../types/game';

interface CheckInModalProps {
  saveData: SaveData;
  onClaim: () => { ok: boolean; summary: string };
  onClose: () => void;
}

export const CheckInModal: React.FC<CheckInModalProps> = ({
  saveData,
  onClaim,
  onClose,
}) => {
  const [message, setMessage] = useState<string>('');
  const claimable = canClaimDailyCheckIn(saveData);
  const currentCycleDay = claimable
    ? (saveData.checkInStreak % 7) + 1
    : Math.max(1, saveData.checkInStreak);

  const handleClaim = () => {
    const res = onClaim();
    setMessage(res.summary);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl overflow-hidden rounded-2xl border border-white/15 bg-[#12161F] shadow-2xl">
        <div className="flex items-center justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <CalendarCheck2 className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-wide text-white">
                Điểm Danh 7 Ngày Nhận Quà
              </h2>
              <p className="text-xs text-slate-400">
                Chuỗi hiện tại:{' '}
                <span className="font-mono font-bold text-white tabular-nums">
                  {saveData.checkInStreak}/7 ngày
                </span>
                <span className="mx-1.5">·</span>
                Điểm danh mỗi ngày để nhận Xu, Hộp quà, Bóng &amp; Cầu thủ hiếm
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng điểm danh"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {DAILY_CHECKIN_REWARDS.map((r) => {
              const claimed = saveData.claimedCheckInDays.includes(r.day);
              const isTodayTarget = claimable && r.day === currentCycleDay;
              return (
                <div
                  key={r.day}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                    r.day === 7 ? 'sm:col-span-2' : ''
                  } ${
                    claimed
                      ? 'border-emerald-400/35 bg-emerald-500/10'
                      : isTodayTarget
                      ? 'border-amber-400 bg-amber-500/12'
                      : 'border-white/10 bg-[#0B0E14]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-300">
                      {r.label}
                    </span>
                    {claimed ? (
                      <Check className="h-4 w-4 text-emerald-400" />
                    ) : r.highlight ? (
                      <Gift className="h-4 w-4 text-amber-400" />
                    ) : null}
                  </div>
                  <p className="mt-3 font-display text-lg font-bold text-white leading-snug">
                    {r.rewardText}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {claimed
                      ? 'Đã nhận'
                      : isTodayTarget
                      ? 'Quà hôm nay'
                      : 'Chưa mở'}
                  </p>
                </div>
              );
            })}
          </div>

          {message && (
            <p className="mt-4 rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-3.5 py-2 text-xs font-medium text-emerald-200">
              {message}
            </p>
          )}

          <div className="mt-5 flex items-center justify-between gap-4 border-t border-white/10 pt-4">
            <span className="text-xs text-slate-400">
              Tổng số dư hiện tại:{' '}
              <strong className="font-mono text-amber-300 tabular-nums">
                {saveData.points.toLocaleString('vi-VN')} Xu
              </strong>
            </span>
            <button
              type="button"
              disabled={!claimable}
              onClick={handleClaim}
              className="rounded-lg bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:bg-slate-800 disabled:text-slate-400 cursor-pointer"
            >
              {claimable ? `Nhận quà Ngày ${currentCycleDay}` : 'Hôm nay đã điểm danh'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
