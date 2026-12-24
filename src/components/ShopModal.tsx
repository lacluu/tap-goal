import React, { useMemo, useState } from 'react';
import {
  Check,
  ClipboardList,
  Coins,
  Filter,
  Gift,
  RotateCcw,
  Search,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import {
  FO4_CLUBS,
  FO4_ERAS,
  FO4_LEAGUES,
  FO4_SEASONS,
  Fo4EraId,
  Fo4SeasonCode,
  getFo4Club,
  getFo4League,
  getFo4PlayerById,
  getFo4Season,
} from '../catalog/fo4Catalog';
import {
  SHOP_ITEMS,
  ShopItemDef,
  countClaimableQuestsAndMissions,
  getDailyActivityPoints,
} from '../catalog/rewards';
import { SaveData } from '../types/game';
import { BroadcastModal, BroadcastTabBar, BroadcastTabOption } from './BroadcastPrimitives';
import { Fo4PaperCard } from './Fo4PaperCard';
import { QuestsPanel } from './QuestsPanel';

interface ShopModalProps {
  saveData: SaveData;
  onBuyItem: (shopItemId: string) => { ok: boolean; message: string };
  onOpenGiftBox: () => { ok: boolean; summary: string };
  onEquipItem: (kind: 'player' | 'ball' | 'pitch', itemId: string) => void;
  onClaimDailyMission: (missionId: string) => { ok: boolean; summary: string };
  onClaimDailyMilestone: (milestoneId: string) => { ok: boolean; summary: string };
  onClaimCareerQuest: (questId: string) => { ok: boolean; summary: string };
  onClose: () => void;
}

type ShopFilterTab = 'all' | ShopItemDef['kind'] | 'quests';

const FILTER_TAB_LABELS: Array<{ id: ShopFilterTab; label: string }> = [
  { id: 'all', label: 'Nổi bật' },
  { id: 'player', label: 'Cầu thủ (FO4)' },
  { id: 'ball', label: 'Bóng' },
  { id: 'pitch', label: 'Mặt sân' },
  { id: 'gift_box', label: 'Hộp quà' },
  { id: 'quests', label: 'Nhiệm vụ & Thẻ' },
];

export const ShopModal: React.FC<ShopModalProps> = ({
  saveData,
  onBuyItem,
  onOpenGiftBox,
  onEquipItem,
  onClaimDailyMission,
  onClaimDailyMilestone,
  onClaimCareerQuest,
  onClose,
}) => {
  const [filter, setFilter] = useState<ShopFilterTab>('all');
  const [era, setEra] = useState<Fo4EraId>('all');
  const [seasonCode, setSeasonCode] = useState<'all' | Fo4SeasonCode>('all');
  const [leagueId, setLeagueId] = useState<string>('all');
  const [clubId, setClubId] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);

  const claimableQuestCount = countClaimableQuestsAndMissions(saveData);
  const dailyActivityPts = getDailyActivityPoints(saveData);

  const tabs = useMemo<BroadcastTabOption<ShopFilterTab>[]>(
    () =>
      FILTER_TAB_LABELS.map((t) => ({
        id: t.id,
        label: t.label,
        badgeCount: t.id === 'quests' ? claimableQuestCount : undefined,
      })),
    [claimableQuestCount]
  );

  const availableSeasons = useMemo(
    () => (era === 'all' ? FO4_SEASONS : FO4_SEASONS.filter((s) => s.era === era)),
    [era]
  );

  const availableClubs = useMemo(
    () => (leagueId === 'all' ? FO4_CLUBS : FO4_CLUBS.filter((c) => c.leagueId === leagueId)),
    [leagueId]
  );

  const activeSeasonDef =
    seasonCode !== 'all' ? FO4_SEASONS.find((s) => s.code === seasonCode) : undefined;

  const hasFo4Filter =
    era !== 'all' ||
    seasonCode !== 'all' ||
    leagueId !== 'all' ||
    clubId !== 'all' ||
    search.trim().length > 0;

  const visibleItems = useMemo(() => {
    if (filter === 'all') {
      return SHOP_ITEMS.filter((item) => {
        if (!item.fo4PlayerId) return true;
        const p = getFo4PlayerById(item.fo4PlayerId);
        return Boolean(p?.featured);
      });
    }

    if (filter !== 'player') {
      return SHOP_ITEMS.filter((i) => i.kind === filter);
    }

    const q = search.trim().toLowerCase();
    return SHOP_ITEMS.filter((item) => {
      if (item.kind !== 'player') return false;

      if (!item.fo4PlayerId) {
        if (era !== 'all' || seasonCode !== 'all' || leagueId !== 'all' || clubId !== 'all') {
          return false;
        }
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q)
        );
      }

      const p = getFo4PlayerById(item.fo4PlayerId);
      if (!p) return false;
      const season = getFo4Season(p.seasonCode);
      const club = getFo4Club(p.clubId);
      const league = getFo4League(p.leagueId);

      if (era !== 'all' && season.era !== era) return false;
      if (seasonCode !== 'all' && p.seasonCode !== seasonCode) return false;
      if (leagueId !== 'all' && p.leagueId !== leagueId) return false;
      if (clubId !== 'all' && p.clubId !== clubId) return false;
      if (q) {
        const hay = `${p.name} ${p.shortName} ${club.name} ${club.shortName} ${league.name} ${season.code} ${season.shortBadge} ${season.label} ${p.year} ${p.position}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [filter, era, seasonCode, leagueId, clubId, search]);

  const filterStats = useMemo(() => {
    const clubSet = new Set<string>();
    const leagueSet = new Set<string>();
    let count = 0;
    for (const item of visibleItems) {
      if (item.kind !== 'player') continue;
      count += 1;
      if (item.fo4PlayerId) {
        const p = getFo4PlayerById(item.fo4PlayerId);
        if (p) {
          clubSet.add(p.clubId);
          leagueSet.add(p.leagueId);
        }
      }
    }
    return { count, clubs: clubSet.size, leagues: leagueSet.size };
  }, [visibleItems]);

  const isOwned = (item: ShopItemDef) =>
    item.kind !== 'gift_box' &&
    Boolean(item.targetItemId && saveData.ownedItemIds.includes(item.targetItemId));

  const isEquipped = (item: ShopItemDef) => {
    if (!item.targetItemId) return false;
    if (item.kind === 'player') return saveData.selectedPlayerId === item.targetItemId;
    if (item.kind === 'ball') return saveData.selectedBallId === item.targetItemId;
    if (item.kind === 'pitch') return saveData.selectedPitchId === item.targetItemId;
    return false;
  };

  const handleBuy = (id: string) => {
    const res = onBuyItem(id);
    setNotice({ text: res.message, ok: res.ok });
  };

  const handleOpenBox = () => {
    const res = onOpenGiftBox();
    setNotice({ text: res.summary, ok: res.ok });
  };

  const handleEraChange = (nextEra: Fo4EraId) => {
    setEra(nextEra);
    if (nextEra !== 'all' && seasonCode !== 'all') {
      const s = getFo4Season(seasonCode);
      if (s.era !== nextEra) setSeasonCode('all');
    }
  };

  const handleLeagueChange = (nextLeague: string) => {
    setLeagueId(nextLeague);
    if (nextLeague !== 'all' && clubId !== 'all') {
      const c = getFo4Club(clubId);
      if (c.leagueId !== nextLeague) setClubId('all');
    }
  };

  const resetFo4Filters = () => {
    setEra('all');
    setSeasonCode('all');
    setLeagueId('all');
    setClubId('all');
    setSearch('');
  };

  return (
    <BroadcastModal
      title="Cửa Hàng Trang Bị · FO4 Paper Editions"
      subtitle="Thẻ cầu thủ giấy gấp ánh kim từng mùa FIFA Online 4 (2008–2025) & ICON"
      icon={<ShoppingBag className="h-5 w-5 text-amber-400" />}
      accentHex="#F59E0B"
      maxWidthClass="max-w-6xl"
      closeLabel="Đóng cửa hàng"
      onClose={onClose}
      headerRight={
        <div className="flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-[#080C14] px-3 py-1.5 text-sm font-bold text-amber-300 font-mono tabular-nums shadow-inner">
          <Coins className="h-4 w-4 text-amber-400" />
          <span>{saveData.points.toLocaleString('vi-VN')} Xu</span>
        </div>
      }
    >
      {/* Unified Broadcast Tab Rail */}
      <BroadcastTabBar
        tabs={tabs}
        activeTab={filter}
        onChange={setFilter}
        rightSlot={
          filter === 'all' ? (
            <button
              type="button"
              onClick={() => setFilter('player')}
              className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/12 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/22 cursor-pointer transition-colors"
            >
              <span>Xem toàn bộ FO4 2008–2025</span>
            </button>
          ) : null
        }
      />

      {/* Scrollable Workspace */}
      <div className="min-h-0 flex-1 overflow-y-auto broadcast-scroll p-4 sm:p-6 space-y-4">
        {/* Notice Banner */}
        {notice && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              notice.ok
                ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                : 'border-rose-400/35 bg-rose-500/12 text-rose-200'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Mystery Gift Box & Daily Quest Action Strip */}
        {filter !== 'quests' && (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="broadcast-card flex flex-wrap items-center justify-between gap-3 rounded-xl border-amber-400/25 p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-gradient-to-br from-amber-500/25 to-orange-600/15 text-amber-300 shadow-[0_0_20px_rgba(245,158,11,0.18)]">
                  <Gift className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-bold text-white">Hộp Quà Bí Ẩn</span>
                    <span className="font-mono font-extrabold text-amber-300 tabular-nums">
                      ×{saveData.giftBoxCount}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-400">
                    Mở nhận Xu thưởng hoặc ngẫu nhiên Thẻ / Bóng / Sân hiếm
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={saveData.giftBoxCount <= 0}
                onClick={handleOpenBox}
                className="flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-400 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Mở ngay ({saveData.giftBoxCount})</span>
              </button>
            </div>

            <div className="broadcast-card flex flex-wrap items-center justify-between gap-3 rounded-xl border-sky-400/20 p-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-sky-400/35 bg-sky-500/15 text-sky-300">
                  <ClipboardList className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs">
                    <span className="font-bold text-white">Nhiệm vụ kiếm Xu &amp; Thẻ</span>
                    <span className="font-mono font-bold text-sky-300 tabular-nums">
                      {dailyActivityPts}/100 Năng động
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-400">
                    {claimableQuestCount > 0
                      ? `${claimableQuestCount} phần thưởng đang chờ nhận`
                      : 'Hoàn thành nhiệm vụ để nhận thẻ cầu thủ FO4 miễn phí'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setFilter('quests')}
                className={`min-h-[40px] rounded-xl px-4 py-2 text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  claimableQuestCount > 0
                    ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                    : 'border border-sky-400/35 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25'
                }`}
              >
                {claimableQuestCount > 0
                  ? `Nhận thưởng (${claimableQuestCount})`
                  : 'Mở nhiệm vụ'}
              </button>
            </div>
          </div>
        )}

        {/* FO4 Era / Season / League / Club Filter Panel */}
        {filter === 'player' && (
          <div className="broadcast-card rounded-xl p-3.5 sm:p-4">
            {/* Era Switcher & Stats */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/10 pb-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-bold text-slate-400">
                  <Filter className="h-3.5 w-3.5 text-amber-400" />
                  Giai đoạn:
                </span>
                {FO4_ERAS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleEraChange(item.id)}
                    className={`min-h-[34px] rounded-lg px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      era === item.id
                        ? 'bg-amber-500 text-slate-950 shadow-sm'
                        : 'border border-white/8 bg-[#0C121D] text-slate-300 hover:border-white/20 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
                <span>
                  {filterStats.count} thẻ · {filterStats.clubs} CLB · {filterStats.leagues} giải
                </span>
                {hasFo4Filter && (
                  <button
                    type="button"
                    onClick={resetFo4Filters}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/15 bg-white/8 px-2.5 py-1 text-[11px] font-sans font-semibold text-slate-200 hover:bg-white/15 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Xóa lọc
                  </button>
                )}
              </div>
            </div>

            {/* Season, League, Club & Search Controls */}
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Mùa giải (Season)
                </span>
                <select
                  value={seasonCode}
                  onChange={(e) => setSeasonCode(e.target.value as 'all' | Fo4SeasonCode)}
                  className="min-h-[38px] rounded-lg border border-white/12 bg-[#0C121D] px-3 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                >
                  <option value="all">Tất cả mùa ({availableSeasons.length})</option>
                  {availableSeasons.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.shortBadge} · {s.label} ({s.year})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Giải đấu
                </span>
                <select
                  value={leagueId}
                  onChange={(e) => handleLeagueChange(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-white/12 bg-[#0C121D] px-3 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                >
                  <option value="all">Tất cả giải ({FO4_LEAGUES.length})</option>
                  {FO4_LEAGUES.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.shortCode} · {l.name} ({l.country})
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Câu lạc bộ
                </span>
                <select
                  value={clubId}
                  onChange={(e) => setClubId(e.target.value)}
                  className="min-h-[38px] rounded-lg border border-white/12 bg-[#0C121D] px-3 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                >
                  <option value="all">Tất cả CLB ({availableClubs.length})</option>
                  {availableClubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortName} · {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">
                  Tìm kiếm nhanh
                </span>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Messi, 14W, Real, ST..."
                    className="min-h-[38px] w-full rounded-lg border border-white/12 bg-[#0C121D] py-1.5 pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </label>
            </div>

            {/* Active Season Description Banner */}
            {activeSeasonDef && (
              <div
                className="mt-3 flex flex-wrap items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs"
                style={{
                  borderColor: `${activeSeasonDef.borderHex}66`,
                  background: `linear-gradient(90deg, ${activeSeasonDef.cardBg}AA, ${activeSeasonDef.cardBgEnd}CC)`,
                  color: activeSeasonDef.textHex,
                }}
              >
                <span
                  className="rounded px-1.5 py-0.5 font-mono text-[10px] font-black"
                  style={{
                    backgroundColor: activeSeasonDef.badgeBg,
                    color: activeSeasonDef.badgeText,
                  }}
                >
                  {activeSeasonDef.shortBadge}
                </span>
                <span className="font-bold">
                  {activeSeasonDef.label} ({activeSeasonDef.year}):
                </span>
                <span className="opacity-90">{activeSeasonDef.description}</span>
              </div>
            )}
          </div>
        )}

        {/* Quests Tab OR Item Grid */}
        {filter === 'quests' ? (
          <QuestsPanel
            saveData={saveData}
            onClaimMission={onClaimDailyMission}
            onClaimMilestone={onClaimDailyMilestone}
            onClaimQuest={onClaimCareerQuest}
            onEquipPlayer={(playerId) => {
              onEquipItem('player', playerId);
              setNotice({ text: 'Đã trang bị thẻ cầu thủ ra sân!', ok: true });
            }}
            onActionNotice={setNotice}
          />
        ) : (
          <div
            className={`grid gap-4 ${
              filter === 'player'
                ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
                : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            }`}
          >
            {visibleItems.length === 0 ? (
              <div className="broadcast-card col-span-full flex flex-col items-center justify-center rounded-2xl border-dashed border-white/15 py-14 text-center">
                <p className="text-sm font-semibold text-slate-200">
                  Không tìm thấy cầu thủ phù hợp bộ lọc hiện tại
                </p>
                <button
                  type="button"
                  onClick={resetFo4Filters}
                  className="mt-3 min-h-[40px] rounded-xl bg-sky-600 px-5 py-2 text-xs font-bold text-white hover:bg-sky-500 cursor-pointer"
                >
                  Hiển thị tất cả cầu thủ
                </button>
              </div>
            ) : (
              visibleItems.map((item) => {
                const owned = isOwned(item);
                const equipped = isEquipped(item);
                const canAfford = saveData.points >= item.price;

                if (item.kind === 'player') {
                  const fo4 = getFo4PlayerById(item.fo4PlayerId);
                  const season = fo4 ? getFo4Season(fo4.seasonCode) : undefined;
                  const club = fo4 ? getFo4Club(fo4.clubId) : undefined;
                  const league = fo4 ? getFo4League(fo4.leagueId) : undefined;
                  const [rawName, rawNum] = item.name.split('#');
                  const fallbackNum = Number(rawNum) || 10;

                  return (
                    <div
                      key={item.id}
                      className="broadcast-card group flex flex-col justify-between rounded-2xl p-3.5 transition-all hover:border-white/25"
                      style={
                        season
                          ? {
                              borderColor: equipped
                                ? 'rgba(52, 211, 153, 0.7)'
                                : `${season.borderHex}4A`,
                              boxShadow: equipped
                                ? '0 0 24px rgba(16, 185, 129, 0.16)'
                                : `0 10px 26px rgba(0, 0, 0, 0.35), inset 0 1px 0 ${season.borderHex}22`,
                            }
                          : undefined
                      }
                    >
                      <div>
                        <div className="relative flex items-center justify-center overflow-hidden rounded-xl border border-white/6 bg-gradient-to-b from-white/[0.04] to-black/35 py-3.5">
                          <Fo4PaperCard
                            player={fo4}
                            season={season}
                            club={club}
                            league={league}
                            fallbackName={rawName?.trim() || item.name}
                            fallbackNumber={fallbackNum}
                            fallbackBadge={item.tag || 'SP'}
                            fallbackPrimary={item.swatchPrimary}
                            fallbackSecondary={item.swatchSecondary}
                            fallbackAccent={item.swatchSecondary}
                          />
                        </div>

                        <div className="mt-3">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="truncate font-display text-lg font-extrabold text-white leading-tight">
                              {fo4 ? fo4.name : item.name}
                            </h3>
                            <span className="shrink-0 font-mono text-xs font-bold text-amber-300 tabular-nums">
                              {item.price.toLocaleString('vi-VN')} Xu
                            </span>
                          </div>

                          {fo4 && club && league && season ? (
                            <div className="mt-1 space-y-0.5 text-[11px] text-slate-400">
                              <p className="truncate font-semibold text-slate-200">
                                {club.name} · {league.name}
                              </p>
                              <p className="truncate">
                                {season.label} · {fo4.note}
                              </p>
                            </div>
                          ) : (
                            <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                              {item.subtitle}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-3.5">
                        {owned ? (
                          equipped ? (
                            <div className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/14 py-2 text-xs font-bold text-emerald-300">
                              <Check className="h-3.5 w-3.5" />
                              <span>Đang trang bị trên sân</span>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                item.targetItemId &&
                                onEquipItem('player', item.targetItemId)
                              }
                              className="min-h-[40px] w-full rounded-xl border border-white/15 bg-[#192234] py-2 text-xs font-bold text-white transition-colors hover:bg-slate-700 cursor-pointer"
                            >
                              Trang bị ngay
                            </button>
                          )
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => handleBuy(item.id)}
                            className="min-h-[40px] w-full rounded-xl bg-sky-600 py-2 text-xs font-extrabold text-white transition-colors hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer"
                          >
                            {canAfford
                              ? `Mua thẻ giấy · ${item.price.toLocaleString('vi-VN')} Xu`
                              : `Thiếu ${(item.price - saveData.points).toLocaleString('vi-VN')} Xu`}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                }

                // Ball, Pitch & Gift Box cards
                return (
                  <div
                    key={item.id}
                    className={`broadcast-card flex flex-col justify-between rounded-2xl p-4 transition-all hover:border-white/25 ${
                      equipped ? 'border-emerald-400/60' : ''
                    }`}
                  >
                    <div>
                      <div className="flex items-start gap-3.5">
                        <div
                          className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/20 shadow-lg"
                          style={{
                            background: `linear-gradient(145deg, ${item.swatchPrimary}, ${item.swatchSecondary})`,
                          }}
                        >
                          {item.kind === 'gift_box' ? (
                            <Gift className="h-7 w-7 text-white" />
                          ) : item.kind === 'ball' ? (
                            <span className="h-7 w-7 rounded-full border-2 border-white/85 bg-white/25 shadow-inner" />
                          ) : (
                            <span className="h-7 w-9 rounded border-2 border-white/80 bg-black/15" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                            {item.tag ?? item.kind}
                          </p>
                          <h3 className="truncate font-display text-xl font-extrabold text-white leading-tight">
                            {item.name}
                          </h3>
                          <p className="mt-1 text-xs font-mono font-bold text-amber-300 tabular-nums">
                            {item.price.toLocaleString('vi-VN')} Xu
                          </p>
                        </div>
                      </div>
                      <p className="mt-3 text-xs leading-relaxed text-slate-300">
                        {item.subtitle}
                      </p>
                    </div>

                    <div className="mt-4">
                      {owned ? (
                        equipped ? (
                          <div className="flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/14 py-2 text-xs font-bold text-emerald-300">
                            <Check className="h-3.5 w-3.5" />
                            <span>Đang trang bị</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              item.targetItemId &&
                              item.kind !== 'gift_box' &&
                              onEquipItem(item.kind, item.targetItemId)
                            }
                            className="min-h-[40px] w-full rounded-xl border border-white/15 bg-[#192234] py-2 text-xs font-bold text-white transition-colors hover:bg-slate-700 cursor-pointer"
                          >
                            Trang bị ngay
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => handleBuy(item.id)}
                          className="min-h-[40px] w-full rounded-xl bg-sky-600 py-2 text-xs font-extrabold text-white transition-colors hover:bg-sky-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer"
                        >
                          {canAfford
                            ? `Mua · ${item.price.toLocaleString('vi-VN')} Xu`
                            : `Thiếu ${(item.price - saveData.points).toLocaleString('vi-VN')} Xu`}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </BroadcastModal>
  );
};
