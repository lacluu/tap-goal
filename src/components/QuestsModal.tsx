import React, { useState } from 'react';
import { ClipboardList, Coins, ShoppingBag } from 'lucide-react';
import { getTodayLocalDateKey } from '../catalog/rewards';
import { SaveData } from '../types/game';
import { BroadcastModal } from './BroadcastPrimitives';
import { QuestsPanel } from './QuestsPanel';

interface QuestsModalProps {
  saveData: SaveData;
  onClaimMission: (missionId: string) => { ok: boolean; summary: string };
  onClaimMilestone: (milestoneId: string) => { ok: boolean; summary: string };
  onClaimQuest: (questId: string) => { ok: boolean; summary: string };
  onEquipPlayer: (playerId: string) => void;
  onOpenShop: () => void;
  onClose: () => void;
}

export const QuestsModal: React.FC<QuestsModalProps> = ({
  saveData,
  onClaimMission,
  onClaimMilestone,
  onClaimQuest,
  onEquipPlayer,
  onOpenShop,
  onClose,
}) => {
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);

  return (
    <BroadcastModal
      title="Nhiệm Vụ Hằng Ngày & Săn Thẻ Cầu Thủ"
      subtitle={`Ngày ${getTodayLocalDateKey()} · Hoàn thành nhiệm vụ để nhận Xu, Hộp quà và Thẻ FO4`}
      icon={<ClipboardList className="h-5 w-5 text-sky-400" />}
      accentHex="#0EA5E9"
      maxWidthClass="max-w-4xl"
      closeLabel="Đóng bảng nhiệm vụ"
      onClose={onClose}
      headerRight={
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-[#080C14] px-3 py-1.5 text-xs sm:text-sm font-bold text-amber-300 font-mono tabular-nums">
            <Coins className="h-4 w-4 text-amber-400" />
            <span>{saveData.points.toLocaleString('vi-VN')} Xu</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenShop();
            }}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-white/12 bg-[#141C2B] px-3 py-1.5 text-xs font-bold text-slate-200 transition-colors hover:border-amber-400/40 hover:text-white cursor-pointer whitespace-nowrap"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-amber-300" />
            <span className="hidden sm:inline">Vào Cửa Hàng</span>
          </button>
        </div>
      }
    >
      {notice && (
        <div
          className={`mx-4 mt-3 shrink-0 rounded-xl border px-4 py-2.5 text-xs font-semibold sm:mx-6 ${
            notice.ok
              ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
              : 'border-rose-400/35 bg-rose-500/12 text-rose-200'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto broadcast-scroll p-4 sm:p-6">
        <QuestsPanel
          saveData={saveData}
          onClaimMission={onClaimMission}
          onClaimMilestone={onClaimMilestone}
          onClaimQuest={onClaimQuest}
          onEquipPlayer={onEquipPlayer}
          onActionNotice={setNotice}
        />
      </div>
    </BroadcastModal>
  );
};
