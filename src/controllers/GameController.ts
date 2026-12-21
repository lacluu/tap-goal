import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  GoalRig,
  PaperStadiumRig,
  createGoalBlockerGroup,
  createGoalModel,
  createPaperStadium,
  createSideRailsGroup,
} from '../assets/models';
import {
  createCarpetTexture,
  createContactShadowTexture,
  createPitchMatTexture,
} from '../assets/textures';
import { getBallVersion, getPitchTheme, getPlayerVersion } from '../catalog/items';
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
  CameraViewPreset,
  CardCollider,
  CustomLevelData,
  FIXED_DT,
  GameMode,
  GoalBlockerPanel,
  GoalBlockerPreset,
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
  ReplayCameraAngle,
  ReplayFrame,
  ReplayRecording,
  ReplaySpeed,
  SaveData,
  SavedShot,
  ShotSetupParams,
  TARGET_GOAL_Z,
  computeLoftRatioFromDistance,
} from '../types/game';
import { buildShotShareUrl, decodeShotShareCode } from '../utils/shotShare';
import { BallController } from './BallController';
import { CameraController } from './CameraController';
import { PaperPlayerController } from './PaperPlayerController';
import { ReplayController } from './ReplayController';
import { ShotController } from './ShotController';

const _dummy = new THREE.Object3D();
const _colorTmp = new THREE.Color();

export type EditorTool = 'ball' | 'defender' | 'keeper' | 'board' | 'select' | 'erase';

export interface EditorDraft {
  customId: string;
  title: string;
  ballStart: { x: number; z: number };
  obstacles: ObstacleCardDef[];
  sideRails: boolean;
  goalBlocker: GoalBlockerPreset;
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
  private stadiumRig!: PaperStadiumRig;
  private sideRailsGroup!: THREE.Group;
  private goalBlockerRoot = new THREE.Group();
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private matTopMat!: THREE.MeshStandardMaterial;
  private matTex!: THREE.CanvasTexture;

  private placementZoneRing!: THREE.Mesh;
  private reachZoneRing!: THREE.Mesh;
  private trajectoryDotsMesh!: THREE.InstancedMesh;
  private reboundRingsMesh!: THREE.InstancedMesh;
  private confettiMesh!: THREE.InstancedMesh;
  private confetti: ConfettiPiece[] = [];

  private currentLevel!: LevelData;
  private colliders: CardCollider[] = [];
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
  private whiffMissReason: string | null = null;
  private whiffTimer = 0;

  // Map Designer state
  private editorDraft: EditorDraft | null = null;
  private testingCustomDraft: EditorDraft | null = null;
  private activeCustomLevelData: CustomLevelData | null = null;
  private onEditorDraftChange?: (draft: EditorDraft | null) => void;
  private onLevelChange?: (level: LevelData) => void;

  // Pointer disambiguation state
  private pointerDownPos: { x: number; y: number } | null = null;
  private pointerChargingOnCard = false;

  // Disposable texture/env references
  private disposables: Array<{ dispose: () => void }> = [];
  private onSaveDataChange?: (save: SaveData) => void;
  private onWebglError?: () => void;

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

    this.maxAnisotropy = Math.min(
      8,
      this.renderer.capabilities.getMaxAnisotropy()
    );

    // Scene & Studio Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xcfd4dc);
    this.scene.fog = new THREE.Fog(0xcfd4dc, 34, 72);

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
    this.keyLight.position.set(11.5, 19.5, 12.5);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 2048;
    this.keyLight.shadow.mapSize.height = 2048;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 52;
    this.keyLight.shadow.camera.left = -18;
    this.keyLight.shadow.camera.right = 18;
    this.keyLight.shadow.camera.top = 18;
    this.keyLight.shadow.camera.bottom = -18;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xdbeafe, 0.46);
    this.rimLight.position.set(-12, 10, -14);
    this.scene.add(this.rimLight);

    this.applyLightingValues(save.lightingLevel);

    // Tabletop floor & printed pitch mat
    const carpetTex = createCarpetTexture(this.maxAnisotropy);
    const floorGeo = new THREE.PlaneGeometry(88, 88);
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

    // Decorative far end goal (+Z) for tabletop stadium symmetry
    const homeGoal = createGoalModel(this.maxAnisotropy);
    homeGoal.group.position.set(0, MAT_TOP_Y, PITCH_LENGTH / 2);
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
    this.trajectoryDotsMesh = new THREE.InstancedMesh(dotGeo, dotMat, 80);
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
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    window.addEventListener('resize', this.handleResize);
  }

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

    const snap = this.stateManager.getSnapshot();
    if (snap.state !== 'AIMING') return;

    const hits = this.cameraController.raycastTargets(e.clientX, e.clientY, [
      this.playerController.strikerHitProxy,
    ]);
    if (hits.length > 0 && this.playerController.getStrikerTransform().visible) {
      this.pointerChargingOnCard = true;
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
      return;
    }
    const dist = Math.hypot(t.x - this.ballBody.x, t.z - this.ballBody.z);
    this.stateManager.setLoftRatio(computeLoftRatioFromDistance(dist));
    this.stateManager.setStrikerEdgeOffset(
      this.computeBallLocalRight(t.x, t.z, t.angle)
    );
  }

  private handlePointerMove = (e: PointerEvent) => {
    if (this.pointerChargingOnCard) return;

    const snap = this.stateManager.getSnapshot();
    if (snap.state === 'EDITOR') {
      this.playerController.hidePlacementPreview();
      this.renderer.domElement.style.cursor = 'crosshair';
      return;
    }

    if (snap.state !== 'PLACING' && snap.state !== 'AIMING') {
      this.playerController.hidePlacementPreview();
      this.renderer.domElement.style.cursor = 'grab';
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
        this.renderer.domElement.style.cursor = 'pointer';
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
    this.renderer.domElement.style.cursor = 'grab';
  };

  private handlePointerUp = (e: PointerEvent) => {
    if (this.pointerChargingOnCard) {
      this.pointerChargingOnCard = false;
      this.cameraController.setEnabled(true);
      this.releaseChargeShot();
      this.pointerDownPos = null;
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

  private applyLevelData(level: LevelData, mode?: GameMode) {
    const snap = this.stateManager.getSnapshot();
    const targetMode = mode ?? snap.mode;
    this.currentLevel = level;
    this.colliders = this.levelManager.buildCollidersForLevel(level);
    this.goalBlockers = this.levelManager.buildGoalBlockersForLevel(level);

    this.replayController.stopPlayback();
    this.replayController.cancelCapture();
    this.resetBallToStart();
    this.playerController.loadObstacles(level.obstacles);
    this.playerController.hideStriker();
    this.sideRailsGroup.visible = level.sideRails;
    this.rebuildGoalBlockerVisuals();

    this.shotController.cancelCharge();
    this.goalScoredThisAttempt = false;
    this.settleAfterMissTimer = 0;
    this.crowdExcite = 0;
    this.whiffMissReason = null;
    this.whiffTimer = 0;
    this.confettiMesh.visible = false;

    this.stateManager.startLevel(level.id, targetMode, {
      customLevelId: level.customId ?? null,
      title: level.title,
      category: level.category,
    });
    this.onLevelChange?.(level);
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

  isTestingCustomMap(): boolean {
    return this.testingCustomDraft !== null;
  }

  setMode(mode: GameMode) {
    this.stateManager.setMode(mode);
    this.refreshTrajectoryPreview();
  }

  resetCurrentLevel() {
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
    this.whiffMissReason = null;
    this.whiffTimer = 0;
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

    this.playerController.hidePlacementPreview();
    this.playerController.placeStriker(cand.x, cand.z, cand.angleRad);
    this.stateManager.setAngleDeg(angleDeg);
    this.stateManager.setLoftRatio(cand.loftRatio);
    this.stateManager.setStrikerEdgeOffset(
      this.computeBallLocalRight(cand.x, cand.z, cand.angleRad)
    );
    this.stateManager.onStrikerPlaced();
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
    this.resetBallToStart();
    this.playerController.placeStriker(v.strikerX, v.strikerZ, angleRad);
    this.stateManager.setAngleDeg(v.angleDeg);
    this.stateManager.setLoftRatio(computeLoftRatioFromDistance(dist));
    this.stateManager.setStrikerEdgeOffset(
      this.computeBallLocalRight(v.strikerX, v.strikerZ, angleRad)
    );
    this.stateManager.updateChargePower(v.power);
    this.stateManager.onStrikerPlaced();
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
    this.stateManager.setStrikerEdgeOffset(
      this.computeBallLocalRight(t.x, t.z, rad)
    );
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

    this.playerController.hidePlacementPreview();
    this.resetBallToStart();
    this.shotController.startCharge();
    this.stateManager.beginCharging();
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
    const shot = this.shotController.releaseShot(
      this.physicsEngine,
      t.x,
      t.z,
      t.angle,
      this.currentLevel.ballStart,
      power
    );
    this.ballBody = shot.ball;

    this.playerController.triggerSnapRelease(power);
    this.audioManager.playCardSnap(shot.hit ? power : power * 0.45);
    this.goalScoredThisAttempt = false;
    this.settleAfterMissTimer = 0;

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
    };

    this.replayController.beginCapture({
      levelId: this.currentLevel.id,
      levelTitle: this.currentLevel.title,
      strikerX: t.x,
      strikerZ: t.z,
      strikerAngle: t.angle,
      ballStart: this.currentLevel.ballStart,
      shotSetup,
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

  // --- Player, Ball, Pitch & Lighting Controls ---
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

  private applyLightingValues(level: number) {
    const clamped = Math.max(0.35, Math.min(1.3, level));
    this.renderer.toneMappingExposure = 0.56 + 0.52 * clamped;
    this.hemiLight.intensity = 0.82 * clamped;
    this.keyLight.intensity = 1.42 * clamped;
    this.rimLight.intensity = 0.46 * clamped;
    this.scene.environmentIntensity = 0.4 * clamped;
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
    this.trajectoryDotsMesh.count = 0;
    this.reboundRingsMesh.count = 0;
    this.confettiMesh.visible = false;
    this.cameraController.setReplayLimits(true);
    this.stateManager.enterReplay(rec.outcomeLabel, rec.duration);
  }

  closeReplay() {
    this.replayController.stopPlayback();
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
    const angleRad = (shot.angleDeg * Math.PI) / 180;
    const dist = Math.hypot(
      shot.strikerX - this.currentLevel.ballStart.x,
      shot.strikerZ - this.currentLevel.ballStart.z
    );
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
    const impulse = engine.computeShotImpulse(
      setup.strikerX,
      setup.strikerZ,
      angleRad,
      level.ballStart.x,
      level.ballStart.z,
      setup.power
    );

    const simObstacles = this.levelManager.buildCollidersForLevel(level);
    const blockers = this.levelManager.buildGoalBlockersForLevel(level);

    const ball: BallBody = impulse.hit
      ? {
          x: level.ballStart.x,
          y: BALL_RADIUS,
          z: level.ballStart.z,
          vx: impulse.vx,
          vy: impulse.hopVy,
          vz: impulse.vz,
          spinY: impulse.spinY,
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
          blockers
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
          ballStart: { x: 0, z: 2.2 },
          obstacles: [
            {
              id: 'gk1',
              x: 0,
              z: -7.7,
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
    this.cameraController.setPreset('default');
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
    this.currentLevel = lvl;
    this.colliders = this.levelManager.buildCollidersForLevel(lvl);
    this.goalBlockers = this.levelManager.buildGoalBlockersForLevel(lvl);
    this.resetBallToStart();
    this.playerController.loadObstacles(lvl.obstacles);
    this.playerController.hideStriker();
    this.sideRailsGroup.visible = lvl.sideRails;
    this.rebuildGoalBlockerVisuals();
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
    this.cameraController.setPreset(preset, this.currentLevel?.ballStart);
  }

  toggleMute(): boolean {
    const next = !this.audioManager.isMuted();
    this.audioManager.setMuted(next);
    const save = this.storageManager.setSoundMuted(next);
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
      (snap.state !== 'AIMING' &&
        snap.state !== 'CHARGING' &&
        snap.state !== 'PLACING')
    ) {
      this.trajectoryDotsMesh.count = 0;
      this.reboundRingsMesh.count = 0;
      return;
    }

    const res = this.trajectoryPredictor.predict(
      source.x,
      source.z,
      source.angle,
      this.currentLevel.ballStart,
      snap.chargePower,
      this.colliders,
      this.currentLevel.sideRails,
      snap.mode === 'practice' ? 3.2 : 0.45,
      this.goalBlockers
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
      const maxDots = Math.min(80, totalPts);
      const stride = Math.max(1, Math.floor(totalPts / Math.max(1, maxDots)));
      let count = 0;
      for (let i = 1; i < totalPts && count < 80; i += stride) {
        const pt = res.points[i];
        _dummy.position.set(pt.x, MAT_TOP_Y + pt.y, pt.z);
        _dummy.rotation.set(0, 0, 0);
        const s = 1 - (count / 80) * 0.35;
        _dummy.scale.set(s, s, s);
        _dummy.updateMatrix();
        this.trajectoryDotsMesh.setMatrixAt(count, _dummy.matrix);
        count++;
      }
      this.trajectoryDotsMesh.count = count;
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

    // --- STANDARD GAMEPLAY & EDITOR BRANCH ---
    if (snap.state === 'CHARGING' && this.shotController.isCharging()) {
      const power = this.shotController.stepCharge(dt);
      this.stateManager.updateChargePower(power);
      this.playerController.setChargingCompression(power);
      if (snap.mode === 'practice') {
        this.refreshTrajectoryPreview();
      }
    }

    const showZone = snap.state === 'PLACING' || snap.state === 'AIMING';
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
        this.stateManager.markShotMissed(reason);
        this.prepareRetryShot();
      }
    } else if (snap.state === 'SIMULATING' || snap.state === 'GOAL') {
      const res = this.physicsEngine.stepFrame(
        this.ballBody,
        this.colliders,
        dt,
        this.currentLevel.sideRails,
        this.goalScoredThisAttempt,
        this.goalBlockers
      );

      for (let i = 0; i < res.events.length; i++) {
        const ev = res.events[i];
        if (
          ev.type === 'card_hit' ||
          ev.type === 'rail_hit' ||
          ev.type === 'blocker_hit'
        ) {
          this.audioManager.playObstacleHit(ev.speed);
        } else if (ev.type === 'post_hit') {
          this.audioManager.playPostClang(ev.speed);
        }
      }

      this.captureCurrentReplayFrame(dt, res.events);

      if (res.scored && !this.goalScoredThisAttempt) {
        this.goalScoredThisAttempt = true;
        this.netShake = 1.0;
        this.crowdExcite = 1.0;
        this.audioManager.playGoalFanfare();
        this.spawnGoalConfetti(this.ballBody.x, TARGET_GOAL_Z - 0.5);
        this.stateManager.markGoal();

        if (snap.mode === 'challenge' && !this.currentLevel.isCustom) {
          const updatedSave = this.storageManager.recordLevelWin(
            this.currentLevel.id,
            snap.repositionsUsed,
            this.levelManager.getLevelCount()
          );
          this.onSaveDataChange?.(updatedSave);
        }

        window.setTimeout(() => {
          if (!this.disposed && this.stateManager.getSnapshot().state === 'GOAL') {
            this.finalizeReplayCapture('goal', 'GOAL!');
            this.stateManager.markComplete();
          }
        }, 1450);
      } else if (
        res.outOfBounds &&
        !this.goalScoredThisAttempt &&
        snap.state === 'SIMULATING'
      ) {
        const reason = res.missReason ?? 'Ball went out of bounds.';
        this.audioManager.playMissCue();
        this.finalizeReplayCapture('miss', reason);
        this.stateManager.markShotMissed(reason);
        this.prepareRetryShot();
      } else if (
        !res.isMoving &&
        !this.goalScoredThisAttempt &&
        snap.state === 'SIMULATING'
      ) {
        this.settleAfterMissTimer += dt;
        if (this.settleAfterMissTimer >= 0.35) {
          const reason = 'Shot stopped short of the goal.';
          this.audioManager.playMissCue();
          this.finalizeReplayCapture('miss', reason);
          this.stateManager.markShotMissed(reason);
          this.prepareRetryShot();
        }
      }
    }

    // Sync visuals
    this.ballController.sync(this.ballBody, dt);
    this.playerController.update(
      dt,
      snap.state === 'AIMING' || snap.state === 'PLACING',
      this.colliders
    );

    // Goal net ripple & Stadium Crowd Celebration wave
    this.netShake = THREE.MathUtils.damp(this.netShake, 0, 5.5, dt);
    this.goalRig.netGroup.position.z =
      Math.sin(elapsed * 32) * 0.08 * this.netShake;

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

    this.cameraController.update(dt);
    this.renderer.render(this.scene, this.cameraController.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer?.domElement;
    if (dom) {
      dom.removeEventListener('pointerdown', this.handlePointerDown);
      dom.removeEventListener('pointermove', this.handlePointerMove);
      dom.removeEventListener('pointerup', this.handlePointerUp);
      dom.removeEventListener('pointercancel', this.handlePointerUp);
      dom.removeEventListener('webglcontextlost', this.handleContextLost);
    }
    window.removeEventListener('resize', this.handleResize);

    this.cameraController?.dispose();
    this.playerController?.dispose();
    this.ballController?.dispose();
    this.matTex?.dispose();
    this.disposables.forEach((d) => d.dispose());
    this.renderer?.dispose();

    if (dom && dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
