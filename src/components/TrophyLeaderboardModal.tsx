import React, { useState } from 'react';
import {
  Award,
  Calendar,
  CheckCircle2,
  Flame,
  Lock,
  Medal,
  Star,
  Target,
  Trophy,
  Users,
} from 'lucide-react';
import {
  BALL_VERSIONS,
  PITCH_THEMES,
  PLAYER_VERSIONS,
  countTotalCampaignStars,
  isUnlockSatisfied,
} from '../catalog/items';
import { SaveData } from '../types/game';
import { BroadcastModal } from './BroadcastPrimitives';

interface TrophyLeaderboardModalProps {
  saveData: SaveData;
  totalCampaignLevels: number;
  onStartCup: () => void;
  onStartDaily: () => void;
  onClose: () => void;
}

export const TrophyLeaderboardModal: React.FC<TrophyLeaderboardModalProps> = ({
  saveData,
  totalCampaignLevels,
  onStartCup,
  onStartDaily,
  onClose,
}) => {
  const [boardTab, setBoardTab] = useState<'daily' | 'cup'>('daily');

  const totalStars = countTotalCampaignStars(saveData);
  const completedLevels = Object.values(saveData.levels).filter(
    (l) => l?.completed
  ).length;
  const dailyCompletedCount = Object.values(saveData.dailyRecords ?? {}).filter(
    (d) => d?.completed
  ).length;

  const entries = (saveData.leaderboard ?? [])
    .filter((e) => e.mode === boardTab)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);

  const prestigeItems = [
    ...PLAYER_VERSIONS.filter((p) => p.unlock).map((p) => ({
      id: `p_${p.id}`,
      kind: 'Thẻ',
      name: `${p.name} #${p.number}`,
      req: p.unlock!.label,
      unlocked: isUnlockSatisfied(p.unlock, saveData, p.id),
    })),
    ...BALL_VERSIONS.filter((b) => b.unlock).map((b) => ({
      id: `b_${b.id}`,
      kind: 'Bóng',
      name: b.name,
      req: b.unlock!.label,
      unlocked: isUnlockSatisfied(b.unlock, saveData, b.id),
    })),
    ...PITCH_THEMES.filter((t) => t.unlock).map((t) => ({
      id: `t_${t.id}`,
      kind: 'Mặt sân',
      name: t.name,
      req: t.unlock!.label,
      unlocked: isUnlockSatisfied(t.unlock, saveData, t.id),
    })),
  ];

  return (
    <BroadcastModal
      title="Phòng Cúp & Bảng Xếp Hạng"
      subtitle="Thành tích sự nghiệp, trang bị uy tín & thứ hạng Daily / Cup"
      icon={<Trophy className="h-5 w-5 text-amber-400" />}
      accentHex="#F59E0B"
      maxWidthClass="max-w-3xl"
      closeLabel="Đóng phòng cúp"
      onClose={onClose}
    >
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto broadcast-scroll p-4 sm:p-6">
        {/* Career Summary Cards */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="broadcast-card rounded-2xl p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
              <Star className="h-3.5 w-3.5 text-amber-400" />
              <span>Sao Chiến Dịch</span>
            </div>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-white tabular-nums">
              {totalStars}
              <span className="text-xs font-normal text-slate-500">
                /{totalCampaignLevels * 3}
              </span>
            </p>
            <p className="mt-0.5 text-[10px] text-slate-400">
              {completedLevels}/{totalCampaignLevels} màn đã qua
            </p>
          </div>

          <div className="broadcast-card rounded-2xl p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
              <Trophy className="h-3.5 w-3.5 text-yellow-400" />
              <span>Cúp Vô Địch</span>
            </div>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-white tabular-nums">
              {saveData.cupTrophies}
            </p>
            <p className="mt-0.5 text-[10px] text-slate-400 font-mono tabular-nums">
              Kỷ lục Cup: {saveData.bestCupScore} điểm
            </p>
          </div>

          <div className="broadcast-card rounded-2xl p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
              <Flame className="h-3.5 w-3.5 text-orange-400" />
              <span>Chuỗi Daily</span>
            </div>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-white tabular-nums">
              {saveData.dailyStreak} ngày
            </p>
            <p className="mt-0.5 text-[10px] text-slate-400">
              {dailyCompletedCount} thử thách thắng
            </p>
          </div>

          <div className="broadcast-card rounded-2xl p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
              <Target className="h-3.5 w-3.5 text-teal-400" />
              <span>Kỹ Thuật Pro</span>
            </div>
            <p className="mt-1.5 font-mono text-2xl font-extrabold text-white tabular-nums">
              {saveData.totalTargetsHit}
              <span className="ml-1 text-xs font-normal text-slate-400">bia</span>
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-400">
              <Users className="h-3 w-3 text-teal-300" />
              {saveData.totalWallPasses} bật tường 1-2
            </p>
          </div>
        </div>

        {/* Prestige Unlocks Progress */}
        <div>
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-300" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Mốc Trang Bị Danh Giá
            </h3>
          </div>
          <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {prestigeItems.map((item) => (
              <div
                key={item.id}
                className={`broadcast-card flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs ${
                  item.unlocked ? 'border-emerald-400/40 bg-emerald-500/10' : ''
                }`}
              >
                <div className="min-w-0 pr-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {item.kind}
                  </span>
                  <p className="truncate font-semibold text-white">{item.name}</p>
                  <p className="truncate text-[11px] text-slate-400">{item.req}</p>
                </div>
                {item.unlocked ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <Lock className="h-4 w-4 shrink-0 text-slate-500" />
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Local Ranked Leaderboards */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Medal className="h-4 w-4 text-sky-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Bảng Xếp Hạng
              </h3>
            </div>
            <div className="flex gap-1 rounded-xl border border-white/10 bg-[#060910] p-1">
              <button
                type="button"
                onClick={() => setBoardTab('daily')}
                className={`flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold cursor-pointer ${
                  boardTab === 'daily'
                    ? 'bg-sky-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Daily Challenge</span>
              </button>
              <button
                type="button"
                onClick={() => setBoardTab('cup')}
                className={`flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold cursor-pointer ${
                  boardTab === 'cup'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Knockout Cup</span>
              </button>
            </div>
          </div>

          <div className="broadcast-card mt-2.5 overflow-hidden rounded-2xl">
            {entries.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-400">
                Chưa có điểm ghi nhận ở chế độ này. Hãy vào thi đấu để lập kỷ lục!
              </div>
            ) : (
              entries.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`flex items-center justify-between border-b border-white/6 px-4 py-2.5 text-xs last:border-b-0 ${
                    entry.isPlayer ? 'bg-sky-500/14' : ''
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={`w-6 font-mono font-extrabold tabular-nums ${
                        idx === 0
                          ? 'text-amber-400'
                          : idx === 1
                          ? 'text-slate-300'
                          : idx === 2
                          ? 'text-amber-600'
                          : 'text-slate-500'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`truncate font-bold ${
                          entry.isPlayer ? 'text-sky-300' : 'text-white'
                        }`}
                      >
                        {entry.playerName}
                      </p>
                      <p className="truncate text-[10px] text-slate-400">
                        {entry.detail} · {entry.dateKey}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-sm font-extrabold text-emerald-400 tabular-nums">
                    {entry.score}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              onClose();
              onStartDaily();
            }}
            className="min-h-[44px] flex-1 rounded-xl bg-sky-600 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-sky-500 cursor-pointer"
          >
            Chơi Daily Hôm Nay
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onStartCup();
            }}
            className="min-h-[44px] flex-1 rounded-xl bg-amber-500 py-2.5 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-400 cursor-pointer"
          >
            Vào Knockout Cup
          </button>
        </div>
      </div>
    </BroadcastModal>
  );
};
