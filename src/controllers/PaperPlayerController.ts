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

  private strikerX = 0;
  private strikerZ = 3;
  private strikerAngle = 0;
  private visible = false;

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
    this.buildStrikerRigs(initialPlayer);
  }

  private buildStrikerRigs(playerVer: PlayerVersionDef) {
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
        ringColorHex: 0x3b82f6,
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

    const proxyGeo = new THREE.CylinderGeometry(0.62, 0.62, 1.1, 16);
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    this.strikerHitProxy = new THREE.Mesh(proxyGeo, proxyMat);
    this.strikerHitProxy.position.y = 0.55;
    this.strikerHitProxy.userData.isStriker = true;
    this.strikerRig.root.add(this.strikerHitProxy);
  }

  setPlayerVersion(playerVer: PlayerVersionDef) {
    this.buildStrikerRigs(playerVer);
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
    obstacleTilts: Array<{ tiltX: number; tiltZ: number }>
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
      entry.cardRig.wobbleGroup.rotation.x = THREE.MathUtils.clamp(ot.tiltX, -0.38, 0.38);
      entry.cardRig.wobbleGroup.rotation.z = THREE.MathUtils.clamp(ot.tiltZ, -0.38, 0.38);
    }
  }

  hideStriker() {
    this.visible = false;
    this.strikerRig.root.visible = false;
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
    this.compression = 0;
    this.snapTilt = 0.26 + powerRatio * 0.28;
    this.snapTiltVel = -4.6 - powerRatio * 4.8;
    this.snapLunge = 0.22 + powerRatio * 0.38;
    this.snapLungeVel = -1.8 - powerRatio * 2.4;
    this.strikerRig.setCompression(0, this.snapTilt, this.snapLunge);
  }

  loadObstacles(defs: ObstacleCardDef[]) {
    this.clearObstacles();
    defs.forEach((def) => {
      if (def.role === 'board') {
        const boardGroup = createReboundBoardModel(
          this.shadowTex,
          this.anisotropy
        );
        boardGroup.position.set(def.x, MAT_TOP_Y, def.z);
        boardGroup.rotation.y = (def.angleDeg * Math.PI) / 180;
        this.obstacleGroup.add(boardGroup);
        this.obstacles.push({ def, group: boardGroup });
      } else {
        const isKeeper = def.role === 'keeper';
        const cardRig = createDeformablePaperCard(
          {
            primaryColor: isKeeper ? '#18181B' : '#DC2626',
            secondaryColor: isKeeper ? '#09090B' : '#991B1B',
            accentColor: isKeeper ? '#94A3B8' : '#FCA5A5',
            pattern: isKeeper ? 'stripes' : 'classic',
            number: def.number,
            name: def.name,
            badgeText: isKeeper ? 'GK' : 'DF',
            ringColorHex: isKeeper ? 0x94a3b8 : 0xef4444,
            chestFacesGoal: false,
          },
          this.shadowTex,
          this.anisotropy
        );
        cardRig.root.position.set(def.x, MAT_TOP_Y, def.z);
        cardRig.root.rotation.y = (def.angleDeg * Math.PI) / 180;
        this.obstacleGroup.add(cardRig.root);
        this.obstacles.push({ def, group: cardRig.root, cardRig });
      }
    });
  }

  update(dt: number, isAiming: boolean, colliders: CardCollider[]) {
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
