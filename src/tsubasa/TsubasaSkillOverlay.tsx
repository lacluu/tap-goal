import React, { useEffect, useRef, useState } from 'react';
import { Film, Flame, Sparkles, X } from 'lucide-react';
import { GameSnapshot } from '../managers/GameStateManager';
import { getSkillEffectSpec } from './effectsSpec';
import { recognizeTsubasaSkill, telemetryFromGameSnapshot } from './skillRecognizer';
import { TsubasaAnimeVfxOverlay } from './TsubasaAnimeVfxOverlay';
import { TsubasaSkillCinematic } from './TsubasaSkillCinematic';
import { SkillRecognitionResult } from './types';

interface TsubasaSkillOverlayProps {
  snapshot: GameSnapshot;
  preferredPlayerId: string | null;
  muted?: boolean;
  onToggleMute?: () => void;
  onVisualSkillChange?: (skillId: string | null) => void;
  onOpenLab: () => void;
  onDisable: () => void;
}

export const TsubasaSkillOverlay: React.FC<TsubasaSkillOverlayProps> = ({
  snapshot,
  preferredPlayerId,
  muted = false,
  onToggleMute,
  onVisualSkillChange,
  onOpenLab,
  onDisable,
}) => {
  const prevStateRef = useRef(snapshot.state);
  const lastShotParamsRef = useRef({
    chargePower: snapshot.chargePower,
    loftRatio: snapshot.loftRatio,
    strikerAngleDeg: snapshot.strikerAngleDeg,
    strikerEdgeOffset: snapshot.strikerEdgeOffset,
    shotTechnique: snapshot.shotTechnique,
  });
  const [liveResult, setLiveResult] = useState<SkillRecognitionResult | null>(null);
  const [calloutVisible, setCalloutVisible] = useState(false);
  const [triggerKey, setTriggerKey] = useState(0);
  const [cutInEnabled, setCutInEnabled] = useState(false);
  const [activeCutIn, setActiveCutIn] = useState<SkillRecognitionResult | null>(null);

  useEffect(() => {
    if (
      snapshot.state === 'AIMING' ||
      snapshot.state === 'CHARGING' ||
      snapshot.state === 'PLACING'
    ) {
      lastShotParamsRef.current = {
        chargePower: snapshot.chargePower,
        loftRatio: snapshot.loftRatio,
        strikerAngleDeg: snapshot.strikerAngleDeg,
        strikerEdgeOffset: snapshot.strikerEdgeOffset,
        shotTechnique: snapshot.shotTechnique,
      };
    }

    const prevState = prevStateRef.current;
    prevStateRef.current = snapshot.state;

    if (prevState !== 'SIMULATING' && snapshot.state === 'SIMULATING') {
      const telemetry = telemetryFromGameSnapshot(lastShotParamsRef.current);
      const detected = recognizeTsubasaSkill(telemetry, preferredPlayerId);
      setLiveResult(detected);
      setCalloutVisible(true);
      setTriggerKey((k) => k + 1);
      onVisualSkillChange?.(detected.topMatch.skill.id);

      if (cutInEnabled && detected.topMatch.confidence >= 65) {
        setActiveCutIn(detected);
      }

      const timer = window.setTimeout(() => setCalloutVisible(false), 3600);
      return () => window.clearTimeout(timer);
    }

    if (snapshot.state === 'AIMING' || snapshot.state === 'PLACING') {
      onVisualSkillChange?.(null);
    }
  }, [
    snapshot.state,
    snapshot.chargePower,
    snapshot.loftRatio,
    snapshot.strikerAngleDeg,
    snapshot.strikerEdgeOffset,
    snapshot.shotTechnique,
    preferredPlayerId,
    cutInEnabled,
    onVisualSkillChange,
  ]);

  useEffect(() => {
    return () => {
      onVisualSkillChange?.(null);
    };
  }, [onVisualSkillChange]);

  const previewResult = recognizeTsubasaSkill(
    telemetryFromGameSnapshot({
      chargePower: snapshot.chargePower,
      loftRatio: snapshot.loftRatio,
      strikerAngleDeg: snapshot.strikerAngleDeg,
      strikerEdgeOffset: snapshot.strikerEdgeOffset,
      shotTechnique: snapshot.shotTechnique,
    }),
    preferredPlayerId
  );

  const displayed = calloutVisible && liveResult ? liveResult : previewResult;
  const displayedSpec = getSkillEffectSpec(displayed.topMatch.skill.id);

  const handleManualAuraTrigger = () => {
    setLiveResult(previewResult);
    setCalloutVisible(true);
    setTriggerKey((k) => k + 1);
    onVisualSkillChange?.(previewResult.topMatch.skill.id);
    if (cutInEnabled) {
      setActiveCutIn(previewResult);
    }
  };

  return (
    <>
      <div
        className="broadcast-glass pointer-events-auto fixed left-4 top-[68px] z-20 hidden w-64 rounded-2xl p-3.5 md:block"
        style={{
          borderColor: `${displayedSpec.primaryColor}55`,
          boxShadow: `0 12px 32px rgba(0, 0, 0, 0.55), inset 0 1px 0 ${displayedSpec.primaryColor}33`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenLab}
            className="flex items-center gap-1.5 text-left text-[11px] font-bold text-sky-300 hover:text-sky-200 cursor-pointer"
          >
            <Flame className="h-3.5 w-3.5 text-orange-400" />
            <span>Tsubasa Skill Mode</span>
          </button>
          <button
            type="button"
            onClick={onDisable}
            title="Tắt nhận diện Tsubasa trên sân 3D"
            className="rounded-lg p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-2">
          <div className="flex items-baseline justify-between gap-2">
            <p
              className="truncate font-display text-lg font-extrabold leading-tight tracking-wide"
              style={{ color: displayed.topMatch.skill.auraHex }}
            >
              {displayed.topMatch.skill.name}
            </p>
            <span className="shrink-0 font-mono text-xs font-extrabold tabular-nums text-white">
              {displayed.topMatch.confidence}%
            </span>
          </div>

          {displayed.topMatch.skill.japaneseName && (
            <p className="font-manga-jp mt-0.5 text-[11px] font-bold text-slate-200">
              {displayed.topMatch.skill.japaneseName}
            </p>
          )}

          <p className="mt-0.5 text-[11px] text-slate-300">
            {displayed.topMatch.player.name} #{displayed.topMatch.player.number}
            <span className="mx-1 text-slate-500">·</span>
            <span className="font-medium text-slate-200">{displayedSpec.elementLabel}</span>
          </p>
        </div>

        <div className="mt-2.5 flex items-center gap-1.5 border-t border-white/10 pt-2.5">
          <button
            type="button"
            onClick={handleManualAuraTrigger}
            className="flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-extrabold text-slate-950 transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: displayedSpec.primaryColor }}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Kích hoạt Aura</span>
          </button>
          <button
            type="button"
            onClick={() => setCutInEnabled((v) => !v)}
            title="Phát video Cut-in 5-10s khi tung chiêu khớp >= 65%"
            className={`flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
              cutInEnabled
                ? 'border-orange-400/60 bg-orange-500/20 text-orange-200'
                : 'border-white/15 bg-white/5 text-slate-400 hover:text-white'
            }`}
          >
            <Film className="h-3 w-3" />
            <span>Cut-in</span>
          </button>
        </div>
      </div>

      {calloutVisible && liveResult && !activeCutIn && (
        <TsubasaAnimeVfxOverlay
          player={liveResult.topMatch.player}
          skill={liveResult.topMatch.skill}
          confidence={liveResult.topMatch.confidence}
          triggerKey={triggerKey}
          durationMs={3400}
          onComplete={() => setCalloutVisible(false)}
        />
      )}

      {activeCutIn && (
        <TsubasaSkillCinematic
          player={activeCutIn.topMatch.player}
          skill={activeCutIn.topMatch.skill}
          muted={muted}
          onToggleMute={() => onToggleMute?.()}
          onComplete={() => setActiveCutIn(null)}
        />
      )}
    </>
  );
};
