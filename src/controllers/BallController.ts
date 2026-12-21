import * as THREE from 'three';
import { createSoccerBallMesh } from '../assets/models';
import { createBallVersionTexture } from '../assets/textures';
import { BALL_RADIUS, BallBody, BallVersionDef, MAT_TOP_Y } from '../types/game';

export class BallController {
  readonly root: THREE.Group;
  private readonly sphere: THREE.Mesh;
  private readonly shadow: THREE.Mesh;
  private activeTex: THREE.CanvasTexture;

  constructor(
    scene: THREE.Scene,
    initialBall: BallVersionDef,
    shadowTex: THREE.CanvasTexture,
    private readonly anisotropy: number
  ) {
    this.activeTex = createBallVersionTexture(initialBall, anisotropy);
    const built = createSoccerBallMesh(this.activeTex, shadowTex);
    this.root = built.root;
    this.sphere = built.sphere;
    this.shadow = built.shadow;
    const mat = this.sphere.material as THREE.MeshStandardMaterial;
    mat.roughness = initialBall.roughness;
    mat.metalness = initialBall.metalness;
    scene.add(this.root);
  }

  setBallVersion(ballVer: BallVersionDef) {
    const nextTex = createBallVersionTexture(ballVer, this.anisotropy);
    const mat = this.sphere.material as THREE.MeshStandardMaterial;
    mat.map = nextTex;
    mat.roughness = ballVer.roughness;
    mat.metalness = ballVer.metalness;
    mat.needsUpdate = true;
    this.activeTex.dispose();
    this.activeTex = nextTex;
  }

  sync(ball: BallBody, dt: number) {
    this.root.position.set(ball.x, MAT_TOP_Y, ball.z);
    this.sphere.position.y = ball.y;

    this.sphere.rotation.x += (ball.vz * dt) / BALL_RADIUS;
    this.sphere.rotation.z -= (ball.vx * dt) / BALL_RADIUS;
    this.sphere.rotation.y += ball.spinY * dt * 2.2;

    const scale = Math.max(0.55, 1 - (ball.y - BALL_RADIUS) * 0.42);
    this.shadow.scale.setScalar(scale);
  }

  applyReplayPose(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number
  ) {
    this.root.position.set(x, MAT_TOP_Y, z);
    this.sphere.position.y = y;
    this.sphere.rotation.set(rx, ry, rz);
    const scale = Math.max(0.55, 1 - (y - BALL_RADIUS) * 0.42);
    this.shadow.scale.setScalar(scale);
  }

  getSphereRotation(): { rx: number; ry: number; rz: number } {
    return {
      rx: this.sphere.rotation.x,
      ry: this.sphere.rotation.y,
      rz: this.sphere.rotation.z,
    };
  }

  dispose() {
    this.activeTex.dispose();
    this.root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }
}
