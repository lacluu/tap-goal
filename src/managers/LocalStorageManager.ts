import {
  BALL_VERSIONS,
  DEFAULT_LIGHTING_LEVEL,
  DEFAULT_LIGHTING_PRESET_ID,
  DEFAULT_WEATHER_MODE_ID,
  PITCH_THEMES,
  PLAYER_VERSIONS,
  STADIUM_LIGHTING_PRESETS,
  WEATHER_MODE_DEFS,
} from '../catalog/items';
import {
  CustomLevelData,
  DailyChallengeRecord,
  LevelProgress,
  LocalLeaderboardEntry,
  SaveData,
  SavedShot,
  StadiumLightingId,
  WeatherModeId,
} from '../types/game';

const STORAGE_KEY = 'paper_strike_3d_save_v2';

export function getDefaultLeaderboardEntries(): LocalLeaderboardEntry[] {
  return [
    {
      id: 'ai_daily_1',
      playerName: 'Aurelio XI',
      mode: 'daily',
      score: 1650,
      detail: 'Target + 1-2 Pass',
      dateKey: '2026-01-01',
      isPlayer: false,
    },
    {
      id: 'ai_daily_2',
      playerName: 'Kaze #10',
      mode: 'daily',
      score: 1350,
      detail: '1st Attempt + Target',
      dateKey: '2026-01-01',
      isPlayer: false,
    },
    {
      id: 'ai_daily_3',
      playerName: 'Santos #8',
      mode: 'daily',
      score: 1000,
      detail: 'Clean Strike',
      dateKey: '2026-01-01',
      isPlayer: false,
    },
    {
      id: 'ai_cup_1',
      playerName: 'Aurelio XI',
      mode: 'cup',
      score: 2600,
      detail: 'Champion · 4/4 Rounds',
      dateKey: '2026-01-01',
      isPlayer: false,
    },
    {
      id: 'ai_cup_2',
      playerName: 'Midnight Stealth',
      mode: 'cup',
      score: 1850,
      detail: 'Finalist · 3/4 Rounds',
      dateKey: '2026-01-01',
      isPlayer: false,
    },
    {
      id: 'ai_cup_3',
      playerName: 'Crimson United',
      mode: 'cup',
      score: 1200,
      detail: 'Semi-Final · 2/4 Rounds',
      dateKey: '2026-01-01',
      isPlayer: false,
    },
  ];
}

const DEFAULT_SAVE: SaveData = {
  unlockedLevel: 1,
  levels: {},
  soundMuted: false,
  selectedPlayerId: PLAYER_VERSIONS[0].id,
  selectedBallId: BALL_VERSIONS[0].id,
  selectedPitchId: PITCH_THEMES[0].id,
  lightingLevel: DEFAULT_LIGHTING_LEVEL,
  selectedLightingPresetId: DEFAULT_LIGHTING_PRESET_ID,
  selectedWeatherId: DEFAULT_WEATHER_MODE_ID,
  customLevels: [],
  savedShots: [],
  cupTrophies: 0,
  bestCupScore: 0,
  dailyStreak: 0,
  lastDailyCompletedDate: null,
  dailyRecords: {},
  leaderboard: getDefaultLeaderboardEntries(),
  totalTargetsHit: 0,
  totalWallPasses: 0,
};

function previousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return '';
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

export class LocalStorageManager {
  load(): SaveData {
    try {
      const raw =
        window.localStorage.getItem(STORAGE_KEY) ??
        window.localStorage.getItem('paper_strike_3d_save_v1');
      if (!raw) {
        return {
          ...DEFAULT_SAVE,
          levels: {},
          customLevels: [],
          savedShots: [],
          dailyRecords: {},
          leaderboard: getDefaultLeaderboardEntries(),
        };
      }
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const validLighting = STADIUM_LIGHTING_PRESETS.some(
        (p) => p.id === parsed.selectedLightingPresetId
      )
        ? (parsed.selectedLightingPresetId as StadiumLightingId)
        : DEFAULT_LIGHTING_PRESET_ID;
      const validWeather = WEATHER_MODE_DEFS.some(
        (w) => w.id === parsed.selectedWeatherId
      )
        ? (parsed.selectedWeatherId as WeatherModeId)
        : DEFAULT_WEATHER_MODE_ID;

      const leaderboard =
        Array.isArray(parsed.leaderboard) && parsed.leaderboard.length > 0
          ? parsed.leaderboard
          : getDefaultLeaderboardEntries();

      return {
        unlockedLevel:
          typeof parsed.unlockedLevel === 'number'
            ? Math.max(1, parsed.unlockedLevel)
            : 1,
        levels:
          parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
        soundMuted: Boolean(parsed.soundMuted),
        selectedPlayerId:
          typeof parsed.selectedPlayerId === 'string'
            ? parsed.selectedPlayerId
            : PLAYER_VERSIONS[0].id,
        selectedBallId:
          typeof parsed.selectedBallId === 'string'
            ? parsed.selectedBallId
            : BALL_VERSIONS[0].id,
        selectedPitchId:
          typeof parsed.selectedPitchId === 'string'
            ? parsed.selectedPitchId
            : PITCH_THEMES[0].id,
        lightingLevel:
          typeof parsed.lightingLevel === 'number' &&
          Number.isFinite(parsed.lightingLevel)
            ? Math.max(0.35, Math.min(1.3, parsed.lightingLevel))
            : DEFAULT_LIGHTING_LEVEL,
        selectedLightingPresetId: validLighting,
        selectedWeatherId: validWeather,
        customLevels: Array.isArray(parsed.customLevels)
          ? parsed.customLevels
          : [],
        savedShots: Array.isArray(parsed.savedShots) ? parsed.savedShots : [],
        cupTrophies:
          typeof parsed.cupTrophies === 'number' ? Math.max(0, parsed.cupTrophies) : 0,
        bestCupScore:
          typeof parsed.bestCupScore === 'number' ? Math.max(0, parsed.bestCupScore) : 0,
        dailyStreak:
          typeof parsed.dailyStreak === 'number' ? Math.max(0, parsed.dailyStreak) : 0,
        lastDailyCompletedDate:
          typeof parsed.lastDailyCompletedDate === 'string'
            ? parsed.lastDailyCompletedDate
            : null,
        dailyRecords:
          parsed.dailyRecords && typeof parsed.dailyRecords === 'object'
            ? parsed.dailyRecords
            : {},
        leaderboard,
        totalTargetsHit:
          typeof parsed.totalTargetsHit === 'number'
            ? Math.max(0, parsed.totalTargetsHit)
            : 0,
        totalWallPasses:
          typeof parsed.totalWallPasses === 'number'
            ? Math.max(0, parsed.totalWallPasses)
            : 0,
      };
    } catch {
      return {
        ...DEFAULT_SAVE,
        levels: {},
        customLevels: [],
        savedShots: [],
        dailyRecords: {},
        leaderboard: getDefaultLeaderboardEntries(),
      };
    }
  }

  save(data: SaveData): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota / privacy mode errors cleanly
    }
  }

  recordLevelWin(
    levelId: number,
    repositionsUsed: number,
    totalLevels: number
  ): SaveData {
    const current = this.load();
    const stars = repositionsUsed === 0 ? 3 : repositionsUsed <= 1 ? 2 : 1;
    const prev: LevelProgress | undefined = current.levels[levelId];

    current.levels[levelId] = {
      completed: true,
      bestRepositionsUsed: prev
        ? Math.min(prev.bestRepositionsUsed, repositionsUsed)
        : repositionsUsed,
      stars: prev ? Math.max(prev.stars, stars) : stars,
    };

    current.unlockedLevel = Math.min(
      totalLevels,
      Math.max(current.unlockedLevel, levelId + 1)
    );

    this.save(current);
    return current;
  }

  recordBonusMetrics(targetsHit: number, wallPasses: number): SaveData {
    const current = this.load();
    current.totalTargetsHit += Math.max(0, targetsHit);
    current.totalWallPasses += Math.max(0, wallPasses);
    this.save(current);
    return current;
  }

  recordDailyResult(
    dateKey: string,
    score: number,
    repositionsUsed: number,
    targetHit: boolean,
    wallPassUsed: boolean
  ): SaveData {
    const current = this.load();
    const prev: DailyChallengeRecord | undefined = current.dailyRecords[dateKey];
    const nextRecord: DailyChallengeRecord = {
      dateKey,
      completed: true,
      bestScore: prev ? Math.max(prev.bestScore, score) : score,
      bestRepositions: prev
        ? Math.min(prev.bestRepositions, repositionsUsed)
        : repositionsUsed,
      targetHit: Boolean(prev?.targetHit || targetHit),
      wallPassUsed: Boolean(prev?.wallPassUsed || wallPassUsed),
    };
    current.dailyRecords[dateKey] = nextRecord;

    if (current.lastDailyCompletedDate !== dateKey) {
      if (current.lastDailyCompletedDate === previousDateKey(dateKey)) {
        current.dailyStreak += 1;
      } else {
        current.dailyStreak = Math.max(1, current.dailyStreak === 0 ? 1 : 1);
      }
      current.lastDailyCompletedDate = dateKey;
    }

    const details: string[] = [];
    if (repositionsUsed === 0) details.push('1st Kick');
    if (targetHit) details.push('Target');
    if (wallPassUsed) details.push('1-2 Pass');

    const entry: LocalLeaderboardEntry = {
      id: `pl_daily_${dateKey}`,
      playerName: 'You',
      mode: 'daily',
      score: nextRecord.bestScore,
      detail: details.length > 0 ? details.join(' + ') : 'Cleared',
      dateKey,
      isPlayer: true,
    };

    const others = current.leaderboard.filter((e) => e.id !== entry.id);
    current.leaderboard = [entry, ...others]
      .sort((a, b) => b.score - a.score)
      .slice(0, 30);

    this.save(current);
    return current;
  }

  recordCupResult(
    wonTrophy: boolean,
    totalCupScore: number,
    roundsCleared: number
  ): SaveData {
    const current = this.load();
    if (wonTrophy) {
      current.cupTrophies += 1;
    }
    current.bestCupScore = Math.max(current.bestCupScore, totalCupScore);

    const dateKey = new Date().toISOString().slice(0, 10);
    const entry: LocalLeaderboardEntry = {
      id: `pl_cup_${Date.now()}`,
      playerName: 'You',
      mode: 'cup',
      score: totalCupScore,
      detail: wonTrophy
        ? 'Champion · 4/4 Rounds'
        : `Reached Round ${Math.min(4, roundsCleared + 1)}/4`,
      dateKey,
      isPlayer: true,
    };

    current.leaderboard = [entry, ...current.leaderboard]
      .sort((a, b) => b.score - a.score)
      .slice(0, 30);

    this.save(current);
    return current;
  }

  setSoundMuted(muted: boolean): SaveData {
    const current = this.load();
    current.soundMuted = muted;
    this.save(current);
    return current;
  }

  setSelectedPlayer(playerId: string): SaveData {
    const current = this.load();
    current.selectedPlayerId = playerId;
    this.save(current);
    return current;
  }

  setSelectedBall(ballId: string): SaveData {
    const current = this.load();
    current.selectedBallId = ballId;
    this.save(current);
    return current;
  }

  setSelectedPitch(pitchId: string): SaveData {
    const current = this.load();
    current.selectedPitchId = pitchId;
    this.save(current);
    return current;
  }

  setLightingLevel(level: number): SaveData {
    const current = this.load();
    current.lightingLevel = Math.max(0.35, Math.min(1.3, level));
    this.save(current);
    return current;
  }

  setSelectedLightingPreset(presetId: StadiumLightingId): SaveData {
    const current = this.load();
    current.selectedLightingPresetId = presetId;
    this.save(current);
    return current;
  }

  setSelectedWeather(weatherId: WeatherModeId): SaveData {
    const current = this.load();
    current.selectedWeatherId = weatherId;
    this.save(current);
    return current;
  }

  saveCustomLevel(custom: CustomLevelData): SaveData {
    const current = this.load();
    const idx = current.customLevels.findIndex(
      (c) => c.customId === custom.customId
    );
    if (idx >= 0) {
      current.customLevels[idx] = custom;
    } else {
      current.customLevels.unshift(custom);
    }
    this.save(current);
    return current;
  }

  deleteCustomLevel(customId: string): SaveData {
    const current = this.load();
    current.customLevels = current.customLevels.filter(
      (c) => c.customId !== customId
    );
    this.save(current);
    return current;
  }

  saveShot(shot: SavedShot): SaveData {
    const current = this.load();
    const filtered = current.savedShots.filter((s) => s.id !== shot.id);
    current.savedShots = [shot, ...filtered].slice(0, 50);
    this.save(current);
    return current;
  }

  deleteSavedShot(id: string): SaveData {
    const current = this.load();
    current.savedShots = current.savedShots.filter((s) => s.id !== id);
    this.save(current);
    return current;
  }
}
