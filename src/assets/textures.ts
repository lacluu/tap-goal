import * as THREE from 'three';
import { PITCH_THEMES } from '../catalog/items';
import {
  BallVersionDef,
  GOAL_BLOCKER_CORNER_RX,
  GOAL_BLOCKER_CORNER_RY,
  GoalBlockerPanel,
  JerseyPattern,
  MAT_BORDER_X,
  MAT_BORDER_Z,
  MAT_LENGTH,
  MAT_WIDTH,
  PITCH_LENGTH,
  PITCH_WIDTH,
  PitchThemeDef,
} from '../types/game';

function configureColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createCarpetTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#C8C3B9';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 16000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const shade = 176 + Math.floor(Math.random() * 44);
    ctx.fillStyle = `rgba(${shade}, ${shade - 4}, ${shade - 9}, 0.36)`;
    ctx.fillRect(x, y, 2, 2);
  }

  ctx.strokeStyle = 'rgba(128, 122, 114, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 6) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const tex = configureColorTexture(canvas, anisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 14);
  return tex;
}

export function createPitchMatTexture(
  anisotropy: number,
  theme: PitchThemeDef = PITCH_THEMES[0]
): THREE.CanvasTexture {
  const w = 1536;
  const h = 2304;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const borderGrad = ctx.createLinearGradient(0, 0, w, h);
  borderGrad.addColorStop(0, theme.borderStart);
  borderGrad.addColorStop(0.5, theme.borderMid);
  borderGrad.addColorStop(1, theme.borderEnd);
  ctx.fillStyle = borderGrad;
  ctx.fillRect(0, 0, w, h);

  const pxPerUnitX = w / MAT_WIDTH;
  const pxPerUnitZ = h / MAT_LENGTH;

  const pitchLeft = MAT_BORDER_X * pxPerUnitX;
  const pitchTop = MAT_BORDER_Z * pxPerUnitZ;
  const pitchW = PITCH_WIDTH * pxPerUnitX;
  const pitchH = PITCH_LENGTH * pxPerUnitZ;

  const apron = 14;
  ctx.save();
  ctx.beginPath();
  ctx.rect(
    pitchLeft - apron,
    pitchTop - apron,
    pitchW + apron * 2,
    pitchH + apron * 2
  );
  ctx.clip();

  const numStripes = 10;
  const stripeH = (pitchH + apron * 2) / numStripes;
  for (let i = 0; i < numStripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? theme.stripeDark : theme.stripeLight;
    ctx.fillRect(
      pitchLeft - apron,
      pitchTop - apron + i * stripeH,
      pitchW + apron * 2,
      stripeH + 1
    );
  }

  for (let i = 0; i < 12000; i++) {
    const gx = pitchLeft - apron + Math.random() * (pitchW + apron * 2);
    const gy = pitchTop - apron + Math.random() * (pitchH + apron * 2);
    ctx.fillStyle =
      Math.random() > 0.5
        ? 'rgba(255, 255, 255, 0.025)'
        : 'rgba(0, 20, 8, 0.035)';
    ctx.fillRect(gx, gy, 2, 2);
  }
  ctx.restore();

  ctx.strokeStyle = theme.lineColor;
  ctx.fillStyle = theme.lineColor;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeRect(pitchLeft, pitchTop, pitchW, pitchH);

  const midX = pitchLeft + pitchW / 2;
  const midY = pitchTop + pitchH / 2;
  ctx.beginPath();
  ctx.moveTo(pitchLeft, midY);
  ctx.lineTo(pitchLeft + pitchW, midY);
  ctx.stroke();

  const centerR = 3.85 * pxPerUnitX;
  ctx.beginPath();
  ctx.arc(midX, midY, centerR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(midX, midY, 14, 0, Math.PI * 2);
  ctx.fill();

  const penW = 12.2 * pxPerUnitX;
  const penH = 5.4 * pxPerUnitZ;
  const sixW = 6.6 * pxPerUnitX;
  const sixH = 2.15 * pxPerUnitZ;
  const penSpotDist = 3.7 * pxPerUnitZ;
  const arcR = 2.55 * pxPerUnitX;

  ctx.strokeRect(midX - penW / 2, pitchTop, penW, penH);
  ctx.strokeRect(midX - sixW / 2, pitchTop, sixW, sixH);
  ctx.beginPath();
  ctx.arc(midX, pitchTop + penSpotDist, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(midX, pitchTop + penSpotDist, arcR, 0.22 * Math.PI, 0.78 * Math.PI);
  ctx.stroke();

  ctx.strokeRect(midX - penW / 2, pitchTop + pitchH - penH, penW, penH);
  ctx.strokeRect(midX - sixW / 2, pitchTop + pitchH - sixH, sixW, sixH);
  ctx.beginPath();
  ctx.arc(midX, pitchTop + pitchH - penSpotDist, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(
    midX,
    pitchTop + pitchH - penSpotDist,
    arcR,
    1.22 * Math.PI,
    1.78 * Math.PI
  );
  ctx.stroke();

  const cornerR = 46;
  const corners: [number, number, number, number][] = [
    [pitchLeft, pitchTop, 0, Math.PI * 0.5],
    [pitchLeft + pitchW, pitchTop, Math.PI * 0.5, Math.PI],
    [pitchLeft + pitchW, pitchTop + pitchH, Math.PI, Math.PI * 1.5],
    [pitchLeft, pitchTop + pitchH, Math.PI * 1.5, Math.PI * 2],
  ];
  corners.forEach(([cx, cy, a0, a1]) => {
    ctx.beginPath();
    ctx.arc(cx, cy, cornerR, a0, a1);
    ctx.stroke();
  });

  const drawBorderPrint = (yCenter: number, flip: boolean) => {
    ctx.save();
    ctx.translate(w / 2, yCenter);
    if (flip) ctx.rotate(Math.PI);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.fillRect(-520, -24, 48, 48);
    ctx.fillStyle = theme.badgeColor;
    ctx.fillRect(-512, -16, 14, 14);
    ctx.fillRect(-492, -16, 14, 14);
    ctx.fillRect(-512, 4, 14, 14);
    ctx.fillRect(-492, 4, 14, 8);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.font = '800 22px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('PAPER STRIKE 3D', -454, -2);
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.fillText('TABLETOP CHAMPIONSHIP EDITION', -454, 18);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.font = '700 16px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('PLACE · ANGLE · STRIKE', 518, 6);

    ctx.restore();
  };

  drawBorderPrint(pitchTop * 0.44, true);
  drawBorderPrint(h - pitchTop * 0.44, false);

  return configureColorTexture(canvas, anisotropy);
}

export interface JerseyCardTextureOptions {
  primaryColor: string;
  secondaryColor: string;
  accentColor?: string;
  textColor?: string;
  number: number;
  name: string;
  badgeText: string;
  pattern?: JerseyPattern;
  isFront: boolean;
}

function drawJerseyPatternOverlay(
  ctx: CanvasRenderingContext2D,
  size: number,
  opts: JerseyCardTextureOptions
) {
  const accent = opts.accentColor ?? '#FFFFFF';
  const pattern = opts.pattern ?? 'classic';

  ctx.save();
  if (pattern === 'stripes') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    for (let x = 24; x < size - 24; x += 68) {
      ctx.fillRect(x, 0, 30, size);
    }
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(0, 0, 26, size);
    ctx.fillRect(size - 26, 0, 26, size);
  } else if (pattern === 'sash') {
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.22;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.66);
    ctx.lineTo(size, size * 0.16);
    ctx.lineTo(size, size * 0.34);
    ctx.lineTo(0, size * 0.84);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'chevron') {
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.24;
    ctx.beginPath();
    ctx.moveTo(0, size * 0.35);
    ctx.lineTo(size / 2, size * 0.56);
    ctx.lineTo(size, size * 0.35);
    ctx.lineTo(size, size * 0.48);
    ctx.lineTo(size / 2, size * 0.69);
    ctx.lineTo(0, size * 0.48);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'hoops') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    for (let y = 70; y < size - 40; y += 92) {
      ctx.fillRect(0, y, size, 42);
    }
  } else if (pattern === 'collar_accent') {
    // Clean tabletop starter-kit shoulder pattern & subtle diagonal micro-weave
    ctx.fillStyle = 'rgba(15, 23, 42, 0.055)';
    for (let x = -size; x < size * 1.5; x += 28) {
      ctx.fillRect(x, 0, 6, size);
    }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
    ctx.fillRect(0, 0, 44, size * 0.26);
    ctx.fillRect(size - 44, 0, 44, size * 0.26);
  } else {
    // Classic side panels & subtle weave
    ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let x = 20; x < size - 20; x += 48) {
      ctx.fillRect(x, 0, 22, size);
    }
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(0, size * 0.28, 22, size * 0.64);
    ctx.fillRect(size - 22, size * 0.28, 22, size * 0.64);
  }
  ctx.restore();
}

function drawCardCanvasBase(
  ctx: CanvasRenderingContext2D,
  size: number,
  opts: JerseyCardTextureOptions
) {
  // Base jersey gradient fills entire UV bounds; 3D extruded rim reveals crisp paper border
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, opts.primaryColor);
  grad.addColorStop(1, opts.secondaryColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  drawJerseyPatternOverlay(ctx, size, opts);

  // Subtle paper stock fiber noise
  ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
  for (let i = 0; i < 900; i++) {
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  // Die-cut curved collar trim following the 3D top collar notch
  const collarTrim = opts.accentColor ?? '#FFFFFF';
  ctx.strokeStyle = collarTrim;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(size * 0.34, 4);
  ctx.quadraticCurveTo(size * 0.5, 44, size * 0.66, 4);
  ctx.stroke();

  // Crisp cardstock inner hem seam line (respects rounded bottom corners)
  ctx.strokeStyle = opts.textColor ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(14, 14);
  ctx.lineTo(size - 14, 14);
  ctx.lineTo(size - 14, size - 54);
  ctx.quadraticCurveTo(size - 14, size - 14, size - 54, size - 14);
  ctx.lineTo(54, size - 14);
  ctx.quadraticCurveTo(14, size - 14, 14, size - 54);
  ctx.closePath();
  ctx.stroke();

  // Subtle crease fold shadow near very top edge
  const foldGrad = ctx.createLinearGradient(0, 0, 0, 22);
  foldGrad.addColorStop(0, 'rgba(0, 0, 0, 0.18)');
  foldGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = foldGrad;
  ctx.fillRect(0, 0, size, 22);
}

/**
 * Front chest panel of the folded paper card (collar trim, crest, maker mark, center chest number).
 */
export function createJerseyFrontTexture(
  opts: Omit<JerseyCardTextureOptions, 'isFront'>,
  anisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const fullOpts: JerseyCardTextureOptions = { ...opts, isFront: true };

  drawCardCanvasBase(ctx, size, fullOpts);

  const ink = opts.textColor ?? '#FFFFFF';
  const mutedInk = opts.textColor ? 'rgba(30, 41, 59, 0.72)' : 'rgba(255, 255, 255, 0.78)';

  // Kit maker geometric mark (left chest)
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.moveTo(68, 126);
  ctx.lineTo(108, 100);
  ctx.lineTo(122, 114);
  ctx.lineTo(90, 136);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(68, 142, 44, 7);

  // Club shield crest (right chest)
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(size - 124, 92);
  ctx.lineTo(size - 66, 92);
  ctx.lineTo(size - 66, 132);
  ctx.quadraticCurveTo(size - 95, 160, size - 124, 132);
  ctx.closePath();
  ctx.fill();
  if (opts.textColor) ctx.stroke();

  ctx.fillStyle = opts.textColor ? opts.accentColor ?? '#1E293B' : opts.primaryColor;
  ctx.beginPath();
  ctx.moveTo(size - 116, 100);
  ctx.lineTo(size - 74, 100);
  ctx.lineTo(size - 74, 128);
  ctx.quadraticCurveTo(size - 95, 150, size - 116, 128);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 18px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(opts.badgeText, size - 95, 120);

  // Authentic real-life front kit squad number in the center chest
  ctx.fillStyle = ink;
  ctx.font = '800 124px "Barlow Condensed", sans-serif';
  ctx.fillText(String(opts.number), size / 2, 248);

  // Subtle front hem authentic tabletop label
  ctx.fillStyle = mutedInk;
  ctx.font = '800 26px "Barlow Condensed", sans-serif';
  ctx.fillText('PAPER STRIKE', size / 2, 368);

  ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    opts.badgeText === 'GK' ? 'GOALKEEPER KIT' : opts.badgeText === 'DF' ? 'DEFENSE XI' : 'MATCH EDITION',
    size / 2,
    398
  );

  // Small woven authenticity tag near bottom right corner
  ctx.fillStyle = opts.textColor ? '#1E293B' : 'rgba(0, 0, 0, 0.52)';
  ctx.fillRect(size - 122, size - 58, 76, 22);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillText('PRO-CARD', size - 84, size - 47);

  return configureColorTexture(canvas, anisotropy);
}

/**
 * Back panel of the folded paper card (uppercase player name, giant bold squad number, hem mark).
 */
export function createJerseyBackTexture(
  opts: Omit<JerseyCardTextureOptions, 'isFront'>,
  anisotropy: number
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const fullOpts: JerseyCardTextureOptions = { ...opts, isFront: false };

  drawCardCanvasBase(ctx, size, fullOpts);

  const ink = opts.textColor ?? '#FFFFFF';
  const mutedInk = opts.textColor ? 'rgba(30, 41, 59, 0.72)' : 'rgba(255, 255, 255, 0.8)';

  // Shoulder yoke seam line
  ctx.strokeStyle = opts.textColor ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(28, 102);
  ctx.lineTo(size - 28, 102);
  ctx.stroke();

  // Player Surname across upper back (scales neatly if long)
  const displayName = opts.name.toUpperCase();
  const fontSize = displayName.length > 9 ? 40 : 48;
  ctx.fillStyle = ink;
  ctx.font = `800 ${fontSize}px "Barlow Condensed", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(displayName, size / 2, 146);

  // Giant Bold Jersey Number
  ctx.fillStyle = ink;
  ctx.font = '800 228px "Barlow Condensed", sans-serif';
  ctx.fillText(String(opts.number), size / 2, 308);
  ctx.strokeStyle = opts.textColor ? 'rgba(255,255,255,0.2)' : 'rgba(0, 0, 0, 0.18)';
  ctx.lineWidth = 4;
  ctx.strokeText(String(opts.number), size / 2, 308);

  // Bottom hem print
  ctx.fillStyle = mutedInk;
  ctx.font = '800 24px "Barlow Condensed", sans-serif';
  ctx.fillText('PAPER STRIKE', size / 2, size - 48);

  return configureColorTexture(canvas, anisotropy);
}

export function createReboundBoardTexture(
  anisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#D97706';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#F59E0B';
  for (let x = -h; x < w + h; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + 32, h);
    ctx.lineTo(x + 32 + h * 0.4, 0);
    ctx.lineTo(x + h * 0.4, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#FEF3C7';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  return configureColorTexture(canvas, anisotropy);
}

export function createGoalBlockerBoardTexture(
  panel: GoalBlockerPanel,
  anisotropy: number
): THREE.CanvasTexture {
  const w = 1024;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const spanX = Math.max(0.1, panel.maxX - panel.minX);
  const spanY = Math.max(0.1, panel.maxY - panel.minY);
  const toPxX = (x: number) => ((x - panel.minX) / spanX) * w;
  const toPxY = (y: number) => h - ((y - panel.minY) / spanY) * h;

  // Matte dark charcoal-slate board background
  ctx.fillStyle = '#2B323C';
  ctx.fillRect(0, 0, w, h);

  // Subtle 45-degree darker diagonal stripes matching TAP GOAL reference
  ctx.fillStyle = '#222831';
  const stripeW = 36;
  for (let x = -h; x < w + h; x += stripeW * 2) {
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + stripeW, h);
    ctx.lineTo(x + stripeW + h, 0);
    ctx.lineTo(x + h, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Fine matte cardstock micro-grain
  ctx.fillStyle = 'rgba(255, 255, 255, 0.015)';
  for (let i = 0; i < 1600; i++) {
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  // Metallic gold frame gradient
  const goldGrad = ctx.createLinearGradient(0, 0, w, h);
  goldGrad.addColorStop(0, '#E7C562');
  goldGrad.addColorStop(0.5, '#D4AF37');
  goldGrad.addColorStop(1, '#F1D47A');

  const drawGoldStroke = (lw: number) => {
    ctx.strokeStyle = '#7C5D12';
    ctx.lineWidth = lw + 5;
    ctx.stroke();
    ctx.strokeStyle = goldGrad;
    ctx.lineWidth = lw;
    ctx.stroke();
  };

  // Outer gold perimeter border
  ctx.beginPath();
  ctx.rect(7, 7, w - 14, h - 14);
  drawGoldStroke(12);

  // Gold curved rims around active cutouts
  if (panel.shape === 'corners' && panel.openCorners) {
    const rxPx = (GOAL_BLOCKER_CORNER_RX / spanX) * w;
    const ryPx = (GOAL_BLOCKER_CORNER_RY / spanY) * h;
    panel.openCorners.forEach((corner) => {
      const cx = corner === 'tl' || corner === 'bl' ? 0 : w;
      const cy = corner === 'tl' || corner === 'tr' ? 0 : h;
      const a0 =
        corner === 'tl'
          ? 0
          : corner === 'tr'
          ? Math.PI * 0.5
          : corner === 'br'
          ? Math.PI
          : Math.PI * 1.5;
      const a1 = a0 + Math.PI * 0.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rxPx, ryPx, 0, a0, a1, false);
      drawGoldStroke(13);
    });
  } else if (panel.shape === 'upper_open') {
    const topY = toPxY(0.55);
    const edgeY = toPxY(0.76);
    const earW = (0.24 / spanX) * w;
    ctx.beginPath();
    ctx.moveTo(7, edgeY);
    ctx.quadraticCurveTo(7, topY, earW, topY);
    ctx.lineTo(w - earW, topY);
    ctx.quadraticCurveTo(w - 7, topY, w - 7, edgeY);
    drawGoldStroke(13);
  } else if (panel.shape === 'lower_open') {
    const botY = toPxY(0.62);
    const edgeY = toPxY(0.44);
    const earW = (0.24 / spanX) * w;
    ctx.beginPath();
    ctx.moveTo(7, edgeY);
    ctx.quadraticCurveTo(7, botY, earW, botY);
    ctx.lineTo(w - earW, botY);
    ctx.quadraticCurveTo(w - 7, botY, w - 7, edgeY);
    drawGoldStroke(13);
  }

  // Centered bold white "TAP GOAL" + gold underline bar inside solid zone
  const centerX = w / 2;
  const centerY =
    panel.shape === 'upper_open'
      ? h * 0.72
      : panel.shape === 'lower_open'
      ? h * 0.28
      : h * 0.48;
  const textScale = spanX < 2.2 ? 0.76 : 1;

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.scale(textScale, textScale);

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '800 54px "Plus Jakarta Sans", "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('T A P   G O A L', 0, -8);

  // Horizontal gold underline accent bar
  ctx.fillStyle = goldGrad;
  ctx.fillRect(-74, 24, 148, 6);
  ctx.restore();

  return configureColorTexture(canvas, anisotropy);
}

export function createBallVersionTexture(
  ball: BallVersionDef,
  anisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = ball.primaryHex;
  ctx.fillRect(0, 0, w, h);

  const spots = [
    [64, 64],
    [192, 64],
    [320, 64],
    [448, 64],
    [0, 128],
    [128, 128],
    [256, 128],
    [384, 128],
    [512, 128],
    [64, 192],
    [192, 192],
    [320, 192],
    [448, 192],
  ];

  if (ball.pattern === 'origami') {
    // Geometric cardstock crease lines & origami triangles
    ctx.strokeStyle = ball.secondaryHex;
    ctx.lineWidth = 3;
    for (let x = 0; x <= w; x += 64) {
      for (let y = 0; y <= h; y += 64) {
        ctx.fillStyle = (x + y) % 128 === 0 ? 'rgba(148, 163, 184, 0.22)' : 'rgba(226, 232, 240, 0.32)';
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 64, y);
        ctx.lineTo(x + 32, y + 64);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    return configureColorTexture(canvas, anisotropy);
  }

  if (ball.pattern === 'match_pro') {
    // Curved speed arcs
    ctx.lineWidth = 10;
    spots.forEach(([sx, sy], idx) => {
      ctx.strokeStyle = idx % 2 === 0 ? '#2563EB' : '#EF4444';
      ctx.beginPath();
      ctx.arc(sx, sy, 32, 0, Math.PI * 1.35);
      ctx.stroke();
    });
    return configureColorTexture(canvas, anisotropy);
  }

  if (ball.pattern === 'crimson') {
    ctx.strokeStyle = ball.secondaryHex;
    ctx.lineWidth = 4;
    spots.forEach(([sx, sy]) => {
      ctx.beginPath();
      ctx.arc(sx, sy, 24, 0, Math.PI * 2);
      ctx.stroke();
    });
    return configureColorTexture(canvas, anisotropy);
  }

  // Classic pentagons & Gold trophy stars
  const drawPentagon = (cx: number, cy: number, r: number) => {
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5 - Math.PI / 2;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = ball.secondaryHex;
    ctx.fill();
  };

  ctx.strokeStyle = ball.pattern === 'gold' ? 'rgba(17, 24, 39, 0.5)' : 'rgba(30, 36, 43, 0.36)';
  ctx.lineWidth = 3;

  spots.forEach(([sx, sy]) => {
    drawPentagon(sx, sy, 22);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + 64, sy + 64);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - 64, sy + 64);
    ctx.stroke();
  });

  return configureColorTexture(canvas, anisotropy);
}

export function createAdBoardTexture(
  label: string,
  bgColor: string,
  accentColor: string,
  anisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 96;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, w, 10);
  ctx.fillRect(0, h - 10, w, 10);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 36px "Barlow Condensed", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, w / 2, h / 2 + 2);

  return configureColorTexture(canvas, anisotropy);
}

export function createStadiumStandTexture(
  anisotropy: number
): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#EAE4D7';
  ctx.fillRect(0, 0, w, h);

  // Subtle folded cardboard ribs & paper texture
  ctx.strokeStyle = 'rgba(120, 113, 108, 0.25)';
  ctx.lineWidth = 2;
  for (let y = 0; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = 'rgba(120, 113, 108, 0.08)';
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }

  return configureColorTexture(canvas, anisotropy);
}

export function createNetTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.94)';
  ctx.lineWidth = 4;

  const step = 32;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const tex = configureColorTexture(canvas, anisotropy);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 3);
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    4,
    size / 2,
    size / 2,
    size / 2
  );
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}
