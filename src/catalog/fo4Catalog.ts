import { JerseyPattern, PlayerVersionDef } from '../types/game';

export type Fo4SeasonCode =
  | '08E'
  | '09'
  | '10U'
  | '11'
  | '12'
  | '13'
  | '14W'
  | '15'
  | '16EC'
  | '17'
  | 'TB'
  | 'TT'
  | 'LH'
  | '21TY'
  | '22TY'
  | 'BTB'
  | 'LN'
  | '23TY'
  | '24TY'
  | 'CU'
  | '25TY'
  | 'ICON'
  | 'ICON_TM';

export type Fo4EraId = 'all' | '2008_2013' | '2014_2019' | '2020_2025' | 'legend';

export interface Fo4SeasonDef {
  code: Fo4SeasonCode;
  shortBadge: string;
  label: string;
  year: number;
  era: Exclude<Fo4EraId, 'all'>;
  description: string;
  /** Phong cách thẻ giấy gấp theo từng season FO4 / FC Online */
  cardBg: string;
  cardBgEnd: string;
  borderHex: string;
  accentHex: string;
  textHex: string;
  badgeBg: string;
  badgeText: string;
  foilHex: string;
  pattern: JerseyPattern;
}

export interface Fo4LeagueDef {
  id: string;
  name: string;
  country: string;
  shortCode: string;
}

export interface Fo4ClubDef {
  id: string;
  name: string;
  shortName: string;
  leagueId: string;
  primaryHex: string;
  accentHex: string;
}

export interface Fo4PlayerDef {
  id: string;
  name: string;
  shortName: string;
  number: number;
  position: 'GK' | 'CB' | 'LB' | 'RB' | 'CDM' | 'CM' | 'CAM' | 'LM' | 'RM' | 'LW' | 'RW' | 'CF' | 'ST';
  ovr: number;
  seasonCode: Fo4SeasonCode;
  year: number;
  leagueId: string;
  clubId: string;
  price: number;
  note: string;
  featured?: boolean;
}

export const FO4_ERAS: Array<{ id: Fo4EraId; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: '2008_2013', label: '2008–2013' },
  { id: '2014_2019', label: '2014–2019' },
  { id: '2020_2025', label: '2020–2025' },
  { id: 'legend', label: 'ICON' },
];

export const FO4_SEASONS: Fo4SeasonDef[] = [
  {
    code: '08E',
    shortBadge: '08E',
    label: '08 Euro Best',
    year: 2008,
    era: '2008_2013',
    description: 'Ngôi sao tỏa sáng tại EURO 2008 & mùa giải 2007/08.',
    cardBg: '#7C1D24',
    cardBgEnd: '#2F0B10',
    borderHex: '#F2C97D',
    accentHex: '#FDE68A',
    textHex: '#FFF8E7',
    badgeBg: '#E6B34B',
    badgeText: '#1F1305',
    foilHex: 'rgba(253, 224, 71, 0.25)',
    pattern: 'classic',
  },
  {
    code: '09',
    shortBadge: '09',
    label: 'Season 2009',
    year: 2009,
    era: '2008_2013',
    description: 'Mùa giải 2008/09 — kỷ nguyên tiki-taka và Serie A.',
    cardBg: '#374151',
    cardBgEnd: '#111827',
    borderHex: '#93C5FD',
    accentHex: '#60A5FA',
    textHex: '#F8FAFC',
    badgeBg: '#2563EB',
    badgeText: '#FFFFFF',
    foilHex: 'rgba(96, 165, 250, 0.22)',
    pattern: 'collar_accent',
  },
  {
    code: '10U',
    shortBadge: '10U',
    label: '10 UCL Best',
    year: 2010,
    era: '2008_2013',
    description: 'Những gương mặt xuất sắc nhất Champions League 2009/10.',
    cardBg: '#172554',
    cardBgEnd: '#090F26',
    borderHex: '#60A5FA',
    accentHex: '#DBEAFE',
    textHex: '#FFFFFF',
    badgeBg: '#38BDF8',
    badgeText: '#082F49',
    foilHex: 'rgba(125, 211, 252, 0.28)',
    pattern: 'sash',
  },
  {
    code: '11',
    shortBadge: '11',
    label: 'Season 2011',
    year: 2011,
    era: '2008_2013',
    description: 'Mùa giải 2010/11 đỉnh cao của Barcelona, MU & Real.',
    cardBg: '#1E3A5F',
    cardBgEnd: '#0B1626',
    borderHex: '#CBD5E1',
    accentHex: '#93C5FD',
    textHex: '#F1F5F9',
    badgeBg: '#E2E8F0',
    badgeText: '#0F172A',
    foilHex: 'rgba(226, 232, 240, 0.2)',
    pattern: 'stripes',
  },
  {
    code: '12',
    shortBadge: '12',
    label: 'Season 2012',
    year: 2012,
    era: '2008_2013',
    description: 'Dấu ấn 2012: Chelsea vô địch C1, kỷ lục 91 bàn thắng.',
    cardBg: '#1E293B',
    cardBgEnd: '#0A0F1A',
    borderHex: '#38BDF8',
    accentHex: '#FCD34D',
    textHex: '#F8FAFC',
    badgeBg: '#0EA5E9',
    badgeText: '#082F49',
    foilHex: 'rgba(56, 189, 248, 0.2)',
    pattern: 'chevron',
  },
  {
    code: '13',
    shortBadge: '13',
    label: 'Season 2013',
    year: 2013,
    era: '2008_2013',
    description: 'Mùa giải 2012/13 cú ăn ba lịch sử của Bayern Munich.',
    cardBg: '#4C1D24',
    cardBgEnd: '#190A0D',
    borderHex: '#FCA5A5',
    accentHex: '#FDE047',
    textHex: '#FFF5F5',
    badgeBg: '#DC2626',
    badgeText: '#FFFFFF',
    foilHex: 'rgba(248, 113, 113, 0.22)',
    pattern: 'hoops',
  },
  {
    code: '14W',
    shortBadge: '14W',
    label: '14 World Cup',
    year: 2014,
    era: '2014_2019',
    description: 'Mùa thẻ World Cup 2014 Brazil huyền thoại.',
    cardBg: '#065F46',
    cardBgEnd: '#022C22',
    borderHex: '#FACC15',
    accentHex: '#FDE047',
    textHex: '#FEFCE8',
    badgeBg: '#FACC15',
    badgeText: '#064E3B',
    foilHex: 'rgba(250, 204, 21, 0.28)',
    pattern: 'sash',
  },
  {
    code: '15',
    shortBadge: '15',
    label: 'Season 2015',
    year: 2015,
    era: '2014_2019',
    description: 'Bộ ba MSN bùng nổ tại Champions League 2014/15.',
    cardBg: '#312E81',
    cardBgEnd: '#11102D',
    borderHex: '#A5B4FC',
    accentHex: '#FDE68A',
    textHex: '#FFFFFF',
    badgeBg: '#6366F1',
    badgeText: '#FFFFFF',
    foilHex: 'rgba(165, 180, 252, 0.22)',
    pattern: 'stripes',
  },
  {
    code: '16EC',
    shortBadge: '16EC',
    label: '16 Euro Champs',
    year: 2016,
    era: '2014_2019',
    description: 'Khoảnh khắc rực rỡ tại EURO 2016 Pháp.',
    cardBg: '#1D4ED8',
    cardBgEnd: '#0F172A',
    borderHex: '#F472B6',
    accentHex: '#93C5FD',
    textHex: '#FFFFFF',
    badgeBg: '#EC4899',
    badgeText: '#FFFFFF',
    foilHex: 'rgba(244, 114, 182, 0.25)',
    pattern: 'chevron',
  },
  {
    code: '17',
    shortBadge: '17',
    label: 'Season 2017',
    year: 2017,
    era: '2014_2019',
    description: 'Giai đoạn Real Madrid bảo vệ ngôi vương châu Âu.',
    cardBg: '#27272A',
    cardBgEnd: '#09090B',
    borderHex: '#E4E4E7',
    accentHex: '#F59E0B',
    textHex: '#FAFAFA',
    badgeBg: '#F4F4F5',
    badgeText: '#18181B',
    foilHex: 'rgba(244, 244, 245, 0.18)',
    pattern: 'classic',
  },
  {
    code: 'TB',
    shortBadge: 'TB',
    label: 'Tournament Best',
    year: 2018,
    era: '2014_2019',
    description: 'Đội hình xuất sắc nhất các giải đấu lớn 2017/18.',
    cardBg: '#3F3F46',
    cardBgEnd: '#18181B',
    borderHex: '#D97706',
    accentHex: '#FBBF24',
    textHex: '#FFFBEB',
    badgeBg: '#F59E0B',
    badgeText: '#1C1917',
    foilHex: 'rgba(245, 158, 11, 0.25)',
    pattern: 'collar_accent',
  },
  {
    code: 'TT',
    shortBadge: 'TT',
    label: 'Top Transfer',
    year: 2019,
    era: '2014_2019',
    description: 'Những thương vụ chuyển nhượng bom tấn lịch sử bóng đá.',
    cardBg: '#4C1D95',
    cardBgEnd: '#1E0A3D',
    borderHex: '#C084FC',
    accentHex: '#F0ABFC',
    textHex: '#FAF5FF',
    badgeBg: '#A855F7',
    badgeText: '#FFFFFF',
    foilHex: 'rgba(192, 132, 252, 0.26)',
    pattern: 'sash',
  },
  {
    code: 'LH',
    shortBadge: 'LH',
    label: 'Loyal Heroes',
    year: 2020,
    era: '2020_2025',
    description: 'Những người hùng trung thành gắn bó biểu tượng CLB/ĐTQG.',
    cardBg: '#134E4A',
    cardBgEnd: '#042F2E',
    borderHex: '#2DD4BF',
    accentHex: '#99F6E4',
    textHex: '#F0FDFA',
    badgeBg: '#14B8A6',
    badgeText: '#042F2E',
    foilHex: 'rgba(45, 212, 191, 0.24)',
    pattern: 'chevron',
  },
  {
    code: '21TY',
    shortBadge: '21TY',
    label: '21 Team of the Year',
    year: 2021,
    era: '2020_2025',
    description: 'Đội hình tiêu biểu thế giới FIFA Online 4 năm 2021.',
    cardBg: '#1E3A8A',
    cardBgEnd: '#0A1330',
    borderHex: '#FACC15',
    accentHex: '#FDE047',
    textHex: '#FEF9C3',
    badgeBg: '#EAB308',
    badgeText: '#172554',
    foilHex: 'rgba(250, 204, 21, 0.34)',
    pattern: 'stripes',
  },
  {
    code: '22TY',
    shortBadge: '22TY',
    label: '22 Team of the Year',
    year: 2022,
    era: '2020_2025',
    description: 'Đội hình tiêu biểu năm 2022 với viền vàng ánh kim xanh đậm.',
    cardBg: '#0C4A6E',
    cardBgEnd: '#051C2C',
    borderHex: '#FDE047',
    accentHex: '#7DD3FC',
    textHex: '#FFFFFF',
    badgeBg: '#FACC15',
    badgeText: '#082F49',
    foilHex: 'rgba(253, 224, 71, 0.32)',
    pattern: 'sash',
  },
  {
    code: 'BTB',
    shortBadge: 'BTB',
    label: 'Back to the Best',
    year: 2022,
    era: '2020_2025',
    description: 'Tái hiện thời kỳ phong độ đỉnh cao của các siêu sao.',
    cardBg: '#7C2D12',
    cardBgEnd: '#2B0D06',
    borderHex: '#FB923C',
    accentHex: '#FED7AA',
    textHex: '#FFF7ED',
    badgeBg: '#F97316',
    badgeText: '#1C0A03',
    foilHex: 'rgba(251, 146, 60, 0.28)',
    pattern: 'hoops',
  },
  {
    code: 'LN',
    shortBadge: 'LN',
    label: 'Legend Numbers',
    year: 2022,
    era: '2020_2025',
    description: 'Những số áo huyền thoại in sâu trong lịch sử sân cỏ.',
    cardBg: '#365314',
    cardBgEnd: '#142207',
    borderHex: '#BEF264',
    accentHex: '#D9F99D',
    textHex: '#F7FEE7',
    badgeBg: '#A3E635',
    badgeText: '#1A2E05',
    foilHex: 'rgba(190, 242, 100, 0.24)',
    pattern: 'classic',
  },
  {
    code: '23TY',
    shortBadge: '23TY',
    label: '23 Team of the Year',
    year: 2023,
    era: '2020_2025',
    description: 'Đội hình xuất sắc nhất năm 2023 — tông hoàng kim xanh lam.',
    cardBg: '#172554',
    cardBgEnd: '#070E24',
    borderHex: '#FBBF24',
    accentHex: '#60A5FA',
    textHex: '#FEF3C7',
    badgeBg: '#F59E0B',
    badgeText: '#0F172A',
    foilHex: 'rgba(251, 191, 36, 0.34)',
    pattern: 'chevron',
  },
  {
    code: '24TY',
    shortBadge: '24TY',
    label: '24 Team of the Year',
    year: 2024,
    era: '2020_2025',
    description: 'Đội hình tiêu biểu FC Online 2024 sang trọng đen vàng.',
    cardBg: '#1C1917',
    cardBgEnd: '#09090B',
    borderHex: '#FDE047',
    accentHex: '#F59E0B',
    textHex: '#FFFBEB',
    badgeBg: '#FACC15',
    badgeText: '#0C0A09',
    foilHex: 'rgba(253, 224, 71, 0.36)',
    pattern: 'sash',
  },
  {
    code: 'CU',
    shortBadge: 'CU',
    label: 'Champions Cup',
    year: 2024,
    era: '2020_2025',
    description: 'Những ngôi sao làm chủ các trận cầu đỉnh cao cúp châu Âu.',
    cardBg: '#312E81',
    cardBgEnd: '#0F172A',
    borderHex: '#38BDF8',
    accentHex: '#C4B5FD',
    textHex: '#F8FAFC',
    badgeBg: '#818CF8',
    badgeText: '#0F172A',
    foilHex: 'rgba(56, 189, 248, 0.3)',
    pattern: 'stripes',
  },
  {
    code: '25TY',
    shortBadge: '25TY',
    label: '25 Team of the Year',
    year: 2025,
    era: '2020_2025',
    description: 'Đội hình tiêu biểu 2025 mới nhất — ánh kim trắng vàng đỉnh cao.',
    cardBg: '#1E293B',
    cardBgEnd: '#0A1020',
    borderHex: '#FEF08A',
    accentHex: '#38BDF8',
    textHex: '#FFFFFF',
    badgeBg: '#FDE047',
    badgeText: '#0F172A',
    foilHex: 'rgba(254, 240, 138, 0.4)',
    pattern: 'chevron',
  },
  {
    code: 'ICON',
    shortBadge: 'ICON',
    label: 'ICON Legends',
    year: 2025,
    era: 'legend',
    description: 'Các huyền thoại bất tử của bóng đá thế giới (trắng ngà - vàng đồng).',
    cardBg: '#F5EFE0',
    cardBgEnd: '#D6C7A3',
    borderHex: '#B8893A',
    accentHex: '#8C621F',
    textHex: '#231A0B',
    badgeBg: '#B8893A',
    badgeText: '#FFFBEB',
    foilHex: 'rgba(184, 137, 58, 0.25)',
    pattern: 'collar_accent',
  },
  {
    code: 'ICON_TM',
    shortBadge: 'TM',
    label: 'ICON The Moment',
    year: 2025,
    era: 'legend',
    description: 'Khoảnh khắc đỉnh cao nhất sự nghiệp của các huyền thoại.',
    cardBg: '#FBF7EC',
    cardBgEnd: '#D4B46A',
    borderHex: '#7C2D12',
    accentHex: '#92400E',
    textHex: '#1C1406',
    badgeBg: '#1C1406',
    badgeText: '#FDE68A',
    foilHex: 'rgba(212, 175, 55, 0.42)',
    pattern: 'sash',
  },
];

export const FO4_LEAGUES: Fo4LeagueDef[] = [
  { id: 'epl', name: 'Premier League', country: 'Anh', shortCode: 'EPL' },
  { id: 'laliga', name: 'La Liga EA Sports', country: 'Tây Ban Nha', shortCode: 'LAL' },
  { id: 'seriea', name: 'Serie A', country: 'Ý', shortCode: 'SER' },
  { id: 'bundesliga', name: 'Bundesliga', country: 'Đức', shortCode: 'BUN' },
  { id: 'ligue1', name: 'Ligue 1', country: 'Pháp', shortCode: 'L1' },
  { id: 'eredivisie', name: 'Eredivisie', country: 'Hà Lan', shortCode: 'ERE' },
  { id: 'mls', name: 'MLS', country: 'Mỹ', shortCode: 'MLS' },
  { id: 'spl', name: 'Saudi Pro League', country: 'Ả Rập Xê Út', shortCode: 'SPL' },
  { id: 'kleague', name: 'K League', country: 'Hàn Quốc', shortCode: 'KL1' },
  { id: 'ucl', name: 'UEFA Champions League', country: 'Châu Âu', shortCode: 'UCL' },
  { id: 'int', name: 'Đội tuyển Quốc gia', country: 'Quốc tế', shortCode: 'INT' },
];

export const FO4_CLUBS: Fo4ClubDef[] = [
  { id: 'real_madrid', name: 'Real Madrid', shortName: 'RMA', leagueId: 'laliga', primaryHex: '#F8FAFC', accentHex: '#FACC15' },
  { id: 'barcelona', name: 'FC Barcelona', shortName: 'BAR', leagueId: 'laliga', primaryHex: '#1E3A8A', accentHex: '#DC2626' },
  { id: 'atletico', name: 'Atlético Madrid', shortName: 'ATM', leagueId: 'laliga', primaryHex: '#DC2626', accentHex: '#1D4ED8' },
  { id: 'man_utd', name: 'Manchester United', shortName: 'MUN', leagueId: 'epl', primaryHex: '#B91C1C', accentHex: '#FDE047' },
  { id: 'man_city', name: 'Manchester City', shortName: 'MCI', leagueId: 'epl', primaryHex: '#38BDF8', accentHex: '#0F172A' },
  { id: 'chelsea', name: 'Chelsea', shortName: 'CHE', leagueId: 'epl', primaryHex: '#1D4ED8', accentHex: '#93C5FD' },
  { id: 'liverpool', name: 'Liverpool', shortName: 'LIV', leagueId: 'epl', primaryHex: '#DC2626', accentHex: '#FEF3C7' },
  { id: 'arsenal', name: 'Arsenal', shortName: 'ARS', leagueId: 'epl', primaryHex: '#EF4444', accentHex: '#FFFFFF' },
  { id: 'tottenham', name: 'Tottenham Hotspur', shortName: 'TOT', leagueId: 'epl', primaryHex: '#F1F5F9', accentHex: '#1E293B' },
  { id: 'ac_milan', name: 'AC Milan', shortName: 'ACM', leagueId: 'seriea', primaryHex: '#B91C1C', accentHex: '#111827' },
  { id: 'inter', name: 'Inter Milan', shortName: 'INT', leagueId: 'seriea', primaryHex: '#1D4ED8', accentHex: '#0F172A' },
  { id: 'juventus', name: 'Juventus', shortName: 'JUV', leagueId: 'seriea', primaryHex: '#F8FAFC', accentHex: '#09090B' },
  { id: 'napoli', name: 'Napoli', shortName: 'NAP', leagueId: 'seriea', primaryHex: '#0284C7', accentHex: '#E0F2FE' },
  { id: 'bayern', name: 'Bayern Munich', shortName: 'BAY', leagueId: 'bundesliga', primaryHex: '#DC2626', accentHex: '#FFFFFF' },
  { id: 'dortmund', name: 'Borussia Dortmund', shortName: 'BVB', leagueId: 'bundesliga', primaryHex: '#FACC15', accentHex: '#09090B' },
  { id: 'psg', name: 'Paris Saint-Germain', shortName: 'PSG', leagueId: 'ligue1', primaryHex: '#172554', accentHex: '#EF4444' },
  { id: 'ajax', name: 'Ajax', shortName: 'AJA', leagueId: 'eredivisie', primaryHex: '#F8FAFC', accentHex: '#DC2626' },
  { id: 'inter_miami', name: 'Inter Miami', shortName: 'MIA', leagueId: 'mls', primaryHex: '#F472B6', accentHex: '#0F172A' },
  { id: 'al_nassr', name: 'Al-Nassr', shortName: 'NAS', leagueId: 'spl', primaryHex: '#FACC15', accentHex: '#1D4ED8' },
  { id: 'jeonbuk', name: 'Jeonbuk Hyundai', shortName: 'JEO', leagueId: 'kleague', primaryHex: '#15803D', accentHex: '#FDE047' },
  { id: 'national', name: 'ĐTQG Huyền thoại', shortName: 'NT', leagueId: 'int', primaryHex: '#D97706', accentHex: '#FEF08A' },
];

export const FO4_PLAYERS: Fo4PlayerDef[] = [
  // --- 2008-2013 ---
  { id: 'fo4_08e_torres', name: 'Fernando Torres', shortName: 'TORRES', number: 9, position: 'ST', ovr: 103, seasonCode: '08E', year: 2008, leagueId: 'epl', clubId: 'liverpool', price: 320, note: 'Vua phá lưới EURO 2008, thẻ 08E huyền thoại', featured: true },
  { id: 'fo4_08e_villa', name: 'David Villa', shortName: 'VILLA', number: 7, position: 'ST', ovr: 102, seasonCode: '08E', year: 2008, leagueId: 'int', clubId: 'national', price: 300, note: 'Chiếc giày vàng EURO 2008 cùng Tây Ban Nha' },
  { id: 'fo4_08e_ballack', name: 'Michael Ballack', shortName: 'BALLACK', number: 13, position: 'CM', ovr: 102, seasonCode: '08E', year: 2008, leagueId: 'epl', clubId: 'chelsea', price: 310, note: 'Thủ lĩnh tuyến giữa tuyển Đức & Chelsea' },
  { id: 'fo4_09_ibra', name: 'Zlatan Ibrahimović', shortName: 'IBRA', number: 9, position: 'ST', ovr: 104, seasonCode: '09', year: 2009, leagueId: 'seriea', clubId: 'inter', price: 360, note: 'Mùa giải 2009 vô địch Serie A cùng Inter Milan' },
  { id: 'fo4_09_kaka', name: 'Kaká', shortName: 'KAKÁ', number: 22, position: 'CAM', ovr: 104, seasonCode: '09', year: 2009, leagueId: 'seriea', clubId: 'ac_milan', price: 380, note: 'Nhạc trưởng tài hoa thời AC Milan' },
  { id: 'fo4_09_gerrard', name: 'Steven Gerrard', shortName: 'GERRARD', number: 8, position: 'CM', ovr: 103, seasonCode: '09', year: 2009, leagueId: 'epl', clubId: 'liverpool', price: 340, note: 'Cú đại bác tuyến hai trứ danh' },
  { id: 'fo4_10u_messi', name: 'Lionel Messi', shortName: 'MESSI', number: 10, position: 'RW', ovr: 108, seasonCode: '10U', year: 2010, leagueId: 'ucl', clubId: 'barcelona', price: 480, note: 'Đỉnh cao 2009/10 Champions League', featured: true },
  { id: 'fo4_10u_rooney', name: 'Wayne Rooney', shortName: 'ROONEY', number: 10, position: 'CF', ovr: 106, seasonCode: '10U', year: 2010, leagueId: 'ucl', clubId: 'man_utd', price: 420, note: 'Gã Shrek bùng nổ tại Old Trafford' },
  { id: 'fo4_10u_drogba', name: 'Didier Drogba', shortName: 'DROGBA', number: 11, position: 'ST', ovr: 107, seasonCode: '10U', year: 2010, leagueId: 'epl', clubId: 'chelsea', price: 440, note: 'Voi rừng bất bại với thể hình khủng' },
  { id: 'fo4_11_xavi', name: 'Xavi Hernández', shortName: 'XAVI', number: 6, position: 'CM', ovr: 105, seasonCode: '11', year: 2011, leagueId: 'laliga', clubId: 'barcelona', price: 360, note: 'Bậc thầy kiểm soát nhịp độ tiki-taka' },
  { id: 'fo4_11_vidic', name: 'Nemanja Vidić', shortName: 'VIDIĆ', number: 15, position: 'CB', ovr: 104, seasonCode: '11', year: 2011, leagueId: 'epl', clubId: 'man_utd', price: 340, note: 'Bức tường thép của Quỷ đỏ 2011' },
  { id: 'fo4_12_ronaldo', name: 'Cristiano Ronaldo', shortName: 'RONALDO', number: 7, position: 'LW', ovr: 107, seasonCode: '12', year: 2012, leagueId: 'laliga', clubId: 'real_madrid', price: 490, note: 'Sát thủ bứt tốc vô địch La Liga 2011/12' },
  { id: 'fo4_12_iniesta', name: 'Andrés Iniesta', shortName: 'INIESTA', number: 8, position: 'CM', ovr: 105, seasonCode: '12', year: 2012, leagueId: 'laliga', clubId: 'barcelona', price: 380, note: 'Cầu thủ xuất sắc nhất EURO 2012' },
  { id: 'fo4_13_ribery', name: 'Franck Ribéry', shortName: 'RIBÉRY', number: 7, position: 'LM', ovr: 105, seasonCode: '13', year: 2013, leagueId: 'bundesliga', clubId: 'bayern', price: 370, note: 'Cú ăn ba 2012/13 cùng Bayern Munich' },
  { id: 'fo4_13_reus', name: 'Marco Reus', shortName: 'REUS', number: 11, position: 'LM', ovr: 104, seasonCode: '13', year: 2013, leagueId: 'bundesliga', clubId: 'dortmund', price: 350, note: 'Biểu tượng vàng đen Borussia Dortmund' },

  // --- 2014-2019 ---
  { id: 'fo4_14w_neuer', name: 'Manuel Neuer', shortName: 'NEUER', number: 1, position: 'GK', ovr: 108, seasonCode: '14W', year: 2014, leagueId: 'int', clubId: 'bayern', price: 440, note: 'Thủ môn quét vô địch World Cup 2014' },
  { id: 'fo4_14w_kroos', name: 'Toni Kroos', shortName: 'KROOS', number: 18, position: 'CM', ovr: 107, seasonCode: '14W', year: 2014, leagueId: 'int', clubId: 'real_madrid', price: 420, note: 'Nhạc trưởng chính xác tuyệt đối 2014' },
  { id: 'fo4_14w_james', name: 'James Rodríguez', shortName: 'JAMES', number: 10, position: 'CAM', ovr: 106, seasonCode: '14W', year: 2014, leagueId: 'int', clubId: 'real_madrid', price: 400, note: 'Vua phá lưới World Cup 2014 Brazil' },
  { id: 'fo4_15_suarez', name: 'Luis Suárez', shortName: 'SUÁREZ', number: 9, position: 'ST', ovr: 106, seasonCode: '15', year: 2015, leagueId: 'laliga', clubId: 'barcelona', price: 410, note: 'Chân sút mũi nhọn bộ ba MSN 2015' },
  { id: 'fo4_15_neymar', name: 'Neymar Jr', shortName: 'NEYMAR', number: 11, position: 'LW', ovr: 107, seasonCode: '15', year: 2015, leagueId: 'laliga', clubId: 'barcelona', price: 450, note: 'Vũ điệu samba tại Camp Nou 2015' },
  { id: 'fo4_16ec_bale', name: 'Gareth Bale', shortName: 'BALE', number: 11, position: 'RW', ovr: 108, seasonCode: '16EC', year: 2016, leagueId: 'int', clubId: 'real_madrid', price: 460, note: 'Tốc độ tia chớp EURO 2016' },
  { id: 'fo4_16ec_griezmann', name: 'Antoine Griezmann', shortName: 'GRIEZMANN', number: 7, position: 'CF', ovr: 107, seasonCode: '16EC', year: 2016, leagueId: 'laliga', clubId: 'atletico', price: 430, note: 'Vua phá lưới EURO 2016 cùng tuyển Pháp' },
  { id: 'fo4_16ec_pogba', name: 'Paul Pogba', shortName: 'POGBA', number: 15, position: 'CM', ovr: 106, seasonCode: '16EC', year: 2016, leagueId: 'epl', clubId: 'man_utd', price: 410, note: 'Kỹ thuật & sải chân dài ấn tượng' },
  { id: 'fo4_17_modric', name: 'Luka Modrić', shortName: 'MODRIĆ', number: 10, position: 'CM', ovr: 107, seasonCode: '17', year: 2017, leagueId: 'laliga', clubId: 'real_madrid', price: 420, note: 'Linh hồn tuyến giữa Los Blancos 2017' },
  { id: 'fo4_17_buffon', name: 'Gianluigi Buffon', shortName: 'BUFFON', number: 1, position: 'GK', ovr: 105, seasonCode: '17', year: 2017, leagueId: 'seriea', clubId: 'juventus', price: 370, note: 'Thủ môn huyền thoại thành Turin' },
  { id: 'fo4_tb_kante', name: 'N’Golo Kanté', shortName: 'KANTÉ', number: 7, position: 'CDM', ovr: 108, seasonCode: 'TB', year: 2018, leagueId: 'epl', clubId: 'chelsea', price: 440, note: 'Cỗ máy quét bóng không phổi 2018' },
  { id: 'fo4_tb_salah', name: 'Mohamed Salah', shortName: 'SALAH', number: 11, position: 'RW', ovr: 108, seasonCode: 'TB', year: 2018, leagueId: 'epl', clubId: 'liverpool', price: 450, note: 'Vua Ai Cập phá kỷ lục Premier League' },
  { id: 'fo4_tt_hazard', name: 'Eden Hazard', shortName: 'HAZARD', number: 10, position: 'LW', ovr: 109, seasonCode: 'TT', year: 2019, leagueId: 'epl', clubId: 'chelsea', price: 480, note: 'Bản hợp đồng bom tấn Top Transfer' },
  { id: 'fo4_tt_dejong', name: 'Frenkie de Jong', shortName: 'DE JONG', number: 21, position: 'CM', ovr: 106, seasonCode: 'TT', year: 2019, leagueId: 'eredivisie', clubId: 'ajax', price: 390, note: 'Ngôi sao trẻ Ajax bước ra châu Âu' },

  // --- 2020-2025 ---
  { id: 'fo4_lh_delpiero', name: 'Alessandro Del Piero', shortName: 'DEL PIERO', number: 10, position: 'CF', ovr: 109, seasonCode: 'LH', year: 2020, leagueId: 'seriea', clubId: 'juventus', price: 480, note: 'Biểu tượng trung thành Loyal Heroes' },
  { id: 'fo4_lh_totti', name: 'Francesco Totti', shortName: 'TOTTI', number: 10, position: 'CAM', ovr: 108, seasonCode: 'LH', year: 2020, leagueId: 'seriea', clubId: 'napoli', price: 460, note: 'Hoàng tử bóng đá Ý đầy cảm hứng' },
  { id: 'fo4_21ty_lewa', name: 'Robert Lewandowski', shortName: 'LEWA', number: 9, position: 'ST', ovr: 111, seasonCode: '21TY', year: 2021, leagueId: 'bundesliga', clubId: 'bayern', price: 540, note: 'Trung phong số 1 thế giới năm 2021' },
  { id: 'fo4_21ty_vvd', name: 'Virgil van Dijk', shortName: 'VAN DIJK', number: 4, position: 'CB', ovr: 110, seasonCode: '21TY', year: 2021, leagueId: 'epl', clubId: 'liverpool', price: 520, note: 'Trung vệ thép TOTY 2021' },
  { id: 'fo4_22ty_kdb', name: 'Kevin De Bruyne', shortName: 'DE BRUYNE', number: 17, position: 'CAM', ovr: 112, seasonCode: '22TY', year: 2022, leagueId: 'epl', clubId: 'man_city', price: 560, note: 'Vua kiến tạo TOTY 2022' },
  { id: 'fo4_22ty_benzema', name: 'Karim Benzema', shortName: 'BENZEMA', number: 9, position: 'ST', ovr: 112, seasonCode: '22TY', year: 2022, leagueId: 'laliga', clubId: 'real_madrid', price: 560, note: 'Quả bóng vàng 2022' },
  { id: 'fo4_btb_park', name: 'Park Ji-sung', shortName: 'PARK', number: 13, position: 'LM', ovr: 108, seasonCode: 'BTB', year: 2022, leagueId: 'epl', clubId: 'man_utd', price: 450, note: 'Người không phổi châu Á tại MU' },
  { id: 'fo4_ln_lampard', name: 'Frank Lampard', shortName: 'LAMPARD', number: 8, position: 'CM', ovr: 110, seasonCode: 'LN', year: 2022, leagueId: 'epl', clubId: 'chelsea', price: 490, note: 'Số 8 huyền thoại ghi bàn không giới hạn' },
  { id: 'fo4_23ty_haaland', name: 'Erling Haaland', shortName: 'HAALAND', number: 9, position: 'ST', ovr: 113, seasonCode: '23TY', year: 2023, leagueId: 'epl', clubId: 'man_city', price: 620, note: 'Cỗ máy săn bàn TOTY 2023', featured: true },
  { id: 'fo4_23ty_messi_psg', name: 'Lionel Messi', shortName: 'MESSI', number: 30, position: 'RW', ovr: 114, seasonCode: '23TY', year: 2023, leagueId: 'ligue1', clubId: 'psg', price: 680, note: 'Thẻ 23TY huyền thoại vô địch World Cup' },
  { id: 'fo4_23ty_osimhen', name: 'Victor Osimhen', shortName: 'OSIMHEN', number: 9, position: 'ST', ovr: 110, seasonCode: '23TY', year: 2023, leagueId: 'seriea', clubId: 'napoli', price: 520, note: 'Dẫn dắt Napoli đăng quang Scudetto' },
  { id: 'fo4_24ty_bellingham', name: 'Jude Bellingham', shortName: 'BELLINGHAM', number: 5, position: 'CAM', ovr: 114, seasonCode: '24TY', year: 2024, leagueId: 'laliga', clubId: 'real_madrid', price: 650, note: 'Ngôi sao số 5 mới của Bernabéu' },
  { id: 'fo4_24ty_son', name: 'Son Heung-min', shortName: 'SON', number: 7, position: 'LW', ovr: 112, seasonCode: '24TY', year: 2024, leagueId: 'epl', clubId: 'tottenham', price: 590, note: 'Niềm tự hào châu Á tại Premier League' },
  { id: 'fo4_24ty_kim', name: 'Kim Min-jae', shortName: 'KIM', number: 3, position: 'CB', ovr: 111, seasonCode: '24TY', year: 2024, leagueId: 'kleague', clubId: 'jeonbuk', price: 540, note: 'Quái vật hàng thủ xuất thân K League' },
  { id: 'fo4_cu_saka', name: 'Bukayo Saka', shortName: 'SAKA', number: 7, position: 'RW', ovr: 111, seasonCode: 'CU', year: 2024, leagueId: 'epl', clubId: 'arsenal', price: 560, note: 'Cánh phải tốc độ & kỹ thuật Arsenal' },
  { id: 'fo4_cu_dembele', name: 'Ousmane Dembélé', shortName: 'DEMBÉLÉ', number: 10, position: 'RW', ovr: 111, seasonCode: 'CU', year: 2024, leagueId: 'ligue1', clubId: 'psg', price: 550, note: 'Hai chân như một tại Champions Cup' },
  { id: 'fo4_25ty_mbappe', name: 'Kylian Mbappé', shortName: 'MBAPPÉ', number: 9, position: 'ST', ovr: 116, seasonCode: '25TY', year: 2025, leagueId: 'laliga', clubId: 'real_madrid', price: 760, note: 'Siêu sao 25TY tốc độ ánh sáng', featured: true },
  { id: 'fo4_25ty_vini', name: 'Vinícius Jr', shortName: 'VINI JR', number: 7, position: 'LW', ovr: 115, seasonCode: '25TY', year: 2025, leagueId: 'laliga', clubId: 'real_madrid', price: 720, note: 'Mũi khoan cánh trái số 1 mùa 25TY' },
  { id: 'fo4_25ty_yamal', name: 'Lamine Yamal', shortName: 'YAMAL', number: 19, position: 'RW', ovr: 114, seasonCode: '25TY', year: 2025, leagueId: 'laliga', clubId: 'barcelona', price: 690, note: 'Thần đồng thế hệ mới Barcelona 25TY' },
  { id: 'fo4_25ty_rodri', name: 'Rodri', shortName: 'RODRI', number: 16, position: 'CDM', ovr: 115, seasonCode: '25TY', year: 2025, leagueId: 'epl', clubId: 'man_city', price: 700, note: 'Quả bóng vàng 2024, ông chủ tuyến giữa' },
  { id: 'fo4_25ty_palmer', name: 'Cole Palmer', shortName: 'PALMER', number: 20, position: 'CAM', ovr: 113, seasonCode: '25TY', year: 2025, leagueId: 'epl', clubId: 'chelsea', price: 640, note: 'Cold Palmer đột phá rực rỡ 2025' },
  { id: 'fo4_25ty_messi_mia', name: 'Lionel Messi', shortName: 'MESSI', number: 10, position: 'RW', ovr: 113, seasonCode: '25TY', year: 2025, leagueId: 'mls', clubId: 'inter_miami', price: 680, note: 'Huyền thoại sống tỏa sáng tại MLS' },
  { id: 'fo4_25ty_cr7_spl', name: 'Cristiano Ronaldo', shortName: 'RONALDO', number: 7, position: 'ST', ovr: 113, seasonCode: '25TY', year: 2025, leagueId: 'spl', clubId: 'al_nassr', price: 680, note: 'Cỗ máy ghi bàn không tuổi tại SPL' },

  // --- ICON & ICON THE MOMENT ---
  { id: 'fo4_icon_zidane', name: 'Zinedine Zidane', shortName: 'ZIDANE', number: 5, position: 'CAM', ovr: 117, seasonCode: 'ICON', year: 2025, leagueId: 'int', clubId: 'real_madrid', price: 880, note: 'Nhạc trưởng thanh lịch số 1 lịch sử', featured: true },
  { id: 'fo4_icon_henry', name: 'Thierry Henry', shortName: 'HENRY', number: 14, position: 'ST', ovr: 116, seasonCode: 'ICON', year: 2025, leagueId: 'epl', clubId: 'arsenal', price: 840, note: 'Đứa con thần gió bất bại tại Arsenal' },
  { id: 'fo4_icon_maldini', name: 'Paolo Maldini', shortName: 'MALDINI', number: 3, position: 'CB', ovr: 117, seasonCode: 'ICON', year: 2025, leagueId: 'seriea', clubId: 'ac_milan', price: 860, note: 'Trung vệ vĩ đại nhất mọi thời đại' },
  { id: 'fo4_icon_cruyff', name: 'Johan Cruyff', shortName: 'CRUYFF', number: 14, position: 'CF', ovr: 118, seasonCode: 'ICON', year: 2025, leagueId: 'eredivisie', clubId: 'ajax', price: 920, note: 'Cha đẻ bóng đá tổng lực Hà Lan' },
  { id: 'fo4_tm_r9', name: 'Ronaldo Nazário', shortName: 'R9', number: 9, position: 'ST', ovr: 121, seasonCode: 'ICON_TM', year: 2025, leagueId: 'int', clubId: 'national', price: 1200, note: 'Người ngoài hành tinh — ICON The Moment', featured: true },
  { id: 'fo4_tm_ronaldinho', name: 'Ronaldinho', shortName: 'DINHO', number: 10, position: 'LW', ovr: 120, seasonCode: 'ICON_TM', year: 2025, leagueId: 'laliga', clubId: 'barcelona', price: 1150, note: 'Ảo thuật gia nụ cười sân cỏ' },
  { id: 'fo4_tm_gullit', name: 'Ruud Gullit', shortName: 'GULLIT', number: 10, position: 'CM', ovr: 120, seasonCode: 'ICON_TM', year: 2025, leagueId: 'seriea', clubId: 'ac_milan', price: 1180, note: 'Quái vật toàn diện nhất FO4 / FC Online' },
];

export function getFo4Season(code: Fo4SeasonCode): Fo4SeasonDef {
  return FO4_SEASONS.find((s) => s.code === code) ?? FO4_SEASONS[0];
}

export function getFo4Club(clubId: string): Fo4ClubDef {
  return FO4_CLUBS.find((c) => c.id === clubId) ?? FO4_CLUBS[0];
}

export function getFo4League(leagueId: string): Fo4LeagueDef {
  return FO4_LEAGUES.find((l) => l.id === leagueId) ?? FO4_LEAGUES[0];
}

export function getFo4PlayerById(id?: string): Fo4PlayerDef | undefined {
  if (!id) return undefined;
  return FO4_PLAYERS.find((p) => p.id === id);
}

/** Chuyển thẻ mùa giải FO4 thành định dạng PlayerVersionDef để dùng trực tiếp trên thẻ giấy 3D trên sân */
export function toFo4PlayerVersionDef(p: Fo4PlayerDef): PlayerVersionDef {
  const season = getFo4Season(p.seasonCode);
  const club = getFo4Club(p.clubId);
  return {
    id: p.id,
    name: p.shortName,
    number: p.number,
    versionLabel: `${season.shortBadge} · ${season.label}`,
    teamLabel: club.name.toUpperCase(),
    primaryColor: season.cardBg,
    secondaryColor: season.cardBgEnd,
    accentColor: season.borderHex,
    textColor: season.textHex,
    badgeText: season.shortBadge,
    pattern: season.pattern,
    unlock: {
      type: 'shop',
      value: p.price,
      label: `${season.shortBadge} · ${p.price} Xu`,
    },
  };
}
