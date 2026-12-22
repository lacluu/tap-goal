import React from 'react';
import {
  Fo4ClubDef,
  Fo4LeagueDef,
  Fo4PlayerDef,
  Fo4SeasonDef,
} from '../catalog/fo4Catalog';
import { JerseyPattern } from '../types/game';

interface Fo4PaperCardProps {
  /** Thẻ mùa giải FO4 đầy đủ (nếu có) */
  player?: Fo4PlayerDef;
  season?: Fo4SeasonDef;
  club?: Fo4ClubDef;
  league?: Fo4LeagueDef;
  /** Thuộc tính fallback cho các cầu thủ gốc trong cửa hàng (NOVA, SOLARIS, CYCLONE) */
  fallbackName?: string;
  fallbackNumber?: number;
  fallbackBadge?: string;
  fallbackPrimary?: string;
  fallbackSecondary?: string;
  fallbackAccent?: string;
  fallbackText?: string;
  compact?: boolean;
}

function getPatternOverlay(pattern: JerseyPattern, accent: string): React.CSSProperties {
  switch (pattern) {
    case 'stripes':
      return {
        backgroundImage: `repeating-linear-gradient(90deg, transparent, transparent 14px, ${accent}22 14px, ${accent}22 22px)`,
      };
    case 'hoops':
      return {
        backgroundImage: `repeating-linear-gradient(180deg, transparent, transparent 16px, ${accent}24 16px, ${accent}24 23px)`,
      };
    case 'sash':
      return {
        backgroundImage: `linear-gradient(135deg, transparent 36%, ${accent}38 36%, ${accent}38 52%, transparent 52%)`,
      };
    case 'chevron':
      return {
        backgroundImage: `linear-gradient(155deg, transparent 42%, ${accent}2D 42%, ${accent}2D 50%, transparent 50%), linear-gradient(205deg, transparent 42%, ${accent}2D 42%, ${accent}2D 50%, transparent 50%)`,
      };
    case 'collar_accent':
      return {
        backgroundImage: `radial-gradient(circle at 50% 0%, ${accent}44 0%, transparent 52%)`,
      };
    case 'classic':
    default:
      return {
        backgroundImage: `linear-gradient(180deg, ${accent}1A 0%, transparent 45%)`,
      };
  }
}

export const Fo4PaperCard: React.FC<Fo4PaperCardProps> = ({
  player,
  season,
  club,
  league,
  fallbackName = 'PLAYER',
  fallbackNumber = 10,
  fallbackBadge = 'SP',
  fallbackPrimary = '#1E3A8A',
  fallbackSecondary = '#0F172A',
  fallbackAccent = '#93C5FD',
  fallbackText = '#FFFFFF',
  compact = false,
}) => {
  const cardBg = season?.cardBg ?? fallbackPrimary;
  const cardBgEnd = season?.cardBgEnd ?? fallbackSecondary;
  const borderHex = season?.borderHex ?? fallbackAccent;
  const accentHex = season?.accentHex ?? fallbackAccent;
  const textHex = season?.textHex ?? fallbackText;
  const badgeBg = season?.badgeBg ?? fallbackAccent;
  const badgeText = season?.badgeText ?? '#0F172A';
  const foilHex = season?.foilHex ?? 'rgba(255,255,255,0.18)';
  const pattern: JerseyPattern = season?.pattern ?? 'sash';

  const displayBadge = season?.shortBadge ?? fallbackBadge;
  const displayName = player?.shortName ?? fallbackName;
  const displayNumber = player?.number ?? fallbackNumber;
  const isLightCard = season?.code === 'ICON' || season?.code === 'ICON_TM';

  return (
    <div
      className={`relative mx-auto flex flex-col items-center select-none ${
        compact ? 'w-[104px]' : 'w-[126px]'
      }`}
    >
      {/* Top cut-paper fold lip (tab đỉnh thẻ giấy) */}
      <div
        className="h-1.5 w-[68%] rounded-t-sm border-x border-t opacity-90"
        style={{
          background: `linear-gradient(180deg, ${borderHex}55, ${cardBg})`,
          borderColor: `${borderHex}AA`,
        }}
      />

      {/* Main folded cardstock standee */}
      <div
        className="relative w-full overflow-hidden rounded-t-lg rounded-b-[4px] border-[1.5px] shadow-[0_8px_18px_rgba(0,0,0,0.5)]"
        style={{
          height: compact ? '126px' : '150px',
          background: `linear-gradient(160deg, ${cardBg} 0%, ${cardBgEnd} 100%)`,
          borderColor: borderHex,
          color: textHex,
        }}
      >
        {/* Subtle jersey / season pattern */}
        <div
          className="pointer-events-none absolute inset-0"
          style={getPatternOverlay(pattern, accentHex)}
        />

        {/* Tactile paper fiber & diagonal foil sheen */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `linear-gradient(122deg, transparent 18%, ${foilHex} 40%, transparent 56%)`,
          }}
        />

        {/* Center vertical paper crease shadow */}
        <div
          className="pointer-events-none absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2"
          style={{
            background: isLightCard
              ? 'linear-gradient(90deg, rgba(60,40,10,0.12), rgba(255,255,255,0.45), rgba(60,40,10,0.08))'
              : 'linear-gradient(90deg, rgba(0,0,0,0.28), rgba(255,255,255,0.14), rgba(0,0,0,0.18))',
          }}
        />

        {/* Top header: OVR/POS + Season badge */}
        <div className="relative z-10 flex items-start justify-between px-2 pt-1.5">
          <div className="leading-none">
            {player ? (
              <>
                <div className="font-mono text-base font-black tracking-tight tabular-nums">
                  {player.ovr}
                </div>
                <div
                  className="text-[9px] font-bold tracking-wider uppercase opacity-90"
                  style={{ color: isLightCard ? '#5C3B0C' : accentHex }}
                >
                  {player.position}
                </div>
              </>
            ) : (
              <div className="pt-0.5 text-[9px] font-extrabold tracking-widest uppercase opacity-85">
                {displayBadge}
              </div>
            )}
          </div>

          <span
            className="rounded-[3px] px-1.5 py-0.5 font-mono text-[9px] font-black tracking-tight shadow-xs"
            style={{
              backgroundColor: badgeBg,
              color: badgeText,
            }}
          >
            {displayBadge}
          </span>
        </div>

        {/* Center big jersey number */}
        <div className="relative z-10 flex flex-1 flex-col items-center justify-center pt-1.5">
          <div
            className="relative flex h-12 w-12 items-center justify-center rounded-full border"
            style={{
              borderColor: `${borderHex}66`,
              background: isLightCard ? 'rgba(255,255,255,0.38)' : 'rgba(0,0,0,0.24)',
            }}
          >
            <span
              className="font-display text-3xl font-black leading-none tracking-tight tabular-nums"
              style={{
                textShadow: isLightCard
                  ? '0 1px 0 rgba(255,255,255,0.6)'
                  : '0 2px 6px rgba(0,0,0,0.55)',
              }}
            >
              {displayNumber}
            </span>
          </div>

          {league && !compact && (
            <span
              className="mt-1 rounded-xs px-1.5 py-[1px] text-[8px] font-bold tracking-widest uppercase opacity-90"
              style={{
                backgroundColor: isLightCard ? 'rgba(28,20,6,0.12)' : 'rgba(255,255,255,0.12)',
              }}
            >
              {league.shortCode} · {player?.year ?? ''}
            </span>
          )}
        </div>

        {/* Bottom paper name stripe + club dot */}
        <div
          className="absolute inset-x-0 bottom-0 z-10 border-t px-1.5 py-1.5 text-center"
          style={{
            borderColor: `${borderHex}66`,
            background: isLightCard
              ? 'linear-gradient(180deg, rgba(255,248,225,0.88), rgba(214,199,163,0.95))'
              : 'linear-gradient(180deg, rgba(0,0,0,0.32), rgba(0,0,0,0.68))',
          }}
        >
          <div className="truncate font-display text-[11px] font-black tracking-wide uppercase leading-none">
            {displayName}
          </div>
          {club && (
            <div className="mt-0.5 flex items-center justify-center gap-1 text-[8px] font-bold tracking-wider opacity-90">
              <span
                className="inline-block h-1.5 w-1.5 rounded-full border border-white/50"
                style={{ backgroundColor: club.primaryHex }}
              />
              <span>{club.shortName}</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom folded paper standee flap (đế gập 3D của thẻ giấy) */}
      <div
        className="h-2.5 w-[108%] rounded-b-sm border-x border-b opacity-85"
        style={{
          transform: 'perspective(90px) rotateX(48deg)',
          transformOrigin: 'top center',
          background: `linear-gradient(180deg, ${cardBgEnd}, ${borderHex}55)`,
          borderColor: `${borderHex}AA`,
          boxShadow: '0 4px 10px rgba(0,0,0,0.45)',
        }}
      />
    </div>
  );
};
