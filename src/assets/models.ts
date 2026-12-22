import * as THREE from 'three';
import {
  BALL_RADIUS,
  BOARD_HALF_D,
  BOARD_HALF_W,
  CARD_HALF_D,
  CARD_HALF_W,
  CARD_HEIGHT,
  GOAL_BLOCKER_CORNER_RX,
  GOAL_BLOCKER_CORNER_RY,
  GOAL_DEPTH,
  GOAL_HEIGHT,
  GOAL_WIDTH,
  GoalBlockerPanel,
  GoalTargetDef,
  JerseyPattern,
  MAT_LENGTH,
  MAT_TOP_Y,
  MAT_WIDTH,
  PITCH_LENGTH,
  PITCH_WIDTH,
  POST_RADIUS,
  TARGET_GOAL_Z,
  WindState,
} from '../types/game';
import {
  createAdBoardTexture,
  createGoalBlockerBoardTexture,
  createJerseyBackTexture,
  createJerseyFrontTexture,
  createNetTexture,
  createReboundBoardTexture,
  createStadiumStandTexture,
} from './textures';

export interface DeformableCardRig {
  root: THREE.Group;
  wobbleGroup: THREE.Group;
  hingeGroup: THREE.Group;
  frontPivot: THREE.Group;
  backPivot: THREE.Group;
  frontLip: THREE.Mesh;
  backLip: THREE.Mesh;
  contactShadow: THREE.Mesh;
  selectionRing: THREE.Mesh;
  setCompression: (
    compression: number,
    snapTilt?: number,
    snapLunge?: number
  ) => void;
}

export interface PaperCardVisualSpec {
  primaryColor: string;
  secondaryColor: string;
  accentColor?: string;
  textColor?: string;
  pattern?: JerseyPattern;
  number: number;
  name: string;
  badgeText: string;
  ringColorHex?: number;
  /** True = chest faces -Z (toward target goal, number faces +Z camera); False = chest faces +Z */
  chestFacesGoal?: boolean;
}

/**
 * Builds an extruded die-cut paper panel silhouette matching real TapGoal cards:
 * - Rounded bottom corners
 * - Curved V/crew collar notch along top fold edge
 * - Remapped [0..1] planar UVs on caps + 3 material groups (0=Printed Front, 1=Inner Pulp, 2=Cut Edge)
 */
function buildDieCutPanelGeometry(w: number, h: number): THREE.BufferGeometry {
  const hw = w / 2;
  const r = Math.min(0.095, hw * 0.23); // rounded bottom corner radius
  const notchHalf = w * 0.145;
  const notchDepth = 0.038;

  // Shape sits in XY with top fold hinge at y=0 and bottom hem at y=-h
  const shape = new THREE.Shape();
  shape.moveTo(-hw, 0);
  shape.lineTo(-notchHalf, 0);
  shape.quadraticCurveTo(0, -notchDepth, notchHalf, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, -h + r);
  shape.absarc(hw - r, -h + r, r, 0, -Math.PI / 2, true);
  shape.lineTo(-hw + r, -h);
  shape.absarc(-hw + r, -h + r, r, -Math.PI / 2, -Math.PI, true);
  shape.lineTo(-hw, 0);

  const depth = 0.012;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 16,
  });

  // Shift so panel thickness is centered at z=0 (-0.006..+0.006)
  geo.translate(0, 0, -depth / 2);

  // Assign exact planar UVs [0..1] mapped to [-hw..hw] x [-h..0]
  const pos = geo.attributes.position;
  const norm = geo.attributes.normal;
  const uv = geo.attributes.uv;

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const u = THREE.MathUtils.clamp((px + hw) / w, 0, 1);
    const v = THREE.MathUtils.clamp((py + h) / h, 0, 1);
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;

  // Split cleanly into 3 material groups:
  // 0 = Outer printed jersey face (+Z normal)
  // 1 = Inner cardstock backing face (-Z normal)
  // 2 = Die-cut white paper rim (side walls)
  geo.clearGroups();
  const triCount = Math.floor(pos.count / 3);
  let currentGroup = -1;
  let groupStart = 0;

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const nz = (norm.getZ(i0) + norm.getZ(i0 + 1) + norm.getZ(i0 + 2)) / 3;
    const matIdx = nz > 0.9 ? 0 : nz < -0.9 ? 1 : 2;
    if (matIdx !== currentGroup) {
      if (currentGroup !== -1) {
        geo.addGroup(groupStart * 3, (t - groupStart) * 3, currentGroup);
      }
      currentGroup = matIdx;
      groupStart = t;
    }
  }
  if (currentGroup !== -1) {
    geo.addGroup(groupStart * 3, (triCount - groupStart) * 3, currentGroup);
  }

  return geo;
}

// Shared cached geometry for die-cut panels (same world dims across cards)
let sharedPanelGeo: THREE.BufferGeometry | null = null;
function getSharedDieCutPanelGeo(w: number, h: number): THREE.BufferGeometry {
  if (!sharedPanelGeo) {
    sharedPanelGeo = buildDieCutPanelGeometry(w, h);
  }
  return sharedPanelGeo;
}

/**
 * Builds an authentic inverted-V two-sided folded paper football player card:
 * - True symmetric +Z and -Z legs meeting at the top crease fold (using YXZ Euler order on back leg)
 * - Rounded die-cut bottom corners, subtle curved collar cutout, crisp white paper edges
 * - Distinct Front Chest sheet on one face and Back Surname/Number sheet on the opposite face
 */
export function createDeformablePaperCard(
  spec: PaperCardVisualSpec,
  shadowTex: THREE.CanvasTexture,
  anisotropy: number
): DeformableCardRig {
  const root = new THREE.Group();
  const wobbleGroup = new THREE.Group();
  root.add(wobbleGroup);

  const w = CARD_HALF_W * 2;
  const restHalfD = CARD_HALF_D;
  const restH = CARD_HEIGHT;
  const slantLen = Math.hypot(restHalfD, restH);
  const restAlpha = Math.atan2(restHalfD, restH);

  const frontTex = createJerseyFrontTexture(
    {
      primaryColor: spec.primaryColor,
      secondaryColor: spec.secondaryColor,
      accentColor: spec.accentColor,
      textColor: spec.textColor,
      pattern: spec.pattern,
      number: spec.number,
      name: spec.name,
      badgeText: spec.badgeText,
    },
    anisotropy
  );

  const backTex = createJerseyBackTexture(
    {
      primaryColor: spec.primaryColor,
      secondaryColor: spec.secondaryColor,
      accentColor: spec.accentColor,
      textColor: spec.textColor,
      pattern: spec.pattern,
      number: spec.number,
      name: spec.name,
      badgeText: spec.badgeText,
    },
    anisotropy
  );

  const frontChestMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    roughness: 0.72,
    metalness: 0.03,
  });

  const backNumberMat = new THREE.MeshStandardMaterial({
    map: backTex,
    roughness: 0.72,
    metalness: 0.03,
  });

  // Clean uncoated matte cardstock interior visible inside the V-fold
  const innerPaperMat = new THREE.MeshStandardMaterial({
    color: 0xf1ece2,
    roughness: 0.92,
    metalness: 0.0,
  });

  // Crisp white/cream die-cut cardstock edge thickness
  const cutEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xfaf7f0,
    roughness: 0.88,
    metalness: 0.0,
  });

  const creaseMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.primaryColor),
    roughness: 0.68,
    metalness: 0.03,
  });

  const lipMat = new THREE.MeshStandardMaterial({
    color: 0xfaf7f0,
    roughness: 0.88,
    metalness: 0.01,
  });

  // Top crease hinge group sits at (0, crestY, 0)
  const hingeGroup = new THREE.Group();
  hingeGroup.position.set(0, restH, 0);
  wobbleGroup.add(hingeGroup);

  // Subtle shoulder fold seam bridge (leaves curved neck cutout clean)
  const shoulderSpan = w * 0.35;
  const shoulderCreaseGeo = new THREE.CylinderGeometry(
    0.007,
    0.007,
    shoulderSpan,
    8
  );
  shoulderCreaseGeo.rotateZ(Math.PI / 2);

  const leftShoulder = new THREE.Mesh(shoulderCreaseGeo, creaseMat);
  leftShoulder.position.x = -(w / 2 - shoulderSpan / 2);
  hingeGroup.add(leftShoulder);

  const rightShoulder = new THREE.Mesh(shoulderCreaseGeo, creaseMat);
  rightShoulder.position.x = w / 2 - shoulderSpan / 2;
  hingeGroup.add(rightShoulder);

  const panelGeo = getSharedDieCutPanelGeo(w, slantLen).clone();

  const chestGoal = spec.chestFacesGoal ?? true;
  const plusZMat = chestGoal ? backNumberMat : frontChestMat;
  const minusZMat = chestGoal ? frontChestMat : backNumberMat;

  // Rear-side (+Z) leg pivot: swings bottom edge out to +Z, outward normal faces +Z
  const frontPivot = new THREE.Group();
  frontPivot.rotation.set(-restAlpha, 0, 0);
  hingeGroup.add(frontPivot);

  const frontPanel = new THREE.Mesh(panelGeo, [
    plusZMat,
    innerPaperMat,
    cutEdgeMat,
  ]);
  frontPanel.castShadow = true;
  frontPanel.receiveShadow = true;
  frontPivot.add(frontPanel);

  // Goal-side (-Z) leg pivot: YXZ order applies R_x(-alpha) first then R_y(PI) so leg swings to -Z!
  const backPivot = new THREE.Group();
  backPivot.rotation.order = 'YXZ';
  backPivot.rotation.set(-restAlpha, Math.PI, 0);
  hingeGroup.add(backPivot);

  const backPanel = new THREE.Mesh(panelGeo, [
    minusZMat,
    innerPaperMat,
    cutEdgeMat,
  ]);
  backPanel.castShadow = true;
  backPanel.receiveShadow = true;
  backPivot.add(backPanel);

  // Ultra-subtle cardstock bottom edge contact skids tucked cleanly inside rounded corners
  const lipGeo = new THREE.BoxGeometry(w - 0.24, 0.005, 0.012);
  const frontLip = new THREE.Mesh(lipGeo, lipMat);
  frontLip.position.set(0, 0.0025, restHalfD);
  wobbleGroup.add(frontLip);

  const backLip = new THREE.Mesh(lipGeo, lipMat);
  backLip.position.set(0, 0.0025, -restHalfD);
  wobbleGroup.add(backLip);

  // Contact shadow disc
  const shadowGeo = new THREE.PlaneGeometry(w * 1.35, restHalfD * 2.8);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.position.y = 0.002;
  root.add(contactShadow);

  // Selection / turn ring
  const ringGeo = new THREE.RingGeometry(0.5, 0.59, 40);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: spec.ringColorHex ?? 0x3b82f6,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const selectionRing = new THREE.Mesh(ringGeo, ringMat);
  selectionRing.position.y = 0.005;
  root.add(selectionRing);

  const setCompression = (
    compression: number,
    snapTilt = 0,
    snapLunge = 0
  ) => {
    const c = Math.max(0, Math.min(1, compression));
    const maxAlpha = (62 * Math.PI) / 180;
    const alpha = restAlpha + c * (maxAlpha - restAlpha);
    const crestY = Math.max(0.18, slantLen * Math.cos(alpha));
    const footZ = slantLen * Math.sin(alpha);

    wobbleGroup.position.z = -snapLunge;
    hingeGroup.position.y = crestY;
    hingeGroup.rotation.x = snapTilt;
    frontPivot.rotation.set(-alpha, 0, 0);
    backPivot.rotation.set(-alpha, Math.PI, 0);

    frontLip.position.z = footZ;
    backLip.position.z = -footZ;

    contactShadow.position.z = -snapLunge;
    contactShadow.scale.set(1 + c * 0.14, 1, 1 + c * 0.78);
  };

  return {
    root,
    wobbleGroup,
    hingeGroup,
    frontPivot,
    backPivot,
    frontLip,
    backLip,
    contactShadow,
    selectionRing,
    setCompression,
  };
}

export function createReboundBoardModel(
  shadowTex: THREE.CanvasTexture,
  anisotropy: number
): THREE.Group {
  const group = new THREE.Group();
  const w = BOARD_HALF_W * 2;
  const d = BOARD_HALF_D * 2;
  const h = 0.56;

  const tex = createReboundBoardTexture(anisotropy);
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.48,
    metalness: 0.06,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.55,
    metalness: 0.1,
  });

  const blockGeo = new THREE.BoxGeometry(w, h, d);
  const block = new THREE.Mesh(blockGeo, [
    capMat,
    capMat,
    capMat,
    capMat,
    faceMat,
    faceMat,
  ]);
  block.position.y = h / 2 + 0.03;
  block.castShadow = true;
  block.receiveShadow = true;
  group.add(block);

  const footGeo = new THREE.BoxGeometry(w + 0.06, 0.04, d + 0.08);
  const foot = new THREE.Mesh(footGeo, capMat);
  foot.position.y = 0.02;
  foot.castShadow = true;
  group.add(foot);

  const shadowGeo = new THREE.PlaneGeometry(w * 1.2, d * 2.2);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    })
  );
  shadow.position.y = 0.002;
  group.add(shadow);

  return group;
}

function buildGoalBlockerShape(p: GoalBlockerPanel): THREE.Shape {
  const shape = new THREE.Shape();
  const { minX, maxX, minY, maxY } = p;

  if (p.shape === 'corners' && p.openCorners && p.openCorners.length > 0) {
    const open = new Set(p.openCorners);
    const rx = GOAL_BLOCKER_CORNER_RX;
    const ry = GOAL_BLOCKER_CORNER_RY;
    const segs = 20;

    const hasBL = open.has('bl');
    const hasBR = open.has('br');
    const hasTR = open.has('tr');
    const hasTL = open.has('tl');

    // Trace strictly CCW around the solid board perimeter
    shape.moveTo(hasBL ? minX + rx : minX, minY);
    shape.lineTo(hasBR ? maxX - rx : maxX, minY);

    if (hasBR) {
      for (let k = 1; k <= segs; k++) {
        const a = Math.PI - (k / segs) * (Math.PI / 2);
        shape.lineTo(maxX + rx * Math.cos(a), minY + ry * Math.sin(a));
      }
    }

    shape.lineTo(maxX, hasTR ? maxY - ry : maxY);

    if (hasTR) {
      for (let k = 1; k <= segs; k++) {
        const a = -Math.PI / 2 - (k / segs) * (Math.PI / 2);
        shape.lineTo(maxX + rx * Math.cos(a), maxY + ry * Math.sin(a));
      }
    }

    shape.lineTo(hasTL ? minX + rx : minX, maxY);

    if (hasTL) {
      for (let k = 1; k <= segs; k++) {
        const a = -(k / segs) * (Math.PI / 2);
        shape.lineTo(minX + rx * Math.cos(a), maxY + ry * Math.sin(a));
      }
    }

    shape.lineTo(minX, hasBL ? minY + ry : minY);

    if (hasBL) {
      for (let k = 1; k <= segs; k++) {
        const a = Math.PI / 2 - (k / segs) * (Math.PI / 2);
        shape.lineTo(minX + rx * Math.cos(a), minY + ry * Math.sin(a));
      }
    }

    shape.closePath();
    return shape;
  }

  if (p.shape === 'upper_open') {
    const earW = 0.24;
    const flatY = 0.55;
    const earY = 0.76;
    shape.moveTo(minX, minY);
    shape.lineTo(maxX, minY);
    shape.lineTo(maxX, earY);
    shape.quadraticCurveTo(maxX, flatY, maxX - earW, flatY);
    shape.lineTo(minX + earW, flatY);
    shape.quadraticCurveTo(minX, flatY, minX, earY);
    shape.closePath();
    return shape;
  }

  if (p.shape === 'lower_open') {
    const earW = 0.24;
    const flatY = 0.62;
    const earY = 0.44;
    shape.moveTo(minX, earY);
    shape.quadraticCurveTo(minX, flatY, minX + earW, flatY);
    shape.lineTo(maxX - earW, flatY);
    shape.quadraticCurveTo(maxX, flatY, maxX, earY);
    shape.lineTo(maxX, maxY);
    shape.lineTo(minX, maxY);
    shape.closePath();
    return shape;
  }

  shape.moveTo(minX, minY);
  shape.lineTo(maxX, minY);
  shape.lineTo(maxX, maxY);
  shape.lineTo(minX, maxY);
  shape.closePath();
  return shape;
}

export function createGoalBlockerGroup(
  panels: GoalBlockerPanel[],
  anisotropy: number
): THREE.Group {
  const group = new THREE.Group();
  if (panels.length === 0) return group;

  const goldRimMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37,
    roughness: 0.34,
    metalness: 0.55,
  });

  panels.forEach((p) => {
    const tex = createGoalBlockerBoardTexture(p, anisotropy);
    const faceMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.72,
      metalness: 0.08,
    });

    const shape = buildGoalBlockerShape(p);
    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.044,
      bevelEnabled: false,
      curveSegments: 20,
    });
    geo.translate(0, 0, -0.022);

    // Map planar UVs [0..1] across panel's [minX, maxX] x [minY, maxY]
    const posAttr = geo.attributes.position;
    const uvAttr = geo.attributes.uv;
    const spanX = Math.max(0.1, p.maxX - p.minX);
    const spanY = Math.max(0.1, p.maxY - p.minY);
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      uvAttr.setXY(i, (vx - p.minX) / spanX, (vy - p.minY) / spanY);
    }
    uvAttr.needsUpdate = true;

    const mesh = new THREE.Mesh(geo, [faceMat, goldRimMat]);
    mesh.position.set(0, 0, 0.018);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  return group;
}

export function createSideRailsGroup(): THREE.Group {
  const group = new THREE.Group();
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.45,
    metalness: 0.05,
  });

  const railLen = PITCH_LENGTH + 0.24;
  const railGeo = new THREE.BoxGeometry(0.16, 0.24, railLen);
  const trimGeo = new THREE.BoxGeometry(0.18, 0.06, railLen);

  [-PITCH_WIDTH / 2 - 0.08, PITCH_WIDTH / 2 + 0.08].forEach((xPos) => {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(xPos, 0.12, 0);
    rail.castShadow = true;
    rail.receiveShadow = true;
    group.add(rail);

    const trim = new THREE.Mesh(trimGeo, trimMat);
    trim.position.set(xPos, 0.25, 0);
    group.add(trim);
  });

  return group;
}

export interface GoalRig {
  group: THREE.Group;
  netGroup: THREE.Group;
}

export function createGoalModel(anisotropy: number): GoalRig {
  const group = new THREE.Group();
  const netGroup = new THREE.Group();
  group.add(netGroup);

  const halfW = GOAL_WIDTH / 2;
  const d = GOAL_DEPTH;
  const h = GOAL_HEIGHT;
  const r = POST_RADIUS;

  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.28,
    metalness: 0.06,
  });
  const jointMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.35,
    metalness: 0.08,
  });

  const postGeo = new THREE.CylinderGeometry(r, r, h, 16);
  const leftPost = new THREE.Mesh(postGeo, frameMat);
  leftPost.position.set(-halfW, h / 2, 0);
  leftPost.castShadow = true;
  leftPost.receiveShadow = true;
  group.add(leftPost);

  const rightPost = new THREE.Mesh(postGeo, frameMat);
  rightPost.position.set(halfW, h / 2, 0);
  rightPost.castShadow = true;
  rightPost.receiveShadow = true;
  group.add(rightPost);

  const crossbarGeo = new THREE.CylinderGeometry(r, r, GOAL_WIDTH, 16);
  crossbarGeo.rotateZ(Math.PI / 2);
  const crossbar = new THREE.Mesh(crossbarGeo, frameMat);
  crossbar.position.set(0, h, 0);
  crossbar.castShadow = true;
  crossbar.receiveShadow = true;
  group.add(crossbar);

  const elbowGeo = new THREE.SphereGeometry(r * 1.06, 14, 14);
  [-halfW, halfW].forEach((px) => {
    const elbow = new THREE.Mesh(elbowGeo, jointMat);
    elbow.position.set(px, h, 0);
    elbow.castShadow = true;
    group.add(elbow);
  });

  const topDepth = d * 0.62;
  const barR = r * 0.68;
  const sideTopGeo = new THREE.CylinderGeometry(barR, barR, topDepth, 12);
  sideTopGeo.rotateX(Math.PI / 2);

  const backDropLen = Math.hypot(d - topDepth, h);
  const backDropAngle = Math.atan2(d - topDepth, h);
  const backDropGeo = new THREE.CylinderGeometry(barR, barR, backDropLen, 12);

  const sideGroundGeo = new THREE.CylinderGeometry(barR, barR, d, 12);
  sideGroundGeo.rotateX(Math.PI / 2);

  [-halfW, halfW].forEach((px) => {
    const topArm = new THREE.Mesh(sideTopGeo, frameMat);
    topArm.position.set(px, h, topDepth / 2);
    topArm.castShadow = true;
    group.add(topArm);

    const rearJoint = new THREE.Mesh(
      new THREE.SphereGeometry(barR * 1.1, 10, 10),
      jointMat
    );
    rearJoint.position.set(px, h, topDepth);
    group.add(rearJoint);

    const stanchion = new THREE.Mesh(backDropGeo, frameMat);
    stanchion.position.set(px, h / 2, (topDepth + d) / 2);
    stanchion.rotation.x = -backDropAngle;
    stanchion.castShadow = true;
    group.add(stanchion);

    const groundArm = new THREE.Mesh(sideGroundGeo, frameMat);
    groundArm.position.set(px, barR, d / 2);
    groundArm.castShadow = true;
    group.add(groundArm);
  });

  const rearTopBar = new THREE.Mesh(
    new THREE.CylinderGeometry(barR, barR, GOAL_WIDTH, 12).rotateZ(Math.PI / 2),
    frameMat
  );
  rearTopBar.position.set(0, h, topDepth);
  rearTopBar.castShadow = true;
  group.add(rearTopBar);

  const rearGroundBar = new THREE.Mesh(
    new THREE.CylinderGeometry(barR, barR, GOAL_WIDTH, 12).rotateZ(Math.PI / 2),
    frameMat
  );
  rearGroundBar.position.set(0, barR, d);
  rearGroundBar.castShadow = true;
  group.add(rearGroundBar);

  const netTex = createNetTexture(anisotropy);
  const netMat = new THREE.MeshStandardMaterial({
    map: netTex,
    transparent: true,
    alphaTest: 0.15,
    roughness: 0.72,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  const backNetGeo = new THREE.PlaneGeometry(GOAL_WIDTH, backDropLen);
  const backNet = new THREE.Mesh(backNetGeo, netMat);
  backNet.position.set(0, h / 2, (topDepth + d) / 2);
  backNet.rotation.x = -backDropAngle;
  netGroup.add(backNet);

  const roofNetGeo = new THREE.PlaneGeometry(GOAL_WIDTH, topDepth);
  roofNetGeo.rotateX(Math.PI / 2);
  const roofNet = new THREE.Mesh(roofNetGeo, netMat);
  roofNet.position.set(0, h, topDepth / 2);
  netGroup.add(roofNet);

  const buildSideNet = (xPos: number) => {
    const geom = new THREE.BufferGeometry();
    const vertices = new Float32Array([
      xPos, 0, 0,
      xPos, h, 0,
      xPos, h, topDepth,
      xPos, 0, d,
    ]);
    const uvs = new Float32Array([0, 0, 0, 1, 0.65, 1, 1, 0]);
    geom.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
    geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geom.setIndex([0, 1, 2, 0, 2, 3]);
    geom.computeVertexNormals();
    netGroup.add(new THREE.Mesh(geom, netMat));
  };

  buildSideNet(-halfW);
  buildSideNet(halfW);

  return { group, netGroup };
}

export function createSoccerBallMesh(
  ballTex: THREE.CanvasTexture,
  shadowTex: THREE.CanvasTexture
): { root: THREE.Group; sphere: THREE.Mesh; shadow: THREE.Mesh } {
  const root = new THREE.Group();

  const geo = new THREE.SphereGeometry(BALL_RADIUS, 28, 20);
  const mat = new THREE.MeshStandardMaterial({
    map: ballTex,
    roughness: 0.4,
    metalness: 0.05,
  });
  const sphere = new THREE.Mesh(geo, mat);
  sphere.position.y = BALL_RADIUS;
  sphere.castShadow = true;
  sphere.receiveShadow = true;
  root.add(sphere);

  const shadowGeo = new THREE.PlaneGeometry(
    BALL_RADIUS * 2.6,
    BALL_RADIUS * 2.6
  );
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.54,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.003;
  root.add(shadow);

  return { root, sphere, shadow };
}

export interface PaperStadiumRig {
  group: THREE.Group;
  spectatorsMesh: THREE.InstancedMesh;
  spectatorBaseTransforms: Array<{
    x: number;
    y: number;
    z: number;
    rotY: number;
    scale: number;
    phase: number;
  }>;
  setFloodlights: (
    intensity: number,
    colorHex: number,
    emissiveIntensity: number
  ) => void;
  updateCelebration: (elapsed: number, exciteAmount: number) => void;
  updateWindFlags: (elapsed: number, wind: WindState) => void;
}

/**
 * Builds an enclosed 4-sided paper-craft miniature stadium surrounding the tabletop pitch:
 * - Tiered cardboard bleachers on all 4 sides + enclosed corner wedges
 * - Printed pitch-side paper ad boards
 * - 4 corner folded paper floodlight towers
 * - Instanced folded-V paper spectator cards cheering in the stands
 */
export function createPaperStadium(anisotropy: number): PaperStadiumRig {
  const group = new THREE.Group();
  const standTex = createStadiumStandTexture(anisotropy);
  const cardboardMat = new THREE.MeshStandardMaterial({
    map: standTex,
    roughness: 0.88,
    metalness: 0.0,
  });
  const stepRimMat = new THREE.MeshStandardMaterial({
    color: 0xd6cfc2,
    roughness: 0.85,
    metalness: 0.02,
  });
  const outerWallMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.72,
    metalness: 0.05,
  });
  const accentBlueMat = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    roughness: 0.6,
    metalness: 0.04,
  });

  const innerHalfX = MAT_WIDTH / 2 + 0.75; // ~7.7
  const innerHalfZ = MAT_LENGTH / 2 + 0.75; // ~10.8
  const numTiers = 3;
  const tierDepth = 1.15;
  const tierHeightStep = 0.72;

  const spectatorSlots: Array<{
    x: number;
    y: number;
    z: number;
    rotY: number;
    scale: number;
    phase: number;
  }> = [];

  // Helper to build a straight terraced paper stand along one side
  const buildSideGrandstand = (
    length: number,
    isZAxis: boolean,
    sign: 1 | -1
  ) => {
    for (let t = 0; t < numTiers; t++) {
      const th = (t + 1) * tierHeightStep;
      const offset = (t + 0.5) * tierDepth;

      const geo = isZAxis
        ? new THREE.BoxGeometry(tierDepth, th, length + t * tierDepth * 2)
        : new THREE.BoxGeometry(length + t * tierDepth * 2, th, tierDepth);

      const mesh = new THREE.Mesh(geo, t % 2 === 0 ? cardboardMat : stepRimMat);
      if (isZAxis) {
        mesh.position.set(sign * (innerHalfX + offset), th / 2, 0);
      } else {
        mesh.position.set(0, th / 2, sign * (innerHalfZ + offset));
      }
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);

      // Populate folded paper spectators along this tier
      const span = length + t * tierDepth * 1.4 - 0.8;
      const step = 0.72;
      const count = Math.floor(span / step);
      for (let i = 0; i < count; i++) {
        // Leave subtle aisle gaps
        if (i % 9 === 4) continue;
        const along = -span / 2 + (i + 0.5) * step + (Math.random() - 0.5) * 0.1;
        const sx = isZAxis ? sign * (innerHalfX + offset) : along;
        const sz = isZAxis ? along : sign * (innerHalfZ + offset);
        const rotY = isZAxis ? (sign > 0 ? -Math.PI / 2 : Math.PI / 2) : (sign > 0 ? 0 : Math.PI);
        spectatorSlots.push({
          x: sx,
          y: th,
          z: sz,
          rotY: rotY + (Math.random() - 0.5) * 0.16,
          scale: 0.9 + Math.random() * 0.22,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    // Exterior stadium paper fascia wall enclosing the stand backs
    const backOffset = numTiers * tierDepth + 0.16;
    const outerLen = length + numTiers * tierDepth * 2 + 0.3;
    const wallH = numTiers * tierHeightStep + 0.45;
    const wallGeo = isZAxis
      ? new THREE.BoxGeometry(0.28, wallH, outerLen)
      : new THREE.BoxGeometry(outerLen, wallH, 0.28);
    const wallMesh = new THREE.Mesh(wallGeo, outerWallMat);
    if (isZAxis) {
      wallMesh.position.set(sign * (innerHalfX + backOffset), wallH / 2, 0);
    } else {
      wallMesh.position.set(0, wallH / 2, sign * (innerHalfZ + backOffset));
    }
    wallMesh.castShadow = true;
    wallMesh.receiveShadow = true;
    group.add(wallMesh);
  };

  // All 4 sides (North -Z, South +Z, West -X, East +X)
  buildSideGrandstand(MAT_WIDTH + 1.4, false, -1);
  buildSideGrandstand(MAT_WIDTH + 1.4, false, 1);
  buildSideGrandstand(MAT_LENGTH + 1.4, true, -1);
  buildSideGrandstand(MAT_LENGTH + 1.4, true, 1);

  // Enclosed 4 Corner Paper Towers + Floodlight Pylons
  const cornerX = innerHalfX + numTiers * tierDepth * 0.68;
  const cornerZ = innerHalfZ + numTiers * tierDepth * 0.68;
  const towerGeo = new THREE.BoxGeometry(2.4, 3.1, 2.4);
  const lampHeadGeo = new THREE.BoxGeometry(1.1, 0.46, 0.26);
  const lampFaceMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.75,
    roughness: 0.25,
  });

  const floodLights: THREE.PointLight[] = [];

  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].forEach(([sx, sz]) => {
    const tower = new THREE.Mesh(towerGeo, outerWallMat);
    tower.position.set(sx * cornerX, 1.55, sz * cornerZ);
    tower.castShadow = true;
    tower.receiveShadow = true;
    group.add(tower);

    const roofTrim = new THREE.Mesh(
      new THREE.BoxGeometry(2.55, 0.16, 2.55),
      accentBlueMat
    );
    roofTrim.position.set(sx * cornerX, 3.14, sz * cornerZ);
    group.add(roofTrim);

    const mast = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 1.4, 0.24),
      stepRimMat
    );
    mast.position.set(sx * cornerX, 3.85, sz * cornerZ);
    group.add(mast);

    const head = new THREE.Mesh(lampHeadGeo, lampFaceMat);
    head.position.set(sx * (cornerX - 0.15), 4.55, sz * (cornerZ - 0.15));
    head.lookAt(0, 0, 0);
    group.add(head);

    const pLight = new THREE.PointLight(0xfef3c7, 0.25, 32, 1.25);
    pLight.position.set(sx * (cornerX - 0.45), 4.45, sz * (cornerZ - 0.45));
    pLight.castShadow = false;
    group.add(pLight);
    floodLights.push(pLight);
  });

  // 4 Miniature Pitch Corner Wind Flags (indicate live wind gust direction & speed)
  const flagPivots: Array<{
    swivel: THREE.Group;
    pennant: THREE.Mesh;
    phase: number;
  }> = [];
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.45,
    metalness: 0.08,
  });
  const flagSockMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.7,
  });
  const flagClothMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0x78350f,
    emissiveIntensity: 0.15,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const poleGeo = new THREE.CylinderGeometry(0.022, 0.024, 0.56, 8);
  const sockGeo = new THREE.CylinderGeometry(0.042, 0.05, 0.04, 10);
  const pennantShape = new THREE.Shape();
  pennantShape.moveTo(0, 0.09);
  pennantShape.lineTo(0.32, 0.02);
  pennantShape.lineTo(0, -0.09);
  pennantShape.closePath();
  const pennantGeo = new THREE.ShapeGeometry(pennantShape);
  // Rotate so length points along +Z and triangle stands vertically in Y
  pennantGeo.rotateY(-Math.PI / 2);

  [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].forEach(([sx, sz], idx) => {
    const cornerBase = new THREE.Group();
    cornerBase.position.set(
      sx * (PITCH_WIDTH / 2 - 0.03),
      MAT_TOP_Y,
      sz * (PITCH_LENGTH / 2 - 0.03)
    );

    const sock = new THREE.Mesh(sockGeo, flagSockMat);
    sock.position.y = 0.02;
    cornerBase.add(sock);

    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 0.28;
    pole.castShadow = true;
    cornerBase.add(pole);

    const swivel = new THREE.Group();
    swivel.position.y = 0.47;
    const pennant = new THREE.Mesh(pennantGeo, flagClothMat);
    pennant.castShadow = true;
    swivel.add(pennant);
    cornerBase.add(swivel);

    group.add(cornerBase);
    flagPivots.push({ swivel, pennant, phase: idx * 1.4 });
  });

  // Pitch-side Paper Ad Hoardings framing all 4 edges just outside the mat
  const adNorth = createAdBoardTexture('PAPER STRIKE CHAMPIONSHIP', '#1E3A8A', '#F59E0B', anisotropy);
  const adSouth = createAdBoardTexture('TABLETOP PAPER SOCCER', '#0F172A', '#3B82F6', anisotropy);
  const adSide = createAdBoardTexture('CARDSTOCK XI · MATCHDAY', '#991B1B', '#F8FAFC', anisotropy);

  const adMatN = new THREE.MeshStandardMaterial({ map: adNorth, roughness: 0.65 });
  const adMatS = new THREE.MeshStandardMaterial({ map: adSouth, roughness: 0.65 });
  const adMatSide = new THREE.MeshStandardMaterial({ map: adSide, roughness: 0.65 });

  const makeAdRow = (
    count: number,
    span: number,
    mat: THREE.MeshStandardMaterial,
    isZ: boolean,
    posConst: number,
    rotY: number
  ) => {
    const segW = span / count - 0.12;
    const geo = new THREE.BoxGeometry(segW, 0.56, 0.08);
    for (let i = 0; i < count; i++) {
      const along = -span / 2 + (i + 0.5) * (span / count);
      const board = new THREE.Mesh(geo, mat);
      board.position.set(
        isZ ? posConst : along,
        0.28,
        isZ ? along : posConst
      );
      board.rotation.y = rotY;
      board.castShadow = true;
      board.receiveShadow = true;
      group.add(board);
    }
  };

  makeAdRow(4, MAT_WIDTH + 0.6, adMatN, false, -innerHalfZ + 0.25, 0);
  makeAdRow(4, MAT_WIDTH + 0.6, adMatS, false, innerHalfZ - 0.25, Math.PI);
  makeAdRow(5, MAT_LENGTH + 0.4, adMatSide, true, -innerHalfX + 0.25, Math.PI / 2);
  makeAdRow(5, MAT_LENGTH + 0.4, adMatSide, true, innerHalfX - 0.25, -Math.PI / 2);

  // Single-draw-call InstancedMesh of mini folded paper spectators (inverted-V paper tent figures)
  const specShape = new THREE.Shape();
  specShape.moveTo(-0.2, 0);
  specShape.lineTo(-0.08, 0.46);
  specShape.lineTo(0.08, 0.46);
  specShape.lineTo(0.2, 0);
  specShape.closePath();

  const specGeo = new THREE.ExtrudeGeometry(specShape, {
    depth: 0.22,
    bevelEnabled: false,
  });
  specGeo.translate(0, 0, -0.11);

  const specMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.8,
    metalness: 0.02,
  });

  const spectatorsMesh = new THREE.InstancedMesh(
    specGeo,
    specMat,
    spectatorSlots.length
  );
  spectatorsMesh.castShadow = false;
  spectatorsMesh.receiveShadow = true;
  spectatorsMesh.frustumCulled = false;

  const teamPalette = [
    0x2563eb, 0xef4444, 0xf8fafc, 0xf59e0b, 0x10b981, 0x1e293b, 0x60a5fa, 0xfca5a5,
  ];
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  spectatorSlots.forEach((slot, idx) => {
    dummy.position.set(slot.x, slot.y, slot.z);
    dummy.rotation.set(0, slot.rotY, 0);
    dummy.scale.setScalar(slot.scale);
    dummy.updateMatrix();
    spectatorsMesh.setMatrixAt(idx, dummy.matrix);
    col.setHex(teamPalette[idx % teamPalette.length]);
    spectatorsMesh.setColorAt(idx, col);
  });
  spectatorsMesh.instanceMatrix.needsUpdate = true;
  if (spectatorsMesh.instanceColor) spectatorsMesh.instanceColor.needsUpdate = true;
  spectatorsMesh.computeBoundingSphere();
  group.add(spectatorsMesh);

  const updateCelebration = (elapsed: number, exciteAmount: number) => {
    if (exciteAmount < 0.01) return;
    for (let i = 0; i < spectatorSlots.length; i++) {
      const slot = spectatorSlots[i];
      const hop =
        Math.max(0, Math.sin(elapsed * 9.5 + slot.phase)) * 0.22 * exciteAmount;
      dummy.position.set(slot.x, slot.y + hop, slot.z);
      dummy.rotation.set(0, slot.rotY, 0);
      dummy.scale.setScalar(slot.scale);
      dummy.updateMatrix();
      spectatorsMesh.setMatrixAt(i, dummy.matrix);
    }
    spectatorsMesh.instanceMatrix.needsUpdate = true;
  };

  const setFloodlights = (
    intensity: number,
    colorHex: number,
    emissiveIntensity: number
  ) => {
    lampFaceMat.emissive.setHex(colorHex);
    lampFaceMat.emissiveIntensity = emissiveIntensity;
    for (let i = 0; i < floodLights.length; i++) {
      floodLights[i].color.setHex(colorHex);
      floodLights[i].intensity = intensity;
    }
  };

  const updateWindFlags = (elapsed: number, wind: WindState) => {
    const mag = Math.hypot(wind.x, wind.z);
    const hasWind = mag > 0.12;
    const baseRot = hasWind ? Math.atan2(wind.x, wind.z) : 0;
    const flutterAmp = hasWind ? Math.min(0.26, 0.05 + mag * 0.035) : 0.025;
    const flutterFreq = hasWind ? 5.5 + mag * 2.2 : 1.8;
    const droop = hasWind ? Math.max(0, 0.22 - mag * 0.04) : 0.48;

    for (let i = 0; i < flagPivots.length; i++) {
      const fp = flagPivots[i];
      fp.swivel.rotation.y =
        baseRot + Math.sin(elapsed * flutterFreq + fp.phase) * flutterAmp;
      fp.pennant.rotation.x =
        droop + Math.cos(elapsed * (flutterFreq * 0.7) + fp.phase) * (flutterAmp * 0.45);
    }
  };

  return {
    group,
    spectatorsMesh,
    spectatorBaseTransforms: spectatorSlots,
    setFloodlights,
    updateCelebration,
    updateWindFlags,
  };
}

export interface GoalTargetRig {
  group: THREE.Group;
  outerRing: THREE.Mesh;
  innerDisc: THREE.Mesh;
  targetId: string;
  setHit: (hit: boolean) => void;
}

export function createGoalTargetMesh(target: GoalTargetDef): GoalTargetRig {
  const group = new THREE.Group();
  group.position.set(target.x, MAT_TOP_Y + target.y, TARGET_GOAL_Z - 0.1);

  const ringGeo = new THREE.TorusGeometry(target.radius, 0.032, 12, 28);
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.55,
  });
  const outerRing = new THREE.Mesh(ringGeo, ringMat);
  group.add(outerRing);

  const innerGeo = new THREE.CircleGeometry(target.radius * 0.88, 24);
  const innerMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const innerDisc = new THREE.Mesh(innerGeo, innerMat);
  group.add(innerDisc);

  const bullGeo = new THREE.CircleGeometry(target.radius * 0.34, 18);
  const bullMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const bull = new THREE.Mesh(bullGeo, bullMat);
  bull.position.z = 0.004;
  group.add(bull);

  const setHit = (hit: boolean) => {
    if (hit) {
      ringMat.color.setHex(0x34d399);
      ringMat.emissive.setHex(0x10b981);
      ringMat.emissiveIntensity = 0.9;
      innerMat.color.setHex(0x34d399);
      innerMat.opacity = 0.52;
      group.scale.setScalar(1.16);
    } else {
      ringMat.color.setHex(0xfbbf24);
      ringMat.emissive.setHex(0xd97706);
      ringMat.emissiveIntensity = 0.45;
      innerMat.color.setHex(0x38bdf8);
      innerMat.opacity = 0.28;
      group.scale.setScalar(1.0);
    }
  };

  return { group, outerRing, innerDisc, targetId: target.id, setHit };
}
