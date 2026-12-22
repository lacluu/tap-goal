import React, { useEffect, useRef, useState } from 'react';
import { FastForward, Volume2, VolumeX } from 'lucide-react';
import { getSkillEffectSpec } from './effectsSpec';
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

    // Hạt năng lượng cố định (deterministic seed)
    const particles = Array.from({ length: 64 }, (_, i) => ({
      angle: (i / 64) * Math.PI * 2 + (i % 5) * 0.17,
      radius: 40 + ((i * 37) % 340),
      speed: 0.9 + ((i * 19) % 100) / 55,
      size: 2 + (i % 4) * 1.4,
    }));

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

      // 3. Hiệu ứng đặc trưng riêng từng archetype
      if (spec.archetype === 'tiger' || spec.archetype === 'fire') {
        // Vết cào mãnh hổ hoặc dải lửa cuộn chéo
        const slashAlpha = currentAct === 1 ? 0.35 : 0.85;
        ctx.save();
        ctx.globalAlpha = slashAlpha;
        ctx.strokeStyle = spec.primaryColor;
        ctx.shadowColor = spec.primaryColor;
        ctx.shadowBlur = 24;
        for (let k = -1; k <= 1; k++) {
          const offset = k * 34;
          const slide = Math.sin(elapsed * 5 + k) * 40;
          ctx.lineWidth = spec.archetype === 'tiger' ? 12 : 9;
          ctx.beginPath();
          ctx.moveTo(cx - 260 + slide, cy - 120 + offset);
          ctx.quadraticCurveTo(cx + slide * 0.3, cy + offset + 30, cx + 260 + slide, cy + 90 + offset);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (spec.archetype === 'raiju' || spec.archetype === 'tornado') {
        // Tia sét hoặc lốc xoáy kép
        ctx.save();
        ctx.strokeStyle = spec.primaryColor;
        ctx.shadowColor = spec.primaryColor;
        ctx.shadowBlur = 20;
        ctx.lineWidth = 4;
        for (let b = 0; b < 5; b++) {
          const baseAngle = elapsed * 2.4 + (b * Math.PI * 2) / 5;
          ctx.beginPath();
          for (let seg = 0; seg <= 8; seg++) {
            const r = 45 + seg * 38;
            const jitter =
              spec.archetype === 'raiju'
                ? Math.sin(now * 0.04 + seg * 7 + b * 3) * 26
                : Math.sin(seg * 1.1 + elapsed * 7) * 32;
            const px = cx + Math.cos(baseAngle + seg * 0.14) * r + jitter;
            const py = cy + Math.sin(baseAngle + seg * 0.14) * r * 0.68;
            if (seg === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      if (spec.archetype === 'razor' || spec.archetype === 'boomerang' || spec.archetype === 'flying_drive') {
        // Cung lưỡi dao / đường cong xoáy cực gắt
        ctx.save();
        ctx.strokeStyle = spec.primaryColor;
        ctx.shadowColor = spec.primaryColor;
        ctx.shadowBlur = 22;
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const rad = 110 + rIdx * 52;
          const rot = elapsed * (2.2 + rIdx * 0.5);
          ctx.lineWidth = 10 - rIdx * 2.5;
          ctx.beginPath();
          ctx.arc(cx, cy, rad, rot, rot + Math.PI * 0.72);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (spec.archetype === 'drive' || spec.archetype === 'chip' || spec.archetype === 'miracle') {
        // Quỹ đạo cầu vồng Drop / Loop biểu trưng
        ctx.save();
        ctx.strokeStyle = spec.primaryColor;
        ctx.shadowColor = spec.primaryColor;
        ctx.shadowBlur = 18;
        ctx.lineWidth = 6;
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
        ctx.restore();
      }

      // 4. Hạt năng lượng hội tụ vào bóng (Act 1-2) rồi bung ra (Act 3)
      particles.forEach((p) => {
        const radial =
          currentAct === 3
            ? p.radius + (u - 0.72) * 1400 * p.speed
            : Math.max(26, p.radius * (1.2 - u * 0.85));
        const a = p.angle + elapsed * p.speed * (currentAct === 2 ? 2.2 : 0.8);
        const px = cx + Math.cos(a) * radial;
        const py = cy + Math.sin(a) * radial * 0.72;
        ctx.fillStyle = p.size > 4 ? '#FFFFFF' : spec.primaryColor;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.arc(px, py, p.size, 0, Math.PI * 2);
        ctx.fill();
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

      {/* Overlay Typography đồng bộ 3 hồi */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-6 sm:p-10">
        {/* Top bar */}
        <div className="flex items-start justify-between gap-4">
          <div className="rounded-xl border border-white/15 bg-black/55 px-4 py-2 backdrop-blur-md">
            <p className="text-xs font-medium text-slate-300">
              {player.name} · #{player.number} · {player.team}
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

        {/* Center/Bottom Dramatic Skill Title Slam */}
        <div className="space-y-4">
          <div className="text-center">
            {skill.japaneseName && (
              <p
                className="text-lg font-bold tracking-[0.22em] text-white/90 sm:text-2xl"
                style={{ textShadow: `0 0 24px ${spec.primaryColor}` }}
              >
                {skill.japaneseName}
              </p>
            )}
            <h2
              className="mt-1 font-display text-5xl font-extrabold italic tracking-wide sm:text-7xl"
              style={{
                color: act === 3 ? '#FFFFFF' : spec.primaryColor,
                textShadow: `0 0 36px ${spec.primaryColor}, 0 6px 24px rgba(0,0,0,0.9)`,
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
