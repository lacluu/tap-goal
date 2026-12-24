import React, { useEffect, useRef, useState } from 'react';
import { getSkillEffectSpec } from './effectsSpec';
import {
  createElementalParticleSeeds,
  drawArchetypeOverlayMotif,
  drawElementalParticle,
  drawMangaHalftoneCorners,
} from './elementalParticles';
import { TsubasaPlayerDef, TsubasaSkillDef } from './types';

interface TsubasaAnimeVfxOverlayProps {
  player: TsubasaPlayerDef;
  skill: TsubasaSkillDef;
  confidence?: number;
  triggerKey: number;
  durationMs?: number;
  onComplete?: () => void;
}

export const TsubasaAnimeVfxOverlay: React.FC<TsubasaAnimeVfxOverlayProps> = ({
  player,
  skill,
  confidence,
  triggerKey,
  durationMs = 3400,
  onComplete,
}) => {
  const spec = getSkillEffectSpec(skill.id);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stage, setStage] = useState<'burst' | 'sustain'>('burst');

  useEffect(() => {
    setStage('burst');
    const stageTimer = window.setTimeout(() => setStage('sustain'), 520);
    const doneTimer = window.setTimeout(() => onComplete?.(), durationMs);
    return () => {
      window.clearTimeout(stageTimer);
      window.clearTimeout(doneTimer);
    };
  }, [triggerKey, durationMs, onComplete]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const startMs = performance.now();
    const seeds = createElementalParticleSeeds(Math.max(44, spec.pitchVfx.particleCount + 16));
    let rafId = 0;

    const render = (now: number) => {
      const elapsed = (now - startMs) / 1000;
      const u = Math.min(1, (now - startMs) / durationMs);
      const fadeOut = u > 0.78 ? Math.max(0, 1 - (u - 0.78) / 0.22) : 1;

      ctx.clearRect(0, 0, w, h);

      // 1. Elemental perimeter glow framing the 3D pitch without obscuring center play
      const edgeGlow = ctx.createRadialGradient(cx, cy, w * 0.24, cx, cy, w * 0.62);
      edgeGlow.addColorStop(0, 'rgba(0,0,0,0)');
      edgeGlow.addColorStop(0.68, `${spec.secondaryColor}26`);
      edgeGlow.addColorStop(1, `${spec.primaryColor}70`);
      ctx.save();
      ctx.globalAlpha = fadeOut;
      ctx.fillStyle = edgeGlow;
      ctx.fillRect(0, 0, w, h);

      // 2. Manga radial speed-lines around perimeter
      const lineCount = 42;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsed * 0.55);
      for (let i = 0; i < lineCount; i++) {
        const a = (i / lineCount) * Math.PI * 2;
        const inner = 265 + Math.sin(elapsed * 10 + i) * 32;
        const outer = w * 0.72;
        ctx.strokeStyle = i % 3 === 0 ? `${spec.primaryColor}B8` : 'rgba(255,255,255,0.28)';
        ctx.lineWidth = i % 4 === 0 ? 3.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Manga halftone dot corners + archetype-specific energy motif
      drawMangaHalftoneCorners(ctx, w, h, spec.primaryColor, 0.28 * fadeOut);
      drawArchetypeOverlayMotif(ctx, w, h, spec, elapsed, fadeOut * 0.9, true);

      // 4. Initial manga white impact flash at shot release
      if (u < 0.09) {
        ctx.fillStyle = `rgba(255,255,255,${(1 - u / 0.09) * 0.42})`;
        ctx.fillRect(0, 0, w, h);
      }

      // 5. Elemental aura particles orbiting & bursting along field borders
      seeds.forEach((p, idx) => {
        const burstProgress = Math.min(1, elapsed * 1.15);
        const orbitRadius = 180 + p.radius * (0.65 + burstProgress * 0.65);
        const a = p.angle + elapsed * p.speed * (idx % 2 === 0 ? 1.4 : -1.1);
        const rise =
          spec.auraParticleStyle === 'ember'
            ? -((elapsed * 140 * p.speed) % 180)
            : spec.auraParticleStyle === 'snowflake'
            ? (elapsed * 90 * p.speed) % 140
            : 0;

        const px = cx + Math.cos(a) * orbitRadius;
        const py = cy + Math.sin(a) * orbitRadius * 0.62 + rise;
        const pAngle =
          spec.auraParticleStyle === 'slash' || spec.auraParticleStyle === 'droplet'
            ? a + Math.PI / 2
            : elapsed * 3 + p.phase;

        drawElementalParticle(
          ctx,
          px,
          py,
          p.size * (u < 0.2 ? 1.35 : 1),
          pAngle,
          spec.auraParticleStyle,
          spec.primaryColor,
          spec.secondaryColor,
          spec.coreColor,
          elapsed,
          fadeOut * 0.9
        );
      });

      ctx.restore();

      if (u < 1) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [spec, triggerKey, durationMs]);

  const jpTitle = skill.japaneseName ? `${skill.japaneseName}!!` : `${skill.name.toUpperCase()}!!`;

  return (
    <div
      key={triggerKey}
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden select-none"
      aria-live="polite"
    >
      {/* 60fps Canvas: Speed-lines, Manga Halftone Corners & Elemental Aura Particles */}
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        className="h-full w-full object-cover"
      />

      {/* Cinematic Letterbox Bars */}
      <div
        className="absolute inset-x-0 top-0 h-5 border-b bg-black/85 transition-transform duration-200 sm:h-7"
        style={{ borderColor: `${spec.primaryColor}66` }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-5 border-t bg-black/85 transition-transform duration-200 sm:h-7"
        style={{ borderColor: `${spec.primaryColor}66` }}
      />

      {/* Left Comic Japanese Onomatopoeia Burst (e.g. ドゴォォン!!) */}
      <div className="animate-sfx-left absolute left-4 top-24 hidden sm:block md:left-8 md:top-28">
        <div className="relative inline-flex items-center justify-center px-5 py-3">
          <svg
            viewBox="0 0 220 110"
            className="absolute inset-0 h-full w-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]"
            aria-hidden="true"
          >
            <polygon
              points="16,24 44,6 68,20 108,2 134,18 178,4 202,28 214,56 196,82 206,104 162,92 132,108 94,90 54,106 32,84 6,72 20,46"
              fill="#090D16"
              stroke={spec.primaryColor}
              strokeWidth="4"
            />
          </svg>
          <span
            className="font-manga-jp relative z-10 text-xl font-black italic tracking-tight md:text-2xl"
            style={{
              color: spec.coreColor,
              textShadow: `3px 3px 0 #000, -2px -2px 0 #000, 0 0 18px ${spec.primaryColor}`,
            }}
          >
            {spec.japaneseSfx[2]}
          </span>
        </div>
      </div>

      {/* Right Comic Japanese Charge/Impact Burst */}
      <div className="animate-sfx-right absolute right-4 top-24 sm:right-8 sm:top-28">
        <div
          className="border-2 bg-[#0B0F18]/95 px-3.5 py-1.5 shadow-[4px_4px_0_#000]"
          style={{ borderColor: spec.primaryColor }}
        >
          <p
            className="font-manga-jp text-lg font-black italic tracking-wider sm:text-2xl"
            style={{
              color: spec.primaryColor,
              textShadow: '2px 2px 0 #000',
            }}
          >
            {stage === 'burst' ? spec.japaneseSfx[1] : spec.japaneseCallout}
          </p>
          <p className="text-[10px] font-bold tracking-wide text-slate-200">
            {spec.elementLabel}
          </p>
        </div>
      </div>

      {/* Center-Top Comic Skill Slam Banner */}
      <div className="absolute inset-x-0 top-16 flex justify-center px-4 sm:top-20">
        <div
          className="animate-comic-slam relative max-w-xl border-2 bg-[#0A0E17]/92 px-6 py-3.5 text-center shadow-[8px_8px_0_rgba(0,0,0,0.92)] backdrop-blur-md"
          style={{ borderColor: spec.primaryColor }}
        >
          {/* Manga corner brackets */}
          <span
            className="absolute -left-2 -top-2 border border-black px-2 py-0.5 font-manga-jp text-xs font-black text-slate-950 shadow-[2px_2px_0_#000]"
            style={{ backgroundColor: spec.primaryColor }}
          >
            {spec.japaneseCallout}
          </span>

          <p className="text-[11px] font-semibold text-slate-200">
            {player.name} · #{player.number}
            {typeof confidence === 'number' && (
              <>
                <span className="mx-1.5 text-slate-500">·</span>
                <span className="font-mono tabular-nums text-white">
                  Khớp {confidence}%
                </span>
              </>
            )}
          </p>

          {/* Bold Comic Japanese Title */}
          <p
            className="font-manga-jp mt-0.5 text-2xl font-black tracking-[0.12em] sm:text-3xl"
            style={{
              color: spec.coreColor,
              textShadow: `3px 3px 0 #000, -1px -1px 0 #000, 0 0 22px ${spec.primaryColor}`,
            }}
          >
            {jpTitle}
          </p>

          {/* English Skill Slam */}
          <h3
            className="font-display text-3xl font-extrabold italic leading-none tracking-wide sm:text-4xl"
            style={{
              color: spec.primaryColor,
              textShadow: '3px 3px 0 #000',
            }}
          >
            {skill.name.toUpperCase()}!
          </h3>

          <p className="mt-1 text-xs font-medium text-slate-200">
            “{skill.quote}”
          </p>
        </div>
      </div>
    </div>
  );
};
