import React, { useEffect, useRef, useState } from 'react';
import { FastForward, Volume2, VolumeX } from 'lucide-react';
import { getSkillEffectSpec } from './effectsSpec';
import {
  createElementalParticleSeeds,
  drawArchetypeOverlayMotif,
  drawElementalParticle,
  drawMangaHalftoneCorners,
} from './elementalParticles';
import { TsubasaPlayerDef, TsubasaSkillDef } from './types';

interface TsubasaSkillCinematicProps {
  player: TsubasaPlayerDef;
  skill: TsubasaSkillDef;
  durationSec?: number; // 5..10
  muted: boolean;
  onToggleMute: () => void;
  onComplete: () => void;
}

function playSynthCinematicCue(
  chargeStart: number,
  chargeEnd: number,
  impactType: 'boom' | 'slash' | 'thunder' | 'whistle',
  durationSec: number
): (() => void) | null {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // 1. Năng lượng tích tụ (Act 1 -> Act 2)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = impactType === 'thunder' ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(chargeStart, now);
    osc.frequency.exponentialRampToValueAtTime(chargeEnd, now + durationSec * 0.72);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + durationSec * 0.45);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec * 0.74);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec * 0.75);

    // 2. Âm va chạm lúc ra chân (Act 3)
    const impactTime = now + durationSec * 0.72;
    const boomOsc = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boomOsc.type = impactType === 'slash' ? 'sawtooth' : 'sine';
    boomOsc.frequency.setValueAtTime(
      impactType === 'thunder' ? 190 : impactType === 'whistle' ? 520 : 140,
      impactTime
    );
    boomOsc.frequency.exponentialRampToValueAtTime(34, impactTime + 0.55);
    boomGain.gain.setValueAtTime(0.22, impactTime);
    boomGain.gain.exponentialRampToValueAtTime(0.001, impactTime + 0.65);
    boomOsc.connect(boomGain);
    boomGain.connect(ctx.destination);
    boomOsc.start(impactTime);
    boomOsc.stop(impactTime + 0.68);

    return () => {
      try {
        ctx.close();
      } catch {
        // ignore
      }
    };
  } catch {
    return null;
  }
}

export const TsubasaSkillCinematic: React.FC<TsubasaSkillCinematicProps> = ({
  player,
  skill,
  durationSec,
  muted,
  onToggleMute,
  onComplete,
}) => {
  const spec = getSkillEffectSpec(skill.id);
  const totalSec = Math.max(5, Math.min(10, durationSec ?? spec.recommendedDurationSec));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const [progress, setProgress] = useState(0);
  const [act, setAct] = useState<1 | 2 | 3>(1);

  const finishOnce = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  };

  useEffect(() => {
    if (muted) return;
    const cleanup = playSynthCinematicCue(
      spec.audioProfile.chargeFreqStart,
      spec.audioProfile.chargeFreqEnd,
      spec.audioProfile.impactType,
      totalSec
    );
    return () => cleanup?.();
  }, [muted, spec, totalSec]);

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
    let rafId = 0;

    // Hạt năng lượng nguyên tố cố định (deterministic seed)
    const particles = createElementalParticleSeeds(
      Math.max(64, spec.pitchVfx.particleCount + 24)
    );

    const render = (now: number) => {
      const elapsed = (now - startMs) / 1000;
      const u = Math.min(1, elapsed / totalSec);
      const currentAct: 1 | 2 | 3 = u < 0.3 ? 1 : u < 0.72 ? 2 : 3;

      setProgress(u);
      setAct(currentAct);

      // Độ rung camera tăng dần khi tích lực & đạt đỉnh ở pha impact
      const shakePower =
        currentAct === 2
          ? ((u - 0.3) / 0.42) * 7 * spec.pitchVfx.screenShakeIntensity
          : currentAct === 3
          ? Math.max(0, 1 - (u - 0.72) * 3.5) * 16 * spec.pitchVfx.screenShakeIntensity
          : 0;
      const sx = (Math.sin(now * 0.08) * shakePower);
      const sy = (Math.cos(now * 0.11) * shakePower);

      ctx.save();
      ctx.translate(sx, sy);

      // 1. Nền vũ trụ anime tối với ánh sáng sân vận động
      const bg = ctx.createRadialGradient(cx, cy, 40, cx, cy, w * 0.72);
      bg.addColorStop(0, currentAct === 3 ? spec.primaryColor : `${spec.secondaryColor}EE`);
      bg.addColorStop(0.45, '#0A0F1C');
      bg.addColorStop(1, '#04060B');
      ctx.fillStyle = bg;
      ctx.fillRect(-30, -30, w + 60, h + 60);

      // 2. Đường speed-line hướng tâm kiểu manga/anime
      const lineCount = 44;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(elapsed * (currentAct === 2 ? 0.9 : 0.35));
      for (let i = 0; i < lineCount; i++) {
        const a = (i / lineCount) * Math.PI * 2;
        const inner = (currentAct === 3 ? 90 : 140) + Math.sin(elapsed * 8 + i) * 32;
        const outer = w * 0.8;
        ctx.strokeStyle =
          i % 3 === 0 ? `${spec.primaryColor}AA` : 'rgba(255,255,255,0.18)';
        ctx.lineWidth = i % 4 === 0 ? 3.5 : 1.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
        ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
        ctx.stroke();
      }
      ctx.restore();

      // 3. Manga halftone corners + Hiệu ứng đặc trưng riêng từng archetype
      drawMangaHalftoneCorners(ctx, w, h, spec.primaryColor, currentAct === 3 ? 0.34 : 0.22);
      drawArchetypeOverlayMotif(
        ctx,
        w,
        h,
        spec,
        elapsed,
        currentAct === 1 ? 0.55 : currentAct === 2 ? 0.9 : 1.1,
        false
      );

      // 4. Hạt năng lượng nguyên tố hội tụ vào bóng (Act 1-2) rồi bung ra (Act 3)
      particles.forEach((p) => {
        const radial =
          currentAct === 3
            ? p.radius * 0.55 + (u - 0.72) * 1550 * p.speed
            : Math.max(30, p.radius * (1.2 - u * 0.85));
        const a = p.angle + elapsed * p.speed * (currentAct === 2 ? 2.4 : 0.85);
        const px = cx + Math.cos(a) * radial;
        const py = cy + Math.sin(a) * radial * 0.72;
        const particleAngle =
          spec.auraParticleStyle === 'slash' || spec.auraParticleStyle === 'droplet'
            ? a + Math.PI / 2
            : elapsed * 3.4 + p.phase;

        drawElementalParticle(
          ctx,
          px,
          py,
          p.size * (currentAct === 3 ? 1.3 : 1),
          particleAngle,
          spec.auraParticleStyle,
          spec.primaryColor,
          spec.secondaryColor,
          spec.coreColor,
          elapsed,
          0.9
        );
      });
      ctx.globalAlpha = 1;

      // 5. Chân dung silhouette cầu thủ trượt vào từ bên trái (Act 1 -> Act 2)
      const slideIn = Math.min(1, u / 0.22);
      const easeOut = 1 - Math.pow(1 - slideIn, 3);
      const cardX = -160 + easeOut * 210;
      const cardY = cy - 95;
      if (currentAct !== 3 || u < 0.86) {
        ctx.save();
        ctx.globalAlpha = currentAct === 3 ? Math.max(0, 1 - (u - 0.72) * 6) : 1;
        // Băng chéo màu áo
        ctx.fillStyle = player.jerseyPrimary;
        ctx.beginPath();
        ctx.moveTo(cardX - 40, cardY);
        ctx.lineTo(cardX + 205, cardY - 22);
        ctx.lineTo(cardX + 175, cardY + 195);
        ctx.lineTo(cardX - 40, cardY + 215);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = spec.primaryColor;
        ctx.lineWidth = 4;
        ctx.stroke();

        // Số áo khổng lồ
        ctx.fillStyle = player.textColor ?? '#FFFFFF';
        ctx.font = 'italic 800 108px "Barlow Condensed", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(player.number), cardX + 82, cardY + 86);

        ctx.font = '700 22px "Barlow Condensed", sans-serif';
        ctx.fillText(player.position, cardX + 82, cardY + 150);
        ctx.restore();
      }

      // 6. Quả bóng năng lượng trung tâm
      const ballRadius =
        currentAct === 1
          ? 28 + u * 38
          : currentAct === 2
          ? 44 + ((u - 0.3) / 0.42) * 32 + Math.sin(now * 0.05) * 4
          : 76 + (u - 0.72) * 280;

      // Vòng hào quang quanh bóng
      const auraGrad = ctx.createRadialGradient(
        cx,
        cy,
        ballRadius * 0.3,
        cx,
        cy,
        ballRadius * 2.25
      );
      auraGrad.addColorStop(0, '#FFFFFF');
      auraGrad.addColorStop(0.32, spec.primaryColor);
      auraGrad.addColorStop(0.7, `${spec.secondaryColor}66`);
      auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, ballRadius * 2.25, 0, Math.PI * 2);
      ctx.fill();

      // Thân bóng
      if (currentAct !== 3 || u < 0.94) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(elapsed * (currentAct === 2 ? 12 : 4));
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(0, 0, Math.min(ballRadius, 120), 0, Math.PI * 2);
        ctx.fill();

        // Họa tiết ngũ giác xoay nhanh
        ctx.fillStyle = spec.secondaryColor;
        const r = Math.min(ballRadius, 120);
        for (let k = 0; k < 5; k++) {
          const ka = (k * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.arc(Math.cos(ka) * r * 0.48, Math.sin(ka) * r * 0.48, r * 0.22, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 7. Vòng sóng xung kích Impact Frame (Act 3)
      if (currentAct === 3) {
        const impT = (u - 0.72) / 0.28;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(2, 22 * (1 - impT));
        ctx.beginPath();
        ctx.arc(cx, cy, 60 + impT * 560, 0, Math.PI * 2);
        ctx.stroke();

        // Chớp manga trắng đen đầu cú đá
        if (impT < 0.14) {
          ctx.fillStyle = `rgba(255,255,255,${(1 - impT / 0.14) * 0.9})`;
          ctx.fillRect(-30, -30, w + 60, h + 60);
        }
      }

      ctx.restore();

      if (u < 1) {
        rafId = window.requestAnimationFrame(render);
      } else {
        finishOnce();
      }
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [player, skill, spec, totalSec]);

  const actSubtitle =
    act === 1
      ? spec.cutInActs.act1Title
      : act === 2
      ? spec.cutInActs.act2Title
      : spec.cutInActs.act3Title;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black">
      <canvas
        ref={canvasRef}
        width={1280}
        height={720}
        className="h-full w-full object-cover"
      />

      {/* Overlay Typography đồng bộ 3 hồi + Manga Japanese Popups */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-6 sm:p-10">
        {/* Top bar */}
        <div className="flex items-start justify-between gap-4">
          <div className="border-2 bg-black/75 px-4 py-2 shadow-[4px_4px_0_#000] backdrop-blur-md" style={{ borderColor: spec.primaryColor }}>
            <p className="text-xs font-medium text-slate-300">
              {player.name} · #{player.number} · {player.team} · {spec.elementLabel}
            </p>
            <p className="mt-0.5 text-sm font-semibold text-white">
              Hồi {act}/3 — {actSubtitle}
            </p>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Bật âm thanh cinematic' : 'Tắt âm thanh cinematic'}
              className="rounded-xl border border-white/20 bg-black/60 p-2.5 text-white hover:bg-black/80 cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4 text-slate-400" /> : <Volume2 className="h-4 w-4 text-sky-300" />}
            </button>
            <button
              type="button"
              onClick={finishOnce}
              className="flex items-center gap-1.5 rounded-xl border border-white/25 bg-black/65 px-4 py-2 text-xs font-bold text-white hover:bg-white/20 cursor-pointer whitespace-nowrap"
            >
              <FastForward className="h-3.5 w-3.5" />
              <span>Bỏ qua</span>
            </button>
          </div>
        </div>

        {/* Dynamic Act-Synced Comic Japanese SFX Popups */}
        <div key={`act-sfx-${act}`} className="relative flex flex-1 items-center justify-between px-2 sm:px-8">
          <div className="animate-sfx-left hidden sm:block">
            <div className="relative inline-flex items-center justify-center px-6 py-4">
              <svg viewBox="0 0 220 110" className="absolute inset-0 h-full w-full drop-shadow-[0_6px_14px_rgba(0,0,0,0.85)]" aria-hidden="true">
                <polygon
                  points="16,24 44,6 68,20 108,2 134,18 178,4 202,28 214,56 196,82 206,104 162,92 132,108 94,90 54,106 32,84 6,72 20,46"
                  fill="#090D16"
                  stroke={spec.primaryColor}
                  strokeWidth="4"
                />
              </svg>
              <span
                className="font-manga-jp relative z-10 text-2xl font-black italic md:text-3xl"
                style={{
                  color: spec.coreColor,
                  textShadow: `3px 3px 0 #000, 0 0 18px ${spec.primaryColor}`,
                }}
              >
                {spec.japaneseSfx[act - 1]}
              </span>
            </div>
          </div>

          <div className="animate-sfx-right ml-auto">
            <div
              className="border-2 bg-[#0A0E17]/92 px-4 py-2 shadow-[6px_6px_0_#000]"
              style={{ borderColor: spec.primaryColor }}
            >
              <p
                className="font-manga-jp text-2xl font-black italic tracking-widest sm:text-4xl"
                style={{
                  color: spec.primaryColor,
                  textShadow: '3px 3px 0 #000',
                }}
              >
                {act === 3 ? spec.japaneseCallout : spec.japaneseSfx[act - 1]}
              </p>
              <p className="text-[11px] font-bold text-slate-200">{spec.elementLabel}</p>
            </div>
          </div>
        </div>

        {/* Center/Bottom Dramatic Comic Skill Title Slam */}
        <div className="space-y-4">
          <div className="text-center">
            {skill.japaneseName && (
              <p
                className="font-manga-jp text-xl font-black tracking-[0.2em] text-white sm:text-3xl"
                style={{ textShadow: `3px 3px 0 #000, 0 0 24px ${spec.primaryColor}` }}
              >
                {skill.japaneseName}!!
              </p>
            )}
            <h2
              className="mt-1 font-display text-5xl font-extrabold italic tracking-wide sm:text-7xl"
              style={{
                color: act === 3 ? '#FFFFFF' : spec.primaryColor,
                textShadow: `4px 4px 0 #000, 0 0 36px ${spec.primaryColor}, 0 6px 24px rgba(0,0,0,0.9)`,
              }}
            >
              {skill.name.toUpperCase()}!
            </h2>
            <p className="mt-1.5 text-sm font-medium text-slate-100 sm:text-base">
              “{skill.quote}”
            </p>
          </div>

          {/* Thanh thời lượng đoạn cắt cảnh 5–10s */}
          <div className="mx-auto max-w-xl">
            <div className="flex justify-between text-[11px] font-mono text-slate-300 tabular-nums mb-1">
              <span>{skill.viName}</span>
              <span>
                {(progress * totalSec).toFixed(1)}s / {totalSec.toFixed(1)}s
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/20">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${Math.round(progress * 100)}%`,
                  backgroundColor: spec.primaryColor,
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
