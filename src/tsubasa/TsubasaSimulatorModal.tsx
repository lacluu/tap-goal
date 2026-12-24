import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Film, Flame, Play, Radar, RotateCcw, Tv, Users } from 'lucide-react';
import {
  BroadcastModal,
  BroadcastTabBar,
  BroadcastTabOption,
} from '../components/BroadcastPrimitives';
import { ShotTechnique } from '../types/game';
import { ALL_TSUBASA_SKILLS, TSUBASA_PLAYERS } from './characters';
import { getSkillEffectSpec, SET_PIECE_RULES } from './effectsSpec';
import { drawElementalParticle } from './elementalParticles';
import { FormationEditor } from './FormationEditor';
import { SavedFormations, loadSavedFormations, saveFormations } from './formations';
import { recognizeTsubasaSkill } from './skillRecognizer';
import { TsubasaAnimeVfxOverlay } from './TsubasaAnimeVfxOverlay';
import { TsubasaSkillCinematic } from './TsubasaSkillCinematic';
import {
  SkillRecognitionResult,
  TsubasaPlayerDef,
  TsubasaShotTelemetry,
  TsubasaSkillDef,
} from './types';

interface TsubasaSimulatorModalProps {
  overlayEnabled: boolean;
  preferredPlayerId: string | null;
  onToggleOverlay: (enabled: boolean) => void;
  onChangePreferredPlayer: (id: string | null) => void;
  onStart3DMatch?: (formations?: SavedFormations) => void;
  onClose: () => void;
}

type TsubasaTab = 'match' | 'simulator' | 'roster' | 'overlay' | 'rules';

const TECHNIQUE_LABELS: Array<{ id: ShotTechnique; label: string }> = [
  { id: 'standard', label: 'Thường' },
  { id: 'topspin', label: 'Topspin Dip' },
  { id: 'knuckle', label: 'Knuckleball' },
];

const CATEGORY_VI: Record<string, string> = {
  drive: 'Sút cầu vồng',
  power: 'Sút sấm sét',
  curve: 'Sút xoáy cong',
  volley: 'Vô-lê trên không',
  knuckle: 'Sút lắc khó lường',
  chip: 'Lốp bóng kỹ thuật',
};

const INITIAL_TELEMETRY: TsubasaShotTelemetry = {
  power: 0.8,
  spin: 0.28,
  loft: 0.68,
  angleDeg: 8,
  edgeOffset: 0.14,
  technique: 'topspin',
};

export const TsubasaSimulatorModal: React.FC<TsubasaSimulatorModalProps> = ({
  overlayEnabled,
  preferredPlayerId,
  onToggleOverlay,
  onChangePreferredPlayer,
  onStart3DMatch,
  onClose,
}) => {
  const [tab, setTab] = useState<TsubasaTab>('match');
  const [formations, setFormations] = useState<SavedFormations>(() => loadSavedFormations());
  const [editingFormation, setEditingFormation] = useState(false);
  const [telemetry, setTelemetry] = useState<TsubasaShotTelemetry>(INITIAL_TELEMETRY);
  const [selectedRosterId, setSelectedRosterId] = useState<string>(TSUBASA_PLAYERS[0].id);
  const [lastKickResult, setLastKickResult] = useState<SkillRecognitionResult | null>(null);
  const [history, setHistory] = useState<SkillRecognitionResult[]>([]);
  const [kickAnimTick, setKickAnimTick] = useState(0);
  const [previewCinematic, setPreviewCinematic] = useState<{
    player: TsubasaPlayerDef;
    skill: TsubasaSkillDef;
  } | null>(null);
  const [previewAuraOverlay, setPreviewAuraOverlay] = useState<{
    player: TsubasaPlayerDef;
    skill: TsubasaSkillDef;
    confidence: number;
    key: number;
  } | null>(null);
  const [cinematicMuted, setCinematicMuted] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const tabs = useMemo<BroadcastTabOption<TsubasaTab>[]>(
    () => [
      { id: 'match', label: 'Trận đấu AI vs AI', icon: <Tv className="h-3.5 w-3.5" /> },
      { id: 'simulator', label: 'Giả lập & Nhận diện', icon: <Flame className="h-3.5 w-3.5" /> },
      {
        id: 'roster',
        label: `Cầu thủ & Skill (${TSUBASA_PLAYERS.length})`,
        icon: <Users className="h-3.5 w-3.5" />,
      },
      { id: 'rules', label: 'Luật & Effect', icon: <BookOpen className="h-3.5 w-3.5" /> },
      { id: 'overlay', label: 'Liên kết sân 3D', icon: <Radar className="h-3.5 w-3.5" /> },
    ],
    []
  );

  const liveRecognition = useMemo(
    () => recognizeTsubasaSkill(telemetry, preferredPlayerId),
    [telemetry, preferredPlayerId]
  );

  const selectedPlayer =
    TSUBASA_PLAYERS.find((p) => p.id === selectedRosterId) ?? TSUBASA_PLAYERS[0];
  const selectedPrimaryAura = selectedPlayer.skills[0]?.auraHex ?? '#38BDF8';

  const triggerTestKick = (customTelemetry?: TsubasaShotTelemetry) => {
    const t = customTelemetry ?? telemetry;
    if (customTelemetry) setTelemetry(customTelemetry);
    const result = recognizeTsubasaSkill(t, preferredPlayerId);
    setLastKickResult(result);
    setHistory((prev) => [result, ...prev].slice(0, 6));
    setKickAnimTick((n) => n + 1);
  };

  const handleLoadSkillToSim = (skill: TsubasaSkillDef) => {
    setTab('simulator');
    triggerTestKick({ ...skill.sampleTelemetry });
  };

  // Vẽ sân giả lập 2.5D và quỹ đạo bóng anime có vệt sáng năng lượng
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || tab !== 'simulator') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const aura = liveRecognition.topMatch.skill.auraHex;
    const secondary = liveRecognition.topMatch.skill.secondaryHex;
    const effectSpec = getSkillEffectSpec(liveRecognition.topMatch.skill.id);

    let progress = kickAnimTick === 0 ? 1 : 0;
    const startTime = performance.now();
    const duration = 950;

    const drawFrame = (now: number) => {
      if (kickAnimTick > 0) {
        progress = Math.min(1, (now - startTime) / duration);
      }

      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#0B1220');
      bg.addColorStop(0.55, '#111C31');
      bg.addColorStop(1, '#0A251B');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1.5;
      const horizonY = h * 0.42;
      ctx.fillStyle = '#0F3B2B';
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.lineTo(w, horizonY);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 6; i++) {
        const y0 = horizonY + ((h - horizonY) * i) / 6;
        const y1 = horizonY + ((h - horizonY) * (i + 1)) / 6;
        if (i % 2 === 0) {
          ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
          ctx.fillRect(0, y0, w, y1 - y0);
        }
      }

      const goalW = 190;
      const goalH = 74;
      const goalX = (w - goalW) / 2;
      const goalY = horizonY - goalH + 14;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.lineWidth = 3;
      ctx.strokeRect(goalX, goalY, goalW, goalH);

      ctx.strokeStyle = 'rgba(248, 250, 252, 0.16)';
      ctx.lineWidth = 1;
      for (let gx = goalX + 18; gx < goalX + goalW; gx += 18) {
        ctx.beginPath();
        ctx.moveTo(gx, goalY);
        ctx.lineTo(gx, goalY + goalH);
        ctx.stroke();
      }
      for (let gy = goalY + 18; gy < goalY + goalH; gy += 18) {
        ctx.beginPath();
        ctx.moveTo(goalX, gy);
        ctx.lineTo(goalX + goalW, gy);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(w * 0.24, horizonY + 14);
      ctx.lineTo(w * 0.76, horizonY + 14);
      ctx.lineTo(w * 0.86, horizonY + 56);
      ctx.lineTo(w * 0.14, horizonY + 56);
      ctx.closePath();
      ctx.stroke();

      const startX = w / 2 - telemetry.edgeOffset * 60;
      const startY = h - 30;
      const endOffsetX = telemetry.angleDeg * 1.15 - telemetry.spin * 64;
      const targetX = Math.max(
        goalX + 12,
        Math.min(goalX + goalW - 12, w / 2 + endOffsetX * 0.85)
      );
      const targetY =
        goalY +
        goalH -
        12 -
        telemetry.loft * (goalH - 18) * (telemetry.technique === 'topspin' ? 0.65 : 0.9);

      const steps = 48;
      const pts: Array<{ x: number; y: number; r: number }> = [];
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const curveBend = Math.sin(u * Math.PI) * telemetry.spin * 115;
        const wobble =
          telemetry.technique === 'knuckle'
            ? Math.sin(u * Math.PI * 5.2) * (1 - u * 0.2) * 14
            : 0;
        const arcLift =
          Math.sin(u * Math.PI) *
          (telemetry.loft * 128 + (telemetry.technique === 'topspin' ? 42 : 0));
        const dropBoost =
          telemetry.technique === 'topspin' ? Math.pow(u, 2.6) * 28 : 0;

        const px = startX + (targetX - startX) * u + curveBend + wobble;
        const py = startY + (targetY - startY) * u - arcLift + dropBoost;
        const pr = 11 - u * 6.2;
        pts.push({ x: px, y: py, r: pr });
      }

      ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      pts.forEach((p, idx) => {
        const u = idx / steps;
        if (u > progress) return;
        const sy = startY + (horizonY + 14 - startY) * u;
        if (idx === 0) ctx.moveTo(p.x, sy);
        else ctx.lineTo(p.x, sy);
      });
      ctx.stroke();

      ctx.save();
      ctx.setLineDash([5, 6]);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      pts.forEach((p, idx) => {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
      ctx.restore();

      const visibleCount = Math.max(2, Math.floor(progress * pts.length));
      ctx.save();
      ctx.strokeStyle = aura;
      ctx.shadowColor = aura;
      ctx.shadowBlur = 16;
      ctx.lineWidth = 6 + telemetry.power * 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < visibleCount; i++) {
        const p = pts[i];
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.2;
      ctx.shadowBlur = 0;
      ctx.stroke();
      ctx.restore();

      const elapsedSec = now / 1000;
      for (let i = 1; i < visibleCount; i += 2) {
        const pt = pts[i];
        const frac = i / visibleCount;
        const spread = (1 - frac) * 18;
        const px = pt.x + Math.sin(i * 2.1 + elapsedSec * 8) * spread;
        const py = pt.y + Math.cos(i * 1.7 + elapsedSec * 8) * spread * 0.7;
        drawElementalParticle(
          ctx,
          px,
          py,
          2.6 + frac * 3.2,
          elapsedSec * 4 + i,
          effectSpec.auraParticleStyle,
          effectSpec.primaryColor,
          effectSpec.secondaryColor,
          effectSpec.coreColor,
          elapsedSec,
          0.35 + frac * 0.55
        );
      }

      const head = pts[Math.min(pts.length - 1, visibleCount - 1)];
      const grad = ctx.createRadialGradient(
        head.x - head.r * 0.3,
        head.y - head.r * 0.3,
        1,
        head.x,
        head.y,
        head.r * 1.4
      );
      grad.addColorStop(0, '#FFFFFF');
      grad.addColorStop(0.65, aura);
      grad.addColorStop(1, secondary);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(head.x, head.y, head.r * 1.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = aura;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(targetX, targetY, 8, 0, Math.PI * 2);
      ctx.stroke();

      if (kickAnimTick > 0 && progress < 1) {
        animFrameRef.current = window.requestAnimationFrame(drawFrame);
      }
    };

    if (animFrameRef.current) {
      window.cancelAnimationFrame(animFrameRef.current);
    }
    animFrameRef.current = window.requestAnimationFrame(drawFrame);

    return () => {
      if (animFrameRef.current) {
        window.cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [telemetry, liveRecognition, tab, kickAnimTick]);

  return (
    <>
      <BroadcastModal
        title="Phòng Giả Lập Captain Tsubasa"
        subtitle="Tách biệt hoàn toàn khỏi vật lý game gốc · Giả lập cầu thủ & nhận diện tuyệt kỹ"
        icon={<Flame className="h-5 w-5 text-orange-400" />}
        accentHex="#0EA5E9"
        maxWidthClass="max-w-5xl"
        closeLabel="Đóng phòng giả lập Tsubasa"
        onClose={onClose}
      >
        <BroadcastTabBar
          tabs={tabs}
          activeTab={tab}
          onChange={setTab}
          rightSlot={
            <label className="flex items-center gap-2 text-xs text-slate-300">
              <span className="hidden sm:inline text-slate-400">Ưu tiên:</span>
              <select
                value={preferredPlayerId ?? 'auto'}
                onChange={(e) =>
                  onChangePreferredPlayer(
                    e.target.value === 'auto' ? null : e.target.value
                  )
                }
                className="min-h-[34px] rounded-xl border border-white/15 bg-[#060910] px-2.5 py-1 text-xs text-white focus:border-sky-400 focus:outline-none"
              >
                <option value="auto">Tự động nhận diện tất cả</option>
                {TSUBASA_PLAYERS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} (#{p.number})
                  </option>
                ))}
              </select>
            </label>
          }
        />

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto broadcast-scroll p-4 sm:p-6">
          {tab === 'match' && (
            editingFormation ? (
              <FormationEditor
                initialFormations={formations}
                onApply={(next) => {
                  setFormations(next);
                  saveFormations(next);
                  setEditingFormation(false);
                }}
                onClose={() => setEditingFormation(false)}
              />
            ) : (
              <div className="space-y-5">
                <div className="broadcast-card relative overflow-hidden rounded-2xl border-sky-400/35 bg-gradient-to-br from-[#0F243D] via-[#101827] to-[#231623] p-5 sm:p-8">
                  <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="max-w-2xl space-y-2.5">
                      <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-sky-300">
                        Chạy trực tiếp trên Sân 3D gốc · Paper Strike 3D
                      </p>
                      <h3 className="font-display text-3xl font-extrabold italic tracking-wide text-white sm:text-4xl">
                        Trận Đấu AI vs AI: Nankatsu SC vs World All-Stars
                      </h3>
                      <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
                        Hai đội máy tự đấu với nhau bằng <strong>12 cầu thủ thẻ giấy 3D</strong> ngay trên
                        mặt sân gốc, áp dụng đầy đủ vật lý va chạm, độ bật, gió, thời tiết, phạt góc, sút
                        biên và video tuyệt kỹ 5–10 giây. Camera tự động đi theo cấu hình bạn chọn:
                        <strong> Theo cầu thủ</strong>, <strong>Theo bóng</strong>, <strong>Theo cầu môn</strong> hoặc <strong>Free</strong>.
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-1 font-mono text-[11px] text-slate-300">
                        <span className="rounded-lg border border-sky-400/35 bg-sky-500/12 px-2.5 py-1 text-sky-200 font-bold">
                          Nankatsu: {formations.homePresetId.toUpperCase()}
                        </span>
                        <span className="rounded-lg border border-orange-400/35 bg-orange-500/12 px-2.5 py-1 text-orange-200 font-bold">
                          All-Stars: {formations.awayPresetId.toUpperCase()}
                        </span>
                        <span className="text-slate-400">
                          Vào goal: cả đội về vị trí cũ · GK đội bị ghi bàn cầm bóng
                        </span>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row lg:flex-col">
                      <button
                        type="button"
                        onClick={() => onStart3DMatch?.(formations)}
                        className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-sky-500 px-6 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-sky-500/20 transition-colors hover:bg-sky-400 cursor-pointer whitespace-nowrap"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>Vào Sân 3D Xem Ngay</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingFormation(true)}
                        className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-5 py-2.5 text-xs font-bold text-emerald-200 transition-colors hover:bg-emerald-500/25 cursor-pointer whitespace-nowrap"
                      >
                        <Users className="h-4 w-4" />
                        <span>Sắp xếp đội hình 6v6</span>
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[
                    {
                      title: 'Theo cầu thủ',
                      desc: 'Bám sát phía sau thẻ giấy đang cầm bóng, nhìn thẳng hướng sút.',
                    },
                    {
                      title: 'Theo bóng',
                      desc: 'Camera lướt theo trái bóng trên không và khi bật qua hậu vệ.',
                    },
                    {
                      title: 'Theo cầu môn',
                      desc: 'Đặt góc quay ngay sau khung thành đội phòng ngự nhìn ra sân.',
                    },
                    {
                      title: 'Free (Tự do)',
                      desc: 'Mở khóa xoay, kéo pan và zoom 360° toàn bộ sân vận động 3D.',
                    },
                  ].map((item) => (
                    <div
                      key={item.title}
                      className="broadcast-card rounded-2xl p-4"
                    >
                      <p className="font-display text-lg font-extrabold text-sky-300">
                        {item.title}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-slate-400">
                        {item.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )
          )}

          {tab === 'simulator' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div className="broadcast-card overflow-hidden rounded-2xl">
                  <canvas
                    ref={canvasRef}
                    width={640}
                    height={300}
                    className="h-[240px] w-full object-cover sm:h-[280px]"
                  />
                </div>

                <div
                  className="broadcast-card rounded-2xl p-4"
                  style={{ borderColor: `${liveRecognition.topMatch.skill.auraHex}66` }}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-400">
                        {CATEGORY_VI[liveRecognition.topMatch.skill.category]}
                        <span className="mx-1.5">·</span>
                        {liveRecognition.topMatch.player.name} #
                        {liveRecognition.topMatch.player.number}
                      </p>
                      <h3
                        className="mt-0.5 font-display text-3xl font-extrabold italic tracking-wide"
                        style={{ color: liveRecognition.topMatch.skill.auraHex }}
                      >
                        {liveRecognition.topMatch.skill.name}
                      </h3>
                      <p className="text-xs font-semibold text-slate-200">
                        {liveRecognition.topMatch.skill.viName}
                        {liveRecognition.topMatch.skill.japaneseName
                          ? ` · ${liveRecognition.topMatch.skill.japaneseName}`
                          : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewAuraOverlay({
                            player: liveRecognition.topMatch.player,
                            skill: liveRecognition.topMatch.skill,
                            confidence: liveRecognition.topMatch.confidence,
                            key: Date.now(),
                          })
                        }
                        className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-500/15 px-3 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/25 cursor-pointer whitespace-nowrap"
                      >
                        <Flame className="h-3.5 w-3.5" />
                        <span>Aura &amp; Comic SFX</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewCinematic({
                            player: liveRecognition.topMatch.player,
                            skill: liveRecognition.topMatch.skill,
                          })
                        }
                        className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-orange-500 px-3 py-2 text-xs font-extrabold text-slate-950 hover:bg-orange-400 cursor-pointer whitespace-nowrap"
                      >
                        <Film className="h-3.5 w-3.5" />
                        <span>
                          Xem Video {getSkillEffectSpec(liveRecognition.topMatch.skill.id).recommendedDurationSec}s
                        </span>
                      </button>
                      <div className="text-right">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Độ khớp
                        </p>
                        <p className="font-mono text-2xl font-extrabold tabular-nums text-white">
                          {liveRecognition.topMatch.confidence}%
                        </p>
                      </div>
                    </div>
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                    {liveRecognition.topMatch.skill.description}
                  </p>
                  <p className="mt-1 text-xs italic text-slate-400">
                    “{liveRecognition.topMatch.skill.quote}”
                  </p>

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 border-t border-white/10 pt-2.5 text-[11px] text-slate-300">
                    {liveRecognition.topMatch.reasons.map((r) => (
                      <span key={r}>· {r}</span>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Các chiêu gần giống nhất
                  </p>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {liveRecognition.alternatives.map((alt) => (
                      <button
                        key={alt.skill.id}
                        type="button"
                        onClick={() => handleLoadSkillToSim(alt.skill)}
                        className="broadcast-card rounded-xl p-3 text-left transition-colors hover:border-white/25 cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="truncate font-display text-base font-extrabold"
                            style={{ color: alt.skill.auraHex }}
                          >
                            {alt.skill.name}
                          </span>
                          <span className="font-mono text-xs font-bold tabular-nums text-slate-300">
                            {alt.confidence}%
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-slate-400">
                          {alt.player.name}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between space-y-4 lg:col-span-5">
                <div className="broadcast-card space-y-4 rounded-2xl p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">
                      Thông số cú sút giả lập
                    </h3>
                    <button
                      type="button"
                      onClick={() => setTelemetry(INITIAL_TELEMETRY)}
                      className="flex min-h-[30px] items-center gap-1 rounded-lg px-2 text-xs text-slate-400 hover:bg-white/8 hover:text-white cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Đặt lại</span>
                    </button>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs text-slate-300">
                      <span>Lực sút (Power)</span>
                      <span className="font-mono font-bold tabular-nums text-white">
                        {Math.round(telemetry.power * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={100}
                      value={Math.round(telemetry.power * 100)}
                      onChange={(e) =>
                        setTelemetry((prev) => ({
                          ...prev,
                          power: Number(e.target.value) / 100,
                        }))
                      }
                      className="mt-1.5 w-full accent-orange-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs text-slate-300">
                      <span>Độ xoáy (Spin Trái / Phải)</span>
                      <span className="font-mono font-bold tabular-nums text-white">
                        {Math.round(telemetry.spin * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-100}
                      max={100}
                      value={Math.round(telemetry.spin * 100)}
                      onChange={(e) =>
                        setTelemetry((prev) => ({
                          ...prev,
                          spin: Number(e.target.value) / 100,
                        }))
                      }
                      className="mt-1.5 w-full accent-sky-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs text-slate-300">
                      <span>Độ bổng (Loft)</span>
                      <span className="font-mono font-bold tabular-nums text-white">
                        {Math.round(telemetry.loft * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={Math.round(telemetry.loft * 100)}
                      onChange={(e) =>
                        setTelemetry((prev) => ({
                          ...prev,
                          loft: Number(e.target.value) / 100,
                        }))
                      }
                      className="mt-1.5 w-full accent-emerald-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs text-slate-300">
                      <span>Góc sút (Angle)</span>
                      <span className="font-mono font-bold tabular-nums text-white">
                        {telemetry.angleDeg}°
                      </span>
                    </div>
                    <input
                      type="range"
                      min={-80}
                      max={80}
                      value={telemetry.angleDeg}
                      onChange={(e) =>
                        setTelemetry((prev) => ({
                          ...prev,
                          angleDeg: Number(e.target.value),
                        }))
                      }
                      className="mt-1.5 w-full accent-indigo-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <p className="text-xs text-slate-300">Kiểu tiếp xúc bóng</p>
                    <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl border border-white/10 bg-[#060910] p-1">
                      {TECHNIQUE_LABELS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setTelemetry((prev) => ({
                              ...prev,
                              technique: opt.id,
                            }))
                          }
                          className={`min-h-[34px] rounded-lg py-1.5 text-xs font-bold cursor-pointer ${
                            telemetry.technique === opt.id
                              ? 'bg-sky-600 text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => triggerTestKick()}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sky-600 py-2.5 text-sm font-extrabold text-white transition-colors hover:bg-sky-500 cursor-pointer"
                  >
                    <Play className="h-4 w-4" />
                    <span>Sút thử &amp; nhận diện skill</span>
                  </button>
                </div>

                <div className="broadcast-card rounded-2xl p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Lịch sử cú sút thử ({history.length})
                  </p>
                  {history.length === 0 ? (
                    <p className="mt-2 text-xs text-slate-500">
                      Nhấn “Sút thử” hoặc chọn một skill trong mục Cầu thủ để xem hiệu ứng.
                    </p>
                  ) : (
                    <div className="mt-2 space-y-1.5">
                      {history.map((item, idx) => (
                        <div
                          key={`${item.detectedAt}_${idx}`}
                          className="flex items-center justify-between border-b border-white/6 pb-1.5 text-xs last:border-b-0 last:pb-0"
                        >
                          <span
                            className="font-bold"
                            style={{ color: item.topMatch.skill.auraHex }}
                          >
                            {item.topMatch.skill.name}
                          </span>
                          <span className="font-mono tabular-nums text-slate-400">
                            {item.topMatch.player.name} · {item.topMatch.confidence}%
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {lastKickResult && (
                    <p className="mt-2 text-[11px] text-slate-400">
                      Gần nhất: {lastKickResult.topMatch.skill.viName}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'roster' && (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Danh sách cầu thủ Tsubasa với khung ánh kim & hào quang nguyên tố */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-7">
                {TSUBASA_PLAYERS.map((p) => {
                  const active = p.id === selectedRosterId;
                  const auraHex = p.skills[0]?.auraHex ?? '#38BDF8';
                  const isAce = p.ovr >= 94;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedRosterId(p.id)}
                      className={`broadcast-card group relative flex min-h-[92px] items-center gap-3.5 overflow-hidden rounded-2xl p-3.5 text-left transition-all cursor-pointer ${
                        active ? 'bg-sky-500/12' : 'hover:border-white/25'
                      }`}
                      style={{
                        borderColor: active ? auraHex : `${auraHex}42`,
                        boxShadow: active
                          ? `0 0 24px ${auraHex}2E, inset 0 1px 0 ${auraHex}45`
                          : `inset 0 1px 0 ${auraHex}20`,
                      }}
                    >
                      {/* Metallic anime card emblem */}
                      <div
                        className="relative flex h-16 w-14 shrink-0 flex-col items-center justify-center overflow-hidden rounded-xl border-2 shadow-lg transition-transform duration-200 group-hover:scale-[1.04]"
                        style={{
                          background: `linear-gradient(155deg, ${p.jerseyPrimary}, ${p.jerseySecondary})`,
                          borderColor: isAce ? '#F59E0B' : auraHex,
                          color: p.textColor ?? '#FFFFFF',
                        }}
                      >
                        <div className="card-foil-sweep pointer-events-none absolute inset-0" />
                        <span className="relative z-10 font-mono text-[9px] font-extrabold tracking-wider opacity-90">
                          {p.position}
                        </span>
                        <span className="relative z-10 font-display text-2xl font-extrabold leading-none">
                          {p.number}
                        </span>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-display text-lg font-extrabold text-white">
                            {p.name}
                          </span>
                          <span
                            className="shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-xs font-extrabold tabular-nums"
                            style={{
                              borderColor: `${auraHex}55`,
                              color: isAce ? '#FCD34D' : auraHex,
                              backgroundColor: 'rgba(6, 9, 16, 0.7)',
                            }}
                          >
                            {p.ovr}
                          </span>
                        </div>
                        <p className="truncate text-[11px] font-medium text-slate-300">
                          {p.team}
                        </p>
                        <p
                          className="mt-0.5 truncate text-[11px] font-semibold"
                          style={{ color: auraHex }}
                        >
                          {p.skills[0]?.name} · {p.skills.length} skill
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Chi tiết cầu thủ & Skill */}
              <div
                className="broadcast-card space-y-4 rounded-2xl p-5 lg:col-span-5"
                style={{
                  borderColor: `${selectedPrimaryAura}55`,
                  boxShadow: `0 12px 32px rgba(0,0,0,0.45), inset 0 1px 0 ${selectedPrimaryAura}35`,
                }}
              >
                <div className="flex items-center gap-4">
                  <div
                    className="relative flex h-20 w-16 shrink-0 flex-col items-center justify-center overflow-hidden rounded-xl border-2 shadow-xl"
                    style={{
                      background: `linear-gradient(155deg, ${selectedPlayer.jerseyPrimary}, ${selectedPlayer.jerseySecondary})`,
                      borderColor: selectedPrimaryAura,
                      color: selectedPlayer.textColor ?? '#FFFFFF',
                    }}
                  >
                    <div className="card-foil-sweep pointer-events-none absolute inset-0" />
                    <span className="relative z-10 font-mono text-[10px] font-extrabold">
                      {selectedPlayer.position}
                    </span>
                    <span className="relative z-10 font-display text-3xl font-extrabold leading-none">
                      {selectedPlayer.number}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate font-display text-2xl font-extrabold text-white">
                        {selectedPlayer.name}
                      </h3>
                      <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 font-mono text-xs font-extrabold text-amber-300 tabular-nums">
                        OVR {selectedPlayer.ovr}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-sky-300">
                      {selectedPlayer.viNickname}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {selectedPlayer.team} · {selectedPlayer.nationality}
                    </p>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-300">
                  {selectedPlayer.bio}
                </p>

                <div className="space-y-2 border-y border-white/10 py-3">
                  {[
                    { label: 'Lực sút', val: selectedPlayer.stats.power, color: '#F97316' },
                    { label: 'Độ xoáy', val: selectedPlayer.stats.curve, color: '#38BDF8' },
                    { label: 'Kỹ thuật', val: selectedPlayer.stats.technique, color: '#34D399' },
                    { label: 'Tốc độ', val: selectedPlayer.stats.speed, color: '#A78BFA' },
                  ].map((st) => (
                    <div key={st.label} className="flex items-center gap-3 text-xs">
                      <span className="w-16 text-slate-400">{st.label}</span>
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#060910]">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${st.val}%`, backgroundColor: st.color }}
                        />
                      </div>
                      <span className="w-7 text-right font-mono font-bold tabular-nums text-white">
                        {st.val}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="space-y-2.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-white">
                    Tuyệt kỹ đặc trưng
                  </p>
                  {selectedPlayer.skills.map((skill) => (
                    <div
                      key={skill.id}
                      className="rounded-xl border border-white/10 bg-[#080C14] p-3.5"
                      style={{ borderColor: `${skill.auraHex}38` }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p
                            className="font-display text-lg font-extrabold leading-tight"
                            style={{ color: skill.auraHex }}
                          >
                            {skill.name}
                          </p>
                          <p className="text-[11px] font-medium text-slate-300">
                            {skill.viName}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewCinematic({
                                player: selectedPlayer,
                                skill,
                              })
                            }
                            className="flex min-h-[34px] items-center gap-1 rounded-lg border border-orange-400/40 bg-orange-500/15 px-2.5 py-1.5 text-[11px] font-bold text-orange-200 hover:bg-orange-500/25 cursor-pointer whitespace-nowrap"
                          >
                            <Film className="h-3 w-3" />
                            <span>Video</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleLoadSkillToSim(skill)}
                            className="min-h-[34px] rounded-lg bg-sky-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-sky-500 cursor-pointer whitespace-nowrap"
                          >
                            Thử skill
                          </button>
                        </div>
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                        {skill.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'rules' && (
            <div className="space-y-5">
              <div className="broadcast-card rounded-2xl border-amber-400/25 p-5">
                <h3 className="font-display text-2xl font-extrabold text-white">
                  Định nghĩa Sút biên, Phạt góc &amp; Tình huống bóng chết
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  Lưu ý kiểm tra mã nguồn: Game gốc <strong>Paper Strike 3D</strong> hiện
                  chỉ có xử lý bóng ra ngoài biên (<code>out_of_bounds</code>),{' '}
                  <strong>chưa có</strong> luật sút biên, phạt góc hay phát bóng lên. Toàn
                  bộ 4 luật dưới đây đã được định nghĩa chuẩn và chạy trực tiếp trong chế
                  độ <strong>Trận đấu AI vs AI</strong> (xem thêm tại{' '}
                  <code>docs/TSUBASA_SKILL_EFFECTS.md</code>).
                </p>
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {SET_PIECE_RULES.map((rule) => (
                    <div
                      key={rule.type}
                      className="space-y-1.5 rounded-xl border border-white/10 bg-[#080C14] p-4"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <h4 className="font-display text-lg font-extrabold text-white">
                          {rule.viName}
                        </h4>
                        <span className="font-mono text-[11px] text-sky-300">
                          {rule.enName}
                        </span>
                      </div>
                      <p className="text-xs text-slate-300">
                        <strong className="text-slate-100">Kích hoạt:</strong> {rule.trigger}
                      </p>
                      <p className="text-xs text-slate-300">
                        <strong className="text-slate-100">Vị trí đặt bóng:</strong> {rule.restartSpot}
                      </p>
                      <p className="text-xs text-slate-400">
                        <strong className="text-slate-200">Cách xử lý AI:</strong> {rule.behavior}
                      </p>
                      <p className="text-[11px] text-amber-200/90">
                        Hiệu ứng: {rule.vfxHint}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="broadcast-card rounded-2xl p-5">
                <h3 className="font-display text-2xl font-extrabold text-white">
                  Đặc tả Hiệu ứng (VFX) &amp; Video Cut-in cho {ALL_TSUBASA_SKILLS.length} Skill
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Mỗi tuyệt kỹ gồm 3 hồi cắt cảnh (5–10 giây) trước khi tung cú sút kèm vệt bóng, hạt sáng và độ rung riêng trên sân.
                </p>
                <div className="mt-4 overflow-x-auto broadcast-scroll">
                  <table className="w-full min-w-[760px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                        <th className="py-2 pr-3">Skill / Cầu thủ</th>
                        <th className="py-2 pr-3">Thời lượng</th>
                        <th className="py-2 pr-3">Vệt bóng &amp; Hạt</th>
                        <th className="py-2 pr-3">Chỉ số quỹ đạo</th>
                        <th className="py-2 pr-3">Mô tả hiệu ứng video</th>
                        <th className="py-2 text-right">Xem thử</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8 text-slate-300">
                      {ALL_TSUBASA_SKILLS.map(({ player, skill }) => {
                        const spec = getSkillEffectSpec(skill.id);
                        return (
                          <tr key={skill.id} className="align-top">
                            <td className="py-3 pr-3">
                              <p
                                className="font-display text-base font-extrabold"
                                style={{ color: spec.primaryColor }}
                              >
                                {skill.name}
                              </p>
                              <p className="text-[11px] text-slate-400">{player.name}</p>
                            </td>
                            <td className="py-3 pr-3 font-mono tabular-nums text-white whitespace-nowrap">
                              {spec.recommendedDurationSec.toFixed(1)}s
                            </td>
                            <td className="py-3 pr-3 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                              {spec.pitchVfx.trailStyle} · {spec.pitchVfx.particleCount} hạt · rung {Math.round(spec.pitchVfx.screenShakeIntensity * 100)}%
                            </td>
                            <td className="py-3 pr-3 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                              x{spec.ballSpeedMultiplier} · xoáy {spec.curveForce} · rơi {spec.lateDropFactor}
                            </td>
                            <td className="max-w-xs py-3 pr-3 text-[11px] text-slate-300">
                              {spec.cinematicMotif}
                            </td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setPreviewCinematic({ player, skill })}
                                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-orange-400/40 bg-orange-500/20 px-2.5 py-1 text-[11px] font-bold text-orange-200 hover:bg-orange-500/30 cursor-pointer whitespace-nowrap"
                              >
                                <Film className="h-3 w-3" />
                                <span>Xem</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'overlay' && (
            <div className="mx-auto max-w-2xl space-y-5">
              <div className="broadcast-card rounded-2xl p-6">
                <h3 className="font-display text-2xl font-extrabold text-white">
                  Nhận diện Skill khi sút trên bàn 3D
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Khi bật chế độ này, một bảng Radar nhỏ gọn sẽ xuất hiện ở góc trái
                  màn hình khi bạn chơi Paper Strike 3D. Mọi thông số vật lý, quy
                  tắc thắng/thua và bảng điểm của game gốc đều được giữ nguyên hoàn
                  toàn — bộ nhận diện chỉ đọc góc đặt thẻ, cạnh chạm, độ bổng và lực
                  sút để hô tên tuyệt kỹ Captain Tsubasa tương ứng.
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
                  <div>
                    <p className="text-sm font-bold text-white">
                      Trạng thái: {overlayEnabled ? 'Đang bật' : 'Đang tắt'}
                    </p>
                    <p className="text-xs text-slate-400">
                      Mặc định tắt để giữ nguyên trải nghiệm gốc.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleOverlay(!overlayEnabled)}
                    className={`min-h-[42px] rounded-xl px-5 py-2.5 text-xs font-extrabold cursor-pointer ${
                      overlayEnabled
                        ? 'bg-rose-600 text-white hover:bg-rose-500'
                        : 'bg-sky-600 text-white hover:bg-sky-500'
                    }`}
                  >
                    {overlayEnabled ? 'Tắt nhận diện 3D' : 'Bật nhận diện khi sút 3D'}
                  </button>
                </div>
              </div>

              <div className="broadcast-card space-y-2 rounded-2xl p-5 text-xs text-slate-300">
                <p className="font-bold text-white">Gợi ý tạo skill trên sân 3D</p>
                <p>· <strong>Drive Shot</strong>: Đặt thẻ gần bóng (bổng 50–80%), chọn kỹ thuật <strong>Dip</strong>, lực 75–88%.</p>
                <p>· <strong>Tiger Shot</strong>: Đặt thẻ xa bóng (bổng thấp), sút thẳng lực mạnh &gt;86%.</p>
                <p>· <strong>Razor Shot</strong>: Chỉnh <strong>Edge L/R</strong> tối đa, xoay góc 35–65°, lực trung bình cao.</p>
                <p>· <strong>Kaiser Knuckle</strong>: Chọn kỹ thuật <strong>Knuck</strong>, lực 75–92%, sút chính diện.</p>
              </div>
            </div>
          )}
        </div>
      </BroadcastModal>

      {previewCinematic && (
        <TsubasaSkillCinematic
          player={previewCinematic.player}
          skill={previewCinematic.skill}
          muted={cinematicMuted}
          onToggleMute={() => setCinematicMuted((m) => !m)}
          onComplete={() => setPreviewCinematic(null)}
        />
      )}

      {previewAuraOverlay && (
        <div className="fixed inset-0 z-50 pointer-events-none">
          <TsubasaAnimeVfxOverlay
            player={previewAuraOverlay.player}
            skill={previewAuraOverlay.skill}
            confidence={previewAuraOverlay.confidence}
            triggerKey={previewAuraOverlay.key}
            durationMs={3400}
            onComplete={() => setPreviewAuraOverlay(null)}
          />
        </div>
      )}
    </>
  );
};
