import { CameraViewPreset } from '../types/game';
import { TsubasaPlayerDef, TsubasaSkillDef } from './types';

export type TsubasaCameraChoice = 'striker' | 'ball' | 'goal' | 'free' | CameraViewPreset;

export type Tsubasa3DActionKind =
  | 'kickoff'
  | 'pass'
  | 'shoot'
  | 'skill'
  | 'corner'
  | 'throw_in'
  | 'goal_kick'
  | 'gk_restart';

export interface Tsubasa3DLogItem {
  id: number;
  turn: number;
  team: 'p1' | 'p2' | 'sys';
  text: string;
}

export interface Tsubasa3DTeamStats {
  shots: number;
  passes: number;
  skills: number;
  corners: number;
  throwIns: number;
}

export interface Tsubasa3DPendingCinematic {
  player: TsubasaPlayerDef;
  skill: TsubasaSkillDef;
  actionNote: string;
}

export interface Tsubasa3DMatchSnapshot {
  active: boolean;
  phase: 'preparing' | 'cinematic' | 'simulating' | 'goal' | 'ended';
  paused: boolean;
  turnNumber: number;
  maxTurns: number;
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  activeTeam: 'p1' | 'p2';
  activeKickerName: string;
  activeKickerNumber: number;
  activeKickerRole: 'GK' | 'DF' | 'MF' | 'FW';
  actionKind: Tsubasa3DActionKind;
  lastEventText: string;
  logs: Tsubasa3DLogItem[];
  pendingCinematic: Tsubasa3DPendingCinematic | null;
  autoCinematic: boolean;
  cinematicDurationSec: number;
  cameraMode: TsubasaCameraChoice;
  homeStats: Tsubasa3DTeamStats;
  awayStats: Tsubasa3DTeamStats;
  homePresetLabel: string;
  awayPresetLabel: string;
  activeSkillTrailHex: string | null;
  activeSkillId: string | null;
  activeSkillPlayerId: string | null;
}

export const TSUBASA_3D_MAX_TURNS = 40;

export function createInitialTsubasa3DSnapshot(): Tsubasa3DMatchSnapshot {
  return {
    active: false,
    phase: 'preparing',
    paused: false,
    turnNumber: 0,
    maxTurns: TSUBASA_3D_MAX_TURNS,
    homeName: 'Nankatsu SC',
    awayName: 'World All-Stars',
    homeScore: 0,
    awayScore: 0,
    activeTeam: 'p1',
    activeKickerName: 'Tsubasa',
    activeKickerNumber: 10,
    activeKickerRole: 'FW',
    actionKind: 'kickoff',
    lastEventText: '',
    logs: [],
    pendingCinematic: null,
    autoCinematic: true,
    cinematicDurationSec: 6.5,
    cameraMode: 'ball',
    homeStats: { shots: 0, passes: 0, skills: 0, corners: 0, throwIns: 0 },
    awayStats: { shots: 0, passes: 0, skills: 0, corners: 0, throwIns: 0 },
    homePresetLabel: '2-2-1',
    awayPresetLabel: '2-2-1',
    activeSkillTrailHex: null,
    activeSkillId: null,
    activeSkillPlayerId: null,
  };
}
