import {
  BALL_VERSIONS,
  DEFAULT_LIGHTING_LEVEL,
  PITCH_THEMES,
  PLAYER_VERSIONS,
} from '../catalog/items';
import {
  CustomLevelData,
  LevelProgress,
  SaveData,
  SavedShot,
} from '../types/game';

const STORAGE_KEY = 'paper_strike_3d_save_v2';

const DEFAULT_SAVE: SaveData = {
  unlockedLevel: 1,
  levels: {},
  soundMuted: false,
  selectedPlayerId: PLAYER_VERSIONS[0].id,
  selectedBallId: BALL_VERSIONS[0].id,
  selectedPitchId: PITCH_THEMES[0].id,
  lightingLevel: DEFAULT_LIGHTING_LEVEL,
  customLevels: [],
  savedShots: [],
};

export class LocalStorageManager {
  load(): SaveData {
    try {
      const raw =
        window.localStorage.getItem(STORAGE_KEY) ??
        window.localStorage.getItem('paper_strike_3d_save_v1');
      if (!raw) {
        return { ...DEFAULT_SAVE, levels: {}, customLevels: [], savedShots: [] };
      }
      const parsed = JSON.parse(raw) as Partial<SaveData>;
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
        customLevels: Array.isArray(parsed.customLevels)
          ? parsed.customLevels.map((level) => ({
              ...level,
              obstacles: level.obstacles.filter((o) => o.role !== 'board'),
            }))
          : [],
        savedShots: Array.isArray(parsed.savedShots) ? parsed.savedShots : [],
      };
    } catch {
      return { ...DEFAULT_SAVE, levels: {}, customLevels: [], savedShots: [] };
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
