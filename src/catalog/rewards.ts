import { DailyMissionCounters, SaveData } from '../types/game';
import { countTotalCampaignStars } from './items';
import {
  FO4_PLAYERS,
  getFo4Club,
  getFo4League,
  getFo4PlayerById,
  getFo4Season,
} from './fo4Catalog';

export type RewardBundle = {
  points?: number;
  giftBoxes?: number;
  itemId?: string;
  itemKind?: 'player' | 'ball' | 'pitch';
  itemName?: string;
};

export interface DailyCheckInReward {
  day: number; // 1..7
  label: string;
  rewardText: string;
  highlight?: boolean;
  reward: RewardBundle;
}

export const DAILY_CHECKIN_REWARDS: DailyCheckInReward[] = [
  {
    day: 1,
    label: 'Ngày 1',
    rewardText: '+100 Xu',
    reward: { points: 100 },
  },
  {
    day: 2,
    label: 'Ngày 2',
    rewardText: '+150 Xu',
    reward: { points: 150 },
  },
  {
    day: 3,
    label: 'Ngày 3',
    rewardText: '1 Hộp quà + 120 Xu',
    highlight: true,
    reward: { points: 120, giftBoxes: 1 },
  },
  {
    day: 4,
    label: 'Ngày 4',
    rewardText: '+220 Xu',
    reward: { points: 220 },
  },
  {
    day: 5,
    label: 'Ngày 5',
    rewardText: 'Bóng Meteor Gold',
    highlight: true,
    reward: {
      points: 100,
      itemId: 'meteor_gold_ball',
      itemKind: 'ball',
      itemName: 'Meteor Gold',
    },
  },
  {
    day: 6,
    label: 'Ngày 6',
    rewardText: '2 Hộp quà + 200 Xu',
    reward: { points: 200, giftBoxes: 2 },
  },
  {
    day: 7,
    label: 'Ngày 7',
    rewardText: 'Cầu thủ PHANTOM #7',
    highlight: true,
    reward: {
      points: 350,
      giftBoxes: 1,
      itemId: 'phantom_checkin_7',
      itemKind: 'player',
      itemName: 'PHANTOM #7',
    },
  },
];

export interface ShopItemDef {
  id: string;
  kind: 'player' | 'ball' | 'pitch' | 'gift_box';
  name: string;
  subtitle: string;
  price: number;
  targetItemId?: string;
  swatchPrimary: string;
  swatchSecondary: string;
  tag?: string;
  /** Liên kết với thẻ cầu thủ mùa giải FO4 (nếu có) */
  fo4PlayerId?: string;
}

const FO4_SHOP_ITEMS: ShopItemDef[] = FO4_PLAYERS.map((p) => {
  const season = getFo4Season(p.seasonCode);
  const club = getFo4Club(p.clubId);
  const league = getFo4League(p.leagueId);
  return {
    id: `shop_${p.id}`,
    kind: 'player',
    name: `${p.shortName} #${p.number}`,
    subtitle: `${club.name} · ${league.name} · ${season.label} (${p.year})`,
    price: p.price,
    targetItemId: p.id,
    swatchPrimary: season.cardBg,
    swatchSecondary: season.cardBgEnd,
    tag: season.shortBadge,
    fo4PlayerId: p.id,
  };
});

export const SHOP_ITEMS: ShopItemDef[] = [
  {
    id: 'shop_nova_10',
    kind: 'player',
    name: 'NOVA #10',
    subtitle: 'Áo Sky Blue sọc chéo — Phiên bản cửa hàng',
    price: 400,
    targetItemId: 'nova_shop_10',
    swatchPrimary: '#0284C7',
    swatchSecondary: '#38BDF8',
    tag: 'Cầu thủ',
  },
  {
    id: 'shop_solaris_9',
    kind: 'player',
    name: 'SOLARIS #9',
    subtitle: 'Áo cam rực lửa họa tiết chữ V',
    price: 520,
    targetItemId: 'solaris_event_9',
    swatchPrimary: '#EA580C',
    swatchSecondary: '#FDE047',
    tag: 'Hiếm',
  },
  {
    id: 'shop_cyclone_11',
    kind: 'player',
    name: 'CYCLONE #11',
    subtitle: 'Áo xanh ngọc Storm Club giới hạn',
    price: 480,
    targetItemId: 'cyclone_event_11',
    swatchPrimary: '#0F766E',
    swatchSecondary: '#2DD4BF',
    tag: 'Mới',
  },
  {
    id: 'shop_plasma_ball',
    kind: 'ball',
    name: 'Plasma Curve',
    subtitle: 'Bóng xanh điện tử độ tương phản sắc nét',
    price: 320,
    targetItemId: 'plasma_curve_ball',
    swatchPrimary: '#0F172A',
    swatchSecondary: '#38BDF8',
    tag: 'Bóng',
  },
  {
    id: 'shop_dragon_ball',
    kind: 'ball',
    name: 'Dragon Core',
    subtitle: 'Bóng rồng lửa đỏ cam phong cách anime',
    price: 380,
    targetItemId: 'dragon_core_ball',
    swatchPrimary: '#7F1D1D',
    swatchSecondary: '#FB923C',
    tag: 'Hiếm',
  },
  {
    id: 'shop_emerald_comet',
    kind: 'ball',
    name: 'Emerald Comet',
    subtitle: 'Bóng sao chổi ngọc lục bảo kiểu origami',
    price: 350,
    targetItemId: 'emerald_comet_ball',
    swatchPrimary: '#D1FAE5',
    swatchSecondary: '#059669',
    tag: 'Bóng',
  },
  {
    id: 'shop_imperial_pitch',
    kind: 'pitch',
    name: 'Imperial Stadium',
    subtitle: 'Mặt sân hoàng gia viền vàng ánh kim sang trọng',
    price: 450,
    targetItemId: 'imperial_stadium',
    swatchPrimary: '#134E4A',
    swatchSecondary: '#CA8A04',
    tag: 'Mặt sân',
  },
  {
    id: 'shop_sakura_pitch',
    kind: 'pitch',
    name: 'Sakura Twilight',
    subtitle: 'Sân đấu đêm Nhật Bản viền hồng anh đào',
    price: 500,
    targetItemId: 'sakura_twilight',
    swatchPrimary: '#1E3A5F',
    swatchSecondary: '#DB2777',
    tag: 'Đặc biệt',
  },
  {
    id: 'shop_gift_box',
    kind: 'gift_box',
    name: 'Hộp Quà Bí Ẩn',
    subtitle: 'Mở ra nhận Xu thưởng hoặc ngẫu nhiên Cầu thủ / Bóng chưa sở hữu',
    price: 180,
    swatchPrimary: '#F59E0B',
    swatchSecondary: '#7C2D12',
    tag: 'May mắn',
  },
  ...FO4_SHOP_ITEMS,
];

export interface GameEventDef {
  id: string;
  title: string;
  periodLabel: string;
  description: string;
  goalLabel: string;
  target: number;
  getProgress: (save: SaveData) => number;
  rewardText: string;
  reward: RewardBundle;
  accentHex: string;
}

export const GAME_EVENTS: GameEventDef[] = [
  {
    id: 'evt_season_kickoff',
    title: 'Khởi Động Mùa Giải',
    periodLabel: 'Sự kiện chào mừng',
    description: 'Ghi 3 bàn thắng đầu tiên ở bất kỳ chế độ nào để mở khóa bóng Dragon Core.',
    goalLabel: 'Bàn thắng đã ghi',
    target: 3,
    getProgress: (save) => Math.max(save.totalGoalsScored ?? 0, countTotalCampaignStars(save) > 0 ? 1 : 0),
    rewardText: 'Bóng Dragon Core + 200 Xu',
    reward: {
      points: 200,
      giftBoxes: 1,
      itemId: 'dragon_core_ball',
      itemKind: 'ball',
      itemName: 'Dragon Core',
    },
    accentHex: '#F97316',
  },
  {
    id: 'evt_star_hunter',
    title: 'Săn Sao Chiến Dịch',
    periodLabel: 'Sự kiện tuần',
    description: 'Thu thập đủ 9 sao trong chế độ Campaign để chiêu mộ tiền đạo SOLARIS #9.',
    goalLabel: 'Sao Campaign',
    target: 9,
    getProgress: (save) => countTotalCampaignStars(save),
    rewardText: 'Cầu thủ SOLARIS #9 + 250 Xu',
    reward: {
      points: 250,
      itemId: 'solaris_event_9',
      itemKind: 'player',
      itemName: 'SOLARIS #9',
    },
    accentHex: '#EAB308',
  },
  {
    id: 'evt_tikitaka_pass',
    title: 'Phối Hợp 1-2 & Vòng Thưởng',
    periodLabel: 'Sự kiện kỹ thuật',
    description: 'Thực hiện tổng cộng 2 lần bật tường đồng đội hoặc xuyên vòng mục tiêu để nhận bóng Emerald Comet.',
    goalLabel: 'Điểm kỹ thuật',
    target: 2,
    getProgress: (save) => (save.totalWallPasses ?? 0) + (save.totalTargetsHit ?? 0),
    rewardText: 'Bóng Emerald Comet + 180 Xu',
    reward: {
      points: 180,
      itemId: 'emerald_comet_ball',
      itemKind: 'ball',
      itemName: 'Emerald Comet',
    },
    accentHex: '#10B981',
  },
  {
    id: 'evt_sakura_festival',
    title: 'Lễ Hội Bóng Đá Sakura',
    periodLabel: 'Sự kiện đặc biệt',
    description: 'Hoàn thành 1 thử thách mỗi ngày (Daily) hoặc ghi đủ 10 bàn để nhận mặt sân Sakura Twilight & 2 hộp quà.',
    goalLabel: 'Tiến độ lễ hội',
    target: 10,
    getProgress: (save) => {
      const dailyDone = Object.values(save.dailyRecords ?? {}).filter((r) => r.completed).length;
      return (save.totalGoalsScored ?? 0) + dailyDone * 4;
    },
    rewardText: 'Sân Sakura Twilight + 2 Hộp quà + 300 Xu',
    reward: {
      points: 300,
      giftBoxes: 2,
      itemId: 'sakura_twilight',
      itemKind: 'pitch',
      itemName: 'Sakura Twilight',
    },
    accentHex: '#EC4899',
  },
  {
    id: 'evt_cyclone_cup',
    title: 'Vua Xạ Thủ Sân Cỏ',
    periodLabel: 'Sự kiện cao thủ',
    description: 'Đạt tổng 18 sao Campaign hoặc vô địch 1 Knockout Cup để rước CYCLONE #11.',
    goalLabel: 'Sao / Cúp',
    target: 18,
    getProgress: (save) =>
      countTotalCampaignStars(save) + (save.cupTrophies ?? 0) * 18,
    rewardText: 'Cầu thủ CYCLONE #11 + 400 Xu',
    reward: {
      points: 400,
      itemId: 'cyclone_event_11',
      itemKind: 'player',
      itemName: 'CYCLONE #11',
    },
    accentHex: '#14B8A6',
  },
];

export const GIFT_BOX_ITEM_POOL: Array<{
  itemId: string;
  itemKind: 'player' | 'ball' | 'pitch';
  itemName: string;
}> = [
  { itemId: 'plasma_curve_ball', itemKind: 'ball', itemName: 'Plasma Curve' },
  { itemId: 'dragon_core_ball', itemKind: 'ball', itemName: 'Dragon Core' },
  { itemId: 'emerald_comet_ball', itemKind: 'ball', itemName: 'Emerald Comet' },
  { itemId: 'nova_shop_10', itemKind: 'player', itemName: 'NOVA #10' },
  { itemId: 'solaris_event_9', itemKind: 'player', itemName: 'SOLARIS #9' },
  { itemId: 'cyclone_event_11', itemKind: 'player', itemName: 'CYCLONE #11' },
  { itemId: 'imperial_stadium', itemKind: 'pitch', itemName: 'Imperial Stadium' },
  { itemId: 'sakura_twilight', itemKind: 'pitch', itemName: 'Sakura Twilight' },
];

export function getTodayLocalDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function canClaimDailyCheckIn(save: SaveData): boolean {
  const today = getTodayLocalDateKey();
  return save.lastCheckInDate !== today;
}

export function countClaimableEvents(save: SaveData): number {
  const claimed = new Set(save.claimedEventIds ?? []);
  return GAME_EVENTS.filter(
    (evt) => !claimed.has(evt.id) && evt.getProgress(save) >= evt.target
  ).length;
}

export function createEmptyDailyMissions(
  dateKey = getTodayLocalDateKey()
): DailyMissionCounters {
  return {
    dateKey,
    shotsTaken: 0,
    goalsScored: 0,
    skillPlays: 0,
    matchesCleared: 0,
    shopActions: 0,
    claimedMissionIds: [],
    claimedMilestoneIds: [],
  };
}

export function normalizeDailyMissions(
  save: SaveData,
  todayKey = getTodayLocalDateKey()
): DailyMissionCounters {
  const raw = save.dailyMissions;
  if (!raw || raw.dateKey !== todayKey) {
    return createEmptyDailyMissions(todayKey);
  }
  return {
    dateKey: todayKey,
    shotsTaken: Math.max(0, raw.shotsTaken ?? 0),
    goalsScored: Math.max(0, raw.goalsScored ?? 0),
    skillPlays: Math.max(0, raw.skillPlays ?? 0),
    matchesCleared: Math.max(0, raw.matchesCleared ?? 0),
    shopActions: Math.max(0, raw.shopActions ?? 0),
    claimedMissionIds: Array.isArray(raw.claimedMissionIds)
      ? raw.claimedMissionIds
      : [],
    claimedMilestoneIds: Array.isArray(raw.claimedMilestoneIds)
      ? raw.claimedMilestoneIds
      : [],
    dailyCardRewardId: raw.dailyCardRewardId,
  };
}

export interface DailyMissionDef {
  id: string;
  title: string;
  description: string;
  unitLabel: string;
  target: number;
  activityPoints: number;
  getProgress: (counters: DailyMissionCounters, save: SaveData) => number;
  rewardText: string;
  reward: RewardBundle;
  accentHex: string;
}

export const DAILY_MISSIONS: DailyMissionDef[] = [
  {
    id: 'dm_shots_3',
    title: 'Khởi Động Sân Cỏ',
    description: 'Thực hiện 3 cú sút bóng ở bất kỳ chế độ chơi nào hôm nay.',
    unitLabel: 'cú sút',
    target: 3,
    activityPoints: 25,
    getProgress: (m) => m.shotsTaken,
    rewardText: '+120 Xu',
    reward: { points: 120 },
    accentHex: '#38BDF8',
  },
  {
    id: 'dm_goals_3',
    title: 'Sát Thủ Vòng Cấm',
    description: 'Ghi đủ 3 bàn thắng trong ngày để nhận Xu và Hộp quà.',
    unitLabel: 'bàn thắng',
    target: 3,
    activityPoints: 25,
    getProgress: (m) => m.goalsScored,
    rewardText: '+180 Xu + 1 Hộp quà',
    reward: { points: 180, giftBoxes: 1 },
    accentHex: '#10B981',
  },
  {
    id: 'dm_skill_2',
    title: 'Bậc Thầy Kỹ Thuật',
    description: 'Dùng sút xoáy Dip/Knuck, bật tường 1-2 hoặc sút trúng vòng thưởng 2 lần.',
    unitLabel: 'pha kỹ thuật',
    target: 2,
    activityPoints: 25,
    getProgress: (m) => m.skillPlays,
    rewardText: '+160 Xu',
    reward: { points: 160 },
    accentHex: '#F59E0B',
  },
  {
    id: 'dm_clear_1',
    title: 'Chinh Chiến Hôm Nay',
    description: 'Vượt 1 màn Challenge, Daily, Cup hoặc hoàn tất 1 trận 6v6 / Tsubasa.',
    unitLabel: 'trận / màn',
    target: 1,
    activityPoints: 25,
    getProgress: (m) => m.matchesCleared,
    rewardText: '+220 Xu',
    reward: { points: 220 },
    accentHex: '#A78BFA',
  },
  {
    id: 'dm_shop_checkin',
    title: 'Điểm Danh & Cửa Hàng',
    description: 'Điểm danh hôm nay hoặc mua / mở 1 vật phẩm trong Cửa Hàng.',
    unitLabel: 'hoạt động',
    target: 1,
    activityPoints: 25,
    getProgress: (m, save) =>
      m.shopActions + (save.lastCheckInDate === m.dateKey ? 1 : 0),
    rewardText: '+110 Xu',
    reward: { points: 110 },
    accentHex: '#FB7185',
  },
];

export const DAILY_SPOTLIGHT_PLAYER_POOL: string[] = [
  'fo4_14w_james',
  'fo4_15_neymar',
  'fo4_24ty_son',
  'fo4_cu_saka',
  'fo4_25ty_yamal',
  'fo4_16ec_bale',
  'fo4_21ty_lewa',
  'fo4_22ty_kdb',
  'fo4_icon_henry',
  'nova_shop_10',
  'solaris_event_9',
  'cyclone_event_11',
];

export function resolveDailySpotlightPlayerId(
  save: SaveData,
  todayKey = getTodayLocalDateKey()
): string {
  const m = normalizeDailyMissions(save, todayKey);
  if (m.dailyCardRewardId) return m.dailyCardRewardId;

  const daySeed = todayKey
    .split('-')
    .reduce((acc, part) => acc * 31 + (Number(part) || 0), 7);
  const owned = new Set(save.ownedItemIds ?? []);

  for (let offset = 0; offset < DAILY_SPOTLIGHT_PLAYER_POOL.length; offset++) {
    const idx = (daySeed + offset) % DAILY_SPOTLIGHT_PLAYER_POOL.length;
    const candidate = DAILY_SPOTLIGHT_PLAYER_POOL[idx];
    if (!owned.has(candidate)) {
      return candidate;
    }
  }
  return DAILY_SPOTLIGHT_PLAYER_POOL[daySeed % DAILY_SPOTLIGHT_PLAYER_POOL.length];
}

export function getDailyRewardCardDisplayName(playerId: string): string {
  const fo4 = getFo4PlayerById(playerId);
  if (fo4) return `${fo4.shortName} #${fo4.number} (${fo4.seasonCode})`;
  if (playerId === 'nova_shop_10') return 'NOVA #10';
  if (playerId === 'solaris_event_9') return 'SOLARIS #9';
  if (playerId === 'cyclone_event_11') return 'CYCLONE #11';
  return 'Thẻ Cầu Thủ';
}

export interface DailyActivityMilestoneDef {
  id: string;
  requiredPoints: number;
  title: string;
  rewardText: string;
  points: number;
  giftBoxes: number;
  awardsDailyPlayerCard?: boolean;
}

export const DAILY_ACTIVITY_MILESTONES: DailyActivityMilestoneDef[] = [
  {
    id: 'dm_milestone_50',
    requiredPoints: 50,
    title: 'Rương Năng Động 50',
    rewardText: '+200 Xu + 1 Hộp quà',
    points: 200,
    giftBoxes: 1,
  },
  {
    id: 'dm_milestone_100',
    requiredPoints: 100,
    title: 'Rương Thẻ Ngôi Sao 100',
    rewardText: '+250 Xu + Thẻ Cầu Thủ Ngôi Sao',
    points: 250,
    giftBoxes: 0,
    awardsDailyPlayerCard: true,
  },
];

export function getDailyActivityPoints(save: SaveData): number {
  const m = normalizeDailyMissions(save);
  const claimedSet = new Set(m.claimedMissionIds);
  const sum = DAILY_MISSIONS.reduce(
    (acc, def) => (claimedSet.has(def.id) ? acc + def.activityPoints : acc),
    0
  );
  return Math.min(100, sum);
}

export interface CareerQuestDef {
  id: string;
  categoryLabel: string;
  title: string;
  description: string;
  unitLabel: string;
  target: number;
  getProgress: (save: SaveData) => number;
  rewardPoints: number;
  rewardCardId: string;
  accentHex: string;
}

export const CAREER_QUESTS: CareerQuestDef[] = [
  {
    id: 'quest_rookie_striker',
    categoryLabel: 'Nhiệm vụ tân thủ',
    title: 'Tân Binh Săn Bàn',
    description: 'Ghi tổng cộng 5 bàn thắng ở bất kỳ chế độ chơi nào để chiêu mộ Torres 08E.',
    unitLabel: 'bàn thắng',
    target: 5,
    getProgress: (save) => save.totalGoalsScored ?? 0,
    rewardPoints: 250,
    rewardCardId: 'fo4_08e_torres',
    accentHex: '#F97316',
  },
  {
    id: 'quest_curve_artist',
    categoryLabel: 'Nhiệm vụ kỹ thuật',
    title: 'Nghệ Nhân Bẻ Cong',
    description: 'Tích lũy 6 pha bật tường 1-2 hoặc sút trúng vòng thưởng mục tiêu.',
    unitLabel: 'kỹ thuật',
    target: 6,
    getProgress: (save) => (save.totalWallPasses ?? 0) + (save.totalTargetsHit ?? 0),
    rewardPoints: 300,
    rewardCardId: 'fo4_17_modric',
    accentHex: '#38BDF8',
  },
  {
    id: 'quest_campaign_star',
    categoryLabel: 'Nhiệm vụ chiến dịch',
    title: 'Chinh Phục Chiến Dịch',
    description: 'Thu thập 15 sao ở chế độ Campaign để mở khóa thẻ Messi 10U.',
    unitLabel: 'sao',
    target: 15,
    getProgress: (save) => countTotalCampaignStars(save),
    rewardPoints: 380,
    rewardCardId: 'fo4_10u_messi',
    accentHex: '#60A5FA',
  },
  {
    id: 'quest_card_collector',
    categoryLabel: 'Nhiệm vụ bộ sưu tập',
    title: 'Nhà Sưu Tập Thẻ Giấy',
    description: 'Sở hữu ít nhất 4 trang bị hoặc thẻ cầu thủ trong kho để nhận Bellingham 24TY.',
    unitLabel: 'vật phẩm',
    target: 4,
    getProgress: (save) => save.ownedItemIds?.length ?? 0,
    rewardPoints: 350,
    rewardCardId: 'fo4_24ty_bellingham',
    accentHex: '#A78BFA',
  },
  {
    id: 'quest_legend_xi',
    categoryLabel: 'Nhiệm vụ huyền thoại',
    title: 'Huyền Thoại Sân Cỏ',
    description: 'Ghi đủ 25 bàn thắng hoặc giành 1 cúp Knockout để rước Zidane ICON.',
    unitLabel: 'bàn thắng',
    target: 25,
    getProgress: (save) =>
      Math.max(save.totalGoalsScored ?? 0, (save.cupTrophies ?? 0) * 25),
    rewardPoints: 600,
    rewardCardId: 'fo4_icon_zidane',
    accentHex: '#FACC15',
  },
];

export function countClaimableDailyMissions(save: SaveData): number {
  const m = normalizeDailyMissions(save);
  const claimedMissions = new Set(m.claimedMissionIds);
  const missionReady = DAILY_MISSIONS.filter(
    (def) => !claimedMissions.has(def.id) && def.getProgress(m, save) >= def.target
  ).length;

  const activityPts = getDailyActivityPoints(save);
  const claimedMilestones = new Set(m.claimedMilestoneIds);
  const milestoneReady = DAILY_ACTIVITY_MILESTONES.filter(
    (ms) => !claimedMilestones.has(ms.id) && activityPts >= ms.requiredPoints
  ).length;

  return missionReady + milestoneReady;
}

export function countClaimableCareerQuests(save: SaveData): number {
  const claimed = new Set(save.claimedQuestIds ?? []);
  return CAREER_QUESTS.filter(
    (q) => !claimed.has(q.id) && q.getProgress(save) >= q.target
  ).length;
}

export function countClaimableQuestsAndMissions(save: SaveData): number {
  return countClaimableDailyMissions(save) + countClaimableCareerQuests(save);
}
