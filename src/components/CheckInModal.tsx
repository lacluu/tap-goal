import React, { useState } from 'react';
import { CalendarCheck2, Check, Coins, Crown, Gift, Sparkles } from 'lucide-react';
import {
  DAILY_CHECKIN_REWARDS,
  canClaimDailyCheckIn,
} from '../catalog/rewards';
import { SaveData } from '../types/game';
import { BroadcastModal } from './BroadcastPrimitives';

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
    <BroadcastModal
      title="Điểm Danh 7 Ngày Nhận Quà"
      subtitle={`Chuỗi hiện tại: ${saveData.checkInStreak}/7 ngày · Điểm danh mỗi ngày để nhận Xu, Hộp quà, Bóng & Cầu thủ hiếm`}
      icon={<CalendarCheck2 className="h-5 w-5 text-emerald-400" />}
      accentHex="#10B981"
      maxWidthClass="max-w-2xl"
      closeLabel="Đóng điểm danh"
      onClose={onClose}
      headerRight={
        <div className="flex items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-[#080C14] px-3 py-1.5 text-xs font-mono font-bold text-emerald-300 tabular-nums">
          <span>{saveData.checkInStreak}/7</span>
        </div>
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto broadcast-scroll p-4 sm:p-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {DAILY_CHECKIN_REWARDS.map((r) => {
            const claimed = saveData.claimedCheckInDays.includes(r.day);
            const isTodayTarget = claimable && r.day === currentCycleDay;
            const isDay7 = r.day === 7;
            return (
              <div
                key={r.day}
                className={`broadcast-card relative flex flex-col justify-between overflow-hidden rounded-2xl p-3.5 transition-all ${
                  isDay7 ? 'col-span-2' : ''
                } ${
                  claimed
                    ? 'border-emerald-400/45 bg-emerald-500/12'
                    : isTodayTarget
                    ? 'border-amber-400 bg-gradient-to-br from-amber-500/20 to-amber-600/8 shadow-[0_0_24px_rgba(245,158,11,0.2)]'
                    : isDay7
                    ? 'border-amber-400/30 bg-gradient-to-br from-amber-500/10 to-transparent'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      isTodayTarget
                        ? 'text-amber-300'
                        : claimed
                        ? 'text-emerald-300'
                        : 'text-slate-300'
                    }`}
                  >
                    {r.label}
                  </span>

                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-lg border ${
                      claimed
                        ? 'border-emerald-400/40 bg-emerald-500/20 text-emerald-300'
                        : isDay7
                        ? 'border-amber-400/45 bg-amber-500/20 text-amber-300'
                        : r.highlight
                        ? 'border-sky-400/35 bg-sky-500/15 text-sky-300'
                        : 'border-white/10 bg-white/5 text-amber-300'
                    }`}
                  >
                    {claimed ? (
                      <Check className="h-4 w-4" />
                    ) : isDay7 ? (
                      <Crown className="h-4 w-4" />
                    ) : r.highlight ? (
                      <Gift className="h-4 w-4" />
                    ) : (
                      <Coins className="h-3.5 w-3.5" />
                    )}
                  </div>
                </div>

                <p className="mt-3 font-display text-lg font-extrabold text-white leading-snug">
                  {r.rewardText}
                </p>

                <p
                  className={`mt-1.5 text-[11px] font-semibold ${
                    claimed
                      ? 'text-emerald-300'
                      : isTodayTarget
                      ? 'text-amber-300'
                      : 'text-slate-400'
                  }`}
                >
                  {claimed
                    ? 'Đã nhận thưởng'
                    : isTodayTarget
                    ? 'Sẵn sàng nhận hôm nay'
                    : 'Đang chờ mở khóa'}
                </p>
              </div>
            );
          })}
        </div>

        {message && (
          <div className="mt-4 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-4 py-2.5 text-xs font-semibold text-emerald-200">
            {message}
          </div>
        )}

        <div className="mt-5 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Coins className="h-4 w-4 text-amber-400" />
            <span>Số dư hiện tại:</span>
            <strong className="font-mono text-sm font-bold text-amber-300 tabular-nums">
              {saveData.points.toLocaleString('vi-VN')} Xu
            </strong>
          </div>
          <button
            type="button"
            disabled={!claimable}
            onClick={handleClaim}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-2.5 text-xs font-extrabold text-slate-950 transition-colors hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-400 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            <span>
              {claimable ? `Nhận quà Ngày ${currentCycleDay}` : 'Hôm nay đã điểm danh'}
            </span>
          </button>
        </div>
      </div>
    </BroadcastModal>
  );
};
