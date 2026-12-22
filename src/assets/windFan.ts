import * as THREE from 'three';
import { PITCH_WIDTH, TARGET_GOAL_Z } from '../types/game';

export function createWindFan() {
  const root = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x304158 });
  const paper = new THREE.MeshStandardMaterial({
    color: 0xffbd58,
    side: THREE.DoubleSide,
  });
  const box = (w: number, h: number, d: number, material: THREE.Material) =>
    new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  const base = box(0.95, 0.12, 0.85, metal),
    stem = box(0.12, 1.6, 0.12, metal);
  stem.position.y = 0.8;
  root.add(base, stem);
  const head = new THREE.Group();
  head.position.y = 1.6;
  head.rotation.y = Math.PI / 2;
  root.add(head);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 8, 36), metal);
  const blades = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    const blade = box(0.23, 0.46, 0.07, paper);
    blade.position.y = 0.31;
    blade.rotation.z = -0.24;
    arm.rotation.z = (i * Math.PI) / 2;
    arm.add(blade);
    blades.add(arm);
  }
  head.add(rim, blades);
  const ribbon = new THREE.Group();
  const strip = box(1.6, 0.2, 0.035, paper);
  strip.position.x = 0.8;
  ribbon.position.set(0.32, 1.5, 0.1);
  ribbon.add(strip);
  root.add(ribbon);
  return {
    root,
    dispose() {
      root.traverse(obj => { if (obj instanceof THREE.Mesh) obj.geometry.dispose(); });
      metal.dispose(); paper.dispose();
    },
    set(wind: number) {
      root.visible = wind !== 0;
      root.position.set(
        -Math.sign(wind) * (PITCH_WIDTH / 2 + 0.8),
        0,
        TARGET_GOAL_Z + 2,
      );
      root.rotation.y = wind < 0 ? Math.PI : 0;
      ribbon.rotation.z = -0.42;
    },
    update(time: number, wind: number) {
      blades.rotation.z = time * wind * 2;
      ribbon.rotation.z = -0.42 + 0.1 * Math.sin(time * 7);
    },
  };
}
