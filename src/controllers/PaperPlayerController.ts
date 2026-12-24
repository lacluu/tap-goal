import * as THREE from 'three';
import {
  DeformableCardRig,
  createDeformablePaperCard,
  createReboundBoardModel,
} from '../assets/models';
import {
  CardCollider,
  MAT_TOP_Y,
  ObstacleCardDef,
  PlayerVersionDef,
} from '../types/game';

interface ObstacleEntry {
  def: ObstacleCardDef;
  group: THREE.Group;
  cardRig?: DeformableCardRig;
}

export class PaperPlayerController {
  strikerRig!: DeformableCardRig;
  previewRig!: DeformableCardRig;
  strikerHitProxy!: THREE.Mesh;
  readonly obstacleGroup = new THREE.Group();
  private obstacles: ObstacleEntry[] = [];

  private contactGuideGroup!: THREE.Group;
  private contactDotMat!: THREE.MeshBasicMaterial;
  private slingGroup!: THREE.Group;
  private slingBarMesh!: THREE.Mesh;
  private slingTipMesh!: THREE.Mesh;
  private slingBarMat!: THREE.MeshBasicMaterial;

  private strikerX = 0;
  private strikerZ = 3;
  private strikerAngle = 0;
  private visible = false;
  private strikerVisualKey = '';

  // Compression & spring snap recovery state
  private compression = 0;
  private snapTilt = 0;
  private snapTiltVel = 0;
  private snapLunge = 0;
  private snapLungeVel = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly shadowTex: THREE.CanvasTexture,
    private readonly anisotropy: number,
    initialPlayer: PlayerVersionDef
  ) {
    scene.add(this.obstacleGroup);
    this.strikerVisualKey = `custom:${initialPlayer.id}`;
    this.buildStrikerRigs(initialPlayer);
  }

  private buildStrikerRigs(playerVer: PlayerVersionDef, ringHex = 0x3b82f6) {
    if (this.strikerRig) {
      this.disposeRig(this.strikerRig);
      this.scene.remove(this.strikerRig.root);
    }
    if (this.previewRig) {
      this.disposeRig(this.previewRig);
      this.scene.remove(this.previewRig.root);
    }

    this.strikerRig = createDeformablePaperCard(
      {
        primaryColor: playerVer.primaryColor,
        secondaryColor: playerVer.secondaryColor,
        accentColor: playerVer.accentColor,
        textColor: playerVer.textColor,
        pattern: playerVer.pattern,
        number: playerVer.number,
        name: playerVer.name,
        badgeText: playerVer.badgeText,
        ringColorHex: ringHex,
        chestFacesGoal: true,
      },
      this.shadowTex,
      this.anisotropy
    );
    this.strikerRig.root.visible = this.visible;
    this.strikerRig.root.position.set(this.strikerX, MAT_TOP_Y, this.strikerZ);
    this.strikerRig.root.rotation.y = this.strikerAngle;
    this.strikerRig.setCompression(
      this.compression,
      this.snapTilt,
      Math.max(-0.08, this.snapLunge)
    );
    this.scene.add(this.strikerRig.root);

    // 3D Paper-Edge Contact Point Marker along the front hitting lip (-Z local)
    this.contactGuideGroup = new THREE.Group();
    this.contactGuideGroup.position.set(0, 0.025, -0.315);
    this.contactGuideGroup.visible = false;

    this.contactDotMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const dotMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 14, 10),
      this.contactDotMat
    );
    this.contactGuideGroup.add(dotMesh);

    const pointerGeo = new THREE.ConeGeometry(0.045, 0.14, 10);
    pointerGeo.rotateX(-Math.PI / 2);
    const pointerMesh = new THREE.Mesh(pointerGeo, this.contactDotMat);
    pointerMesh.position.set(0, 0, -0.095);
    this.contactGuideGroup.add(pointerMesh);

    const lipGlowGeo = new THREE.PlaneGeometry(0.88, 0.022);
    lipGlowGeo.rotateX(-Math.PI / 2);
    const lipGlow = new THREE.Mesh(
      lipGlowGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      })
    );
    lipGlow.position.set(0, -0.014, 0.01);
    this.strikerRig.root.add(lipGlow);
    lipGlow.position.z = -0.305;

    this.strikerRig.wobbleGroup.add(this.contactGuideGroup);

    // 3D Pull-Back Sling Tension Indicator (+Z behind the card)
    this.slingGroup = new THREE.Group();
    this.slingGroup.visible = false;
    this.slingGroup.position.set(0, 0.022, 0.32);

    this.slingBarMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    const barGeo = new THREE.PlaneGeometry(0.09, 1);
    barGeo.rotateX(-Math.PI / 2);
    this.slingBarMesh = new THREE.Mesh(barGeo, this.slingBarMat);
    this.slingGroup.add(this.slingBarMesh);

    const tipGeo = new THREE.RingGeometry(0.08, 0.14, 24);
    tipGeo.rotateX(-Math.PI / 2);
    this.slingTipMesh = new THREE.Mesh(tipGeo, this.slingBarMat);
    this.slingGroup.add(this.slingTipMesh);

    this.strikerRig.root.add(this.slingGroup);

    this.previewRig = createDeformablePaperCard(
      {
        primaryColor: playerVer.primaryColor,
        secondaryColor: playerVer.secondaryColor,
        accentColor: playerVer.accentColor,
        textColor: playerVer.textColor,
        pattern: playerVer.pattern,
        number: playerVer.number,
        name: playerVer.name,
        badgeText: playerVer.badgeText,
        ringColorHex: 0x34d399,
        chestFacesGoal: true,
      },
      this.shadowTex,
      this.anisotropy
    );
    this.previewRig.root.visible = false;
    this.previewRig.wobbleGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.castShadow = false;
        const mats = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        mats.forEach((m) => {
          m.transparent = true;
          m.opacity = 0.62;
          m.depthWrite = false;
        });
      }
    });
    (this.previewRig.contactShadow.material as THREE.MeshBasicMaterial).opacity =
      0.24;
    (this.previewRig.selectionRing.material as THREE.MeshBasicMaterial).opacity =
      0.85;
    this.scene.add(this.previewRig.root);

    const proxyGeo = new THREE.CylinderGeometry(0.68, 0.68, 1.15, 16);
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    this.strikerHitProxy = new THREE.Mesh(proxyGeo, proxyMat);
    this.strikerHitProxy.position.y = 0.55;
    this.strikerHitProxy.userData.isStriker = true;
    this.strikerRig.root.add(this.strikerHitProxy);
  }

  setPlayerVersion(playerVer: PlayerVersionDef) {
    this.strikerVisualKey = `custom:${playerVer.id}`;
    this.buildStrikerRigs(playerVer);
  }

  setStrikerAppearance(
    key: string,
    playerVer: PlayerVersionDef,
    ringHex = 0x3b82f6
  ) {
    if (this.strikerVisualKey === key) {
      this.setStrikerRingColor(ringHex);
      return;
    }
    this.strikerVisualKey = key;
    this.buildStrikerRigs(playerVer, ringHex);
  }

  setStrikerRingColor(hex: number) {
    const ringMat = this.strikerRig.selectionRing
      .material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(hex);
  }

  updateContactGuide(localRight: number, show: boolean) {
    if (!this.contactGuideGroup) return;
    this.contactGuideGroup.visible = this.visible && show;
    if (!this.contactGuideGroup.visible) return;
    const clampedX = THREE.MathUtils.clamp(localRight, -0.44, 0.44);
    this.contactGuideGroup.position.x = clampedX;
    const absEdge = Math.abs(localRight);
    // Amber when hitting outer paper edge ("mép giấy"), cyan when centered, red if whiff-wide
    if (absEdge > 0.60) {
      this.contactDotMat.color.setHex(0xef4444);
    } else if (absEdge > 0.22) {
      this.contactDotMat.color.setHex(0xf59e0b);
    } else {
      this.contactDotMat.color.setHex(0x38bdf8);
    }
  }

  setSlingVisual(active: boolean, pullDist: number, power: number) {
    if (!this.slingGroup) return;
    this.slingGroup.visible = this.visible && active;
    if (!this.slingGroup.visible) return;
    const len = THREE.MathUtils.clamp(pullDist, 0.16, 1.65);
    this.slingBarMesh.scale.set(1, 1, len);
    this.slingBarMesh.position.set(0, 0, len * 0.5);
    this.slingTipMesh.position.set(0, 0, len);
    this.slingBarMat.color.setHex(
      power > 0.82 ? 0xef4444 : power > 0.45 ? 0xf59e0b : 0x38bdf8
    );
  }

  getStrikerTransform() {
    return {
      x: this.strikerX,
      z: this.strikerZ,
      angle: this.strikerAngle,
      visible: this.visible,
    };
  }

  getStrikerAnimState() {
    return {
      compression: this.compression,
      snapTilt: this.snapTilt,
      snapLunge: Math.max(-0.08, this.snapLunge),
    };
  }

  applyReplayPose(
    strikerVisible: boolean,
    x: number,
    z: number,
    angle: number,
    compression: number,
    tilt: number,
    lunge: number,
    obstacleTilts: Array<{ tiltX: number; tiltZ: number; x?: number; z?: number }>
  ) {
    this.strikerRig.root.visible = strikerVisible;
    if (strikerVisible) {
      this.strikerRig.root.position.set(x, MAT_TOP_Y, z);
      this.strikerRig.root.rotation.y = angle;
      this.strikerRig.setCompression(compression, tilt, lunge);
    }
    for (let i = 0; i < this.obstacles.length; i++) {
      const entry = this.obstacles[i];
      const ot = obstacleTilts[i];
      if (!entry.cardRig || !ot) continue;
      if (typeof ot.x === 'number' && typeof ot.z === 'number') {
        entry.group.position.x = ot.x;
        entry.group.position.z = ot.z;
      }
      entry.cardRig.wobbleGroup.rotation.x = THREE.MathUtils.clamp(ot.tiltX, -0.38, 0.38);
      entry.cardRig.wobbleGroup.rotation.z = THREE.MathUtils.clamp(ot.tiltZ, -0.38, 0.38);
    }
  }

  hideStriker() {
    this.visible = false;
    this.strikerRig.root.visible = false;
    if (this.contactGuideGroup) this.contactGuideGroup.visible = false;
    if (this.slingGroup) this.slingGroup.visible = false;
    this.compression = 0;
    this.snapTilt = 0;
    this.snapTiltVel = 0;
    this.snapLunge = 0;
    this.snapLungeVel = 0;
    this.strikerRig.setCompression(0, 0, 0);
    this.hidePlacementPreview();
  }

  showPlacementPreview(
    x: number,
    z: number,
    angleRad: number,
    isValid: boolean
  ) {
    this.previewRig.root.visible = true;
    this.previewRig.root.position.set(x, MAT_TOP_Y, z);
    this.previewRig.root.rotation.y = angleRad;
    const ringMat = this.previewRig.selectionRing
      .material as THREE.MeshBasicMaterial;
    ringMat.color.setHex(isValid ? 0x34d399 : 0xef4444);
    ringMat.opacity = isValid ? 0.85 : 0.7;
    this.previewRig.wobbleGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        const mats = Array.isArray(obj.material)
          ? obj.material
          : [obj.material];
        mats.forEach((m) => {
          if (m instanceof THREE.MeshStandardMaterial) {
            m.opacity = isValid ? 0.68 : 0.35;
          }
        });
      }
    });
  }

  hidePlacementPreview() {
    this.previewRig.root.visible = false;
  }

  placeStriker(x: number, z: number, angleRad: number) {
    this.strikerX = x;
    this.strikerZ = z;
    this.strikerAngle = angleRad;
    this.visible = true;
    this.compression = 0;
    this.snapTilt = 0;
    this.snapTiltVel = 0;
    this.snapLunge = 0;
    this.snapLungeVel = 0;
    this.strikerRig.root.visible = true;
    this.strikerRig.root.position.set(x, MAT_TOP_Y, z);
    this.strikerRig.root.rotation.y = angleRad;
    this.strikerRig.setCompression(0, 0, 0);
  }

  setStrikerAngle(angleRad: number) {
    this.strikerAngle = angleRad;
    this.strikerRig.root.rotation.y = angleRad;
  }

  setChargingCompression(powerRatio: number) {
    this.compression = Math.max(0, Math.min(1, powerRatio));
    this.strikerRig.setCompression(
      this.compression,
      -this.compression * 0.1,
      0
    );
  }

  triggerSnapRelease(powerRatio: number) {
    if (this.slingGroup) this.slingGroup.visible = false;
    this.compression = 0;
    this.snapTilt = 0.26 + powerRatio * 0.28;
    this.snapTiltVel = -4.6 - powerRatio * 4.8;
    this.snapLunge = 0.22 + powerRatio * 0.38;
    this.snapLungeVel = -1.8 - powerRatio * 2.4;
    this.strikerRig.setCompression(0, this.snapTilt, this.snapLunge);
  }

  triggerStrikerBounce(impactSpeed: number) {
    this.snapTiltVel -= Math.min(9.5, Math.max(2.6, impactSpeed * 0.65));
    this.snapLungeVel -= Math.min(2.2, Math.max(0.5, impactSpeed * 0.14));
  }

  updateObstacleTransform(
    index: number,
    x: number,
    z: number,
    angleDeg: number
  ) {
    const entry = this.obstacles[index];
    if (!entry) return;
    entry.def.x = x;
    entry.def.z = z;
    entry.def.angleDeg = angleDeg;
    entry.group.position.set(x, MAT_TOP_Y, z);
    entry.group.rotation.y = (angleDeg * Math.PI) / 180;
  }

  getObstacleVisualPositions(): Record<string, { x: number; z: number }> {
    const out: Record<string, { x: number; z: number }> = {};
    for (let i = 0; i < this.obstacles.length; i++) {
      const entry = this.obstacles[i];
      out[entry.def.id] = {
        x: entry.group.position.x,
        z: entry.group.position.z,
      };
    }
    return out;
  }

  loadObstacles(
    defs: ObstacleCardDef[],
    initialPositions?: Record<string, { x: number; z: number }>
  ) {
    this.clearObstacles();
    defs.forEach((def) => {
      const startPos = initialPositions?.[def.id];
      const spawnX = startPos ? startPos.x : def.x;
      const spawnZ = startPos ? startPos.z : def.z;

      if (def.role === 'board') {
        const boardGroup = createReboundBoardModel(
          this.shadowTex,
          this.anisotropy
        );
        boardGroup.position.set(spawnX, MAT_TOP_Y, spawnZ);
        boardGroup.rotation.y = (def.angleDeg * Math.PI) / 180;
        this.obstacleGroup.add(boardGroup);
        this.obstacles.push({ def, group: boardGroup });
      } else {
        const isKeeper = def.role === 'keeper';
        const isTeammate = def.role === 'teammate';
        const isBlue = def.teamColor === 'blue';
        const isRed = def.teamColor === 'red';
        const facingFlipped = Math.abs(def.angleDeg) > 90;

        const primaryColor = isBlue
          ? isKeeper
            ? '#0F172A'
            : '#1D4ED8'
          : isKeeper && isRed
          ? '#7F1D1D'
          : isKeeper
          ? '#18181B'
          : isTeammate
          ? '#0D9488'
          : '#DC2626';

        const secondaryColor = isBlue
          ? isKeeper
            ? '#1E3A8A'
            : '#1E40AF'
          : isKeeper && isRed
          ? '#450A0A'
          : isKeeper
          ? '#09090B'
          : isTeammate
          ? '#115E59'
          : '#991B1B';

        const accentColor = isBlue
          ? isKeeper
            ? '#38BDF8'
            : '#93C5FD'
          : isKeeper && isRed
          ? '#FCD34D'
          : isKeeper
          ? '#94A3B8'
          : isTeammate
          ? '#99F6E4'
          : '#FCA5A5';

        const badgeText = isKeeper
          ? 'GK'
          : isBlue
          ? 'P1'
          : isTeammate
          ? '1-2'
          : facingFlipped
          ? 'P2'
          : 'DF';

        const ringColorHex = isBlue
          ? isKeeper
            ? 0x38bdf8
            : 0x3b82f6
          : isKeeper && isRed
          ? 0xf59e0b
          : isKeeper
          ? 0x94a3b8
          : isTeammate
          ? 0x14b8a6
          : 0xef4444;

        const cardRig = createDeformablePaperCard(
          {
            primaryColor,
            secondaryColor,
            accentColor,
            pattern: isBlue
              ? isKeeper
                ? 'stripes'
                : 'classic'
              : isKeeper
              ? 'stripes'
              : isTeammate
              ? 'sash'
              : 'classic',
            number: def.number,
            name: def.name,
            badgeText,
            ringColorHex,
            chestFacesGoal: isTeammate || isBlue || facingFlipped,
          },
          this.shadowTex,
          this.anisotropy
        );
        cardRig.root.position.set(spawnX, MAT_TOP_Y, spawnZ);
        cardRig.root.rotation.y = (def.angleDeg * Math.PI) / 180;
        this.obstacleGroup.add(cardRig.root);
        this.obstacles.push({ def, group: cardRig.root, cardRig });
      }
    });
  }

  update(
    dt: number,
    isAiming: boolean,
    colliders: CardCollider[],
    smoothPositions = false
  ) {
    const tiltMoving =
      Math.abs(this.snapTilt) > 0.001 || Math.abs(this.snapTiltVel) > 0.001;
    const lungeMoving =
      Math.abs(this.snapLunge) > 0.001 || Math.abs(this.snapLungeVel) > 0.001;
    if (tiltMoving || lungeMoving) {
      const k = 120;
      const d = 11.5;
      this.snapTiltVel += (-k * this.snapTilt - d * this.snapTiltVel) * dt;
      this.snapTilt += this.snapTiltVel * dt;

      this.snapLungeVel += (-95 * this.snapLunge - 14 * this.snapLungeVel) * dt;
      this.snapLunge += this.snapLungeVel * dt;

      this.strikerRig.setCompression(
        this.compression,
        this.snapTilt,
        Math.max(-0.08, this.snapLunge)
      );
    }

    const ringMat = this.strikerRig.selectionRing
      .material as THREE.MeshBasicMaterial;
    const targetOpacity = this.visible && isAiming ? 0.55 : 0;
    ringMat.opacity = THREE.MathUtils.damp(ringMat.opacity, targetOpacity, 12, dt);

    for (let i = 0; i < this.obstacles.length; i++) {
      const entry = this.obstacles[i];
      const col = colliders[i];
      if (!col || !entry.cardRig) continue;
      if (smoothPositions) {
        entry.group.position.x = THREE.MathUtils.damp(
          entry.group.position.x,
          col.x,
          6.8,
          dt
        );
        entry.group.position.z = THREE.MathUtils.damp(
          entry.group.position.z,
          col.z,
          6.8,
          dt
        );
      } else {
        entry.group.position.x = col.x;
        entry.group.position.z = col.z;
      }
      entry.cardRig.wobbleGroup.rotation.x = THREE.MathUtils.clamp(
        col.tiltX,
        -0.38,
        0.38
      );
      entry.cardRig.wobbleGroup.rotation.z = THREE.MathUtils.clamp(
        col.tiltZ,
        -0.38,
        0.38
      );
    }
  }

  private clearObstacles() {
    this.obstacles.forEach((entry) => {
      this.obstacleGroup.remove(entry.group);
      this.disposeObject3D(entry.group);
    });
    this.obstacles = [];
  }

  private disposeRig(rig: DeformableCardRig) {
    this.disposeObject3D(rig.root);
  }

  private disposeObject3D(root: THREE.Object3D) {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        } else {
          if (obj.material.map) obj.material.map.dispose();
          obj.material.dispose();
        }
      }
    });
  }

  dispose() {
    this.clearObstacles();
    if (this.strikerRig) this.disposeRig(this.strikerRig);
    if (this.previewRig) this.disposeRig(this.previewRig);
  }
}
