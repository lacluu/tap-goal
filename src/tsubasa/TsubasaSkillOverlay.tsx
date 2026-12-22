import React, { useEffect, useRef, useState } from 'react';
import { Flame, X } from 'lucide-react';
import { GameSnapshot } from '../managers/GameStateManager';
import { recognizeTsubasaSkill, telemetryFromGameSnapshot } from './skillRecognizer';
import { SkillRecognitionResult } from './types';

interface TsubasaSkillOverlayProps {
  snapshot: GameSnapshot;
  preferredPlayerId: string | null;
  onOpenLab: () => void;
  onDisable: () => void;
}

export const TsubasaSkillOverlay: React.FC<TsubasaSkillOverlayProps> = ({
  snapshot,
  preferredPlayerId,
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

  // Theo dõi thông số trước khi bóng rời chân (không can thiệp vào vật lý game gốc)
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
      const timer = window.setTimeout(() => setCalloutVisible(false), 3800);
      return () => window.clearTimeout(timer);
    }
  }, [
    snapshot.state,
    snapshot.chargePower,
    snapshot.loftRatio,
    snapshot.strikerAngleDeg,
    snapshot.strikerEdgeOffset,
    snapshot.shotTechnique,
    preferredPlayerId,
  ]);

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

  return (
    <>
      {/* Góc phải nhỏ gọn: đọc dự đoán skill trực tiếp khi người chơi đang ngắm */}
      <div className="pointer-events-auto fixed left-4 top-20 z-20 hidden w-60 rounded-xl border border-white/12 bg-[#12161F]/90 p-3 shadow-lg backdrop-blur-md md:block">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onOpenLab}
            className="flex items-center gap-1.5 text-left text-[11px] font-semibold text-sky-300 hover:text-sky-200 cursor-pointer"
          >
            <Flame className="h-3.5 w-3.5 text-orange-400" />
            <span>Tsubasa Skill Radar</span>
          </button>
          <button
            type="button"
            onClick={onDisable}
            title="Tắt nhận diện Tsubasa trên sân 3D"
            className="rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-2">
          <p
            className="font-display text-lg font-extrabold leading-tight tracking-wide"
            style={{ color: displayed.topMatch.skill.auraHex }}
          >
            {displayed.topMatch.skill.name}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-300">
            {displayed.topMatch.player.name} #{displayed.topMatch.player.number}
            <span className="mx-1 text-slate-500">·</span>
            <span className="font-mono tabular-nums text-white">
              {displayed.topMatch.confidence}%
            </span>
          </p>
          <p className="mt-1 text-[10px] leading-snug text-slate-400">
            {displayed.topMatch.skill.viName}
          </p>
        </div>
      </div>

      {/* Hiệu ứng hô chiêu anime khi cú sút được tung ra */}
      {calloutVisible && liveResult && (
        <div className="pointer-events-none fixed inset-x-0 top-32 z-30 flex justify-center px-4">
          <div
            className="animate-goal-pop rounded-xl border bg-[#0E131D]/94 px-6 py-3 text-center shadow-2xl backdrop-blur-md"
            style={{ borderColor: liveResult.topMatch.skill.auraHex }}
          >
            <p className="text-[11px] font-medium text-slate-300">
              {liveResult.topMatch.player.name} · #{liveResult.topMatch.player.number}{' '}
              <span className="mx-1 text-slate-500">·</span>
              <span className="font-mono tabular-nums text-white">
                Khớp {liveResult.topMatch.confidence}%
              </span>
            </p>
            <p
              className="mt-0.5 font-display text-3xl font-extrabold italic tracking-wide sm:text-4xl"
              style={{ color: liveResult.topMatch.skill.auraHex }}
            >
              {liveResult.topMatch.skill.name.toUpperCase()}!
            </p>
            <p className="mt-0.5 text-xs text-slate-200">
              “{liveResult.topMatch.skill.quote}”
            </p>
          </div>
        </div>
      )}
    </>
  );
};
