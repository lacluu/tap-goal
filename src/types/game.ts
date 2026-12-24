export type GameMode = 'challenge' | 'practice' | 'shootout' | 'cup' | 'daily' | 'full_match';

export type ShotTechnique = 'standard' | 'topspin' | 'knuckle';

export type ShootoutOpponent = 'cpu' | 'p2';

export type ShootoutPhase =
  | 'KEEPER_SETUP'
  | 'STRIKER_AIM'
  | 'SHOOTING'
  | 'TURN_RESULT'
  | 'MATCH_OVER';

export interface ShootoutState {
  opponent: ShootoutOpponent;
  round: number; // 1..5, 6+ = Sudden Death
  turn: 'p1' | 'p2';
  phase: ShootoutPhase;
  p1Marks: Array<'goal' | 'miss'>;
  p2Marks: Array<'goal' | 'miss'>;
  p1Score: number;
  p2Score: number;
  winner: 'p1' | 'p2' | null;
  statusText: string;
  keeperX: number;
  keeperZ: number;
  keeperAngleDeg: number;
}

export interface CupMatchState {
  roundIndex: number; // 0 = R16, 1 = QF, 2 = SF, 3 = Final
  roundName: string;
  opponentName: string;
  opponentColor: string;
  opponentDifficulty: number;
  kicksPerTeam: number;
  playerMarks: Array<'goal' | 'miss'>;
  cpuMarks: Array<'goal' | 'miss'>;
  playerScore: number;
  cpuScore: number;
  turn: 'p1' | 'cpu';
  phase: 'KEEPER_SETUP' | 'STRIKER_AIM' | 'SHOOTING' | 'ROUND_WIN' | 'ROUND_LOSS' | 'CHAMPION';
  statusText: string;
  targetHits: number;
  totalCupPoints: number;
}

export interface DailyChallengeRecord {
  dateKey: string;
  completed: boolean;
  bestScore: number;
  bestRepositions: number;
  targetHit: boolean;
  wallPassUsed: boolean;
}

export type FullMatchOpponent = 'p2' | 'cpu';
export type FullMatchTacticalMode = 'auto' | 'attack' | 'defend';
export type FullMatchFormationId = 'balanced' | 'attack_press' | 'deep_block' | 'diamond';

export interface FullMatchPlayerSlot {
  id: string;
  name: string;
  number: number;
  role: 'gk' | 'def' | 'mid' | 'fwd';
  baseX: number;
  baseZ: number;
  x: number;
  z: number;
  angleDeg: number;
}

export interface FullMatchBenchPlayer {
  id: string;
  name: string;
  number: number;
  role: 'def' | 'mid' | 'fwd';
  traitLabel: string;
}

export interface FullMatchTeamState {
  name: string;
  score: number;
  pausesLeft: number;
  tacticalMode: FullMatchTacticalMode;
  resolvedStance: 'attack' | 'defend';
  formationId: FullMatchFormationId;
  starters: FullMatchPlayerSlot[];
  bench: FullMatchBenchPlayer[];
}

export type FullMatchPhase =
  | 'AIMING'
  | 'SHOOTING'
  | 'POST_SHOT_SHIFT'
  | 'PAUSED'
  | 'GOAL_CELEBRATION'
  | 'HALFTIME'
  | 'MATCH_OVER';

export interface FullMatchState {
  opponent: FullMatchOpponent;
  half: 1 | 2;
  halfSecondsLeft: number;
  turnSecondsLeft: number;
  turn: 'p1' | 'p2';
  lastKickerTeam: 'p1' | 'p2' | null;
  activeKickerId: string;
  pausedByTeam: 'p1' | 'p2' | null;
  lastGoalTeam: 'p1' | 'p2' | null;
  winner: 'p1' | 'p2' | 'draw' | null;
  statusText: string;
  phase: FullMatchPhase;
  team1: FullMatchTeamState;
  team2: FullMatchTeamState;
}

export interface LocalLeaderboardEntry {
  id: string;
  playerName: string;
  mode: 'daily' | 'cup';
  score: number;
  detail: string;
  dateKey: string;
  isPlayer: boolean;
}

export type GameState =
  | 'SELECT_LEVEL'
  | 'PLACING'
  | 'AIMING'
  | 'CHARGING'
  | 'SIMULATING'
  | 'GOAL'
  | 'FAILED'
  | 'LEVEL_COMPLETE'
  | 'REPLAY'
  | 'EDITOR';

export type CameraViewPreset = 'default' | 'low' | 'top' | 'side';

export type ReplayCameraAngle = 'striker' | 'goal' | 'side' | 'broadcast' | 'free';
export type ReplaySpeed = 0.25 | 0.5 | 1;

export type GoalBlockerPreset =
  | 'none'
  | '4_corners'
  | '3_corners'
  | '2_corners'
  | '1_corner'
  | 'open_1_3'
  | 'open_1_2'
  | 'open_3_4'
  | 'top_half_blocked'
  | 'bottom_half_blocked';

export type GoalCornerId = 'tl' | 'tr' | 'bl' | 'br';

export interface GoalBlockerPanel {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  label?: string;
  shape?: 'rect' | 'corners' | 'upper_open' | 'lower_open';
  openCorners?: GoalCornerId[];
  preset?: GoalBlockerPreset;
}

export type WeatherModeId = 'dynamic' | 'clear' | 'breezy' | 'rain' | 'storm';
export type ResolvedWeatherId = 'clear' | 'breezy' | 'rain' | 'storm';

export type StadiumLightingId =
  | 'daylight'
  | 'golden_hour'
  | 'floodlight_night'
  | 'twilight_derby'
  | 'overcast_studio';

export interface WindState {
  /** Base horizontal wind acceleration in world XZ (m/s^2) */
  x: number;
  z: number;
  /** Dynamic gust wave modulation amplitude (0..1) */
  gustStrength: number;
  /** Deterministic phase offset so preview, live physics & replay match */
  gustPhase: number;
  /** Display speed in km/h (0..38) */
  speedKmh: number;
  /** Compass blow direction in degrees (0 = toward goal -Z, +90 = +X right) */
  angleDeg: number;
}

export interface StadiumLightingPresetDef {
  id: StadiumLightingId;
  name: string;
  subtitle: string;
  swatchHex: string;
  accentHex: string;
  skyHex: number;
  fogHex: number;
  fogNear: number;
  fogFar: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  keyHex: number;
  keyIntensity: number;
  keyPos: [number, number, number];
  rimHex: number;
  rimIntensity: number;
  rimPos: [number, number, number];
  envIntensity: number;
  exposureBase: number;
  floodlightIntensity: number;
  floodlightHex: number;
  lampEmissiveIntensity: number;
}

export interface UnlockCondition {
  type: 'stars' | 'cup' | 'daily_streak' | 'shop' | 'event' | 'checkin';
  value: number;
  label: string;
}

export interface PitchThemeDef {
  id: string;
  name: string;
  subtitle: string;
  stripeDark: string;
  stripeLight: string;
  borderStart: string;
  borderMid: string;
  borderEnd: string;
  lineColor: string;
  badgeColor: string;
  unlock?: UnlockCondition;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type JerseyPattern =
  | 'classic'
  | 'sash'
  | 'stripes'
  | 'chevron'
  | 'hoops'
  | 'collar_accent';

export interface PlayerVersionDef {
  id: string;
  name: string;
  number: number;
  versionLabel: string;
  teamLabel: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  textColor?: string;
  badgeText: string;
  pattern: JerseyPattern;
  unlock?: UnlockCondition;
}

export type BallPattern =
  | 'classic'
  | 'origami'
  | 'match_pro'
  | 'crimson'
  | 'gold';

export interface BallVersionDef {
  id: string;
  name: string;
  versionLabel: string;
  description: string;
  pattern: BallPattern;
  primaryHex: string;
  secondaryHex: string;
  roughness: number;
  metalness: number;
  unlock?: UnlockCondition;
}

export interface ObstacleMotionDef {
  axis: 'x';
  range: number;
  speed: number;
  phase?: number;
}

export interface GoalTargetDef {
  id: string;
  x: number;
  y: number;
  radius: number;
  bonusPoints: number;
}

export interface ObstacleCardDef {
  id: string;
  x: number;
  z: number;
  angleDeg: number; // 0 = faces -Z/+Z, positive rotates CCW around Y
  number: number;
  name: string;
  role: 'defender' | 'keeper' | 'board' | 'teammate';
  teamColor?: 'red' | 'amber' | 'slate' | 'teal' | 'blue';
  motion?: ObstacleMotionDef;
}

export interface LevelData {
  id: number;
  title: string;
  subtitle: string;
  category: string;
  parRepositions: number;
  ballStart: Vec2;
  obstacles: ObstacleCardDef[];
  sideRails: boolean; // True = cushioned side walls for ricochet levels; False = open touchlines (out-of-bounds)
  goalBlocker?: GoalBlockerPreset;
  goalTargets?: GoalTargetDef[];
  hint: string;
  isCustom?: boolean;
  customId?: string;
  isDaily?: boolean;
  /** Verified reference solution used for QA and optional Practice guide */
  verifiedShot: {
    strikerX: number;
    strikerZ: number;
    angleDeg: number;
    power: number; // 0..1
  };
}

export interface CustomLevelData {
  customId: string;
  title: string;
  ballStart: Vec2;
  obstacles: ObstacleCardDef[];
  sideRails: boolean;
  goalBlocker: GoalBlockerPreset;
  createdAt: number;
  updatedAt: number;
}

export interface BallBody {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spinY: number; // Magnus curve spin (+ = curves right of travel, - = curves left)
  technique?: ShotTechnique;
  dipSpin?: number;
  knucklePhase?: number;
}

export interface CardCollider {
  id: string;
  x: number;
  z: number;
  baseX: number;
  baseZ: number;
  angle: number; // radians
  halfW: number;
  halfD: number;
  height: number; // 3D vertical clearance height
  restitution: number;
  role: 'defender' | 'keeper' | 'board' | 'teammate';
  motion?: ObstacleMotionDef;
  diveX: number;
  hitFlash: number; // transient visual wobble intensity
  tiltX: number;
  tiltZ: number;
  tiltVelX: number;
  tiltVelZ: number;
}

export interface PhysicsEvent {
  type:
    | 'card_hit'
    | 'teammate_pass'
    | 'target_hit'
    | 'post_hit'
    | 'rail_hit'
    | 'blocker_hit'
    | 'goal'
    | 'out_of_bounds';
  x: number;
  y: number;
  z: number;
  speed: number;
  reason?: string;
  obstacleId?: string;
  bonusPoints?: number;
}

export interface ReplayFrame {
  t: number;
  ballX: number;
  ballY: number;
  ballZ: number;
  ballRx: number;
  ballRy: number;
  ballRz: number;
  strikerX: number;
  strikerZ: number;
  strikerAngle: number;
  strikerVisible: boolean;
  strikerCompression: number;
  strikerTilt: number;
  strikerLunge: number;
  netShake: number;
  obstacleTilts: Array<{ tiltX: number; tiltZ: number; x?: number; z?: number }>;
}

export interface ShotSetupParams {
  levelId: number;
  levelTitle: string;
  customLevel?: CustomLevelData;
  strikerX: number;
  strikerZ: number;
  angleDeg: number;
  power: number; // 0..1
  playerId: string;
  ballId: string;
  wind?: WindState;
  weatherId?: ResolvedWeatherId;
  technique?: ShotTechnique;
}

export interface SavedShot extends ShotSetupParams {
  id: string;
  title: string;
  outcome: 'goal' | 'miss';
  outcomeLabel: string;
  reboundsCount: number;
  createdAt: number;
}

export interface ReplayRecording {
  id: string;
  levelId: number;
  levelTitle: string;
  outcome: 'goal' | 'miss';
  outcomeLabel: string;
  duration: number;
  frames: ReplayFrame[];
  events: PhysicsEvent[];
  strikerX: number;
  strikerZ: number;
  strikerAngle: number;
  ballStart: Vec2;
  shotSetup?: ShotSetupParams;
  reboundsCount?: number;
  wind?: WindState;
  weatherId?: ResolvedWeatherId;
}

export interface TrajectoryResult {
  points: Vec3[];
  rebounds: Vec3[];
  outcome: 'goal' | 'out' | 'stopped' | 'whiff';
  missReason?: string;
  loftRatio: number;
}

export interface LevelProgress {
  completed: boolean;
  bestRepositionsUsed: number;
  stars: number; // 1..3
}

export interface DailyMissionCounters {
  dateKey: string;
  shotsTaken: number;
  goalsScored: number;
  skillPlays: number;
  matchesCleared: number;
  shopActions: number;
  claimedMissionIds: string[];
  claimedMilestoneIds: string[];
  dailyCardRewardId?: string;
}

export type SaveData = {
  unlockedLevel: number;
  levels: Record<number, LevelProgress>;
  soundMuted: boolean;
  hapticsEnabled?: boolean;
  selectedPlayerId: string;
  selectedBallId: string;
  selectedPitchId: string;
  lightingLevel: number;
  selectedLightingPresetId: StadiumLightingId;
  selectedWeatherId: WeatherModeId;
  customLevels: CustomLevelData[];
  savedShots: SavedShot[];
  cupTrophies: number;
  bestCupScore: number;
  dailyStreak: number;
  lastDailyCompletedDate: string | null;
  dailyRecords: Record<string, DailyChallengeRecord>;
  leaderboard: LocalLeaderboardEntry[];
  totalTargetsHit: number;
  totalWallPasses: number;
  points: number;
  totalGoalsScored: number;
  totalShotsTaken: number;
  ownedItemIds: string[];
  checkInStreak: number;
  lastCheckInDate: string | null;
  claimedCheckInDays: number[];
  claimedEventIds: string[];
  giftBoxCount: number;
  dailyMissions: DailyMissionCounters;
  claimedQuestIds: string[];
};

// Pitch and tabletop physical dimensions (1 unit ~ 10 cm, expanded +50% twice)
export const PITCH_WIDTH = 25.65;
export const PITCH_LENGTH = 38.7;
export const MAT_BORDER_X = 2.2;
export const MAT_BORDER_Z = 2.4;
export const MAT_WIDTH = PITCH_WIDTH + MAT_BORDER_X * 2;
export const MAT_LENGTH = PITCH_LENGTH + MAT_BORDER_Z * 2;
export const MAT_TOP_Y = 0.018;

// Goal geometry (Target goal sits at z = -PITCH_LENGTH / 2)
export const GOAL_WIDTH = 3.4;
export const GOAL_DEPTH = 1.15;
export const GOAL_HEIGHT = 1.24;
export const POST_RADIUS = 0.075;
export const TARGET_GOAL_Z = -PITCH_LENGTH / 2;

// Piece physical dimensions (Ball ratio preserved as confirmed; card upgraded to die-cut profile)
export const BALL_RADIUS = 0.235;
export const CARD_HALF_W = 0.44;
export const CARD_HALF_D = 0.30;
export const CARD_HEIGHT = 0.88;
export const BOARD_HALF_W = 0.72;
export const BOARD_HALF_D = 0.14;
export const BOARD_HEIGHT = 0.58;

// Striker placement bounds around the ball (0.56 sits flush next to the ball; >~1.58 whiffs)
export const PLACEMENT_MIN_DIST = 0.56;
export const PLACEMENT_REACH_MAX = 1.56;
export const PLACEMENT_MAX_DIST = 2.05;
export const LOFT_CUTOFF_DIST = 1.28; // >= 1.28 produces flat ground drive; < 1.28 ramps loft up to 100%

// Challenge mode rules: 1 initial free placement + 3 repositions
export const MAX_REPOSITIONS = 3;

// Physics constants
export const FIXED_DT = 1 / 120;
export const GRAVITY = 15.5;
export const AIR_DRAG = 0.26;
export const MAX_SHOT_SPEED = 36.5;
export const MIN_SHOT_SPEED = 5.5;
export const ROLLING_FRICTION = 0.76;
export const SPIN_DECAY = 0.72;
export const MAGNUS_COEFF = 0.44;
export const MAX_SPIN = 6.2;

export function computeLoftRatioFromDistance(dist: number): number {
  if (dist >= LOFT_CUTOFF_DIST) return 0;
  return Math.max(
    0,
    Math.min(1, (LOFT_CUTOFF_DIST - dist) / (LOFT_CUTOFF_DIST - PLACEMENT_MIN_DIST))
  );
}

export const GOAL_BLOCKER_LABELS: Record<GoalBlockerPreset, string> = {
  none: 'Open Goal',
  '4_corners': '4 Corners Open',
  '3_corners': '3 Corners Open',
  '2_corners': '2 Corners Open',
  '1_corner': '1 Corner Open',
  open_1_3: '1/3 Goal Open',
  open_1_2: '1/2 Goal Open',
  open_3_4: '3/4 Goal Open',
  top_half_blocked: 'Bottom Half Only (Low)',
  bottom_half_blocked: 'Top Half Only (Loft)',
};

export const GOAL_BLOCKER_CORNER_RX = 0.84;
export const GOAL_BLOCKER_CORNER_RY = 0.62;
export const GOAL_BLOCKER_HALF_CUTOFF_Y = 0.56;

/**
 * Generates exact 3D blocker panels inside the target goal mouth for each preset.
 * Corner presets use curved quarter-ellipse cutouts sized >= 0.80 wide and >= 0.58 tall
 * so BALL_RADIUS (0.235) fits cleanly.
 */
export function getGoalBlockerPanels(preset?: GoalBlockerPreset): GoalBlockerPanel[] {
  if (!preset || preset === 'none') return [];

  const innerX = GOAL_WIDTH / 2 - POST_RADIUS; // 1.625
  const innerY = GOAL_HEIGHT - POST_RADIUS * 0.5; // ~1.2025

  switch (preset) {
    case '4_corners':
      return [
        {
          id: 'tap_4c',
          minX: -innerX,
          maxX: innerX,
          minY: 0,
          maxY: innerY,
          shape: 'corners',
          openCorners: ['tl', 'tr', 'bl', 'br'],
          preset,
        },
      ];
    case '3_corners':
      return [
        {
          id: 'tap_3c',
          minX: -innerX,
          maxX: innerX,
          minY: 0,
          maxY: innerY,
          shape: 'corners',
          openCorners: ['tl', 'tr', 'br'],
          preset,
        },
      ];
    case '2_corners':
      return [
        {
          id: 'tap_2c',
          minX: -innerX,
          maxX: innerX,
          minY: 0,
          maxY: innerY,
          shape: 'corners',
          openCorners: ['bl', 'br'],
          preset,
        },
      ];
    case '1_corner':
      return [
        {
          id: 'tap_1c',
          minX: -innerX,
          maxX: innerX,
          minY: 0,
          maxY: innerY,
          shape: 'corners',
          openCorners: ['br'],
          preset,
        },
      ];
    case 'open_1_3':
      // Leaves left 1/3 open [-1.625, -0.54]
      return [
        {
          id: 'blk_2_3',
          minX: -0.54,
          maxX: innerX,
          minY: 0,
          maxY: innerY,
          shape: 'rect',
          preset,
        },
      ];
    case 'open_1_2':
      // Leaves right 1/2 open [0.0, +1.625]
      return [
        {
          id: 'blk_1_2',
          minX: -innerX,
          maxX: 0.0,
          minY: 0,
          maxY: innerY,
          shape: 'rect',
          preset,
        },
      ];
    case 'open_3_4':
      // Leaves left 3/4 open [-1.625, +0.81]
      return [
        {
          id: 'blk_1_4',
          minX: 0.81,
          maxX: innerX,
          minY: 0,
          maxY: innerY,
          shape: 'rect',
          preset,
        },
      ];
    case 'top_half_blocked':
      // Blocks upper half -> requires low ground shot under 0.58 (LOWER HALF OPEN)
      return [
        {
          id: 'blk_top',
          minX: -innerX,
          maxX: innerX,
          minY: 0.58,
          maxY: innerY,
          shape: 'lower_open',
          preset,
        },
      ];
    case 'bottom_half_blocked':
      // Blocks lower half -> requires lofted shot above 0.55 (UPPER HALF OPEN)
      return [
        {
          id: 'blk_bot',
          minX: -innerX,
          maxX: innerX,
          minY: 0,
          maxY: 0.55,
          shape: 'upper_open',
          preset,
        },
      ];
    default:
      return [];
  }
}
