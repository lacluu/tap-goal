import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  GoalRig,
  GoalTargetRig,
  PaperStadiumRig,
  createGoalBlockerGroup,
  createGoalModel,
  createGoalTargetMesh,
  createPaperStadium,
  createSideRailsGroup,
} from '../assets/models';
import {
  createCarpetTexture,
  createContactShadowTexture,
  createPitchMatTexture,
} from '../assets/textures';
import {
  CUP_BRACKET_ROUNDS,
  FULL_MATCH_HALF_SECONDS,
  FULL_MATCH_MAX_PAUSES,
  FULL_MATCH_TURN_SECONDS,
  buildFullMatchSquad,
  getBallVersion,
  getPitchTheme,
  getPlayerVersion,
  getStadiumLightingPreset,
} from '../catalog/items';
import { generateDailyChallenge, getTodayDateKey } from '../levels/dailyGenerator';
import { CollisionManager } from '../engine/CollisionManager';
import { PhysicsEngine } from '../engine/PhysicsEngine';
import { TrajectoryPredictor } from '../engine/TrajectoryPredictor';
import { AudioManager } from '../managers/AudioManager';
import { GameSnapshot, GameStateManager } from '../managers/GameStateManager';
import { LevelManager } from '../managers/LevelManager';
import { LocalStorageManager } from '../managers/LocalStorageManager';
import {
  BALL_RADIUS,
  BallBody,
  CARD_HALF_D,
  CARD_HALF_W,
  CARD_HEIGHT,
  CameraViewPreset,
  CardCollider,
  CustomLevelData,
  FIXED_DT,
  FullMatchFormationId,
  FullMatchOpponent,
  FullMatchPlayerSlot,
  FullMatchState,
  FullMatchTacticalMode,
  GameMode,
  GoalBlockerPanel,
  GoalBlockerPreset,
  GoalTargetDef,
  LevelData,
  MAT_LENGTH,
  MAT_TOP_Y,
  MAT_WIDTH,
  ObstacleCardDef,
  PITCH_LENGTH,
  PITCH_WIDTH,
  PLACEMENT_MAX_DIST,
  PLACEMENT_MIN_DIST,
  PLACEMENT_REACH_MAX,
  PhysicsEvent,
  PlayerVersionDef,
  ReplayCameraAngle,
  ReplayFrame,
  ReplayRecording,
  ReplaySpeed,
  ResolvedWeatherId,
  SaveData,
  SavedShot,
  ShootoutOpponent,
  ShotSetupParams,
  ShotTechnique,
  StadiumLightingId,
  TARGET_GOAL_Z,
  WeatherModeId,
  WindState,
  computeLoftRatioFromDistance,
} from '../types/game';
import { buildShotShareUrl, decodeShotShareCode } from '../utils/shotShare';
import { TSUBASA_PLAYERS } from '../tsubasa/characters';
import { getSkillEffectSpec } from '../tsubasa/effectsSpec';
import {
  FormationSlot,
  SavedFormations,
  loadSavedFormations,
} from '../tsubasa/formations';
import {
  TSUBASA_3D_MAX_TURNS,
  Tsubasa3DActionKind,
  Tsubasa3DMatchSnapshot,
  TsubasaCameraChoice,
  createInitialTsubasa3DSnapshot,
} from '../tsubasa/tsubasa3dTypes';
import { TsubasaPlayerDef, TsubasaSkillDef } from '../tsubasa/types';
import { BallController } from './BallController';
import { CameraController } from './CameraController';
import { PaperPlayerController } from './PaperPlayerController';
import { ReplayController } from './ReplayController';
import { ShotController } from './ShotController';
import { WeatherEffectController } from './WeatherEffectController';

const _dummy = new THREE.Object3D();
const _colorTmp = new THREE.Color();

export type EditorTool =
  | 'ball'
  | 'defender'
  | 'keeper'
  | 'teammate'
  | 'board'
  | 'select'
  | 'erase';

export interface EditorDraft {
  customId: string;
  title: string;
  ballStart: { x: number; z: number };
  obstacles: ObstacleCardDef[];
  sideRails: boolean;
  goalBlocker: GoalBlockerPreset;
  enableGoalTargets?: boolean;
  tool: EditorTool;
  selectedObstacleId: string | null;
}

interface ConfettiPiece {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
}

export class GameController {
  readonly levelManager = new LevelManager();
  readonly storageManager = new LocalStorageManager();
  readonly audioManager = new AudioManager();
  readonly stateManager = new GameStateManager();
  readonly physicsEngine = new PhysicsEngine();
  readonly collisionManager = new CollisionManager();
  readonly trajectoryPredictor = new TrajectoryPredictor();
  readonly shotController = new ShotController();
  readonly replayController = new ReplayController();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private cameraController!: CameraController;
  private playerController!: PaperPlayerController;
  private ballController!: BallController;
  private goalRig!: GoalRig;
  private southGoalRig!: GoalRig;
  private stadiumRig!: PaperStadiumRig;
  private sideRailsGroup!: THREE.Group;
  private goalBlockerRoot = new THREE.Group();
  private goalTargetsRoot = new THREE.Group();
  private goalTargetRigs: GoalTargetRig[] = [];
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private matTopMat!: THREE.MeshStandardMaterial;
  private matTex!: THREE.CanvasTexture;

  private placementZoneRing!: THREE.Mesh;
  private reachZoneRing!: THREE.Mesh;
  private trajectoryDotsMesh!: THREE.InstancedMesh;
  private reboundRingsMesh!: THREE.InstancedMesh;
  private ballTrailMesh!: THREE.InstancedMesh;
  private ballTrailPoints: Array<{ x: number; y: number; z: number; tint: number }> = [];
  private trailSampleAccum = 0;
  private skillAuraMesh!: THREE.InstancedMesh;
  private visualSkillHex: number | null = null;
  private visualSkillSecondaryHex: number | null = null;
  private visualSkillStyle: string | null = null;
  private visualSkillPulse = 0;
  private confettiMesh!: THREE.InstancedMesh;
  private confetti: ConfettiPiece[] = [];

  private currentLevel!: LevelData;
  private colliders: CardCollider[] = [];
  private activeKickerCollider: CardCollider | null = null;
  private goalBlockers: GoalBlockerPanel[] = [];
  private ballBody: BallBody = {
    x: 0,
    y: BALL_RADIUS,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spinY: 0,
  };

  private isSoftwareGl = false;
  private disposed = false;
  private frameId = 0;
  private clock = new THREE.Clock();
  private maxAnisotropy = 1;
  private netShake = 0;
  private crowdExcite = 0;
  private goalScoredThisAttempt = false;
  private settleAfterMissTimer = 0;
  private simElapsedTimer = 0;
  private whiffMissReason: string | null = null;
  private whiffTimer = 0;
  private motionElapsed = 0;
  private shotMotionStart = 0;
  private shotTargetsHit = 0;
  private shotWallPasses = 0;
  private dailyDateKey = '';
  private cupKeeperPose = { x: 0, z: TARGET_GOAL_Z + 0.95, angleDeg: 0 };

  // Map Designer state
  private editorDraft: EditorDraft | null = null;
  private testingCustomDraft: EditorDraft | null = null;
  private activeCustomLevelData: CustomLevelData | null = null;
  private onEditorDraftChange?: (draft: EditorDraft | null) => void;
  private onLevelChange?: (level: LevelData) => void;

  private pointerDownPos: { x: number; y: number } | null = null;
  private pointerChargingOnCard = false;
  private pointerSlingDrag = false;
  private slingPullDist = 0;
  private pointerDraggingKeeper = false;
  private shootoutAdvanceTimeout: number | null = null;
  private fullMatchAdvanceTimeout: number | null = null;
  private cpuTurnTimeout: number | null = null;
  private bonusBannerTimeout: number | null = null;
  private activeCamPreset: CameraViewPreset = 'default';
  private lastGoalSide: 'north' | 'south' = 'north';

  // Dynamic Weather, Wind Gusts & Stadium Lighting state
  private weatherController!: WeatherEffectController;
  private weatherMode: WeatherModeId = 'dynamic';
  private activeWeather: ResolvedWeatherId = 'breezy';
  private lightingPresetId: StadiumLightingId = 'daylight';
  private currentLightingLevel = 0.78;
  private currentWind: WindState = {
    x: 2.2,
    z: -0.4,
    gustStrength: 0.55,
    gustPhase: 0.7,
    speedKmh: 16,
    angleDeg: 100,
  };
  private targetWind: WindState = { ...this.currentWind };
  private rolledWeatherStageKey: string | null = null;
  private currentLightningFlash = 0;
  private windHudSyncTimer = 0;

  // Disposable texture/env references
  private disposables: Array<{ dispose: () => void }> = [];
  private onSaveDataChange?: (save: SaveData) => void;
  private onWebglError?: () => void;

  // --- Isolated 3D Captain Tsubasa AI vs AI Spectator Mode ---
  private tsubasa3DActive = false;
  private tsubasa3DSnapshot: Tsubasa3DMatchSnapshot = createInitialTsubasa3DSnapshot();
  private tsubasa3DListeners = new Set<(snap: Tsubasa3DMatchSnapshot) => void>();
  private tsubasa3DFm: FullMatchState | null = null;
  private tsubasa3DSlotMeta = new Map<
    string,
    {
      tsubasaId: string;
      team: 'p1' | 'p2';
      jerseyPrimary: string;
      jerseyAccent: string;
      textColor: string;
    }
  >();
  private tsubasa3DBallSpot = { x: 0, z: 0 };
  private tsubasa3DLastTouchTeam: 'p1' | 'p2' = 'p1';
  private tsubasa3DPendingLaunch: {
    angleRad: number;
    sx: number;
    sz: number;
    power: number;
    loftRatio: number;
    technique: ShotTechnique;
    skill?: TsubasaSkillDef;
    player?: TsubasaPlayerDef;
    actionKind: Tsubasa3DActionKind;
    commentary: string;
  } | null = null;
  private tsubasa3DAdvanceTimer: number | null = null;
  private tsubasa3DLogSeq = 0;
  private tsubasa3DForceSkillNext = false;

  constructor(
    private readonly container: HTMLElement,
    callbacks: {
      onSaveDataChange?: (save: SaveData) => void;
      onWebglError?: () => void;
      onEditorDraftChange?: (draft: EditorDraft | null) => void;
      onLevelChange?: (level: LevelData) => void;
    }
  ) {
    this.onSaveDataChange = callbacks.onSaveDataChange;
    this.onWebglError = callbacks.onWebglError;
    this.onEditorDraftChange = callbacks.onEditorDraftChange;
    this.onLevelChange = callbacks.onLevelChange;

    const save = this.storageManager.load();
    this.audioManager.setMuted(save.soundMuted);
    this.audioManager.setHapticsEnabled(save.hapticsEnabled !== false);
  }

  init(): boolean {
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      this.onWebglError?.();
      return false;
    }

    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);
    this.renderer.domElement.addEventListener(
      'pointerdown',
      () => this.audioManager.unlock(),
      { passive: true }
    );

    this.maxAnisotropy = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy()
    );

    // Scene & Studio Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcfd4dc);
    this.scene.fog = null;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = envTex;
    this.disposables.push(envTex);
    pmrem.dispose();

    this.cameraController = new CameraController(
      this.renderer.domElement,
      width / Math.max(1, height),
      this.isSoftwareGl
    );
    this.cameraController.setOnUserOrbitStart(() => {
      if (this.replayController.isPlaying()) {
        this.replayController.setCameraAngle('free');
        this.stateManager.setReplayAngle('free');
      }
    });

    const save = this.storageManager.load();

    // 3-Point Warm/Cool Tabletop Lighting (matte & glare-free via adjustable lightingLevel)
    this.hemiLight = new THREE.HemisphereLight(0xf6f9ff, 0x8d887e, 0.82);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff4e2, 1.42);
    this.keyLight.position.set(24.0, 40.0, 26.0);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 132;
    this.keyLight.shadow.camera.left = -44;
    this.keyLight.shadow.camera.right = 44;
    this.keyLight.shadow.camera.top = 44;
    this.keyLight.shadow.camera.bottom = -44;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xdbeafe, 0.46);
    this.rimLight.position.set(-26, 20, -30);
    this.scene.add(this.rimLight);

    // Tabletop floor & printed pitch mat
    const carpetTex = createCarpetTexture(this.maxAnisotropy);
    const floorGeo = new THREE.PlaneGeometry(200, 200);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      map: carpetTex,
      roughness: 0.94,
      metalness: 0.0,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.receiveShadow = true;
    this.scene.add(floorMesh);
    this.disposables.push(carpetTex, floorGeo, floorMat);

    const pitchTheme = getPitchTheme(save.selectedPitchId);
    this.matTex = createPitchMatTexture(this.maxAnisotropy, pitchTheme);
    const matGeo = new THREE.BoxGeometry(MAT_WIDTH, MAT_TOP_Y, MAT_LENGTH);
    const matEdgeMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.72,
      metalness: 0.0,
    });
    this.matTopMat = new THREE.MeshStandardMaterial({
      map: this.matTex,
      roughness: 0.86,
      metalness: 0.0,
    });
    const pitchMat = new THREE.Mesh(matGeo, [
      matEdgeMat,
      matEdgeMat,
      this.matTopMat,
      matEdgeMat,
      matEdgeMat,
      matEdgeMat,
    ]);
    pitchMat.position.y = MAT_TOP_Y / 2;
    pitchMat.receiveShadow = true;
    this.scene.add(pitchMat);
    this.disposables.push(matGeo, matEdgeMat, this.matTopMat);

    // Enclosed 4-Sided Paper Stadium & Paper Crowd Spectators
    this.stadiumRig = createPaperStadium(this.maxAnisotropy);
    this.scene.add(this.stadiumRig.group);

    // Weather & Wind Particle System + Stadium Atmosphere Initialization
    this.weatherController = new WeatherEffectController(this.scene);
    this.weatherMode = save.selectedWeatherId;
    this.lightingPresetId = save.selectedLightingPresetId;
    this.currentLightingLevel = save.lightingLevel;
    this.stateManager.setLightingPresetId(this.lightingPresetId);
    this.rollWeatherAndWind(false, true, true);
    this.applyLightingValues(this.currentLightingLevel);

    // Side rebound rails (visible on ricochet levels)
    this.sideRailsGroup = createSideRailsGroup();
    this.sideRailsGroup.position.y = MAT_TOP_Y;
    this.sideRailsGroup.visible = false;
    this.scene.add(this.sideRailsGroup);

    // Target 3D Goal at -Z & Blocker Board Group
    this.goalRig = createGoalModel(this.maxAnisotropy);
    this.goalRig.group.position.set(0, MAT_TOP_Y, TARGET_GOAL_Z);
    this.goalRig.group.rotation.y = Math.PI;
    this.scene.add(this.goalRig.group);

    this.goalBlockerRoot.position.set(0, MAT_TOP_Y, TARGET_GOAL_Z + 0.02);
    this.scene.add(this.goalBlockerRoot);
    this.scene.add(this.goalTargetsRoot);

    // Full-match & decorative far end goal (+Z) for tabletop stadium symmetry
    const homeGoal = createGoalModel(this.maxAnisotropy);
    homeGoal.group.position.set(0, MAT_TOP_Y, PITCH_LENGTH / 2);
    this.southGoalRig = homeGoal;
    this.scene.add(homeGoal.group);

    // Controllers initialized with persisted Player & Ball editions
    const shadowTex = createContactShadowTexture();
    this.disposables.push(shadowTex);

    this.playerController = new PaperPlayerController(
      this.scene,
      shadowTex,
      this.maxAnisotropy,
      getPlayerVersion(save.selectedPlayerId)
    );
    this.ballController = new BallController(
      this.scene,
      getBallVersion(save.selectedBallId),
      shadowTex,
      this.maxAnisotropy
    );

    // Valid Placement Ring & Strike Reach Ring
    const zoneGeo = new THREE.RingGeometry(
      PLACEMENT_MIN_DIST,
      PLACEMENT_MAX_DIST,
      56
    );
    zoneGeo.rotateX(-Math.PI / 2);
    const zoneMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.placementZoneRing = new THREE.Mesh(zoneGeo, zoneMat);
    this.placementZoneRing.position.y = MAT_TOP_Y + 0.004;
    this.scene.add(this.placementZoneRing);
    this.disposables.push(zoneGeo, zoneMat);

    const reachGeo = new THREE.RingGeometry(
      PLACEMENT_MIN_DIST,
      PLACEMENT_REACH_MAX,
      56
    );
    reachGeo.rotateX(-Math.PI / 2);
    const reachMat = new THREE.MeshBasicMaterial({
      color: 0xd1fae5,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.reachZoneRing = new THREE.Mesh(reachGeo, reachMat);
    this.reachZoneRing.position.y = MAT_TOP_Y + 0.005;
    this.scene.add(this.reachZoneRing);
    this.disposables.push(reachGeo, reachMat);

    // Trajectory Preview Dotted 3D Arc
    const dotGeo = new THREE.SphereGeometry(0.056, 10, 8);
    const dotMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.trajectoryDotsMesh = new THREE.InstancedMesh(dotGeo, dotMat, 120);
    this.trajectoryDotsMesh.frustumCulled = false;
    this.trajectoryDotsMesh.count = 0;
    this.scene.add(this.trajectoryDotsMesh);
    this.disposables.push(dotGeo, dotMat);

    // Predicted Rebound Markers
    const rebGeo = new THREE.RingGeometry(0.14, 0.22, 18);
    rebGeo.rotateX(-Math.PI / 2);
    const rebMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.reboundRingsMesh = new THREE.InstancedMesh(rebGeo, rebMat, 8);
    this.reboundRingsMesh.frustumCulled = false;
    this.reboundRingsMesh.count = 0;
    this.scene.add(this.reboundRingsMesh);
    this.disposables.push(rebGeo, rebMat);

    // Live & Replay 3D Ball Trail Ribbon
    const trailGeo = new THREE.SphereGeometry(0.088, 10, 8);
    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.ballTrailMesh = new THREE.InstancedMesh(trailGeo, trailMat, 28);
    this.ballTrailMesh.frustumCulled = false;
    this.ballTrailMesh.count = 0;
    this.scene.add(this.ballTrailMesh);
    this.disposables.push(trailGeo, trailMat);

    // 3D Elemental Skill Aura Particles around flying ball
    const auraGeo = new THREE.OctahedronGeometry(0.085, 0);
    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.skillAuraMesh = new THREE.InstancedMesh(auraGeo, auraMat, 42);
    this.skillAuraMesh.frustumCulled = false;
    this.skillAuraMesh.count = 0;
    this.scene.add(this.skillAuraMesh);
    this.disposables.push(auraGeo, auraMat);

    // Goal Confetti
    const confGeo = new THREE.PlaneGeometry(0.18, 0.11);
    const confMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.45,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    this.confettiMesh = new THREE.InstancedMesh(confGeo, confMat, 64);
    this.confettiMesh.frustumCulled = false;
    this.confettiMesh.visible = false;
    this.scene.add(this.confettiMesh);
    this.disposables.push(confGeo, confMat);

    const palette = [0x3b82f6, 0xef4444, 0xfacc15, 0xffffff, 0x10b981];
    this.confetti = Array.from({ length: 64 }, (_, i) => {
      _colorTmp.setHex(palette[i % palette.length]);
      this.confettiMesh.setColorAt(i, _colorTmp);
      return {
        active: false,
        x: 0,
        y: -10,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        vrx: 0,
        vry: 0,
      };
    });
    if (this.confettiMesh.instanceColor) {
      this.confettiMesh.instanceColor.needsUpdate = true;
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.cameraController.camera);
    }

    this.bindEvents();

    // Load initial unlocked campaign level (or shared shot from ?shot=...)
    this.loadLevel(save.unlockedLevel, 'challenge');

    const sharedParam = new URLSearchParams(window.location.search).get('shot');
    if (sharedParam) {
      const decoded = decodeShotShareCode(sharedParam);
      if (decoded) {
        this.playSavedShot(decoded);
      }
    }

    this.tick();
    return true;
  }

  private bindEvents() {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.handlePointerDown);
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('pointerup', this.handlePointerUp);
    dom.addEventListener('pointercancel', this.handlePointerUp);
    dom.addEventListener('pointerleave', this.handlePointerLeave);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    window.addEventListener('resize', this.handleResize);
  }

  private handleContextMenu = (e: MouseEvent) => {
    e.preventDefault();
  };

  private handlePointerLeave = () => {
    if (this.pointerChargingOnCard || this.pointerDraggingKeeper) return;
    this.playerController.hidePlacementPreview();
    this.syncPlacedStrikerLoft();
    this.refreshTrajectoryPreview();
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.onWebglError?.();
  };

  private handleResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.cameraController.resize(w, h);
    this.renderer.setSize(w, h);
  };

  private handlePointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.pointerDownPos = { x: e.clientX, y: e.clientY };

    if (this.tsubasa3DActive) {
      return;
    }

    const snap = this.stateManager.getSnapshot();
    const isKeeperSetupPhase =
      (snap.mode === 'shootout' && snap.shootout?.phase === 'KEEPER_SETUP') ||
      (snap.mode === 'cup' && snap.cup?.phase === 'KEEPER_SETUP');
    if (isKeeperSetupPhase) {
      const hit = this.cameraController.raycastPitch(e.clientX, e.clientY);
      if (hit && hit.z <= TARGET_GOAL_Z + 4.2 && hit.z >= TARGET_GOAL_Z + 0.25 && Math.abs(hit.x) <= 2.3) {
        this.pointerDraggingKeeper = true;
        this.cameraController.setEnabled(false);
        if (snap.mode === 'cup') {
          this.setCupKeeperPose(hit.x, hit.z, this.cupKeeperPose.angleDeg);
        } else if (snap.shootout) {
          this.setShootoutKeeperPose(
            hit.x,
            hit.z,
            snap.shootout.keeperAngleDeg
          );
        }
      }
      return;
    }

    if (snap.state !== 'AIMING') return;
    if (
      snap.mode === 'shootout' &&
      (snap.shootout?.phase !== 'STRIKER_AIM' ||
        (snap.shootout?.opponent === 'cpu' && snap.shootout?.turn === 'p2'))
    ) {
      return;
    }
    if (
      snap.mode === 'cup' &&
      (snap.cup?.phase !== 'STRIKER_AIM' || snap.cup?.turn !== 'p1')
    ) {
      return;
    }
    if (
      snap.mode === 'full_match' &&
      (!snap.fullMatch ||
        snap.fullMatch.phase !== 'AIMING' ||
        (snap.fullMatch.opponent === 'cpu' && snap.fullMatch.turn === 'p2'))
    ) {
      return;
    }

    const hits = this.cameraController.raycastTargets(e.clientX, e.clientY, [
      this.playerController.strikerHitProxy,
    ]);
    const t = this.playerController.getStrikerTransform();
    const pitchHit = this.cameraController.raycastPitch(e.clientX, e.clientY);
    const nearStriker =
      t.visible &&
      pitchHit &&
      Math.hypot(pitchHit.x - t.x, pitchHit.z - t.z) <= 0.72;

    if ((hits.length > 0 || nearStriker) && t.visible) {
      this.pointerChargingOnCard = true;
      this.pointerSlingDrag = false;
      this.slingPullDist = 0;
      this.cameraController.setEnabled(false);
      this.beginChargeShot();
    }
  };

  private resolvePlacementCandidate(rawX: number, rawZ: number) {
    const dx = rawX - this.ballBody.x;
    const dz = rawZ - this.ballBody.z;
    const dist = Math.hypot(dx, dz);

    let cx = rawX;
    let cz = rawZ;

    if (dist > 0.04 && dist < PLACEMENT_MIN_DIST) {
      cx = this.ballBody.x + (dx / dist) * PLACEMENT_MIN_DIST;
      cz = this.ballBody.z + (dz / dist) * PLACEMENT_MIN_DIST;
    } else if (dist <= 0.04) {
      cx = this.ballBody.x;
      cz = this.ballBody.z + PLACEMENT_MIN_DIST;
    }

    const inZoneRange = dist <= PLACEMENT_MAX_DIST + 0.35;
    const valid = this.collisionManager.isPlacementValid(
      cx,
      cz,
      this.ballBody.x,
      this.ballBody.z,
      this.colliders,
      PLACEMENT_MIN_DIST - 0.01,
      PLACEMENT_MAX_DIST
    );
    const actualDist = Math.hypot(cx - this.ballBody.x, cz - this.ballBody.z);
    const loftRatio = computeLoftRatioFromDistance(actualDist);

    const snap = this.stateManager.getSnapshot();
    const angleRad =
      snap.placementFaceMode === 'goal'
        ? Math.max(
            -0.65,
            Math.min(
              0.65,
              Math.atan2(
                -(0 - this.ballBody.x),
                -(TARGET_GOAL_Z - this.ballBody.z)
              )
            )
          )
        : Math.atan2(-(this.ballBody.x - cx), -(this.ballBody.z - cz));

    return { x: cx, z: cz, angleRad, valid, inZoneRange, loftRatio };
  }

  private computeBallLocalRight(
    strikerX: number,
    strikerZ: number,
    angleRad: number
  ): number {
    const dx = this.ballBody.x - strikerX;
    const dz = this.ballBody.z - strikerZ;
    const rightX = Math.cos(angleRad);
    const rightZ = -Math.sin(angleRad);
    return dx * rightX + dz * rightZ;
  }

  private syncPlacedStrikerLoft() {
    const t = this.playerController.getStrikerTransform();
    if (!t.visible) {
      this.stateManager.setLoftRatio(0);
      this.stateManager.setStrikerEdgeOffset(0);
      this.playerController.updateContactGuide(0, false);
      return;
    }
    const dist = Math.hypot(t.x - this.ballBody.x, t.z - this.ballBody.z);
    const localRight = this.computeBallLocalRight(t.x, t.z, t.angle);
    this.stateManager.setLoftRatio(computeLoftRatioFromDistance(dist));
    this.stateManager.setStrikerEdgeOffset(localRight);
    const snap = this.stateManager.getSnapshot();
    this.playerController.updateContactGuide(
      localRight,
      snap.state === 'AIMING' || snap.state === 'CHARGING'
    );
  }

  private handlePointerMove = (e: PointerEvent) => {
    const snap = this.stateManager.getSnapshot();

    if (this.pointerDraggingKeeper) {
      const hit = this.cameraController.raycastPitch(e.clientX, e.clientY);
      if (hit) {
        if (snap.mode === 'cup') {
          this.setCupKeeperPose(hit.x, hit.z, this.cupKeeperPose.angleDeg);
        } else if (snap.shootout) {
          this.setShootoutKeeperPose(
            hit.x,
            hit.z,
            snap.shootout.keeperAngleDeg
          );
        }
      }
      this.renderer.domElement.style.cursor = 'grabbing';
      return;
    }

    if (this.pointerChargingOnCard) {
      const hit = this.cameraController.raycastPitch(e.clientX, e.clientY);
      const t = this.playerController.getStrikerTransform();
      if (hit && t.visible) {
        const pullX = t.x - hit.x;
        const pullZ = t.z - hit.z;
        const pullDist = Math.hypot(pullX, pullZ);
        this.slingPullDist = pullDist;

        if (pullDist >= 0.16) {
          this.pointerSlingDrag = true;
          this.stateManager.setSlingDragging(true);

          const rawDeg = Math.round(
            (Math.atan2(-pullX, -pullZ) * 180) / Math.PI
          );
          const baseDeg =
            snap.mode === 'full_match' && snap.fullMatch?.turn === 'p2'
              ? 180
              : 0;
          const relDeg = (((rawDeg - baseDeg + 540) % 360) - 180);
          const clampedRel = Math.max(-85, Math.min(85, relDeg));
          const clampedDeg = baseDeg === 180 ? 180 + clampedRel : clampedRel;
          const rad = (clampedDeg * Math.PI) / 180;
          const power = THREE.MathUtils.clamp(
            ((pullDist - 0.16) / 1.42) * 0.86 + 0.14,
            0.12,
            1.0
          );

          this.playerController.setStrikerAngle(rad);
          this.stateManager.setAngleDeg(clampedDeg);
          this.stateManager.updateChargePower(power);
          this.playerController.setChargingCompression(power);
          this.playerController.setSlingVisual(true, pullDist, power);
          const localRight = this.computeBallLocalRight(t.x, t.z, rad);
          this.stateManager.setStrikerEdgeOffset(localRight);
          this.playerController.updateContactGuide(localRight, true);
          this.refreshTrajectoryPreview();
          this.renderer.domElement.style.cursor = 'grabbing';
        }
      }
      return;
    }

    if (snap.state === 'EDITOR') {
      this.playerController.hidePlacementPreview();
      this.renderer.domElement.style.cursor = 'crosshair';
      return;
    }

    if (
      (snap.mode === 'shootout' && snap.shootout?.phase === 'KEEPER_SETUP') ||
      (snap.mode === 'cup' && snap.cup?.phase === 'KEEPER_SETUP')
    ) {
      this.playerController.hidePlacementPreview();
      this.renderer.domElement.style.cursor = 'pointer';
      return;
    }

    if (snap.state !== 'PLACING' && snap.state !== 'AIMING') {
      this.playerController.hidePlacementPreview();
      this.renderer.domElement.style.cursor = 'default';
      return;
    }

    if ((e.buttons & 2) !== 0 || this.pointerDownPos !== null) {
      this.playerController.hidePlacementPreview();
      this.syncPlacedStrikerLoft();
      this.refreshTrajectoryPreview();
      this.renderer.domElement.style.cursor =
        (e.buttons & 2) !== 0 ? 'grabbing' : 'default';
      return;
    }

    if (snap.hasPlacedStriker) {
      const hits = this.cameraController.raycastTargets(e.clientX, e.clientY, [
        this.playerController.strikerHitProxy,
      ]);
      if (hits.length > 0) {
        this.playerController.hidePlacementPreview();
        this.syncPlacedStrikerLoft();
        this.refreshTrajectoryPreview();
        this.renderer.domElement.style.cursor = 'grab';
        return;
      }
    }

    if (this.stateManager.canReposition()) {
      const hit = this.cameraController.raycastPitch(e.clientX, e.clientY);
      if (hit) {
        const cand = this.resolvePlacementCandidate(hit.x, hit.z);
        if (cand.inZoneRange) {
          this.playerController.showPlacementPreview(
            cand.x,
            cand.z,
            cand.angleRad,
            cand.valid
          );
          if (!snap.hasPlacedStriker) {
            this.stateManager.setLoftRatio(cand.loftRatio);
            if (cand.valid && snap.mode === 'practice') {
              this.refreshTrajectoryPreview({
                x: cand.x,
                z: cand.z,
                angle: cand.angleRad,
              });
            } else {
              this.refreshTrajectoryPreview();
            }
          } else {
            this.syncPlacedStrikerLoft();
            this.refreshTrajectoryPreview();
          }
          this.renderer.domElement.style.cursor = cand.valid
            ? 'crosshair'
            : 'not-allowed';
          return;
        }
      }
    }

    this.playerController.hidePlacementPreview();
    this.syncPlacedStrikerLoft();
    this.refreshTrajectoryPreview();
    this.renderer.domElement.style.cursor = 'default';
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.pointerDraggingKeeper) {
      this.pointerDraggingKeeper = false;
      this.cameraController.setEnabled(true);
      this.pointerDownPos = null;
      return;
    }

    if (this.pointerChargingOnCard) {
      const wasDrag = this.pointerSlingDrag;
      const pullDist = this.slingPullDist;
      this.pointerChargingOnCard = false;
      this.pointerSlingDrag = false;
      this.slingPullDist = 0;
      this.playerController.setSlingVisual(false, 0, 0);
      this.cameraController.setEnabled(true);
      this.pointerDownPos = null;

      if (wasDrag && pullDist < 0.11) {
        this.shotController.cancelCharge();
        this.stateManager.cancelCharging();
        this.playerController.setChargingCompression(0);
        this.syncPlacedStrikerLoft();
        this.refreshTrajectoryPreview();
        return;
      }

      this.releaseChargeShot();
      return;
    }

    if (!this.pointerDownPos) return;
    const distMoved = Math.hypot(
      e.clientX - this.pointerDownPos.x,
      e.clientY - this.pointerDownPos.y
    );
    this.pointerDownPos = null;

    if (distMoved < 7) {
      const snap = this.stateManager.getSnapshot();
      if (snap.state === 'EDITOR') {
        const hit = this.cameraController.raycastPitch(e.clientX, e.clientY);
        if (hit) {
          this.handleEditorPitchClick(hit.x, hit.z);
        }
        return;
      }

      if (
        (snap.mode === 'shootout' && snap.shootout?.phase === 'KEEPER_SETUP') ||
        (snap.mode === 'cup' && snap.cup?.phase === 'KEEPER_SETUP')
      ) {
        const hit = this.cameraController.raycastPitch(e.clientX, e.clientY);
        if (hit && hit.z <= TARGET_GOAL_Z + 4.2 && hit.z >= TARGET_GOAL_Z + 0.25 && Math.abs(hit.x) <= 2.3) {
          if (snap.mode === 'cup') {
            this.setCupKeeperPose(hit.x, hit.z, this.cupKeeperPose.angleDeg);
          } else if (snap.shootout) {
            this.setShootoutKeeperPose(
              hit.x,
              hit.z,
              snap.shootout.keeperAngleDeg
            );
          }
          this.audioManager.playPlaceCard();
        }
        return;
      }

      if (snap.state === 'PLACING' || snap.state === 'AIMING') {
        const hit = this.cameraController.raycastPitch(e.clientX, e.clientY);
        if (hit) {
          this.tryPlaceStrikerAt(hit.x, hit.z);
        }
      }
    }
  };

  private rebuildGoalBlockerVisuals() {
    while (this.goalBlockerRoot.children.length > 0) {
      const child = this.goalBlockerRoot.children[0];
      this.goalBlockerRoot.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        }
      });
    }
    const built = createGoalBlockerGroup(this.goalBlockers, this.maxAnisotropy);
    this.goalBlockerRoot.add(built);
  }

  private rebuildGoalTargetVisuals() {
    while (this.goalTargetsRoot.children.length > 0) {
      const child = this.goalTargetsRoot.children[0];
      this.goalTargetsRoot.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m.dispose());
        }
      });
    }
    this.goalTargetRigs = [];
    const targets = this.currentLevel?.goalTargets ?? [];
    for (let i = 0; i < targets.length; i++) {
      const rig = createGoalTargetMesh(targets[i]);
      this.goalTargetsRoot.add(rig.group);
      this.goalTargetRigs.push(rig);
    }
  }

  private showBonusToast(text: string) {
    this.stateManager.setShotBonusBanner(text);
    if (this.bonusBannerTimeout !== null) {
      window.clearTimeout(this.bonusBannerTimeout);
    }
    this.bonusBannerTimeout = window.setTimeout(() => {
      if (!this.disposed) {
        this.stateManager.setShotBonusBanner('');
      }
    }, 1850);
  }

  private getActiveKeeperDiveSpeed(snap: GameSnapshot): number {
    if (snap.mode === 'full_match') {
      return 1.25;
    }
    if (snap.mode === 'cup' && snap.cup) {
      return snap.cup.turn === 'p1' ? 1.05 + snap.cup.roundIndex * 0.35 : 0;
    }
    if (
      snap.mode === 'shootout' &&
      snap.shootout?.opponent === 'cpu' &&
      snap.shootout.turn === 'p1'
    ) {
      return 1.2;
    }
    return 0;
  }

  private clearPendingShootoutTimers() {
    if (this.shootoutAdvanceTimeout !== null) {
      window.clearTimeout(this.shootoutAdvanceTimeout);
      this.shootoutAdvanceTimeout = null;
    }
    if (this.fullMatchAdvanceTimeout !== null) {
      window.clearTimeout(this.fullMatchAdvanceTimeout);
      this.fullMatchAdvanceTimeout = null;
    }
    if (this.cpuTurnTimeout !== null) {
      window.clearTimeout(this.cpuTurnTimeout);
      this.cpuTurnTimeout = null;
    }
    if (this.tsubasa3DAdvanceTimer !== null) {
      window.clearTimeout(this.tsubasa3DAdvanceTimer);
      this.tsubasa3DAdvanceTimer = null;
    }
  }

  private clearBallTrail() {
    this.ballTrailPoints.length = 0;
    this.trailSampleAccum = 0;
    if (this.ballTrailMesh) {
      this.ballTrailMesh.count = 0;
    }
    this.visualSkillPulse = 0;
    if (this.skillAuraMesh) {
      this.skillAuraMesh.count = 0;
    }
  }

  /**
   * Purely visual 3D elemental aura & trail tint for Tsubasa skill activation mode.
   * Never alters ball velocity, spin, wind, or collision physics in original modes.
   */
  setTsubasaVisualSkillEffect(skillId: string | null) {
    if (!skillId) {
      this.visualSkillHex = null;
      this.visualSkillSecondaryHex = null;
      this.visualSkillStyle = null;
      this.visualSkillPulse = 0;
      if (this.skillAuraMesh) this.skillAuraMesh.count = 0;
      return;
    }
    const spec = getSkillEffectSpec(skillId);
    this.visualSkillHex = parseInt(spec.primaryColor.replace('#', ''), 16);
    this.visualSkillSecondaryHex = parseInt(spec.secondaryColor.replace('#', ''), 16);
    this.visualSkillStyle = spec.auraParticleStyle;
    this.visualSkillPulse = 1.65;
  }

  private pushBallTrailSample(x: number, y: number, z: number, tint: number) {
    this.ballTrailPoints.push({ x, y, z, tint });
    if (this.ballTrailPoints.length > 28) {
      this.ballTrailPoints.shift();
    }
    const n = this.ballTrailPoints.length;
    for (let i = 0; i < n; i++) {
      const pt = this.ballTrailPoints[i];
      const frac = (i + 1) / n;
      _dummy.position.set(pt.x, MAT_TOP_Y + pt.y, pt.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.setScalar(0.32 + frac * 0.78);
      _dummy.updateMatrix();
      this.ballTrailMesh.setMatrixAt(i, _dummy.matrix);
      _colorTmp.setHex(pt.tint);
      this.ballTrailMesh.setColorAt(i, _colorTmp);
    }
    this.ballTrailMesh.count = n;
    this.ballTrailMesh.instanceMatrix.needsUpdate = true;
    if (this.ballTrailMesh.instanceColor) {
      this.ballTrailMesh.instanceColor.needsUpdate = true;
    }
  }

  private buildShootoutLevel(
    keeperX: number,
    keeperZ: number,
    keeperAngleDeg: number,
    round: number
  ): LevelData {
    // Vary kick spot subtly after round 2 for shootout variety
    const baseZ = TARGET_GOAL_Z + 10.6;
    const spots = [
      { x: 0, z: Number(baseZ.toFixed(2)) },
      { x: 0, z: Number(baseZ.toFixed(2)) },
      { x: -1.1, z: Number((baseZ + 0.25).toFixed(2)) },
      { x: 1.1, z: Number((baseZ + 0.25).toFixed(2)) },
      { x: 0, z: Number((baseZ + 0.55).toFixed(2)) },
    ];
    const ballSpot = spots[(round - 1) % spots.length];
    return {
      id: 990,
      title: 'Penalty Shootout',
      subtitle: 'Beat the keeper to win the shootout.',
      category: 'Shootout',
      parRepositions: 0,
      ballStart: { ...ballSpot },
      obstacles: [
        {
          id: 'so_gk',
          x: keeperX,
          z: keeperZ,
          angleDeg: keeperAngleDeg,
          number: 1,
          name: 'KEEPER',
          role: 'keeper',
          teamColor: 'slate',
        },
      ],
      sideRails: false,
      goalBlocker: 'none',
      hint: 'Place behind the ball and pull back directly on the striker card to aim and shoot!',
      verifiedShot: { strikerX: ballSpot.x, strikerZ: ballSpot.z + 1.1, angleDeg: 0, power: 0.7 },
    };
  }

  startShootout(opponent: ShootoutOpponent) {
    this.clearPendingShootoutTimers();
    this.testingCustomDraft = null;
    this.activeCustomLevelData = null;

    const initKeeperX =
      opponent === 'cpu' ? Number(((Math.random() - 0.5) * 1.4).toFixed(2)) : 0;
    const initKeeperZ = TARGET_GOAL_Z + 0.95;
    const initKeeperAngle = 0;

    const lvl = this.buildShootoutLevel(
      initKeeperX,
      initKeeperZ,
      initKeeperAngle,
      1
    );
    this.currentLevel = lvl;
    this.colliders = this.levelManager.buildCollidersForLevel(lvl);
    this.goalBlockers = [];

    this.replayController.stopPlayback();
    this.replayController.cancelCapture();
    this.resetBallToStart();
    this.playerController.loadObstacles(lvl.obstacles);
    this.playerController.hideStriker();
    this.playerController.setStrikerRingColor(0x3b82f6);
    this.sideRailsGroup.visible = false;
    this.rebuildGoalBlockerVisuals();
    this.shotController.cancelCharge();
    this.goalScoredThisAttempt = false;
    this.settleAfterMissTimer = 0;
    this.simElapsedTimer = 0;
    this.crowdExcite = 0;
    this.whiffMissReason = null;
    this.whiffTimer = 0;
    this.confettiMesh.visible = false;

    this.stateManager.startShootoutMatch(
      opponent,
      initKeeperX,
      initKeeperZ,
      initKeeperAngle
    );
    this.onLevelChange?.(lvl);
    this.cameraController.setPreset(this.activeCamPreset, lvl.ballStart);
    this.audioManager.playWhistle();
    this.rolledWeatherStageKey = 'shootout';
    if (this.weatherMode === 'dynamic') {
      this.rollWeatherAndWind(false, true);
    }
    this.refreshTrajectoryPreview();
  }

  setShootoutKeeperPose(x: number, z: number, angleDeg: number) {
    const snap = this.stateManager.getSnapshot();
    if (snap.mode !== 'shootout' || snap.shootout?.phase !== 'KEEPER_SETUP') {
      return;
    }
    const cx = Number(THREE.MathUtils.clamp(x, -1.38, 1.38).toFixed(2));
    const cz = Number(
      THREE.MathUtils.clamp(z, TARGET_GOAL_Z + 0.65, TARGET_GOAL_Z + 3.1).toFixed(2)
    );
    const ca = Math.round(THREE.MathUtils.clamp(angleDeg, -32, 32));

    const gk = this.colliders[0];
    if (gk) {
      gk.x = cx;
      gk.z = cz;
      gk.angle = (ca * Math.PI) / 180;
    }
    this.playerController.updateObstacleTransform(0, cx, cz, ca);
    this.stateManager.updateShootoutKeeper(cx, cz, ca);
  }

  confirmShootoutKeeperSetup() {
    const snap = this.stateManager.getSnapshot();
    if (snap.mode !== 'shootout' || !snap.shootout) return;
    if (snap.shootout.phase !== 'KEEPER_SETUP') return;

    this.stateManager.confirmShootoutKeeperSetup();
    this.audioManager.playWhistle();

    const updated = this.stateManager.getSnapshot();
    if (
      updated.shootout?.opponent === 'cpu' &&
      updated.shootout.turn === 'p2'
    ) {
      this.scheduleCpuShootoutKick();
    }
  }

  private scheduleCpuShootoutKick() {
    this.clearPendingShootoutTimers();
    const snap = this.stateManager.getSnapshot();
    const so = snap.shootout;
    if (!so || so.phase !== 'STRIKER_AIM') return;

    const keeperX = so.keeperX;
    // CPU picks the opposite corner from the user's keeper with subtle organic variance
    const preferRight = keeperX < 0;
    const targetGoalX =
      (preferRight ? 1 : -1) * (0.95 + Math.random() * 0.42) +
      (Math.random() - 0.5) * 0.35;
    const bx = this.currentLevel.ballStart.x;
    const bz = this.currentLevel.ballStart.z;
    const toGoalAngleRad = Math.atan2(
      -(targetGoalX - bx),
      -(TARGET_GOAL_Z - bz)
    );
    const shotDist = Math.random() < 0.32 ? 0.72 : 1.18 + Math.random() * 0.16;
    const aimOffsetDeg = (Math.random() - 0.5) * 14;
    const finalAngleRad = toGoalAngleRad + (aimOffsetDeg * Math.PI) / 180;

    const sx = bx + Math.sin(finalAngleRad) * shotDist;
    const sz = bz + Math.cos(finalAngleRad) * shotDist;
    const power = Number((0.64 + Math.random() * 0.22).toFixed(2));

    this.playerController.setStrikerRingColor(0xf59e0b);
    this.playerController.placeStriker(sx, sz, finalAngleRad);
    this.stateManager.setAngleDeg(Math.round((finalAngleRad * 180) / Math.PI));
    this.stateManager.setLoftRatio(computeLoftRatioFromDistance(shotDist));
    this.stateManager.onStrikerPlaced();
    this.audioManager.playPlaceCard();
    this.refreshTrajectoryPreview();

    this.cpuTurnTimeout = window.setTimeout(() => {
      if (this.disposed) return;
      this.beginChargeShot();
      this.stateManager.updateChargePower(power);
      this.playerController.setChargingCompression(power);
      this.cpuTurnTimeout = window.setTimeout(() => {
        if (this.disposed) return;
        this.releaseChargeShot();
      }, 420);
    }, 620);
  }

  private handleShootoutOutcome(scored: boolean, reason: string) {
    const snap = this.stateManager.getSnapshot();
    const so = snap.shootout;
    if (!so || so.phase !== 'SHOOTING') return;

    const kickerLabel =
      so.turn === 'p1'
        ? 'Player 1'
        : so.opponent === 'cpu'
        ? 'CPU'
        : 'Player 2';
    const note = scored
      ? `${kickerLabel} SCORES!`
      : `${kickerLabel} missed — ${reason}`;

    this.stateManager.setShootoutTurnResult(scored, note);

    const updated = this.stateManager.getSnapshot().shootout;
    if (!updated || updated.winner) {
      if (updated?.winner) {
        const nextSave = this.storageManager.recordMatchCleared();
        this.onSaveDataChange?.(nextSave);
      }
      return;
    }

    this.clearPendingShootoutTimers();
    this.shootoutAdvanceTimeout = window.setTimeout(() => {
      if (this.disposed) return;
      const latest = this.stateManager.getSnapshot().shootout;
      if (!latest || latest.winner) return;

      const nextTurn = latest.turn === 'p1' ? 'p2' : 'p1';
      const nextRound = nextTurn === 'p1' ? latest.round + 1 : latest.round;
      const nextKeeperX =
        latest.opponent === 'cpu' && nextTurn === 'p1'
          ? Number(((Math.random() - 0.5) * 1.6).toFixed(2))
          : 0;
      const nextKeeperZ = TARGET_GOAL_Z + 0.95;
      const nextKeeperAngle =
        latest.opponent === 'cpu' && nextTurn === 'p1'
          ? Math.round((Math.random() - 0.5) * 18)
          : 0;

      const lvl = this.buildShootoutLevel(
        nextKeeperX,
        nextKeeperZ,
        nextKeeperAngle,
        nextRound
      );
      this.currentLevel = lvl;
      this.colliders = this.levelManager.buildCollidersForLevel(lvl);
      this.goalBlockers = [];
      this.resetBallToStart();
      this.playerController.loadObstacles(lvl.obstacles);
      this.playerController.hideStriker();
      this.playerController.setStrikerRingColor(
        nextTurn === 'p1' ? 0x3b82f6 : 0xf59e0b
      );
      this.confettiMesh.visible = false;
      this.goalScoredThisAttempt = false;
      this.settleAfterMissTimer = 0;
      this.simElapsedTimer = 0;

      this.stateManager.advanceShootoutTurn(
        nextKeeperX,
        nextKeeperZ,
        nextKeeperAngle
      );
      this.onLevelChange?.(lvl);
      this.refreshTrajectoryPreview();
    }, scored ? 1550 : 1200);
  }

  // =========================================================================
  // KNOCKOUT CUP TOURNAMENT & DAILY CHALLENGE MODES
  // =========================================================================
  private buildCupRoundLevel(roundIndex: number, turn: 'p1' | 'cpu'): LevelData {
    const def = CUP_BRACKET_ROUNDS[roundIndex] ?? CUP_BRACKET_ROUNDS[0];
    const ballX = roundIndex === 0 ? 0 : roundIndex === 1 ? -1.05 : roundIndex === 2 ? 1.05 : 0;
    const ballZ = Number((TARGET_GOAL_Z + 11.4 + roundIndex * 0.35).toFixed(2));

    const obstacles: ObstacleCardDef[] = [];
    if (turn === 'p1') {
      obstacles.push({
        id: 'cup_gk',
        x: 0,
        z: TARGET_GOAL_Z + 0.95,
        angleDeg: 0,
        number: 1,
        name: def.keeperName,
        role: 'keeper',
        teamColor: 'slate',
        motion:
          roundIndex >= 1
            ? {
                axis: 'x',
                range: 0.75 + roundIndex * 0.16,
                speed: 1.45 + roundIndex * 0.28,
                phase: roundIndex * 0.9,
              }
            : undefined,
      });
      if (roundIndex >= 1) {
        obstacles.push({
          id: 'cup_d1',
          x: roundIndex === 1 ? -0.8 : -1.0,
          z: Number((TARGET_GOAL_Z + 7.2).toFixed(2)),
          angleDeg: 0,
          number: 4,
          name: 'WALL 1',
          role: 'defender',
          teamColor: 'red',
        });
      }
      if (roundIndex >= 2) {
        obstacles.push({
          id: 'cup_d2',
          x: 1.0,
          z: Number((TARGET_GOAL_Z + 7.2).toFixed(2)),
          angleDeg: 0,
          number: 5,
          name: 'WALL 2',
          role: 'defender',
          teamColor: 'red',
        });
      }
      if (roundIndex >= 3) {
        obstacles.push({
          id: 'cup_tm',
          x: 2.1,
          z: Number((TARGET_GOAL_Z + 7.4).toFixed(2)),
          angleDeg: -20,
          number: 14,
          name: 'KAITO',
          role: 'teammate',
          teamColor: 'teal',
        });
      }
    } else {
      obstacles.push({
        id: 'cup_p_gk',
        x: this.cupKeeperPose.x,
        z: this.cupKeeperPose.z,
        angleDeg: this.cupKeeperPose.angleDeg,
        number: 1,
        name: 'YOU GK',
        role: 'keeper',
        teamColor: 'slate',
      });
    }

    const targets: GoalTargetDef[] =
      turn === 'p1'
        ? [
            {
              id: `cup_gt_${roundIndex}`,
              x: roundIndex % 2 === 0 ? 1.05 : -1.05,
              y: roundIndex >= 2 ? 0.85 : 0.45,
              radius: 0.35,
              bonusPoints: 200,
            },
          ]
        : [];

    return {
      id: 980 + roundIndex,
      title: `${def.roundName} vs ${def.opponentName}`,
      subtitle: 'Win the 3-kick shootout to advance in the Knockout Cup!',
      category: 'Knockout Cup',
      parRepositions: 0,
      ballStart: { x: ballX, z: ballZ },
      obstacles,
      sideRails: roundIndex >= 2,
      goalBlocker: roundIndex === 3 ? '4_corners' : roundIndex === 2 ? 'top_half_blocked' : 'none',
      goalTargets: targets,
      hint: 'Score and hit bonus target rings for extra Cup leaderboard points!',
      verifiedShot: { strikerX: ballX, strikerZ: ballZ + 1.0, angleDeg: 0, power: 0.74 },
    };
  }

  startCupTournament(roundIndex = 0, carryPoints = 0, carryTargets = 0) {
    this.clearPendingShootoutTimers();
    this.testingCustomDraft = null;
    this.activeCustomLevelData = null;

    const clampedRound = Math.max(0, Math.min(CUP_BRACKET_ROUNDS.length - 1, roundIndex));
    const def = CUP_BRACKET_ROUNDS[clampedRound];
    this.cupKeeperPose = { x: 0, z: TARGET_GOAL_Z + 0.95, angleDeg: 0 };

    const lvl = this.buildCupRoundLevel(clampedRound, 'p1');
    this.currentLevel = lvl;
    this.colliders = this.levelManager.buildCollidersForLevel(lvl);
    this.goalBlockers = this.levelManager.buildGoalBlockersForLevel(lvl);

    this.replayController.stopPlayback();
    this.replayController.cancelCapture();
    this.resetBallToStart();
    this.playerController.loadObstacles(lvl.obstacles);
    this.playerController.hideStriker();
    this.playerController.setStrikerRingColor(0x3b82f6);
    this.sideRailsGroup.visible = lvl.sideRails;
    this.rebuildGoalBlockerVisuals();
    this.rebuildGoalTargetVisuals();
    this.shotController.cancelCharge();
    this.goalScoredThisAttempt = false;
    this.settleAfterMissTimer = 0;
    this.simElapsedTimer = 0;
    this.shotTargetsHit = 0;
    this.shotWallPasses = 0;
    this.crowdExcite = 0;
    this.whiffMissReason = null;
    this.whiffTimer = 0;
    this.confettiMesh.visible = false;

    this.stateManager.startCupRound({
      roundIndex: clampedRound,
      roundName: def.roundName,
      opponentName: def.opponentName,
      opponentColor: def.opponentColor,
      opponentDifficulty: def.difficulty,
      kicksPerTeam: 3,
      playerMarks: [],
      cpuMarks: [],
      playerScore: 0,
      cpuScore: 0,
      turn: 'p1',
      phase: 'STRIKER_AIM',
      statusText: `${def.roundName}: Place striker & shoot past ${def.keeperName}!`,
      targetHits: carryTargets,
      totalCupPoints: carryPoints,
    });

    this.onLevelChange?.(lvl);
    this.cameraController.setPreset(this.activeCamPreset, lvl.ballStart);
    this.audioManager.playWhistle();
    this.rolledWeatherStageKey = `cup_${clampedRound}`;
    if (this.weatherMode === 'dynamic') {
      this.rollWeatherAndWind(false, true);
    }
    this.refreshTrajectoryPreview();
  }

  advanceCupRound() {
    const cup = this.stateManager.getSnapshot().cup;
    if (!cup || cup.phase !== 'ROUND_WIN') return;
    this.startCupTournament(
      cup.roundIndex + 1,
      cup.totalCupPoints,
      cup.targetHits
    );
  }

  setCupKeeperPose(x: number, z: number, angleDeg: number) {
    const snap = this.stateManager.getSnapshot();
    if (snap.mode !== 'cup' || snap.cup?.phase !== 'KEEPER_SETUP') return;
    const cx = Number(THREE.MathUtils.clamp(x, -1.38, 1.38).toFixed(2));
    const cz = Number(
      THREE.MathUtils.clamp(z, TARGET_GOAL_Z + 0.65, TARGET_GOAL_Z + 3.1).toFixed(2)
    );
    const ca = Math.round(THREE.MathUtils.clamp(angleDeg, -32, 32));
    this.cupKeeperPose = { x: cx, z: cz, angleDeg: ca };
    const gk = this.colliders[0];
    if (gk) {
      gk.x = cx;
      gk.baseX = cx;
      gk.z = cz;
      gk.baseZ = cz;
      gk.angle = (ca * Math.PI) / 180;
    }
    this.playerController.updateObstacleTransform(0, cx, cz, ca);
  }

  getCupKeeperPose() {
    return { ...this.cupKeeperPose };
  }

  confirmCupKeeperSetup() {
    const snap = this.stateManager.getSnapshot();
    if (snap.mode !== 'cup' || snap.cup?.phase !== 'KEEPER_SETUP') return;
    this.stateManager.confirmCupKeeperSetup();
    this.audioManager.playWhistle();
    this.scheduleCpuCupKick();
  }

  private scheduleCpuCupKick() {
    this.clearPendingShootoutTimers();
    const snap = this.stateManager.getSnapshot();
    const cup = snap.cup;
    if (!cup || cup.phase !== 'STRIKER_AIM') return;

    const gkX = this.cupKeeperPose.x;
    const preferRight = gkX < 0;
    const targetGoalX =
      (preferRight ? 1 : -1) * (0.9 + Math.random() * 0.48) +
      (Math.random() - 0.5) * (0.45 - cup.roundIndex * 0.08);
    const bx = this.currentLevel.ballStart.x;
    const bz = this.currentLevel.ballStart.z;
    const toGoalRad = Math.atan2(-(targetGoalX - bx), -(TARGET_GOAL_Z - bz));
    const shotDist = Math.random() < 0.3 ? 0.72 : 1.18 + Math.random() * 0.14;
    const aimOffsetDeg = (Math.random() - 0.5) * (16 - cup.roundIndex * 2.5);
    const finalAngleRad = toGoalRad + (aimOffsetDeg * Math.PI) / 180;

    const sx = bx + Math.sin(finalAngleRad) * shotDist;
    const sz = bz + Math.cos(finalAngleRad) * shotDist;
    const power = Number((0.66 + cup.roundIndex * 0.04 + Math.random() * 0.14).toFixed(2));

    this.playerController.setStrikerRingColor(0xf59e0b);
    this.playerController.placeStriker(sx, sz, finalAngleRad);
    this.stateManager.setAngleDeg(Math.round((finalAngleRad * 180) / Math.PI));
    this.stateManager.setLoftRatio(computeLoftRatioFromDistance(shotDist));
    this.stateManager.onStrikerPlaced();
    this.audioManager.playPlaceCard();
    this.refreshTrajectoryPreview();

    this.cpuTurnTimeout = window.setTimeout(() => {
      if (this.disposed) return;
      this.beginChargeShot();
      this.stateManager.updateChargePower(power);
      this.playerController.setChargingCompression(power);
      this.cpuTurnTimeout = window.setTimeout(() => {
        if (this.disposed) return;
        this.releaseChargeShot();
      }, 420);
    }, 620);
  }

  private handleCupOutcome(scored: boolean, reason: string) {
    const snap = this.stateManager.getSnapshot();
    const cup = snap.cup;
    if (!cup || cup.phase !== 'SHOOTING') return;

    const note =
      cup.turn === 'p1'
        ? scored
          ? 'GOAL SCORED!'
          : `Saved / Missed — ${reason}`
        : scored
        ? `${cup.opponentName} scores!`
        : `You kept it out! (${reason})`;

    this.stateManager.setCupTurnResult(
      scored,
      note,
      this.shotTargetsHit,
      this.shotWallPasses
    );

    const updated = this.stateManager.getSnapshot().cup;
    if (!updated) return;

    if (updated.phase === 'CHAMPION') {
      this.audioManager.playCupFanfare();
      const updatedSave = this.storageManager.recordCupResult(
        true,
        updated.totalCupPoints,
        4
      );
      this.onSaveDataChange?.(updatedSave);
      return;
    }

    if (updated.phase === 'ROUND_LOSS') {
      const updatedSave = this.storageManager.recordCupResult(
        false,
        updated.totalCupPoints,
        updated.roundIndex
      );
      this.onSaveDataChange?.(updatedSave);
      return;
    }

    if (updated.phase === 'ROUND_WIN') {
      return;
    }

    // Continue next turn in this Cup match
    this.clearPendingShootoutTimers();
    this.shootoutAdvanceTimeout = window.setTimeout(() => {
      if (this.disposed) return;
      const latest = this.stateManager.getSnapshot().cup;
      if (!latest || latest.phase === 'ROUND_WIN' || latest.phase === 'ROUND_LOSS' || latest.phase === 'CHAMPION') {
        return;
      }
      const nextTurn: 'p1' | 'cpu' = latest.turn === 'p1' ? 'cpu' : 'p1';
      this.cupKeeperPose = { x: 0, z: TARGET_GOAL_Z + 0.95, angleDeg: 0 };
      const lvl = this.buildCupRoundLevel(latest.roundIndex, nextTurn);
      this.currentLevel = lvl;
      this.colliders = this.levelManager.buildCollidersForLevel(lvl);
      this.goalBlockers = this.levelManager.buildGoalBlockersForLevel(lvl);
      this.resetBallToStart();
      this.playerController.loadObstacles(lvl.obstacles);
      this.playerController.hideStriker();
      this.playerController.setStrikerRingColor(
        nextTurn === 'p1' ? 0x3b82f6 : 0xf59e0b
      );
      this.sideRailsGroup.visible = lvl.sideRails;
      this.rebuildGoalBlockerVisuals();
      this.rebuildGoalTargetVisuals();
      this.confettiMesh.visible = false;
      this.goalScoredThisAttempt = false;
      this.settleAfterMissTimer = 0;
      this.simElapsedTimer = 0;
      this.shotTargetsHit = 0;
      this.shotWallPasses = 0;

      const statusText =
        nextTurn === 'p1'
          ? `${latest.roundName}: Your Kick vs ${CUP_BRACKET_ROUNDS[latest.roundIndex].keeperName}`
          : `${latest.roundName}: Drag your Keeper to defend ${latest.opponentName}'s kick!`;

      this.stateManager.advanceCupTurn(nextTurn, statusText);
      this.onLevelChange?.(lvl);
      this.refreshTrajectoryPreview();
    }, scored ? 1500 : 1150);
  }

  startDailyChallenge() {
    this.clearPendingShootoutTimers();
    this.testingCustomDraft = null;
    this.activeCustomLevelData = null;

    const bundle = generateDailyChallenge(getTodayDateKey());
    this.dailyDateKey = bundle.dateKey;
    this.rolledWeatherStageKey = `daily_${bundle.dateKey}`;
    this.activeWeather = bundle.weatherId;
    this.currentWind = { ...bundle.wind };
    this.targetWind = { ...bundle.wind };
    this.stateManager.setAtmosphereState(
      this.weatherMode,
      this.activeWeather,
      this.currentWind
    );
    this.applyLightingValues(this.currentLightingLevel);

    this.applyLevelData(bundle.level, 'daily');
  }

  setShotTechnique(technique: ShotTechnique) {
    this.stateManager.setShotTechnique(technique);
    this.refreshTrajectoryPreview();
  }

  private applyLevelData(level: LevelData, mode?: GameMode) {
    this.clearPendingShootoutTimers();
    const snap = this.stateManager.getSnapshot();
    const targetMode =
      mode ?? (snap.mode === 'shootout' || snap.mode === 'cup' ? 'challenge' : snap.mode);
    this.currentLevel = level;
    this.colliders = this.levelManager.buildCollidersForLevel(level);
    this.activeKickerCollider = null;
    this.goalBlockers = this.levelManager.buildGoalBlockersForLevel(level);

    this.replayController.stopPlayback();
    this.replayController.cancelCapture();
    this.resetBallToStart();
    this.playerController.loadObstacles(level.obstacles);
    this.playerController.hideStriker();
    this.playerController.setStrikerRingColor(0x3b82f6);
    this.sideRailsGroup.visible = level.sideRails;
    this.rebuildGoalBlockerVisuals();
    this.rebuildGoalTargetVisuals();

    this.shotController.cancelCharge();
    this.goalScoredThisAttempt = false;
    this.settleAfterMissTimer = 0;
    this.simElapsedTimer = 0;
    this.shotTargetsHit = 0;
    this.shotWallPasses = 0;
    this.crowdExcite = 0;
    this.whiffMissReason = null;
    this.whiffTimer = 0;
    this.confettiMesh.visible = false;

    this.stateManager.startLevel(level.id, targetMode, {
      customLevelId: level.customId ?? null,
      title: level.title,
      category: level.category,
      dailyDateKey: targetMode === 'daily' ? this.dailyDateKey : '',
    });
    const stageKey = `${level.id}:${level.customId ?? ''}`;
    if (stageKey !== this.rolledWeatherStageKey) {
      this.rolledWeatherStageKey = stageKey;
      if (this.weatherMode === 'dynamic') {
        this.rollWeatherAndWind(false, true);
      }
    }
    this.onLevelChange?.(level);
    if (!this.tsubasa3DActive) {
      this.cameraController.setPreset(this.activeCamPreset, level.ballStart);
    }
    this.refreshTrajectoryPreview();
  }

  loadLevel(levelId: number, mode?: GameMode) {
    this.testingCustomDraft = null;
    this.activeCustomLevelData = null;
    const level = this.levelManager.getLevel(levelId);
    this.applyLevelData(level, mode);
  }

  loadCustomLevel(custom: CustomLevelData, mode?: GameMode) {
    this.testingCustomDraft = null;
    this.activeCustomLevelData = {
      ...custom,
      ballStart: { ...custom.ballStart },
      obstacles: custom.obstacles.map((o) => ({ ...o })),
    };
    const level = this.levelManager.customToLevelData(custom, 900);
    this.applyLevelData(level, mode);
  }

  getCurrentLevel(): LevelData {
    return this.currentLevel;
  }

  /**
   * Captures a genuine 3D screenshot of any campaign stage (1..80) directly from the live
   * Three.js scene and restores the active level/camera/HUD markers immediately afterward.
   */
  captureStageThumbnail(levelId: number, width = 640, height = 400): string | null {
    if (!this.renderer || !this.scene || !this.cameraController) return null;
    const lvl = this.levelManager.getLevel(levelId);
    if (!lvl) return null;

    // Snapshot live state so we leave the player's session untouched
    const prevLevel = this.currentLevel;
    const prevGoalBlockers = this.goalBlockers;
    const prevBall = {
      x: this.ballBody.x,
      y: this.ballBody.y,
      z: this.ballBody.z,
      vx: this.ballBody.vx,
      vy: this.ballBody.vy,
      vz: this.ballBody.vz,
    };
    const prevBallRot = this.ballController.getSphereRotation();
    const prevRailsVisible = this.sideRailsGroup.visible;
    const prevPlacementVisible = this.placementZoneRing.visible;
    const prevTrajVisible = this.trajectoryDotsMesh.visible;
    const prevTrailVisible = this.ballTrailMesh.visible;
    const prevConfettiVisible = this.confettiMesh.visible;
    const prevStrikerVisible = this.playerController.strikerRig.root.visible;

    const prevObsPositions = this.playerController.getObstacleVisualPositions();
    const snapCam = new THREE.PerspectiveCamera(44, width / height, 0.2, 340);

    // Frame the ball start, defenders/keepers, and target goal cleanly in 16:10
    const focusX = THREE.MathUtils.clamp(lvl.ballStart.x * 0.3, -3.5, 3.5);
    const midZ = (lvl.ballStart.z + TARGET_GOAL_Z) * 0.5;
    const camZ = THREE.MathUtils.clamp(lvl.ballStart.z + 9.2, -5.0, PITCH_LENGTH / 2 + 8.0);
    const camX = focusX + (lvl.ballStart.x >= 0 ? -3.2 : 3.2);
    snapCam.position.set(camX, 12.2, camZ);
    snapCam.lookAt(focusX * 0.45, 0.35, midZ - 1.2);
    snapCam.updateMatrixWorld(true);

    try {
      // Load target stage geometry with clean pitch (no guides, trails, confetti, or fog)
      this.goalBlockers = this.levelManager.buildGoalBlockersForLevel(lvl);
      this.currentLevel = lvl;
      this.playerController.loadObstacles(lvl.obstacles);
      this.playerController.strikerRig.root.visible = false;
      this.sideRailsGroup.visible = lvl.sideRails;
      this.rebuildGoalBlockerVisuals();
      this.rebuildGoalTargetVisuals();

      this.ballController.applyReplayPose(lvl.ballStart.x, BALL_RADIUS, lvl.ballStart.z, 0, 0, 0);
      this.placementZoneRing.visible = false;
      this.trajectoryDotsMesh.visible = false;
      this.ballTrailMesh.visible = false;
      this.skillAuraMesh.visible = false;
      this.confettiMesh.visible = false;

      // Render straight from the real WebGL scene with fog disabled
      const prevFog = this.scene.fog;
      this.scene.fog = null;
      this.renderer.render(this.scene, snapCam);
      this.scene.fog = prevFog;

      const srcCanvas = this.renderer.domElement;
      const outCanvas = document.createElement('canvas');
      outCanvas.width = width;
      outCanvas.height = height;
      const ctx = outCanvas.getContext('2d');
      if (!ctx) return null;

      // Center cover-crop into target 16:10 thumbnail
      const srcRatio = srcCanvas.width / Math.max(1, srcCanvas.height);
      const dstRatio = width / height;
      let sx = 0;
      let sy = 0;
      let sw = srcCanvas.width;
      let sh = srcCanvas.height;
      if (srcRatio > dstRatio) {
        sw = Math.round(srcCanvas.height * dstRatio);
        sx = Math.round((srcCanvas.width - sw) / 2);
      } else {
        sh = Math.round(srcCanvas.width / dstRatio);
        sy = Math.round((srcCanvas.height - sh) / 2);
      }
      ctx.drawImage(srcCanvas, sx, sy, sw, sh, 0, 0, width, height);
      return outCanvas.toDataURL('image/jpeg', 0.82);
    } catch {
      return null;
    } finally {
      // Always restore the player's exact previous level state
      this.currentLevel = prevLevel;
      this.goalBlockers = prevGoalBlockers;
      this.playerController.loadObstacles(prevLevel.obstacles, prevObsPositions);
      this.playerController.strikerRig.root.visible = prevStrikerVisible;
      this.sideRailsGroup.visible = prevRailsVisible;
      this.rebuildGoalBlockerVisuals();
      this.rebuildGoalTargetVisuals();

      this.ballController.applyReplayPose(
        prevBall.x,
        prevBall.y,
        prevBall.z,
        prevBallRot.rx,
        prevBallRot.ry,
        prevBallRot.rz
      );
      this.placementZoneRing.visible = prevPlacementVisible;
      this.trajectoryDotsMesh.visible = prevTrajVisible;
      this.ballTrailMesh.visible = prevTrailVisible;
      this.skillAuraMesh.visible = true;
      this.confettiMesh.visible = prevConfettiVisible;

      // Re-render normal view immediately so the background never flashes
      this.renderer.render(this.scene, this.cameraController.camera);
    }
  }

  isTestingCustomMap(): boolean {
    return this.testingCustomDraft !== null;
  }

  setMode(mode: GameMode) {
    if (mode === 'shootout') {
      this.startShootout('cpu');
      return;
    }
    if (mode === 'full_match') {
      this.startFullMatch('cpu');
      return;
    }
    if (mode === 'cup') {
      this.startCupTournament(0);
      return;
    }
    if (mode === 'daily') {
      this.startDailyChallenge();
      return;
    }
    const prevMode = this.stateManager.getSnapshot().mode;
    if (
      prevMode === 'shootout' ||
      prevMode === 'cup' ||
      prevMode === 'daily' ||
      prevMode === 'full_match'
    ) {
      const save = this.storageManager.load();
      this.loadLevel(save.unlockedLevel, mode);
      return;
    }
    this.stateManager.setMode(mode);
    this.refreshTrajectoryPreview();
  }

  resetCurrentLevel() {
    const snap = this.stateManager.getSnapshot();
    if (snap.mode === 'full_match' && snap.fullMatch) {
      this.startFullMatch(snap.fullMatch.opponent);
      return;
    }
    if (snap.mode === 'shootout' && snap.shootout) {
      this.startShootout(snap.shootout.opponent);
      return;
    }
    if (snap.mode === 'cup') {
      this.startCupTournament(0);
      return;
    }
    if (snap.mode === 'daily') {
      this.startDailyChallenge();
      return;
    }
    if (this.currentLevel?.isCustom && this.testingCustomDraft) {
      this.applyLevelData(
        this.levelManager.customToLevelData(
          {
            ...this.testingCustomDraft,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          },
          900
        )
      );
      return;
    }
    this.applyLevelData(this.currentLevel);
  }

  prepareRetryShot() {
    this.resetBallToStart();
    this.goalScoredThisAttempt = false;
    this.settleAfterMissTimer = 0;
    this.simElapsedTimer = 0;
    this.shotTargetsHit = 0;
    this.shotWallPasses = 0;
    this.whiffMissReason = null;
    this.whiffTimer = 0;
    this.goalTargetRigs.forEach((r) => r.setHit(false));
    this.colliders.forEach((c) => {
      c.diveX = 0;
      c.tiltX = 0;
      c.tiltZ = 0;
      if (!c.motion) c.x = c.baseX;
    });
    this.refreshTrajectoryPreview();
  }

  private resetBallToStart() {
    this.ballBody = {
      x: this.currentLevel.ballStart.x,
      y: BALL_RADIUS,
      z: this.currentLevel.ballStart.z,
      vx: 0,
      vy: 0,
      vz: 0,
      spinY: 0,
    };
    this.physicsEngine.resetAccumulator();
    this.clearBallTrail();
    this.ballController.sync(this.ballBody, 0);
    this.placementZoneRing.position.set(
      this.ballBody.x,
      MAT_TOP_Y + 0.004,
      this.ballBody.z
    );
    this.reachZoneRing.position.set(
      this.ballBody.x,
      MAT_TOP_Y + 0.005,
      this.ballBody.z
    );
  }

  tryPlaceStrikerAt(x: number, z: number): boolean {
    const snap = this.stateManager.getSnapshot();
    if (snap.state !== 'PLACING' && snap.state !== 'AIMING') return false;
    if (!this.stateManager.canReposition()) return false;

    const cand = this.resolvePlacementCandidate(x, z);
    if (!cand.valid) return false;

    const angleDeg = Math.round((cand.angleRad * 180) / Math.PI);
    const localRight = this.computeBallLocalRight(cand.x, cand.z, cand.angleRad);

    this.playerController.hidePlacementPreview();
    this.playerController.placeStriker(cand.x, cand.z, cand.angleRad);
    this.stateManager.setAngleDeg(angleDeg);
    this.stateManager.setLoftRatio(cand.loftRatio);
    this.stateManager.setStrikerEdgeOffset(localRight);
    this.stateManager.onStrikerPlaced();
    this.playerController.updateContactGuide(localRight, true);
    this.audioManager.playPlaceCard();
    this.refreshTrajectoryPreview();
    return true;
  }

  clearStrikerPlacement() {
    if (!this.stateManager.clearStrikerPlacement()) return;
    this.shotController.cancelCharge();
    this.playerController.hideStriker();
    this.trajectoryDotsMesh.count = 0;
    this.reboundRingsMesh.count = 0;
    this.audioManager.playPlaceCard();
  }

  autoPlaceBehindBall() {
    const bx = this.ballBody.x;
    const bz = this.ballBody.z + 1.05;
    if (!this.tryPlaceStrikerAt(bx, bz)) {
      this.tryPlaceStrikerAt(bx, this.ballBody.z + 0.85);
    }
  }

  applyPracticeHintSetup() {
    const v = this.currentLevel.verifiedShot;
    const angleRad = (v.angleDeg * Math.PI) / 180;
    const dist = Math.hypot(
      v.strikerX - this.currentLevel.ballStart.x,
      v.strikerZ - this.currentLevel.ballStart.z
    );
    const localRight = this.computeBallLocalRight(
      v.strikerX,
      v.strikerZ,
      angleRad
    );
    this.resetBallToStart();
    this.playerController.placeStriker(v.strikerX, v.strikerZ, angleRad);
    this.stateManager.setAngleDeg(v.angleDeg);
    this.stateManager.setLoftRatio(computeLoftRatioFromDistance(dist));
    this.stateManager.setStrikerEdgeOffset(localRight);
    this.stateManager.updateChargePower(v.power);
    this.stateManager.onStrikerPlaced();
    this.playerController.updateContactGuide(localRight, true);
    this.audioManager.playPlaceCard();
    this.refreshTrajectoryPreview();
  }

  setPlacementFaceMode(mode: 'ball' | 'goal') {
    this.stateManager.setPlacementFaceMode(mode);
  }

  setStrikerAngleDeg(deg: number) {
    const snap = this.stateManager.getSnapshot();
    if (!snap.hasPlacedStriker) return;
    if (snap.state !== 'AIMING' && snap.state !== 'CHARGING') return;

    this.stateManager.setAngleDeg(deg);
    const rad = (deg * Math.PI) / 180;
    this.playerController.setStrikerAngle(rad);
    const t = this.playerController.getStrikerTransform();
    const localRight = this.computeBallLocalRight(t.x, t.z, rad);
    this.stateManager.setStrikerEdgeOffset(localRight);
    this.playerController.updateContactGuide(localRight, true);
    this.refreshTrajectoryPreview();
  }

  /**
   * Slides the placed striker laterally along its own cardstock width axis so the
   * user can strike with the Left Edge (-0.58), Center (0), or Right Edge (+0.58)
   * without forcing the card to rotate back to the ball center.
   */
  setStrikerEdgeOffset(targetLocalRight: number) {
    const snap = this.stateManager.getSnapshot();
    if (!snap.hasPlacedStriker) return;
    if (snap.state !== 'AIMING' && snap.state !== 'CHARGING') return;

    const t = this.playerController.getStrikerTransform();
    if (!t.visible) return;

    const clampedEdge = Math.max(-0.58, Math.min(0.58, targetLocalRight));
    const snapX = -Math.sin(t.angle);
    const snapZ = -Math.cos(t.angle);
    const rightX = Math.cos(t.angle);
    const rightZ = -Math.sin(t.angle);

    const dx = this.ballBody.x - t.x;
    const dz = this.ballBody.z - t.z;
    const currentFwd = Math.max(0.45, dx * snapX + dz * snapZ);

    const candX = this.ballBody.x - clampedEdge * rightX - currentFwd * snapX;
    const candZ = this.ballBody.z - clampedEdge * rightZ - currentFwd * snapZ;

    if (
      !this.collisionManager.isPlacementValid(
        candX,
        candZ,
        this.ballBody.x,
        this.ballBody.z,
        this.colliders,
        PLACEMENT_MIN_DIST - 0.04,
        PLACEMENT_MAX_DIST
      )
    ) {
      return;
    }

    this.playerController.placeStriker(candX, candZ, t.angle);
    const actualDist = Math.hypot(
      candX - this.ballBody.x,
      candZ - this.ballBody.z
    );
    this.stateManager.setLoftRatio(computeLoftRatioFromDistance(actualDist));
    this.stateManager.setStrikerEdgeOffset(clampedEdge);
    this.playerController.updateContactGuide(clampedEdge, true);
    this.refreshTrajectoryPreview();
  }

  aimStrikerAtBall() {
    const t = this.playerController.getStrikerTransform();
    if (!t.visible) return;
    const dx = this.ballBody.x - t.x;
    const dz = this.ballBody.z - t.z;
    const deg = Math.round((Math.atan2(-dx, -dz) * 180) / Math.PI);
    this.setStrikerAngleDeg(deg);
  }

  setPreviewPower(power: number) {
    this.stateManager.updateChargePower(power);
    this.refreshTrajectoryPreview();
  }

  beginChargeShot() {
    const snap = this.stateManager.getSnapshot();
    if (!snap.hasPlacedStriker) return;
    if (snap.state !== 'AIMING') return;
    if (snap.mode === 'full_match' && snap.fullMatch?.phase !== 'AIMING') {
      return;
    }

    this.playerController.hidePlacementPreview();
    this.resetBallToStart();
    this.shotController.startCharge();
    this.stateManager.beginCharging();
    if (snap.mode === 'practice') {
      this.refreshTrajectoryPreview();
    }
  }

  releaseChargeShot() {
    if (!this.shotController.isCharging()) return;
    const snap = this.stateManager.getSnapshot();
    const t = this.playerController.getStrikerTransform();
    if (!t.visible) {
      this.shotController.cancelCharge();
      return;
    }

    const power = snap.chargePower;
    const technique = snap.shotTechnique;
    const shot = this.shotController.releaseShot(
      this.physicsEngine,
      t.x,
      t.z,
      t.angle,
      this.currentLevel.ballStart,
      power,
      technique
    );
    this.ballBody = shot.ball;
    if (snap.mode === 'full_match' && snap.fullMatch && shot.hit) {
      const fm = snap.fullMatch;
      const tState = fm.turn === 'p1' ? fm.team1 : fm.team2;
      const kicker = tState.starters.find((s) => s.id === fm.activeKickerId);
      this.activeKickerCollider = this.buildActiveKickerCollider(
        kicker?.id ?? fm.activeKickerId,
        t.x,
        t.z,
        t.angle,
        kicker?.role === 'gk' ? 'keeper' : 'defender'
      );
    } else {
      this.activeKickerCollider = null;
    }
    const isCpuShot =
      (snap.mode === 'shootout' &&
        snap.shootout?.opponent === 'cpu' &&
        snap.shootout.turn === 'p2') ||
      (snap.mode === 'cup' && snap.cup?.turn === 'cpu') ||
      (snap.mode === 'full_match' &&
        snap.fullMatch?.opponent === 'cpu' &&
        snap.fullMatch.turn === 'p2');
    if (shot.hit && !isCpuShot) {
      const updatedSave = this.storageManager.recordShotTaken(
        technique === 'topspin' || technique === 'knuckle'
      );
      this.onSaveDataChange?.(updatedSave);
    }
    this.clearBallTrail();
    this.playerController.updateContactGuide(0, false);

    this.playerController.triggerSnapRelease(power);
    this.audioManager.playCardSnap(shot.hit ? power : power * 0.45, shot.hit);
    this.goalScoredThisAttempt = false;
    this.settleAfterMissTimer = 0;
    this.simElapsedTimer = 0;
    this.shotMotionStart = this.motionElapsed;
    this.shotTargetsHit = 0;
    this.shotWallPasses = 0;
    this.goalTargetRigs.forEach((r) => r.setHit(false));

    // Begin frame capture for Multi-Angle Slow-Motion Replay!
    const save = this.storageManager.load();
    const shotSetup: ShotSetupParams = {
      levelId: this.currentLevel.id,
      levelTitle: this.currentLevel.title,
      customLevel: this.currentLevel.isCustom
        ? this.activeCustomLevelData ?? undefined
        : undefined,
      strikerX: t.x,
      strikerZ: t.z,
      angleDeg: Math.round((t.angle * 180) / Math.PI),
      power,
      playerId: save.selectedPlayerId,
      ballId: save.selectedBallId,
      wind: { ...this.currentWind },
      weatherId: this.activeWeather,
      technique,
    };

    if (shot.hit && this.currentWind.speedKmh >= 15) {
      this.audioManager.playGustWhoosh(
        Math.min(1, this.currentWind.speedKmh / 34)
      );
    }

    this.replayController.beginCapture({
      levelId: this.currentLevel.id,
      levelTitle: this.currentLevel.title,
      strikerX: t.x,
      strikerZ: t.z,
      strikerAngle: t.angle,
      ballStart: this.currentLevel.ballStart,
      shotSetup,
      wind: { ...this.currentWind },
      weatherId: this.activeWeather,
    });

    if (!shot.hit) {
      this.whiffMissReason =
        shot.missReason ??
        'Striker missed the ball — place closer or aim directly at the ball.';
      this.whiffTimer = 0;
    } else {
      this.whiffMissReason = null;
      this.whiffTimer = 0;
    }

    this.trajectoryDotsMesh.count = 0;
    this.reboundRingsMesh.count = 0;

    this.stateManager.beginSimulation();
  }

  // --- Player, Ball, Pitch, Weather & Stadium Lighting Controls ---
  selectPlayerVersion(playerId: string) {
    const ver = getPlayerVersion(playerId);
    this.playerController.setPlayerVersion(ver);
    const save = this.storageManager.setSelectedPlayer(ver.id);
    this.onSaveDataChange?.(save);
  }

  selectBallVersion(ballId: string) {
    const ver = getBallVersion(ballId);
    this.ballController.setBallVersion(ver);
    const save = this.storageManager.setSelectedBall(ver.id);
    this.onSaveDataChange?.(save);
  }

  selectPitchTheme(pitchId: string) {
    const theme = getPitchTheme(pitchId);
    const nextTex = createPitchMatTexture(this.maxAnisotropy, theme);
    const oldTex = this.matTex;
    this.matTex = nextTex;
    this.matTopMat.map = nextTex;
    this.matTopMat.needsUpdate = true;
    oldTex.dispose();

    const save = this.storageManager.setSelectedPitch(theme.id);
    this.onSaveDataChange?.(save);
  }

  claimDailyCheckIn() {
    const res = this.storageManager.claimDailyCheckIn();
    if (res.ok) this.audioManager.playGoalFanfare();
    this.onSaveDataChange?.(res.save);
    return res;
  }

  purchaseShopItem(shopItemId: string) {
    const res = this.storageManager.purchaseShopItem(shopItemId);
    if (res.ok) {
      this.playerController.setPlayerVersion(
        getPlayerVersion(res.save.selectedPlayerId)
      );
      this.ballController.setBallVersion(
        getBallVersion(res.save.selectedBallId)
      );
      this.selectPitchTheme(res.save.selectedPitchId);
      this.audioManager.playGoalFanfare();
    }
    this.onSaveDataChange?.(res.save);
    return res;
  }

  claimEventReward(eventId: string) {
    const res = this.storageManager.claimEventReward(eventId);
    if (res.ok) this.audioManager.playGoalFanfare();
    this.onSaveDataChange?.(res.save);
    return res;
  }

  openGiftBox() {
    const res = this.storageManager.openGiftBox();
    if (res.ok) this.audioManager.playGoalFanfare();
    this.onSaveDataChange?.(res.save);
    return res;
  }

  claimDailyMission(missionId: string) {
    const res = this.storageManager.claimDailyMission(missionId);
    if (res.ok) this.audioManager.playGoalFanfare();
    this.onSaveDataChange?.(res.save);
    return res;
  }

  claimDailyMilestone(milestoneId: string) {
    const res = this.storageManager.claimDailyMilestone(milestoneId);
    if (res.ok) this.audioManager.playGoalFanfare();
    this.onSaveDataChange?.(res.save);
    return res;
  }

  claimCareerQuest(questId: string) {
    const res = this.storageManager.claimCareerQuest(questId);
    if (res.ok) this.audioManager.playGoalFanfare();
    this.onSaveDataChange?.(res.save);
    return res;
  }

  private isWetWeather(w: ResolvedWeatherId): boolean {
    return w === 'rain' || w === 'storm';
  }

  private buildWindState(
    x: number,
    z: number,
    gustStrength: number,
    gustPhase: number
  ): WindState {
    const mag = Math.hypot(x, z);
    const speedKmh = mag < 0.08 ? 0 : Math.round(mag * 7.2);
    // 0 deg = blowing toward goal (-Z), +90 = +X right, 180 = +Z headwind, 270 = -X left
    const angleDeg =
      mag < 0.08
        ? 0
        : Math.round(((Math.atan2(x, -z) * 180) / Math.PI + 360) % 360);
    return {
      x: Number(x.toFixed(3)),
      z: Number(z.toFixed(3)),
      gustStrength: Number(gustStrength.toFixed(3)),
      gustPhase: Number(gustPhase.toFixed(3)),
      speedKmh,
      angleDeg,
    };
  }

  private generateWindForWeather(w: ResolvedWeatherId): WindState {
    if (w === 'clear') {
      return this.buildWindState(0, 0, 0, 0);
    }
    const minMag = w === 'breezy' ? 1.8 : w === 'rain' ? 2.1 : 3.4;
    const maxMag = w === 'breezy' ? 3.5 : w === 'rain' ? 3.9 : 5.3;
    const mag = minMag + Math.random() * (maxMag - minMag);

    // Favor crosswind & diagonal directions so players feel ball curve cleanly
    const sign = Math.random() < 0.5 ? 1 : -1;
    const crossBiasDeg = sign * (38 + Math.random() * 105);
    const rad = (crossBiasDeg * Math.PI) / 180;
    const wx = Math.sin(rad) * mag;
    const wz = -Math.cos(rad) * mag;
    const gustStrength =
      w === 'storm'
        ? 0.72 + Math.random() * 0.28
        : 0.44 + Math.random() * 0.38;
    const gustPhase = Math.random() * Math.PI * 2;
    return this.buildWindState(wx, wz, gustStrength, gustPhase);
  }

  private rollWeatherAndWind(
    playCue: boolean,
    immediate: boolean,
    forceBreezy = false
  ) {
    let resolved: ResolvedWeatherId;
    if (this.weatherMode === 'dynamic') {
      const r = Math.random();
      resolved = forceBreezy
        ? 'breezy'
        : r < 0.46
        ? 'breezy'
        : r < 0.72
        ? 'rain'
        : r < 0.88
        ? 'clear'
        : 'storm';
    } else {
      resolved = this.weatherMode;
    }

    this.activeWeather = resolved;
    this.targetWind = this.generateWindForWeather(resolved);
    if (immediate) {
      this.currentWind = { ...this.targetWind };
    }

    if (playCue && this.targetWind.speedKmh >= 12) {
      this.audioManager.playGustWhoosh(
        Math.min(1, this.targetWind.speedKmh / 34)
      );
    }

    this.stateManager.setAtmosphereState(
      this.weatherMode,
      this.activeWeather,
      immediate ? this.currentWind : this.targetWind
    );
    this.applyLightingValues(this.currentLightingLevel);
  }

  setWeatherMode(mode: WeatherModeId) {
    this.weatherMode = mode;
    const save = this.storageManager.setSelectedWeather(mode);
    this.onSaveDataChange?.(save);
    this.rollWeatherAndWind(true, true);
    this.refreshTrajectoryPreview();
  }

  rollNewWindGust() {
    if (this.weatherMode === 'clear') {
      this.weatherMode = 'breezy';
      const save = this.storageManager.setSelectedWeather('breezy');
      this.onSaveDataChange?.(save);
    }
    this.rollWeatherAndWind(true, true);
    this.refreshTrajectoryPreview();
  }

  setLightingPreset(presetId: StadiumLightingId) {
    this.lightingPresetId = presetId;
    this.stateManager.setLightingPresetId(presetId);
    this.applyLightingValues(this.currentLightingLevel);
    const save = this.storageManager.setSelectedLightingPreset(presetId);
    this.onSaveDataChange?.(save);
  }

  private applyLightingValues(level: number) {
    const clamped = Math.max(0.35, Math.min(1.3, level));
    this.currentLightingLevel = clamped;
    const preset = getStadiumLightingPreset(this.lightingPresetId);

    const isRain = this.activeWeather === 'rain';
    const isStorm = this.activeWeather === 'storm';
    const weatherIntensityMul = isStorm ? 0.68 : isRain ? 0.84 : 1.0;
    const lightningBoost = this.currentLightningFlash * 1.15;

    // Blend sky toward slate during rain/storm, then briefly brighten on lightning
    _colorTmp.setHex(preset.skyHex);
    if (isStorm) {
      _colorTmp.lerp(new THREE.Color(0x1e293b), 0.52);
    } else if (isRain) {
      _colorTmp.lerp(new THREE.Color(0x64748b), 0.32);
    }
    if (lightningBoost > 0.02) {
      _colorTmp.lerp(new THREE.Color(0xdbeafe), Math.min(0.6, lightningBoost * 0.45));
    }

    (this.scene.background as THREE.Color).copy(_colorTmp);
    this.scene.fog = null;

    this.renderer.toneMappingExposure =
      preset.exposureBase + 0.52 * clamped * weatherIntensityMul + lightningBoost * 0.14;

    this.hemiLight.color.setHex(preset.hemiSkyHex);
    this.hemiLight.groundColor.setHex(preset.hemiGroundHex);
    this.hemiLight.intensity =
      preset.hemiIntensity * clamped * weatherIntensityMul + lightningBoost * 0.45;

    this.keyLight.color.setHex(preset.keyHex);
    this.keyLight.position.set(...preset.keyPos);
    this.keyLight.intensity =
      preset.keyIntensity * clamped * weatherIntensityMul + lightningBoost * 0.6;

    this.rimLight.color.setHex(lightningBoost > 0.05 ? 0xe0f2fe : preset.rimHex);
    this.rimLight.position.set(...preset.rimPos);
    this.rimLight.intensity =
      preset.rimIntensity * clamped + lightningBoost * 1.35;

    this.scene.environmentIntensity =
      preset.envIntensity * clamped * weatherIntensityMul;

    const stormFloodBoost = isStorm ? 1.55 : isRain ? 0.55 : 0;
    const floodIntensity =
      (preset.floodlightIntensity + stormFloodBoost) * (0.45 + 0.55 * clamped);
    const emissiveIntensity =
      preset.lampEmissiveIntensity + (isStorm ? 0.9 : isRain ? 0.35 : 0);
    this.stadiumRig?.setFloodlights(
      floodIntensity,
      preset.floodlightHex,
      emissiveIntensity
    );

    if (this.matTopMat) {
      this.matTopMat.roughness = isStorm ? 0.48 : isRain ? 0.56 : 0.86;
    }
  }

  setLightingLevel(level: number) {
    this.applyLightingValues(level);
    const save = this.storageManager.setLightingLevel(level);
    this.onSaveDataChange?.(save);
  }

  // --- Multi-Angle Slow-Motion Replay & Saved Shots Methods ---
  getReplayHistory(): ReplayRecording[] {
    return this.replayController.getRecordings();
  }

  openReplay(recordingId?: string) {
    const rec = this.replayController.startPlayback(recordingId);
    if (!rec) return;
    this.clearBallTrail();
    this.trajectoryDotsMesh.count = 0;
    this.reboundRingsMesh.count = 0;
    this.confettiMesh.visible = false;
    this.cameraController.setReplayLimits(true);
    this.stateManager.enterReplay(rec.outcomeLabel, rec.duration);
  }

  closeReplay() {
    this.replayController.stopPlayback();
    this.clearBallTrail();
    this.cameraController.setReplayLimits(false);
    this.stateManager.exitReplay();
    const snap = this.stateManager.getSnapshot();
    if (snap.state === 'AIMING' || snap.state === 'PLACING') {
      this.resetBallToStart();
      this.colliders.forEach((c) => {
        c.tiltX = 0;
        c.tiltZ = 0;
      });
      this.netShake = 0;
      this.goalRig.netGroup.position.z = 0;
      this.goalRig.netGroup.rotation.y = 0;
      this.refreshTrajectoryPreview();
    }
    this.cameraController.setPreset('default');
  }

  toggleReplayPause() {
    const paused = this.replayController.togglePaused();
    this.stateManager.setReplayPaused(paused);
  }

  setReplaySpeed(speed: ReplaySpeed) {
    this.replayController.setSpeed(speed);
    this.stateManager.setReplaySpeed(speed);
  }

  setReplayCameraAngle(angle: ReplayCameraAngle) {
    this.replayController.setCameraAngle(angle);
    this.stateManager.setReplayAngle(angle);
  }

  seekReplayProgress(progress: number) {
    this.replayController.seekProgress(progress);
    this.stateManager.setReplayProgress(progress);
  }

  buildSavedShotFromRecording(
    rec: ReplayRecording,
    customTitle?: string
  ): SavedShot | null {
    if (!rec.shotSetup) return null;
    const bounces = rec.reboundsCount ?? 0;
    const fallbackTitle =
      rec.outcome === 'goal'
        ? bounces > 0
          ? `${rec.levelTitle} (${bounces}-Bounce Goal)`
          : `${rec.levelTitle} Goal`
        : `${rec.levelTitle} Shot`;
    return {
      ...rec.shotSetup,
      id: `shot_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: customTitle?.trim() || fallbackTitle,
      outcome: rec.outcome,
      outcomeLabel: rec.outcomeLabel,
      reboundsCount: bounces,
      createdAt: Date.now(),
    };
  }

  saveActiveShot(customTitle?: string): SavedShot | null {
    const rec =
      this.replayController.getActiveRecording() ??
      this.replayController.getLatestRecording();
    if (!rec) return null;
    const saved = this.buildSavedShotFromRecording(rec, customTitle);
    if (!saved) return null;
    const nextSave = this.storageManager.saveShot(saved);
    this.onSaveDataChange?.(nextSave);
    return saved;
  }

  copyActiveShotShareLink(): boolean {
    const rec =
      this.replayController.getActiveRecording() ??
      this.replayController.getLatestRecording();
    if (!rec) return false;
    const shot = this.buildSavedShotFromRecording(rec);
    if (!shot) return false;
    const url = buildShotShareUrl(shot);
    navigator.clipboard?.writeText(url).catch(() => undefined);
    return true;
  }

  deleteSavedShot(id: string) {
    const nextSave = this.storageManager.deleteSavedShot(id);
    this.onSaveDataChange?.(nextSave);
  }

  loadSavedShotSetup(shot: SavedShot) {
    if (shot.customLevel) {
      this.loadCustomLevel(shot.customLevel, 'practice');
    } else {
      this.loadLevel(shot.levelId, 'practice');
    }
    if (shot.wind) {
      this.activeWeather = shot.weatherId ?? 'breezy';
      this.currentWind = { ...shot.wind };
      this.targetWind = { ...shot.wind };
      this.stateManager.setAtmosphereState(
        this.weatherMode,
        this.activeWeather,
        this.currentWind
      );
      this.applyLightingValues(this.currentLightingLevel);
    }

    const angleRad = (shot.angleDeg * Math.PI) / 180;
    const dist = Math.hypot(
      shot.strikerX - this.currentLevel.ballStart.x,
      shot.strikerZ - this.currentLevel.ballStart.z
    );
    if (shot.technique) {
      this.stateManager.setShotTechnique(shot.technique);
    }
    this.resetBallToStart();
    this.playerController.placeStriker(shot.strikerX, shot.strikerZ, angleRad);
    this.stateManager.setAngleDeg(shot.angleDeg);
    this.stateManager.setLoftRatio(computeLoftRatioFromDistance(dist));
    this.stateManager.updateChargePower(shot.power);
    this.stateManager.onStrikerPlaced();
    this.audioManager.playPlaceCard();
    this.refreshTrajectoryPreview();
  }

  playSavedShot(shot: SavedShot) {
    if (shot.customLevel) {
      this.loadCustomLevel(shot.customLevel, 'practice');
    } else {
      this.loadLevel(shot.levelId, 'practice');
    }
    this.selectPlayerVersion(shot.playerId);
    this.selectBallVersion(shot.ballId);
    if (shot.technique) {
      this.stateManager.setShotTechnique(shot.technique);
    }
    if (shot.wind) {
      this.activeWeather = shot.weatherId ?? 'breezy';
      this.currentWind = { ...shot.wind };
      this.targetWind = { ...shot.wind };
      this.stateManager.setAtmosphereState(
        this.weatherMode,
        this.activeWeather,
        this.currentWind
      );
      this.applyLightingValues(this.currentLightingLevel);
    }

    const rec = this.simulateShotToRecording(this.currentLevel, shot);
    this.replayController.loadExternalRecording(rec);
    this.trajectoryDotsMesh.count = 0;
    this.reboundRingsMesh.count = 0;
    this.confettiMesh.visible = false;
    this.stateManager.setReplayAvailability(
      this.replayController.getRecordings().length,
      rec.outcomeLabel,
      rec.duration
    );
    this.cameraController.setReplayLimits(true);
    this.stateManager.enterReplay(rec.outcomeLabel, rec.duration);
  }

  importSharedShot(rawCodeOrUrl: string): SavedShot | null {
    const decoded = decodeShotShareCode(rawCodeOrUrl);
    if (!decoded) return null;
    const nextSave = this.storageManager.saveShot(decoded);
    this.onSaveDataChange?.(nextSave);
    this.playSavedShot(decoded);
    return decoded;
  }

  private simulateShotToRecording(
    level: LevelData,
    setup: ShotSetupParams
  ): ReplayRecording {
    const engine = new PhysicsEngine();
    const angleRad = (setup.angleDeg * Math.PI) / 180;
    const technique = setup.technique ?? 'standard';
    const impulse = engine.computeShotImpulse(
      setup.strikerX,
      setup.strikerZ,
      angleRad,
      level.ballStart.x,
      level.ballStart.z,
      setup.power,
      technique
    );

    const simObstacles = this.levelManager.buildCollidersForLevel(level);
    const blockers = this.levelManager.buildGoalBlockersForLevel(level);
    const targets = level.goalTargets ?? [];
    const hitTargets = new Set<string>();

    const ball: BallBody = impulse.hit
      ? {
          x: level.ballStart.x,
          y: BALL_RADIUS,
          z: level.ballStart.z,
          vx: impulse.vx,
          vy: impulse.hopVy,
          vz: impulse.vz,
          spinY: impulse.spinY,
          technique: impulse.technique,
          dipSpin: impulse.dipSpin,
          knucklePhase: impulse.knucklePhase,
        }
      : {
          x: level.ballStart.x,
          y: BALL_RADIUS,
          z: level.ballStart.z,
          vx: 0,
          vy: 0,
          vz: 0,
          spinY: 0,
        };

    const frames: ReplayFrame[] = [];
    const allEvents: PhysicsEvent[] = [];
    const stepEvents: PhysicsEvent[] = [];

    let ballRx = 0;
    let ballRy = 0;
    let ballRz = 0;
    let snapTilt = 0.26 + setup.power * 0.28;
    let snapTiltVel = -4.6 - setup.power * 4.8;
    let snapLunge = 0.22 + setup.power * 0.38;
    let snapLungeVel = -1.8 - setup.power * 2.4;
    let netShake = 0;
    let scored = false;
    let outOfBounds = false;
    let outcomeLabel = impulse.hit
      ? 'Shot stopped short of the goal.'
      : impulse.reason;
    let postGoalSteps = 0;
    let settleSteps = 0;

    const wetTurf = this.isWetWeather(setup.weatherId ?? 'clear');

    const maxSteps = Math.floor(6.5 / FIXED_DT);
    for (let s = 0; s < maxSteps; s++) {
      const t = (s + 1) * FIXED_DT;

      if (impulse.hit) {
        stepEvents.length = 0;
        const res = engine.stepFixed(
          ball,
          simObstacles,
          FIXED_DT,
          level.sideRails,
          scored,
          stepEvents,
          blockers,
          setup.wind,
          wetTurf,
          t,
          targets,
          hitTargets,
          t,
          0
        );
        if (stepEvents.length > 0) {
          allEvents.push(...stepEvents);
        }
        if (res.scored && !scored) {
          scored = true;
          netShake = 1.0;
          outcomeLabel = 'GOAL!';
        }
        if (res.outOfBounds && !scored) {
          outOfBounds = true;
          outcomeLabel = res.missReason ?? 'Ball went out of bounds.';
        }
      }

      ballRx += (ball.vz * FIXED_DT) / BALL_RADIUS;
      ballRz -= (ball.vx * FIXED_DT) / BALL_RADIUS;
      ballRy += ball.spinY * FIXED_DT * 2.2;

      snapTiltVel += (-120 * snapTilt - 11.5 * snapTiltVel) * FIXED_DT;
      snapTilt += snapTiltVel * FIXED_DT;
      snapLungeVel += (-95 * snapLunge - 14 * snapLungeVel) * FIXED_DT;
      snapLunge += snapLungeVel * FIXED_DT;
      netShake *= Math.exp(-5.5 * FIXED_DT);

      if (s % 2 === 0) {
        frames.push({
          t,
          ballX: ball.x,
          ballY: ball.y,
          ballZ: ball.z,
          ballRx,
          ballRy,
          ballRz,
          strikerX: setup.strikerX,
          strikerZ: setup.strikerZ,
          strikerAngle: angleRad,
          strikerVisible: true,
          strikerCompression: 0,
          strikerTilt: snapTilt,
          strikerLunge: Math.max(-0.08, snapLunge),
          netShake,
          obstacleTilts: simObstacles.map((c) => ({
            tiltX: c.tiltX,
            tiltZ: c.tiltZ,
            x: c.x,
            z: c.z,
          })),
        });
      }

      if (!impulse.hit && t >= 0.48) break;
      if (scored) {
        postGoalSteps++;
        if (postGoalSteps >= Math.floor(1.35 / FIXED_DT)) break;
      } else if (outOfBounds) {
        break;
      } else if (impulse.hit) {
        const speedSq = ball.vx * ball.vx + ball.vz * ball.vz;
        if (
          speedSq < 0.015 &&
          Math.abs(ball.vy) < 0.05 &&
          ball.y <= BALL_RADIUS + 0.015
        ) {
          settleSteps++;
          if (settleSteps >= Math.floor(0.35 / FIXED_DT)) break;
        } else {
          settleSteps = 0;
        }
      }
    }

    const reboundsCount = allEvents.filter(
      (ev) =>
        ev.type === 'card_hit' ||
        ev.type === 'teammate_pass' ||
        ev.type === 'rail_hit' ||
        ev.type === 'post_hit' ||
        ev.type === 'blocker_hit'
    ).length;

    return {
      id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      levelId: level.id,
      levelTitle: level.title,
      outcome: scored ? 'goal' : 'miss',
      outcomeLabel,
      duration: frames.length > 0 ? frames[frames.length - 1].t : 0.5,
      frames,
      events: allEvents,
      strikerX: setup.strikerX,
      strikerZ: setup.strikerZ,
      strikerAngle: angleRad,
      ballStart: { ...level.ballStart },
      shotSetup: setup,
      reboundsCount,
    };
  }

  // =========================================================================
  // 6V6 FULL MATCH MODE (2x3min halves, 15s shot clock, closest player, 5 pauses)
  // =========================================================================
  private buildFullMatchPlayerSpec(
    team: 'p1' | 'p2',
    slot: FullMatchPlayerSlot
  ): PlayerVersionDef {
    const isBlue = team === 'p1';
    const isGk = slot.role === 'gk';
    return {
      id: `fm_${team}_${slot.id}_${slot.number}`,
      name: slot.name,
      number: slot.number,
      versionLabel: isBlue ? 'Blue XI' : 'Crimson XI',
      teamLabel: isBlue ? 'BLUE XI' : 'CRIMSON XI',
      primaryColor: isBlue
        ? isGk
          ? '#0F172A'
          : '#1D4ED8'
        : isGk
        ? '#7F1D1D'
        : '#DC2626',
      secondaryColor: isBlue
        ? isGk
          ? '#1E3A8A'
          : '#1E40AF'
        : isGk
        ? '#450A0A'
        : '#991B1B',
      accentColor: isBlue
        ? isGk
          ? '#38BDF8'
          : '#93C5FD'
        : isGk
        ? '#FCD34D'
        : '#FCA5A5',
      badgeText: isGk ? 'GK' : isBlue ? 'P1' : 'P2',
      pattern: isGk ? 'stripes' : 'classic',
    };
  }

  private buildActiveKickerCollider(
    id: string,
    x: number,
    z: number,
    angle: number,
    role: 'keeper' | 'defender' = 'defender'
  ): CardCollider {
    return {
      id,
      x,
      z,
      baseX: x,
      baseZ: z,
      angle,
      halfW: CARD_HALF_W,
      halfD: CARD_HALF_D,
      height: CARD_HEIGHT,
      restitution: 0.8,
      role,
      diveX: 0,
      hitFlash: 0,
      tiltX: 0,
      tiltZ: 0,
      tiltVelX: 0,
      tiltVelZ: 0,
    };
  }

  private buildFullMatchObstacleDefs(fm: FullMatchState): ObstacleCardDef[] {
    const defs: ObstacleCardDef[] = [];
    const addTeam = (team: 'p1' | 'p2', starters: FullMatchPlayerSlot[]) => {
      for (const s of starters) {
        if (s.id === fm.activeKickerId) continue;
        defs.push({
          id: s.id,
          x: s.x,
          z: s.z,
          angleDeg: team === 'p1' ? 0 : 180,
          number: s.number,
          name: s.name,
          role: s.role === 'gk' ? 'keeper' : 'defender',
          teamColor: team === 'p1' ? 'blue' : 'red',
        });
      }
    };
    addTeam('p1', fm.team1.starters);
    addTeam('p2', fm.team2.starters);
    return defs;
  }

  private findClosestFullMatchPlayer(
    fm: FullMatchState,
    ballX: number,
    ballZ: number,
    preferTeam?: 'p1' | 'p2',
    forceTeam?: 'p1' | 'p2'
  ): { team: 'p1' | 'p2'; slot: FullMatchPlayerSlot; dist: number } {
    const bestForTeam = (team: 'p1' | 'p2') => {
      const starters = team === 'p1' ? fm.team1.starters : fm.team2.starters;
      let best = starters[0];
      let bestDist = Infinity;
      for (const s of starters) {
        const d = Math.hypot(s.x - ballX, s.z - ballZ);
        if (d < bestDist) {
          bestDist = d;
          best = s;
        }
      }
      return { team, slot: best, dist: bestDist };
    };

    if (forceTeam) {
      return bestForTeam(forceTeam);
    }

    const p1Best = bestForTeam('p1');
    const p2Best = bestForTeam('p2');
    const TIE_EPSILON = 0.35;

    if (Math.abs(p1Best.dist - p2Best.dist) <= TIE_EPSILON && preferTeam) {
      return preferTeam === 'p1' ? p1Best : p2Best;
    }
    return p1Best.dist <= p2Best.dist ? p1Best : p2Best;
  }

  private resolveFullMatchAutoStance(
    team: 'p1' | 'p2',
    tacticalMode: FullMatchTacticalMode,
    nextTurn: 'p1' | 'p2',
    ballZ: number
  ): 'attack' | 'defend' {
    if (tacticalMode === 'attack' || tacticalMode === 'defend') {
      return tacticalMode;
    }
    // Auto mode: switch dynamically based on possession + field territory
    if (nextTurn === team) return 'attack';
    if (team === 'p1' && ballZ < -1.8) return 'attack';
    if (team === 'p2' && ballZ > 1.8) return 'attack';
    return 'defend';
  }

  private applyFullMatchOffBallRuns(
    fm: FullMatchState,
    ballX: number,
    ballZ: number,
    nextTurn: 'p1' | 'p2',
    nextKickerId: string
  ) {
    fm.team1.resolvedStance = this.resolveFullMatchAutoStance(
      'p1',
      fm.team1.tacticalMode,
      nextTurn,
      ballZ
    );
    fm.team2.resolvedStance = this.resolveFullMatchAutoStance(
      'p2',
      fm.team2.tacticalMode,
      nextTurn,
      ballZ
    );

    const halfW = PITCH_WIDTH / 2 - 0.75;
    const halfL = PITCH_LENGTH / 2 - 0.85;

    const moveTeam = (team: 'p1' | 'p2') => {
      const tState = team === 'p1' ? fm.team1 : fm.team2;
      const forwardSign = team === 'p1' ? -1 : 1; // p1 attacks -Z, p2 attacks +Z
      const stancePush = tState.resolvedStance === 'attack' ? 2.6 : -2.1;

      for (const slot of tState.starters) {
        if (slot.id === nextKickerId) continue;

        if (slot.role === 'gk') {
          slot.x = Number(
            THREE.MathUtils.clamp(ballX * 0.34, -1.25, 1.25).toFixed(2)
          );
          slot.z = slot.baseZ;
          continue;
        }

        const roleScale =
          slot.role === 'fwd' ? 1.15 : slot.role === 'mid' ? 0.95 : 0.72;
        const ballFollowZ = (ballZ - slot.baseZ) * 0.24;
        const randX = (Math.random() - 0.5) * 1.15;
        const randZ = (Math.random() - 0.5) * 1.05;

        const targetX =
          slot.baseX + (ballX - slot.baseX) * 0.16 + randX;
        const targetZ =
          slot.baseZ +
          forwardSign * stancePush * roleScale +
          ballFollowZ +
          randZ;

        slot.x = Number(
          THREE.MathUtils.clamp(targetX, -halfW, halfW).toFixed(2)
        );
        slot.z = Number(
          THREE.MathUtils.clamp(targetZ, -halfL + 0.6, halfL - 0.6).toFixed(2)
        );
      }
    };

    moveTeam('p1');
    moveTeam('p2');

    // Light separation pass so teammates/opponents don't stack on top of each other or the ball
    const allOutfield = [...fm.team1.starters, ...fm.team2.starters].filter(
      (s) => s.id !== nextKickerId && s.role !== 'gk'
    );
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < allOutfield.length; i++) {
        const a = allOutfield[i];
        const dbx = a.x - ballX;
        const dbz = a.z - ballZ;
        const db = Math.hypot(dbx, dbz);
        if (db < 0.95 && db > 0.001) {
          a.x += (dbx / db) * (0.95 - db);
          a.z += (dbz / db) * (0.95 - db);
        }
        for (let j = i + 1; j < allOutfield.length; j++) {
          const b = allOutfield[j];
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const d = Math.hypot(dx, dz);
          if (d < 1.05 && d > 0.001) {
            const push = (1.05 - d) * 0.5;
            a.x -= (dx / d) * push;
            a.z -= (dz / d) * push;
            b.x += (dx / d) * push;
            b.z += (dz / d) * push;
          }
        }
        a.x = Number(THREE.MathUtils.clamp(a.x, -halfW, halfW).toFixed(2));
        a.z = Number(
          THREE.MathUtils.clamp(a.z, -halfL + 0.6, halfL - 0.6).toFixed(2)
        );
      }
    }
  }

  private placeFullMatchKickerBehindBall(
    fm: FullMatchState,
    ballX: number,
    ballZ: number,
    prevPositions?: Record<string, { x: number; z: number }>
  ) {
    const team = fm.turn;
    const tState = team === 'p1' ? fm.team1 : fm.team2;
    const kicker =
      tState.starters.find((s) => s.id === fm.activeKickerId) ??
      tState.starters[5];
    fm.activeKickerId = kicker.id;

    // Stand behind ball along attack direction (p1 attacks -Z -> sits at +Z; p2 attacks +Z -> sits at -Z)
    const dirToOwn = team === 'p1' ? 1 : -1;
    const rawZ = ballZ + dirToOwn * 1.06;
    const sx = Number(
      THREE.MathUtils.clamp(ballX, -PITCH_WIDTH / 2 + 0.35, PITCH_WIDTH / 2 - 0.35).toFixed(2)
    );
    const sz = Number(
      THREE.MathUtils.clamp(rawZ, -PITCH_LENGTH / 2 - 0.85, PITCH_LENGTH / 2 + 0.85).toFixed(2)
    );

    kicker.x = sx;
    kicker.z = sz;

    const worldAngleDeg = team === 'p1' ? 0 : 180;
    const angleRad = (worldAngleDeg * Math.PI) / 180;

    const defs = this.buildFullMatchObstacleDefs(fm);
    this.currentLevel = {
      id: 970,
      title: fm.opponent === 'cpu' ? '6v6 Match vs CPU' : '6v6 2P Match',
      subtitle: '2x3 min halves · 15s shot clock · closest player kicks next',
      category: '6v6 Full Match',
      parRepositions: 0,
      ballStart: { x: ballX, z: ballZ },
      obstacles: defs,
      sideRails: false,
      goalBlocker: 'none',
      hint: 'Pull back on the highlighted player card to aim & kick within 15s!',
      verifiedShot: { strikerX: sx, strikerZ: sz, angleDeg: worldAngleDeg, power: 0.7 },
    };
    this.colliders = this.levelManager.buildCollidersForLevel(this.currentLevel);
    this.goalBlockers = [];

    this.playerController.loadObstacles(defs, prevPositions);
    this.playerController.setStrikerAppearance(
      `fm:${team}:${kicker.id}:${kicker.name}:${kicker.number}:${kicker.role}`,
      this.buildFullMatchPlayerSpec(team, kicker),
      team === 'p1' ? 0x3b82f6 : 0xf59e0b
    );
    this.playerController.placeStriker(sx, sz, angleRad);
    this.resetBallToStart();

    if (fm.opponent === 'p2' && this.activeCamPreset === 'default') {
      this.cameraController.setFullMatchTurnView(team, ballX, ballZ);
    }
  }

  startFullMatch(opponent: FullMatchOpponent) {
    this.clearPendingShootoutTimers();
    this.testingCustomDraft = null;
    this.activeCustomLevelData = null;

    const p1Squad = buildFullMatchSquad('p1', 'balanced');
    const p2Squad = buildFullMatchSquad('p2', 'balanced');

    const fm: FullMatchState = {
      opponent,
      half: 1,
      halfSecondsLeft: FULL_MATCH_HALF_SECONDS,
      turnSecondsLeft: FULL_MATCH_TURN_SECONDS,
      turn: 'p1',
      lastKickerTeam: null,
      activeKickerId: p1Squad.starters[5].id,
      pausedByTeam: null,
      lastGoalTeam: null,
      winner: null,
      statusText: `Kickoff! ${p1Squad.starters[5].name} #${p1Squad.starters[5].number} — Aim & Shoot`,
      phase: 'AIMING',
      team1: {
        name: 'Blue XI',
        score: 0,
        pausesLeft: FULL_MATCH_MAX_PAUSES,
        tacticalMode: 'auto',
        resolvedStance: 'attack',
        formationId: 'balanced',
        starters: p1Squad.starters,
        bench: p1Squad.bench,
      },
      team2: {
        name: opponent === 'cpu' ? 'Crimson CPU' : 'Crimson XI',
        score: 0,
        pausesLeft: FULL_MATCH_MAX_PAUSES,
        tacticalMode: 'auto',
        resolvedStance: 'defend',
        formationId: 'balanced',
        starters: p2Squad.starters,
        bench: p2Squad.bench,
      },
    };

    const closest = this.findClosestFullMatchPlayer(fm, 0, 0, undefined, 'p1');
    fm.activeKickerId = closest.slot.id;
    fm.statusText = `${fm.team1.name} Kickoff: ${closest.slot.name} #${closest.slot.number}`;

    this.replayController.stopPlayback();
    this.replayController.cancelCapture();
    this.sideRailsGroup.visible = false;
    this.goalBlockers = [];
    this.rebuildGoalBlockerVisuals();
    this.goalTargetRigs = [];
    this.rebuildGoalTargetVisuals();
    this.shotController.cancelCharge();
    this.goalScoredThisAttempt = false;
    this.settleAfterMissTimer = 0;
    this.simElapsedTimer = 0;
    this.crowdExcite = 0;
    this.whiffMissReason = null;
    this.whiffTimer = 0;
    this.confettiMesh.visible = false;

    this.placeFullMatchKickerBehindBall(fm, 0, 0);
    this.stateManager.startFullMatchState(fm);
    this.onLevelChange?.(this.currentLevel);
    this.audioManager.playWhistle();
    this.rolledWeatherStageKey = 'full_match';
    if (this.weatherMode === 'dynamic') {
      this.rollWeatherAndWind(false, true);
    }
    this.refreshTrajectoryPreview();
  }

  setFullMatchTactics(team: 'p1' | 'p2', tacticalMode: FullMatchTacticalMode) {
    this.stateManager.setFullMatchTactics(team, tacticalMode);
  }

  pauseFullMatch(team: 'p1' | 'p2') {
    const snap = this.stateManager.getSnapshot();
    if (snap.mode !== 'full_match' || !snap.fullMatch) return;
    if (snap.fullMatch.phase !== 'AIMING') return;

    this.clearPendingShootoutTimers();
    this.shotController.cancelCharge();
    this.pointerChargingOnCard = false;
    this.pointerSlingDrag = false;
    this.playerController.setSlingVisual(false, 0, 0);
    this.playerController.setChargingCompression(0);
    this.cameraController.setEnabled(true);

    if (this.stateManager.pauseFullMatch(team)) {
      this.audioManager.playWhistle();
    }
  }

  resumeFullMatch() {
    const snap = this.stateManager.getSnapshot();
    if (snap.mode !== 'full_match' || snap.fullMatch?.phase !== 'PAUSED') return;

    this.stateManager.resumeFullMatch();
    const updated = this.stateManager.getSnapshot().fullMatch;
    if (!updated) return;

    const prevVis = this.playerController.getObstacleVisualPositions();
    this.placeFullMatchKickerBehindBall(
      updated,
      this.ballBody.x,
      this.ballBody.z,
      prevVis
    );
    this.audioManager.playPlaceCard();
    this.refreshTrajectoryPreview();

    if (updated.opponent === 'cpu' && updated.turn === 'p2') {
      this.scheduleCpuFullMatchKick();
    }
  }

  applyFullMatchFormation(team: 'p1' | 'p2', formationId: FullMatchFormationId) {
    this.stateManager.applyFullMatchFormation(team, formationId);
    const updated = this.stateManager.getSnapshot().fullMatch;
    if (!updated) return;
    const prevVis = this.playerController.getObstacleVisualPositions();
    this.placeFullMatchKickerBehindBall(
      updated,
      this.ballBody.x,
      this.ballBody.z,
      prevVis
    );
  }

  substituteFullMatchPlayer(
    team: 'p1' | 'p2',
    starterId: string,
    benchId: string
  ) {
    this.stateManager.substituteFullMatchPlayer(team, starterId, benchId);
    const updated = this.stateManager.getSnapshot().fullMatch;
    if (!updated) return;
    const prevVis = this.playerController.getObstacleVisualPositions();
    this.placeFullMatchKickerBehindBall(
      updated,
      this.ballBody.x,
      this.ballBody.z,
      prevVis
    );
  }

  startFullMatchSecondHalf() {
    const snap = this.stateManager.getSnapshot();
    if (snap.mode !== 'full_match' || snap.fullMatch?.phase !== 'HALFTIME') {
      return;
    }

    this.confettiMesh.visible = false;
    this.goalScoredThisAttempt = false;
    this.settleAfterMissTimer = 0;
    this.simElapsedTimer = 0;
    this.whiffMissReason = null;
    this.whiffTimer = 0;

    let updatedFm: FullMatchState | null = null;
    this.stateManager.patchFullMatch(
      (fm) => {
        fm.half = 2;
        fm.halfSecondsLeft = FULL_MATCH_HALF_SECONDS;
        fm.turnSecondsLeft = FULL_MATCH_TURN_SECONDS;
        fm.phase = 'AIMING';
        fm.turn = 'p2';
        fm.lastKickerTeam = null;
        fm.lastGoalTeam = null;
        fm.team1.starters.forEach((s) => {
          s.x = s.baseX;
          s.z = s.baseZ;
        });
        fm.team2.starters.forEach((s) => {
          s.x = s.baseX;
          s.z = s.baseZ;
        });
        fm.team1.resolvedStance =
          fm.team1.tacticalMode === 'auto' ? 'defend' : fm.team1.tacticalMode;
        fm.team2.resolvedStance =
          fm.team2.tacticalMode === 'auto' ? 'attack' : fm.team2.tacticalMode;

        const closest = this.findClosestFullMatchPlayer(fm, 0, 0, undefined, 'p2');
        fm.activeKickerId = closest.slot.id;
        fm.statusText = `2nd Half Kickoff: ${fm.team2.name} · ${closest.slot.name} #${closest.slot.number}`;
        updatedFm = fm;
      },
      {
        nextState: 'AIMING',
        strikerAngleDeg: 180,
        chargePower: 0.68,
        loftRatio: 0,
        outcomeReason: '',
      }
    );

    if (updatedFm) {
      this.placeFullMatchKickerBehindBall(updatedFm, 0, 0);
      this.audioManager.playWhistle();
      this.refreshTrajectoryPreview();
      if ((updatedFm as FullMatchState).opponent === 'cpu') {
        this.scheduleCpuFullMatchKick();
      }
    }
  }

  startTiebreakerShootoutFromFullMatch() {
    const fm = this.stateManager.getSnapshot().fullMatch;
    const opp: ShootoutOpponent = fm?.opponent === 'p2' ? 'p2' : 'cpu';
    this.startShootout(opp);
  }

  private handleFullMatchHalfEnd() {
    this.clearPendingShootoutTimers();
    this.shotController.cancelCharge();
    this.pointerChargingOnCard = false;
    this.pointerSlingDrag = false;
    this.playerController.setSlingVisual(false, 0, 0);
    this.cameraController.setEnabled(true);
    this.audioManager.playWhistle();

    let matchEnded = false;
    this.stateManager.patchFullMatch(
      (fm) => {
        fm.halfSecondsLeft = 0;
        if (fm.half === 1) {
          fm.phase = 'HALFTIME';
          fm.statusText = `Halftime: ${fm.team1.name} ${fm.team1.score} - ${fm.team2.score} ${fm.team2.name}`;
        } else {
          matchEnded = true;
          fm.phase = 'MATCH_OVER';
          fm.winner =
            fm.team1.score > fm.team2.score
              ? 'p1'
              : fm.team2.score > fm.team1.score
              ? 'p2'
              : 'draw';
          fm.statusText =
            fm.winner === 'draw'
              ? `Full-Time Draw (${fm.team1.score}-${fm.team2.score}) — Ready for Shootout!`
              : fm.winner === 'p1'
              ? `Full-Time: ${fm.team1.name} Wins ${fm.team1.score}-${fm.team2.score}!`
              : `Full-Time: ${fm.team2.name} Wins ${fm.team2.score}-${fm.team1.score}!`;
        }
      },
      { nextState: 'AIMING' }
    );
    if (matchEnded) {
      const nextSave = this.storageManager.recordMatchCleared();
      this.onSaveDataChange?.(nextSave);
    }
  }

  private handleFullMatchShotClockExpired() {
    const snap = this.stateManager.getSnapshot();
    const fm = snap.fullMatch;
    if (!fm || fm.phase !== 'AIMING') return;

    this.clearPendingShootoutTimers();
    this.shotController.cancelCharge();
    this.pointerChargingOnCard = false;
    this.pointerSlingDrag = false;
    this.playerController.setSlingVisual(false, 0, 0);
    this.playerController.setChargingCompression(0);
    this.cameraController.setEnabled(true);
    this.audioManager.playWhistle();
    this.showBonusToast('15s Shot Clock! Turnover');

    const prevVis = this.playerController.getObstacleVisualPositions();
    const st = this.playerController.getStrikerTransform();
    const prevKickerId = fm.activeKickerId;
    if (st.visible) {
      prevVis[prevKickerId] = { x: st.x, z: st.z };
    }

    const bx = this.ballBody.x;
    const bz = this.ballBody.z;
    const nextTeam: 'p1' | 'p2' = fm.turn === 'p1' ? 'p2' : 'p1';

    let nextFm: FullMatchState | null = null;
    this.stateManager.patchFullMatch(
      (draft) => {
        const nextChoice = this.findClosestFullMatchPlayer(
          draft,
          bx,
          bz,
          nextTeam,
          nextTeam
        );
        draft.lastKickerTeam = draft.turn;
        draft.turn = nextTeam;
        draft.activeKickerId = nextChoice.slot.id;
        draft.turnSecondsLeft = FULL_MATCH_TURN_SECONDS;
        this.applyFullMatchOffBallRuns(draft, bx, bz, nextTeam, nextChoice.slot.id);
        const tObj = nextTeam === 'p1' ? draft.team1 : draft.team2;
        draft.statusText = `Turnover! ${tObj.name}: ${nextChoice.slot.name} #${nextChoice.slot.number} on the ball`;
        nextFm = draft;
      },
      {
        nextState: 'AIMING',
        strikerAngleDeg: nextTeam === 'p1' ? 0 : 180,
        chargePower: 0.68,
        loftRatio: 0,
      }
    );

    if (nextFm) {
      this.placeFullMatchKickerBehindBall(nextFm, bx, bz, prevVis);
      this.refreshTrajectoryPreview();
      if (
        (nextFm as FullMatchState).opponent === 'cpu' &&
        (nextFm as FullMatchState).turn === 'p2'
      ) {
        this.scheduleCpuFullMatchKick();
      }
    }
  }

  private handleFullMatchGoalScored(scoredGoalSide: 'north' | 'south') {
    const snap = this.stateManager.getSnapshot();
    const fm = snap.fullMatch;
    if (!fm) return;

    this.clearPendingShootoutTimers();
    this.lastGoalSide = scoredGoalSide;
    const scoringTeam: 'p1' | 'p2' = scoredGoalSide === 'north' ? 'p1' : 'p2';
    const concedingTeam: 'p1' | 'p2' = scoringTeam === 'p1' ? 'p2' : 'p1';

    this.stateManager.patchFullMatch(
      (draft) => {
        if (scoringTeam === 'p1') draft.team1.score += 1;
        else draft.team2.score += 1;
        draft.lastGoalTeam = scoringTeam;
        draft.phase = 'GOAL_CELEBRATION';
        const scorerName =
          scoringTeam === 'p1' ? draft.team1.name : draft.team2.name;
        draft.statusText = `GOAL! ${scorerName} scores! Resetting to center kickoff...`;
      },
      { nextState: 'GOAL' }
    );

    this.fullMatchAdvanceTimeout = window.setTimeout(() => {
      if (this.disposed) return;
      const latest = this.stateManager.getSnapshot().fullMatch;
      if (!latest) return;

      this.confettiMesh.visible = false;
      this.goalScoredThisAttempt = false;
      this.settleAfterMissTimer = 0;
      this.simElapsedTimer = 0;
      this.whiffMissReason = null;
      this.whiffTimer = 0;

      if (latest.halfSecondsLeft <= 0) {
        this.handleFullMatchHalfEnd();
        return;
      }

      let resetFm: FullMatchState | null = null;
      this.stateManager.patchFullMatch(
        (draft) => {
          // Reset all 12 players back to initial kickoff formation positions
          draft.team1.starters.forEach((s) => {
            s.x = s.baseX;
            s.z = s.baseZ;
          });
          draft.team2.starters.forEach((s) => {
            s.x = s.baseX;
            s.z = s.baseZ;
          });

          const closest = this.findClosestFullMatchPlayer(
            draft,
            0,
            0,
            concedingTeam,
            concedingTeam
          );
          draft.turn = concedingTeam;
          draft.lastKickerTeam = scoringTeam;
          draft.activeKickerId = closest.slot.id;
          draft.turnSecondsLeft = FULL_MATCH_TURN_SECONDS;
          draft.phase = 'AIMING';
          draft.team1.resolvedStance =
            draft.team1.tacticalMode === 'auto'
              ? concedingTeam === 'p1'
                ? 'attack'
                : 'defend'
              : draft.team1.tacticalMode;
          draft.team2.resolvedStance =
            draft.team2.tacticalMode === 'auto'
              ? concedingTeam === 'p2'
                ? 'attack'
                : 'defend'
              : draft.team2.tacticalMode;

          const kickTeam =
            concedingTeam === 'p1' ? draft.team1 : draft.team2;
          draft.statusText = `${kickTeam.name} Kickoff: ${closest.slot.name} #${closest.slot.number}`;
          resetFm = draft;
        },
        {
          nextState: 'AIMING',
          strikerAngleDeg: concedingTeam === 'p1' ? 0 : 180,
          chargePower: 0.68,
          loftRatio: 0,
          outcomeReason: '',
        }
      );

      if (resetFm) {
        this.placeFullMatchKickerBehindBall(resetFm, 0, 0);
        this.audioManager.playWhistle();
        this.refreshTrajectoryPreview();
        if (
          (resetFm as FullMatchState).opponent === 'cpu' &&
          (resetFm as FullMatchState).turn === 'p2'
        ) {
          this.scheduleCpuFullMatchKick();
        }
      }
    }, 1650);
  }

  private handleFullMatchBallSettled(reason?: string) {
    const snap = this.stateManager.getSnapshot();
    const fm = snap.fullMatch;
    if (!fm || fm.phase !== 'SHOOTING') return;

    if (fm.halfSecondsLeft <= 0) {
      this.handleFullMatchHalfEnd();
      return;
    }

    const prevVis = this.playerController.getObstacleVisualPositions();
    const st = this.playerController.getStrikerTransform();
    if (st.visible) {
      prevVis[fm.activeKickerId] = { x: st.x, z: st.z };
    }

    // Clamp ball cleanly in-bounds if it crossed sideline or endline
    const bx = Number(
      THREE.MathUtils.clamp(
        this.ballBody.x,
        -PITCH_WIDTH / 2 + 0.55,
        PITCH_WIDTH / 2 - 0.55
      ).toFixed(2)
    );
    const bz = Number(
      THREE.MathUtils.clamp(
        this.ballBody.z,
        -PITCH_LENGTH / 2 + 0.85,
        PITCH_LENGTH / 2 - 0.85
      ).toFixed(2)
    );

    const lastTeam = fm.turn;
    const opponentTeam: 'p1' | 'p2' = lastTeam === 'p1' ? 'p2' : 'p1';

    let nextFm: FullMatchState | null = null;
    this.stateManager.patchFullMatch(
      (draft) => {
        // Sync any collider deflections back into player coordinates
        for (const c of this.colliders) {
          const p1Slot = draft.team1.starters.find((s) => s.id === c.id);
          if (p1Slot) {
            p1Slot.x = c.x;
            p1Slot.z = c.z;
          } else {
            const p2Slot = draft.team2.starters.find((s) => s.id === c.id);
            if (p2Slot) {
              p2Slot.x = c.x;
              p2Slot.z = c.z;
            }
          }
        }
        const prevSlot =
          lastTeam === 'p1'
            ? draft.team1.starters.find((s) => s.id === draft.activeKickerId)
            : draft.team2.starters.find((s) => s.id === draft.activeKickerId);
        if (prevSlot && st.visible) {
          prevSlot.x = st.x;
          prevSlot.z = st.z;
        }

        // Closest player wins next kick; ties within 0.35m favor opponent team!
        const winner = this.findClosestFullMatchPlayer(
          draft,
          bx,
          bz,
          opponentTeam
        );

        draft.lastKickerTeam = lastTeam;
        draft.turn = winner.team;
        draft.activeKickerId = winner.slot.id;
        draft.turnSecondsLeft = FULL_MATCH_TURN_SECONDS;
        draft.phase = 'AIMING';

        this.applyFullMatchOffBallRuns(
          draft,
          bx,
          bz,
          winner.team,
          winner.slot.id
        );

        const winTeamObj = winner.team === 'p1' ? draft.team1 : draft.team2;
        const oobPrefix = reason && /out|side|line/i.test(reason) ? 'Ball in-bounds · ' : '';
        draft.statusText = `${oobPrefix}${winTeamObj.name}: ${winner.slot.name} #${winner.slot.number} closest to ball`;
        nextFm = draft;
      },
      {
        nextState: 'AIMING',
        strikerAngleDeg: undefined,
        chargePower: 0.68,
        loftRatio: 0,
        outcomeReason: '',
      }
    );

    if (nextFm) {
      const updatedTurn = (nextFm as FullMatchState).turn;
      this.stateManager.setAngleDeg(updatedTurn === 'p1' ? 0 : 180);
      this.placeFullMatchKickerBehindBall(nextFm, bx, bz, prevVis);
      this.refreshTrajectoryPreview();
      if (
        (nextFm as FullMatchState).opponent === 'cpu' &&
        updatedTurn === 'p2'
      ) {
        this.scheduleCpuFullMatchKick();
      }
    }
  }

  private scheduleCpuFullMatchKick() {
    this.clearPendingShootoutTimers();
    const snap = this.stateManager.getSnapshot();
    const fm = snap.fullMatch;
    if (!fm || fm.phase !== 'AIMING' || fm.turn !== 'p2') return;

    const bx = this.ballBody.x;
    const bz = this.ballBody.z;
    const southGoalZ = PITCH_LENGTH / 2;

    // Pick open corner away from Team 1 GK or open forward lane
    const p1Gk = fm.team1.starters[0];
    const preferRight = (p1Gk?.x ?? 0) < 0;
    const targetGoalX =
      (preferRight ? 1 : -1) * (0.65 + Math.random() * 0.72) +
      (Math.random() - 0.5) * 0.4;
    const distToGoal = Math.hypot(targetGoalX - bx, southGoalZ - bz);

    const toGoalRad = Math.atan2(-(targetGoalX - bx), -(southGoalZ - bz));
    const jitterRad = ((Math.random() - 0.5) * 14 * Math.PI) / 180;
    const finalAngleRad = toGoalRad + jitterRad;
    const worldDeg = Math.round((finalAngleRad * 180) / Math.PI);

    const shotDist = distToGoal > 7.5 ? 1.15 : 0.78;
    const sx = THREE.MathUtils.clamp(
      bx + Math.sin(finalAngleRad) * shotDist,
      -PITCH_WIDTH / 2 + 0.3,
      PITCH_WIDTH / 2 - 0.3
    );
    const sz = THREE.MathUtils.clamp(
      bz + Math.cos(finalAngleRad) * shotDist,
      -PITCH_LENGTH / 2 - 0.85,
      PITCH_LENGTH / 2 + 0.85
    );
    const power = Number(
      THREE.MathUtils.clamp(0.42 + distToGoal * 0.032 + Math.random() * 0.12, 0.45, 0.92).toFixed(2)
    );

    this.cpuTurnTimeout = window.setTimeout(() => {
      if (this.disposed) return;
      const check = this.stateManager.getSnapshot();
      if (check.mode !== 'full_match' || check.fullMatch?.phase !== 'AIMING' || check.fullMatch.turn !== 'p2') {
        return;
      }

      this.playerController.placeStriker(sx, sz, finalAngleRad);
      this.stateManager.setAngleDeg(worldDeg);
      this.stateManager.setLoftRatio(computeLoftRatioFromDistance(shotDist));
      this.refreshTrajectoryPreview();

      this.beginChargeShot();
      this.stateManager.updateChargePower(power);
      this.playerController.setChargingCompression(power);
      this.cpuTurnTimeout = window.setTimeout(() => {
        if (this.disposed) return;
        const latest = this.stateManager.getSnapshot();
        if (latest.fullMatch?.phase !== 'AIMING' && latest.state !== 'CHARGING') return;
        this.releaseChargeShot();
      }, 420);
    }, 680);
  }

  // =========================================================================
  // CAPTAIN TSUBASA 3D AI VS AI SPECTATOR MODE (REUSES REAL 3D PITCH & PHYSICS)
  // =========================================================================
  subscribeTsubasa3D(listener: (snap: Tsubasa3DMatchSnapshot) => void): () => void {
    this.tsubasa3DListeners.add(listener);
    listener(this.tsubasa3DSnapshot);
    return () => {
      this.tsubasa3DListeners.delete(listener);
    };
  }

  getTsubasa3DSnapshot(): Tsubasa3DMatchSnapshot {
    return this.tsubasa3DSnapshot;
  }

  private emitTsubasa3D(patch?: Partial<Tsubasa3DMatchSnapshot>) {
    if (patch) {
      this.tsubasa3DSnapshot = {
        ...this.tsubasa3DSnapshot,
        ...patch,
      };
    } else {
      this.tsubasa3DSnapshot = { ...this.tsubasa3DSnapshot };
    }
    for (const cb of this.tsubasa3DListeners) {
      cb(this.tsubasa3DSnapshot);
    }
  }

  private pushTsubasa3DLog(team: 'p1' | 'p2' | 'sys', text: string) {
    this.tsubasa3DLogSeq += 1;
    const entry = {
      id: this.tsubasa3DLogSeq,
      turn: this.tsubasa3DSnapshot.turnNumber,
      team,
      text,
    };
    this.emitTsubasa3D({
      lastEventText: text,
      logs: [entry, ...this.tsubasa3DSnapshot.logs].slice(0, 14),
    });
  }

  private mapFormationSlotTo3D(slot: FormationSlot, team: 'p1' | 'p2'): FullMatchPlayerSlot {
    const usableW = PITCH_WIDTH - 1.3;
    const usableL = PITCH_LENGTH - 1.6;
    const x = Number(
      ((team === 'p1' ? slot.ry - 0.5 : 0.5 - slot.ry) * usableW).toFixed(2)
    );
    const z = Number(
      ((team === 'p1' ? 0.5 - slot.rx : slot.rx - 0.5) * usableL).toFixed(2)
    );
    const role: 'gk' | 'def' | 'mid' | 'fwd' =
      slot.role === 'GK' ? 'gk' : slot.role === 'DF' ? 'def' : slot.role === 'MF' ? 'mid' : 'fwd';
    this.tsubasa3DSlotMeta.set(slot.id, {
      tsubasaId: slot.tsubasaId,
      team,
      jerseyPrimary: slot.jerseyPrimary,
      jerseyAccent: slot.jerseyAccent,
      textColor: slot.textColor,
    });
    return {
      id: slot.id,
      name: slot.name,
      number: slot.number,
      role,
      x,
      z,
      baseX: x,
      baseZ: z,
      angleDeg: team === 'p1' ? 0 : 180,
    };
  }

  private buildTsubasaPlayerSpec(team: 'p1' | 'p2', slot: FullMatchPlayerSlot): PlayerVersionDef {
    const meta = this.tsubasa3DSlotMeta.get(slot.id);
    const isHome = team === 'p1';
    const isGk = slot.role === 'gk';
    return {
      id: `tsubasa_${team}_${slot.id}_${slot.number}`,
      name: slot.name,
      number: slot.number,
      versionLabel: isHome ? 'Nankatsu SC' : 'World All-Stars',
      teamLabel: isHome ? 'NANKATSU' : 'ALL-STARS',
      primaryColor: meta?.jerseyPrimary ?? (isHome ? '#F8FAFC' : '#1E293B'),
      secondaryColor: meta?.jerseyAccent ?? (isHome ? '#1D4ED8' : '#F97316'),
      accentColor: meta?.jerseyAccent ?? (isHome ? '#2563EB' : '#FDE047'),
      textColor: meta?.textColor ?? (isHome && !isGk ? '#0F172A' : '#FFFFFF'),
      badgeText: isGk ? 'GK' : isHome ? 'NKS' : 'WAS',
      pattern: isGk ? 'stripes' : 'classic',
    };
  }

  private placeTsubasaKickerBehindBall(
    fm: FullMatchState,
    ballX: number,
    ballZ: number,
    angleRad: number,
    dist = 1.02,
    prevPositions?: Record<string, { x: number; z: number }>
  ) {
    const team = fm.turn;
    const tState = team === 'p1' ? fm.team1 : fm.team2;
    const kicker =
      tState.starters.find((s) => s.id === fm.activeKickerId) ?? tState.starters[5];
    fm.activeKickerId = kicker.id;

    const sx = Number(
      THREE.MathUtils.clamp(
        ballX + Math.sin(angleRad) * dist,
        -PITCH_WIDTH / 2 + 0.3,
        PITCH_WIDTH / 2 - 0.3
      ).toFixed(2)
    );
    const sz = Number(
      THREE.MathUtils.clamp(
        ballZ + Math.cos(angleRad) * dist,
        -PITCH_LENGTH / 2 - 0.9,
        PITCH_LENGTH / 2 + 0.9
      ).toFixed(2)
    );
    kicker.x = sx;
    kicker.z = sz;

    const defs = this.buildFullMatchObstacleDefs(fm);
    this.currentLevel = {
      id: 988,
      title: 'Captain Tsubasa 3D Match',
      subtitle: 'AI vs AI · Sân 3D gốc & Vật lý thẻ giấy',
      category: 'Tsubasa 3D',
      parRepositions: 0,
      ballStart: { x: ballX, z: ballZ },
      obstacles: defs,
      sideRails: false,
      goalBlocker: 'none',
      hint: '',
      verifiedShot: {
        strikerX: sx,
        strikerZ: sz,
        angleDeg: Math.round((angleRad * 180) / Math.PI),
        power: 0.72,
      },
    };
    this.colliders = this.levelManager.buildCollidersForLevel(this.currentLevel);
    this.goalBlockers = [];

    this.playerController.loadObstacles(defs, prevPositions);
    this.playerController.setStrikerAppearance(
      `tsubasa:${team}:${kicker.id}:${kicker.name}:${kicker.number}:${kicker.role}`,
      this.buildTsubasaPlayerSpec(team, kicker),
      team === 'p1' ? 0x38bdf8 : 0xf97316
    );
    this.playerController.placeStriker(sx, sz, angleRad);
    this.resetBallToStart();
    this.trajectoryDotsMesh.count = 0;
    this.reboundRingsMesh.count = 0;
    return { sx, sz, kicker };
  }

  private resolveTsubasaPlayerDef(slot: FullMatchPlayerSlot): TsubasaPlayerDef {
    const meta = this.tsubasa3DSlotMeta.get(slot.id);
    if (meta?.tsubasaId) {
      const found = TSUBASA_PLAYERS.find((p) => p.id === meta.tsubasaId);
      if (found) return found;
    }
    return TSUBASA_PLAYERS[0];
  }

  startTsubasa3DMatch(customFormations?: SavedFormations) {
    this.clearPendingShootoutTimers();
    this.testingCustomDraft = null;
    this.activeCustomLevelData = null;
    this.replayController.stopPlayback();
    this.replayController.cancelCapture();
    this.shotController.cancelCharge();
    this.tsubasa3DSlotMeta.clear();
    this.tsubasa3DPendingLaunch = null;
    this.tsubasa3DForceSkillNext = false;
    this.tsubasa3DLogSeq = 0;

    const formations = customFormations ?? loadSavedFormations();
    const p1Starters = formations.home.map((s) => this.mapFormationSlotTo3D(s, 'p1'));
    const p2Starters = formations.away.map((s) => this.mapFormationSlotTo3D(s, 'p2'));

    const fm: FullMatchState = {
      opponent: 'cpu',
      half: 1,
      halfSecondsLeft: 999,
      turnSecondsLeft: 99,
      turn: 'p1',
      lastKickerTeam: null,
      activeKickerId: p1Starters[5]?.id ?? p1Starters[0].id,
      pausedByTeam: null,
      lastGoalTeam: null,
      winner: null,
      statusText: '',
      phase: 'AIMING',
      team1: {
        name: 'Nankatsu SC',
        score: 0,
        pausesLeft: 0,
        tacticalMode: 'auto',
        resolvedStance: 'attack',
        formationId: 'balanced',
        starters: p1Starters,
        bench: [],
      },
      team2: {
        name: 'World All-Stars',
        score: 0,
        pausesLeft: 0,
        tacticalMode: 'auto',
        resolvedStance: 'defend',
        formationId: 'balanced',
        starters: p2Starters,
        bench: [],
      },
    };

    const kickoff = this.findClosestFullMatchPlayer(fm, 0, 0, 'p1', 'p1');
    fm.activeKickerId = kickoff.slot.id;
    this.tsubasa3DFm = fm;
    this.tsubasa3DActive = true;
    this.tsubasa3DBallSpot = { x: 0, z: 0 };
    this.tsubasa3DLastTouchTeam = 'p1';
    this.sideRailsGroup.visible = false;
    this.goalBlockers = [];
    this.rebuildGoalBlockerVisuals();
    this.goalTargetRigs = [];
    this.rebuildGoalTargetVisuals();
    this.goalScoredThisAttempt = false;
    this.settleAfterMissTimer = 0;
    this.simElapsedTimer = 0;
    this.crowdExcite = 0;
    this.whiffMissReason = null;
    this.whiffTimer = 0;
    this.confettiMesh.visible = false;
    this.clearBallTrail();

    const prevCam = this.tsubasa3DSnapshot.cameraMode || 'ball';
    const prevAuto = this.tsubasa3DSnapshot.autoCinematic;
    const prevDur = this.tsubasa3DSnapshot.cinematicDurationSec;
    this.tsubasa3DSnapshot = {
      ...createInitialTsubasa3DSnapshot(),
      active: true,
      phase: 'preparing',
      turnNumber: 1,
      activeTeam: 'p1',
      activeKickerName: kickoff.slot.name,
      activeKickerNumber: kickoff.slot.number,
      activeKickerRole: kickoff.slot.role === 'gk' ? 'GK' : kickoff.slot.role === 'def' ? 'DF' : kickoff.slot.role === 'mid' ? 'MF' : 'FW',
      actionKind: 'kickoff',
      autoCinematic: prevAuto,
      cinematicDurationSec: prevDur,
      cameraMode: prevCam,
      homePresetLabel: formations.homePresetId.toUpperCase(),
      awayPresetLabel: formations.awayPresetId.toUpperCase(),
    };

    this.setTsubasa3DCameraMode(prevCam);
    this.placeTsubasaKickerBehindBall(fm, 0, 0, 0, 1.02);
    this.audioManager.playWhistle();
    this.pushTsubasa3DLog(
      'sys',
      `Giao bóng trên sân 3D gốc! ${kickoff.slot.name} (#${kickoff.slot.number}) mở màn cho Nankatsu SC.`
    );
    this.scheduleTsubasa3DTurnKick('kickoff', 750);
  }

  stopTsubasa3DMatch() {
    if (!this.tsubasa3DActive) return;
    this.clearPendingShootoutTimers();
    this.tsubasa3DActive = false;
    this.tsubasa3DFm = null;
    this.activeKickerCollider = null;
    this.tsubasa3DPendingLaunch = null;
    this.tsubasa3DForceSkillNext = false;
    this.cameraController.setReplayLimits(false);
    this.cameraController.setPreset('default');
    this.activeCamPreset = 'default';
    this.tsubasa3DSnapshot = {
      ...this.tsubasa3DSnapshot,
      active: false,
      phase: 'ended',
      pendingCinematic: null,
      activeSkillTrailHex: null,
      activeSkillId: null,
      activeSkillPlayerId: null,
    };
    this.setTsubasaVisualSkillEffect(null);
    this.emitTsubasa3D();
    this.loadLevel(this.currentLevel.id >= 900 ? 1 : this.currentLevel.id, 'challenge');
  }

  applyTsubasa3DFormations(formations: SavedFormations) {
    if (!this.tsubasa3DActive || !this.tsubasa3DFm) return;
    const fm = this.tsubasa3DFm;
    this.tsubasa3DSlotMeta.clear();
    fm.team1.starters = formations.home.map((s) => this.mapFormationSlotTo3D(s, 'p1'));
    fm.team2.starters = formations.away.map((s) => this.mapFormationSlotTo3D(s, 'p2'));
    this.placeTsubasaKickerBehindBall(
      fm,
      this.tsubasa3DBallSpot.x,
      this.tsubasa3DBallSpot.z,
      fm.turn === 'p1' ? 0 : Math.PI,
      1.02
    );
    this.emitTsubasa3D({
      homePresetLabel: formations.homePresetId.toUpperCase(),
      awayPresetLabel: formations.awayPresetId.toUpperCase(),
    });
    this.pushTsubasa3DLog(
      'sys',
      `Đã cập nhật đội hình 3D: Nankatsu (${formations.homePresetId}) vs All-Stars (${formations.awayPresetId}).`
    );
  }

  setTsubasa3DCameraMode(mode: TsubasaCameraChoice) {
    this.emitTsubasa3D({ cameraMode: mode });
    if (mode === 'free') {
      this.cameraController.setReplayLimits(true);
    } else if (mode === 'striker' || mode === 'ball' || mode === 'goal') {
      this.cameraController.setReplayLimits(false);
    } else {
      // Original game presets: default | low | top | side
      this.cameraController.setReplayLimits(false);
      this.activeCamPreset = mode;
      this.cameraController.setPreset(mode, this.tsubasa3DBallSpot);
    }
  }

  setTsubasa3DPaused(paused: boolean) {
    if (!this.tsubasa3DActive) return;
    this.emitTsubasa3D({ paused });
    if (paused) {
      if (this.tsubasa3DAdvanceTimer !== null) {
        window.clearTimeout(this.tsubasa3DAdvanceTimer);
        this.tsubasa3DAdvanceTimer = null;
      }
    } else if (
      this.tsubasa3DSnapshot.phase === 'preparing' &&
      !this.tsubasa3DPendingLaunch
    ) {
      this.scheduleTsubasa3DTurnKick(this.tsubasa3DSnapshot.actionKind, 420);
    }
  }

  setTsubasa3DAutoCinematic(enabled: boolean) {
    this.emitTsubasa3D({ autoCinematic: enabled });
  }

  setTsubasa3DCinematicDuration(sec: number) {
    this.emitTsubasa3D({ cinematicDurationSec: Math.max(5, Math.min(10, sec)) });
  }

  triggerTsubasa3DSkillNow() {
    if (!this.tsubasa3DActive || !this.tsubasa3DFm) return;
    if (this.tsubasa3DSnapshot.phase === 'cinematic') return;
    this.tsubasa3DForceSkillNext = true;
    if (
      this.tsubasa3DSnapshot.phase === 'preparing' &&
      !this.tsubasa3DSnapshot.paused
    ) {
      if (this.tsubasa3DAdvanceTimer !== null) {
        window.clearTimeout(this.tsubasa3DAdvanceTimer);
        this.tsubasa3DAdvanceTimer = null;
      }
      this.scheduleTsubasa3DTurnKick(this.tsubasa3DSnapshot.actionKind, 120);
    } else {
      this.pushTsubasa3DLog('sys', 'Đã kích hoạt chiêu thức đặc biệt cho lượt kế tiếp!');
    }
  }

  private scheduleTsubasa3DTurnKick(actionKind: Tsubasa3DActionKind, delayMs = 700) {
    if (this.tsubasa3DAdvanceTimer !== null) {
      window.clearTimeout(this.tsubasa3DAdvanceTimer);
      this.tsubasa3DAdvanceTimer = null;
    }
    this.tsubasa3DAdvanceTimer = window.setTimeout(() => {
      if (this.disposed || !this.tsubasa3DActive || !this.tsubasa3DFm) return;
      if (this.tsubasa3DSnapshot.paused || this.tsubasa3DSnapshot.phase === 'ended') return;
      this.prepareTsubasa3DKick(actionKind);
    }, delayMs);
  }

  private prepareTsubasa3DKick(suggestedKind: Tsubasa3DActionKind) {
    const fm = this.tsubasa3DFm;
    if (!fm || !this.tsubasa3DActive) return;

    const team = fm.turn;
    const tState = team === 'p1' ? fm.team1 : fm.team2;
    const oppState = team === 'p1' ? fm.team2 : fm.team1;
    const kicker =
      tState.starters.find((s) => s.id === fm.activeKickerId) ?? tState.starters[5];
    const targetGoalZ = team === 'p1' ? TARGET_GOAL_Z : PITCH_LENGTH / 2;
    const bx = this.tsubasa3DBallSpot.x;
    const bz = this.tsubasa3DBallSpot.z;
    const distToGoal = Math.hypot(bx, targetGoalZ - bz);
    const inAttackingHalf = team === 'p1' ? bz <= 1.2 : bz >= -1.2;

    const forceSkill = this.tsubasa3DForceSkillNext;
    this.tsubasa3DForceSkillNext = false;

    const canShoot =
      suggestedKind === 'corner'
        ? true
        : suggestedKind === 'gk_restart' || suggestedKind === 'goal_kick'
        ? false
        : distToGoal <= 24.0 || forceSkill;

    const wantSkill =
      forceSkill ||
      (canShoot &&
        suggestedKind !== 'throw_in' &&
        inAttackingHalf &&
        kicker.role !== 'gk' &&
        Math.random() < (suggestedKind === 'corner' ? 0.36 : 0.28));

    let tx = 0;
    let tz = targetGoalZ;
    let finalKind: Tsubasa3DActionKind = suggestedKind;
    let chosenSkill: TsubasaSkillDef | undefined;
    let chosenPlayer: TsubasaPlayerDef | undefined;
    let power = 0.76;
    let loftRatio = 0;
    let technique: ShotTechnique = 'standard';
    let commentary = '';

    const teammates = tState.starters.filter((s) => s.id !== kicker.id && s.role !== 'gk');
    const pickForwardTeammate = () => {
      const sorted = [...teammates].sort((a, b) =>
        team === 'p1' ? a.z - b.z : b.z - a.z
      );
      return sorted[Math.floor(Math.random() * Math.min(3, sorted.length))] ?? teammates[0] ?? kicker;
    };

    if (wantSkill) {
      chosenPlayer = this.resolveTsubasaPlayerDef(kicker);
      chosenSkill =
        chosenPlayer.skills[Math.floor(Math.random() * chosenPlayer.skills.length)];
      const spec = getSkillEffectSpec(chosenSkill.id);
      finalKind = 'skill';
      const oppGk = oppState.starters[0];
      const aimRight = (oppGk?.x ?? 0) <= 0;
      tx = (aimRight ? 1 : -1) * (0.75 + Math.random() * 0.68);
      tz = targetGoalZ;
      power = THREE.MathUtils.clamp(
        chosenSkill.sampleTelemetry.power * 0.96 + 0.08,
        0.82,
        1.0
      );
      loftRatio = THREE.MathUtils.clamp(chosenSkill.sampleTelemetry.loft * 0.72, 0.08, 0.68);
      technique = chosenSkill.sampleTelemetry.technique;
      commentary = `${kicker.name} (#${kicker.number}) kích hoạt tuyệt kỹ ${chosenSkill.name}! (${spec.recommendedDurationSec}s)`;
    } else if (
      suggestedKind === 'corner' &&
      Math.random() < 0.62 &&
      teammates.length > 0
    ) {
      const mate = pickForwardTeammate();
      tx = mate.x + (Math.random() - 0.5) * 1.1;
      tz = THREE.MathUtils.clamp(mate.z, -PITCH_LENGTH / 2 + 1.5, PITCH_LENGTH / 2 - 1.5);
      const d = Math.hypot(tx - bx, tz - bz);
      power = THREE.MathUtils.clamp(0.42 + d * 0.025, 0.45, 0.92);
      loftRatio = 0.42;
      commentary = `PHẠT GÓC: ${kicker.name} treo bóng vào vòng cấm cho ${mate.name}!`;
    } else if (
      suggestedKind === 'gk_restart' ||
      suggestedKind === 'goal_kick' ||
      (suggestedKind === 'throw_in' && teammates.length > 0 && distToGoal > 16.8) ||
      (!canShoot && teammates.length > 0) ||
      (canShoot && Math.random() < 0.44 && teammates.length > 0)
    ) {
      const mate =
        suggestedKind === 'gk_restart' || suggestedKind === 'goal_kick'
          ? pickForwardTeammate()
          : teammates[Math.floor(Math.random() * teammates.length)];
      tx = mate.x + (Math.random() - 0.5) * 0.85;
      tz = THREE.MathUtils.clamp(
        mate.z + (team === 'p1' ? -0.5 : 0.5),
        -PITCH_LENGTH / 2 + 1.4,
        PITCH_LENGTH / 2 - 1.4
      );
      const d = Math.hypot(tx - bx, tz - bz);
      power = THREE.MathUtils.clamp(0.32 + d * 0.025, 0.36, 0.88);
      loftRatio = d > 13.5 ? 0.25 : 0.02;
      finalKind =
        suggestedKind === 'gk_restart' ||
        suggestedKind === 'goal_kick' ||
        suggestedKind === 'throw_in'
          ? suggestedKind
          : 'pass';
      const prefix =
        suggestedKind === 'gk_restart'
          ? 'Thủ môn cầm bóng phát động: '
          : suggestedKind === 'goal_kick'
          ? 'Phát bóng lên: '
          : suggestedKind === 'throw_in'
          ? 'SÚT BIÊN: '
          : '';
      commentary = `${prefix}${kicker.name} (#${kicker.number}) chuyền cho ${mate.name}.`;
    } else {
      const oppGk = oppState.starters[0];
      const aimRight = (oppGk?.x ?? 0) < 0;
      tx = (aimRight ? 1 : -1) * (0.5 + Math.random() * 0.92);
      tz = targetGoalZ;
      power = THREE.MathUtils.clamp(0.48 + distToGoal * 0.02 + Math.random() * 0.1, 0.52, 0.98);
      loftRatio = distToGoal > 15.5 ? 0.2 : 0.06;
      finalKind = suggestedKind === 'corner' ? 'corner' : 'shoot';
      commentary =
        suggestedKind === 'corner'
          ? `PHẠT GÓC: ${kicker.name} (#${kicker.number}) cứa lòng thẳng về khung thành!`
          : `${kicker.name} (#${kicker.number}) tung cú sút về góc khung thành!`;
    }

    const angleRad =
      Math.atan2(-(tx - bx), -(tz - bz)) +
      ((Math.random() - 0.5) * (wantSkill ? 4 : 10) * Math.PI) / 180;
    const shotDist = loftRatio > 0.35 ? 0.84 : loftRatio > 0.12 ? 1.06 : 1.18;
    const placed = this.placeTsubasaKickerBehindBall(fm, bx, bz, angleRad, shotDist);

    this.tsubasa3DPendingLaunch = {
      angleRad,
      sx: placed.sx,
      sz: placed.sz,
      power,
      loftRatio,
      technique,
      skill: chosenSkill,
      player: chosenPlayer,
      actionKind: finalKind,
      commentary,
    };

    if (chosenSkill && chosenPlayer && this.tsubasa3DSnapshot.autoCinematic) {
      this.emitTsubasa3D({
        phase: 'cinematic',
        activeKickerName: kicker.name,
        activeKickerNumber: kicker.number,
        actionKind: 'skill',
        pendingCinematic: {
          player: chosenPlayer,
          skill: chosenSkill,
          actionNote: `${tState.name} · ${chosenSkill.viName}`,
        },
        activeSkillTrailHex: chosenSkill.auraHex,
        activeSkillId: chosenSkill.id,
        activeSkillPlayerId: chosenPlayer.id,
      });
      this.pushTsubasa3DLog(team, commentary);
      return;
    }

    this.launchPendingTsubasa3DShot();
  }

  confirmTsubasa3DSkillLaunch() {
    if (!this.tsubasa3DActive || !this.tsubasa3DPendingLaunch) return;
    this.emitTsubasa3D({ pendingCinematic: null });
    this.launchPendingTsubasa3DShot();
  }

  private launchPendingTsubasa3DShot() {
    const fm = this.tsubasa3DFm;
    const launch = this.tsubasa3DPendingLaunch;
    if (!fm || !launch || !this.tsubasa3DActive) return;
    this.tsubasa3DPendingLaunch = null;

    const team = fm.turn;
    const statsKey = team === 'p1' ? 'homeStats' : 'awayStats';
    const curStats = { ...this.tsubasa3DSnapshot[statsKey] };
    if (launch.actionKind === 'pass' || launch.actionKind === 'gk_restart' || launch.actionKind === 'goal_kick') {
      curStats.passes += 1;
    } else if (launch.actionKind === 'skill') {
      curStats.shots += 1;
      curStats.skills += 1;
    } else if (launch.actionKind === 'corner') {
      curStats.corners += 1;
      curStats.shots += 1;
    } else if (launch.actionKind === 'throw_in') {
      curStats.throwIns += 1;
    } else {
      curStats.shots += 1;
    }

    this.resetBallToStart();
    this.playerController.placeStriker(launch.sx, launch.sz, launch.angleRad);

    const shot = this.shotController.releaseShot(
      this.physicsEngine,
      launch.sx,
      launch.sz,
      launch.angleRad,
      { x: this.tsubasa3DBallSpot.x, z: this.tsubasa3DBallSpot.z },
      launch.power,
      launch.technique
    );
    this.ballBody = shot.ball;
    if (shot.hit) {
      const tState = team === 'p1' ? fm.team1 : fm.team2;
      const kicker =
        tState.starters.find((s) => s.id === fm.activeKickerId) ?? tState.starters[5];
      this.activeKickerCollider = this.buildActiveKickerCollider(
        kicker.id,
        launch.sx,
        launch.sz,
        launch.angleRad,
        kicker.role === 'gk' ? 'keeper' : 'defender'
      );
    } else {
      this.activeKickerCollider = null;
    }

    // Apply tuned Captain Tsubasa skill curve / speed boost onto the real 3D ball body
    if (launch.skill) {
      const spec = getSkillEffectSpec(launch.skill.id);
      const mult = THREE.MathUtils.clamp(spec.ballSpeedMultiplier, 1.0, 1.24);
      this.ballBody.vx *= mult;
      this.ballBody.vz *= mult;
      const curveSign = Math.random() < 0.5 ? -1 : 1;
      const targetSpin = THREE.MathUtils.clamp(
        (spec.curveForce / 240) * 5.2 * (launch.skill.sampleTelemetry.spin < 0 ? -1 : curveSign),
        -5.8,
        5.8
      );
      this.ballBody.spinY = Math.abs(this.ballBody.spinY) > 0.5 ? this.ballBody.spinY * 1.35 : targetSpin;
      if (spec.lateDropFactor > 0.3) {
        this.ballBody.vy = Math.max(this.ballBody.vy, 4.1);
      }
    }

    this.tsubasa3DLastTouchTeam = team;
    if (shot.hit && team === 'p1') {
      const shotSave = this.storageManager.recordShotTaken(Boolean(launch.skill));
      this.onSaveDataChange?.(shotSave);
    }
    this.clearBallTrail();
    this.playerController.updateContactGuide(0, false);
    this.playerController.triggerSnapRelease(launch.power);
    this.audioManager.playCardSnap(shot.hit ? launch.power : launch.power * 0.5, shot.hit);
    this.goalScoredThisAttempt = false;
    this.settleAfterMissTimer = 0;
    this.simElapsedTimer = 0;
    this.shotMotionStart = this.motionElapsed;

    this.emitTsubasa3D({
      phase: 'simulating',
      actionKind: launch.actionKind,
      pendingCinematic: null,
      [statsKey]: curStats,
      activeSkillTrailHex: launch.skill?.auraHex ?? null,
      activeSkillId: launch.skill?.id ?? null,
      activeSkillPlayerId: launch.player?.id ?? null,
    });
    if (launch.skill) {
      this.setTsubasaVisualSkillEffect(launch.skill.id);
    } else {
      this.setTsubasaVisualSkillEffect(null);
    }
    if (!launch.skill || !this.tsubasa3DSnapshot.autoCinematic) {
      this.pushTsubasa3DLog(team, launch.commentary);
    }
  }

  private handleTsubasa3DGoalScored(scoredGoalSide: 'north' | 'south') {
    const fm = this.tsubasa3DFm;
    if (!fm || !this.tsubasa3DActive) return;

    const scoringTeam: 'p1' | 'p2' = scoredGoalSide === 'north' ? 'p1' : 'p2';
    const concedingTeam: 'p1' | 'p2' = scoringTeam === 'p1' ? 'p2' : 'p1';
    const scorerTeamName = scoringTeam === 'p1' ? fm.team1.name : fm.team2.name;
    const nextHomeScore = this.tsubasa3DSnapshot.homeScore + (scoringTeam === 'p1' ? 1 : 0);
    const nextAwayScore = this.tsubasa3DSnapshot.awayScore + (scoringTeam === 'p2' ? 1 : 0);

    this.emitTsubasa3D({
      phase: 'goal',
      homeScore: nextHomeScore,
      awayScore: nextAwayScore,
      pendingCinematic: null,
    });
    this.pushTsubasa3DLog(
      scoringTeam,
      `VÀO!! ${scorerTeamName} ghi bàn! (${nextHomeScore} - ${nextAwayScore}) · Các cầu thủ về vị trí đội hình, GK đội bị ghi bàn cầm bóng.`
    );
    if (scoringTeam === 'p1') {
      const goalSave = this.storageManager.recordGoalEarnedPoints(40, true);
      this.onSaveDataChange?.(goalSave);
    }

    if (this.tsubasa3DAdvanceTimer !== null) {
      window.clearTimeout(this.tsubasa3DAdvanceTimer);
    }
    this.tsubasa3DAdvanceTimer = window.setTimeout(() => {
      if (this.disposed || !this.tsubasa3DActive || !this.tsubasa3DFm) return;

      this.confettiMesh.visible = false;
      this.goalScoredThisAttempt = false;
      this.settleAfterMissTimer = 0;
      this.simElapsedTimer = 0;
      this.clearBallTrail();

      // Reset ALL 12 3D paper players back to their exact saved formation slots
      for (const s of fm.team1.starters) {
        s.x = s.baseX;
        s.z = s.baseZ;
      }
      for (const s of fm.team2.starters) {
        s.x = s.baseX;
        s.z = s.baseZ;
      }

      // Conceded team's goalkeeper holds the ball and restarts play!
      const concededState = concedingTeam === 'p1' ? fm.team1 : fm.team2;
      const gk = concededState.starters.find((s) => s.role === 'gk') ?? concededState.starters[0];
      const restartZ = concedingTeam === 'p1' ? gk.baseZ - 1.15 : gk.baseZ + 1.15;
      const restartX = 0;

      const nextTurnNum = this.tsubasa3DSnapshot.turnNumber + 1;
      if (nextTurnNum > TSUBASA_3D_MAX_TURNS) {
        this.finishTsubasa3DMatch();
        return;
      }

      fm.turn = concedingTeam;
      fm.activeKickerId = gk.id;
      this.tsubasa3DBallSpot = { x: restartX, z: restartZ };
      this.tsubasa3DLastTouchTeam = concedingTeam;

      this.placeTsubasaKickerBehindBall(
        fm,
        restartX,
        restartZ,
        concedingTeam === 'p1' ? 0 : Math.PI,
        1.0
      );
      this.audioManager.playWhistle();
      this.emitTsubasa3D({
        phase: 'preparing',
        turnNumber: nextTurnNum,
        activeTeam: concedingTeam,
        activeKickerName: gk.name,
        activeKickerNumber: gk.number,
        activeKickerRole: 'GK',
        actionKind: 'gk_restart',
        activeSkillTrailHex: null,
        activeSkillId: null,
        activeSkillPlayerId: null,
      });
      this.setTsubasaVisualSkillEffect(null);
      this.pushTsubasa3DLog(
        concedingTeam,
        `Thủ môn ${gk.name} (${concedingTeam === 'p1' ? 'Nankatsu' : 'All-Stars'}) cầm bóng phát động lại sau bàn thua.`
      );
      this.scheduleTsubasa3DTurnKick('gk_restart', 950);
    }, 1900);
  }

  private handleTsubasa3DBallSettled(outOfBounds: boolean) {
    const fm = this.tsubasa3DFm;
    if (!fm || !this.tsubasa3DActive) return;

    const nextTurnNum = this.tsubasa3DSnapshot.turnNumber + 1;
    if (nextTurnNum > TSUBASA_3D_MAX_TURNS) {
      this.finishTsubasa3DMatch();
      return;
    }

    const prevVis = this.playerController.getObstacleVisualPositions();
    const st = this.playerController.getStrikerTransform();
    if (st.visible) {
      prevVis[fm.activeKickerId] = { x: st.x, z: st.z };
    }

    // Sync any collided paper player positions back into fm
    for (const c of this.colliders) {
      const p1S = fm.team1.starters.find((s) => s.id === c.id);
      if (p1S) {
        p1S.x = c.x;
        p1S.z = c.z;
      } else {
        const p2S = fm.team2.starters.find((s) => s.id === c.id);
        if (p2S) {
          p2S.x = c.x;
          p2S.z = c.z;
        }
      }
    }

    const rawBx = this.ballBody.x;
    const rawBz = this.ballBody.z;
    const halfW = PITCH_WIDTH / 2;
    const halfL = PITCH_LENGTH / 2;
    const lastTouch = this.tsubasa3DLastTouchTeam;
    const oppOfLast: 'p1' | 'p2' = lastTouch === 'p1' ? 'p2' : 'p1';

    let restartX = THREE.MathUtils.clamp(rawBx, -halfW + 0.55, halfW - 0.55);
    let restartZ = THREE.MathUtils.clamp(rawBz, -halfL + 0.72, halfL - 0.72);
    let nextTeam: 'p1' | 'p2' = oppOfLast;
    let actionKind: Tsubasa3DActionKind = 'pass';
    let forceGk = false;
    let reasonNote = '';

    if (outOfBounds && Math.abs(rawBz) >= halfL - 0.1) {
      // Crossed end-line (outside posts or over crossbar) -> CORNER KICK or GOAL KICK
      const northLine = rawBz < 0;
      const defendingTeam: 'p1' | 'p2' = northLine ? 'p2' : 'p1';
      const attackingTeam: 'p1' | 'p2' = northLine ? 'p1' : 'p2';
      if (lastTouch === defendingTeam) {
        actionKind = 'corner';
        nextTeam = attackingTeam;
        restartX = rawBx >= 0 ? halfW - 0.55 : -halfW + 0.55;
        restartZ = northLine ? -halfL + 0.65 : halfL - 0.65;
        reasonNote = `PHẠT GÓC cho ${attackingTeam === 'p1' ? 'Nankatsu SC' : 'World All-Stars'}!`;
      } else {
        actionKind = 'goal_kick';
        nextTeam = defendingTeam;
        forceGk = true;
        restartX = 0;
        restartZ = northLine ? -halfL + 1.55 : halfL - 1.55;
        reasonNote = `Phát bóng lên cho thủ môn ${defendingTeam === 'p1' ? 'Genzo' : 'Ken'}.`;
      }
    } else if (outOfBounds && Math.abs(rawBx) >= halfW - 0.1) {
      // Crossed sideline -> THROW-IN
      actionKind = 'throw_in';
      nextTeam = oppOfLast;
      restartX = rawBx >= 0 ? halfW - 0.55 : -halfW + 0.55;
      restartZ = THREE.MathUtils.clamp(rawBz, -halfL + 1.1, halfL - 1.1);
      reasonNote = `SÚT BIÊN cho ${nextTeam === 'p1' ? 'Nankatsu SC' : 'World All-Stars'}!`;
    } else {
      // In-play: closest player across both teams takes next kick!
      const winner = this.findClosestFullMatchPlayer(fm, restartX, restartZ, oppOfLast);
      nextTeam = winner.team;
      fm.activeKickerId = winner.slot.id;
      reasonNote = `${winner.slot.name} (#${winner.slot.number}) gần bóng nhất giành quyền sút.`;
    }

    let nextKicker: FullMatchPlayerSlot;
    if (forceGk) {
      const tState = nextTeam === 'p1' ? fm.team1 : fm.team2;
      nextKicker = tState.starters.find((s) => s.role === 'gk') ?? tState.starters[0];
    } else if (actionKind === 'corner' || actionKind === 'throw_in') {
      const chosen = this.findClosestFullMatchPlayer(fm, restartX, restartZ, nextTeam, nextTeam);
      nextKicker = chosen.slot;
    } else {
      const tState = nextTeam === 'p1' ? fm.team1 : fm.team2;
      nextKicker = tState.starters.find((s) => s.id === fm.activeKickerId) ?? tState.starters[5];
    }

    fm.turn = nextTeam;
    fm.activeKickerId = nextKicker.id;
    this.tsubasa3DBallSpot = { x: Number(restartX.toFixed(2)), z: Number(restartZ.toFixed(2)) };

    // Shuffle all off-ball players randomly around their saved formation positions
    this.applyFullMatchOffBallRuns(fm, this.tsubasa3DBallSpot.x, this.tsubasa3DBallSpot.z, nextTeam, nextKicker.id);

    this.placeTsubasaKickerBehindBall(
      fm,
      this.tsubasa3DBallSpot.x,
      this.tsubasa3DBallSpot.z,
      nextTeam === 'p1' ? 0 : Math.PI,
      1.02,
      prevVis
    );
    this.emitTsubasa3D({
      phase: 'preparing',
      turnNumber: nextTurnNum,
      activeTeam: nextTeam,
      activeKickerName: nextKicker.name,
      activeKickerNumber: nextKicker.number,
      activeKickerRole: nextKicker.role === 'gk' ? 'GK' : nextKicker.role === 'def' ? 'DF' : nextKicker.role === 'mid' ? 'MF' : 'FW',
      actionKind,
      activeSkillTrailHex: null,
      activeSkillId: null,
      activeSkillPlayerId: null,
    });
    this.setTsubasaVisualSkillEffect(null);
    this.pushTsubasa3DLog(nextTeam, reasonNote);
    this.scheduleTsubasa3DTurnKick(actionKind, outOfBounds ? 900 : 720);
  }

  private finishTsubasa3DMatch() {
    this.clearPendingShootoutTimers();
    const { homeScore, awayScore, homeName, awayName } = this.tsubasa3DSnapshot;
    const resultText =
      homeScore > awayScore
        ? `${homeName} thắng chung cuộc ${homeScore} - ${awayScore}!`
        : awayScore > homeScore
        ? `${awayName} thắng chung cuộc ${awayScore} - ${homeScore}!`
        : `Hòa kịch tính ${homeScore} - ${awayScore}!`;
    this.audioManager.playWhistle();
    this.emitTsubasa3D({
      phase: 'ended',
      pendingCinematic: null,
      activeSkillTrailHex: null,
      activeSkillId: null,
      activeSkillPlayerId: null,
    });
    this.setTsubasaVisualSkillEffect(null);
    this.pushTsubasa3DLog('sys', `HẾT TRẬN! ${resultText}`);
    const matchSave = this.storageManager.recordMatchCleared();
    this.onSaveDataChange?.(matchSave);
  }

  // --- Interactive Map Designer Methods ---
  enterMapEditor(existing?: CustomLevelData) {
    this.testingCustomDraft = null;
    this.replayController.stopPlayback();
    this.replayController.cancelCapture();

    const draft: EditorDraft = existing
      ? {
          customId: existing.customId,
          title: existing.title,
          ballStart: { ...existing.ballStart },
          obstacles: existing.obstacles.map((o) => ({ ...o })),
          sideRails: existing.sideRails,
          goalBlocker: existing.goalBlocker,
          tool: 'defender',
          selectedObstacleId: existing.obstacles[0]?.id ?? null,
        }
      : {
          customId: `custom_${Date.now()}`,
          title: 'My Tabletop Puzzle',
          ballStart: { x: 0, z: Number((TARGET_GOAL_Z + 11.5).toFixed(2)) },
          obstacles: [
            {
              id: 'gk1',
              x: 0,
              z: Number((TARGET_GOAL_Z + 0.95).toFixed(2)),
              angleDeg: 0,
              number: 1,
              name: 'KEEPER',
              role: 'keeper',
              teamColor: 'slate',
            },
          ],
          sideRails: false,
          goalBlocker: 'none',
          tool: 'defender',
          selectedObstacleId: 'gk1',
        };

    this.syncEditorDraftToScene(draft);
    this.stateManager.enterEditorMode();
    this.cameraController.setPreset('default', draft.ballStart);
  }

  exitMapEditor() {
    this.editorDraft = null;
    this.testingCustomDraft = null;
    this.onEditorDraftChange?.(null);
    const save = this.storageManager.load();
    this.loadLevel(save.unlockedLevel, 'challenge');
  }

  updateEditorDraft(patch: Partial<EditorDraft>) {
    if (!this.editorDraft) return;
    const next: EditorDraft = { ...this.editorDraft, ...patch };
    this.syncEditorDraftToScene(next);
  }

  updateEditorObstacle(id: string, patch: Partial<ObstacleCardDef>) {
    if (!this.editorDraft) return;
    const nextObs = this.editorDraft.obstacles.map((o) =>
      o.id === id ? { ...o, ...patch } : o
    );
    this.syncEditorDraftToScene({ ...this.editorDraft, obstacles: nextObs });
  }

  deleteEditorObstacle(id: string) {
    if (!this.editorDraft) return;
    const nextObs = this.editorDraft.obstacles.filter((o) => o.id !== id);
    const selected =
      this.editorDraft.selectedObstacleId === id
        ? nextObs[0]?.id ?? null
        : this.editorDraft.selectedObstacleId;
    this.syncEditorDraftToScene({
      ...this.editorDraft,
      obstacles: nextObs,
      selectedObstacleId: selected,
    });
  }

  private handleEditorPitchClick(rawX: number, rawZ: number) {
    if (!this.editorDraft) return;
    const halfW = PITCH_WIDTH / 2 - 0.5;
    const halfL = PITCH_LENGTH / 2 - 0.6;
    const x = Number(THREE.MathUtils.clamp(rawX, -halfW, halfW).toFixed(2));
    const z = Number(THREE.MathUtils.clamp(rawZ, -halfL, halfL).toFixed(2));

    const tool = this.editorDraft.tool;

    if (tool === 'ball') {
      this.syncEditorDraftToScene({ ...this.editorDraft, ballStart: { x, z } });
      this.audioManager.playPlaceCard();
      return;
    }

    if (tool === 'erase' || tool === 'select') {
      let closestId: string | null = null;
      let bestDist = 1.05;
      for (const o of this.editorDraft.obstacles) {
        const d = Math.hypot(o.x - x, o.z - z);
        if (d < bestDist) {
          bestDist = d;
          closestId = o.id;
        }
      }
      if (closestId) {
        if (tool === 'erase') {
          this.deleteEditorObstacle(closestId);
        } else {
          this.updateEditorDraft({ selectedObstacleId: closestId });
        }
        this.audioManager.playPlaceCard();
      }
      return;
    }

    // Place Defender / Keeper / Board (prevent sitting directly on ball)
    if (Math.hypot(x - this.editorDraft.ballStart.x, z - this.editorDraft.ballStart.z) < 0.75) {
      return;
    }

    const idx = this.editorDraft.obstacles.length + 1;
    const id = `obs_${Date.now().toString(36)}_${idx}`;
    const newObs: ObstacleCardDef =
      tool === 'keeper'
        ? {
            id,
            x,
            z,
            angleDeg: 0,
            number: 1,
            name: 'KEEPER',
            role: 'keeper',
            teamColor: 'slate',
          }
        : tool === 'teammate'
        ? {
            id,
            x,
            z,
            angleDeg: 0,
            number: 14,
            name: 'KAITO',
            role: 'teammate',
            teamColor: 'teal',
          }
        : tool === 'board'
        ? {
            id,
            x,
            z,
            angleDeg: 45,
            number: 0,
            name: 'BOARD',
            role: 'board',
            teamColor: 'amber',
          }
        : {
            id,
            x,
            z,
            angleDeg: 0,
            number: (idx % 25) + 2,
            name: `DEF ${idx}`,
            role: 'defender',
            teamColor: 'red',
          };

    this.syncEditorDraftToScene({
      ...this.editorDraft,
      obstacles: [...this.editorDraft.obstacles, newObs],
      selectedObstacleId: id,
    });
    this.audioManager.playPlaceCard();
  }

  private syncEditorDraftToScene(draft: EditorDraft) {
    this.editorDraft = draft;
    const lvl = this.levelManager.customToLevelData(
      {
        customId: draft.customId,
        title: draft.title,
        ballStart: draft.ballStart,
        obstacles: draft.obstacles,
        sideRails: draft.sideRails,
        goalBlocker: draft.goalBlocker,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
      900
    );
    if (draft.enableGoalTargets) {
      lvl.goalTargets = [
        { id: 'ed_gt1', x: -1.0, y: 0.65, radius: 0.35, bonusPoints: 200 },
        { id: 'ed_gt2', x: 1.0, y: 0.65, radius: 0.35, bonusPoints: 200 },
      ];
    }
    this.currentLevel = lvl;
    this.colliders = this.levelManager.buildCollidersForLevel(lvl);
    this.goalBlockers = this.levelManager.buildGoalBlockersForLevel(lvl);
    this.resetBallToStart();
    this.playerController.loadObstacles(lvl.obstacles);
    this.playerController.hideStriker();
    this.sideRailsGroup.visible = lvl.sideRails;
    this.rebuildGoalBlockerVisuals();
    this.rebuildGoalTargetVisuals();
    this.trajectoryDotsMesh.count = 0;
    this.reboundRingsMesh.count = 0;

    this.onEditorDraftChange?.({ ...draft, obstacles: draft.obstacles.map((o) => ({ ...o })) });
  }

  testPlayEditorDraft() {
    if (!this.editorDraft) return;
    this.testingCustomDraft = {
      ...this.editorDraft,
      ballStart: { ...this.editorDraft.ballStart },
      obstacles: this.editorDraft.obstacles.map((o) => ({ ...o })),
    };
    const custom: CustomLevelData = {
      customId: this.editorDraft.customId,
      title: this.editorDraft.title,
      ballStart: this.editorDraft.ballStart,
      obstacles: this.editorDraft.obstacles,
      sideRails: this.editorDraft.sideRails,
      goalBlocker: this.editorDraft.goalBlocker,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    this.activeCustomLevelData = custom;
    this.onEditorDraftChange?.(null);
    this.applyLevelData(this.levelManager.customToLevelData(custom, 900), 'practice');
  }

  returnFromTestToEditor() {
    if (!this.testingCustomDraft) return;
    const draft = this.testingCustomDraft;
    this.testingCustomDraft = null;
    this.syncEditorDraftToScene(draft);
    this.stateManager.enterEditorMode();
  }

  saveEditorDraft(): SaveData | null {
    const src = this.editorDraft ?? this.testingCustomDraft;
    if (!src) return null;
    const custom: CustomLevelData = {
      customId: src.customId,
      title: src.title.trim() || 'Custom Map',
      ballStart: { ...src.ballStart },
      obstacles: src.obstacles.map((o) => ({ ...o })),
      sideRails: src.sideRails,
      goalBlocker: src.goalBlocker,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    const save = this.storageManager.saveCustomLevel(custom);
    this.onSaveDataChange?.(save);
    return save;
  }

  deleteCustomLevel(customId: string) {
    const save = this.storageManager.deleteCustomLevel(customId);
    this.onSaveDataChange?.(save);
  }

  setCameraPreset(preset: CameraViewPreset) {
    this.activeCamPreset = preset;
    this.cameraController.setPreset(preset, this.currentLevel?.ballStart);
  }

  toggleMute(): boolean {
    const next = !this.audioManager.isMuted();
    this.audioManager.setMuted(next);
    const save = this.storageManager.setSoundMuted(next);
    this.onSaveDataChange?.(save);
    return next;
  }

  toggleHaptics(): boolean {
    const next = !this.audioManager.isHapticsEnabled();
    this.audioManager.setHapticsEnabled(next);
    const save = this.storageManager.setHapticsEnabled(next);
    if (next) this.audioManager.triggerHaptic([14, 18, 22]);
    this.onSaveDataChange?.(save);
    return next;
  }

  refreshTrajectoryPreview(previewPose?: {
    x: number;
    z: number;
    angle: number;
  }) {
    const snap = this.stateManager.getSnapshot();
    const t = this.playerController.getStrikerTransform();
    const source = previewPose ?? (t.visible ? t : null);
    if (
      !source ||
      (snap.mode === 'full_match' && snap.fullMatch?.phase !== 'AIMING') ||
      (snap.state !== 'AIMING' &&
        snap.state !== 'CHARGING' &&
        snap.state !== 'PLACING')
    ) {
      this.trajectoryDotsMesh.count = 0;
      this.reboundRingsMesh.count = 0;
      return;
    }

    const previewKickerCollider =
      snap.mode === 'full_match' && snap.fullMatch
        ? (() => {
            const fm = snap.fullMatch;
            const tState = fm.turn === 'p1' ? fm.team1 : fm.team2;
            const kicker = tState.starters.find((s) => s.id === fm.activeKickerId);
            return this.buildActiveKickerCollider(
              kicker?.id ?? fm.activeKickerId,
              source.x,
              source.z,
              source.angle,
              kicker?.role === 'gk' ? 'keeper' : 'defender'
            );
          })()
        : null;

    const res = this.trajectoryPredictor.predict(
      source.x,
      source.z,
      source.angle,
      this.currentLevel.ballStart,
      snap.chargePower,
      this.colliders,
      this.currentLevel.sideRails,
      snap.mode === 'practice' ? 5.5 : 0.45,
      this.goalBlockers,
      this.currentWind,
      this.isWetWeather(this.activeWeather),
      snap.shotTechnique,
      this.currentLevel.goalTargets ?? [],
      this.motionElapsed,
      this.getActiveKeeperDiveSpeed(snap),
      snap.mode === 'full_match',
      previewKickerCollider
    );

    if (res.outcome === 'whiff') {
      this.trajectoryDotsMesh.count = 0;
      this.reboundRingsMesh.count = 0;
      return;
    }

    if (snap.mode === 'practice') {
      const colorHex =
        res.outcome === 'goal'
          ? 0x34d399
          : res.outcome === 'out'
          ? 0xf87171
          : 0xfbbf24;
      const dotMat = this.trajectoryDotsMesh
        .material as THREE.MeshBasicMaterial;
      dotMat.color.setHex(colorHex);

      const totalPts = res.points.length;
      const availablePts = Math.max(0, totalPts - 1);
      const maxDots = Math.min(120, availablePts);
      for (let k = 0; k < maxDots; k++) {
        const idx =
          maxDots <= 1 || availablePts <= maxDots
            ? 1 + k
            : 1 + Math.round((k / (maxDots - 1)) * (availablePts - 1));
        const pt = res.points[Math.min(totalPts - 1, idx)];
        _dummy.position.set(pt.x, MAT_TOP_Y + pt.y, pt.z);
        _dummy.rotation.set(0, 0, 0);
        const s = 1 - (k / Math.max(1, maxDots)) * 0.35;
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        this.trajectoryDotsMesh.setMatrixAt(k, _dummy.matrix);
      }
      this.trajectoryDotsMesh.count = maxDots;
      this.trajectoryDotsMesh.instanceMatrix.needsUpdate = true;

      const rebCount = Math.min(8, res.rebounds.length);
      for (let r = 0; r < rebCount; r++) {
        const rp = res.rebounds[r];
        _dummy.position.set(rp.x, MAT_TOP_Y + Math.max(0.018, rp.y), rp.z);
        _dummy.rotation.set(0, 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.reboundRingsMesh.setMatrixAt(r, _dummy.matrix);
      }
      this.reboundRingsMesh.count = rebCount;
      this.reboundRingsMesh.instanceMatrix.needsUpdate = true;
    } else {
      const dotMat = this.trajectoryDotsMesh
        .material as THREE.MeshBasicMaterial;
      dotMat.color.setHex(0xffffff);
      const count = Math.min(7, res.points.length - 1);
      for (let i = 0; i < count; i++) {
        const pt = res.points[i + 1];
        _dummy.position.set(pt.x, MAT_TOP_Y + pt.y, pt.z);
        _dummy.rotation.set(0, 0, 0);
        const s = 1 - i * 0.09;
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        this.trajectoryDotsMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.trajectoryDotsMesh.count = Math.max(0, count);
      this.trajectoryDotsMesh.instanceMatrix.needsUpdate = true;
      this.reboundRingsMesh.count = 0;
    }
  }

  private spawnGoalConfetti(gx: number, gz: number) {
    this.confettiMesh.visible = true;
    for (let i = 0; i < this.confetti.length; i++) {
      const c = this.confetti[i];
      c.active = true;
      c.x = gx + (Math.random() - 0.5) * 2.2;
      c.y = 0.55 + Math.random() * 0.6;
      c.z = gz + (Math.random() - 0.5) * 1.1;
      c.vx = (Math.random() - 0.5) * 5.0;
      c.vy = 4.0 + Math.random() * 4.2;
      c.vz = (Math.random() - 0.5) * 5.0;
      c.rx = Math.random() * Math.PI;
      c.ry = Math.random() * Math.PI;
      c.rz = Math.random() * Math.PI;
      c.vrx = (Math.random() - 0.5) * 10;
      c.vry = (Math.random() - 0.5) * 10;
    }
  }

  private captureCurrentReplayFrame(dt: number, events?: any[]) {
    const t = this.playerController.getStrikerTransform();
    const anim = this.playerController.getStrikerAnimState();
    const rot = this.ballController.getSphereRotation();
    this.replayController.captureFrame(
      dt,
      {
        ballX: this.ballBody.x,
        ballY: this.ballBody.y,
        ballZ: this.ballBody.z,
        ballRx: rot.rx,
        ballRy: rot.ry,
        ballRz: rot.rz,
        strikerX: t.x,
        strikerZ: t.z,
        strikerAngle: t.angle,
        strikerVisible: t.visible,
        strikerCompression: anim.compression,
        strikerTilt: anim.snapTilt,
        strikerLunge: anim.snapLunge,
        netShake: this.netShake,
        obstacleTilts: this.colliders.map((c) => ({
          tiltX: c.tiltX,
          tiltZ: c.tiltZ,
          x: c.x,
          z: c.z,
        })),
      },
      events
    );
  }

  private finalizeReplayCapture(outcome: 'goal' | 'miss', label: string) {
    this.replayController.finishCapture(outcome, label);
    const list = this.replayController.getRecordings();
    const latest = list[0];
    if (latest) {
      this.stateManager.setReplayAvailability(
        list.length,
        latest.outcomeLabel,
        latest.duration
      );
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();
    const snap: GameSnapshot = this.stateManager.getSnapshot();

    // Update 3D stadium wind flags & weather particle effects every frame
    const weatherFx = this.weatherController.update(
      dt,
      elapsed,
      this.currentWind,
      this.activeWeather
    );
    if (weatherFx.flashTriggered) {
      this.audioManager.playThunderRumble();
    }
    if (
      Math.abs(weatherFx.lightning - this.currentLightningFlash) > 0.015
    ) {
      this.currentLightningFlash = weatherFx.lightning;
      this.applyLightingValues(this.currentLightingLevel);
    }
    this.stadiumRig.updateWindFlags(elapsed, this.currentWind);

    // --- TSUBASA 3D AI VS AI SPECTATOR BRANCH (REAL 3D PITCH & LIVE CAMERA) ---
    if (this.tsubasa3DActive && this.tsubasa3DFm) {
      const tSnap = this.tsubasa3DSnapshot;
      const zoneMat = this.placementZoneRing.material as THREE.MeshBasicMaterial;
      zoneMat.opacity = 0;
      const reachMat = this.reachZoneRing.material as THREE.MeshBasicMaterial;
      reachMat.opacity = 0;

      if (!tSnap.paused && (tSnap.phase === 'simulating' || tSnap.phase === 'goal')) {
        const res = this.physicsEngine.stepFrame(
          this.ballBody,
          this.colliders,
          dt,
          false,
          this.goalScoredThisAttempt,
          [],
          this.currentWind,
          this.isWetWeather(this.activeWeather),
          [],
          this.shotMotionStart,
          2.8,
          true,
          this.activeKickerCollider
        );

        for (let i = 0; i < res.events.length; i++) {
          const ev = res.events[i];
          if (ev.type === 'card_hit') {
            const meta = ev.obstacleId
              ? this.tsubasa3DSlotMeta.get(ev.obstacleId)
              : undefined;
            const hitCard = ev.obstacleId
              ? this.colliders.find((c) => c.id === ev.obstacleId) ??
                (this.activeKickerCollider?.id === ev.obstacleId
                  ? this.activeKickerCollider
                  : undefined)
              : undefined;
            const kind = hitCard?.role === 'keeper' ? 'keeper' : 'defender';
            this.audioManager.playObstacleHit(ev.speed, kind);
            if (
              this.activeKickerCollider &&
              ev.obstacleId === this.activeKickerCollider.id
            ) {
              this.playerController.triggerStrikerBounce(ev.speed);
            }
            if (meta) {
              this.tsubasa3DLastTouchTeam = meta.team;
            }
          } else if (ev.type === 'rail_hit') {
            this.audioManager.playObstacleHit(ev.speed, 'rail');
          } else if (ev.type === 'post_hit') {
            this.audioManager.playPostClang(ev.speed);
          }
        }

        const speedSq =
          this.ballBody.vx * this.ballBody.vx +
          this.ballBody.vz * this.ballBody.vz;
        if (speedSq > 0.8) {
          this.trailSampleAccum += dt;
          if (this.trailSampleAccum >= 0.02) {
            this.trailSampleAccum = 0;
            const skillHex = tSnap.activeSkillTrailHex
              ? parseInt(tSnap.activeSkillTrailHex.replace('#', ''), 16)
              : null;
            const tint =
              skillHex ??
              (this.ballBody.y > BALL_RADIUS + 0.16
                ? 0x34d399
                : Math.abs(this.ballBody.spinY) > 1.8
                ? 0xfbbf24
                : 0x38bdf8);
            this.pushBallTrailSample(
              this.ballBody.x,
              this.ballBody.y,
              this.ballBody.z,
              tint
            );
          }
        }

        if (res.scored && !this.goalScoredThisAttempt) {
          this.goalScoredThisAttempt = true;
          this.netShake = 1.0;
          this.crowdExcite = 1.0;
          const goalSide = res.scoredGoalSide ?? 'north';
          this.lastGoalSide = goalSide;
          this.audioManager.playGoalFanfare();
          this.spawnGoalConfetti(
            this.ballBody.x,
            goalSide === 'north' ? TARGET_GOAL_Z - 0.5 : PITCH_LENGTH / 2 + 0.5
          );
          this.handleTsubasa3DGoalScored(goalSide);
        } else if (res.outOfBounds && !this.goalScoredThisAttempt && tSnap.phase === 'simulating') {
          this.handleTsubasa3DBallSettled(true);
        } else if (!this.goalScoredThisAttempt && tSnap.phase === 'simulating') {
          this.simElapsedTimer += dt;
          if (!res.isMoving) {
            this.settleAfterMissTimer += dt;
          } else {
            this.settleAfterMissTimer = 0;
          }
          if (this.settleAfterMissTimer >= 0.3 || this.simElapsedTimer >= 6.8) {
            this.handleTsubasa3DBallSettled(false);
          }
        }
      }

      this.ballController.sync(this.ballBody, dt);
      this.playerController.update(dt, tSnap.phase === 'preparing', this.colliders, true);

      this.netShake = THREE.MathUtils.damp(this.netShake, 0, 5.2, dt);
      const activeGoalRig =
        this.lastGoalSide === 'south' && this.southGoalRig ? this.southGoalRig : this.goalRig;
      const idleGoalRig = activeGoalRig === this.goalRig ? this.southGoalRig : this.goalRig;
      activeGoalRig.netGroup.position.z = Math.sin(elapsed * 32) * 0.085 * this.netShake;
      activeGoalRig.netGroup.rotation.y =
        Math.sin(elapsed * 24) * 0.025 * this.netShake * Math.sign(this.ballBody.x || 1);
      if (idleGoalRig) {
        idleGoalRig.netGroup.position.z = 0;
        idleGoalRig.netGroup.rotation.y = 0;
      }

      if (this.crowdExcite > 0.01) {
        this.crowdExcite = THREE.MathUtils.damp(this.crowdExcite, 0, 1.4, dt);
        this.stadiumRig.updateCelebration(elapsed, this.crowdExcite);
      }

      if (this.confettiMesh.visible) {
        for (let i = 0; i < this.confetti.length; i++) {
          const c = this.confetti[i];
          if (c.active) {
            c.vy -= 9.5 * dt;
            c.vx *= Math.exp(-1.4 * dt);
            c.vz *= Math.exp(-1.4 * dt);
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.z += c.vz * dt;
            c.rx += c.vrx * dt;
            c.ry += c.vry * dt;
            if (c.y <= MAT_TOP_Y + 0.02) {
              c.y = MAT_TOP_Y + 0.02;
              c.vx = 0;
              c.vy = 0;
              c.vz = 0;
              c.active = false;
            }
          }
          _dummy.position.set(c.x, c.y, c.z);
          _dummy.rotation.set(c.rx, c.ry, c.rz);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          this.confettiMesh.setMatrixAt(i, _dummy.matrix);
        }
        this.confettiMesh.instanceMatrix.needsUpdate = true;
      }

      // Obey user camera selection identically to original game camera tracking!
      const camMode = tSnap.cameraMode;
      if (
        camMode === 'striker' ||
        camMode === 'ball' ||
        camMode === 'goal' ||
        camMode === 'free'
      ) {
        const st = this.playerController.getStrikerTransform();
        const attackDirZ: -1 | 1 = this.tsubasa3DFm.turn === 'p1' ? -1 : 1;
        const targetGoalZ = this.tsubasa3DFm.turn === 'p1' ? TARGET_GOAL_Z : PITCH_LENGTH / 2;
        this.cameraController.updateSpectatorTracking(
          dt,
          camMode,
          this.ballBody,
          { x: st.x, z: st.z },
          attackDirZ,
          targetGoalZ
        );
      } else {
        this.cameraController.update(dt);
      }

      this.renderer.render(this.scene, this.cameraController.camera);
      if (this.isSoftwareGl) {
        this.afterDraw(this.tick);
      } else {
        this.frameId = requestAnimationFrame(this.tick);
      }
      return;
    }

    // --- REPLAY PLAYBACK BRANCH ---
    if (snap.state === 'REPLAY') {
      const sample = this.replayController.stepAndSample(dt);
      if (sample) {
        const f = sample.frame;
        this.ballController.applyReplayPose(
          f.ballX,
          f.ballY,
          f.ballZ,
          f.ballRx,
          f.ballRy,
          f.ballRz
        );
        this.playerController.applyReplayPose(
          f.strikerVisible,
          f.strikerX,
          f.strikerZ,
          f.strikerAngle,
          f.strikerCompression,
          f.strikerTilt,
          f.strikerLunge,
          f.obstacleTilts
        );
        this.trailSampleAccum += dt * (this.replayController.getSpeed() || 0.5);
        if (this.trailSampleAccum >= 0.018 && !this.replayController.isPaused()) {
          this.trailSampleAccum = 0;
          const tint = f.ballY > BALL_RADIUS + 0.16 ? 0x34d399 : 0x38bdf8;
          this.pushBallTrailSample(f.ballX, f.ballY, f.ballZ, tint);
        }
        this.goalRig.netGroup.position.z =
          Math.sin(f.t * 32) * 0.08 * f.netShake;
        this.stateManager.setReplayProgress(sample.progress);
        this.cameraController.updateReplayTracking(
          dt,
          this.replayController.getCameraAngle(),
          { x: f.ballX, y: f.ballY, z: f.ballZ },
          { x: f.strikerX, z: f.strikerZ }
        );
      }

      const zoneMat = this.placementZoneRing.material as THREE.MeshBasicMaterial;
      zoneMat.opacity = 0;
      const reachMat = this.reachZoneRing.material as THREE.MeshBasicMaterial;
      reachMat.opacity = 0;

      this.renderer.render(this.scene, this.cameraController.camera);
      if (this.isSoftwareGl) {
        this.afterDraw(this.tick);
      } else {
        this.frameId = requestAnimationFrame(this.tick);
      }
      return;
    }

    // Smooth Wind Gust Interpolation when manually updated (wind remains locked within each stage)
    const windShiftAllowed =
      snap.state === 'PLACING' || snap.state === 'AIMING';
    if (windShiftAllowed) {
      const prevDist = Math.hypot(
        this.currentWind.x - this.targetWind.x,
        this.currentWind.z - this.targetWind.z
      );
      if (prevDist > 0.01) {
        this.currentWind.x = THREE.MathUtils.damp(
          this.currentWind.x,
          this.targetWind.x,
          2.8,
          dt
        );
        this.currentWind.z = THREE.MathUtils.damp(
          this.currentWind.z,
          this.targetWind.z,
          2.8,
          dt
        );
        this.currentWind.gustStrength = THREE.MathUtils.damp(
          this.currentWind.gustStrength,
          this.targetWind.gustStrength,
          2.8,
          dt
        );
        const updated = this.buildWindState(
          this.currentWind.x,
          this.currentWind.z,
          this.currentWind.gustStrength,
          this.targetWind.gustPhase
        );
        this.currentWind = updated;
        this.windHudSyncTimer += dt;
        if (this.windHudSyncTimer >= 0.16) {
          this.windHudSyncTimer = 0;
          this.stateManager.setAtmosphereState(
            this.weatherMode,
            this.activeWeather,
            this.currentWind
          );
          this.refreshTrajectoryPreview();
        }
      }
    }

    // --- STANDARD GAMEPLAY & EDITOR BRANCH ---
    if (
      snap.state === 'CHARGING' &&
      this.shotController.isCharging() &&
      !this.pointerSlingDrag
    ) {
      const power = this.shotController.stepCharge(dt);
      this.stateManager.updateChargePower(power);
      this.audioManager.playChargeTick(power);
      this.playerController.setChargingCompression(power);
      if (snap.mode === 'practice') {
        this.refreshTrajectoryPreview();
      }
    }

    // 6v6 Full Match Shot Clock (15s) & Half Clock (03:00)
    if (snap.mode === 'full_match' && snap.fullMatch) {
      const fm = snap.fullMatch;
      if (fm.phase === 'AIMING') {
        const nextHalf = fm.halfSecondsLeft - dt;
        const nextTurn = fm.turnSecondsLeft - dt;
        this.stateManager.updateFullMatchTimers(nextHalf, nextTurn);
        if (nextHalf <= 0) {
          this.handleFullMatchHalfEnd();
          return;
        }
        if (nextTurn <= 0) {
          this.handleFullMatchShotClockExpired();
          return;
        }
      } else if (fm.phase === 'SHOOTING') {
        this.stateManager.updateFullMatchTimers(
          fm.halfSecondsLeft - dt,
          fm.turnSecondsLeft
        );
      }
    }

    // Patrol moving defenders & keepers smoothly before the kick
    if (
      snap.state === 'PLACING' ||
      snap.state === 'AIMING' ||
      snap.state === 'CHARGING'
    ) {
      this.motionElapsed += dt;
      for (let i = 0; i < this.colliders.length; i++) {
        const c = this.colliders[i];
        if (c.motion) {
          const phase = c.motion.phase ?? 0;
          c.x = Math.max(
            -4.5,
            Math.min(
              4.5,
              c.baseX + Math.sin(this.motionElapsed * c.motion.speed + phase) * c.motion.range
            )
          );
        }
      }
    }

    // Subtle rotation pulse on 3D bonus goal target rings
    for (let i = 0; i < this.goalTargetRigs.length; i++) {
      this.goalTargetRigs[i].outerRing.rotation.z = elapsed * 1.15 + i * 0.9;
    }

    const showZone =
      (snap.state === 'PLACING' || snap.state === 'AIMING') &&
      snap.mode !== 'full_match' &&
      !(snap.mode === 'shootout' && snap.shootout?.phase !== 'STRIKER_AIM') &&
      !(
        snap.mode === 'shootout' &&
        snap.shootout?.opponent === 'cpu' &&
        snap.shootout?.turn === 'p2'
      ) &&
      !(snap.mode === 'cup' && snap.cup?.phase !== 'STRIKER_AIM');
    const zoneMat = this.placementZoneRing.material as THREE.MeshBasicMaterial;
    zoneMat.opacity = THREE.MathUtils.damp(
      zoneMat.opacity,
      showZone ? (snap.hasPlacedStriker ? 0.08 : 0.14) : 0,
      10,
      dt
    );
    const reachMat = this.reachZoneRing.material as THREE.MeshBasicMaterial;
    reachMat.opacity = THREE.MathUtils.damp(
      reachMat.opacity,
      showZone ? (snap.hasPlacedStriker ? 0.08 : 0.16) : 0,
      10,
      dt
    );

    if (snap.state === 'SIMULATING' && this.whiffMissReason !== null) {
      this.whiffTimer += dt;
      this.captureCurrentReplayFrame(dt);
      if (this.whiffTimer >= 0.48) {
        const reason = this.whiffMissReason;
        this.whiffMissReason = null;
        this.whiffTimer = 0;
        this.audioManager.playMissCue();
        this.finalizeReplayCapture('miss', reason);
        if (snap.mode === 'full_match') {
          this.handleFullMatchBallSettled(reason);
        } else if (snap.mode === 'shootout') {
          this.handleShootoutOutcome(false, reason);
        } else if (snap.mode === 'cup') {
          this.handleCupOutcome(false, reason);
        } else {
          this.stateManager.markShotMissed(reason);
          this.prepareRetryShot();
        }
      }
    } else if (snap.state === 'SIMULATING' || snap.state === 'GOAL') {
      const res = this.physicsEngine.stepFrame(
        this.ballBody,
        this.colliders,
        dt,
        this.currentLevel.sideRails,
        this.goalScoredThisAttempt,
        this.goalBlockers,
        this.currentWind,
        this.isWetWeather(this.activeWeather),
        this.currentLevel.goalTargets ?? [],
        this.shotMotionStart,
        this.getActiveKeeperDiveSpeed(snap),
        snap.mode === 'full_match',
        snap.mode === 'full_match' ? this.activeKickerCollider : null
      );

      for (let i = 0; i < res.events.length; i++) {
        const ev = res.events[i];
        if (ev.type === 'card_hit') {
          const hitCard = ev.obstacleId
            ? this.colliders.find((c) => c.id === ev.obstacleId) ??
              (this.activeKickerCollider?.id === ev.obstacleId
                ? this.activeKickerCollider
                : undefined)
            : undefined;
          const kind = hitCard?.role === 'keeper' ? 'keeper' : 'defender';
          this.audioManager.playObstacleHit(ev.speed, kind);
          if (
            snap.mode === 'full_match' &&
            this.activeKickerCollider &&
            ev.obstacleId === this.activeKickerCollider.id
          ) {
            this.playerController.triggerStrikerBounce(ev.speed);
          }
        } else if (ev.type === 'rail_hit') {
          this.audioManager.playObstacleHit(ev.speed, 'rail');
        } else if (ev.type === 'blocker_hit') {
          this.audioManager.playObstacleHit(ev.speed, 'blocker');
        } else if (ev.type === 'post_hit') {
          this.audioManager.playPostClang(ev.speed);
        } else if (ev.type === 'teammate_pass') {
          this.audioManager.playTeammatePass();
          this.shotWallPasses += 1;
          this.showBonusToast('1-2 WALL-PASS! +150');
        } else if (ev.type === 'target_hit') {
          this.audioManager.playTargetHit();
          this.shotTargetsHit += 1;
          const rig = this.goalTargetRigs.find((r) => r.targetId === ev.obstacleId);
          rig?.setHit(true);
          this.showBonusToast(`TARGET RING HIT! +${ev.bonusPoints ?? 250}`);
        }
      }

      const speedSq =
        this.ballBody.vx * this.ballBody.vx +
        this.ballBody.vz * this.ballBody.vz;
      if (speedSq > 1.2) {
        this.trailSampleAccum += dt;
        if (this.trailSampleAccum >= 0.024) {
          this.trailSampleAccum = 0;
          const tint =
            this.visualSkillHex ??
            (this.ballBody.y > BALL_RADIUS + 0.16
              ? 0x34d399
              : Math.abs(this.ballBody.spinY) > 1.9
              ? 0xfbbf24
              : 0x38bdf8);
          this.pushBallTrailSample(
            this.ballBody.x,
            this.ballBody.y,
            this.ballBody.z,
            tint
          );
        }
      }

      this.captureCurrentReplayFrame(dt, res.events);

      if (res.scored && !this.goalScoredThisAttempt) {
        this.goalScoredThisAttempt = true;
        this.netShake = 1.0;
        this.crowdExcite = 1.0;
        const goalSide = res.scoredGoalSide ?? 'north';
        this.lastGoalSide = goalSide;
        this.audioManager.playGoalFanfare();
        this.spawnGoalConfetti(
          this.ballBody.x,
          goalSide === 'north' ? TARGET_GOAL_Z - 0.5 : PITCH_LENGTH / 2 + 0.5
        );

        if (this.shotTargetsHit > 0 || this.shotWallPasses > 0) {
          this.storageManager.recordBonusMetrics(
            this.shotTargetsHit,
            this.shotWallPasses
          );
        }
        const playerScored =
          snap.mode === 'full_match'
            ? goalSide === 'north'
            : snap.mode === 'shootout'
            ? !(snap.shootout?.opponent === 'cpu' && snap.shootout?.turn === 'p2')
            : snap.mode === 'cup'
            ? snap.cup?.turn !== 'cpu'
            : true;
        const goalPts =
          (snap.mode === 'cup'
            ? 80
            : snap.mode === 'daily'
            ? 100
            : snap.mode === 'challenge'
            ? 60
            : 25) +
          this.shotTargetsHit * 40 +
          this.shotWallPasses * 25;
        const rewardSave = this.storageManager.recordGoalEarnedPoints(
          goalPts,
          playerScored
        );
        this.onSaveDataChange?.(rewardSave);

        if (snap.mode === 'full_match') {
          this.finalizeReplayCapture('goal', 'GOAL!');
          this.handleFullMatchGoalScored(goalSide);
        } else if (snap.mode === 'shootout') {
          this.finalizeReplayCapture('goal', 'GOAL!');
          this.handleShootoutOutcome(true, 'Goal scored!');
        } else if (snap.mode === 'cup') {
          this.finalizeReplayCapture('goal', 'GOAL!');
          this.handleCupOutcome(true, 'Goal scored!');
        } else {
          this.stateManager.markGoal();

          if (snap.mode === 'challenge' && !this.currentLevel.isCustom) {
            const updatedSave = this.storageManager.recordLevelWin(
              this.currentLevel.id,
              snap.repositionsUsed,
              this.levelManager.getLevelCount()
            );
            this.onSaveDataChange?.(updatedSave);
          } else if (snap.mode === 'daily') {
            const dailyScore =
              1000 +
              Math.max(0, 3 - snap.repositionsUsed) * 200 +
              this.shotTargetsHit * 250 +
              this.shotWallPasses * 150;
            this.stateManager.setDailyCompletionScore(dailyScore);
            const updatedSave = this.storageManager.recordDailyResult(
              this.dailyDateKey || getTodayDateKey(),
              dailyScore,
              snap.repositionsUsed,
              this.shotTargetsHit > 0,
              this.shotWallPasses > 0
            );
            this.onSaveDataChange?.(updatedSave);
          }

          window.setTimeout(() => {
            if (!this.disposed && this.stateManager.getSnapshot().state === 'GOAL') {
              this.finalizeReplayCapture('goal', 'GOAL!');
              this.stateManager.markComplete();
            }
          }, 1450);
        }
      } else if (
        res.outOfBounds &&
        !this.goalScoredThisAttempt &&
        snap.state === 'SIMULATING'
      ) {
        const reason = res.missReason ?? 'Ball went out of bounds.';
        if (snap.mode === 'full_match') {
          this.finalizeReplayCapture('miss', reason);
          this.handleFullMatchBallSettled(reason);
        } else {
          this.audioManager.playMissCue();
          this.finalizeReplayCapture('miss', reason);
          if (snap.mode === 'shootout') {
            this.handleShootoutOutcome(false, reason);
          } else if (snap.mode === 'cup') {
            this.handleCupOutcome(false, reason);
          } else {
            this.stateManager.markShotMissed(reason);
            this.prepareRetryShot();
          }
        }
      } else if (!this.goalScoredThisAttempt && snap.state === 'SIMULATING') {
        this.simElapsedTimer += dt;
        if (!res.isMoving) {
          this.settleAfterMissTimer += dt;
        } else {
          this.settleAfterMissTimer = 0;
        }
        if (this.settleAfterMissTimer >= 0.28 || this.simElapsedTimer >= 7.5) {
          const reason =
            this.simElapsedTimer >= 7.5
              ? 'Ball failed to reach the goal.'
              : 'Shot stopped short of the goal.';
          if (snap.mode === 'full_match') {
            this.finalizeReplayCapture('miss', reason);
            this.handleFullMatchBallSettled(reason);
          } else {
            this.audioManager.playMissCue();
            this.finalizeReplayCapture('miss', reason);
            if (snap.mode === 'shootout') {
              this.handleShootoutOutcome(false, reason);
            } else if (snap.mode === 'cup') {
              this.handleCupOutcome(false, reason);
            } else {
              this.stateManager.markShotMissed(reason);
              this.prepareRetryShot();
            }
          }
        }
      }
    }

    // Sync visuals
    this.ballController.sync(this.ballBody, dt);
    this.playerController.update(
      dt,
      snap.state === 'AIMING' || snap.state === 'PLACING',
      this.colliders,
      snap.mode === 'full_match'
    );

    // Directional Goal net ripple & Stadium Crowd Celebration wave
    this.netShake = THREE.MathUtils.damp(this.netShake, 0, 5.2, dt);
    const activeGoalRig =
      this.lastGoalSide === 'south' && this.southGoalRig
        ? this.southGoalRig
        : this.goalRig;
    const idleGoalRig =
      activeGoalRig === this.goalRig ? this.southGoalRig : this.goalRig;
    activeGoalRig.netGroup.position.z =
      Math.sin(elapsed * 32) * 0.085 * this.netShake;
    activeGoalRig.netGroup.rotation.y =
      Math.sin(elapsed * 24) * 0.025 * this.netShake * Math.sign(this.ballBody.x || 1);
    if (idleGoalRig) {
      idleGoalRig.netGroup.position.z = 0;
      idleGoalRig.netGroup.rotation.y = 0;
    }

    if (this.crowdExcite > 0.01) {
      this.crowdExcite = THREE.MathUtils.damp(this.crowdExcite, 0, 1.4, dt);
      this.stadiumRig.updateCelebration(elapsed, this.crowdExcite);
    }

    if (this.confettiMesh.visible) {
      let anyActive = false;
      for (let i = 0; i < this.confetti.length; i++) {
        const c = this.confetti[i];
        if (c.active) {
          c.vy -= 9.5 * dt;
          c.vx *= Math.exp(-1.4 * dt);
          c.vz *= Math.exp(-1.4 * dt);
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.z += c.vz * dt;
          c.rx += c.vrx * dt;
          c.ry += c.vry * dt;
          if (c.y <= MAT_TOP_Y + 0.02) {
            c.y = MAT_TOP_Y + 0.02;
            c.vx = 0;
            c.vy = 0;
            c.vz = 0;
            c.active = false;
          } else {
            anyActive = true;
          }
        }
        _dummy.position.set(c.x, c.y, c.z);
        _dummy.rotation.set(c.rx, c.ry, c.rz);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.confettiMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.confettiMesh.instanceMatrix.needsUpdate = true;
      if (!anyActive && snap.state !== 'GOAL' && snap.state !== 'LEVEL_COMPLETE') {
        this.confettiMesh.visible = false;
      }
    }

    // Update 3D Elemental Skill Aura Particles around the ball when active
    if (this.skillAuraMesh) {
      const ballSpeedSq =
        this.ballBody.vx * this.ballBody.vx +
        this.ballBody.vy * this.ballBody.vy +
        this.ballBody.vz * this.ballBody.vz;
      const shouldShowAura =
        this.visualSkillHex !== null &&
        (this.visualSkillPulse > 0.05 ||
          ((snap.state === 'SIMULATING' ||
            (this.tsubasa3DActive && this.tsubasa3DSnapshot.phase === 'simulating')) &&
            ballSpeedSq > 0.4));

      if (shouldShowAura && this.visualSkillHex !== null) {
        if (this.visualSkillPulse > 0) {
          this.visualSkillPulse = Math.max(0, this.visualSkillPulse - dt);
        }
        const style = this.visualSkillStyle ?? 'spark';
        const pCount = 42;
        for (let i = 0; i < pCount; i++) {
          const frac = i / pCount;
          const swirlAngle = frac * Math.PI * 2 + elapsed * (style === 'vortex' ? 11 : 7.5);
          const radius =
            style === 'spark'
              ? 0.28 + ((i * 17) % 10) * 0.045 + Math.sin(elapsed * 24 + i) * 0.08
              : 0.24 + (i % 6) * 0.07 + Math.sin(elapsed * 8 + i) * 0.05;
          const lift =
            style === 'ember'
              ? ((elapsed * 1.8 + frac * 1.4) % 0.9)
              : style === 'snowflake'
              ? 0.35 - ((elapsed * 0.9 + frac) % 0.5)
              : Math.sin(elapsed * 9 + i) * 0.28;
          const trailLag = (i % 7) * 0.045;

          const px =
            this.ballBody.x -
            this.ballBody.vx * trailLag +
            Math.cos(swirlAngle) * radius;
          const py =
            MAT_TOP_Y +
            Math.max(0.08, this.ballBody.y + lift + Math.sin(swirlAngle * 1.5) * 0.14);
          const pz =
            this.ballBody.z -
            this.ballBody.vz * trailLag +
            Math.sin(swirlAngle) * radius;

          const sc =
            style === 'slash' || style === 'spark'
              ? 0.55 + (i % 3) * 0.38
              : 0.45 + Math.sin(elapsed * 14 + i) * 0.28;

          _dummy.position.set(px, py, pz);
          _dummy.rotation.set(elapsed * 5 + i, swirlAngle, elapsed * 3);
          _dummy.scale.set(
            sc * (style === 'slash' ? 1.8 : 1),
            sc * (style === 'ember' ? 1.5 : 1),
            sc
          );
          _dummy.updateMatrix();
          this.skillAuraMesh.setMatrixAt(i, _dummy.matrix);
          _colorTmp.setHex(
            i % 3 === 0 && this.visualSkillSecondaryHex !== null
              ? this.visualSkillSecondaryHex
              : this.visualSkillHex
          );
          this.skillAuraMesh.setColorAt(i, _colorTmp);
        }
        this.skillAuraMesh.count = pCount;
        this.skillAuraMesh.instanceMatrix.needsUpdate = true;
        if (this.skillAuraMesh.instanceColor) {
          this.skillAuraMesh.instanceColor.needsUpdate = true;
        }
      } else {
        this.skillAuraMesh.count = 0;
      }
    }

    this.cameraController.update(dt);
    this.renderer.render(this.scene, this.cameraController.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  dispose() {
    this.clearPendingShootoutTimers();
    if (this.bonusBannerTimeout !== null) {
      window.clearTimeout(this.bonusBannerTimeout);
    }
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer?.domElement;
    if (dom) {
      dom.removeEventListener('pointerdown', this.handlePointerDown);
      dom.removeEventListener('pointermove', this.handlePointerMove);
      dom.removeEventListener('pointerup', this.handlePointerUp);
      dom.removeEventListener('pointercancel', this.handlePointerUp);
      dom.removeEventListener('pointerleave', this.handlePointerLeave);
      dom.removeEventListener('contextmenu', this.handleContextMenu);
      dom.removeEventListener('webglcontextlost', this.handleContextLost);
    }
    window.removeEventListener('resize', this.handleResize);

    this.cameraController?.dispose();
    this.playerController?.dispose();
    this.ballController?.dispose();
    this.weatherController?.dispose();
    this.matTex?.dispose();
    this.disposables.forEach((d) => d.dispose());
    this.renderer?.dispose();

    if (dom && dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
