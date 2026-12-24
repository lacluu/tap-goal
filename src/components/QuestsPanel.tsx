import React, { useMemo, useState } from 'react';
import { Award, Check, Coins, Gift, Shirt, Target } from 'lucide-react';
import {
  getFo4Club,
  getFo4League,
  getFo4PlayerById,
  getFo4Season,
} from '../catalog/fo4Catalog';
import {
  CAREER_QUESTS,
  DAILY_ACTIVITY_MILESTONES,
  DAILY_MISSIONS,
  countClaimableCareerQuests,
  countClaimableDailyMissions,
  getDailyActivityPoints,
  getDailyRewardCardDisplayName,
  normalizeDailyMissions,
  resolveDailySpotlightPlayerId,
} from '../catalog/rewards';
import { SaveData } from '../types/game';
import { BroadcastTabOption } from './BroadcastPrimitives';
import { Fo4PaperCard } from './Fo4PaperCard';

interface QuestsPanelProps {
  saveData: SaveData;
  onClaimMission: (missionId: string) => { ok: boolean; summary: string };
  onClaimMilestone: (milestoneId: string) => { ok: boolean; summary: string };
  onClaimQuest: (questId: string) => { ok: boolean; summary: string };
  onEquipPlayer: (playerId: string) => void;
  onActionNotice?: (notice: { text: string; ok: boolean }) => void;
}

type QuestSubTab = 'daily' | 'career';

export const QuestsPanel: React.FC<QuestsPanelProps> = ({
  saveData,
  onClaimMission,
  onClaimMilestone,
  onClaimQuest,
  onEquipPlayer,
  onActionNotice,
}) => {
  const [subTab, setSubTab] = useState<QuestSubTab>('daily');
  const [localNotice, setLocalNotice] = useState<{ text: string; ok: boolean } | null>(null);

  const dailyCounters = normalizeDailyMissions(saveData);
  const activityPts = getDailyActivityPoints(saveData);
  const dailyReadyCount = countClaimableDailyMissions(saveData);
  const careerReadyCount = countClaimableCareerQuests(saveData);
  const spotlightCardId = resolveDailySpotlightPlayerId(saveData, dailyCounters.dateKey);
  const spotlightFo4 = getFo4PlayerById(spotlightCardId);
  const spotlightName = getDailyRewardCardDisplayName(spotlightCardId);

  const subTabs = useMemo<BroadcastTabOption<QuestSubTab>[]>(
    () => [
      {
        id: 'daily',
        label: 'Nhiệm vụ hằng ngày',
        badgeCount: dailyReadyCount,
      },
      {
        id: 'career',
        label: 'Chuỗi săn thẻ cầu thủ',
        badgeCount: careerReadyCount,
      },
    ],
    [dailyReadyCount, careerReadyCount]
  );

  const emitNotice = (text: string, ok: boolean) => {
    setLocalNotice({ text, ok });
    onActionNotice?.({ text, ok });
  };

  return (
    <div className="space-y-5">
      {localNotice && !onActionNotice && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            localNotice.ok
              ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
              : 'border-rose-400/35 bg-rose-500/12 text-rose-200'
          }`}
        >
          {localNotice.text}
        </div>
      )}

      {/* Daily Activity Meter & Milestone Chests */}
      <section className="broadcast-card rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs text-slate-400">
              Tích lũy điểm năng động mỗi ngày · Reset 00:00
            </p>
            <h3 className="mt-0.5 font-display text-xl font-extrabold text-white">
              Thanh Năng Động Hôm Nay
            </h3>
          </div>
          <div className="flex items-baseline gap-1 font-mono tabular-nums">
            <span className="text-2xl font-extrabold text-amber-300">
              {activityPts}
            </span>
            <span className="text-xs text-slate-400">/ 100 điểm</span>
          </div>
        </div>

        <div className="mt-3 h-3 w-full overflow-hidden rounded-full border border-white/8 bg-[#080C14]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 via-emerald-400 to-amber-400 transition-all duration-200"
            style={{ width: `${Math.min(100, activityPts)}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {DAILY_ACTIVITY_MILESTONES.map((ms) => {
            const claimed = dailyCounters.claimedMilestoneIds.includes(ms.id);
            const ready = !claimed && activityPts >= ms.requiredPoints;
            const isCardChest = Boolean(ms.awardsDailyPlayerCard);
            const cardOwned =
              isCardChest && saveData.ownedItemIds.includes(spotlightCardId);
            const cardEquipped =
              isCardChest && saveData.selectedPlayerId === spotlightCardId;

            return (
              <div
                key={ms.id}
                className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                  claimed
                    ? 'border-emerald-400/35 bg-emerald-500/10'
                    : ready
                    ? 'border-amber-400/60 bg-amber-500/12 shadow-[0_0_20px_rgba(245,158,11,0.16)]'
                    : 'border-white/10 bg-[#0B111C]'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  {isCardChest && spotlightFo4 ? (
                    <div className="shrink-0 scale-[0.72] -my-5 -mx-3">
                      <Fo4PaperCard
                        compact
                        player={spotlightFo4}
                        season={getFo4Season(spotlightFo4.seasonCode)}
                        club={getFo4Club(spotlightFo4.clubId)}
                        league={getFo4League(spotlightFo4.leagueId)}
                      />
                    </div>
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-400/25 bg-[#141C2B] text-amber-300">
                      {isCardChest ? (
                        <Award className="h-5 w-5" />
                      ) : (
                        <Gift className="h-5 w-5" />
                      )}
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="font-mono text-[11px] font-bold text-slate-400 tabular-nums">
                      Mốc {ms.requiredPoints} điểm
                    </p>
                    <p className="truncate text-sm font-bold text-white">
                      {ms.title}
                    </p>
                    <p className="truncate text-xs font-medium text-amber-300">
                      {isCardChest
                        ? `+${ms.points} Xu · ${spotlightName}`
                        : ms.rewardText}
                    </p>
                  </div>
                </div>

                <div className="shrink-0">
                  {claimed ? (
                    isCardChest && cardOwned ? (
                      cardEquipped ? (
                        <span className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 whitespace-nowrap">
                          <Check className="h-3.5 w-3.5" />
                          <span>Đang dùng</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onEquipPlayer(spotlightCardId)}
                          className="min-h-[38px] rounded-xl border border-white/15 bg-[#192234] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-700 cursor-pointer whitespace-nowrap"
                        >
                          Trang bị
                        </button>
                      )
                    ) : (
                      <span className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-bold text-emerald-300 whitespace-nowrap">
                        <Check className="h-3.5 w-3.5" />
                        <span>Đã mở</span>
                      </span>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => {
                        const res = onClaimMilestone(ms.id);
                        emitNotice(res.summary, res.ok);
                      }}
                      className="min-h-[38px] rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap font-mono tabular-nums"
                    >
                      {ready ? 'Mở rương' : `${activityPts}/${ms.requiredPoints}`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex max-w-full items-center gap-1.5 overflow-x-auto scrollbar-none rounded-xl border border-white/10 bg-[#060910] p-1">
          {subTabs.map((t) => {
            const active = subTab === t.id;
            const hasBadge = (t.badgeCount ?? 0) > 0;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-sky-600 text-white shadow-sm'
                    : hasBadge
                    ? 'bg-emerald-500/14 text-emerald-200 hover:bg-emerald-500/24'
                    : 'text-slate-300 hover:bg-white/6 hover:text-white'
                }`}
              >
                <span>{t.label}</span>
                {hasBadge && (
                  <span className="font-mono text-[11px] tabular-nums">
                    ({t.badgeCount})
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <span className="hidden sm:inline text-xs text-slate-400 font-mono tabular-nums">
          {subTab === 'daily'
            ? `${dailyCounters.claimedMissionIds.length}/${DAILY_MISSIONS.length} nhiệm vụ hôm nay`
            : `${saveData.claimedQuestIds.length}/${CAREER_QUESTS.length} thẻ đã mở`}
        </span>
      </div>

      {/* Daily Missions List */}
      {subTab === 'daily' && (
        <div className="space-y-3">
          {DAILY_MISSIONS.map((m) => {
            const raw = m.getProgress(dailyCounters, saveData);
            const progress = Math.min(m.target, raw);
            const pct = Math.round((progress / m.target) * 100);
            const claimed = dailyCounters.claimedMissionIds.includes(m.id);
            const ready = !claimed && raw >= m.target;

            return (
              <div
                key={m.id}
                className="broadcast-card flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center"
                style={{
                  borderColor: claimed
                    ? 'rgba(52, 211, 153, 0.35)'
                    : ready
                    ? `${m.accentHex}75`
                    : undefined,
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                    <span className="font-mono font-bold text-sky-300 tabular-nums">
                      +{m.activityPoints} Năng động
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-bold text-amber-300">
                      {m.rewardText}
                    </span>
                  </div>
                  <h4 className="mt-1 font-display text-lg font-extrabold text-white leading-tight">
                    {m.title}
                  </h4>
                  <p className="mt-0.5 text-xs text-slate-300">{m.description}</p>

                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="h-2.5 flex-1 overflow-hidden rounded-full border border-white/8 bg-[#080C14]">
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: claimed ? '#10B981' : m.accentHex,
                        }}
                      />
                    </div>
                    <span className="font-mono text-xs font-bold tabular-nums text-slate-200 whitespace-nowrap">
                      {progress}/{m.target} {m.unitLabel}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 sm:pl-3">
                  {claimed ? (
                    <div className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-4 py-2 text-xs font-bold text-emerald-300 whitespace-nowrap">
                      <Check className="h-4 w-4" />
                      <span>Đã nhận</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => {
                        const res = onClaimMission(m.id);
                        emitNotice(res.summary, res.ok);
                      }}
                      className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                    >
                      <Coins className="h-4 w-4" />
                      <span>{ready ? 'Nhận thưởng' : 'Đang tiến hành'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Career Quests (Earn Extra Points + FO4 Player Cards) */}
      {subTab === 'career' && (
        <div className="space-y-3">
          {CAREER_QUESTS.map((q) => {
            const raw = q.getProgress(saveData);
            const progress = Math.min(q.target, raw);
            const pct = Math.round((progress / q.target) * 100);
            const claimed = saveData.claimedQuestIds.includes(q.id);
            const ready = !claimed && raw >= q.target;
            const fo4 = getFo4PlayerById(q.rewardCardId);
            const cardName = getDailyRewardCardDisplayName(q.rewardCardId);
            const cardOwned = saveData.ownedItemIds.includes(q.rewardCardId);
            const cardEquipped = saveData.selectedPlayerId === q.rewardCardId;

            return (
              <div
                key={q.id}
                className="broadcast-card flex flex-col justify-between gap-4 rounded-2xl p-4 sm:flex-row sm:items-center"
                style={{
                  borderColor: claimed
                    ? 'rgba(52, 211, 153, 0.35)'
                    : ready
                    ? `${q.accentHex}75`
                    : undefined,
                }}
              >
                <div className="flex min-w-0 flex-1 items-center gap-4">
                  {fo4 ? (
                    <div className="hidden sm:block shrink-0 scale-[0.76] -my-5 -ml-2">
                      <Fo4PaperCard
                        compact
                        player={fo4}
                        season={getFo4Season(fo4.seasonCode)}
                        club={getFo4Club(fo4.clubId)}
                        league={getFo4League(fo4.leagueId)}
                      />
                    </div>
                  ) : (
                    <div className="flex h-14 w-12 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-[#141C2B] text-sky-300">
                      <Target className="h-5 w-5" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                      <span className="font-semibold text-slate-300">{q.categoryLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-bold text-amber-300 tabular-nums">
                        +{q.rewardPoints} Xu
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold text-sky-300">
                        Thẻ {cardName}
                      </span>
                    </div>
                    <h4 className="mt-1 font-display text-lg font-extrabold text-white leading-tight">
                      {q.title}
                    </h4>
                    <p className="mt-0.5 text-xs text-slate-300">{q.description}</p>

                    <div className="mt-2.5 flex items-center gap-3">
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full border border-white/8 bg-[#080C14]">
                        <div
                          className="h-full rounded-full transition-all duration-200"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: claimed ? '#10B981' : q.accentHex,
                          }}
                        />
                      </div>
                      <span className="font-mono text-xs font-bold tabular-nums text-slate-200 whitespace-nowrap">
                        {progress}/{q.target} {q.unitLabel}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="shrink-0 sm:pl-2">
                  {claimed ? (
                    cardOwned ? (
                      cardEquipped ? (
                        <div className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-4 py-2 text-xs font-bold text-emerald-300 whitespace-nowrap">
                          <Check className="h-4 w-4" />
                          <span>Đang trang bị</span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onEquipPlayer(q.rewardCardId)}
                          className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#192234] px-4 py-2 text-xs font-bold text-white hover:bg-slate-700 cursor-pointer whitespace-nowrap"
                        >
                          <Shirt className="h-4 w-4 text-sky-300" />
                          <span>Trang bị thẻ</span>
                        </button>
                      )
                    ) : (
                      <div className="flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-4 py-2 text-xs font-bold text-emerald-300 whitespace-nowrap">
                        <Check className="h-4 w-4" />
                        <span>Đã nhận</span>
                      </div>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => {
                        const res = onClaimQuest(q.id);
                        emitNotice(res.summary, res.ok);
                      }}
                      className="flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-5 py-2 text-xs font-extrabold text-slate-950 hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
                    >
                      <Award className="h-4 w-4" />
                      <span>{ready ? 'Nhận thẻ + Xu' : 'Đang tiến hành'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
