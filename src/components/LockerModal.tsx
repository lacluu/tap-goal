import React, { useState } from 'react';
import { Check, CircleDot, Palette, RotateCcw, Shirt, Sun, X } from 'lucide-react';
import {
  BALL_VERSIONS,
  DEFAULT_LIGHTING_LEVEL,
  PITCH_THEMES,
  PLAYER_VERSIONS,
} from '../catalog/items';

interface LockerModalProps {
  selectedPlayerId: string;
  selectedBallId: string;
  selectedPitchId: string;
  lightingLevel: number;
  onSelectPlayer: (id: string) => void;
  onSelectBall: (id: string) => void;
  onSelectPitch: (id: string) => void;
  onChangeLighting: (level: number) => void;
  onClose: () => void;
}

export const LockerModal: React.FC<LockerModalProps> = ({
  selectedPlayerId,
  selectedBallId,
  selectedPitchId,
  lightingLevel,
  onSelectPlayer,
  onSelectBall,
  onSelectPitch,
  onChangeLighting,
  onClose,
}) => {
  const [tab, setTab] = useState<'players' | 'balls' | 'pitches'>('players');
  const lightPct = Math.round(lightingLevel * 100);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
      <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-white/15 bg-[#16191F] p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-wide text-white">
              Locker · Cards, Balls &amp; Pitches
            </h2>
            <p className="text-xs text-slate-400">
              All editions share standard competitive puzzle physics across every map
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

        <div className="mt-4 flex flex-wrap gap-2 border-b border-white/10 pb-3">
          <button
            type="button"
            onClick={() => setTab('players')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'players'
                ? 'bg-[#2563EB] text-white'
                : 'bg-[#0F1115] text-slate-300 hover:text-white'
            }`}
          >
            <Shirt className="h-4 w-4" />
            <span>Striker Cards ({PLAYER_VERSIONS.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('balls')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'balls'
                ? 'bg-[#2563EB] text-white'
                : 'bg-[#0F1115] text-slate-300 hover:text-white'
            }`}
          >
            <CircleDot className="h-4 w-4" />
            <span>Match Balls ({BALL_VERSIONS.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('pitches')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'pitches'
                ? 'bg-[#2563EB] text-white'
                : 'bg-[#0F1115] text-slate-300 hover:text-white'
            }`}
          >
            <Palette className="h-4 w-4" />
            <span>Pitches &amp; Light ({PITCH_THEMES.length})</span>
          </button>
        </div>

        {tab === 'players' && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PLAYER_VERSIONS.map((p) => {
              const active = p.id === selectedPlayerId;
              const ink = p.textColor ?? '#FFFFFF';
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPlayer(p.id)}
                  className={`flex items-center gap-3.5 rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-blue-500 bg-blue-500/15'
                      : 'border-white/10 bg-[#0F1115] hover:border-white/25 hover:bg-[#1B1F27]'
                  }`}
                >
                  {/* Mini die-cut card visual swatch */}
                  <div
                    className="relative flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-b-lg border border-white/25 shadow-sm"
                    style={{
                      background: `linear-gradient(180deg, ${p.primaryColor}, ${p.secondaryColor})`,
                      color: ink,
                    }}
                  >
                    <span className="text-[9px] font-bold tracking-wider opacity-85">
                      {p.name}
                    </span>
                    <span className="font-display text-2xl font-extrabold leading-none">
                      {p.number}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-lg font-bold text-white truncate">
                        {p.name} #{p.number}
                      </span>
                      {active && (
                        <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                      )}
                    </div>
                    <p className="text-xs font-medium text-blue-300">
                      {p.versionLabel}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {p.teamLabel} · Pattern: {p.pattern.replace('_', ' ')}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'balls' && (
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {BALL_VERSIONS.map((b) => {
              const active = b.id === selectedBallId;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => onSelectBall(b.id)}
                  className={`flex items-center gap-3.5 rounded-lg border p-3.5 text-left transition-colors cursor-pointer ${
                    active
                      ? 'border-blue-500 bg-blue-500/15'
                      : 'border-white/10 bg-[#0F1115] hover:border-white/25 hover:bg-[#1B1F27]'
                  }`}
                >
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 shadow-inner"
                    style={{
                      backgroundColor: b.primaryHex,
                      borderColor: b.secondaryHex,
                    }}
                  >
                    <span
                      className="h-4 w-4 rounded-sm rotate-12"
                      style={{ backgroundColor: b.secondaryHex }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-lg font-bold text-white truncate">
                        {b.name}
                      </span>
                      {active && (
                        <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                      )}
                    </div>
                    <p className="text-xs font-medium text-amber-300">
                      {b.versionLabel}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {b.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'pitches' && (
          <div className="mt-4 space-y-4">
            {/* Lighting Intensity Slider */}
            <div className="rounded-lg border border-white/10 bg-[#0F1115] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sun className="h-4 w-4 text-amber-300" />
                  <span className="text-xs font-semibold text-white">
                    Stadium Lighting &amp; Glare Ratio
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold tabular-nums text-amber-300">
                    {lightPct}%
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeLighting(DEFAULT_LIGHTING_LEVEL)}
                    title="Reset lighting to matte default (72%)"
                    className="flex items-center gap-1 rounded border border-white/12 bg-[#16191F] px-2 py-0.5 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Default</span>
                  </button>
                </div>
              </div>
              <input
                type="range"
                min={35}
                max={130}
                step={1}
                value={lightPct}
                onChange={(e) => onChangeLighting(Number(e.target.value) / 100)}
                aria-label="Stadium lighting intensity"
                className="mt-2.5 w-full accent-amber-400 cursor-pointer"
              />
              <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                <span>Soft / Low Glare (35%)</span>
                <span>Balanced Matte (72%)</span>
                <span>Bright Broadcast (130%)</span>
              </div>
            </div>

            {/* Pitch Themes Grid */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {PITCH_THEMES.map((pt) => {
                const active = pt.id === selectedPitchId;
                return (
                  <button
                    key={pt.id}
                    type="button"
                    onClick={() => onSelectPitch(pt.id)}
                    className={`flex items-center gap-3.5 rounded-lg border p-3 text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-blue-500 bg-blue-500/15'
                        : 'border-white/10 bg-[#0F1115] hover:border-white/25 hover:bg-[#1B1F27]'
                    }`}
                  >
                    <div
                      className="flex h-14 w-12 shrink-0 flex-col overflow-hidden rounded-md border-4 shadow-sm"
                      style={{ borderColor: pt.borderMid }}
                    >
                      <div
                        className="flex-1"
                        style={{ backgroundColor: pt.stripeDark }}
                      />
                      <div
                        className="flex-1"
                        style={{ backgroundColor: pt.stripeLight }}
                      />
                      <div
                        className="flex-1"
                        style={{ backgroundColor: pt.stripeDark }}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-lg font-bold text-white truncate">
                          {pt.name}
                        </span>
                        {active && (
                          <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {pt.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
