import {
  GoalBlockerPreset,
  LevelData,
  ObstacleCardDef,
  ResolvedWeatherId,
  WindState,
} from '../types/game';

export interface DailyChallengeBundle {
  dateKey: string;
  level: LevelData;
  weatherId: ResolvedWeatherId;
  wind: WindState;
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function createSeededRng(seedStr: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = h >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateDailyChallenge(dateKey = getTodayDateKey()): DailyChallengeBundle {
  const rng = createSeededRng(`paper_strike_daily_${dateKey}`);

  const blockers: GoalBlockerPreset[] = [
    'none',
    '4_corners',
    '3_corners',
    'open_1_2',
    'top_half_blocked',
    'bottom_half_blocked',
  ];
  const blocker = blockers[Math.floor(rng() * blockers.length)];
  const sideRails = rng() > 0.45;

  const ballX = Number(((rng() - 0.5) * 3.2).toFixed(2));
  const ballZ = Number((2.2 + rng() * 0.9).toFixed(2));

  const obstacles: ObstacleCardDef[] = [];

  // Moving or stationary goalkeeper
  const movingGk = rng() > 0.28;
  obstacles.push({
    id: 'daily_gk',
    x: movingGk ? 0 : Number(((rng() - 0.5) * 1.4).toFixed(2)),
    z: -7.68,
    angleDeg: 0,
    number: 1,
    name: 'DAILY GK',
    role: 'keeper',
    teamColor: 'slate',
    motion: movingGk
      ? {
          axis: 'x',
          range: Number((0.95 + rng() * 0.35).toFixed(2)),
          speed: Number((1.5 + rng() * 0.9).toFixed(2)),
          phase: Number((rng() * Math.PI * 2).toFixed(2)),
        }
      : undefined,
  });

  // 2 or 3 defenders
  const defCount = 2 + Math.floor(rng() * 2);
  const wallCenterX = Number(((rng() - 0.5) * 1.6).toFixed(2));
  const wallZ = Number((-1.2 - rng() * 1.6).toFixed(2));
  for (let i = 0; i < defCount; i++) {
    const offset = (i - (defCount - 1) / 2) * 1.12;
    obstacles.push({
      id: `daily_def_${i}`,
      x: Number(Math.max(-3.6, Math.min(3.6, wallCenterX + offset)).toFixed(2)),
      z: wallZ,
      angleDeg: 0,
      number: 3 + i * 2,
      name: `WALL ${i + 1}`,
      role: 'defender',
      teamColor: 'red',
    });
  }

  // Include either a Teammate 1-2 card or an angled Bank Board
  if (rng() > 0.42) {
    const tmSide = ballX > 0 ? -1 : 1;
    obstacles.push({
      id: 'daily_tm',
      x: Number((tmSide * (1.5 + rng() * 0.9)).toFixed(2)),
      z: Number((-1.5 - rng() * 1.2).toFixed(2)),
      angleDeg: tmSide * -18,
      number: 14,
      name: 'KAITO',
      role: 'teammate',
      teamColor: 'teal',
    });
  } else {
    const boardSide = rng() > 0.5 ? 1 : -1;
    obstacles.push({
      id: 'daily_board',
      x: Number((boardSide * 3.45).toFixed(2)),
      z: Number((-2.4 - rng() * 1.0).toFixed(2)),
      angleDeg: boardSide * -70,
      number: 0,
      name: 'BOARD',
      role: 'board',
      teamColor: 'amber',
    });
  }

  // Target ring placed inside an open area of the goal
  const targetX =
    blocker === 'open_1_2'
      ? 0.92
      : blocker === '4_corners' || blocker === '3_corners'
      ? 1.12
      : Number(((rng() > 0.5 ? 1 : -1) * (0.7 + rng() * 0.45)).toFixed(2));
  const targetY =
    blocker === 'bottom_half_blocked' || blocker === '4_corners' || blocker === '3_corners'
      ? 0.88
      : blocker === 'top_half_blocked'
      ? 0.36
      : Number((0.46 + rng() * 0.36).toFixed(2));

  // Deterministic weather & wind
  const weathers: ResolvedWeatherId[] = ['clear', 'breezy', 'rain', 'storm'];
  const weatherId = weathers[Math.floor(rng() * weathers.length)];
  let wind: WindState = {
    x: 0,
    z: 0,
    gustStrength: 0,
    gustPhase: 0,
    speedKmh: 0,
    angleDeg: 0,
  };
  if (weatherId !== 'clear') {
    const mag =
      weatherId === 'storm'
        ? 3.2 + rng() * 1.6
        : weatherId === 'rain'
        ? 2.0 + rng() * 1.5
        : 1.6 + rng() * 1.6;
    const sign = rng() > 0.5 ? 1 : -1;
    const deg = sign * (45 + rng() * 95);
    const rad = (deg * Math.PI) / 180;
    const wx = Number((Math.sin(rad) * mag).toFixed(3));
    const wz = Number((-Math.cos(rad) * mag).toFixed(3));
    wind = {
      x: wx,
      z: wz,
      gustStrength: Number((0.45 + rng() * 0.45).toFixed(3)),
      gustPhase: Number((rng() * Math.PI * 2).toFixed(3)),
      speedKmh: Math.round(Math.hypot(wx, wz) * 7.2),
      angleDeg: Math.round(((Math.atan2(wx, -wz) * 180) / Math.PI + 360) % 360),
    };
  }

  const level: LevelData = {
    id: 950,
    title: `Daily Strike · ${dateKey}`,
    subtitle: 'Beat today’s seeded puzzle in fewest placements & hit the gold ring!',
    category: 'Daily Challenge',
    parRepositions: 1,
    ballStart: { x: ballX, z: ballZ },
    obstacles,
    sideRails,
    goalBlocker: blocker,
    goalTargets: [
      {
        id: 'daily_target',
        x: targetX,
        y: targetY,
        radius: 0.36,
        bonusPoints: 250,
      },
    ],
    hint: 'Use 1-2 teammate passes, Dip/Knuckleball, and strike the gold bonus ring!',
    isDaily: true,
    verifiedShot: {
      strikerX: ballX,
      strikerZ: ballZ + 0.72,
      angleDeg: 0,
      power: 0.78,
    },
  };

  return { dateKey, level, weatherId, wind };
}
