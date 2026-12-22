import React, { useEffect, useRef, useState } from 'react';
import {
  Flame,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { getTsubasaPlayerById } from './characters';
import { getSkillEffectSpec } from './effectsSpec';
import { FormationEditor } from './FormationEditor';
import {
  loadSavedFormations,
  SavedFormations,
  saveFormations,
  TeamSide,
  toPitchCoords,
} from './formations';
import { TsubasaSkillCinematic } from './TsubasaSkillCinematic';
import {
  SetPieceType,
  SkillEffectSpec,
  TsubasaPlayerDef,
  TsubasaSkillDef,
} from './types';

const PITCH_W = 920;
const PITCH_H = 520;
const GOAL_TOP = PITCH_H / 2 - 76;
const GOAL_BOTTOM = PITCH_H / 2 + 76;
const MAX_TURNS = 40; // 40 lượt ≈ 90′ thi đấu bóng giấy theo lượt

// Kích thước chuẩn quân bài giấy gấp (tỉ lệ theo src/types/game.ts: BALL_R=0.235, HALF_W=0.44, HALF_D=0.30, H=0.88)
const BALL_R = 8;
const CARD_HALF_W = 19; // bề rộng vai quân bài giấy
const CARD_HALF_D = 11.5; // chiều dày đế gấp quân bài giấy
const CARD_HEIGHT = 36; // chiều cao vật lý để bóng bổng có thể bay qua!
const CARD_RESTITUTION = 0.78; // độ nảy đặc trưng của bìa giấy gấp
const POST_RADIUS = 5.5;
const POST_RESTITUTION = 0.84;

type TurnActionType =
  | 'pass'
  | 'shoot'
  | 'skill'
  | 'corner_pass'
  | 'corner_shoot'
  | 'throw_pass'
  | 'throw_shoot'
  | 'gk_restart'
  | 'goal_kick';

type MatchPhase =
  | 'turn_aiming'
  | 'ball_moving'
  | 'set_piece_setup'
  | 'goal_pause'
  | 'full_time';

interface SimPaperPlayer {
  id: string;
  team: TeamSide;
  role: 'GK' | 'DF' | 'MF' | 'FW';
  name: string;
  number: number;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  targetX: number;
  targetY: number;
  /** Góc xoay mặt quân bài giấy (radian), 0 = mặt phẳng song song trục X */
  angle: number;
  targetAngle: number;
  /** Hiệu ứng vật lý rung/nghiêng quân bìa khi bị bóng đập trúng */
  hitFlash: number;
  tilt: number;
  tiltVel: number;
  jerseyPrimary: string;
  jerseyAccent: string;
  textColor: string;
  spirit: number;
  tsubasaDef: TsubasaPlayerDef;
}

interface PlannedTurnAction {
  type: TurnActionType;
  targetX: number;
  targetY: number;
  speed: number;
  loft: number;
  skill?: TsubasaSkillDef;
}

interface TrailPoint {
  x: number;
  y: number;
  age: number;
  color: string;
}

interface BounceMark {
  x: number;
  y: number;
  nx: number;
  ny: number;
  inVx: number;
  inVy: number;
  outVx: number;
  outVy: number;
  life: number;
  maxLife: number;
  color: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface ActiveSkillFlight {
  skill: TsubasaSkillDef;
  spec: SkillEffectSpec;
  shooterTeam: TeamSide;
  time: number;
  active: boolean;
}

interface MatchStateRef {
  players: SimPaperPlayer[];
  ballX: number;
  ballY: number;
  ballVx: number;
  ballVy: number;
  ballZ: number;
  ballVz: number;
  ballTravelTime: number;
  lastKickerId: string | null;
  lastHitCardId: string | null;
  lastHitCooldown: number;
  lastTouchTeam: TeamSide;
  activePlayerId: string;
  activeTeam: TeamSide;
  plannedAction: PlannedTurnAction | null;
  turnNumber: number;
  bouncesThisTurn: number;
  homeScore: number;
  awayScore: number;
  homeTurns: number;
  awayTurns: number;
  homeShots: number;
  awayShots: number;
  homePasses: number;
  awayPasses: number;
  homeSkills: number;
  awaySkills: number;
  throwIns: number;
  corners: number;
  goalKicks: number;
  totalBounces: number;
  phase: MatchPhase;
  phaseTimer: number;
  setPieceType: SetPieceType | null;
  setPieceTeam: TeamSide;
  setPieceSpotX: number;
  setPieceSpotY: number;
  concededTeam: TeamSide | null;
  bannerText: string;
  bannerSub: string;
  bannerColor: string;
  bannerTimer: number;
  shake: number;
  shockwave: { x: number; y: number; r: number; color: string; alpha: number } | null;
  trail: TrailPoint[];
  bounceMarks: BounceMark[];
  particles: Particle[];
  skillFlight: ActiveSkillFlight | null;
  commentary: string[];
  matchOver: boolean;
  stepOneTurnBudget: boolean;
}

interface HudStats {
  homeScore: number;
  awayScore: number;
  turnNumber: number;
  minute: number;
  homeTurnPct: number;
  homeShots: number;
  awayShots: number;
  homePasses: number;
  awayPasses: number;
  homeSkills: number;
  awaySkills: number;
  throwIns: number;
  corners: number;
  goalKicks: number;
  totalBounces: number;
  activeName: string;
  activeTeam: TeamSide;
  activeActionLabel: string;
  commentary: string[];
  matchOver: boolean;
}

const ACTION_LABEL_VI: Record<TurnActionType, string> = {
  pass: 'Chuyền bóng',
  shoot: 'Sút cầu môn',
  skill: 'Tuyệt kỹ Skill',
  corner_pass: 'Phạt góc (Tạt chuyền)',
  corner_shoot: 'Phạt góc (Sút thẳng)',
  throw_pass: 'Sút biên (Chuyền)',
  throw_shoot: 'Sút biên (Sút)',
  gk_restart: 'Thủ môn phát bóng',
  goal_kick: 'Phát bóng lên',
};

const GOALPOSTS = [
  { x: 14, y: GOAL_TOP },
  { x: 14, y: GOAL_BOTTOM },
  { x: PITCH_W - 14, y: GOAL_TOP },
  { x: PITCH_W - 14, y: GOAL_BOTTOM },
];

/** Góc chuẩn của quân bài giấy để mặt rộng facing hướng tấn công/bóng */
function baseCardAngleForTeam(team: TeamSide): number {
  // Mặt rộng của thẻ nằm dọc theo trục local X (halfW > halfD).
  // Để mặt rộng chắn ngang khung thành (song song trục Y sân ngang), xoay ±90° (±Math.PI / 2).
  return team === 'home' ? Math.PI / 2 : -Math.PI / 2;
}

function angleFacingTarget(fromX: number, fromY: number, toX: number, toY: number): number {
  // Vector hướng mặt rộng vuông góc với hướng nhìn (to - from)
  const dirAngle = Math.atan2(toY - fromY, toX - fromX);
  return dirAngle + Math.PI / 2;
}

function buildPlayersFromFormations(formations: SavedFormations): SimPaperPlayer[] {
  const mk = (team: TeamSide, slot: SavedFormations['home'][number]): SimPaperPlayer => {
    const pos = toPitchCoords(slot, team, PITCH_W, PITCH_H);
    const baseAngle = baseCardAngleForTeam(team);
    return {
      id: slot.id,
      team,
      role: slot.role,
      name: slot.name,
      number: slot.number,
      x: pos.x,
      y: pos.y,
      homeX: pos.x,
      homeY: pos.y,
      targetX: pos.x,
      targetY: pos.y,
      angle: baseAngle,
      targetAngle: baseAngle,
      hitFlash: 0,
      tilt: 0,
      tiltVel: 0,
      jerseyPrimary: slot.jerseyPrimary,
      jerseyAccent: slot.jerseyAccent,
      textColor: slot.textColor,
      spirit: slot.role === 'GK' ? 25 : 46 + Math.random() * 26,
      tsubasaDef: getTsubasaPlayerById(slot.tsubasaId),
    };
  };

  return [
    ...formations.home.map((s) => mk('home', s)),
    ...formations.away.map((s) => mk('away', s)),
  ];
}

function getMinuteFromTurn(turn: number): number {
  return Math.min(90, Math.round((turn / MAX_TURNS) * 90));
}

function findClosestPlayer(
  players: SimPaperPlayer[],
  x: number,
  y: number,
  teamFilter?: TeamSide,
  excludeGK = false
): SimPaperPlayer {
  const candidates = players.filter(
    (p) =>
      (!teamFilter || p.team === teamFilter) &&
      (!excludeGK || p.role !== 'GK')
  );
  const pool = candidates.length > 0 ? candidates : players;
  return pool.reduce((best, cur) => {
    const bd = Math.hypot(best.x - x, best.y - y);
    const cd = Math.hypot(cur.x - x, cur.y - y);
    return cd < bd ? cur : best;
  }, pool[0]);
}

/** Di chuyển & xoay mặt quân bài giấy ngẫu nhiên quanh vị trí đội hình giữa mỗi lượt */
function assignRandomTurnPositions(
  st: MatchStateRef,
  keepId?: string,
  avoidX = st.ballX,
  avoidY = st.ballY
) {
  st.players.forEach((p) => {
    if (p.id === keepId) return;
    if (p.role === 'GK') {
      p.targetX = p.homeX;
      p.targetY = Math.max(
        GOAL_TOP + 22,
        Math.min(GOAL_BOTTOM - 22, p.homeY + (Math.random() - 0.5) * 82)
      );
      p.targetAngle =
        baseCardAngleForTeam(p.team) + (Math.random() - 0.5) * 0.24;
      return;
    }
    let nx = p.homeX;
    let ny = p.homeY;
    for (let attempt = 0; attempt < 6; attempt++) {
      const dx = (Math.random() - 0.5) * 170;
      const dy = (Math.random() - 0.5) * 146;
      nx = Math.max(88, Math.min(PITCH_W - 88, p.homeX + dx));
      ny = Math.max(40, Math.min(PITCH_H - 40, p.homeY + dy));
      const farFromBall = Math.hypot(nx - avoidX, ny - avoidY) > 68;
      const farFromOthers = st.players.every(
        (other) => other.id === p.id || Math.hypot(nx - other.targetX, ny - other.targetY) > 48
      );
      if (farFromBall && farFromOthers) break;
    }
    p.targetX = nx;
    p.targetY = ny;
    // Xoay nhẹ ngẫu nhiên quân bài giấy (±38°) để tạo các góc phản xạ đa dạng khi bóng đập vào!
    p.targetAngle =
      baseCardAngleForTeam(p.team) + (Math.random() - 0.5) * 1.32;
  });
}

function positionKickerBehindBall(
  kicker: SimPaperPlayer,
  ballX: number,
  ballY: number,
  targetX: number,
  targetY: number
) {
  const dx = targetX - ballX;
  const dy = targetY - ballY;
  const d = Math.hypot(dx, dy) || 1;
  const standDist = BALL_R + CARD_HALF_D + 9;
  const kx = Math.max(22, Math.min(PITCH_W - 22, ballX - (dx / d) * standDist));
  const ky = Math.max(22, Math.min(PITCH_H - 22, ballY - (dy / d) * standDist));
  kicker.targetX = kx;
  kicker.targetY = ky;
  kicker.targetAngle = angleFacingTarget(kx, ky, targetX, targetY);
}

/**
 * Va chạm OBB xoay 2D/3D đúng theo CollisionManager.ts của Paper Strike 3D:
 * - Bỏ qua nếu bóng bay bổng cao hơn chiều cao quân bài giấy (CARD_HEIGHT).
 * - Tính chính xác pháp tuyến (worldNx, worldNy) tại cạnh phẳng hoặc góc bo.
 * - Phản xạ đúng góc vật lý: v' = v - (1 + e) * (v · n) * n.
 */
function resolvePaperCardOBBCollision(
  st: MatchStateRef,
  card: SimPaperPlayer
): { hit: boolean; nx: number; ny: number; speed: number; hitX: number; hitY: number } {
  // Kiểm tra độ cao 3D: bóng bổng vượt qua nóc thẻ giấy thì bay qua luôn!
  if (st.ballZ - BALL_R >= CARD_HEIGHT) {
    return { hit: false, nx: 0, ny: 0, speed: 0, hitX: 0, hitY: 0 };
  }

  const cosA = Math.cos(card.angle);
  const sinA = Math.sin(card.angle);

  const relX = st.ballX - card.x;
  const relY = st.ballY - card.y;

  // Quy đổi về hệ tọa độ local của thẻ giấy (xoay ngược góc -angle)
  const localX = relX * cosA + relY * sinA;
  const localY = -relX * sinA + relY * cosA;

  const halfW = card.role === 'GK' ? CARD_HALF_W + 4 : CARD_HALF_W;
  const halfD = CARD_HALF_D;

  const clampedX = Math.max(-halfW, Math.min(halfW, localX));
  const clampedY = Math.max(-halfD, Math.min(halfD, localY));

  const diffX = localX - clampedX;
  const diffY = localY - clampedY;
  const distSq = diffX * diffX + diffY * diffY;

  if (distSq >= BALL_R * BALL_R) {
    return { hit: false, nx: 0, ny: 0, speed: 0, hitX: 0, hitY: 0 };
  }

  let localNx = 0;
  let localNy = 0;
  let pen = 0;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    localNx = diffX / dist;
    localNy = diffY / dist;
    pen = BALL_R - dist;
  } else {
    const dxEdge = halfW - Math.abs(localX);
    const dyEdge = halfD - Math.abs(localY);
    if (dxEdge < dyEdge) {
      localNx = localX >= 0 ? 1 : -1;
      pen = dxEdge + BALL_R;
    } else {
      localNy = localY >= 0 ? 1 : -1;
      pen = dyEdge + BALL_R;
    }
  }

  // Xoay pháp tuyến về hệ tọa độ thế giới (xoay góc +angle)
  const worldNx = localNx * cosA - localNy * sinA;
  const worldNy = localNx * sinA + localNy * cosA;

  // Tách bóng ra khỏi thẻ giấy đúng theo pháp tuyến
  st.ballX += worldNx * pen;
  st.ballY += worldNy * pen;

  const hitX = st.ballX - worldNx * BALL_R;
  const hitY = st.ballY - worldNy * BALL_R;

  const vn = st.ballVx * worldNx + st.ballVy * worldNy;
  if (vn >= 0) {
    return { hit: false, nx: worldNx, ny: worldNy, speed: 0, hitX, hitY };
  }

  const inVx = st.ballVx;
  const inVy = st.ballVy;
  const impactSpeed = Math.abs(vn);

  // Phản xạ gương chuẩn theo đúng định luật góc tới = góc phản xạ
  st.ballVx -= (1 + CARD_RESTITUTION) * vn * worldNx;
  st.ballVy -= (1 + CARD_RESTITUTION) * vn * worldNy;

  // Kích hoạt rung nghiêng mặt bìa giấy giống CollisionManager.ts
  card.hitFlash = Math.min(1, 0.45 + impactSpeed / 420);
  card.tiltVel += (vn < 0 ? -1 : 1) * Math.min(9.5, impactSpeed / 48);

  // Ghi nhận điểm phản xạ để hiển thị góc tới / góc phản xạ trực quan trên sân
  st.bounceMarks.push({
    x: hitX,
    y: hitY,
    nx: worldNx,
    ny: worldNy,
    inVx,
    inVy,
    outVx: st.ballVx,
    outVy: st.ballVy,
    life: 0,
    maxLife: 1.45,
    color: card.team === 'home' ? '#38BDF8' : '#F97316',
  });

  return { hit: true, nx: worldNx, ny: worldNy, speed: impactSpeed, hitX, hitY };
}

function chooseTurnAction(
  st: MatchStateRef,
  kicker: SimPlayerRef,
  setPiece: SetPieceType | null,
  forceSkill = false
): PlannedTurnAction {
  const attackGoalX = kicker.team === 'home' ? PITCH_W - 10 : 10;
  const distToGoal = Math.hypot(attackGoalX - kicker.x, PITCH_H / 2 - kicker.y);
  const mates = st.players.filter(
    (p) => p.team === kicker.team && p.id !== kicker.id
  );
  const forwardMates = mates.filter((m) =>
    kicker.team === 'home' ? m.x > kicker.x - 25 : m.x < kicker.x + 25
  );
  const passPool = forwardMates.length > 0 ? forwardMates : mates;

  // Chọn skill shot khi bị ép kích hoạt hoặc đủ Spirit trong tầm dứt điểm
  if (
    forceSkill ||
    (kicker.role !== 'GK' &&
      setPiece !== 'goal_kick' &&
      distToGoal < 420 &&
      kicker.spirit >= 70 &&
      Math.random() < (setPiece === 'corner_kick' ? 0.36 : 0.3))
  ) {
    const skill =
      kicker.tsubasaDef.skills[
        Math.floor(Math.random() * kicker.tsubasaDef.skills.length)
      ];
    const spec = getSkillEffectSpec(skill.id);
    return {
      type: 'skill',
      targetX: attackGoalX,
      targetY: PITCH_H / 2 + (Math.random() - 0.5) * 112,
      speed: 490 * spec.ballSpeedMultiplier,
      loft: spec.lateDropFactor > 0.6 ? 132 : 58,
      skill,
    };
  }

  // Trường hợp thủ môn phát bóng sau bàn thua hoặc phát bóng lên
  if (kicker.role === 'GK' || setPiece === 'goal_kick') {
    const target =
      passPool[Math.floor(Math.random() * passPool.length)] ?? kicker;
    return {
      type: setPiece === 'goal_kick' ? 'goal_kick' : 'gk_restart',
      targetX: target.x + (kicker.team === 'home' ? 32 : -32),
      targetY: target.y + (Math.random() - 0.5) * 28,
      speed: 375 + Math.random() * 85,
      loft: 78,
    };
  }

  // Trường hợp Phạt góc: đội tấn công được chọn tạt chuyền hoặc sút thẳng
  if (setPiece === 'corner_kick') {
    const wantDirectShot = Math.random() < 0.42;
    if (wantDirectShot) {
      return {
        type: 'corner_shoot',
        targetX: attackGoalX,
        targetY: PITCH_H / 2 + (Math.random() - 0.5) * 140,
        speed: 515 + Math.random() * 85,
        loft: 88,
      };
    }
    const boxMates = mates.filter((m) => m.role !== 'GK');
    const receiver =
      boxMates.sort((a, b) =>
        kicker.team === 'home' ? b.x - a.x : a.x - b.x
      )[0] ?? passPool[0];
    return {
      type: 'corner_pass',
      targetX: kicker.team === 'home' ? PITCH_W - 140 : 140,
      targetY: receiver
        ? Math.max(110, Math.min(PITCH_H - 110, receiver.y * 0.55 + (PITCH_H / 2) * 0.45))
        : PITCH_H / 2 + (Math.random() - 0.5) * 90,
      speed: 375 + Math.random() * 65,
      loft: 98,
    };
  }

  // Trường hợp Sút biên: chuyền vào trong sân hoặc sút nếu đủ gần
  if (setPiece === 'throw_in') {
    const canShoot = distToGoal < 320 && Math.random() < 0.36;
    if (canShoot) {
      return {
        type: 'throw_shoot',
        targetX: attackGoalX,
        targetY: PITCH_H / 2 + (Math.random() - 0.5) * 150,
        speed: 485 + Math.random() * 85,
        loft: 36,
      };
    }
    const target =
      passPool.sort(
        (a, b) =>
          Math.hypot(a.x - kicker.x, a.y - kicker.y) -
          Math.hypot(b.x - kicker.x, b.y - kicker.y)
      )[0] ?? mates[0];
    return {
      type: 'throw_pass',
      targetX: target.x + (Math.random() - 0.5) * 32,
      targetY: Math.max(55, Math.min(PITCH_H - 55, target.y + (Math.random() - 0.5) * 28)),
      speed: 330 + Math.random() * 70,
      loft: 18,
    };
  }

  // Lượt thường: 1 lần SÚT hoặc 1 lần CHUYỀN (tập trung nhiều bóng sệt để thấy phản xạ giấy rõ nhất!)
  const shootProb = distToGoal < 270 ? 0.72 : distToGoal < 420 ? 0.52 : 0.25;
  if (Math.random() < shootProb) {
    const missSpread = distToGoal > 360 ? 215 : 172;
    return {
      type: 'shoot',
      targetX: attackGoalX,
      targetY: PITCH_H / 2 + (Math.random() - 0.5) * missSpread,
      speed: 515 + Math.random() * 125,
      loft: Math.random() < 0.28 ? 95 : 18 + Math.random() * 24,
    };
  }

  const receiver = passPool[Math.floor(Math.random() * passPool.length)] ?? kicker;
  const distToMate = Math.hypot(receiver.x - kicker.x, receiver.y - kicker.y);
  return {
    type: 'pass',
    targetX: Math.max(60, Math.min(PITCH_W - 60, receiver.x + (Math.random() - 0.5) * 40)),
    targetY: Math.max(44, Math.min(PITCH_H - 44, receiver.y + (Math.random() - 0.5) * 40)),
    speed: Math.max(280, Math.min(460, distToMate * 1.24 + 95)),
    loft: 10 + Math.random() * 16,
  };
}

type SimPlayerRef = SimPaperPlayer;

function createInitialMatchState(formations: SavedFormations): MatchStateRef {
  const players = buildPlayersFromFormations(formations);
  const startKicker =
    players.find((p) => p.id === 'h_fw') ??
    findClosestPlayer(players, PITCH_W / 2, PITCH_H / 2, 'home', true);

  const st: MatchStateRef = {
    players,
    ballX: PITCH_W / 2,
    ballY: PITCH_H / 2,
    ballVx: 0,
    ballVy: 0,
    ballZ: 0,
    ballVz: 0,
    ballTravelTime: 0,
    lastKickerId: null,
    lastHitCardId: null,
    lastHitCooldown: 0,
    lastTouchTeam: 'home',
    activePlayerId: startKicker.id,
    activeTeam: 'home',
    plannedAction: null,
    turnNumber: 1,
    bouncesThisTurn: 0,
    homeScore: 0,
    awayScore: 0,
    homeTurns: 1,
    awayTurns: 0,
    homeShots: 0,
    awayShots: 0,
    homePasses: 0,
    awayPasses: 0,
    homeSkills: 0,
    awaySkills: 0,
    throwIns: 0,
    corners: 0,
    goalKicks: 0,
    totalBounces: 0,
    phase: 'turn_aiming',
    phaseTimer: 1.05,
    setPieceType: 'kickoff',
    setPieceTeam: 'home',
    setPieceSpotX: PITCH_W / 2,
    setPieceSpotY: PITCH_H / 2,
    concededTeam: null,
    bannerText: 'Lượt #1 · Nankatsu SC giao bóng',
    bannerSub: 'Quân bài giấy gấp 3D · Đụng cạnh nào phản xạ đúng góc đó',
    bannerColor: '#38BDF8',
    bannerTimer: 2.5,
    shake: 0,
    shockwave: null,
    trail: [],
    bounceMarks: [],
    particles: [],
    skillFlight: null,
    commentary: ['Lượt 1: Tsubasa (Nankatsu SC) đứng sau bóng giao bóng giữa sân.'],
    matchOver: false,
    stepOneTurnBudget: false,
  };

  st.plannedAction = chooseTurnAction(st, startKicker, 'kickoff');
  positionKickerBehindBall(
    startKicker,
    st.ballX,
    st.ballY,
    st.plannedAction.targetX,
    st.plannedAction.targetY
  );
  return st;
}

interface TsubasaMatchViewerProps {
  onInspectSkill?: (skillId: string) => void;
}

/** Vẽ 1 quân bài giấy gấp 2.5D (OBB cardstock tent) đúng tỉ lệ vật lý va chạm */
function drawPaperCard(
  ctx: CanvasRenderingContext2D,
  p: SimPaperPlayer,
  isActiveTurn: boolean,
  isGkRestart: boolean,
  now: number
) {
  const halfW = p.role === 'GK' ? CARD_HALF_W + 4 : CARD_HALF_W;
  const halfD = CARD_HALF_D;

  ctx.save();
  ctx.translate(p.x, p.y);

  // Vòng sáng lượt hiện tại trên mặt cỏ
  if (isActiveTurn) {
    ctx.save();
    ctx.strokeStyle = isGkRestart ? '#38BDF8' : '#FACC15';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, halfW + 7 + Math.sin(now * 0.015) * 2.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Hệ tọa độ xoay của quân bìa giấy (đúng khớp hitbox va chạm OBB!)
  ctx.save();
  ctx.rotate(p.angle);

  // Bóng đổ trên sân cỏ
  ctx.fillStyle = 'rgba(0,0,0,0.34)';
  ctx.beginPath();
  ctx.roundRect(-halfW + 3, -halfD + 5, halfW * 2, halfD * 2, 3);
  ctx.fill();

  // Độ nghiêng lò xo khi bị bóng đập trúng
  const tiltShift = p.tilt * 2.2;

  // Mặt sau / cánh đế gấp của quân giấy (tạo cảm giác bìa gấp chữ A)
  ctx.fillStyle = 'rgba(15,23,42,0.45)';
  ctx.beginPath();
  ctx.roundRect(-halfW, -halfD, halfW * 2, halfD * 2, 2.5);
  ctx.fill();

  // Đường viền bìa giấy trắng (die-cut cardstock outline)
  ctx.fillStyle = p.hitFlash > 0.15 ? '#FEF08A' : p.jerseyPrimary;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(-halfW, -halfD + tiltShift, halfW * 2, halfD * 2 - 2, 2.5);
  ctx.fill();
  ctx.stroke();

  // Sọc màu áo chính giữa mặt bài
  ctx.fillStyle = p.hitFlash > 0.15 ? '#FFFFFF' : p.jerseyAccent;
  ctx.fillRect(-halfW + 2, -2.5 + tiltShift, halfW * 2 - 4, 5);

  // Nếp gấp giấy (crease line ở sống lưng quân bài tạo chiều sâu 3D)
  ctx.strokeStyle = 'rgba(0,0,0,0.28)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-halfW + 2, tiltShift);
  ctx.lineTo(halfW - 2, tiltShift);
  ctx.stroke();

  // Gờ chỉ hướng mặt trước của quân bài giấy (tam giác nhỏ)
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(-4, -halfD + tiltShift - 1);
  ctx.lineTo(4, -halfD + tiltShift - 1);
  ctx.lineTo(0, -halfD + tiltShift - 6);
  ctx.closePath();
  ctx.fill();

  ctx.restore();

  // Số áo thẳng đứng rõ nét
  ctx.fillStyle = p.textColor;
  ctx.strokeStyle = p.textColor === '#FFFFFF' ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.font = '800 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeText(String(p.number), 0, -1);
  ctx.fillText(String(p.number), 0, -1);

  // Tên cầu thủ bên dưới quân bài
  ctx.fillStyle = isActiveTurn ? '#FDE047' : 'rgba(255,255,255,0.9)';
  ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(p.name, 0, halfW + 7);

  if (isActiveTurn && isGkRestart) {
    ctx.fillStyle = '#38BDF8';
    ctx.font = '800 10px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('GK CẦM BÓNG', 0, -halfW - 9);
  }

  ctx.restore();
}

export const TsubasaMatchViewer: React.FC<TsubasaMatchViewerProps> = ({
  onInspectSkill,
}) => {
  const [formations, setFormations] = useState<SavedFormations>(() => loadSavedFormations());
  const [showFormationEditor, setShowFormationEditor] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<MatchStateRef>(createInitialMatchState(formations));
  const formationsRef = useRef<SavedFormations>(formations);
  const pausedRef = useRef(false);
  const speedRef = useRef<1 | 2>(1);
  const autoCinematicRef = useRef(true);
  const cinematicDurationRef = useRef<number>(6.5);
  const pendingSkillLaunchRef = useRef<{
    player: SimPaperPlayer;
    action: PlannedTurnAction;
  } | null>(null);

  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [autoCinematic, setAutoCinematic] = useState(true);
  const [cinematicDuration, setCinematicDuration] = useState<number>(6.5);
  const [muted, setMuted] = useState(false);
  const [activeCinematic, setActiveCinematic] = useState<{
    player: TsubasaPlayerDef;
    skill: TsubasaSkillDef;
  } | null>(null);

  const [stats, setStats] = useState<HudStats>({
    homeScore: 0,
    awayScore: 0,
    turnNumber: 1,
    minute: 0,
    homeTurnPct: 50,
    homeShots: 0,
    awayShots: 0,
    homePasses: 0,
    awayPasses: 0,
    homeSkills: 0,
    awaySkills: 0,
    throwIns: 0,
    corners: 0,
    goalKicks: 0,
    totalBounces: 0,
    activeName: 'Tsubasa',
    activeTeam: 'home',
    activeActionLabel: 'Chuyền bóng',
    commentary: ['Lượt 1: Tsubasa (Nankatsu SC) đứng sau bóng giao bóng giữa sân.'],
    matchOver: false,
  });

  useEffect(() => {
    formationsRef.current = formations;
  }, [formations]);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    autoCinematicRef.current = autoCinematic;
  }, [autoCinematic]);

  useEffect(() => {
    cinematicDurationRef.current = cinematicDuration;
  }, [cinematicDuration]);

  const addLog = (st: MatchStateRef, text: string) => {
    const entry = `Lượt ${st.turnNumber}: ${text}`;
    st.commentary = [entry, ...st.commentary].slice(0, 6);
  };

  const spawnBurst = (
    st: MatchStateRef,
    x: number,
    y: number,
    color: string,
    count: number,
    power = 180
  ) => {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const sp = power * (0.35 + Math.random() * 0.75);
      st.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.4,
        color,
        size: 2 + Math.random() * 3.5,
      });
    }
  };

  const executePlannedKick = (player: SimPaperPlayer, action: PlannedTurnAction) => {
    const st = stateRef.current;
    const dx = action.targetX - st.ballX;
    const dy = action.targetY - st.ballY;
    const dist = Math.hypot(dx, dy) || 1;

    st.ballVx = (dx / dist) * action.speed;
    st.ballVy = (dy / dist) * action.speed;
    st.ballZ = 4;
    st.ballVz = action.loft;
    st.ballTravelTime = 0;
    st.bouncesThisTurn = 0;
    st.lastKickerId = player.id;
    st.lastHitCardId = player.id;
    st.lastHitCooldown = 0.14;
    st.lastTouchTeam = player.team;
    st.plannedAction = null;
    st.setPieceType = null;
    st.phase = 'ball_moving';

    // Hiệu ứng bật nhún của thẻ giấy khi ra chân sút bóng
    player.tiltVel = -8.5;
    player.hitFlash = 0.5;

    const isShot =
      action.type === 'shoot' ||
      action.type === 'skill' ||
      action.type === 'corner_shoot' ||
      action.type === 'throw_shoot';
    if (isShot) {
      if (player.team === 'home') st.homeShots += 1;
      else st.awayShots += 1;
    } else {
      if (player.team === 'home') st.homePasses += 1;
      else st.awayPasses += 1;
    }

    if (action.type === 'skill' && action.skill) {
      const spec = getSkillEffectSpec(action.skill.id);
      player.spirit = 15;
      if (player.team === 'home') st.homeSkills += 1;
      else st.awaySkills += 1;
      st.skillFlight = {
        skill: action.skill,
        spec,
        shooterTeam: player.team,
        time: 0,
        active: true,
      };
      st.shake = 12 * spec.pitchVfx.screenShakeIntensity;
      st.shockwave = {
        x: st.ballX,
        y: st.ballY,
        r: 12,
        color: spec.primaryColor,
        alpha: 1,
      };
      st.bannerText = `${action.skill.name.toUpperCase()}!`;
      st.bannerSub = `${player.name} — ${spec.pitchVfx.postShotLabel}`;
      st.bannerColor = spec.primaryColor;
      st.bannerTimer = 2.4;
      spawnBurst(
        st,
        st.ballX,
        st.ballY,
        spec.primaryColor,
        spec.pitchVfx.particleCount,
        240
      );
      addLog(st, `${player.name} tung ${action.skill.name} (${action.skill.viName})!`);
    } else {
      st.skillFlight = null;
      player.spirit = Math.min(100, player.spirit + 16);
      const label = ACTION_LABEL_VI[action.type];
      addLog(st, `${player.name} thực hiện: ${label}.`);
    }
  };

  const startTurnForPlayer = (
    st: MatchStateRef,
    kicker: SimPaperPlayer,
    setPiece: SetPieceType | null,
    advanceTurnCounter = true
  ) => {
    if (advanceTurnCounter) {
      st.turnNumber += 1;
      if (st.turnNumber > MAX_TURNS) {
        st.phase = 'full_time';
        st.matchOver = true;
        st.bannerText = 'HẾT GIỜ!';
        st.bannerSub =
          st.homeScore > st.awayScore
            ? `Nankatsu SC thắng ${st.homeScore}-${st.awayScore}!`
            : st.awayScore > st.homeScore
            ? `World All-Stars thắng ${st.awayScore}-${st.homeScore}!`
            : `Hai đội hòa nhau ${st.homeScore}-${st.awayScore}!`;
        st.bannerColor = '#FACC15';
        st.bannerTimer = 15;
        addLog(st, `Hết ${MAX_TURNS} lượt! Chung cuộc ${st.homeScore} - ${st.awayScore}.`);
        return;
      }
      if (kicker.team === 'home') st.homeTurns += 1;
      else st.awayTurns += 1;
    }

    st.players.forEach((p) => {
      if (p.role !== 'GK') {
        p.spirit = Math.min(100, p.spirit + 6);
      }
    });

    st.activePlayerId = kicker.id;
    st.activeTeam = kicker.team;
    st.setPieceType = setPiece;
    st.phase = 'turn_aiming';
    st.phaseTimer = 1.05;
    st.plannedAction = chooseTurnAction(st, kicker, setPiece);
    st.skillFlight = null;

    if (kicker.role === 'GK' && setPiece !== 'corner_kick' && setPiece !== 'throw_in') {
      const lookDir = kicker.team === 'home' ? 1 : -1;
      st.ballX = kicker.x + lookDir * (BALL_R + CARD_HALF_D + 5);
      st.ballY = kicker.y;
    }

    if (st.plannedAction.type !== 'gk_restart') {
      assignRandomTurnPositions(st, kicker.id, st.ballX, st.ballY);
    }

    positionKickerBehindBall(
      kicker,
      st.ballX,
      st.ballY,
      st.plannedAction.targetX,
      st.plannedAction.targetY
    );

    st.ballVx = 0;
    st.ballVy = 0;
    st.ballZ = 0;
    st.ballVz = 0;

    if (st.stepOneTurnBudget) {
      st.stepOneTurnBudget = false;
      setPaused(true);
    }
  };

  /** Sau bàn thắng: tất cả quân bài quay về đúng đội hình ban đầu, GK đội bị ghi bàn cầm bóng */
  const resetAfterGoalToFormation = (st: MatchStateRef, concededTeam: TeamSide) => {
    const f = formationsRef.current;
    const targetSlots = {
      home: f.home,
      away: f.away,
    };

    st.players.forEach((p) => {
      const slot = targetSlots[p.team].find((s) => s.id === p.id);
      if (slot) {
        const homeCoords = toPitchCoords(slot, p.team, PITCH_W, PITCH_H);
        p.homeX = homeCoords.x;
        p.homeY = homeCoords.y;
        p.role = slot.role;
      }
      p.x = p.homeX;
      p.y = p.homeY;
      p.targetX = p.homeX;
      p.targetY = p.homeY;
      p.angle = baseCardAngleForTeam(p.team);
      p.targetAngle = p.angle;
      p.tilt = 0;
      p.tiltVel = 0;
    });

    const concededGk =
      st.players.find((p) => p.team === concededTeam && p.role === 'GK') ??
      st.players[0];
    const dir = concededTeam === 'home' ? 1 : -1;
    st.ballX = concededGk.x + dir * (BALL_R + CARD_HALF_D + 5);
    st.ballY = concededGk.y;
    st.ballVx = 0;
    st.ballVy = 0;
    st.ballZ = 0;
    st.ballVz = 0;
    st.lastTouchTeam = concededTeam;
    st.concededTeam = null;

    startTurnForPlayer(st, concededGk, null, true);
    const gkAction = chooseTurnAction(st, concededGk, null);
    gkAction.type = 'gk_restart';
    st.plannedAction = gkAction;
    st.players.forEach((p) => {
      if (p.id !== concededGk.id) {
        p.targetX = p.homeX;
        p.targetY = p.homeY;
        p.targetAngle = baseCardAngleForTeam(p.team);
      }
    });
    positionKickerBehindBall(
      concededGk,
      st.ballX,
      st.ballY,
      gkAction.targetX,
      gkAction.targetY
    );
    st.bannerText = `Thủ môn ${concededGk.name} cầm bóng`;
    st.bannerSub = '12 quân bài đã quay về đúng đội hình ban đầu';
    st.bannerColor = concededTeam === 'home' ? '#38BDF8' : '#F97316';
    st.bannerTimer = 2.6;
    addLog(st, `Đội hình quay về vị trí ban đầu. Thủ môn ${concededGk.name} cầm bóng phát lại.`);
  };

  const handleCinematicComplete = () => {
    const pending = pendingSkillLaunchRef.current;
    pendingSkillLaunchRef.current = null;
    setActiveCinematic(null);
    if (pending) {
      executePlannedKick(pending.player, pending.action);
    }
  };

  const handleForceSkillNow = () => {
    const st = stateRef.current;
    if (st.matchOver || activeCinematic || st.phase === 'goal_pause') return;
    const kicker =
      st.players.find((p) => p.id === st.activePlayerId && p.role !== 'GK') ??
      st.players.find((p) => p.team === st.activeTeam && p.role !== 'GK') ??
      st.players[5];
    kicker.spirit = 100;
    st.activePlayerId = kicker.id;
    st.activeTeam = kicker.team;
    const skillAction = chooseTurnAction(st, kicker, st.setPieceType, true);
    st.plannedAction = skillAction;
    if (autoCinematicRef.current && skillAction.skill) {
      pendingSkillLaunchRef.current = { player: kicker, action: skillAction };
      setActiveCinematic({
        player: kicker.tsubasaDef,
        skill: skillAction.skill,
      });
    } else {
      executePlannedKick(kicker, skillAction);
    }
  };

  const handleStepNextTurn = () => {
    const st = stateRef.current;
    if (st.matchOver || activeCinematic) return;
    st.stepOneTurnBudget = true;
    setPaused(false);
  };

  const handleRestartMatch = () => {
    pendingSkillLaunchRef.current = null;
    setActiveCinematic(null);
    stateRef.current = createInitialMatchState(formationsRef.current);
    setPaused(false);
  };

  const handleApplyFormations = (next: SavedFormations, resetMatch: boolean) => {
    saveFormations(next);
    formationsRef.current = next;
    setFormations(next);
    setShowFormationEditor(false);
    if (resetMatch) {
      pendingSkillLaunchRef.current = null;
      setActiveCinematic(null);
      stateRef.current = createInitialMatchState(next);
      setPaused(false);
    } else {
      const st = stateRef.current;
      st.players.forEach((p) => {
        const list = p.team === 'home' ? next.home : next.away;
        const slot = list.find((s) => s.id === p.id);
        if (slot) {
          const coords = toPitchCoords(slot, p.team, PITCH_W, PITCH_H);
          p.homeX = coords.x;
          p.homeY = coords.y;
          p.role = slot.role;
        }
      });
      st.bannerText = 'Đã lưu đội hình mới!';
      st.bannerSub = 'Sau bàn thắng tiếp theo 12 quân bài sẽ về vị trí vừa xếp';
      st.bannerColor = '#38BDF8';
      st.bannerTimer = 2.2;
    }
  };

  // Vòng lặp vật lý sub-stepped OBB phản xạ đúng góc + render quân bài giấy 2.5D
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastMs = performance.now();
    let hudSyncAccum = 0;

    const loop = (now: number) => {
      const rawDt = Math.min(0.05, (now - lastMs) / 1000);
      lastMs = now;
      const st = stateRef.current;

      const isFrozen =
        pausedRef.current || Boolean(pendingSkillLaunchRef.current) || st.matchOver;
      const dt = isFrozen ? 0 : rawDt * speedRef.current;

      if (dt > 0) {
        if (st.bannerTimer > 0) st.bannerTimer = Math.max(0, st.bannerTimer - dt);
        if (st.shake > 0) st.shake = Math.max(0, st.shake - dt * 28);
        if (st.lastHitCooldown > 0) st.lastHitCooldown = Math.max(0, st.lastHitCooldown - dt);
        if (st.shockwave) {
          st.shockwave.r += dt * 420;
          st.shockwave.alpha -= dt * 2.2;
          if (st.shockwave.alpha <= 0) st.shockwave = null;
        }

        // Particles, trails & reflection marks
        st.particles = st.particles.filter((pt) => {
          pt.life += dt;
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vx *= 0.94;
          pt.vy *= 0.94;
          return pt.life < pt.maxLife;
        });
        st.trail = st.trail.filter((tr) => {
          tr.age += dt;
          return tr.age < 0.6;
        });
        st.bounceMarks = st.bounceMarks.filter((bm) => {
          bm.life += dt;
          return bm.life < bm.maxLife;
        });

        // Cập nhật mượt vị trí, góc xoay & dao động nghiêng của 12 quân bài giấy
        st.players.forEach((p) => {
          p.x += (p.targetX - p.x) * Math.min(1, dt * 5.4);
          p.y += (p.targetY - p.y) * Math.min(1, dt * 5.4);
          // Nội suy góc ngắn nhất
          let diff = p.targetAngle - p.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          p.angle += diff * Math.min(1, dt * 5.8);

          // Dao động lò xo của tờ bìa giấy sau va chạm
          p.hitFlash = Math.max(0, p.hitFlash - dt * 3.4);
          const springForce = -p.tilt * 140 - p.tiltVel * 14;
          p.tiltVel += springForce * dt;
          p.tilt += p.tiltVel * dt;
        });

        if (st.phase === 'goal_pause') {
          st.phaseTimer -= dt;
          if (st.phaseTimer <= 0) {
            resetAfterGoalToFormation(st, st.concededTeam ?? 'home');
          }
        } else if (st.phase === 'set_piece_setup') {
          st.phaseTimer -= dt;
          st.ballX = st.setPieceSpotX;
          st.ballY = st.setPieceSpotY;
          st.ballVx = 0;
          st.ballVy = 0;
          st.ballZ = 0;
          if (st.phaseTimer <= 0) {
            const taker =
              st.setPieceType === 'goal_kick'
                ? st.players.find(
                    (p) => p.team === st.setPieceTeam && p.role === 'GK'
                  ) ?? st.players[0]
                : findClosestPlayer(
                    st.players,
                    st.setPieceSpotX,
                    st.setPieceSpotY,
                    st.setPieceTeam,
                    true
                  );
            startTurnForPlayer(st, taker, st.setPieceType, true);
          }
        } else if (st.phase === 'turn_aiming') {
          st.phaseTimer -= dt;
          if (st.phaseTimer <= 0) {
            const kicker =
              st.players.find((p) => p.id === st.activePlayerId) ??
              st.players[0];
            const action =
              st.plannedAction ?? chooseTurnAction(st, kicker, st.setPieceType);
            if (action.type === 'skill' && action.skill && autoCinematicRef.current) {
              pendingSkillLaunchRef.current = { player: kicker, action };
              setActiveCinematic({
                player: kicker.tsubasaDef,
                skill: action.skill,
              });
            } else {
              executePlannedKick(kicker, action);
            }
          }
        } else if (st.phase === 'ball_moving') {
          // Chia 4 sub-steps để bóng tốc độ cao KHÔNG xuyên thủng quân bài giấy hay cột dọc!
          const SUB_STEPS = 4;
          const subDt = dt / SUB_STEPS;

          for (let step = 0; step < SUB_STEPS; step++) {
            if (st.phase !== 'ball_moving') break;
            st.ballTravelTime += subDt;

            if (st.skillFlight?.active) {
              const sf = st.skillFlight;
              sf.time += subDt;
              const speedMag = Math.hypot(st.ballVx, st.ballVy) || 1;
              const perpX = -st.ballVy / speedMag;
              const perpY = st.ballVx / speedMag;
              const curveAccel = sf.spec.curveForce * 175;
              const wobble =
                sf.spec.knuckleWobble * Math.sin(sf.time * 28) * 185;
              st.ballVx += perpX * (curveAccel + wobble) * subDt;
              st.ballVy += perpY * (curveAccel + wobble) * subDt;
            }

            st.ballX += st.ballVx * subDt;
            st.ballY += st.ballVy * subDt;
            const friction = st.skillFlight?.active ? 0.78 : 0.56;
            st.ballVx *= Math.pow(friction, subDt);
            st.ballVy *= Math.pow(friction, subDt);

            // Chuyển động độ cao bóng 3D (có nảy mặt sân!)
            st.ballZ += st.ballVz * subDt;
            st.ballVz -= 260 * subDt;
            if (st.ballZ < 0) {
              st.ballZ = 0;
              st.ballVz = Math.abs(st.ballVz) * 0.42;
            }

            // 1. Va chạm OBB quân bài giấy — PHẢN XẠ ĐÚNG GÓC TỚI = GÓC PHẢN XẠ!
            for (const card of st.players) {
              if (card.id === st.lastKickerId && st.ballTravelTime < 0.16) continue;
              if (card.id === st.lastHitCardId && st.lastHitCooldown > 0) continue;

              const res = resolvePaperCardOBBCollision(st, card);
              if (res.hit) {
                st.lastHitCardId = card.id;
                st.lastHitCooldown = 0.06;
                st.lastTouchTeam = card.team;
                st.bouncesThisTurn += 1;
                st.totalBounces += 1;
                st.shake = Math.max(st.shake, Math.min(7, res.speed / 85));
                spawnBurst(
                  st,
                  res.hitX,
                  res.hitY,
                  card.team === 'home' ? '#38BDF8' : '#F97316',
                  10,
                  140
                );
                addLog(
                  st,
                  `Bóng đập cạnh giấy ${card.name} (#${card.number}) và nảy phản xạ!`
                );
              }
            }

            // 2. Va chạm 4 cột dọc khung thành — PHẢN XẠ ĐÚNG PHÁP TUYẾN TRÒN!
            if (st.ballZ < CARD_HEIGHT + 10) {
              for (const post of GOALPOSTS) {
                const dx = st.ballX - post.x;
                const dy = st.ballY - post.y;
                const dist = Math.hypot(dx, dy);
                const minDist = BALL_R + POST_RADIUS;
                if (dist > 0.001 && dist < minDist) {
                  const nx = dx / dist;
                  const ny = dy / dist;
                  st.ballX += nx * (minDist - dist);
                  st.ballY += ny * (minDist - dist);
                  const vn = st.ballVx * nx + st.ballVy * ny;
                  if (vn < 0) {
                    const inVx = st.ballVx;
                    const inVy = st.ballVy;
                    st.ballVx -= (1 + POST_RESTITUTION) * vn * nx;
                    st.ballVy -= (1 + POST_RESTITUTION) * vn * ny;
                    st.totalBounces += 1;
                    st.shake = Math.max(st.shake, 7);
                    st.bounceMarks.push({
                      x: post.x + nx * POST_RADIUS,
                      y: post.y + ny * POST_RADIUS,
                      nx,
                      ny,
                      inVx,
                      inVy,
                      outVx: st.ballVx,
                      outVy: st.ballVy,
                      life: 0,
                      maxLife: 1.5,
                      color: '#FDE047',
                    });
                    spawnBurst(st, post.x, post.y, '#FDE047', 16, 175);
                    addLog(st, `Xà / Cột dọc! Bóng đập cột nảy ra theo đúng góc!`);
                  }
                }
              }
            }

            // 3. Kiểm tra GHI BÀN
            if (
              st.phase === 'ball_moving' &&
              st.ballY > GOAL_TOP + POST_RADIUS * 0.5 &&
              st.ballY < GOAL_BOTTOM - POST_RADIUS * 0.5
            ) {
              if (st.ballX <= 12) {
                st.awayScore += 1;
                st.phase = 'goal_pause';
                st.concededTeam = 'home';
                st.phaseTimer = 1.9;
                st.shake = 16;
                spawnBurst(st, 18, st.ballY, '#F97316', 44, 290);
                st.bannerText = 'VÀOOO! WORLD ALL-STARS!';
                st.bannerSub = st.skillFlight
                  ? `Siêu phẩm ${st.skillFlight.skill.name}!`
                  : '12 quân bài quay về đội hình & GK Genzo cầm bóng';
                st.bannerColor = '#F97316';
                st.bannerTimer = 2.0;
                addLog(st, `VÀOOO! World All-Stars ghi bàn (${st.homeScore}-${st.awayScore})!`);
                st.skillFlight = null;
                break;
              } else if (st.ballX >= PITCH_W - 12) {
                st.homeScore += 1;
                st.phase = 'goal_pause';
                st.concededTeam = 'away';
                st.phaseTimer = 1.9;
                st.shake = 16;
                spawnBurst(st, PITCH_W - 18, st.ballY, '#38BDF8', 44, 290);
                st.bannerText = 'VÀOOO! NANKATSU SC!';
                st.bannerSub = st.skillFlight
                  ? `Siêu phẩm ${st.skillFlight.skill.name}!`
                  : '12 quân bài quay về đội hình & GK Ken cầm bóng';
                st.bannerColor = '#38BDF8';
                st.bannerTimer = 2.0;
                addLog(st, `VÀOOO! Nankatsu SC ghi bàn (${st.homeScore}-${st.awayScore})!`);
                st.skillFlight = null;
                break;
              }
            }

            // 4. PHẠT GÓC hoặc PHÁT BÓNG LÊN (ưu tiên kiểm tra trước sút biên!)
            if (
              st.phase === 'ball_moving' &&
              (st.ballX < 14 || st.ballX > PITCH_W - 14) &&
              (st.ballY <= GOAL_TOP || st.ballY >= GOAL_BOTTOM)
            ) {
              const defendingTeam: TeamSide = st.ballX < 14 ? 'home' : 'away';
              if (st.lastTouchTeam === defendingTeam) {
                st.corners += 1;
                const attackingTeam: TeamSide =
                  defendingTeam === 'home' ? 'away' : 'home';
                st.setPieceType = 'corner_kick';
                st.setPieceTeam = attackingTeam;
                st.setPieceSpotX = defendingTeam === 'home' ? 22 : PITCH_W - 22;
                st.setPieceSpotY = st.ballY < PITCH_H / 2 ? 22 : PITCH_H - 22;
                st.bannerText = 'PHẠT GÓC (CORNER KICK)';
                st.bannerSub = `Cầu thủ ${
                  attackingTeam === 'home' ? 'Nankatsu SC' : 'World All-Stars'
                } được sút hoặc chuyền góc`;
                st.bannerColor = '#FACC15';
                addLog(st, `Phạt góc cho ${attackingTeam === 'home' ? 'Nankatsu SC' : 'World All-Stars'}!`);
              } else {
                st.goalKicks += 1;
                st.setPieceType = 'goal_kick';
                st.setPieceTeam = defendingTeam;
                st.setPieceSpotX = defendingTeam === 'home' ? 56 : PITCH_W - 56;
                st.setPieceSpotY = PITCH_H / 2;
                st.bannerText = 'PHÁT BÓNG LÊN (GOAL KICK)';
                st.bannerSub = 'Bóng đi chệch cầu môn.';
                st.bannerColor = '#94A3B8';
                addLog(st, `Bóng chệch cột — Thủ môn phát bóng lên.`);
              }
              st.phase = 'set_piece_setup';
              st.phaseTimer = 0.85;
              st.skillFlight = null;
              st.bannerTimer = 2.0;
              break;
            }

            // 5. SÚT BIÊN (THROW-IN)
            if (
              st.phase === 'ball_moving' &&
              (st.ballY < 14 || st.ballY > PITCH_H - 14)
            ) {
              st.throwIns += 1;
              const takingTeam: TeamSide =
                st.lastTouchTeam === 'home' ? 'away' : 'home';
              st.setPieceType = 'throw_in';
              st.setPieceTeam = takingTeam;
              st.setPieceSpotX = Math.max(40, Math.min(PITCH_W - 40, st.ballX));
              st.setPieceSpotY = st.ballY < 14 ? 20 : PITCH_H - 20;
              st.phase = 'set_piece_setup';
              st.phaseTimer = 0.85;
              st.skillFlight = null;
              st.bannerText = 'SÚT BIÊN (THROW-IN)';
              st.bannerSub =
                takingTeam === 'home'
                  ? 'Nankatsu SC được sút hoặc chuyền biên'
                  : 'World All-Stars được sút hoặc chuyền biên';
              st.bannerColor = '#2DD4BF';
              st.bannerTimer = 1.9;
              addLog(st, `Bóng vượt biên dọc — ${takingTeam === 'home' ? 'Nankatsu SC' : 'World All-Stars'} đá biên.`);
              break;
            }
          }

          // Ghi vệt sáng đường bóng mỗi frame
          if (st.phase === 'ball_moving') {
            if (st.skillFlight?.active) {
              st.trail.push({
                x: st.ballX,
                y: st.ballY - st.ballZ * 0.5,
                age: 0,
                color: st.skillFlight.spec.primaryColor,
              });
              if (Math.random() < 0.7) {
                st.particles.push({
                  x: st.ballX,
                  y: st.ballY - st.ballZ * 0.5,
                  vx: (Math.random() - 0.5) * 65,
                  vy: (Math.random() - 0.5) * 65,
                  life: 0,
                  maxLife: 0.35,
                  color: st.skillFlight.spec.primaryColor,
                  size: 2.5 + Math.random() * 2.5,
                });
              }
            } else {
              st.trail.push({
                x: st.ballX,
                y: st.ballY - st.ballZ * 0.5,
                age: 0,
                color: 'rgba(255,255,255,0.55)',
              });
            }

            // Khi bóng dừng lăn -> CẦU THỦ GẦN BÓNG NHẤT nhận lượt tiếp theo!
            const ballSpeed = Math.hypot(st.ballVx, st.ballVy);
            if (ballSpeed < 22 && st.ballTravelTime > 0.25) {
              const closest = findClosestPlayer(st.players, st.ballX, st.ballY);
              st.lastTouchTeam = closest.team;
              st.skillFlight = null;
              addLog(
                st,
                `Bóng dừng gần ${closest.name} (${
                  closest.team === 'home' ? 'Nankatsu' : 'World'
                }) — đến lượt!`
              );
              startTurnForPlayer(st, closest, null, true);
            }
          }
        }
      }

      // === RENDER BÀN ĐẤU BÓNG GIẤY 2.5D ===
      ctx.save();
      if (st.shake > 0.4) {
        ctx.translate(
          (Math.sin(now * 0.09) * st.shake) | 0,
          (Math.cos(now * 0.13) * st.shake) | 0
        );
      }

      ctx.fillStyle = '#0D131F';
      ctx.fillRect(-20, -20, PITCH_W + 40, PITCH_H + 40);

      // Sọc cỏ sân vận động
      const stripeCount = 12;
      const sw = (PITCH_W - 28) / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#14532D' : '#166534';
        ctx.fillRect(14 + i * sw, 14, sw + 0.5, PITCH_H - 28);
      }

      // Vạch sân trắng
      ctx.strokeStyle = 'rgba(255,255,255,0.82)';
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 14, PITCH_W - 28, PITCH_H - 28);

      ctx.beginPath();
      ctx.moveTo(PITCH_W / 2, 14);
      ctx.lineTo(PITCH_W / 2, PITCH_H - 14);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(PITCH_W / 2, PITCH_H / 2, 62, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeRect(14, PITCH_H / 2 - 125, 130, 250);
      ctx.strokeRect(PITCH_W - 144, PITCH_H / 2 - 125, 130, 250);
      ctx.strokeRect(14, PITCH_H / 2 - 66, 48, 132);
      ctx.strokeRect(PITCH_W - 62, PITCH_H / 2 - 66, 48, 132);

      // 4 cung phạt góc
      const rCorner = 18;
      ctx.beginPath();
      ctx.arc(14, 14, rCorner, 0, Math.PI / 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(PITCH_W - 14, 14, rCorner, Math.PI / 2, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(14, PITCH_H - 14, rCorner, -Math.PI / 2, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(PITCH_W - 14, PITCH_H - 14, rCorner, Math.PI, Math.PI * 1.5);
      ctx.stroke();

      // Khung thành & 4 cột dọc vật lý
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.fillRect(2, GOAL_TOP, 12, GOAL_BOTTOM - GOAL_TOP);
      ctx.strokeRect(2, GOAL_TOP, 12, GOAL_BOTTOM - GOAL_TOP);
      ctx.fillRect(PITCH_W - 14, GOAL_TOP, 12, GOAL_BOTTOM - GOAL_TOP);
      ctx.strokeRect(PITCH_W - 14, GOAL_TOP, 12, GOAL_BOTTOM - GOAL_TOP);

      GOALPOSTS.forEach((post) => {
        ctx.fillStyle = '#F8FAFC';
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(post.x, post.y, POST_RADIUS, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      // Chấm neo vị trí đội hình gốc
      st.players.forEach((p) => {
        ctx.fillStyle =
          p.team === 'home' ? 'rgba(56,189,248,0.22)' : 'rgba(249,115,22,0.22)';
        ctx.beginPath();
        ctx.arc(p.homeX, p.homeY, 3.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // Vòng đánh dấu tình huống bóng chết
      if (
        st.phase === 'set_piece_setup' ||
        (st.phase === 'turn_aiming' &&
          (st.setPieceType === 'corner_kick' || st.setPieceType === 'throw_in'))
      ) {
        ctx.save();
        ctx.strokeStyle =
          st.setPieceType === 'corner_kick' ? '#FACC15' : '#2DD4BF';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(
          st.setPieceSpotX,
          st.setPieceSpotY,
          16 + Math.sin(now * 0.015) * 4,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      }

      // Mũi tên ngắm chiến thuật khi chuẩn bị sút / chuyền
      if (st.phase === 'turn_aiming' && st.plannedAction) {
        const act = st.plannedAction;
        const aimColor =
          act.type === 'skill' && act.skill
            ? act.skill.auraHex
            : act.type === 'shoot' ||
              act.type === 'corner_shoot' ||
              act.type === 'throw_shoot'
            ? '#F97316'
            : '#38BDF8';
        ctx.save();
        ctx.setLineDash([8, 6]);
        ctx.strokeStyle = aimColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(st.ballX, st.ballY);
        ctx.lineTo(act.targetX, act.targetY);
        ctx.stroke();

        ctx.setLineDash([]);
        ctx.strokeStyle = aimColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(act.targetX, act.targetY, 10 + Math.sin(now * 0.02) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Dấu hiệu va chạm phản xạ ĐÚNG GÓC (góc tới -> pháp tuyến -> góc phản xạ!)
      st.bounceMarks.forEach((bm) => {
        const a = Math.max(0, 1 - bm.life / bm.maxLife);
        ctx.save();
        ctx.globalAlpha = a;

        // Vòng xung kích nhỏ tại điểm đụng
        ctx.strokeStyle = bm.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(bm.x, bm.y, 7 + (1 - a) * 18, 0, Math.PI * 2);
        ctx.stroke();

        // Pháp tuyến bề mặt (nét đứt trắng)
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(bm.x, bm.y);
        ctx.lineTo(bm.x + bm.nx * 26, bm.y + bm.ny * 26);
        ctx.stroke();

        // Tia phản xạ (nét liền màu rực)
        const outMag = Math.hypot(bm.outVx, bm.outVy) || 1;
        ctx.setLineDash([]);
        ctx.strokeStyle = bm.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(bm.x, bm.y);
        ctx.lineTo(bm.x + (bm.outVx / outMag) * 32, bm.y + (bm.outVy / outMag) * 32);
        ctx.stroke();
        ctx.restore();
      });

      // Sóng xung kích khi tung skill
      if (st.shockwave) {
        ctx.save();
        ctx.strokeStyle = st.shockwave.color;
        ctx.globalAlpha = Math.max(0, st.shockwave.alpha);
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(st.shockwave.x, st.shockwave.y, st.shockwave.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Vệt sáng đường bóng
      if (st.trail.length > 1) {
        ctx.save();
        for (let i = 1; i < st.trail.length; i++) {
          const a = st.trail[i - 1];
          const b = st.trail[i];
          const alpha = Math.max(0, 1 - b.age / 0.6);
          ctx.strokeStyle = b.color;
          ctx.globalAlpha = alpha * (st.skillFlight?.active ? 0.9 : 0.5);
          ctx.lineWidth = (st.skillFlight?.active ? 11 : 4.5) * alpha;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Hạt VFX
      st.particles.forEach((pt) => {
        ctx.globalAlpha = Math.max(0, 1 - pt.life / pt.maxLife);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // Vẽ 12 QUÂN BÀI GIẤY GẤP 2.5D
      st.players.forEach((p) => {
        const isActiveTurn =
          st.activePlayerId === p.id && st.phase === 'turn_aiming';
        const isGkRestart =
          isActiveTurn && st.plannedAction?.type === 'gk_restart';
        drawPaperCard(ctx, p, isActiveTurn, isGkRestart, now);
      });

      // Vẽ quả bóng (kèm bóng đổ độ cao 3D)
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath();
      ctx.ellipse(st.ballX, st.ballY + 5, BALL_R, BALL_R * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const drawBallY = st.ballY - st.ballZ * 0.5;
      const drawBallR = BALL_R + st.ballZ * 0.08;
      if (st.skillFlight?.active) {
        ctx.save();
        ctx.shadowColor = st.skillFlight.spec.primaryColor;
        ctx.shadowBlur = 18;
        ctx.fillStyle = st.skillFlight.spec.primaryColor;
        ctx.beginPath();
        ctx.arc(st.ballX, drawBallY, drawBallR + 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(st.ballX, drawBallY, drawBallR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Banner nổi giữa sân
      if (st.bannerTimer > 0 && st.bannerText) {
        ctx.save();
        ctx.fillStyle = 'rgba(8, 12, 20, 0.88)';
        const bw = 440;
        const bh = 60;
        const bx = (PITCH_W - bw) / 2;
        const by = 26;
        ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = st.bannerColor;
        ctx.lineWidth = 2.5;
        ctx.strokeRect(bx, by, bw, bh);

        ctx.fillStyle = st.bannerColor;
        ctx.font = 'italic 800 22px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(st.bannerText, PITCH_W / 2, by + 24);

        ctx.fillStyle = '#E2E8F0';
        ctx.font = '500 12px "Plus Jakarta Sans", sans-serif';
        ctx.fillText(st.bannerSub, PITCH_W / 2, by + 45);
        ctx.restore();
      }

      ctx.restore();

      hudSyncAccum += rawDt;
      if (hudSyncAccum >= 0.16) {
        hudSyncAccum = 0;
        const totalTurns = Math.max(1, st.homeTurns + st.awayTurns);
        const activeP = st.players.find((p) => p.id === st.activePlayerId);
        const actionLabel = st.plannedAction
          ? ACTION_LABEL_VI[st.plannedAction.type]
          : st.phase === 'ball_moving'
          ? 'Bóng đang lăn...'
          : st.phase === 'goal_pause'
          ? 'Về lại đội hình!'
          : st.phase === 'full_time'
          ? 'Hết giờ'
          : 'Đang xếp bóng...';

        setStats({
          homeScore: st.homeScore,
          awayScore: st.awayScore,
          turnNumber: st.turnNumber,
          minute: getMinuteFromTurn(st.turnNumber),
          homeTurnPct: Math.round((st.homeTurns / totalTurns) * 100),
          homeShots: st.homeShots,
          awayShots: st.awayShots,
          homePasses: st.homePasses,
          awayPasses: st.awayPasses,
          homeSkills: st.homeSkills,
          awaySkills: st.awaySkills,
          throwIns: st.throwIns,
          corners: st.corners,
          goalKicks: st.goalKicks,
          totalBounces: st.totalBounces,
          activeName: activeP?.name ?? '—',
          activeTeam: st.activeTeam,
          activeActionLabel: actionLabel,
          commentary: [...st.commentary],
          matchOver: st.matchOver,
        });
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="space-y-4">
      {/* Bảng tỷ số phát sóng bóng giấy theo lượt */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/12 bg-[#0B101A] px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="h-3.5 w-3.5 rounded-sm bg-white border border-blue-500" />
            <span className="font-display text-xl font-bold text-white">
              Nankatsu SC
            </span>
          </div>
          <div className="flex items-center gap-2 rounded-lg bg-[#151D2C] px-3 py-1 font-mono text-2xl font-extrabold text-white tabular-nums">
            <span className="text-sky-400">{stats.homeScore}</span>
            <span className="text-slate-500">-</span>
            <span className="text-orange-400">{stats.awayScore}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-display text-xl font-bold text-white">
              World All-Stars
            </span>
            <span className="h-3.5 w-3.5 rounded-sm bg-slate-900 border border-orange-500" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <span className="font-mono font-bold text-amber-300 tabular-nums">
            Lượt {stats.turnNumber}/{MAX_TURNS}
          </span>
          <span className="text-slate-600">|</span>
          <span className="font-mono text-emerald-400 tabular-nums">
            {String(stats.minute).padStart(2, '0')}′
          </span>
          <span className="text-slate-600">|</span>
          <span className="font-mono text-sky-300 tabular-nums">
            Phản xạ giấy: {stats.totalBounces}
          </span>
          <span className="text-slate-600">|</span>
          <span>
            Đến lượt:{' '}
            <strong
              className={
                stats.activeTeam === 'home' ? 'text-sky-300' : 'text-orange-300'
              }
            >
              {stats.activeName}
            </strong>{' '}
            <span className="text-slate-400">({stats.activeActionLabel})</span>
          </span>
        </div>
      </div>

      {/* Trình sắp xếp đội hình 6v6 */}
      {showFormationEditor && (
        <FormationEditor
          initialFormations={formations}
          onApply={handleApplyFormations}
          onClose={() => setShowFormationEditor(false)}
        />
      )}

      {/* Sân thi đấu quân bài giấy gấp 2.5D phản xạ OBB */}
      <div className="overflow-hidden rounded-xl border border-white/15 bg-[#0A0E16] shadow-xl">
        <canvas
          ref={canvasRef}
          width={PITCH_W}
          height={PITCH_H}
          className="h-auto w-full block"
        />
      </div>

      {/* Thanh điều khiển trận đấu & Đội hình */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/12 bg-[#131926] px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setPaused((p) => !p)}
            className="flex items-center gap-1.5 rounded-lg bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-500 cursor-pointer"
          >
            {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            <span>{paused ? 'Tiếp tục' : 'Tạm dừng'}</span>
          </button>

          {paused && (
            <button
              type="button"
              onClick={handleStepNextTurn}
              className="flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
            >
              <SkipForward className="h-3.5 w-3.5" />
              <span>1 lượt tiếp</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleRestartMatch}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0B101A] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Đá lại</span>
          </button>

          <button
            type="button"
            onClick={() => setShowFormationEditor((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
              showFormationEditor
                ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                : 'border-white/15 bg-[#0B101A] text-slate-200 hover:bg-white/10'
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Sắp xếp đội hình</span>
          </button>

          <div className="flex items-center rounded-lg bg-[#0B101A] p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setSpeed(1)}
              className={`rounded-md px-2.5 py-1.5 font-semibold cursor-pointer ${
                speed === 1 ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              1x
            </button>
            <button
              type="button"
              onClick={() => setSpeed(2)}
              className={`rounded-md px-2.5 py-1.5 font-semibold cursor-pointer ${
                speed === 2 ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              2x
            </button>
          </div>

          <button
            type="button"
            onClick={handleForceSkillNow}
            className="flex items-center gap-1.5 rounded-lg bg-orange-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-orange-400 cursor-pointer whitespace-nowrap"
          >
            <Flame className="h-3.5 w-3.5" />
            <span>Kích hoạt Skill ngay</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setAutoCinematic((v) => !v)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-semibold cursor-pointer ${
              autoCinematic
                ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                : 'border-white/15 bg-[#0B101A] text-slate-400'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Video Skill: {autoCinematic ? 'Bật' : 'Tắt'}</span>
          </button>

          <select
            value={cinematicDuration}
            onChange={(e) => setCinematicDuration(Number(e.target.value))}
            aria-label="Thời lượng video skill"
            className="rounded-lg border border-white/15 bg-[#0B101A] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400"
          >
            <option value={5}>Video 5 giây</option>
            <option value={6.5}>Video 6.5 giây</option>
            <option value={8}>Video 8 giây</option>
            <option value={10}>Video 10 giây</option>
          </select>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Bật âm thanh trận đấu' : 'Tắt âm thanh trận đấu'}
            className="rounded-lg border border-white/15 bg-[#0B101A] p-2 text-slate-200 hover:text-white cursor-pointer"
          >
            {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-sky-300" />}
          </button>
        </div>
      </div>

      {/* Diễn biến theo lượt & Thống kê */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <div className="rounded-xl border border-white/10 bg-[#131926] p-4 md:col-span-7">
          <p className="text-xs font-semibold text-white">Diễn biến vật lý &amp; theo lượt</p>
          <div className="mt-2 space-y-1.5 text-xs text-slate-300">
            {stats.commentary.map((line, i) => (
              <p
                key={`${line}_${i}`}
                className={i === 0 ? 'font-medium text-sky-200' : 'text-slate-400'}
              >
                {line}
              </p>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#131926] p-4 text-xs md:col-span-5">
          <p className="font-semibold text-white">Thống kê trận đấu</p>
          <div className="mt-2.5 space-y-2 text-slate-300 font-mono tabular-nums">
            <div className="flex justify-between">
              <span className="text-sky-300">{stats.homeTurnPct}%</span>
              <span className="font-sans text-slate-400">Số lượt cầm bóng</span>
              <span className="text-orange-300">{100 - stats.homeTurnPct}%</span>
            </div>
            <div className="h-1.5 flex overflow-hidden rounded-full bg-[#0B101A]">
              <div
                className="bg-sky-500 transition-all duration-300"
                style={{ width: `${stats.homeTurnPct}%` }}
              />
              <div
                className="bg-orange-500 transition-all duration-300"
                style={{ width: `${100 - stats.homeTurnPct}%` }}
              />
            </div>
            <div className="flex justify-between pt-1">
              <span>{stats.homeShots}</span>
              <span className="font-sans text-slate-400">Sút cầu môn</span>
              <span>{stats.awayShots}</span>
            </div>
            <div className="flex justify-between">
              <span>{stats.homePasses}</span>
              <span className="font-sans text-slate-400">Đường chuyền</span>
              <span>{stats.awayPasses}</span>
            </div>
            <div className="flex justify-between">
              <span>{stats.homeSkills}</span>
              <span className="font-sans text-slate-400">Tuyệt kỹ Skill</span>
              <span>{stats.awaySkills}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-teal-300">{stats.throwIns} biên</span>
              <span className="font-sans text-slate-400">Bóng chết</span>
              <span className="text-amber-300">
                {stats.corners} góc · {stats.goalKicks} phát lên
              </span>
            </div>
            {onInspectSkill && (
              <p className="pt-1 font-sans text-[11px] text-slate-400">
                Vật lý bìa giấy gốc: va chạm hộp xoay OBB 3D (có chiều cao vượt thẻ), phản xạ đúng pháp tuyến cạnh/góc &amp; cột dọc (sub-step 4× mỗi khung hình).
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Video Cut-in 5–10 giây khi dùng tuyệt kỹ */}
      {activeCinematic && (
        <TsubasaSkillCinematic
          player={activeCinematic.player}
          skill={activeCinematic.skill}
          durationSec={cinematicDuration}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          onComplete={handleCinematicComplete}
        />
      )}
    </div>
  );
};
