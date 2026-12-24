import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Link2,
  Play,
  Sliders,
  Trash2,
  Video,
} from 'lucide-react';
import { LevelData, SavedShot } from '../types/game';
import { buildShotShareUrl, encodeShotShareCode } from '../utils/shotShare';
import { BroadcastModal } from './BroadcastPrimitives';
import { MapThumbnail } from './MapThumbnail';

interface SavedShotsModalProps {
  savedShots: SavedShot[];
  levels: LevelData[];
  onWatchReplay: (shot: SavedShot) => void;
  onLoadSetup: (shot: SavedShot) => void;
  onDeleteShot: (id: string) => void;
  onImportShot: (codeOrUrl: string) => SavedShot | null;
  onClose: () => void;
}

export const SavedShotsModal: React.FC<SavedShotsModalProps> = ({
  savedShots,
  levels,
  onWatchReplay,
  onLoadSetup,
  onDeleteShot,
  onImportShot,
  onClose,
}) => {
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'link' | 'code' | null>(null);

  const resolvePreviewMap = (shot: SavedShot) => {
    if (shot.customLevel) {
      return {
        ballStart: shot.customLevel.ballStart,
        obstacles: shot.customLevel.obstacles,
        sideRails: shot.customLevel.sideRails,
        goalBlocker: shot.customLevel.goalBlocker,
      };
    }
    const found = levels.find((l) => l.id === shot.levelId) ?? levels[0];
    return {
      ballStart: found.ballStart,
      obstacles: found.obstacles,
      sideRails: found.sideRails,
      goalBlocker: found.goalBlocker,
    };
  };

  const handleCopy = async (shot: SavedShot, mode: 'link' | 'code') => {
    const text =
      mode === 'link' ? buildShotShareUrl(shot) : encodeShotShareCode(shot);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(shot.id);
      setCopiedType(mode);
      window.setTimeout(() => {
        setCopiedId(null);
        setCopiedType(null);
      }, 2000);
    } catch {
      setImportText(text);
      setCopiedId(shot.id);
      setCopiedType(mode);
    }
  };

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = onImportShot(importText);
    if (!res) {
      setImportError('Mã hoặc link chia sẻ không hợp lệ. Dán URL ?shot=... hoặc mã PS3D-...');
      return;
    }
    setImportError('');
    setImportText('');
  };

  return (
    <BroadcastModal
      title="Kho Cú Sút & Chia Sẻ"
      subtitle="Xem lại cú sút 3D quay chậm, nạp góc sút hoặc chia sẻ link cho bạn bè"
      icon={<Video className="h-5 w-5 text-sky-400" />}
      accentHex="#0EA5E9"
      maxWidthClass="max-w-3xl"
      closeLabel="Đóng kho cú sút"
      onClose={onClose}
    >
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto broadcast-scroll p-4 sm:p-6">
        {/* Import Shared Shot Bar */}
        <form
          onSubmit={handleImportSubmit}
          className="broadcast-card flex flex-wrap items-center gap-2 rounded-2xl p-3"
        >
          <input
            type="text"
            value={importText}
            onChange={(e) => {
              setImportText(e.target.value);
              if (importError) setImportError('');
            }}
            placeholder="Dán link (?shot=...) hoặc mã PS3D-... để xem lại & lưu"
            className="min-h-[38px] min-w-[200px] flex-1 rounded-xl border border-white/12 bg-[#080C14] px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!importText.trim()}
            className="flex min-h-[38px] items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Nhập &amp; Xem</span>
          </button>
        </form>
        {importError && (
          <p className="text-xs font-medium text-rose-400">{importError}</p>
        )}

        {/* Saved Shots Grid */}
        {savedShots.length === 0 ? (
          <div className="broadcast-card flex flex-col items-center justify-center rounded-2xl border-dashed border-white/15 py-14 text-center">
            <Video className="h-9 w-9 text-slate-500" />
            <p className="mt-3 text-sm font-semibold text-slate-200">
              Chưa có cú sút nào được lưu
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-400">
              Sau bất kỳ cú sút nào, nhấn <strong>Lưu cú sút</strong> trong màn Replay để lưu lại và chia sẻ.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {savedShots.map((shot) => {
              const map = resolvePreviewMap(shot);
              const isCopiedLink = copiedId === shot.id && copiedType === 'link';
              const isCopiedCode = copiedId === shot.id && copiedType === 'code';
              return (
                <div
                  key={shot.id}
                  className="broadcast-card flex gap-3 rounded-2xl p-3.5"
                >
                  <MapThumbnail
                    ballStart={map.ballStart}
                    obstacles={map.obstacles}
                    sideRails={map.sideRails}
                    goalBlocker={map.goalBlocker}
                    striker={{
                      x: shot.strikerX,
                      z: shot.strikerZ,
                      angleDeg: shot.angleDeg,
                    }}
                    className="h-28 w-20 shrink-0 rounded-lg border border-white/12"
                  />

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase ${
                            shot.outcome === 'goal'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {shot.outcome === 'goal' ? 'VÀO GOAL' : 'THỬ SÚT'}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 tabular-nums">
                          {new Date(shot.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-1 truncate font-display text-lg font-extrabold text-white">
                        {shot.title}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {shot.customLevel
                          ? `Tự tạo · ${shot.levelTitle}`
                          : `#${String(shot.levelId).padStart(2, '0')} ${shot.levelTitle}`}
                      </p>
                      <p className="mt-0.5 font-mono text-[10px] text-slate-300 tabular-nums">
                        Góc {shot.angleDeg}° · Lực {Math.round(shot.power * 100)}%
                        {shot.reboundsCount > 0 ? ` · ${shot.reboundsCount} nảy` : ''}
                      </p>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onWatchReplay(shot)}
                        className="flex min-h-[34px] items-center gap-1 rounded-lg bg-sky-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-sky-500 cursor-pointer"
                      >
                        <Play className="h-3 w-3" />
                        <span>Replay</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onLoadSetup(shot)}
                        title="Nạp góc sút vào chế độ Tập luyện"
                        className="flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 bg-[#141C2B] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
                      >
                        <Sliders className="h-3 w-3" />
                        <span>Nạp</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(shot, 'link')}
                        title="Sao chép link chia sẻ"
                        className="flex min-h-[34px] items-center gap-1 rounded-lg border border-sky-400/30 bg-sky-500/12 px-2.5 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/22 cursor-pointer"
                      >
                        {isCopiedLink ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Link2 className="h-3 w-3" />
                        )}
                        <span>{isCopiedLink ? 'Đã chép' : 'Link'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(shot, 'code')}
                        title="Sao chép mã PS3D"
                        className="flex min-h-[34px] items-center gap-1 rounded-lg border border-white/15 bg-[#141C2B] px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                      >
                        {isCopiedCode ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        <span>{isCopiedCode ? 'Đã chép' : 'Mã'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteShot(shot.id)}
                        aria-label="Xóa cú sút"
                        className="ml-auto flex min-h-[34px] items-center justify-center rounded-lg border border-rose-400/25 px-2 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </BroadcastModal>
  );
};
