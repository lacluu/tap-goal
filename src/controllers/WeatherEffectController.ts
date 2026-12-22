import * as THREE from 'three';
import {
  MAT_TOP_Y,
  ResolvedWeatherId,
  WindState,
} from '../types/game';

const _dummy = new THREE.Object3D();

interface WindStreakParticle {
  x: number;
  y: number;
  z: number;
  speedMul: number;
  lengthMul: number;
  phase: number;
}

interface RainDropParticle {
  x: number;
  y: number;
  z: number;
  fallSpeed: number;
  len: number;
}

const WIND_COUNT = 96;
const RAIN_COUNT = 220;

export class WeatherEffectController {
  private windMesh: THREE.InstancedMesh;
  private windMat: THREE.MeshBasicMaterial;
  private windParticles: WindStreakParticle[] = [];

  private rainMesh: THREE.InstancedMesh;
  private rainMat: THREE.MeshBasicMaterial;
  private rainParticles: RainDropParticle[] = [];

  private lightningTimer = 5.5;
  private lightningIntensity = 0;
  private disposables: Array<{ dispose: () => void }> = [];

  constructor(private readonly scene: THREE.Scene) {
    // Elongated translucent paper-air wind streaks
    const windGeo = new THREE.BoxGeometry(0.035, 0.018, 0.65);
    this.windMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.windMesh = new THREE.InstancedMesh(windGeo, this.windMat, WIND_COUNT);
    this.windMesh.frustumCulled = false;
    this.windMesh.count = WIND_COUNT;
    this.scene.add(this.windMesh);
    this.disposables.push(windGeo, this.windMat);

    for (let i = 0; i < WIND_COUNT; i++) {
      this.windParticles.push({
        x: (Math.random() - 0.5) * 20,
        y: MAT_TOP_Y + 0.2 + Math.random() * 3.4,
        z: (Math.random() - 0.5) * 24,
        speedMul: 0.75 + Math.random() * 0.65,
        lengthMul: 0.65 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Slanted 3D rainfall streaks
    const rainGeo = new THREE.BoxGeometry(0.016, 0.42, 0.016);
    this.rainMat = new THREE.MeshBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(rainGeo, this.rainMat, RAIN_COUNT);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.count = RAIN_COUNT;
    this.rainMesh.visible = false;
    this.scene.add(this.rainMesh);
    this.disposables.push(rainGeo, this.rainMat);

    for (let i = 0; i < RAIN_COUNT; i++) {
      this.rainParticles.push({
        x: (Math.random() - 0.5) * 22,
        y: MAT_TOP_Y + Math.random() * 11,
        z: (Math.random() - 0.5) * 26,
        fallSpeed: 12.5 + Math.random() * 5.0,
        len: 0.75 + Math.random() * 0.65,
      });
    }
  }

  /**
   * Updates 3D wind streaks, slanted rain droplets, and storm lightning flash.
   * Returns current lightning flash intensity (0..1) and whether a fresh flash fired.
   */
  update(
    dt: number,
    elapsed: number,
    wind: WindState,
    weatherId: ResolvedWeatherId
  ): { lightning: number; flashTriggered: boolean } {
    const windMag = Math.hypot(wind.x, wind.z);
    const windAngle = windMag > 0.05 ? Math.atan2(wind.x, wind.z) : 0;
    const gustPulse =
      1 + wind.gustStrength * 0.4 * Math.sin(elapsed * 3.6 + wind.gustPhase);

    // 1. Update Wind Gust Streaks
    const targetWindOpacity =
      windMag < 0.45
        ? 0
        : THREE.MathUtils.clamp((windMag - 0.4) * 0.075 * gustPulse, 0.05, 0.36);
    this.windMat.opacity = THREE.MathUtils.damp(
      this.windMat.opacity,
      targetWindOpacity,
      8,
      dt
    );
    this.windMesh.visible = this.windMat.opacity > 0.01;

    if (this.windMesh.visible) {
      const dirX = windMag > 0.05 ? wind.x / windMag : 0;
      const dirZ = windMag > 0.05 ? wind.z / windMag : 1;
      const driftSpeed = (1.8 + windMag * 2.15) * gustPulse;

      for (let i = 0; i < WIND_COUNT; i++) {
        const p = this.windParticles[i];
        p.x += dirX * driftSpeed * p.speedMul * dt;
        p.z += dirZ * driftSpeed * p.speedMul * dt;
        const bobY = Math.sin(elapsed * 2.8 + p.phase) * 0.14 * dt;
        p.y += bobY;

        if (p.x > 10.5) p.x -= 21;
        else if (p.x < -10.5) p.x += 21;
        if (p.z > 12.5) p.z -= 25;
        else if (p.z < -12.5) p.z += 25;
        if (p.y < MAT_TOP_Y + 0.15) p.y = MAT_TOP_Y + 3.4;
        else if (p.y > MAT_TOP_Y + 3.7) p.y = MAT_TOP_Y + 0.25;

        _dummy.position.set(p.x, p.y, p.z);
        _dummy.rotation.set(0, windAngle, 0);
        const stretch = p.lengthMul * (0.65 + windMag * 0.26);
        _dummy.scale.set(1, 1, stretch);
        _dummy.updateMatrix();
        this.windMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.windMesh.instanceMatrix.needsUpdate = true;
    }

    // 2. Update Slanted 3D Rain Streaks
    const isRain = weatherId === 'rain' || weatherId === 'storm';
    const targetRainOpacity =
      weatherId === 'storm' ? 0.42 : weatherId === 'rain' ? 0.28 : 0;
    this.rainMat.opacity = THREE.MathUtils.damp(
      this.rainMat.opacity,
      targetRainOpacity,
      7,
      dt
    );
    this.rainMesh.visible = this.rainMat.opacity > 0.01;

    if (this.rainMesh.visible) {
      const horizVx = wind.x * 0.85;
      const horizVz = wind.z * 0.85;
      const rainScale = weatherId === 'storm' ? 1.25 : 0.92;

      for (let i = 0; i < RAIN_COUNT; i++) {
        const r = this.rainParticles[i];
        r.y -= r.fallSpeed * rainScale * dt;
        r.x += horizVx * dt;
        r.z += horizVz * dt;

        if (r.y <= MAT_TOP_Y) {
          r.y = 10.2 + Math.random() * 1.8;
          r.x = (Math.random() - 0.5) * 22;
          r.z = (Math.random() - 0.5) * 26;
        }
        if (r.x > 11) r.x -= 22;
        else if (r.x < -11) r.x += 22;
        if (r.z > 13) r.z -= 26;
        else if (r.z < -13) r.z += 26;

        _dummy.position.set(r.x, r.y, r.z);
        // Tilt rain drop along velocity vector (horizVx, -fallSpeed, horizVz)
        _dummy.rotation.set(
          Math.atan2(horizVz, r.fallSpeed),
          0,
          -Math.atan2(horizVx, r.fallSpeed)
        );
        _dummy.scale.set(1, r.len * rainScale, 1);
        _dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, _dummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }

    // 3. Subtle Storm Lightning Flash (gentle & periodic, non-strobing)
    let flashTriggered = false;
    if (weatherId === 'storm') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningIntensity = 0.85;
        this.lightningTimer = 6.5 + Math.random() * 6.5;
        flashTriggered = true;
      }
    } else if (!isRain) {
      this.lightningTimer = 5.5;
    }
    this.lightningIntensity = THREE.MathUtils.damp(
      this.lightningIntensity,
      0,
      7.5,
      dt
    );

    return { lightning: this.lightningIntensity, flashTriggered };
  }

  dispose() {
    this.scene.remove(this.windMesh);
    this.scene.remove(this.rainMesh);
    this.disposables.forEach((d) => d.dispose());
  }
}
