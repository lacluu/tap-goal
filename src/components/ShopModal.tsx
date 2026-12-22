import React, { useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Filter,
  Gift,
  RotateCcw,
  Search,
  ShoppingBag,
  X,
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
import { SHOP_ITEMS, ShopItemDef } from '../catalog/rewards';
import { SaveData } from '../types/game';
import { Fo4PaperCard } from './Fo4PaperCard';

interface ShopModalProps {
  saveData: SaveData;
  onBuyItem: (shopItemId: string) => { ok: boolean; message: string };
  onOpenGiftBox: () => { ok: boolean; summary: string };
  onEquipItem: (kind: 'player' | 'ball' | 'pitch', itemId: string) => void;
  onClose: () => void;
}

const FILTER_TABS: Array<{ id: 'all' | ShopItemDef['kind']; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'player', label: 'Cầu thủ (FO4)' },
  { id: 'ball', label: 'Bóng' },
  { id: 'pitch', label: 'Mặt sân' },
  { id: 'gift_box', label: 'Hộp quà' },
];

export const ShopModal: React.FC<ShopModalProps> = ({
  saveData,
  onBuyItem,
  onOpenGiftBox,
  onEquipItem,
  onClose,
}) => {
  const [filter, setFilter] = useState<'all' | ShopItemDef['kind']>('all');
  const [era, setEra] = useState<Fo4EraId>('all');
  const [seasonCode, setSeasonCode] = useState<'all' | Fo4SeasonCode>('all');
  const [leagueId, setLeagueId] = useState<string>('all');
  const [clubId, setClubId] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [notice, setNotice] = useState<{ text: string; ok: boolean } | null>(null);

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
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#12161F] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <ShoppingBag className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-2xl font-extrabold tracking-wide text-white leading-tight">
                Cửa Hàng Trang Bị · FO4 Paper Editions
              </h2>
              <p className="text-xs text-slate-400">
                Thẻ cầu thủ giấy gấp đúng màu từng mùa giải FIFA Online 4 (2008–2025) &amp; ICON
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-[#0B0E14] px-3 py-1.5 text-sm font-bold text-amber-300 font-mono tabular-nums">
              <Coins className="h-4 w-4 text-amber-400" />
              <span>{saveData.points.toLocaleString('vi-VN')} Xu</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa hàng"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Gift Box Banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#171C28] px-5 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Gift className="h-4 w-4 text-orange-400 shrink-0" />
            <div className="text-xs">
              <span className="font-semibold text-white">Hộp Quà Bí Ẩn: </span>
              <span className="font-mono font-bold text-amber-300 tabular-nums">
                {saveData.giftBoxCount} hộp
              </span>
              <span className="ml-2 hidden text-slate-400 sm:inline">
                Mở để nhận Xu thưởng hoặc ngẫu nhiên Cầu thủ / Bóng / Mặt sân chưa sở hữu.
              </span>
            </div>
          </div>
          <button
            type="button"
            disabled={saveData.giftBoxCount <= 0}
            onClick={handleOpenBox}
            className="rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            Mở ngay ({saveData.giftBoxCount})
          </button>
        </div>

        {/* Notice */}
        {notice && (
          <div
            className={`mx-5 mt-3 rounded-lg border px-3.5 py-2 text-xs font-medium sm:mx-6 ${
              notice.ok
                ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                : 'border-rose-400/35 bg-rose-500/12 text-rose-200'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Primary Category Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-3.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-1.5">
            {FILTER_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilter(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  filter === t.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-[#0B0E14] text-slate-300 hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {filter === 'all' && (
            <button
              type="button"
              onClick={() => setFilter('player')}
              className="text-xs font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
            >
              Xem toàn bộ danh sách FO4 2008–2025 →
            </button>
          )}
        </div>

        {/* FO4 Era / Season / League / Club Filter Panel */}
        {filter === 'player' && (
          <div className="mx-5 mt-3 rounded-xl border border-white/10 bg-[#0B0E14]/90 p-3 sm:mx-6">
            {/* Era Pills */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/8">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                  <Filter className="h-3.5 w-3.5 text-amber-400" />
                  Giai đoạn:
                </span>
                {FO4_ERAS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleEraChange(item.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      era === item.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-[#171C28] text-slate-300 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-slate-400 font-mono tabular-nums">
                <span>
                  {filterStats.count} cầu thủ · {filterStats.clubs} CLB · {filterStats.leagues} giải
                </span>
                {hasFo4Filter && (
                  <button
                    type="button"
                    onClick={resetFo4Filters}
                    className="inline-flex items-center gap-1 rounded bg-white/8 px-2 py-0.5 text-[11px] font-sans font-semibold text-slate-200 hover:bg-white/15 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Xóa lọc
                  </button>
                )}
              </div>
            </div>

            {/* Season, League, Club & Search Controls */}
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <label className="flex flex-col gap-1">
                <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Mùa giải (Session)
                </span>
                <select
                  value={seasonCode}
                  onChange={(e) => setSeasonCode(e.target.value as 'all' | Fo4SeasonCode)}
                  className="rounded-lg border border-white/12 bg-[#141923] px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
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
                <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Giải đấu
                </span>
                <select
                  value={leagueId}
                  onChange={(e) => handleLeagueChange(e.target.value)}
                  className="rounded-lg border border-white/12 bg-[#141923] px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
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
                <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Câu lạc bộ
                </span>
                <select
                  value={clubId}
                  onChange={(e) => setClubId(e.target.value)}
                  className="rounded-lg border border-white/12 bg-[#141923] px-2.5 py-1.5 text-xs text-white focus:border-amber-400 focus:outline-none"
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
                <span className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                  Tìm kiếm
                </span>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Messi, 14W, Real, ST..."
                    className="w-full rounded-lg border border-white/12 bg-[#141923] py-1.5 pl-8 pr-2.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              </label>
            </div>

            {/* Active Season Description Banner */}
            {activeSeasonDef && (
              <div
                className="mt-2.5 flex flex-wrap items-center gap-2.5 rounded-lg border px-3 py-1.5 text-xs"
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

        {/* Item Grid */}
        <div
          className={`grid flex-1 gap-3.5 overflow-y-auto p-5 sm:p-6 ${
            filter === 'player'
              ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'
              : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {visibleItems.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#0B0E14] py-14 text-center">
              <p className="text-sm font-semibold text-slate-200">
                Không tìm thấy cầu thủ phù hợp bộ lọc hiện tại
              </p>
              <button
                type="button"
                onClick={resetFo4Filters}
                className="mt-3 rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-blue-500 cursor-pointer"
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
                    className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0B0E14] p-3.5 transition-colors hover:border-white/25"
                    style={
                      season
                        ? {
                            borderColor: equipped
                              ? '#34D399'
                              : `${season.borderHex}45`,
                          }
                        : undefined
                    }
                  >
                    <div>
                      <div className="flex items-center justify-center rounded-lg bg-gradient-to-b from-white/[0.04] to-black/30 py-3">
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
                            <p className="truncate text-slate-200 font-medium">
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
                          <div className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/12 py-2 text-xs font-semibold text-emerald-300">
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
                            className="w-full rounded-lg border border-white/15 bg-[#171C28] py-2 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
                          >
                            Trang bị ngay
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => handleBuy(item.id)}
                          className="w-full rounded-lg bg-blue-600 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer"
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
                  className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#0B0E14] p-4"
                >
                  <div>
                    <div className="flex items-start gap-3">
                      <div
                        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-white/15"
                        style={{
                          background: `linear-gradient(145deg, ${item.swatchPrimary}, ${item.swatchSecondary})`,
                        }}
                      >
                        {item.kind === 'gift_box' ? (
                          <Gift className="h-6 w-6 text-white" />
                        ) : item.kind === 'ball' ? (
                          <span className="h-6 w-6 rounded-full border-2 border-white/80 bg-white/25" />
                        ) : (
                          <span className="h-6 w-8 rounded-sm border border-white/75" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] text-slate-400">
                          {item.tag ?? item.kind}
                        </p>
                        <h3 className="truncate font-display text-xl font-bold text-white leading-tight">
                          {item.name}
                        </h3>
                        <p className="mt-0.5 text-xs font-mono font-bold text-amber-300 tabular-nums">
                          {item.price.toLocaleString('vi-VN')} Xu
                        </p>
                      </div>
                    </div>
                    <p className="mt-3 text-xs leading-relaxed text-slate-400">
                      {item.subtitle}
                    </p>
                  </div>

                  <div className="mt-4">
                    {owned ? (
                      equipped ? (
                        <div className="flex items-center justify-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/12 py-2 text-xs font-semibold text-emerald-300">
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
                          className="w-full rounded-lg border border-white/15 bg-[#171C28] py-2 text-xs font-semibold text-white hover:bg-slate-700 cursor-pointer"
                        >
                          Trang bị ngay
                        </button>
                      )
                    ) : (
                      <button
                        type="button"
                        disabled={!canAfford}
                        onClick={() => handleBuy(item.id)}
                        className="w-full rounded-lg bg-blue-600 py-2 text-xs font-bold text-white hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer"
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
      </div>
    </div>
  );
};
