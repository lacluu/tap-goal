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
  X,
} from 'lucide-react';
import {
  BALL_VERSIONS,
  PITCH_THEMES,
  PLAYER_VERSIONS,
  countTotalCampaignStars,
  isUnlockSatisfied,
} from '../catalog/items';
import { SaveData } from '../types/game';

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
      kind: 'Card',
      name: `${p.name} #${p.number}`,
      req: p.unlock!.label,
      unlocked: isUnlockSatisfied(p.unlock, saveData, p.id),
    })),
    ...BALL_VERSIONS.filter((b) => b.unlock).map((b) => ({
      id: `b_${b.id}`,
      kind: 'Ball',
      name: b.name,
      req: b.unlock!.label,
      unlocked: isUnlockSatisfied(b.unlock, saveData, b.id),
    })),
    ...PITCH_THEMES.filter((t) => t.unlock).map((t) => ({
      id: `t_${t.id}`,
      kind: 'Pitch',
      name: t.name,
      req: t.unlock!.label,
      unlocked: isUnlockSatisfied(t.unlock, saveData, t.id),
    })),
  ];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-white/15 bg-[#16191F] p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/20 text-amber-400">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold tracking-wide text-white">
                Trophy Room &amp; Leaderboards
              </h2>
              <p className="text-xs text-slate-400">
                Career milestones, Prestige gear unlocks &amp; ranked Daily / Cup scores
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Career Summary Cards */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-lg border border-white/10 bg-[#0F1115] p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Star className="h-3.5 w-3.5 text-amber-400" />
              <span>Campaign Stars</span>
            </div>
            <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {totalStars}
              <span className="text-xs font-normal text-slate-500">
                /{totalCampaignLevels * 3}
              </span>
            </p>
            <p className="text-[10px] text-slate-400">
              {completedLevels}/{totalCampaignLevels} levels cleared
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-[#0F1115] p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Trophy className="h-3.5 w-3.5 text-yellow-400" />
              <span>Cup Trophies</span>
            </div>
            <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {saveData.cupTrophies}
            </p>
            <p className="text-[10px] text-slate-400">
              Best Cup: {saveData.bestCupScore} pts
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-[#0F1115] p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Flame className="h-3.5 w-3.5 text-orange-400" />
              <span>Daily Streak</span>
            </div>
            <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {saveData.dailyStreak}d
            </p>
            <p className="text-[10px] text-slate-400">
              {dailyCompletedCount} daily challenges won
            </p>
          </div>

          <div className="rounded-lg border border-white/10 bg-[#0F1115] p-3">
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <Target className="h-3.5 w-3.5 text-teal-400" />
              <span>Pro Highlights</span>
            </div>
            <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
              {saveData.totalTargetsHit}
              <span className="ml-1 text-xs font-normal text-slate-400">
                rings
              </span>
            </p>
            <p className="text-[10px] text-slate-400 flex items-center gap-1">
              <Users className="h-3 w-3 text-teal-300" />
              {saveData.totalWallPasses} wall-passes
            </p>
          </div>
        </div>

        {/* Prestige Unlocks Progress */}
        <div className="mt-5">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-300" />
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Prestige Gear Milestones
            </h3>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {prestigeItems.map((item) => (
              <div
                key={item.id}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                  item.unlocked
                    ? 'border-emerald-500/35 bg-emerald-500/10'
                    : 'border-white/10 bg-[#0F1115]'
                }`}
              >
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    {item.kind}
                  </span>
                  <p className="font-semibold text-white">{item.name}</p>
                  <p className="text-[11px] text-slate-400">{item.req}</p>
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
        <div className="mt-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Medal className="h-4 w-4 text-sky-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Ranked Standings
              </h3>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setBoardTab('daily')}
                className={`flex items-center gap-1 rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
                  boardTab === 'daily'
                    ? 'bg-sky-600 text-white'
                    : 'bg-[#0F1115] text-slate-400 hover:text-white'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Daily Challenge</span>
              </button>
              <button
                type="button"
                onClick={() => setBoardTab('cup')}
                className={`flex items-center gap-1 rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
                  boardTab === 'cup'
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-[#0F1115] text-slate-400 hover:text-white'
                }`}
              >
                <Trophy className="h-3.5 w-3.5" />
                <span>Knockout Cup</span>
              </button>
            </div>
          </div>

          <div className="mt-2.5 overflow-hidden rounded-lg border border-white/10 bg-[#0F1115]">
            {entries.map((entry, idx) => (
              <div
                key={entry.id}
                className={`flex items-center justify-between border-b border-white/5 px-3.5 py-2 text-xs last:border-b-0 ${
                  entry.isPlayer ? 'bg-blue-500/12' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-5 font-mono font-bold tabular-nums ${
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
                      className={`font-semibold truncate ${
                        entry.isPlayer ? 'text-blue-300' : 'text-white'
                      }`}
                    >
                      {entry.playerName}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">
                      {entry.detail} · {entry.dateKey}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums shrink-0">
                  {entry.score}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onStartDaily();
            }}
            className="flex-1 rounded-lg bg-sky-600 py-2.5 text-xs font-semibold text-white hover:bg-sky-500 cursor-pointer"
          >
            Play Today&apos;s Daily
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onStartCup();
            }}
            className="flex-1 rounded-lg bg-amber-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer"
          >
            Enter Knockout Cup
          </button>
        </div>
      </div>
    </div>
  );
};
