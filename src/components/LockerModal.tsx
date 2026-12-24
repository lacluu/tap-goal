import React, { useMemo, useState } from 'react';
import {
  Check,
  CircleDot,
  CloudLightning,
  CloudRain,
  Lock,
  Palette,
  RotateCcw,
  Shirt,
  Sparkles,
  Sun,
  Wind,
} from 'lucide-react';
import {
  BALL_VERSIONS,
  DEFAULT_LIGHTING_LEVEL,
  PITCH_THEMES,
  PLAYER_VERSIONS,
  STADIUM_LIGHTING_PRESETS,
  WEATHER_MODE_DEFS,
  isUnlockSatisfied,
} from '../catalog/items';
import {
  FO4_PLAYERS,
  getFo4Club,
  getFo4League,
  getFo4Season,
  toFo4PlayerVersionDef,
} from '../catalog/fo4Catalog';
import { SaveData, StadiumLightingId, WeatherModeId } from '../types/game';
import { BroadcastModal, BroadcastTabBar, BroadcastTabOption } from './BroadcastPrimitives';
import { Fo4PaperCard } from './Fo4PaperCard';

interface LockerModalProps {
  saveData: SaveData;
  selectedPlayerId: string;
  selectedBallId: string;
  selectedPitchId: string;
  selectedLightingPresetId: StadiumLightingId;
  selectedWeatherId: WeatherModeId;
  lightingLevel: number;
  onSelectPlayer: (id: string) => void;
  onSelectBall: (id: string) => void;
  onSelectPitch: (id: string) => void;
  onSelectLightingPreset: (id: StadiumLightingId) => void;
  onSelectWeather: (id: WeatherModeId) => void;
  onChangeLighting: (level: number) => void;
  onClose: () => void;
}

type LockerTab = 'players' | 'balls' | 'pitches';

export const LockerModal: React.FC<LockerModalProps> = ({
  saveData,
  selectedPlayerId,
  selectedBallId,
  selectedPitchId,
  selectedLightingPresetId,
  selectedWeatherId,
  lightingLevel,
  onSelectPlayer,
  onSelectBall,
  onSelectPitch,
  onSelectLightingPreset,
  onSelectWeather,
  onChangeLighting,
  onClose,
}) => {
  const [tab, setTab] = useState<LockerTab>('players');
  const lightPct = Math.round(lightingLevel * 100);

  const ownedFo4Players = useMemo(
    () => FO4_PLAYERS.filter((fp) => saveData.ownedItemIds?.includes(fp.id)),
    [saveData.ownedItemIds]
  );

  const tabs = useMemo<BroadcastTabOption<LockerTab>[]>(
    () => [
      {
        id: 'players',
        label: `Thẻ Cầu Thủ (${PLAYER_VERSIONS.length + ownedFo4Players.length})`,
        icon: <Shirt className="h-3.5 w-3.5" />,
      },
      {
        id: 'balls',
        label: `Bóng Thi Đấu (${BALL_VERSIONS.length})`,
        icon: <CircleDot className="h-3.5 w-3.5" />,
      },
      {
        id: 'pitches',
        label: 'Sân, Thời Tiết & Ánh Sáng',
        icon: <Palette className="h-3.5 w-3.5" />,
      },
    ],
    [ownedFo4Players.length]
  );

  return (
    <BroadcastModal
      title="Phòng Thay Đồ · Thẻ, Bóng & Sân Đấu"
      subtitle="Mọi phiên bản thẻ giữ nguyên vật lý thi đấu công bằng trên mọi sân"
      icon={<Shirt className="h-5 w-5 text-sky-400" />}
      accentHex="#0EA5E9"
      maxWidthClass="max-w-3xl"
      closeLabel="Đóng phòng thay đồ"
      onClose={onClose}
      zIndexClass="z-40"
    >
      <BroadcastTabBar tabs={tabs} activeTab={tab} onChange={setTab} />

      <div className="min-h-0 flex-1 overflow-y-auto broadcast-scroll p-4 sm:p-6">
        {tab === 'players' && (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {PLAYER_VERSIONS.map((p) => {
              const active = p.id === selectedPlayerId;
              const unlocked = isUnlockSatisfied(p.unlock, saveData, p.id);
              const ink = p.textColor ?? '#FFFFFF';
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => unlocked && onSelectPlayer(p.id)}
                  className={`broadcast-card flex min-h-[88px] items-center gap-3.5 rounded-2xl p-3.5 text-left transition-all ${
                    !unlocked
                      ? 'opacity-65 cursor-not-allowed'
                      : active
                      ? 'border-sky-400 bg-sky-500/14 shadow-[0_0_24px_rgba(14,165,233,0.18)] cursor-pointer'
                      : 'hover:border-white/25 cursor-pointer'
                  }`}
                >
                  <div
                    className="relative flex h-16 w-14 shrink-0 flex-col items-center justify-center rounded-b-xl border border-white/25 shadow-md"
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
                      <span className="truncate font-display text-lg font-extrabold text-white">
                        {p.name} #{p.number}
                      </span>
                      {!unlocked ? (
                        <Lock className="h-4 w-4 shrink-0 text-amber-400" />
                      ) : active ? (
                        <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : null}
                    </div>
                    <p className="text-xs font-semibold text-sky-300">
                      {p.versionLabel}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {!unlocked && p.unlock
                        ? `Mở khóa: ${p.unlock.label}`
                        : `${p.teamLabel} · ${p.pattern.replace('_', ' ')}`}
                    </p>
                  </div>
                </button>
              );
            })}

            {ownedFo4Players.map((fp) => {
              const p = toFo4PlayerVersionDef(fp);
              const season = getFo4Season(fp.seasonCode);
              const club = getFo4Club(fp.clubId);
              const league = getFo4League(fp.leagueId);
              const active = p.id === selectedPlayerId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onSelectPlayer(p.id)}
                  className={`broadcast-card flex min-h-[88px] items-center gap-3.5 rounded-2xl p-3.5 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-emerald-400/75 bg-emerald-500/12 shadow-[0_0_24px_rgba(16,185,129,0.18)]'
                      : 'hover:border-white/25'
                  }`}
                  style={
                    !active
                      ? { borderColor: `${season.borderHex}48` }
                      : undefined
                  }
                >
                  <div className="shrink-0">
                    <Fo4PaperCard
                      player={fp}
                      season={season}
                      club={club}
                      league={league}
                      compact
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-display text-lg font-extrabold text-white">
                        {fp.name} #{fp.number}
                      </span>
                      {active && <Check className="h-4 w-4 shrink-0 text-emerald-400" />}
                    </div>
                    <p className="text-xs font-semibold text-amber-300">
                      {season.shortBadge} · {season.label} ({fp.year})
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-slate-400">
                      {club.name} · {league.name} · OVR {fp.ovr}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'balls' && (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {BALL_VERSIONS.map((b) => {
              const active = b.id === selectedBallId;
              const unlocked = isUnlockSatisfied(b.unlock, saveData, b.id);
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => unlocked && onSelectBall(b.id)}
                  className={`broadcast-card flex min-h-[84px] items-center gap-3.5 rounded-2xl p-3.5 text-left transition-all ${
                    !unlocked
                      ? 'opacity-65 cursor-not-allowed'
                      : active
                      ? 'border-sky-400 bg-sky-500/14 shadow-[0_0_24px_rgba(14,165,233,0.18)] cursor-pointer'
                      : 'hover:border-white/25 cursor-pointer'
                  }`}
                >
                  <div
                    className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full border-2 shadow-inner"
                    style={{
                      backgroundColor: b.primaryHex,
                      borderColor: b.secondaryHex,
                    }}
                  >
                    <span
                      className="h-4 w-4 rotate-12 rounded-sm"
                      style={{ backgroundColor: b.secondaryHex }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-display text-lg font-extrabold text-white">
                        {b.name}
                      </span>
                      {!unlocked ? (
                        <Lock className="h-4 w-4 shrink-0 text-amber-400" />
                      ) : active ? (
                        <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : null}
                    </div>
                    <p className="text-xs font-semibold text-amber-300">
                      {b.versionLabel}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {!unlocked && b.unlock
                        ? `Mở khóa: ${b.unlock.label}`
                        : b.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'pitches' && (
          <div className="space-y-4">
            {/* Stadium Lighting Presets */}
            <div className="broadcast-card rounded-2xl p-4">
              <div className="flex items-center gap-2">
                <Sun className="h-4 w-4 text-amber-300" />
                <span className="text-xs font-bold uppercase tracking-wider text-white">
                  Preset Ánh Sáng Sân Vận Động
                </span>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {STADIUM_LIGHTING_PRESETS.map((lp) => {
                  const active = lp.id === selectedLightingPresetId;
                  return (
                    <button
                      key={lp.id}
                      type="button"
                      onClick={() => onSelectLightingPreset(lp.id)}
                      className={`flex min-h-[54px] items-center gap-3 rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-sky-400 bg-sky-500/15'
                          : 'border-white/10 bg-[#0A0F18] hover:border-white/25'
                      }`}
                    >
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/20"
                        style={{ backgroundColor: lp.swatchHex }}
                      >
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: lp.accentHex }}
                        />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs font-bold text-white">
                            {lp.name}
                          </span>
                          {active && (
                            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          )}
                        </div>
                        <p className="truncate text-[10px] text-slate-400">
                          {lp.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Weather & Wind Gust Mode */}
            <div className="broadcast-card rounded-2xl p-4">
              <div className="flex items-center gap-2">
                <Wind className="h-4 w-4 text-sky-300" />
                <span className="text-xs font-bold uppercase tracking-wider text-white">
                  Thời Tiết &amp; Hướng Gió
                </span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {WEATHER_MODE_DEFS.map((wd) => {
                  const active = wd.id === selectedWeatherId;
                  return (
                    <button
                      key={wd.id}
                      type="button"
                      onClick={() => onSelectWeather(wd.id)}
                      className={`flex flex-col rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-sky-400 bg-sky-500/15'
                          : 'border-white/10 bg-[#0A0F18] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="flex items-center gap-1.5 text-xs font-bold text-white">
                          {wd.id === 'dynamic' ? (
                            <Sparkles className="h-3.5 w-3.5 text-sky-300" />
                          ) : wd.id === 'clear' ? (
                            <Sun className="h-3.5 w-3.5 text-amber-300" />
                          ) : wd.id === 'breezy' ? (
                            <Wind className="h-3.5 w-3.5 text-cyan-300" />
                          ) : wd.id === 'rain' ? (
                            <CloudRain className="h-3.5 w-3.5 text-blue-300" />
                          ) : (
                            <CloudLightning className="h-3.5 w-3.5 text-indigo-300" />
                          )}
                          <span>{wd.shortLabel}</span>
                        </span>
                        {active && (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        )}
                      </div>
                      <p className="mt-1.5 text-[10px] leading-snug text-slate-400">
                        {wd.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Lighting Intensity Slider */}
            <div className="broadcast-card rounded-2xl p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sun className="h-4 w-4 text-amber-300" />
                  <span className="text-xs font-bold text-white">
                    Cường Độ Đèn Sân
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold tabular-nums text-amber-300">
                    {lightPct}%
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeLighting(DEFAULT_LIGHTING_LEVEL)}
                    className="flex min-h-[30px] items-center gap-1 rounded-lg border border-white/12 bg-[#0A0F18] px-2.5 py-0.5 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>Mặc định</span>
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
                aria-label="Cường độ ánh sáng sân vận động"
                className="mt-3 w-full accent-amber-400 cursor-pointer"
              />
              <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                <span>Dịu nhẹ (35%)</span>
                <span>Cân bằng (78%)</span>
                <span>Rực sáng (130%)</span>
              </div>
            </div>

            {/* Pitch Themes Grid */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {PITCH_THEMES.map((pt) => {
                const active = pt.id === selectedPitchId;
                const unlocked = isUnlockSatisfied(pt.unlock, saveData, pt.id);
                return (
                  <button
                    key={pt.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => unlocked && onSelectPitch(pt.id)}
                    className={`broadcast-card flex min-h-[78px] items-center gap-3.5 rounded-2xl p-3 text-left transition-all ${
                      !unlocked
                        ? 'opacity-65 cursor-not-allowed'
                        : active
                        ? 'border-sky-400 bg-sky-500/14 shadow-[0_0_24px_rgba(14,165,233,0.18)] cursor-pointer'
                        : 'hover:border-white/25 cursor-pointer'
                    }`}
                  >
                    <div
                      className="flex h-14 w-12 shrink-0 flex-col overflow-hidden rounded-lg border-4 shadow-sm"
                      style={{ borderColor: pt.borderMid }}
                    >
                      <div className="flex-1" style={{ backgroundColor: pt.stripeDark }} />
                      <div className="flex-1" style={{ backgroundColor: pt.stripeLight }} />
                      <div className="flex-1" style={{ backgroundColor: pt.stripeDark }} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-display text-lg font-extrabold text-white">
                          {pt.name}
                        </span>
                        {!unlocked ? (
                          <Lock className="h-4 w-4 shrink-0 text-amber-400" />
                        ) : active ? (
                          <Check className="h-4 w-4 shrink-0 text-emerald-400" />
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {!unlocked && pt.unlock
                          ? `Mở khóa: ${pt.unlock.label}`
                          : pt.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </BroadcastModal>
  );
};
