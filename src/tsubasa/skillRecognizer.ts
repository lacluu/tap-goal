import { ALL_TSUBASA_SKILLS } from './characters';
import {
  SkillRecognitionMatch,
  SkillRecognitionResult,
  TsubasaShotTelemetry,
  TsubasaSkillDef,
} from './types';

function rangeDistance(value: number, [min, max]: [number, number]): number {
  if (value >= min && value <= max) return 0;
  return value < min ? min - value : value - max;
}

export function telemetryFromGameSnapshot(params: {
  chargePower: number;
  loftRatio: number;
  strikerAngleDeg: number;
  strikerEdgeOffset: number;
  shotTechnique: 'standard' | 'topspin' | 'knuckle';
}): TsubasaShotTelemetry {
  // Chuyển đổi thông số góc & cạnh chạm thành độ xoáy chuẩn hóa -1..1
  const edgeNorm = params.strikerEdgeOffset / 0.58;
  const angleNorm = params.strikerAngleDeg / 85;
  const spin = Math.max(-1, Math.min(1, edgeNorm * 0.65 + angleNorm * 0.55));
  return {
    power: Math.max(0, Math.min(1, params.chargePower)),
    spin,
    loft: Math.max(0, Math.min(1, params.loftRatio)),
    angleDeg: Math.max(-85, Math.min(85, params.strikerAngleDeg)),
    edgeOffset: Math.max(-0.58, Math.min(0.58, params.strikerEdgeOffset)),
    technique: params.shotTechnique,
  };
}

function buildReasons(
  telemetry: TsubasaShotTelemetry,
  skill: TsubasaSkillDef
): string[] {
  const reasons: string[] = [];
  const pct = Math.round(telemetry.power * 100);
  const loftPct = Math.round(telemetry.loft * 100);
  const spinPct = Math.round(Math.abs(telemetry.spin) * 100);

  if (rangeDistance(telemetry.power, skill.signature.power) <= 0.08) {
    reasons.push(`Lực sút ${pct}% khớp dải đặc trưng`);
  }
  if (rangeDistance(telemetry.loft, skill.signature.loft) <= 0.1) {
    reasons.push(
      loftPct >= 55
        ? `Quỹ đạo bổng ${loftPct}%`
        : loftPct <= 22
        ? `Bóng sệt sát cỏ (${loftPct}%)`
        : `Độ bổng tầm trung (${loftPct}%)`
    );
  }
  if (rangeDistance(Math.abs(telemetry.spin), skill.signature.absSpin) <= 0.15) {
    reasons.push(
      spinPct >= 55
        ? `Độ xoáy cực gắt (${spinPct}%)`
        : `Hướng bóng ổn định (${spinPct}%)`
    );
  }
  if (skill.signature.preferredTechnique?.includes(telemetry.technique)) {
    const techLabel =
      telemetry.technique === 'topspin'
        ? 'Topspin Dip'
        : telemetry.technique === 'knuckle'
        ? 'Knuckleball'
        : 'Standard';
    reasons.push(`Kỹ thuật ${techLabel} phù hợp`);
  }
  if (reasons.length === 0) {
    reasons.push('Khớp gần nhất theo lực & hướng chạm bóng');
  }
  return reasons.slice(0, 3);
}

/**
 * Bộ nhận diện Skill Captain Tsubasa thuần toán học — độc lập hoàn toàn với vật lý game gốc.
 */
export function recognizeTsubasaSkill(
  telemetry: TsubasaShotTelemetry,
  preferredPlayerId?: string | null
): SkillRecognitionResult {
  const absSpin = Math.abs(telemetry.spin);
  const absAngle = Math.abs(telemetry.angleDeg);

  const scored: SkillRecognitionMatch[] = ALL_TSUBASA_SKILLS.map(
    ({ player, skill }) => {
      const dPower = rangeDistance(telemetry.power, skill.signature.power) * 2.8;
      const dSpin = rangeDistance(absSpin, skill.signature.absSpin) * 1.9;
      const dLoft = rangeDistance(telemetry.loft, skill.signature.loft) * 2.5;
      const dAngle =
        (rangeDistance(absAngle, skill.signature.absAngle) / 85) * 1.4;

      const techPenalty = skill.signature.preferredTechnique
        ? skill.signature.preferredTechnique.includes(telemetry.technique)
          ? 0
          : 0.34
        : 0;

      // Nhẹ nhàng ưu tiên skill của cầu thủ đang chọn trong bộ giả lập
      const playerBonus =
        preferredPlayerId && player.id === preferredPlayerId ? -0.14 : 0;

      const distance = Math.max(
        0,
        dPower + dSpin + dLoft + dAngle + techPenalty + playerBonus
      );
      const confidence = Math.round(
        Math.max(28, Math.min(99, 100 * Math.exp(-distance * 0.85)))
      );

      return {
        skill,
        player,
        confidence,
        distance,
        reasons: buildReasons(telemetry, skill),
      };
    }
  );

  scored.sort((a, b) => a.distance - b.distance);

  return {
    topMatch: scored[0],
    alternatives: scored.slice(1, 4),
    telemetry,
    detectedAt: Date.now(),
  };
}
