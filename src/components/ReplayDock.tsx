import React, { useState } from 'react';
import {
  Bookmark,
  Camera,
  Check,
  Link2,
  Pause,
  Play,
  RotateCcw,
  Video,
  X,
} from 'lucide-react';
import {
  ReplayCameraAngle,
  ReplayRecording,
  ReplaySpeed,
} from '../types/game';

interface ReplayDockProps {
  paused: boolean;
  speed: ReplaySpeed;
  angle: ReplayCameraAngle;
  progress: number;
  duration: number;
  outcomeLabel: string;
  history: ReplayRecording[];
  activeRecordingId?: string;
  canSaveShot: boolean;
  onTogglePause: () => void;
  onSetSpeed: (s: ReplaySpeed) => void;
  onSetAngle: (a: ReplayCameraAngle) => void;
  onSeek: (p: number) => void;
  onSelectRecording: (id: string) => void;
  onSaveShot: () => boolean;
  onCopyShareLink: () => boolean;
  onClose: () => void;
}

const ANGLE_OPTIONS: Array<{ id: ReplayCameraAngle; label: string }> = [
  { id: 'broadcast', label: 'TV Broadcast' },
  { id: 'striker', label: 'Behind Striker' },
  { id: 'goal', label: 'Goal Cam' },
  { id: 'side', label: 'Touchline' },
  { id: 'free', label: 'Free Orbit' },
];

const SPEEDS: ReplaySpeed[] = [0.25, 0.5, 1];

export const ReplayDock: React.FC<ReplayDockProps> = ({
  paused,
  speed,
  angle,
  progress,
  duration,
  outcomeLabel,
  history,
  activeRecordingId,
  canSaveShot,
  onTogglePause,
  onSetSpeed,
  onSetAngle,
  onSeek,
  onSelectRecording,
  onSaveShot,
  onCopyShareLink,
  onClose,
}) => {
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [sharedFeedback, setSharedFeedback] = useState(false);

  const currentSec = (progress * duration).toFixed(2);
  const totalSec = duration.toFixed(2);

  const handleSave = () => {
    if (onSaveShot()) {
      setSavedFeedback(true);
      window.setTimeout(() => setSavedFeedback(false), 2000);
    }
  };

  const handleShare = () => {
    if (onCopyShareLink()) {
      setSharedFeedback(true);
      window.setTimeout(() => setSharedFeedback(false), 2000);
    }
  };

  return (
    <>
      {/* Top Broadcast Replay Tag + Save/Share Actions */}
      <div className="pointer-events-none absolute inset-x-0 top-16 z-20 flex justify-center px-4">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-lg border border-amber-400/35 bg-[#16191F]/95 px-4 py-1.5 text-xs shadow-lg">
          <span className="flex items-center gap-1.5 font-display text-sm font-bold tracking-wider text-amber-300">
            <Video className="h-3.5 w-3.5" />
            MATCH REPLAY
          </span>
          <span className="h-3.5 w-px bg-white/15" />
          <span className="font-medium text-white">{outcomeLabel}</span>
          {history.length > 1 && (
            <>
              <span className="h-3.5 w-px bg-white/15" />
              <select
                value={activeRecordingId ?? history[0]?.id}
                onChange={(e) => onSelectRecording(e.target.value)}
                aria-label="Select shot attempt"
                className="rounded bg-[#0F1115] px-2 py-0.5 text-[11px] text-slate-200 border border-white/10 cursor-pointer"
              >
                {history.map((r, i) => (
                  <option key={r.id} value={r.id}>
                    Shot #{history.length - i} · {r.outcome === 'goal' ? 'GOAL' : 'Miss'}
                  </option>
                ))}
              </select>
            </>
          )}
          {canSaveShot && (
            <>
              <span className="h-3.5 w-px bg-white/15" />
              <button
                type="button"
                onClick={handleSave}
                className="flex items-center gap-1 rounded bg-emerald-600/25 px-2 py-0.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-600/40 cursor-pointer"
              >
                {savedFeedback ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Bookmark className="h-3 w-3" />
                )}
                <span>{savedFeedback ? 'Saved!' : 'Save Shot'}</span>
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="flex items-center gap-1 rounded bg-sky-600/25 px-2 py-0.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-600/40 cursor-pointer"
              >
                {sharedFeedback ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <Link2 className="h-3 w-3" />
                )}
                <span>{sharedFeedback ? 'Link Copied!' : 'Share'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Bottom Slow-Motion & Multi-Angle Camera Dock */}
      <div className="pointer-events-none fixed inset-x-0 bottom-3 z-20 flex justify-center px-3">
        <div className="pointer-events-auto flex w-full max-w-[1040px] flex-col gap-2.5 rounded-xl border border-white/15 bg-[#16191F]/96 px-4 py-3 shadow-2xl">
          {/* Scrubber + Play/Pause + Speed */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onTogglePause}
              className="flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              {paused ? (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>Play</span>
                </>
              ) : (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Pause</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => onSeek(0)}
              title="Restart replay"
              className="rounded-lg border border-white/12 bg-[#0F1115] p-1.5 text-slate-300 hover:text-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            <div className="flex flex-1 min-w-[180px] items-center gap-2">
              <input
                type="range"
                min={0}
                max={1000}
                value={Math.round(progress * 1000)}
                onChange={(e) => onSeek(Number(e.target.value) / 1000)}
                aria-label="Replay timeline"
                className="w-full accent-amber-400 cursor-pointer"
              />
              <span className="w-24 text-right font-mono text-[11px] tabular-nums text-slate-300 shrink-0">
                {currentSec}s / {totalSec}s
              </span>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[#0F1115] p-1">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onSetSpeed(s)}
                  className={`px-2 py-1 font-mono text-xs rounded-md transition-colors cursor-pointer ${
                    speed === s
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {s}x
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 rounded-lg border border-white/15 bg-[#0F1115] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Exit Replay</span>
            </button>
          </div>

          {/* Match Broadcast Camera Angle Selector + Unrestricted Orbit Notice */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Camera className="h-3.5 w-3.5 text-emerald-400" />
              <span>Drag anywhere to rotate 360° · Scroll to zoom · Right-drag to pan</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {ANGLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSetAngle(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    angle === opt.id
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#0F1115] text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};
