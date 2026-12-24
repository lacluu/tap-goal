import { ShotTechnique } from '../types/game';

export type TsubasaSkillCategory =
  | 'drive'
  | 'power'
  | 'curve'
  | 'volley'
  | 'knuckle'
  | 'chip';

export interface TsubasaShotTelemetry {
  power: number; // 0..1
  spin: number; // -1..1 (âm = xoáy trái, dương = xoáy phải)
  loft: number; // 0..1 (0 = sệt, 1 = bổng cao)
  angleDeg: number; // -85..85
  edgeOffset: number; // -0.58..0.58
  technique: ShotTechnique;
}

export interface TsubasaSkillSignature {
  power: [number, number]; // ideal min..max
  absSpin: [number, number];
  loft: [number, number];
  absAngle: [number, number];
  preferredTechnique?: ShotTechnique[];
}

export interface TsubasaSkillDef {
  id: string;
  playerId: string;
  name: string;
  viName: string;
  japaneseName?: string;
  category: TsubasaSkillCategory;
  powerRating: number; // 1..100
  curveRating: number; // 1..100
  dropRating: number; // 1..100
  description: string;
  quote: string;
  auraHex: string;
  secondaryHex: string;
  signature: TsubasaSkillSignature;
  sampleTelemetry: TsubasaShotTelemetry;
}

export interface TsubasaPlayerDef {
  id: string;
  name: string;
  viNickname: string;
  number: number;
  team: string;
  position: 'FW' | 'MF' | 'DF' | 'GK';
  nationality: string;
  ovr: number;
  jerseyPrimary: string;
  jerseySecondary: string;
  jerseyAccent: string;
  textColor?: string;
  stats: {
    power: number;
    curve: number;
    technique: number;
    speed: number;
  };
  bio: string;
  skills: TsubasaSkillDef[];
}

export interface SkillRecognitionMatch {
  skill: TsubasaSkillDef;
  player: TsubasaPlayerDef;
  confidence: number; // 0..100
  distance: number;
  reasons: string[];
}

export interface SkillRecognitionResult {
  topMatch: SkillRecognitionMatch;
  alternatives: SkillRecognitionMatch[];
  telemetry: TsubasaShotTelemetry;
  detectedAt: number;
}

export type SkillEffectArchetype =
  | 'drive'
  | 'flying_drive'
  | 'skywing'
  | 'tiger'
  | 'raiju'
  | 'fire'
  | 'knuckle'
  | 'razor'
  | 'eagle'
  | 'boomerang'
  | 'chip'
  | 'falcon'
  | 'tornado'
  | 'miracle';

export type SetPieceType =
  | 'kickoff'
  | 'throw_in'
  | 'corner_kick'
  | 'goal_kick';

export type SkillElementType =
  | 'fire'
  | 'lightning'
  | 'wind'
  | 'water'
  | 'blade'
  | 'ice'
  | 'star'
  | 'void';

export type AuraParticleStyle =
  | 'ember'
  | 'spark'
  | 'vortex'
  | 'droplet'
  | 'slash'
  | 'snowflake'
  | 'star'
  | 'glitch';

export interface SkillEffectSpec {
  skillId: string;
  archetype: SkillEffectArchetype;
  element: SkillElementType;
  elementLabel: string;
  auraParticleStyle: AuraParticleStyle;
  japaneseCallout: string;
  japaneseSfx: [string, string, string];
  recommendedDurationSec: number; // 5..10s
  primaryColor: string;
  secondaryColor: string;
  coreColor: string;
  cutInActs: {
    act1Title: string;
    act2Title: string;
    act3Title: string;
  };
  cinematicMotif: string;
  pitchVfx: {
    trailStyle: 'ribbon' | 'flame' | 'lightning' | 'blade' | 'spiral' | 'feather' | 'sparkle' | 'wobble';
    trailWidth: number;
    particleCount: number;
    shockwaveOnShot: boolean;
    screenShakeIntensity: number; // 0..1
    dropIndicator: boolean;
    postShotLabel: string;
  };
  audioProfile: {
    chargeFreqStart: number;
    chargeFreqEnd: number;
    impactType: 'boom' | 'slash' | 'thunder' | 'whistle';
  };
  ballSpeedMultiplier: number;
  curveForce: number; // -1..1 scaled during flight
  lateDropFactor: number; // 0..1
  knuckleWobble: number; // 0..1
}

export interface SetPieceRuleDef {
  type: SetPieceType;
  viName: string;
  enName: string;
  trigger: string;
  restartSpot: string;
  behavior: string;
  maxDistanceRule: string;
  vfxHint: string;
}

