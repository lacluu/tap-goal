export type GameMode = 'challenge' | 'practice';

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
}

export interface ObstacleCardDef {
  id: string;
  x: number;
  z: number;
  angleDeg: number; // 0 = faces -Z/+Z, positive rotates CCW around Y
  number: number;
  name: string;
  role: 'defender' | 'keeper' | 'board';
  teamColor?: 'red' | 'amber' | 'slate';
}

export interface LevelData {
  wind?: number; // Horizontal acceleration on airborne balls, in pitch units/s².
  id: number;
  title: string;
  subtitle: string;
  category: string;
  parRepositions: number;
  ballStart: Vec2;
  obstacles: ObstacleCardDef[];
  sideRails: boolean; // True = cushioned side walls for ricochet levels; False = open touchlines (out-of-bounds)
  goalBlocker?: GoalBlockerPreset;
  hint: string;
  isCustom?: boolean;
  customId?: string;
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
}

export interface CardCollider {
  id: string;
  x: number;
  z: number;
  angle: number; // radians
  halfW: number;
  halfD: number;
  height: number; // 3D vertical clearance height
  restitution: number;
  role: 'defender' | 'keeper' | 'board';
  hitFlash: number; // transient visual wobble intensity
  tiltX: number;
  tiltZ: number;
  tiltVelX: number;
  tiltVelZ: number;
}

export interface PhysicsEvent {
  type: 'card_hit' | 'post_hit' | 'rail_hit' | 'blocker_hit' | 'goal' | 'out_of_bounds';
  x: number;
  y: number;
  z: number;
  speed: number;
  reason?: string;
  obstacleId?: string;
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
  obstacleTilts: Array<{ tiltX: number; tiltZ: number }>;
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
  goalCrossing?: { x: number; y: number };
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

export type SaveData = {
  unlockedLevel: number;
  levels: Record<number, LevelProgress>;
  soundMuted: boolean;
  selectedPlayerId: string;
  selectedBallId: string;
  selectedPitchId: string;
  lightingLevel: number;
  customLevels: CustomLevelData[];
  savedShots: SavedShot[];
};

// Pitch and tabletop physical dimensions (1 unit ~ 10 cm)
export const PITCH_WIDTH = 11.4;
export const PITCH_LENGTH = 17.2;
export const MAT_BORDER_X = 1.25;
export const MAT_BORDER_Z = 1.45;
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
export const MAX_SHOT_SPEED = 24.5;
export const MIN_SHOT_SPEED = 5.5;
export const ROLLING_FRICTION = 1.05;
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
