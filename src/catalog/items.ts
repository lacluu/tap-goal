import {
  BallVersionDef,
  FullMatchBenchPlayer,
  FullMatchFormationId,
  FullMatchPlayerSlot,
  PitchThemeDef,
  PlayerVersionDef,
  SaveData,
  StadiumLightingId,
  StadiumLightingPresetDef,
  UnlockCondition,
  WeatherModeId,
} from '../types/game';
import { getFo4PlayerById, toFo4PlayerVersionDef } from './fo4Catalog';

export const DEFAULT_LIGHTING_LEVEL = 0.78;
export const DEFAULT_LIGHTING_PRESET_ID: StadiumLightingId = 'daylight';
export const DEFAULT_WEATHER_MODE_ID: WeatherModeId = 'dynamic';

export const STADIUM_LIGHTING_PRESETS: StadiumLightingPresetDef[] = [
  {
    id: 'daylight',
    name: 'Matchday Noon',
    subtitle: 'Crisp sunlit tabletop arena & clean shadows',
    swatchHex: '#CBD5E1',
    accentHex: '#FBBF24',
    skyHex: 0xcfd4dc,
    fogHex: 0xcfd4dc,
    fogNear: 34,
    fogFar: 74,
    hemiSkyHex: 0xf6f9ff,
    hemiGroundHex: 0x7b8375,
    hemiIntensity: 0.85,
    keyHex: 0xfff5e4,
    keyIntensity: 1.44,
    keyPos: [11.5, 19.5, 12.5],
    rimHex: 0xdbeafe,
    rimIntensity: 0.48,
    rimPos: [-12, 10, -14],
    envIntensity: 0.42,
    exposureBase: 0.56,
    floodlightIntensity: 0.25,
    floodlightHex: 0xfef9c3,
    lampEmissiveIntensity: 0.45,
  },
  {
    id: 'golden_hour',
    name: 'Golden Hour',
    subtitle: 'Warm low-angle dusk sun & long shadows',
    swatchHex: '#D99B66',
    accentHex: '#F97316',
    skyHex: 0xd8b499,
    fogHex: 0xd2a88c,
    fogNear: 28,
    fogFar: 64,
    hemiSkyHex: 0xffedd5,
    hemiGroundHex: 0x5c4a3e,
    hemiIntensity: 0.76,
    keyHex: 0xffb668,
    keyIntensity: 1.62,
    keyPos: [17.5, 9.8, 8.5],
    rimHex: 0x93c5fd,
    rimIntensity: 0.54,
    rimPos: [-14, 8, -11],
    envIntensity: 0.36,
    exposureBase: 0.54,
    floodlightIntensity: 1.8,
    floodlightHex: 0xfde68a,
    lampEmissiveIntensity: 1.25,
  },
  {
    id: 'floodlight_night',
    name: 'Night Floodlights',
    subtitle: 'Midnight arena under 4 glowing corner pylons',
    swatchHex: '#0F172A',
    accentHex: '#38BDF8',
    skyHex: 0x0d1526,
    fogHex: 0x0d1526,
    fogNear: 24,
    fogFar: 60,
    hemiSkyHex: 0x3b4d7a,
    hemiGroundHex: 0x162235,
    hemiIntensity: 0.56,
    keyHex: 0xe0f2fe,
    keyIntensity: 1.18,
    keyPos: [9.5, 21.0, 10.5],
    rimHex: 0x60a5fa,
    rimIntensity: 0.72,
    rimPos: [-12, 12, -14],
    envIntensity: 0.28,
    exposureBase: 0.6,
    floodlightIntensity: 5.4,
    floodlightHex: 0xfef3c7,
    lampEmissiveIntensity: 2.8,
  },
  {
    id: 'twilight_derby',
    name: 'Twilight Derby',
    subtitle: 'Deep indigo dusk with warm stadium lamps',
    swatchHex: '#2E1F47',
    accentHex: '#A78BFA',
    skyHex: 0x26203d,
    fogHex: 0x2b2345,
    fogNear: 25,
    fogFar: 62,
    hemiSkyHex: 0x6d5fa7,
    hemiGroundHex: 0x252036,
    hemiIntensity: 0.64,
    keyHex: 0xfdba74,
    keyIntensity: 1.28,
    keyPos: [14.5, 13.0, 11.5],
    rimHex: 0x818cf8,
    rimIntensity: 0.68,
    rimPos: [-12, 10, -14],
    envIntensity: 0.32,
    exposureBase: 0.58,
    floodlightIntensity: 4.0,
    floodlightHex: 0xfef08a,
    lampEmissiveIntensity: 2.2,
  },
  {
    id: 'overcast_studio',
    name: 'Soft Overcast',
    subtitle: 'Low-contrast matte sky, zero harsh glare',
    swatchHex: '#94A3B8',
    accentHex: '#E2E8F0',
    skyHex: 0xc2cbd6,
    fogHex: 0xc2cbd6,
    fogNear: 26,
    fogFar: 58,
    hemiSkyHex: 0xe2e8f0,
    hemiGroundHex: 0x6b7280,
    hemiIntensity: 1.04,
    keyHex: 0xf8fafc,
    keyIntensity: 0.92,
    keyPos: [7.5, 22.0, 9.0],
    rimHex: 0xcbd5e1,
    rimIntensity: 0.42,
    rimPos: [-10, 12, -12],
    envIntensity: 0.45,
    exposureBase: 0.55,
    floodlightIntensity: 0.5,
    floodlightHex: 0xf8fafc,
    lampEmissiveIntensity: 0.65,
  },
];

export const WEATHER_MODE_DEFS: Array<{
  id: WeatherModeId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'dynamic',
    label: 'Dynamic Gusts',
    shortLabel: 'Dynamic',
    description: 'Shifting wind gusts & weather spells that curve lofted shots mid-air',
  },
  {
    id: 'clear',
    label: 'Clear Skies',
    shortLabel: 'Clear',
    description: 'Calm air with zero wind deflection for pure puzzle lines',
  },
  {
    id: 'breezy',
    label: 'Gusty Crosswind',
    shortLabel: 'Windy',
    description: 'Steady swirling wind gusts that bend high chips mid-flight',
  },
  {
    id: 'rain',
    label: 'Rainy Pitch',
    shortLabel: 'Rain',
    description: 'Slanted rainfall, fast wet-turf skid & steady crosswind',
  },
  {
    id: 'storm',
    label: 'Thunderstorm',
    shortLabel: 'Storm',
    description: 'Heavy rain, strong curving wind gusts & distant lightning',
  },
];

export const PITCH_THEMES: PitchThemeDef[] = [
  {
    id: 'classic_turf',
    name: 'Classic Championship',
    subtitle: 'Matte emerald grass & royal blue frame',
    stripeDark: '#268E45',
    stripeLight: '#2E9F51',
    borderStart: '#1B5FCC',
    borderMid: '#216BE0',
    borderEnd: '#1752B2',
    lineColor: 'rgba(255, 255, 255, 0.92)',
    badgeColor: '#1B5FCC',
  },
  {
    id: 'midnight_emerald',
    name: 'Night Stadium',
    subtitle: 'Deep evening turf & dark obsidian trim',
    stripeDark: '#164A36',
    stripeLight: '#1C5B43',
    borderStart: '#151D2B',
    borderMid: '#1C2638',
    borderEnd: '#101722',
    lineColor: 'rgba(241, 245, 249, 0.90)',
    badgeColor: '#151D2B',
  },
  {
    id: 'futsal_blue',
    name: 'Pro Futsal Court',
    subtitle: 'Indoor tournament blue with warm amber edge',
    stripeDark: '#1C4B82',
    stripeLight: '#235998',
    borderStart: '#92400E',
    borderMid: '#B45309',
    borderEnd: '#78350F',
    lineColor: 'rgba(255, 255, 255, 0.92)',
    badgeColor: '#92400E',
  },
  {
    id: 'vintage_felt',
    name: 'Heritage Tabletop',
    subtitle: 'Warm olive tabletop felt & kraft wood trim',
    stripeDark: '#3A5832',
    stripeLight: '#44673B',
    borderStart: '#6F5037',
    borderMid: '#815E41',
    borderEnd: '#5D422C',
    lineColor: 'rgba(254, 249, 239, 0.88)',
    badgeColor: '#6F5037',
  },
  {
    id: 'crimson_derby',
    name: 'Derby Clover',
    subtitle: 'Rich clover turf with deep ruby border',
    stripeDark: '#1E5B37',
    stripeLight: '#266C42',
    borderStart: '#881337',
    borderMid: '#9F1239',
    borderEnd: '#6B0F2B',
    lineColor: 'rgba(255, 255, 255, 0.90)',
    badgeColor: '#881337',
  },
  {
    id: 'tactical_slate',
    name: 'Tactical Slate',
    subtitle: 'Low-glare charcoal pitch & teal border',
    stripeDark: '#1F2937',
    stripeLight: '#283548',
    borderStart: '#065F46',
    borderMid: '#047857',
    borderEnd: '#064E3B',
    lineColor: 'rgba(226, 232, 240, 0.90)',
    badgeColor: '#065F46',
  },
  {
    id: 'royal_champion_turf',
    name: 'Champions Velvet',
    subtitle: 'Prestige diamond-cut turf unlocked by winning the Knockout Cup',
    stripeDark: '#0F4C3A',
    stripeLight: '#14634C',
    borderStart: '#B45309',
    borderMid: '#D97706',
    borderEnd: '#92400E',
    lineColor: 'rgba(254, 243, 199, 0.95)',
    badgeColor: '#B45309',
    unlock: {
      type: 'cup',
      value: 1,
      label: 'Win 1 Knockout Cup',
    },
  },
  {
    id: 'imperial_stadium',
    name: 'Imperial Stadium',
    subtitle: 'Mặt sân hoàng gia viền vàng ánh kim độc quyền cửa hàng',
    stripeDark: '#134E4A',
    stripeLight: '#0F766E',
    borderStart: '#854D0E',
    borderMid: '#CA8A04',
    borderEnd: '#713F12',
    lineColor: 'rgba(254, 249, 195, 0.94)',
    badgeColor: '#CA8A04',
    unlock: {
      type: 'shop',
      value: 450,
      label: 'Cửa hàng · 450 Xu',
    },
  },
  {
    id: 'sakura_twilight',
    name: 'Sakura Twilight',
    subtitle: 'Sân đấu đêm Nhật Bản viền hồng anh đào sự kiện',
    stripeDark: '#1E3A5F',
    stripeLight: '#264975',
    borderStart: '#9D174D',
    borderMid: '#DB2777',
    borderEnd: '#831843',
    lineColor: 'rgba(253, 242, 248, 0.92)',
    badgeColor: '#DB2777',
    unlock: {
      type: 'event',
      value: 1,
      label: 'Sự kiện · Chuỗi Bàn Thắng',
    },
  },
];

export const PLAYER_VERSIONS: PlayerVersionDef[] = [
  {
    id: 'classic_home',
    name: 'KAZE',
    number: 10,
    versionLabel: 'V1 · Classic Home',
    teamLabel: 'STRIKER CLUB',
    primaryColor: '#1E40AF',
    secondaryColor: '#1D4ED8',
    accentColor: '#93C5FD',
    badgeText: 'PS',
    pattern: 'classic',
  },
  {
    id: 'ivory_starter',
    name: 'ROMENY',
    number: 7,
    versionLabel: 'V2 · Starter Ivory',
    teamLabel: 'STARTER EDITION',
    primaryColor: '#F8FAFC',
    secondaryColor: '#E2E8F0',
    accentColor: '#1E293B',
    textColor: '#1E293B',
    badgeText: 'SK',
    pattern: 'collar_accent',
  },
  {
    id: 'crimson_pro',
    name: 'VALEN',
    number: 9,
    versionLabel: 'V3 · Crimson Pro',
    teamLabel: 'UNITED XI',
    primaryColor: '#DC2626',
    secondaryColor: '#991B1B',
    accentColor: '#FDE047',
    badgeText: 'UT',
    pattern: 'sash',
  },
  {
    id: 'midnight_stealth',
    name: 'HAKIM',
    number: 11,
    versionLabel: 'V4 · Midnight Away',
    teamLabel: 'NIGHT OPS',
    primaryColor: '#0F172A',
    secondaryColor: '#1E293B',
    accentColor: '#38BDF8',
    badgeText: 'NO',
    pattern: 'stripes',
  },
  {
    id: 'emerald_retro',
    name: 'SANTOS',
    number: 8,
    versionLabel: 'V5 · Emerald Retro',
    teamLabel: 'HERITAGE FC',
    primaryColor: '#047857',
    secondaryColor: '#064E3B',
    accentColor: '#FDE68A',
    badgeText: 'HR',
    pattern: 'hoops',
  },
  {
    id: 'golden_champ',
    name: 'AURELIO',
    number: 10,
    versionLabel: 'V6 · Gold Edition',
    teamLabel: 'CHAMPIONS',
    primaryColor: '#D97706',
    secondaryColor: '#92400E',
    accentColor: '#FEF08A',
    badgeText: 'CH',
    pattern: 'chevron',
  },
  {
    id: 'cobalt_maestro',
    name: 'ZIDANE',
    number: 5,
    versionLabel: 'V7 · Prestige Royal',
    teamLabel: 'GALACTIC XI',
    primaryColor: '#1D4ED8',
    secondaryColor: '#1E1B4B',
    accentColor: '#FACC15',
    badgeText: 'GX',
    pattern: 'sash',
    unlock: {
      type: 'stars',
      value: 15,
      label: 'Earn 15 Campaign Stars',
    },
  },
  {
    id: 'jade_phantom',
    name: 'KAITO',
    number: 14,
    versionLabel: 'V8 · Prestige Jade',
    teamLabel: 'PHANTOM 1-2',
    primaryColor: '#0D9488',
    secondaryColor: '#134E4A',
    accentColor: '#A7F3D0',
    badgeText: 'PH',
    pattern: 'stripes',
    unlock: {
      type: 'daily_streak',
      value: 1,
      label: 'Complete 1 Daily Challenge',
    },
  },
  {
    id: 'obsidian_crown',
    name: 'CORONA',
    number: 99,
    versionLabel: 'V9 · Cup Crown',
    teamLabel: 'CUP WINNERS',
    primaryColor: '#18181B',
    secondaryColor: '#451A03',
    accentColor: '#FBBF24',
    badgeText: 'CW',
    pattern: 'chevron',
    unlock: {
      type: 'cup',
      value: 1,
      label: 'Win 1 Knockout Cup',
    },
  },
  {
    id: 'nova_shop_10',
    name: 'NOVA',
    number: 10,
    versionLabel: 'V10 · Shop Edition',
    teamLabel: 'SKY BLUE FC',
    primaryColor: '#0284C7',
    secondaryColor: '#0C4A6E',
    accentColor: '#38BDF8',
    badgeText: 'NV',
    pattern: 'sash',
    unlock: {
      type: 'shop',
      value: 400,
      label: 'Cửa hàng · 400 Xu',
    },
  },
  {
    id: 'solaris_event_9',
    name: 'SOLARIS',
    number: 9,
    versionLabel: 'V11 · Event Striker',
    teamLabel: 'BLAZE XI',
    primaryColor: '#EA580C',
    secondaryColor: '#7C2D12',
    accentColor: '#FDE047',
    badgeText: 'SL',
    pattern: 'chevron',
    unlock: {
      type: 'event',
      value: 1,
      label: 'Sự kiện · Thử Thách Sút Xoáy',
    },
  },
  {
    id: 'phantom_checkin_7',
    name: 'PHANTOM',
    number: 7,
    versionLabel: 'V12 · Check-in Legend',
    teamLabel: 'SEVEN STAR',
    primaryColor: '#4C1D95',
    secondaryColor: '#1E1B4B',
    accentColor: '#F59E0B',
    badgeText: 'P7',
    pattern: 'stripes',
    unlock: {
      type: 'checkin',
      value: 7,
      label: 'Điểm danh · Ngày 7',
    },
  },
  {
    id: 'cyclone_event_11',
    name: 'CYCLONE',
    number: 11,
    versionLabel: 'V13 · Cyber Storm',
    teamLabel: 'STORM CLUB',
    primaryColor: '#0F766E',
    secondaryColor: '#042F2E',
    accentColor: '#2DD4BF',
    badgeText: 'CY',
    pattern: 'hoops',
    unlock: {
      type: 'event',
      value: 1,
      label: 'Sự kiện · Vua Xạ Thủ',
    },
  },
];

export const BALL_VERSIONS: BallVersionDef[] = [
  {
    id: 'classic_pentagon',
    name: 'Classic Tabletop',
    versionLabel: 'V1 · Classic',
    description: 'Traditional black-and-white pentagon tabletop match ball.',
    pattern: 'classic',
    primaryHex: '#F8FAFC',
    secondaryHex: '#1E242B',
    roughness: 0.4,
    metalness: 0.05,
  },
  {
    id: 'origami_paper',
    name: 'Origami Crease',
    versionLabel: 'V2 · Paper Craft',
    description: 'Hand-folded warm ivory cardstock polyhedron with ink seam folds.',
    pattern: 'origami',
    primaryHex: '#F5F0E3',
    secondaryHex: '#475569',
    roughness: 0.78,
    metalness: 0.02,
  },
  {
    id: 'match_pro',
    name: 'Match Pro Cup',
    versionLabel: 'V3 · Tournament',
    description: 'High-contrast white, royal blue & crimson speed panel ball.',
    pattern: 'match_pro',
    primaryHex: '#FFFFFF',
    secondaryHex: '#2563EB',
    roughness: 0.32,
    metalness: 0.08,
  },
  {
    id: 'crimson_velvet',
    name: 'Crimson Striker',
    versionLabel: 'V4 · Club Edition',
    description: 'Deep ruby red tabletop sphere with crisp gold geometric lines.',
    pattern: 'crimson',
    primaryHex: '#B91C1C',
    secondaryHex: '#FACC15',
    roughness: 0.46,
    metalness: 0.1,
  },
  {
    id: 'gold_trophy',
    name: 'Championship Gold',
    versionLabel: 'V5 · Trophy Foil',
    description: 'Metallic championship gold finish with obsidian contrast panels.',
    pattern: 'gold',
    primaryHex: '#F59E0B',
    secondaryHex: '#111827',
    roughness: 0.26,
    metalness: 0.48,
  },
  {
    id: 'starlight_pro',
    name: 'Starlight Knuckle',
    versionLabel: 'V6 · Star Milestone',
    description: 'Electric cyan pro sphere unlocked at 30 Campaign Stars.',
    pattern: 'match_pro',
    primaryHex: '#E0F2FE',
    secondaryHex: '#0284C7',
    roughness: 0.28,
    metalness: 0.22,
    unlock: {
      type: 'stars',
      value: 30,
      label: 'Earn 30 Campaign Stars',
    },
  },
  {
    id: 'royal_obsidian',
    name: 'Royal Crown Ball',
    versionLabel: 'V7 · Cup Champion',
    description: 'Deep obsidian & metallic gold match ball awarded to Cup Champions.',
    pattern: 'gold',
    primaryHex: '#1E293B',
    secondaryHex: '#FBBF24',
    roughness: 0.24,
    metalness: 0.56,
    unlock: {
      type: 'cup',
      value: 1,
      label: 'Win 1 Knockout Cup',
    },
  },
  {
    id: 'plasma_curve_ball',
    name: 'Plasma Curve',
    versionLabel: 'V8 · Shop Edition',
    description: 'Quả bóng xanh dương điện tử độ tương phản cao từ cửa hàng.',
    pattern: 'match_pro',
    primaryHex: '#0F172A',
    secondaryHex: '#38BDF8',
    roughness: 0.25,
    metalness: 0.35,
    unlock: {
      type: 'shop',
      value: 320,
      label: 'Cửa hàng · 320 Xu',
    },
  },
  {
    id: 'meteor_gold_ball',
    name: 'Meteor Gold',
    versionLabel: 'V9 · Check-in Day 5',
    description: 'Quả bóng sao băng vàng đồng tặng riêng cho người điểm danh 5 ngày.',
    pattern: 'gold',
    primaryHex: '#FEF08A',
    secondaryHex: '#B45309',
    roughness: 0.22,
    metalness: 0.58,
    unlock: {
      type: 'checkin',
      value: 5,
      label: 'Điểm danh · Ngày 5',
    },
  },
  {
    id: 'dragon_core_ball',
    name: 'Dragon Core',
    versionLabel: 'V10 · Event Exclusive',
    description: 'Quả bóng rồng lửa đỏ thẫm — phần thưởng hoàn thành sự kiện ghi bàn.',
    pattern: 'crimson',
    primaryHex: '#7F1D1D',
    secondaryHex: '#FB923C',
    roughness: 0.3,
    metalness: 0.32,
    unlock: {
      type: 'event',
      value: 1,
      label: 'Sự kiện · Khởi Động Mùa Giải',
    },
  },
  {
    id: 'emerald_comet_ball',
    name: 'Emerald Comet',
    versionLabel: 'V11 · Event Exclusive',
    description: 'Quả bóng sao chổi ngọc lục bảo từ sự kiện phối hợp 1-2.',
    pattern: 'origami',
    primaryHex: '#D1FAE5',
    secondaryHex: '#059669',
    roughness: 0.38,
    metalness: 0.2,
    unlock: {
      type: 'event',
      value: 1,
      label: 'Sự kiện · Phối Hợp Tiki-Taka',
    },
  },
];

export const CUP_BRACKET_ROUNDS: Array<{
  roundName: string;
  opponentName: string;
  opponentColor: string;
  difficulty: number;
  keeperName: string;
}> = [
  {
    roundName: 'Round of 16',
    opponentName: 'Emerald City',
    opponentColor: '#10B981',
    difficulty: 1,
    keeperName: 'LUKAS',
  },
  {
    roundName: 'Quarter-Final',
    opponentName: 'Crimson United',
    opponentColor: '#EF4444',
    difficulty: 2,
    keeperName: 'DE GEA',
  },
  {
    roundName: 'Semi-Final',
    opponentName: 'Midnight Stealth',
    opponentColor: '#38BDF8',
    difficulty: 3,
    keeperName: 'COURTOIS',
  },
  {
    roundName: 'Grand Final',
    opponentName: 'Aurelio XI',
    opponentColor: '#F59E0B',
    difficulty: 4,
    keeperName: 'BUFFON',
  },
];

export function countTotalCampaignStars(save: SaveData): number {
  return Object.values(save.levels).reduce((acc, l) => acc + (l?.stars ?? 0), 0);
}

export function isUnlockSatisfied(
  unlock: UnlockCondition | undefined,
  save: SaveData,
  itemId?: string
): boolean {
  if (itemId && Array.isArray(save.ownedItemIds) && save.ownedItemIds.includes(itemId)) {
    return true;
  }
  if (!unlock) return true;
  if (unlock.type === 'stars') {
    return countTotalCampaignStars(save) >= unlock.value;
  }
  if (unlock.type === 'cup') {
    return (save.cupTrophies ?? 0) >= unlock.value;
  }
  if (unlock.type === 'daily_streak') {
    const completedCount = Object.values(save.dailyRecords ?? {}).filter(
      (r) => r.completed
    ).length;
    return Math.max(save.dailyStreak ?? 0, completedCount) >= unlock.value;
  }
  if (unlock.type === 'shop' || unlock.type === 'event' || unlock.type === 'checkin') {
    return Boolean(itemId && save.ownedItemIds?.includes(itemId));
  }
  return true;
}

export function getPlayerVersion(id?: string): PlayerVersionDef {
  const original = PLAYER_VERSIONS.find((p) => p.id === id);
  if (original) return original;
  const fo4 = getFo4PlayerById(id);
  if (fo4) return toFo4PlayerVersionDef(fo4);
  return PLAYER_VERSIONS[0];
}

export function getBallVersion(id?: string): BallVersionDef {
  return BALL_VERSIONS.find((b) => b.id === id) ?? BALL_VERSIONS[0];
}

export function getPitchTheme(id?: string): PitchThemeDef {
  return PITCH_THEMES.find((p) => p.id === id) ?? PITCH_THEMES[0];
}

export function getStadiumLightingPreset(
  id?: string
): StadiumLightingPresetDef {
  return (
    STADIUM_LIGHTING_PRESETS.find((l) => l.id === id) ??
    STADIUM_LIGHTING_PRESETS[0]
  );
}

export const FULL_MATCH_HALF_SECONDS = 180; // 3 minutes per half
export const FULL_MATCH_TURN_SECONDS = 15;  // 15 seconds per kick
export const FULL_MATCH_MAX_PAUSES = 5;     // 5 tactical pauses per team

export interface FormationSlotTemplate {
  role: 'gk' | 'def' | 'mid' | 'fwd';
  baseX: number;
  baseZ: number; // Team 1 local coords (+Z = own goal side, 0 = center line)
}

export const FULL_MATCH_FORMATIONS: Array<{
  id: FullMatchFormationId;
  name: string;
  shapeLabel: string;
  description: string;
  slots: FormationSlotTemplate[];
}> = [
  {
    id: 'balanced',
    name: 'Balanced',
    shapeLabel: '1-2-2-1',
    description: 'Two defenders, wide wingers, and a central kickoff striker.',
    slots: [
      { role: 'gk', baseX: 0, baseZ: 18.4 },
      { role: 'def', baseX: -5.0, baseZ: 11.6 },
      { role: 'def', baseX: 5.0, baseZ: 11.6 },
      { role: 'mid', baseX: -6.4, baseZ: 6.15 },
      { role: 'mid', baseX: 6.4, baseZ: 6.15 },
      { role: 'fwd', baseX: 0, baseZ: 2.0 },
    ],
  },
  {
    id: 'attack_press',
    name: 'High Press',
    shapeLabel: '1-1-2-2',
    description: 'Pushes two strikers to the center line for aggressive pressing.',
    slots: [
      { role: 'gk', baseX: 0, baseZ: 18.25 },
      { role: 'def', baseX: 0, baseZ: 11.1 },
      { role: 'mid', baseX: -7.0, baseZ: 5.3 },
      { role: 'mid', baseX: 7.0, baseZ: 5.3 },
      { role: 'fwd', baseX: -3.65, baseZ: 2.1 },
      { role: 'fwd', baseX: 3.65, baseZ: 2.1 },
    ],
  },
  {
    id: 'deep_block',
    name: 'Fortress',
    shapeLabel: '1-3-1-1',
    description: 'Three-card back wall shielding the goal with a quick counter outlet.',
    slots: [
      { role: 'gk', baseX: 0, baseZ: 18.5 },
      { role: 'def', baseX: -6.15, baseZ: 12.7 },
      { role: 'def', baseX: 0, baseZ: 13.35 },
      { role: 'def', baseX: 6.15, baseZ: 12.7 },
      { role: 'mid', baseX: 0, baseZ: 7.25 },
      { role: 'fwd', baseX: 0, baseZ: 2.25 },
    ],
  },
  {
    id: 'diamond',
    name: 'Diamond',
    shapeLabel: '1-2-1-2',
    description: 'Central playmaker linking two wide forwards into the corners.',
    slots: [
      { role: 'gk', baseX: 0, baseZ: 18.4 },
      { role: 'def', baseX: -4.6, baseZ: 12.0 },
      { role: 'def', baseX: 4.6, baseZ: 12.0 },
      { role: 'mid', baseX: 0, baseZ: 6.8 },
      { role: 'fwd', baseX: -5.25, baseZ: 2.45 },
      { role: 'fwd', baseX: 5.25, baseZ: 2.45 },
    ],
  },
];

export function getFullMatchFormation(id: FullMatchFormationId) {
  return (
    FULL_MATCH_FORMATIONS.find((f) => f.id === id) ?? FULL_MATCH_FORMATIONS[0]
  );
}

export function buildFullMatchSquad(
  team: 'p1' | 'p2',
  formationId: FullMatchFormationId = 'balanced'
): {
  starters: FullMatchPlayerSlot[];
  bench: FullMatchBenchPlayer[];
} {
  const formation = getFullMatchFormation(formationId);
  const mirror = team === 'p1' ? 1 : -1;
  const angleDeg = team === 'p1' ? 0 : 180;

  const names =
    team === 'p1'
      ? ['COURTOIS', 'SALIBA', 'DIAS', 'SAKA', 'BELLINGHAM', 'KAZE']
      : ['DONNA', 'RUDIGER', 'BASTONI', 'VINICIUS', 'VALVERDE', 'VALEN'];
  const numbers =
    team === 'p1' ? [1, 2, 4, 7, 5, 10] : [1, 3, 6, 11, 8, 9];

  const starters: FullMatchPlayerSlot[] = formation.slots.map((slot, idx) => {
    const bx = Number((slot.baseX * mirror).toFixed(2));
    const bz = Number((slot.baseZ * mirror).toFixed(2));
    return {
      id: `${team}_p${idx}`,
      name: names[idx],
      number: numbers[idx],
      role: slot.role,
      baseX: bx,
      baseZ: bz,
      x: bx,
      z: bz,
      angleDeg,
    };
  });

  const bench: FullMatchBenchPlayer[] =
    team === 'p1'
      ? [
          { id: 'p1_sub1', name: 'KAITO', number: 14, role: 'mid', traitLabel: 'Playmaker' },
          { id: 'p1_sub2', name: 'ZIDANE', number: 21, role: 'fwd', traitLabel: 'Finisher' },
          { id: 'p1_sub3', name: 'HAKIM', number: 19, role: 'def', traitLabel: 'Sweeper' },
        ]
      : [
          { id: 'p2_sub1', name: 'SANTOS', number: 16, role: 'mid', traitLabel: 'Engine' },
          { id: 'p2_sub2', name: 'AURELIO', number: 20, role: 'fwd', traitLabel: 'Poacher' },
          { id: 'p2_sub3', name: 'ROMENY', number: 15, role: 'def', traitLabel: 'Stopper' },
        ];

  return { starters, bench };
}
