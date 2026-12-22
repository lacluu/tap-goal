import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  CameraViewPreset,
  MAT_TOP_Y,
  ReplayCameraAngle,
  TARGET_GOAL_Z,
} from '../types/game';

const _mouse = new THREE.Vector2();
const _raycaster = new THREE.Raycaster();
const _groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -MAT_TOP_Y);
const _planeHit = new THREE.Vector3();
const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();

const PRESETS: Record<
  CameraViewPreset,
  { pos: THREE.Vector3; target: THREE.Vector3 }
> = {
  default: {
    pos: new THREE.Vector3(2.2, 13.8, 15.2),
    target: new THREE.Vector3(0, 0, -1.0),
  },
  low: {
    pos: new THREE.Vector3(0.4, 5.2, 12.6),
    target: new THREE.Vector3(0, 0.4, -4.0),
  },
  top: {
    pos: new THREE.Vector3(0, 22.5, 0.9),
    target: new THREE.Vector3(0, 0, -0.5),
  },
  side: {
    pos: new THREE.Vector3(14.5, 8.2, 2.2),
    target: new THREE.Vector3(0, 0.2, -1.5),
  },
};

export class CameraController {
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;

  private transitioning = false;
  private targetPos = new THREE.Vector3();
  private targetLook = new THREE.Vector3();
  private onUserOrbitStart?: () => void;

  constructor(
    private readonly domElement: HTMLElement,
    aspect: number,
    isSoftwareGl: boolean
  ) {
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.2, 140);
    this.camera.position.copy(PRESETS.default.pos);

    this.controls = new OrbitControls(this.camera, domElement);
    this.controls.enableDamping = !isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.mouseButtons = {
      LEFT: null,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.ROTATE,
    };
    this.controls.minDistance = 4.5;
    this.controls.maxDistance = 34;
    this.controls.minPolarAngle = 0.04;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.06;
    this.controls.target.copy(PRESETS.default.target);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.transitioning = false;
      this.onUserOrbitStart?.();
    });
  }

  setOnUserOrbitStart(cb?: () => void) {
    this.onUserOrbitStart = cb;
  }

  setEnabled(enabled: boolean) {
    this.controls.enabled = enabled;
  }

  setReplayLimits(enabled: boolean) {
    this.controls.enabled = true;
    if (enabled) {
      this.controls.enablePan = true;
      this.controls.screenSpacePanning = true;
      this.controls.mouseButtons = {
        LEFT: THREE.MOUSE.PAN,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE,
      };
      this.controls.minDistance = 1.4;
      this.controls.maxDistance = 42;
      this.controls.minPolarAngle = 0.02;
      this.controls.maxPolarAngle = Math.PI / 2 - 0.015;
    } else {
      this.controls.enablePan = false;
      this.controls.mouseButtons = {
        LEFT: null,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.ROTATE,
      };
      this.controls.minDistance = 4.5;
      this.controls.maxDistance = 34;
      this.controls.minPolarAngle = 0.04;
      this.controls.maxPolarAngle = Math.PI / 2 - 0.06;
    }
  }

  setPreset(preset: CameraViewPreset, focusTarget?: { x: number; z: number }) {
    const cfg = PRESETS[preset];
    this.targetPos.copy(cfg.pos);
    this.targetLook.copy(cfg.target);
    if (focusTarget && preset === 'low') {
      this.targetPos.x = focusTarget.x * 0.5;
      this.targetPos.z = Math.min(13.5, focusTarget.z + 8.5);
      this.targetLook.set(focusTarget.x * 0.3, 0.35, -4.5);
    }
    this.transitioning = true;
  }

  setFullMatchTurnView(turn: 'p1' | 'p2', ballX: number, ballZ: number) {
    const dir = turn === 'p1' ? 1 : -1;
    const clampedX = THREE.MathUtils.clamp(ballX * 0.45, -3.4, 3.4);
    const camZ = THREE.MathUtils.clamp(ballZ + dir * 11.2, -16.8, 16.8);
    const lookZ = THREE.MathUtils.clamp(ballZ - dir * 3.8, -6.5, 6.5);
    this.targetPos.set(clampedX * 0.65 + (turn === 'p1' ? 1.8 : -1.8), 13.4, camZ);
    this.targetLook.set(clampedX * 0.35, 0.15, lookZ);
    this.transitioning = true;
  }

  /**
   * Positions the camera smoothly along realistic match-broadcast replay angles,
   * while yielding immediately to free 360° user orbit/zoom/pan when angle === 'free'.
   */
  updateReplayTracking(
    dt: number,
    angle: ReplayCameraAngle,
    ball: { x: number; y: number; z: number },
    striker: { x: number; z: number }
  ) {
    if (angle === 'free') {
      this.controls.update();
      return;
    }

    this.transitioning = false;

    if (angle === 'striker') {
      _desiredPos.set(
        THREE.MathUtils.clamp(striker.x * 0.85 + 0.55, -5.8, 5.8),
        2.35,
        Math.min(11.5, striker.z + 3.4)
      );
      _desiredTarget.set(
        ball.x * 0.55,
        Math.max(0.35, ball.y * 0.65 + 0.2),
        Math.min(ball.z - 2.2, -5.8)
      );
    } else if (angle === 'goal') {
      _desiredPos.set(0.55, 1.8, TARGET_GOAL_Z - 2.65);
      _desiredTarget.set(
        ball.x * 0.65,
        Math.max(0.35, ball.y * 0.75 + 0.15),
        Math.max(TARGET_GOAL_Z + 1.0, ball.z * 0.8)
      );
    } else if (angle === 'side') {
      _desiredPos.set(
        8.6,
        2.5,
        THREE.MathUtils.clamp(ball.z + 1.1, -8.5, 8.5)
      );
      _desiredTarget.set(
        ball.x * 0.35,
        Math.max(0.3, ball.y * 0.85),
        ball.z
      );
    } else {
      // 'broadcast': elevated stadium stand TV angle panning toward play
      _desiredPos.set(-8.6, 8.6, 7.6);
      _desiredTarget.set(
        ball.x * 0.45,
        Math.max(0.25, ball.y * 0.55),
        ball.z * 0.52 - 1.6
      );
    }

    const dampFactor = 8.5;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _desiredPos.x, dampFactor, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _desiredPos.y, dampFactor, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _desiredPos.z, dampFactor, dt);

    this.controls.target.x = THREE.MathUtils.damp(this.controls.target.x, _desiredTarget.x, dampFactor, dt);
    this.controls.target.y = THREE.MathUtils.damp(this.controls.target.y, _desiredTarget.y, dampFactor, dt);
    this.controls.target.z = THREE.MathUtils.damp(this.controls.target.z, _desiredTarget.z, dampFactor, dt);

    this.controls.update();
  }

  resize(width: number, height: number) {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  update(dt: number) {
    if (this.transitioning) {
      this.camera.position.x = THREE.MathUtils.damp(
        this.camera.position.x,
        this.targetPos.x,
        6.5,
        dt
      );
      this.camera.position.y = THREE.MathUtils.damp(
        this.camera.position.y,
        this.targetPos.y,
        6.5,
        dt
      );
      this.camera.position.z = THREE.MathUtils.damp(
        this.camera.position.z,
        this.targetPos.z,
        6.5,
        dt
      );

      this.controls.target.x = THREE.MathUtils.damp(
        this.controls.target.x,
        this.targetLook.x,
        6.5,
        dt
      );
      this.controls.target.y = THREE.MathUtils.damp(
        this.controls.target.y,
        this.targetLook.y,
        6.5,
        dt
      );
      this.controls.target.z = THREE.MathUtils.damp(
        this.controls.target.z,
        this.targetLook.z,
        6.5,
        dt
      );

      if (
        this.camera.position.distanceToSquared(this.targetPos) < 0.002 &&
        this.controls.target.distanceToSquared(this.targetLook) < 0.002
      ) {
        this.transitioning = false;
      }
    }

    this.controls.update();
  }

  raycastPitch(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = this.domElement.getBoundingClientRect();
    _mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_mouse, this.camera);
    const hit = _raycaster.ray.intersectPlane(_groundPlane, _planeHit);
    if (!hit) return null;
    return { x: hit.x, z: hit.z };
  }

  raycastTargets(
    clientX: number,
    clientY: number,
    targets: THREE.Object3D[]
  ): THREE.Intersection[] {
    const rect = this.domElement.getBoundingClientRect();
    _mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    _mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    _raycaster.setFromCamera(_mouse, this.camera);
    return _raycaster.intersectObjects(targets, false);
  }

  dispose() {
    this.controls.dispose();
  }
}
