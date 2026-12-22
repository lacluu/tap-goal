export type TeamSide = 'home' | 'away';

export type PlayerRole = 'GK' | 'DF' | 'MF' | 'FW';

export interface FormationSlot {
  id: string;
  tsubasaId: string;
  name: string;
  number: number;
  role: PlayerRole;
  /** Tọa độ chuẩn hóa X theo góc nhìn đội nhà tấn công sang phải (0.04 .. 0.90) */
  rx: number;
  /** Tọa độ chuẩn hóa Y (0.10 .. 0.90) */
  ry: number;
  jerseyPrimary: string;
  jerseyAccent: string;
  textColor: string;
}

export interface FormationPreset {
  id: string;
  label: string;
  description: string;
  /** 5 vị trí cầu thủ trên sân (không tính GK), tọa độ chuẩn hóa theo đội nhà */
  outfieldCoords: Array<{ role: 'DF' | 'MF' | 'FW'; rx: number; ry: number }>;
}

export interface SavedFormations {
  homePresetId: string;
  awayPresetId: string;
  home: FormationSlot[];
  away: FormationSlot[];
}

export const FORMATION_STORAGE_KEY = 'tsubasa_formations_v1';

export const FORMATION_PRESETS: FormationPreset[] = [
  {
    id: '2-2-1',
    label: '2-2-1',
    description: 'Cân bằng công thủ',
    outfieldCoords: [
      { role: 'DF', rx: 0.21, ry: 0.28 },
      { role: 'DF', rx: 0.21, ry: 0.72 },
      { role: 'MF', rx: 0.36, ry: 0.32 },
      { role: 'MF', rx: 0.36, ry: 0.68 },
      { role: 'FW', rx: 0.48, ry: 0.5 },
    ],
  },
  {
    id: '1-2-2',
    label: '1-2-2',
    description: 'Tấn công tổng lực',
    outfieldCoords: [
      { role: 'DF', rx: 0.19, ry: 0.5 },
      { role: 'MF', rx: 0.34, ry: 0.28 },
      { role: 'MF', rx: 0.34, ry: 0.72 },
      { role: 'FW', rx: 0.47, ry: 0.31 },
      { role: 'FW', rx: 0.47, ry: 0.69 },
    ],
  },
  {
    id: '3-1-1',
    label: '3-1-1',
    description: 'Phòng ngự phản công',
    outfieldCoords: [
      { role: 'DF', rx: 0.19, ry: 0.24 },
      { role: 'DF', rx: 0.17, ry: 0.5 },
      { role: 'DF', rx: 0.19, ry: 0.76 },
      { role: 'MF', rx: 0.34, ry: 0.5 },
      { role: 'FW', rx: 0.48, ry: 0.5 },
    ],
  },
  {
    id: '1-3-1',
    label: '1-3-1',
    description: 'Kiểm soát giữa sân',
    outfieldCoords: [
      { role: 'DF', rx: 0.19, ry: 0.5 },
      { role: 'MF', rx: 0.33, ry: 0.2 },
      { role: 'MF', rx: 0.35, ry: 0.5 },
      { role: 'MF', rx: 0.33, ry: 0.8 },
      { role: 'FW', rx: 0.49, ry: 0.5 },
    ],
  },
  {
    id: '2-1-2',
    label: '2-1-2',
    description: 'Đôi cánh tấn công',
    outfieldCoords: [
      { role: 'DF', rx: 0.2, ry: 0.3 },
      { role: 'DF', rx: 0.2, ry: 0.7 },
      { role: 'MF', rx: 0.35, ry: 0.5 },
      { role: 'FW', rx: 0.47, ry: 0.24 },
      { role: 'FW', rx: 0.47, ry: 0.76 },
    ],
  },
];

export const DEFAULT_HOME_ROSTER: FormationSlot[] = [
  {
    id: 'h_gk',
    tsubasaId: 'hikaru_matsuyama',
    name: 'Genzo',
    number: 1,
    role: 'GK',
    rx: 0.055,
    ry: 0.5,
    jerseyPrimary: '#10B981',
    jerseyAccent: '#065F46',
    textColor: '#FFFFFF',
  },
  {
    id: 'h_df1',
    tsubasaId: 'makoto_soda',
    name: 'Soda',
    number: 7,
    role: 'DF',
    rx: 0.21,
    ry: 0.28,
    jerseyPrimary: '#F8FAFC',
    jerseyAccent: '#2563EB',
    textColor: '#0F172A',
  },
  {
    id: 'h_df2',
    tsubasaId: 'jun_misugi',
    name: 'Misugi',
    number: 14,
    role: 'DF',
    rx: 0.21,
    ry: 0.72,
    jerseyPrimary: '#F8FAFC',
    jerseyAccent: '#2563EB',
    textColor: '#0F172A',
  },
  {
    id: 'h_mf1',
    tsubasaId: 'taro_misaki',
    name: 'Misaki',
    number: 11,
    role: 'MF',
    rx: 0.36,
    ry: 0.32,
    jerseyPrimary: '#F8FAFC',
    jerseyAccent: '#1D4ED8',
    textColor: '#0F172A',
  },
  {
    id: 'h_mf2',
    tsubasaId: 'hikaru_matsuyama',
    name: 'Matsuyama',
    number: 12,
    role: 'MF',
    rx: 0.36,
    ry: 0.68,
    jerseyPrimary: '#F8FAFC',
    jerseyAccent: '#1D4ED8',
    textColor: '#0F172A',
  },
  {
    id: 'h_fw',
    tsubasaId: 'tsubasa_ozora',
    name: 'Tsubasa',
    number: 10,
    role: 'FW',
    rx: 0.48,
    ry: 0.5,
    jerseyPrimary: '#FFFFFF',
    jerseyAccent: '#1D4ED8',
    textColor: '#0F172A',
  },
];

export const DEFAULT_AWAY_ROSTER: FormationSlot[] = [
  {
    id: 'a_gk',
    tsubasaId: 'kojiro_hyuga',
    name: 'Ken',
    number: 1,
    role: 'GK',
    rx: 0.055,
    ry: 0.5,
    jerseyPrimary: '#F59E0B',
    jerseyAccent: '#78350F',
    textColor: '#0F172A',
  },
  {
    id: 'a_df1',
    tsubasaId: 'ryoma_hino',
    name: 'Hino',
    number: 9,
    role: 'DF',
    rx: 0.21,
    ry: 0.28,
    jerseyPrimary: '#1E293B',
    jerseyAccent: '#F97316',
    textColor: '#FFFFFF',
  },
  {
    id: 'a_df2',
    tsubasaId: 'juan_diaz',
    name: 'Diaz',
    number: 10,
    role: 'DF',
    rx: 0.21,
    ry: 0.72,
    jerseyPrimary: '#1E293B',
    jerseyAccent: '#F97316',
    textColor: '#FFFFFF',
  },
  {
    id: 'a_mf1',
    tsubasaId: 'shun_nitta',
    name: 'Nitta',
    number: 18,
    role: 'MF',
    rx: 0.36,
    ry: 0.32,
    jerseyPrimary: '#DC2626',
    jerseyAccent: '#FDE047',
    textColor: '#FFFFFF',
  },
  {
    id: 'a_mf2',
    tsubasaId: 'karl_schneider',
    name: 'Schneider',
    number: 11,
    role: 'MF',
    rx: 0.36,
    ry: 0.68,
    jerseyPrimary: '#DC2626',
    jerseyAccent: '#FDE047',
    textColor: '#FFFFFF',
  },
  {
    id: 'a_fw',
    tsubasaId: 'kojiro_hyuga',
    name: 'Hyuga',
    number: 10,
    role: 'FW',
    rx: 0.48,
    ry: 0.5,
    jerseyPrimary: '#0F172A',
    jerseyAccent: '#F97316',
    textColor: '#FFFFFF',
  },
];

export function cloneSlots(slots: FormationSlot[]): FormationSlot[] {
  return slots.map((s) => ({ ...s }));
}

export function applyPresetToSlots(
  slots: FormationSlot[],
  presetId: string
): FormationSlot[] {
  const preset =
    FORMATION_PRESETS.find((p) => p.id === presetId) ?? FORMATION_PRESETS[0];
  const next = cloneSlots(slots);
  const outfield = next.filter((s) => s.role !== 'GK');
  const gk = next.find((s) => s.role === 'GK');
  if (gk) {
    gk.rx = 0.055;
    gk.ry = 0.5;
  }
  outfield.forEach((slot, idx) => {
    const target = preset.outfieldCoords[idx];
    if (target) {
      slot.rx = target.rx;
      slot.ry = target.ry;
      slot.role = target.role;
    }
  });
  return next;
}

export function getDefaultFormations(): SavedFormations {
  return {
    homePresetId: '2-2-1',
    awayPresetId: '2-2-1',
    home: cloneSlots(DEFAULT_HOME_ROSTER),
    away: cloneSlots(DEFAULT_AWAY_ROSTER),
  };
}

export function toPitchCoords(
  slot: FormationSlot,
  team: TeamSide,
  pitchW: number,
  pitchH: number
): { x: number; y: number } {
  const normX = team === 'home' ? slot.rx : 1 - slot.rx;
  const normY = team === 'home' ? slot.ry : 1 - slot.ry;
  return {
    x: Math.max(28, Math.min(pitchW - 28, normX * pitchW)),
    y: Math.max(28, Math.min(pitchH - 28, normY * pitchH)),
  };
}

function isValidSlotList(list: unknown, expectedIds: string[]): list is FormationSlot[] {
  if (!Array.isArray(list) || list.length !== expectedIds.length) return false;
  return expectedIds.every((id) =>
    list.some(
      (item) =>
        item &&
        typeof item === 'object' &&
        (item as FormationSlot).id === id &&
        typeof (item as FormationSlot).rx === 'number' &&
        typeof (item as FormationSlot).ry === 'number'
    )
  );
}

export function loadSavedFormations(): SavedFormations {
  try {
    const raw = window.localStorage.getItem(FORMATION_STORAGE_KEY);
    if (!raw) return getDefaultFormations();
    const parsed = JSON.parse(raw) as Partial<SavedFormations>;
    const homeIds = DEFAULT_HOME_ROSTER.map((s) => s.id);
    const awayIds = DEFAULT_AWAY_ROSTER.map((s) => s.id);
    if (isValidSlotList(parsed.home, homeIds) && isValidSlotList(parsed.away, awayIds)) {
      return {
        homePresetId: parsed.homePresetId ?? 'custom',
        awayPresetId: parsed.awayPresetId ?? 'custom',
        home: parsed.home,
        away: parsed.away,
      };
    }
  } catch {
    // ignore storage errors
  }
  return getDefaultFormations();
}

export function saveFormations(formations: SavedFormations): void {
  try {
    window.localStorage.setItem(FORMATION_STORAGE_KEY, JSON.stringify(formations));
  } catch {
    // ignore storage errors
  }
}
