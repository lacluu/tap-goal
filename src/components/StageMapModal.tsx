import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Flame,
  Grid,
  Loader2,
  Map as MapIcon,
  Play,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { GameController } from '../controllers/GameController';
import {
  CustomLevelData,
  GOAL_BLOCKER_LABELS,
  LevelData,
  SaveData,
} from '../types/game';
import { MapThumbnail } from './MapThumbnail';

interface StageMapModalProps {
  levels: LevelData[];
  currentLevel: LevelData;
  saveData: SaveData;
  controller: GameController | null;
  onSelectLevel: (levelId: number) => void;
  onPlayCustomLevel: (custom: CustomLevelData) => void;
  onOpenEditor: (custom?: CustomLevelData) => void;
  onDeleteCustomLevel: (customId: string) => void;
  onClose: () => void;
}

const CHAPTER_LABELS = [
  { label: 'Chương 1', range: [1, 15] as const },
  { label: 'Chương 2', range: [16, 25] as const },
  { label: 'Chương 3', range: [26, 35] as const },
  { label: 'Chương 4', range: [36, 45] as const },
  { label: 'Chương 5', range: [46, 55] as const },
  { label: 'Chương 6', range: [56, 65] as const },
  { label: 'Chương 7', range: [66, 70] as const },
  { label: 'Chương 8', range: [71, 80] as const },
];

function getChapterLabel(levelId: number): string {
  const found = CHAPTER_LABELS.find(
    (c) => levelId >= c.range[0] && levelId <= c.range[1]
  );
  return found?.label ?? 'Campaign';
}

function getStaticThumbUrl(levelId: number): string {
  return `/assets/stages/stage_${String(levelId).padStart(2, '0')}.jpg`;
}

// Module-level memory cache for live WebGL-captured thumbnails during the session
const liveThumbCache = new Map<number, string>();

// Layout constants for the winding isometric S-curve map (stage 1 at bottom -> 80 at top)
const MAP_W = 540;
const STEP_Y = 74;
const BOTTOM_PAD = 110;
const TOP_PAD = 120;

interface NodeCoord {
  id: number;
  x: number;
  y: number;
}

function computeNodeCoords(count: number): { coords: NodeCoord[]; height: number } {
  const height = TOP_PAD + BOTTOM_PAD + Math.max(0, count - 1) * STEP_Y;
  const centerX = MAP_W / 2;
  const amp = 148;
  const coords: NodeCoord[] = [];
  for (let i = 0; i < count; i++) {
    // Stage 1 sits at the bottom, climbing upward along a smooth diagonal S-curve
    const wave = Math.sin(i * 0.62 + 0.35);
    const x = centerX + wave * amp;
    const y = height - BOTTOM_PAD - i * STEP_Y;
    coords.push({ id: i + 1, x, y });
  }
  return { coords, height };
}

/** Flat-shaded isometric wooden dugout/hut prop matching the reference style */
const IsoDugoutProp: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x}, ${y})`}>
    <ellipse cx={0} cy={22} rx={44} ry={16} fill="rgba(0,0,0,0.22)" />
    {/* Walls */}
    <polygon points="-32,-8 0,8 0,28 -32,12" fill="#B57B44" stroke="#6E4420" strokeWidth="1.5" />
    <polygon points="0,8 32,-8 32,12 0,28" fill="#8C592E" stroke="#5A3618" strokeWidth="1.5" />
    {/* Horizontal timber seams */}
    <line x1="-32" y1="2" x2="0" y2="18" stroke="#7A4C24" strokeWidth="1" opacity="0.7" />
    <line x1="0" y1="18" x2="32" y2="2" stroke="#5E3818" strokeWidth="1" opacity="0.7" />
    {/* Door */}
    <polygon points="-18,3 -6,9 -6,23 -18,17" fill="#3D2612" stroke="#D9B98B" strokeWidth="1.2" />
    <circle cx="-9" cy="14" r="1.4" fill="#FACC15" />
    {/* Window */}
    <polygon points="10,4 22,-2 22,8 10,14" fill="#E0F2FE" opacity="0.75" stroke="#5A3618" strokeWidth="1.2" />
    {/* Pitched roof */}
    <polygon points="-38,-6 0,-30 38,-6 0,12" fill="#7D4A27" stroke="#4D2B14" strokeWidth="1.6" />
    <polygon points="0,-30 38,-6 0,12" fill="#63381B" opacity="0.45" />
    {/* Chimney */}
    <polygon points="12,-24 22,-29 22,-16 12,-11" fill="#94A3B8" stroke="#475569" strokeWidth="1.2" />
    <polygon points="12,-24 22,-29 14,-33 4,-28" fill="#CBD5E1" stroke="#475569" strokeWidth="1" />
  </g>
);

/** Isometric wooden bench + mini tactics board prop */
const IsoBenchProp: React.FC<{ x: number; y: number }> = ({ x, y }) => (
  <g transform={`translate(${x}, ${y})`}>
    <ellipse cx={0} cy={12} rx={36} ry={12} fill="rgba(0,0,0,0.2)" />
    {/* Legs */}
    <line x1="-22" y1="4" x2="-22" y2="16" stroke="#5C3618" strokeWidth="4" />
    <line x1="18" y1="-10" x2="18" y2="4" stroke="#5C3618" strokeWidth="4" />
    {/* Seat */}
    <polygon points="-28,2 16,-18 28,-12 -16,8" fill="#C48A4D" stroke="#6B3F1D" strokeWidth="1.3" />
    {/* Backrest */}
    <polygon points="-32,-8 12,-28 16,-20 -28,0" fill="#A66E36" stroke="#5C3618" strokeWidth="1.3" />
    {/* Tiny tactics board resting on bench */}
    <polygon points="-12,-2 4,-10 12,-5 -4,3" fill="#166534" stroke="#F8FAFC" strokeWidth="1.2" />
  </g>
);

/** Isometric tree & bush cluster prop */
const IsoTreeProp: React.FC<{ x: number; y: number; scale?: number }> = ({
  x,
  y,
  scale = 1,
}) => (
  <g transform={`translate(${x}, ${y}) scale(${scale})`}>
    <ellipse cx={0} cy={14} rx={22} ry={9} fill="rgba(0,0,0,0.22)" />
    <rect x={-4} y={-4} width={8} height={18} rx={2} fill="#784824" stroke="#4D2C13" strokeWidth="1.2" />
    <circle cx={0} cy={-16} r={19} fill="#3F8F45" stroke="#225A28" strokeWidth="1.4" />
    <circle cx={-8} cy={-12} r={12} fill="#4DA851" opacity="0.7" />
    <circle cx={7} cy={-22} r={9} fill="#65BE60" opacity="0.55" />
  </g>
);

/** Corner flag prop */
const IsoFlagProp: React.FC<{ x: number; y: number; color?: string }> = ({
  x,
  y,
  color = '#F59E0B',
}) => (
  <g transform={`translate(${x}, ${y})`}>
    <ellipse cx={0} cy={8} rx={10} ry={4} fill="rgba(0,0,0,0.22)" />
    <line x1={0} y1={8} x2={0} y2={-22} stroke="#F8FAFC" strokeWidth="2.5" strokeLinecap="round" />
    <polygon points="0,-22 18,-15 0,-9" fill={color} stroke="#FFFFFF" strokeWidth="1" />
  </g>
);

export const StageMapModal: React.FC<StageMapModalProps> = ({
  levels,
  currentLevel,
  saveData,
  controller,
  onSelectLevel,
  onPlayCustomLevel,
  onOpenEditor,
  onDeleteCustomLevel,
  onClose,
}) => {
  const [tab, setTab] = useState<'campaign' | 'custom'>('campaign');
  const [leftView, setLeftView] = useState<'map' | 'grid'>('map');

  // Highest completed stage (based on saved stars / records)
  const { highestCompleted, completedCount, totalStars } = useMemo(() => {
    let maxDone = 0;
    let count = 0;
    let stars = 0;
    for (const lvl of levels) {
      const rec = saveData.levels[lvl.id];
      if (rec && rec.stars > 0) {
        count += 1;
        stars += rec.stars;
        if (lvl.id > maxDone) maxDone = lvl.id;
      }
    }
    return { highestCompleted: maxDone, completedCount: count, totalStars: stars };
  }, [levels, saveData.levels]);

  // Where the soccer ball hops to on open: highest completed stage (or 1 if none yet)
  const ballHomeStageId = Math.max(1, Math.min(levels.length, highestCompleted || 1));

  const [selectedStageId, setSelectedStageId] = useState<number>(() => {
    if (!currentLevel.isCustom && currentLevel.id >= 1 && currentLevel.id <= levels.length) {
      return currentLevel.id;
    }
    return Math.min(levels.length, (highestCompleted || 0) + 1);
  });

  // Animated ball position (starts a couple stages below and hops up to ballHomeStageId!)
  const [ballStageId, setBallStageId] = useState<number>(() =>
    Math.max(1, ballHomeStageId - 2)
  );

  // Real 3D screenshot state for the currently selected stage
  const [thumbSrc, setThumbSrc] = useState<string | null>(null);
  const [thumbSourceType, setThumbSourceType] = useState<'static' | 'live' | 'loading' | 'none'>('loading');
  const [thumbVersion, setThumbVersion] = useState<number>(0);

  // Batch capture-and-save state (all 80 stages -> public/assets/stages/stage_XX.jpg)
  const [isBatchCapturing, setIsBatchCapturing] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number; saved: number; message: string }>({
    done: 0,
    total: 80,
    saved: 0,
    message: '',
  });
  const cancelBatchRef = useRef(false);

  const mapScrollRef = useRef<HTMLDivElement | null>(null);

  const { coords, height: mapHeight } = useMemo(
    () => computeNodeCoords(levels.length),
    [levels.length]
  );

  const selectedLevel = useMemo(
    () => levels.find((l) => l.id === selectedStageId) ?? levels[0],
    [levels, selectedStageId]
  );

  const selectedProg = saveData.levels[selectedLevel.id];

  // Auto-scroll left isometric map to the highest completed stage and hop the ball upward!
  useEffect(() => {
    if (tab !== 'campaign' || leftView !== 'map') return;
    const targetCoord = coords.find((c) => c.id === ballHomeStageId) ?? coords[0];
    if (targetCoord && mapScrollRef.current) {
      const container = mapScrollRef.current;
      const desiredTop = Math.max(0, targetCoord.y - container.clientHeight * 0.56);
      container.scrollTo({ top: desiredTop, behavior: 'smooth' });
    }

    // Sequentially hop the ball up to highestCompleted stage
    const startId = Math.max(1, ballHomeStageId - 2);
    if (startId === ballHomeStageId) {
      setBallStageId(ballHomeStageId);
      return;
    }

    let step = startId;
    setBallStageId(step);
    const timer = window.setInterval(() => {
      step += 1;
      setBallStageId(step);
      if (step >= ballHomeStageId) {
        window.clearInterval(timer);
      }
    }, 340);

    return () => window.clearInterval(timer);
  }, [ballHomeStageId, coords, tab, leftView]);

  // Load real 3D screenshot for selected stage:
  // 1) Try bundled static image (/assets/stages/stage_XX.jpg)
  // 2) Fallback immediately to live WebGL screenshot via controller.captureStageThumbnail()
  useEffect(() => {
    if (tab !== 'campaign') return;
    let cancelled = false;

    const cached = liveThumbCache.get(selectedStageId);
    const staticUrl = `${getStaticThumbUrl(selectedStageId)}${thumbVersion ? `?v=${thumbVersion}` : ''}`;

    const captureFallback = () => {
      if (cancelled) return;
      if (cached) {
        setThumbSrc(cached);
        setThumbSourceType('live');
        return;
      }
      setThumbSourceType('loading');
      // Defer one tick so UI paints loading state cleanly before synchronous WebGL snapshot
      window.setTimeout(() => {
        if (cancelled) return;
        const shot = controller?.captureStageThumbnail(selectedStageId) ?? null;
        if (cancelled) return;
        if (shot) {
          liveThumbCache.set(selectedStageId, shot);
          setThumbSrc(shot);
          setThumbSourceType('live');
        } else {
          setThumbSrc(null);
          setThumbSourceType('none');
        }
      }, 40);
    };

    const probe = new Image();
    probe.onload = () => {
      if (cancelled) return;
      setThumbSrc(staticUrl);
      setThumbSourceType('static');
    };
    probe.onerror = captureFallback;
    probe.src = staticUrl;

    return () => {
      cancelled = true;
    };
  }, [selectedStageId, controller, tab, thumbVersion]);

  const handleNodeClick = useCallback(
    (id: number) => {
      controller?.audioManager.playUiTick();
      setSelectedStageId(id);
    },
    [controller]
  );

  const handleJumpChapter = (firstId: number) => {
    setSelectedStageId(firstId);
    setLeftView('map');
    const c = coords.find((n) => n.id === firstId);
    if (c && mapScrollRef.current) {
      mapScrollRef.current.scrollTo({
        top: Math.max(0, c.y - mapScrollRef.current.clientHeight * 0.52),
        behavior: 'smooth',
      });
    }
  };

  // Capture all 80 real 3D level screenshots and save them into public/assets/stages/ via dev endpoint
  const handleCaptureAll80 = async () => {
    if (!controller || isBatchCapturing) return;
    cancelBatchRef.current = false;
    setIsBatchCapturing(true);
    setBatchProgress({
      done: 0,
      total: levels.length,
      saved: 0,
      message: 'Đang chụp ảnh thực tế từ sân 3D...',
    });

    let savedCount = 0;
    let endpointAvailable = true;

    for (let i = 0; i < levels.length; i++) {
      if (cancelBatchRef.current) break;
      const lvl = levels[i];
      const dataUrl = controller.captureStageThumbnail(lvl.id, 640, 400);
      if (dataUrl) {
        liveThumbCache.set(lvl.id, dataUrl);
        if (endpointAvailable) {
          try {
            const resp = await fetch('/api/save-stage-thumbnail', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ levelId: lvl.id, dataUrl }),
            });
            if (resp.ok) {
              savedCount += 1;
            } else if (resp.status === 404 || resp.status === 405) {
              endpointAvailable = false;
            }
          } catch {
            endpointAvailable = false;
          }
        }
      }

      setBatchProgress({
        done: i + 1,
        total: levels.length,
        saved: savedCount,
        message: endpointAvailable
          ? `Đã chụp ${i + 1}/${levels.length} · Lưu vào dự án: ${savedCount}`
          : `Đã chụp ${i + 1}/${levels.length} (đã lưu bộ nhớ trình duyệt)`,
      });

      // Yield a frame so progress bar stays responsive
      await new Promise((r) => window.setTimeout(r, 16));
    }

    setIsBatchCapturing(false);
    setThumbVersion((v) => v + 1);
    setBatchProgress((prev) => ({
      ...prev,
      message: cancelBatchRef.current
        ? `Đã dừng ở ${prev.done}/${prev.total} ảnh`
        : savedCount > 0
        ? `Hoàn tất! Đã lưu ${savedCount} ảnh 3D thật vào public/assets/stages/`
        : `Đã chụp xong ${prev.done}/${prev.total} ảnh 3D thật vào bộ nhớ phiên`,
    }));
  };

  const ballCoord = coords.find((c) => c.id === ballStageId) ?? coords[0];
  const progressPct = Math.round((completedCount / Math.max(1, levels.length)) * 100);

  // Build smooth SVG path polyline through node centers
  const pathPoints = useMemo(
    () => coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' '),
    [coords]
  );

  // Deterministic isometric props tucked cleanly along the flanks of the S-curve
  const propsList = useMemo(() => {
    const items: Array<{ kind: 'dugout' | 'bench' | 'tree' | 'flag'; x: number; y: number; scale?: number; color?: string }> = [];
    for (let i = 2; i < coords.length; i += 4) {
      const node = coords[i];
      const placeLeft = node.x > MAP_W / 2;
      const px = placeLeft ? Math.max(76, node.x - 190) : Math.min(MAP_W - 76, node.x + 190);
      const py = node.y - 6;
      const mod = (i / 4) % 4;
      if (mod === 0) items.push({ kind: 'dugout', x: px, y: py });
      else if (mod === 1) items.push({ kind: 'bench', x: px, y: py });
      else if (mod === 2) items.push({ kind: 'tree', x: px, y: py, scale: 1.05 });
      else items.push({ kind: 'flag', x: px, y: py, color: i % 8 === 0 ? '#38BDF8' : '#F59E0B' });
    }
    return items;
  }, [coords]);

  const defenderCount = selectedLevel.obstacles.filter((o) => o.role === 'defender').length;
  const hasKeeper = selectedLevel.obstacles.some((o) => o.role === 'keeper');
  const hasTeammate = selectedLevel.obstacles.some((o) => o.role === 'teammate');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-4 backdrop-blur-xs">
      <div className="flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#12161F] shadow-2xl">
        {/* Top Modal Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#161B24] px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-2xl font-extrabold tracking-wide text-white leading-none">
              Bản Đồ Stage
            </h2>
            <div className="flex items-center gap-1 rounded-lg bg-[#0B0E14] p-1">
              <button
                type="button"
                onClick={() => setTab('campaign')}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'campaign'
                    ? 'bg-[#65A30D] text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Campaign ({levels.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('custom')}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'custom'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Bản đồ tự tạo ({saveData.customLevels.length})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenEditor();
              }}
              className="flex items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-400 cursor-pointer whitespace-nowrap"
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>Tạo Map Mới</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bản đồ"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {tab === 'custom' ? (
          /* Custom Maps Tab (preserved cleanly) */
          <div className="flex-1 overflow-y-auto p-5">
            {saveData.customLevels.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#0B0E14] py-16 text-center">
                <MapIcon className="h-9 w-9 text-slate-500" />
                <p className="mt-3 text-sm font-medium text-slate-200">
                  Chưa có bản đồ tự tạo nào trên thiết bị này
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Nhấn &ldquo;Tạo Map Mới&rdquo; để tự xếp hậu vệ giấy, thủ môn và khung thành.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {saveData.customLevels.map((c) => (
                  <div
                    key={c.customId}
                    className="flex gap-3 rounded-xl border border-white/10 bg-[#0B0E14] p-3"
                  >
                    <MapThumbnail
                      ballStart={c.ballStart}
                      obstacles={c.obstacles}
                      sideRails={c.sideRails}
                      goalBlocker={c.goalBlocker}
                      className="h-24 w-16 shrink-0 border border-white/10"
                    />
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <p className="truncate font-display text-lg font-bold text-white">
                          {c.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {c.obstacles.length} mảnh · {GOAL_BLOCKER_LABELS[c.goalBlocker]}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onPlayCustomLevel(c)}
                          className="flex flex-1 items-center justify-center gap-1 rounded-md bg-blue-600 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>Chơi</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenEditor(c);
                          }}
                          className="rounded-md border border-white/15 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 cursor-pointer"
                        >
                          Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteCustomLevel(c.customId)}
                          className="rounded-md border border-red-400/25 px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-500/20 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Split 2-Column Campaign View: LEFT = Isometric Stage Map, RIGHT = Real 3D Screenshot Thumbnail */
          <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-12">
            {/* LEFT COLUMN: Isometric Winding Stage Map (inspired by Chess.com Puzzles reference) */}
            <div className="flex min-h-0 flex-col border-b border-white/10 lg:col-span-6 lg:border-b-0 lg:border-r bg-[#1A4D2B]">
              {/* Chapter quick jump bar */}
              <div className="flex items-center gap-1 overflow-x-auto border-b border-black/25 bg-[#163621] px-3 py-2">
                {CHAPTER_LABELS.map((ch) => {
                  const active =
                    selectedStageId >= ch.range[0] && selectedStageId <= ch.range[1];
                  return (
                    <button
                      key={ch.label}
                      type="button"
                      onClick={() => handleJumpChapter(ch.range[0])}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-[#7CB342] text-slate-950'
                          : 'bg-black/20 text-emerald-100/80 hover:bg-black/35 hover:text-white'
                      }`}
                    >
                      {ch.label}
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Map Canvas OR Compact Grid List */}
              {leftView === 'map' ? (
                <div
                  ref={mapScrollRef}
                  className="relative min-h-[280px] flex-1 overflow-y-auto overflow-x-hidden"
                  style={{
                    backgroundColor: '#1E5631',
                    backgroundImage: `
                      linear-gradient(45deg, rgba(255,255,255,0.055) 25%, transparent 25%),
                      linear-gradient(-45deg, rgba(255,255,255,0.055) 25%, transparent 25%),
                      linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.055) 75%),
                      linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.055) 75%)
                    `,
                    backgroundSize: '84px 84px',
                    backgroundPosition: '0 0, 0 42px, 42px -42px, -42px 0',
                  }}
                >
                  <div className="relative mx-auto" style={{ width: MAP_W, maxWidth: '100%', height: mapHeight }}>
                    <svg
                      viewBox={`0 0 ${MAP_W} ${mapHeight}`}
                      className="h-full w-full select-none"
                    >
                      {/* Subtle soft path trail beneath the wooden stepping pads */}
                      <polyline
                        points={pathPoints}
                        fill="none"
                        stroke="rgba(12, 34, 19, 0.36)"
                        strokeWidth={22}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <polyline
                        points={pathPoints}
                        fill="none"
                        stroke="rgba(238, 216, 168, 0.22)"
                        strokeWidth={4}
                        strokeDasharray="8 10"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />

                      {/* Isometric Props along the path */}
                      {propsList.map((prop, idx) => {
                        if (prop.kind === 'dugout') {
                          return <IsoDugoutProp key={idx} x={prop.x} y={prop.y} />;
                        }
                        if (prop.kind === 'bench') {
                          return <IsoBenchProp key={idx} x={prop.x} y={prop.y} />;
                        }
                        if (prop.kind === 'tree') {
                          return <IsoTreeProp key={idx} x={prop.x} y={prop.y} scale={prop.scale} />;
                        }
                        return <IsoFlagProp key={idx} x={prop.x} y={prop.y} color={prop.color} />;
                      })}

                      {/* Stage Stepping-Stone Pads (1..80) */}
                      {coords.map((node) => {
                        const lvl = levels[node.id - 1];
                        const prog = saveData.levels[lvl.id];
                        const done = Boolean(prog && prog.stars > 0);
                        const isSelected = node.id === selectedStageId;
                        const isHighest = node.id === highestCompleted && highestCompleted > 0;

                        const topFill = done ? '#5BB543' : '#EED8A8';
                        const sideFill = done ? '#2E7D32' : '#7A4B25';
                        const sideDark = done ? '#1B5E20' : '#573317';
                        const innerRing = done ? '#3D8E38' : '#C9AA73';
                        const strokeColor = isSelected
                          ? '#FDE047'
                          : isHighest
                          ? '#FFFFFF'
                          : done
                          ? '#1E5B24'
                          : '#593418';

                        return (
                          <g
                            key={node.id}
                            transform={`translate(${node.x}, ${node.y})`}
                            onClick={() => handleNodeClick(node.id)}
                            className="cursor-pointer"
                            role="button"
                            aria-label={`Stage ${node.id}: ${lvl.title}`}
                          >
                            {/* Ground drop shadow */}
                            <ellipse cx={0} cy={14} rx={36} ry={17} fill="rgba(0,0,0,0.32)" />

                            {/* Selected golden halo */}
                            {isSelected && (
                              <polygon
                                points="0,-24 41,0 0,24 -41,0"
                                fill="none"
                                stroke="#FDE047"
                                strokeWidth={3.5}
                                opacity={0.95}
                              />
                            )}

                            {/* 3D extruded isometric wood/turf block */}
                            <polygon
                              points="-34,0 0,19 0,30 -34,11"
                              fill={sideFill}
                            />
                            <polygon
                              points="0,19 34,0 34,11 0,30"
                              fill={sideDark}
                            />
                            {/* Top face diamond */}
                            <polygon
                              points="0,-19 34,0 0,19 -34,0"
                              fill={topFill}
                              stroke={strokeColor}
                              strokeWidth={isSelected ? 2.6 : 1.5}
                            />
                            {/* Subtle wood/turf ring grain */}
                            <polygon
                              points="0,-13 24,0 0,13 -24,0"
                              fill="none"
                              stroke={innerRing}
                              strokeWidth={1.3}
                              opacity={0.7}
                            />

                            {/* Checkmark for completed, number for incomplete */}
                            {done ? (
                              <g transform="translate(0, -1)">
                                <path
                                  d="M -9 0 L -2 7 L 11 -7"
                                  fill="none"
                                  stroke="#FFFFFF"
                                  strokeWidth={4.2}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                                {/* Small star dots below checkmark */}
                                <text
                                  y={13}
                                  textAnchor="middle"
                                  fontSize={8.5}
                                  fill="#FEF08A"
                                  fontWeight={700}
                                >
                                  {'★'.repeat(prog.stars)}
                                </text>
                              </g>
                            ) : (
                              <text
                                y={6}
                                textAnchor="middle"
                                fontFamily="Barlow Condensed, sans-serif"
                                fontSize={20}
                                fontWeight={800}
                                fill="#3D240E"
                              >
                                {node.id}
                              </text>
                            )}
                          </g>
                        );
                      })}
                    </svg>

                    {/* Animated Soccer Ball Avatar hopping to highest completed stage */}
                    {ballCoord && (
                      <div
                        className="pointer-events-none absolute"
                        style={{
                          left: `${(ballCoord.x / MAP_W) * 100}%`,
                          top: `${(ballCoord.y / mapHeight) * 100}%`,
                          transform: 'translate(-50%, -100%)',
                          transition: 'left 320ms cubic-bezier(0.22, 1, 0.36, 1), top 320ms cubic-bezier(0.22, 1, 0.36, 1)',
                        }}
                      >
                        <div className="relative flex flex-col items-center">
                          {/* Floating milestone badge */}
                          <div className="mb-1 rounded-md bg-slate-950/90 px-2 py-0.5 text-[10px] font-bold text-amber-300 shadow-lg whitespace-nowrap border border-amber-400/40 font-mono tabular-nums">
                            {highestCompleted > 0
                              ? `Đỉnh #${highestCompleted}`
                              : 'Bắt đầu #1'}
                          </div>

                          {/* Hopping 3D-styled Soccer Ball */}
                          <div className="animate-ball-hop">
                            <svg width="40" height="40" viewBox="0 0 40 40" className="drop-shadow-[0_6px_8px_rgba(0,0,0,0.45)]">
                              <defs>
                                <radialGradient id="ballGrad" cx="35%" cy="30%" r="70%">
                                  <stop offset="0%" stopColor="#FFFFFF" />
                                  <stop offset="72%" stopColor="#E2E8F0" />
                                  <stop offset="100%" stopColor="#94A3B8" />
                                </radialGradient>
                              </defs>
                              <circle cx="20" cy="20" r="18" fill="url(#ballGrad)" stroke="#0F172A" strokeWidth="1.8" />
                              {/* Classic pentagon panels */}
                              <polygon points="20,12 26,16.5 23.5,24 16.5,24 14,16.5" fill="#0F172A" />
                              <polygon points="20,2 25,6 22,9 18,9 15,6" fill="#0F172A" />
                              <polygon points="4,15 9,13 11,18 6,21" fill="#0F172A" />
                              <polygon points="36,15 34,21 29,18 31,13" fill="#0F172A" />
                              <polygon points="10,33 14,28 19,31 16,36" fill="#0F172A" />
                              <polygon points="30,33 24,36 21,31 26,28" fill="#0F172A" />
                              <ellipse cx="14" cy="11" rx="4.5" ry="2.6" fill="rgba(255,255,255,0.55)" transform="rotate(-24 14 11)" />
                            </svg>
                          </div>

                          {/* Ground shadow beneath the hopping ball */}
                          <span
                            className="animate-ball-shadow absolute -bottom-1 left-1/2 h-2.5 w-8 rounded-full bg-black/50"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                /* Compact Stage Grid Toggle View */
                <div className="min-h-[280px] flex-1 overflow-y-auto bg-[#163621] p-3">
                  <div className="grid grid-cols-5 gap-2 sm:grid-cols-8">
                    {levels.map((lvl) => {
                      const prog = saveData.levels[lvl.id];
                      const done = Boolean(prog && prog.stars > 0);
                      const isSelected = lvl.id === selectedStageId;
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => handleNodeClick(lvl.id)}
                          className={`flex h-12 flex-col items-center justify-center rounded-lg border text-xs font-bold transition-colors cursor-pointer font-mono tabular-nums ${
                            isSelected
                              ? 'border-amber-300 bg-amber-400 text-slate-950'
                              : done
                              ? 'border-emerald-300/60 bg-emerald-600/80 text-white hover:bg-emerald-500'
                              : 'border-white/15 bg-[#122619] text-emerald-100 hover:bg-[#1E3B27]'
                          }`}
                        >
                          <span>{lvl.id}</span>
                          {done && (
                            <span className="text-[8px] leading-none text-amber-200">
                              {'★'.repeat(prog.stars)}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Bottom Map Progress & Primary Play Footer (matching reference!) */}
              <div className="border-t border-black/30 bg-[#1B3322] px-3.5 py-3">
                <div className="mb-2 flex items-center justify-between text-xs font-semibold text-white">
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <span className="text-amber-300">{totalStars} ★</span>
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <Flame className="h-3.5 w-3.5 text-amber-400" />
                      {completedCount}/{levels.length} stage
                    </span>
                  </div>
                  <span className="text-[11px] text-emerald-200/80 font-mono tabular-nums">
                    {progressPct}%
                  </span>
                </div>

                {/* Golden progress bar */}
                <div className="mb-2.5 h-2.5 w-full overflow-hidden rounded-full bg-black/35">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-yellow-300 transition-[width] duration-300"
                    style={{ width: `${Math.max(progressPct, completedCount > 0 ? 4 : 0)}%` }}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setLeftView((v) => (v === 'map' ? 'grid' : 'map'))}
                    aria-label={leftView === 'map' ? 'Xem dạng lưới' : 'Xem bản đồ stage'}
                    className="flex h-10 w-11 shrink-0 items-center justify-center rounded-lg bg-[#2A4231] text-emerald-100 hover:bg-[#35543E] cursor-pointer"
                  >
                    {leftView === 'map' ? (
                      <Grid className="h-4 w-4" />
                    ) : (
                      <MapIcon className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => onSelectLevel(selectedLevel.id)}
                    className="flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#7CB342] text-sm font-extrabold text-white shadow-[0_3px_0_#4E7A21] hover:bg-[#8BC34A] active:translate-y-[1px] cursor-pointer whitespace-nowrap"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Vào Chơi Stage #{selectedLevel.id}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Real 3D Screenshot Thumbnail Preview & Stage Details */}
            <div className="flex min-h-0 flex-col justify-between overflow-y-auto bg-[#12161F] p-4 sm:p-5 lg:col-span-6">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>{getChapterLabel(selectedLevel.id)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-amber-300">
                      Stage #{String(selectedLevel.id).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedLevel.category}</span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`h-4 w-4 ${
                          selectedProg && s <= selectedProg.stars
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <h3 className="mt-1.5 font-display text-3xl font-extrabold tracking-wide text-white leading-tight">
                  {selectedLevel.title}
                </h3>

                {/* REAL 3D SCREENSHOT THUMBNAIL FRAME (16:10) */}
                <div className="relative mt-3 aspect-[16/10] w-full overflow-hidden rounded-xl border border-white/15 bg-[#0A0D12] shadow-lg">
                  {thumbSourceType === 'loading' ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400">
                      <Loader2 className="h-6 w-6 animate-spin text-amber-400" />
                      <span className="text-xs">Đang chụp ảnh thực tế sân 3D...</span>
                    </div>
                  ) : thumbSrc ? (
                    <>
                      <img
                        src={thumbSrc}
                        alt={`Ảnh chụp 3D thực tế của màn ${selectedLevel.id} - ${selectedLevel.title}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between bg-gradient-to-t from-black/80 via-black/30 to-transparent px-3 py-2 text-[11px] text-slate-200">
                        <span className="font-medium">
                          {thumbSourceType === 'static'
                            ? 'Ảnh 3D đã lưu trong dự án'
                            : 'Ảnh chụp trực tiếp từ sân 3D'}
                        </span>
                        <span className="font-mono tabular-nums text-amber-300">
                          Stage {selectedLevel.id}/80
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center text-slate-400">
                      <Camera className="h-6 w-6 text-slate-500" />
                      <p className="text-xs">
                        Chưa thể khởi tạo ảnh chụp 3D cho màn này. Vào chơi trực tiếp để xem sân đấu.
                      </p>
                    </div>
                  )}
                </div>

                {/* Stage Description & Clean Unboxed Facts */}
                <p className="mt-3.5 text-sm leading-relaxed text-slate-300">
                  {selectedLevel.subtitle}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 border-y border-white/10 py-2.5 text-xs text-slate-300">
                  <span className="font-mono tabular-nums">
                    {defenderCount} hậu vệ giấy
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>{hasKeeper ? 'Có thủ môn' : 'Khung thành trống'}</span>
                  {hasTeammate && (
                    <>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-teal-300">Có đồng đội bật tường 1-2</span>
                    </>
                  )}
                  {selectedLevel.sideRails && (
                    <>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-amber-300">Biên nảy bóng</span>
                    </>
                  )}
                  {selectedLevel.goalBlocker && selectedLevel.goalBlocker !== 'none' && (
                    <>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span>Khung: {GOAL_BLOCKER_LABELS[selectedLevel.goalBlocker]}</span>
                    </>
                  )}
                </div>

                <p className="mt-2.5 text-xs leading-relaxed text-slate-400">
                  Gợi ý: {selectedLevel.hint}
                </p>

                {selectedProg && selectedProg.stars > 0 && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                    <Check className="h-3.5 w-3.5" />
                    <span>
                      Đã hoàn thành · Tốt nhất: {selectedProg.bestRepositionsUsed} lượt đặt lại
                    </span>
                  </p>
                )}
              </div>

              {/* Action Controls & Batch 3D Thumbnail Capture */}
              <div className="mt-4 space-y-2.5 pt-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectLevel(selectedLevel.id)}
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#7CB342] px-4 py-2.5 text-sm font-extrabold text-white hover:bg-[#8BC34A] cursor-pointer whitespace-nowrap"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Chơi Stage #{selectedLevel.id}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (isBatchCapturing) {
                        cancelBatchRef.current = true;
                      } else {
                        void handleCaptureAll80();
                      }
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#19202E] px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-[#232D40] cursor-pointer whitespace-nowrap"
                  >
                    <Camera className="h-4 w-4 text-amber-400" />
                    <span>
                      {isBatchCapturing ? 'Dừng chụp' : 'Chụp & lưu 80 ảnh 3D'}
                    </span>
                  </button>
                </div>

                {/* Live batch capture progress indicator */}
                {(isBatchCapturing || batchProgress.message) && (
                  <div className="rounded-lg border border-white/10 bg-[#0B0E14] px-3 py-2 text-[11px] text-slate-300">
                    <div className="flex items-center justify-between gap-2">
                      <span>{batchProgress.message}</span>
                      {isBatchCapturing && (
                        <span className="font-mono tabular-nums text-amber-300">
                          {batchProgress.done}/{batchProgress.total}
                        </span>
                      )}
                    </div>
                    {isBatchCapturing && (
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-amber-400 transition-[width] duration-150"
                          style={{
                            width: `${(batchProgress.done / Math.max(1, batchProgress.total)) * 100}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
