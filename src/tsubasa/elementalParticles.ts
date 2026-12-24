import { AuraParticleStyle, SkillEffectSpec } from './types';

export interface ElementalParticleSeed {
  angle: number;
  radius: number;
  speed: number;
  size: number;
  phase: number;
  edgeOffset: number;
}

export function createElementalParticleSeeds(count: number): ElementalParticleSeed[] {
  return Array.from({ length: count }, (_, i) => ({
    angle: (i / Math.max(1, count)) * Math.PI * 2 + (i % 5) * 0.19,
    radius: 60 + ((i * 43) % 380),
    speed: 0.85 + ((i * 19) % 100) / 55,
    size: 3 + (i % 5) * 1.5,
    phase: (i * 0.73) % (Math.PI * 2),
    edgeOffset: ((i * 29) % 100) / 100,
  }));
}

export function drawMangaHalftoneCorners(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
  alpha = 0.24
) {
  ctx.save();
  ctx.fillStyle = color;
  const step = 18;
  const maxCols = 9;
  const maxRows = 7;

  // Top-left and bottom-right corner halftone fade
  for (let row = 0; row < maxRows; row++) {
    for (let col = 0; col < maxCols; col++) {
      const distFactor = 1 - (row / maxRows + col / maxCols) * 0.55;
      if (distFactor <= 0.1) continue;
      const r = 1.2 + distFactor * 3.1;
      ctx.globalAlpha = alpha * distFactor;

      ctx.beginPath();
      ctx.arc(14 + col * step, 14 + row * step, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(w - 14 - col * step, h - 14 - row * step, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawElementalParticle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  style: AuraParticleStyle,
  primaryColor: string,
  secondaryColor: string,
  coreColor: string,
  elapsed: number,
  alpha = 0.88
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;

  switch (style) {
    case 'ember': {
      const flicker = 0.8 + Math.sin(elapsed * 18 + x * 0.05) * 0.25;
      const r = size * 1.35 * flicker;
      ctx.shadowColor = primaryColor;
      ctx.shadowBlur = 12;
      ctx.fillStyle = secondaryColor;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.5);
      ctx.quadraticCurveTo(r * 0.9, 0, 0, r);
      ctx.quadraticCurveTo(-r * 0.9, 0, 0, -r * 1.5);
      ctx.fill();
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'spark': {
      ctx.shadowColor = primaryColor;
      ctx.shadowBlur = 14;
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = Math.max(1.8, size * 0.38);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-size * 1.7, -size * 0.45);
      ctx.lineTo(-size * 0.2, size * 0.35);
      ctx.lineTo(size * 0.4, -size * 0.45);
      ctx.lineTo(size * 1.8, size * 0.35);
      ctx.stroke();

      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.36, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'vortex': {
      ctx.shadowColor = primaryColor;
      ctx.shadowBlur = 10;
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = Math.max(2, size * 0.42);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, size * 1.5, -0.8, 1.3);
      ctx.stroke();

      ctx.strokeStyle = coreColor;
      ctx.lineWidth = Math.max(1.2, size * 0.22);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.95, 0.2, 2.0);
      ctx.stroke();
      break;
    }

    case 'droplet': {
      ctx.shadowColor = primaryColor;
      ctx.shadowBlur = 10;
      ctx.fillStyle = primaryColor;
      ctx.beginPath();
      ctx.moveTo(size * 1.6, 0);
      ctx.quadraticCurveTo(0, size * 0.95, -size * 0.9, 0);
      ctx.quadraticCurveTo(0, -size * 0.95, size * 1.6, 0);
      ctx.fill();
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(size * 0.35, 0, size * 0.32, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'slash': {
      ctx.shadowColor = primaryColor;
      ctx.shadowBlur = 12;
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.moveTo(-size * 2.2, 0);
      ctx.lineTo(0, -size * 0.42);
      ctx.lineTo(size * 2.2, 0);
      ctx.lineTo(0, size * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = 1.6;
      ctx.stroke();
      break;
    }

    case 'snowflake': {
      ctx.shadowColor = secondaryColor;
      ctx.shadowBlur = 8;
      ctx.strokeStyle = coreColor;
      ctx.lineWidth = Math.max(1.4, size * 0.28);
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3;
        const dx = Math.cos(a) * size * 1.3;
        const dy = Math.sin(a) * size * 1.3;
        ctx.beginPath();
        ctx.moveTo(-dx, -dy);
        ctx.lineTo(dx, dy);
        ctx.stroke();
      }
      break;
    }

    case 'star': {
      const rOuter = size * 1.65;
      const rInner = size * 0.42;
      ctx.shadowColor = primaryColor;
      ctx.shadowBlur = 12;
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      for (let p = 0; p < 8; p++) {
        const r = p % 2 === 0 ? rOuter : rInner;
        const a = (p * Math.PI) / 4;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (p === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'glitch': {
      ctx.fillStyle = primaryColor;
      ctx.fillRect(-size * 1.4, -size * 0.35, size * 2.8, size * 0.45);
      ctx.fillStyle = secondaryColor;
      ctx.fillRect(-size * 1.0, size * 0.2, size * 2.2, size * 0.38);
      ctx.fillStyle = coreColor;
      ctx.fillRect(-size * 0.4, -size * 0.9, size * 0.8, size * 1.8);
      break;
    }
  }

  ctx.restore();
}

export function drawArchetypeOverlayMotif(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  spec: SkillEffectSpec,
  elapsed: number,
  intensity = 1,
  edgeFrameOnly = false
) {
  const cx = w / 2;
  const cy = h / 2;
  ctx.save();
  ctx.globalAlpha = Math.min(1, 0.72 * intensity);
  ctx.shadowColor = spec.primaryColor;
  ctx.shadowBlur = 22;

  if (spec.archetype === 'tiger' || spec.archetype === 'fire') {
    ctx.strokeStyle = spec.primaryColor;
    for (let k = -1; k <= 1; k++) {
      const offset = k * (edgeFrameOnly ? 30 : 38);
      const slide = Math.sin(elapsed * 5.2 + k) * 44;
      ctx.lineWidth = spec.archetype === 'tiger' ? 11 : 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (edgeFrameOnly) {
        ctx.moveTo(w * 0.08 + slide, h * 0.22 + offset);
        ctx.quadraticCurveTo(w * 0.24, h * 0.38 + offset, w * 0.36 + slide * 0.4, h * 0.48 + offset);
        ctx.moveTo(w * 0.92 - slide, h * 0.78 + offset);
        ctx.quadraticCurveTo(w * 0.76, h * 0.62 + offset, w * 0.64 - slide * 0.4, h * 0.52 + offset);
      } else {
        ctx.moveTo(cx - 280 + slide, cy - 130 + offset);
        ctx.quadraticCurveTo(cx + slide * 0.3, cy + offset + 30, cx + 280 + slide, cy + 95 + offset);
      }
      ctx.stroke();
    }
  } else if (spec.archetype === 'raiju' || spec.archetype === 'tornado') {
    ctx.strokeStyle = spec.primaryColor;
    ctx.lineWidth = 4;
    const boltCount = edgeFrameOnly ? 4 : 5;
    for (let b = 0; b < boltCount; b++) {
      const baseAngle = elapsed * 2.5 + (b * Math.PI * 2) / boltCount;
      ctx.beginPath();
      for (let seg = 0; seg <= 8; seg++) {
        const minR = edgeFrameOnly ? 230 : 48;
        const r = minR + seg * 38;
        const jitter =
          spec.archetype === 'raiju'
            ? Math.sin(elapsed * 32 + seg * 7 + b * 3) * 24
            : Math.sin(seg * 1.15 + elapsed * 7.5) * 30;
        const px = cx + Math.cos(baseAngle + seg * 0.14) * r + jitter;
        const py = cy + Math.sin(baseAngle + seg * 0.14) * r * 0.66;
        if (seg === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  } else if (
    spec.archetype === 'razor' ||
    spec.archetype === 'boomerang' ||
    spec.archetype === 'flying_drive'
  ) {
    ctx.strokeStyle = spec.primaryColor;
    for (let rIdx = 0; rIdx < 3; rIdx++) {
      const rad = (edgeFrameOnly ? 240 : 115) + rIdx * 54;
      const rot = elapsed * (2.3 + rIdx * 0.55);
      ctx.lineWidth = 9 - rIdx * 2.2;
      ctx.beginPath();
      ctx.arc(cx, cy, rad, rot, rot + Math.PI * 0.68);
      ctx.stroke();
    }
  } else if (
    spec.archetype === 'skywing' ||
    spec.archetype === 'falcon' ||
    spec.archetype === 'eagle'
  ) {
    ctx.strokeStyle = spec.primaryColor;
    ctx.lineWidth = 5;
    for (let wIdx = 0; wIdx < 4; wIdx++) {
      const yOff = (wIdx - 1.5) * 44;
      const sweep = ((elapsed * 420 + wIdx * 130) % (w + 260)) - 130;
      ctx.beginPath();
      ctx.moveTo(sweep - 180, cy + yOff);
      ctx.lineTo(sweep, cy + yOff * 0.6);
      ctx.stroke();
    }
  } else {
    // drive, chip, miracle, knuckle
    ctx.strokeStyle = spec.primaryColor;
    ctx.lineWidth = 5;
    const rad = (edgeFrameOnly ? 250 : 130) + Math.sin(elapsed * 6) * 18;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, elapsed * 1.4, elapsed * 1.4 + Math.PI * 1.25);
    ctx.stroke();

    if (!edgeFrameOnly) {
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const t = i / 40;
        const px = 90 + t * (w - 180);
        const py =
          h * 0.74 -
          Math.sin(t * Math.PI) * 210 +
          Math.pow(t, 3) * (spec.archetype === 'drive' ? 95 : 25);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }

  ctx.restore();
}
