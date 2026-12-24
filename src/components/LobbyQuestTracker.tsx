import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, ClipboardList, Coins } from 'lucide-react';
import {
  CAREER_QUESTS,
  DAILY_ACTIVITY_MILESTONES,
  DAILY_MISSIONS,
  countClaimableQuestsAndMissions,
  getDailyActivityPoints,
  getDailyRewardCardDisplayName,
  normalizeDailyMissions,
} from '../catalog/rewards';
import { SaveData } from '../types/game';

interface LobbyQuestTrackerProps {
  saveData: SaveData;
  onClaimMission: (missionId: string) => { ok: boolean; summary: string };
  onClaimMilestone: (milestoneId: string) => { ok: boolean; summary: string };
  onClaimQuest: (questId: string) => { ok: boolean; summary: string };
  onOpenModal: () => void;
}

type TrackerRow = {
  key: string;
  kind: 'mission' | 'milestone' | 'quest';
  id: string;
  title: string;
  rewardShort: string;
  current: number;
  target: number;
  ready: boolean;
  accentHex: string;
};

export const LobbyQuestTracker: React.FC<LobbyQuestTrackerProps> = ({
  saveData,
  onClaimMission,
  onClaimMilestone,
  onClaimQuest,
  onOpenModal,
}) => {
  const [expanded, setExpanded] = useState(true);
  const [flashMsg, setFlashMsg] = useState<string>('');

  const activityPts = getDailyActivityPoints(saveData);
  const totalClaimable = countClaimableQuestsAndMissions(saveData);

  const trackedRows = useMemo<TrackerRow[]>(() => {
    const m = normalizeDailyMissions(saveData);
    const rows: TrackerRow[] = [];

    for (const ms of DAILY_ACTIVITY_MILESTONES) {
      if (m.claimedMilestoneIds.includes(ms.id)) continue;
      if (activityPts >= ms.requiredPoints) {
        rows.push({
          key: `ms_${ms.id}`,
          kind: 'milestone',
          id: ms.id,
          title: ms.title,
          rewardShort: ms.awardsDailyPlayerCard ? '+250 Xu + Thẻ' : '+200 Xu + Hộp quà',
          current: activityPts,
          target: ms.requiredPoints,
          ready: true,
          accentHex: '#F59E0B',
        });
      }
    }

    for (const def of DAILY_MISSIONS) {
      if (m.claimedMissionIds.includes(def.id)) continue;
      const cur = Math.min(def.target, def.getProgress(m, saveData));
      rows.push({
        key: `dm_${def.id}`,
        kind: 'mission',
        id: def.id,
        title: def.title,
        rewardShort: def.rewardText,
        current: cur,
        target: def.target,
        ready: cur >= def.target,
        accentHex: def.accentHex,
      });
    }

    for (const q of CAREER_QUESTS) {
      if (saveData.claimedQuestIds.includes(q.id)) continue;
      const cur = Math.min(q.target, q.getProgress(saveData));
      rows.push({
        key: `cq_${q.id}`,
        kind: 'quest',
        id: q.id,
        title: q.title,
        rewardShort: `+${q.rewardPoints} Xu · ${getDailyRewardCardDisplayName(q.rewardCardId).split(' (')[0]}`,
        current: cur,
        target: q.target,
        ready: cur >= q.target,
        accentHex: q.accentHex,
      });
    }

    rows.sort((a, b) => {
      if (a.ready !== b.ready) return a.ready ? -1 : 1;
      return b.current / b.target - a.current / a.target;
    });

    return rows.slice(0, 3);
  }, [saveData, activityPts]);

  const handleClaim = (row: TrackerRow) => {
    const res =
      row.kind === 'mission'
        ? onClaimMission(row.id)
        : row.kind === 'milestone'
        ? onClaimMilestone(row.id)
        : onClaimQuest(row.id);
    if (res.summary) {
      setFlashMsg(res.summary);
      window.setTimeout(() => setFlashMsg(''), 2600);
    }
  };

  return (
    <aside
      aria-label="Theo dõi nhiệm vụ hằng ngày"
      className="pointer-events-auto hidden md:block fixed left-4 top-[68px] z-20 w-72 overflow-hidden rounded-2xl broadcast-glass"
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
        >
          <ClipboardList className="h-3.5 w-3.5 shrink-0 text-sky-400" />
          <span className="truncate font-display text-sm font-bold tracking-wide text-white uppercase">
            Nhiệm vụ
          </span>
          <span className="font-mono text-[11px] font-bold text-amber-300 tabular-nums whitespace-nowrap">
            {activityPts}/100
          </span>
          {totalClaimable > 0 && (
            <span className="font-mono text-[11px] font-bold text-emerald-300 tabular-nums whitespace-nowrap">
              · {totalClaimable} nhận
            </span>
          )}
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenModal}
          className="rounded-lg border border-white/12 bg-[#0A0F1A] px-2.5 py-1 text-[11px] font-bold text-sky-300 transition-colors hover:border-sky-400/40 hover:bg-[#162033] hover:text-white cursor-pointer whitespace-nowrap shrink-0"
        >
          Tất cả
        </button>
      </div>

      {expanded && (
        <div className="border-t border-white/10 px-3 py-2.5 space-y-2">
          {flashMsg && (
            <p className="rounded-lg border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200">
              {flashMsg}
            </p>
          )}

          {trackedRows.length === 0 ? (
            <div className="py-1.5 text-center text-[11px] text-slate-400">
              Đã hoàn thành toàn bộ nhiệm vụ!
            </div>
          ) : (
            trackedRows.map((row) => {
              const pct = Math.min(100, Math.round((row.current / row.target) * 100));
              return (
                <div
                  key={row.key}
                  className="rounded-xl broadcast-card px-2.5 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-semibold text-white">
                      {row.title}
                    </span>
                    <span className="font-mono text-[10px] tabular-nums text-slate-400 shrink-0">
                      {row.current}/{row.target}
                    </span>
                  </div>

                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#070A10]">
                    <div
                      className="h-full transition-all duration-200"
                      style={{ width: `${pct}%`, backgroundColor: row.accentHex }}
                    />
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span className="truncate text-[10px] font-semibold text-amber-300">
                      {row.rewardShort}
                    </span>
                    {row.ready && (
                      <button
                        type="button"
                        onClick={() => handleClaim(row)}
                        className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2 py-0.5 text-[10px] font-extrabold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Coins className="h-2.5 w-2.5" />
                        <span>Nhận</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </aside>
  );
};
