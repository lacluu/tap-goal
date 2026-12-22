import React from 'react';
import {
  BOARD_HALF_D,
  BOARD_HALF_W,
  CARD_HALF_D,
  CARD_HALF_W,
  GOAL_DEPTH,
  GOAL_HEIGHT,
  GOAL_WIDTH,
  GoalBlockerPreset,
  GoalTargetDef,
  ObstacleCardDef,
  PITCH_LENGTH,
  PITCH_WIDTH,
  TARGET_GOAL_Z,
  Vec2,
  getGoalBlockerPanels,
} from '../types/game';

interface MapThumbnailProps {
  ballStart: Vec2;
  obstacles: ObstacleCardDef[];
  sideRails: boolean;
  goalBlocker?: GoalBlockerPreset;
  goalTargets?: GoalTargetDef[];
  striker?: { x: number; z: number; angleDeg: number } | null;
  className?: string;
}

export const MapThumbnail: React.FC<MapThumbnailProps> = ({
  ballStart,
  obstacles,
  sideRails,
  goalBlocker = 'none',
  goalTargets = [],
  striker = null,
  className = '',
}) => {
  const halfW = PITCH_WIDTH / 2;
  const halfL = PITCH_LENGTH / 2;
  const goalHalfW = GOAL_WIDTH / 2;
  const blockerPanels = getGoalBlockerPanels(goalBlocker);
  const stripeCount = 6;
  const stripeH = PITCH_LENGTH / stripeCount;

  // Striker aim vector (-sin(a), -cos(a))
  const strikerRad = striker ? (striker.angleDeg * Math.PI) / 180 : 0;
  const aimEndX = striker ? striker.x - Math.sin(strikerRad) * 1.9 : 0;
  const aimEndZ = striker ? striker.z - Math.cos(strikerRad) * 1.9 : 0;

  return (
    <svg
      viewBox="-6.5 -10.3 13 19.6"
      className={`select-none overflow-hidden rounded-md bg-[#12161D] ${className}`}
      aria-hidden="true"
    >
      {/* Outer mat */}
      <rect
        x={-6.3}
        y={-10.0}
        width={12.6}
        height={19.0}
        rx={0.5}
        fill="#164E29"
        stroke="#334155"
        strokeWidth={0.14}
      />

      {/* Alternating turf stripes */}
      {Array.from({ length: stripeCount }, (_, i) => (
        <rect
          key={i}
          x={-halfW}
          y={-halfL + i * stripeH}
          width={PITCH_WIDTH}
          height={stripeH + 0.02}
          fill={i % 2 === 0 ? '#1F6D39' : '#1B5E31'}
        />
      ))}

      {/* Pitch boundary, halfway line, penalty box, center circle */}
      <rect
        x={-halfW}
        y={-halfL}
        width={PITCH_WIDTH}
        height={PITCH_LENGTH}
        fill="none"
        stroke="rgba(255,255,255,0.68)"
        strokeWidth={0.12}
      />
      <line
        x1={-halfW}
        y1={0}
        x2={halfW}
        y2={0}
        stroke="rgba(255,255,255,0.45)"
        strokeWidth={0.1}
      />
      <circle
        cx={0}
        cy={0}
        r={1.75}
        fill="none"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth={0.1}
      />
      <rect
        x={-3.4}
        y={-halfL}
        width={6.8}
        height={3.6}
        fill="none"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth={0.1}
      />

      {/* Side rebound rails */}
      {sideRails && (
        <>
          <rect
            x={-halfW - 0.28}
            y={-halfL}
            width={0.28}
            height={PITCH_LENGTH}
            rx={0.08}
            fill="#F59E0B"
          />
          <rect
            x={halfW}
            y={-halfL}
            width={0.28}
            height={PITCH_LENGTH}
            rx={0.08}
            fill="#F59E0B"
          />
        </>
      )}

      {/* Target Goal Net & Posts at top (-Z) */}
      <rect
        x={-goalHalfW}
        y={TARGET_GOAL_Z - GOAL_DEPTH}
        width={GOAL_WIDTH}
        height={GOAL_DEPTH}
        fill="rgba(255,255,255,0.12)"
        stroke="rgba(255,255,255,0.85)"
        strokeWidth={0.14}
      />
      <circle cx={-goalHalfW} cy={TARGET_GOAL_Z} r={0.16} fill="#FFFFFF" />
      <circle cx={goalHalfW} cy={TARGET_GOAL_Z} r={0.16} fill="#FFFFFF" />

      {/* Top-down Goal Blocker Bar Indicators */}
      {blockerPanels.map((p) => {
        const isTopOnly = p.shape === 'lower_open';
        const isBotOnly = p.shape === 'upper_open';
        return (
          <rect
            key={p.id}
            x={p.minX}
            y={TARGET_GOAL_Z - 0.16}
            width={Math.max(0.16, p.maxX - p.minX)}
            height={0.32}
            fill={isTopOnly ? '#38BDF8' : isBotOnly ? '#F59E0B' : '#D4AF37'}
            opacity={0.85}
          />
        );
      })}

      {/* Mini front-elevation Goal Cover inset badge in top-right when blocked */}
      {blockerPanels.length > 0 && (
        <g transform="translate(2.25, -9.75)">
          <rect
            x={-0.15}
            y={-0.15}
            width={3.7}
            height={1.45}
            rx={0.18}
            fill="rgba(15,17,21,0.92)"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth={0.08}
          />
          {blockerPanels.map((p) => {
            const x1 = ((p.minX + goalHalfW) / GOAL_WIDTH) * 3.4;
            const w = ((p.maxX - p.minX) / GOAL_WIDTH) * 3.4;
            const yTop = 1.15 - (p.maxY / GOAL_HEIGHT) * 1.15;
            const h = ((p.maxY - p.minY) / GOAL_HEIGHT) * 1.15;

            if (p.shape === 'corners' && p.openCorners) {
              const rx = (0.8 / GOAL_WIDTH) * 3.4;
              const ry = (0.58 / GOAL_HEIGHT) * 1.15;
              const open = new Set(p.openCorners);
              const corners: Array<{ id: string; cx: number; cy: number }> = [
                { id: 'tl', cx: 0, cy: 0 },
                { id: 'tr', cx: 3.4, cy: 0 },
                { id: 'bl', cx: 0, cy: 1.15 },
                { id: 'br', cx: 3.4, cy: 1.15 },
              ];
              return (
                <g key={`inset_${p.id}`}>
                  <rect
                    x={0}
                    y={0}
                    width={3.4}
                    height={1.15}
                    fill="#2B323C"
                    stroke="#D4AF37"
                    strokeWidth={0.08}
                  />
                  {corners
                    .filter((c) => open.has(c.id as 'tl' | 'tr' | 'bl' | 'br'))
                    .map((c) => (
                      <ellipse
                        key={c.id}
                        cx={c.cx}
                        cy={c.cy}
                        rx={rx}
                        ry={ry}
                        fill="#12161D"
                        stroke="#D4AF37"
                        strokeWidth={0.07}
                      />
                    ))}
                </g>
              );
            }

            return (
              <rect
                key={`inset_${p.id}`}
                x={x1}
                y={yTop}
                width={Math.max(0.12, w)}
                height={Math.max(0.1, h)}
                fill="#2B323C"
                stroke="#D4AF37"
                strokeWidth={0.07}
              />
            );
          })}
          <rect
            x={0}
            y={0}
            width={3.4}
            height={1.15}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={0.08}
          />
        </g>
      )}

      {/* Bonus Goal Target Rings */}
      {goalTargets.map((gt) => (
        <circle
          key={gt.id}
          cx={gt.x}
          cy={TARGET_GOAL_Z - 0.14}
          r={Math.max(0.24, gt.radius * 0.72)}
          fill="rgba(56, 189, 248, 0.25)"
          stroke="#FBBF24"
          strokeWidth={0.11}
        />
      ))}

      {/* Obstacle Cards & Boards */}
      {obstacles.map((obs) => {
        const isBoard = obs.role === 'board';
        const isKeeper = obs.role === 'keeper';
        const isTeammate = obs.role === 'teammate';
        const hw = isBoard ? BOARD_HALF_W : CARD_HALF_W;
        const hd = isBoard ? BOARD_HALF_D : CARD_HALF_D;
        return (
          <g
            key={obs.id}
            transform={`translate(${obs.x}, ${obs.z}) rotate(${-obs.angleDeg})`}
          >
            <rect
              x={-hw}
              y={-hd}
              width={hw * 2}
              height={hd * 2}
              rx={0.1}
              fill={
                isBoard
                  ? '#F59E0B'
                  : isKeeper
                  ? '#334155'
                  : isTeammate
                  ? '#0D9488'
                  : '#DC2626'
              }
              stroke={
                isBoard
                  ? '#FEF3C7'
                  : isKeeper
                  ? '#E2E8F0'
                  : isTeammate
                  ? '#99F6E4'
                  : '#FECACA'
              }
              strokeWidth={0.09}
            />
            {!isBoard && (
              <line
                x1={-hw + 0.08}
                y1={0}
                x2={hw - 0.08}
                y2={0}
                stroke="rgba(255,255,255,0.75)"
                strokeWidth={0.07}
              />
            )}
          </g>
        );
      })}

      {/* Optional Striker & Aim Vector (used on Saved Shots) */}
      {striker && (
        <g>
          <line
            x1={striker.x}
            y1={striker.z}
            x2={aimEndX}
            y2={aimEndZ}
            stroke="#60A5FA"
            strokeWidth={0.16}
            strokeDasharray="0.28 0.2"
          />
          <g
            transform={`translate(${striker.x}, ${striker.z}) rotate(${-striker.angleDeg})`}
          >
            <rect
              x={-CARD_HALF_W}
              y={-CARD_HALF_D}
              width={CARD_HALF_W * 2}
              height={CARD_HALF_D * 2}
              rx={0.1}
              fill="#2563EB"
              stroke="#DBEAFE"
              strokeWidth={0.1}
            />
          </g>
        </g>
      )}

      {/* Ball Start Marker */}
      <circle
        cx={ballStart.x}
        cy={ballStart.z}
        r={0.3}
        fill="#FFFFFF"
        stroke="#0F172A"
        strokeWidth={0.1}
      />
    </svg>
  );
};
