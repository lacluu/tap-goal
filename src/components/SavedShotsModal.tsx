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
  X,
} from 'lucide-react';
import { LevelData, SavedShot } from '../types/game';
import { buildShotShareUrl, encodeShotShareCode } from '../utils/shotShare';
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
      setImportError('Invalid share link or shot code. Paste a full ?shot=... URL or PS3D-... code.');
      return;
    }
    setImportError('');
    setImportText('');
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col rounded-xl border border-white/15 bg-[#16191F] p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              Saved Shots &amp; Share Lab
            </h2>
            <p className="text-xs text-slate-400">
              Replay saved strikes in 3D slow-motion, reload setups, or share shot links with friends
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Import Shared Shot Bar */}
        <form
          onSubmit={handleImportSubmit}
          className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-[#0F1115] p-2.5"
        >
          <input
            type="text"
            value={importText}
            onChange={(e) => {
              setImportText(e.target.value);
              if (importError) setImportError('');
            }}
            placeholder="Paste shared shot link (?shot=...) or PS3D-... code to watch & save"
            className="flex-1 min-w-[220px] rounded-md border border-white/10 bg-[#16191F] px-3 py-1.5 text-xs text-white placeholder:text-slate-500"
          />
          <button
            type="submit"
            disabled={!importText.trim()}
            className="flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Import &amp; Watch</span>
          </button>
        </form>
        {importError && (
          <p className="mt-1.5 text-xs text-red-400">{importError}</p>
        )}

        {/* Saved Shots Grid */}
        <div className="mt-4 flex-1 overflow-y-auto pr-1">
          {savedShots.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-white/15 bg-[#0F1115] py-12 text-center">
              <Video className="h-8 w-8 text-slate-500" />
              <p className="mt-2 text-sm font-medium text-slate-300">
                No saved shots yet
              </p>
              <p className="mt-1 max-w-sm text-xs text-slate-400">
                After any strike — goal or ricochet test — click <strong>Save Shot</strong> in Replay or on the result screen to store and share it.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {savedShots.map((shot) => {
                const map = resolvePreviewMap(shot);
                const isCopiedLink = copiedId === shot.id && copiedType === 'link';
                const isCopiedCode = copiedId === shot.id && copiedType === 'code';
                return (
                  <div
                    key={shot.id}
                    className="flex gap-3 rounded-lg border border-white/10 bg-[#0F1115] p-3"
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
                      className="h-28 w-20 shrink-0 border border-white/10"
                    />

                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                              shot.outcome === 'goal'
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {shot.outcome === 'goal' ? 'GOAL' : 'ATTEMPT'}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {new Date(shot.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="mt-1 truncate font-display text-base font-bold text-white">
                          {shot.title}
                        </p>
                        <p className="truncate text-[11px] text-slate-400">
                          {shot.customLevel
                            ? `Custom · ${shot.levelTitle}`
                            : `#${String(shot.levelId).padStart(2, '0')} ${shot.levelTitle}`}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] text-slate-300">
                          Angle {shot.angleDeg}° · Power {Math.round(shot.power * 100)}%
                          {shot.reboundsCount > 0 ? ` · ${shot.reboundsCount} bounces` : ''}
                        </p>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onWatchReplay(shot)}
                          className="flex items-center gap-1 rounded bg-[#2563EB] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
                        >
                          <Play className="h-3 w-3" />
                          <span>Replay</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onLoadSetup(shot)}
                          title="Load setup in Practice Mode"
                          className="flex items-center gap-1 rounded border border-white/12 bg-[#16191F] px-2 py-1 text-[11px] text-slate-200 hover:bg-slate-800 cursor-pointer"
                        >
                          <Sliders className="h-3 w-3" />
                          <span>Setup</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(shot, 'link')}
                          title="Copy shareable URL"
                          className="flex items-center gap-1 rounded border border-sky-400/25 bg-sky-500/10 px-2 py-1 text-[11px] text-sky-300 hover:bg-sky-500/20 cursor-pointer"
                        >
                          {isCopiedLink ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Link2 className="h-3 w-3" />
                          )}
                          <span>{isCopiedLink ? 'Copied' : 'Link'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(shot, 'code')}
                          title="Copy compact PS3D share code"
                          className="flex items-center gap-1 rounded border border-white/12 bg-[#16191F] px-2 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                        >
                          {isCopiedCode ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                          <span>{isCopiedCode ? 'Copied' : 'Code'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteShot(shot.id)}
                          aria-label="Delete saved shot"
                          className="ml-auto rounded border border-red-400/20 p-1 text-red-300 hover:bg-red-500/20 cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
