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
  const stripeCount = 8;
  const stripeH = PITCH_LENGTH / stripeCount;

  const padX = 1.6;
  const padZ = 2.0;
  const vbMinX = -halfW - padX;
  const vbMinY = -halfL - padZ;
  const vbW = PITCH_WIDTH + padX * 2;
  const vbH = PITCH_LENGTH + padZ * 2;

  // Striker aim vector (-sin(a), -cos(a))
  const strikerRad = striker ? (striker.angleDeg * Math.PI) / 180 : 0;
  const aimEndX = striker ? striker.x - Math.sin(strikerRad) * 3.4 : 0;
  const aimEndZ = striker ? striker.z - Math.cos(strikerRad) * 3.4 : 0;

  return (
    <svg
      viewBox={`${vbMinX} ${vbMinY} ${vbW} ${vbH}`}
      className={`select-none overflow-hidden rounded-md bg-[#12161D] ${className}`}
      aria-hidden="true"
    >
      {/* Outer mat */}
      <rect
        x={-halfW - 1.1}
        y={-halfL - 1.5}
        width={PITCH_WIDTH + 2.2}
        height={PITCH_LENGTH + 3.0}
        rx={0.9}
        fill="#164E29"
        stroke="#334155"
        strokeWidth={0.28}
      />

      {/* Alternating turf stripes */}
      {Array.from({ length: stripeCount }, (_, i) => (
        <rect
          key={i}
          x={-halfW}
          y={-halfL + i * stripeH}
          width={PITCH_WIDTH}
          height={stripeH + 0.04}
          fill={i % 2 === 0 ? '#1F6D39' : '#1B5E31'}
        />
      ))}

      {/* Pitch boundary, halfway line, penalty box, 6-yard box, center circle */}
      <rect
        x={-halfW}
        y={-halfL}
        width={PITCH_WIDTH}
        height={PITCH_LENGTH}
        fill="none"
        stroke="rgba(255,255,255,0.68)"
        strokeWidth={0.24}
      />
      <line
        x1={-halfW}
        y1={0}
        x2={halfW}
        y2={0}
        stroke="rgba(255,255,255,0.45)"
        strokeWidth={0.2}
      />
      <circle
        cx={0}
        cy={0}
        r={3.85}
        fill="none"
        stroke="rgba(255,255,255,0.45)"
        strokeWidth={0.2}
      />
      <rect
        x={-6.1}
        y={-halfL}
        width={12.2}
        height={5.4}
        fill="none"
        stroke="rgba(255,255,255,0.48)"
        strokeWidth={0.2}
      />
      <rect
        x={-3.3}
        y={-halfL}
        width={6.6}
        height={2.15}
        fill="none"
        stroke="rgba(255,255,255,0.42)"
        strokeWidth={0.18}
      />

      {/* Side rebound rails */}
      {sideRails && (
        <>
          <rect
            x={-halfW - 0.5}
            y={-halfL}
            width={0.5}
            height={PITCH_LENGTH}
            rx={0.16}
            fill="#F59E0B"
          />
          <rect
            x={halfW}
            y={-halfL}
            width={0.5}
            height={PITCH_LENGTH}
            rx={0.16}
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
        fill="rgba(255,255,255,0.16)"
        stroke="rgba(255,255,255,0.9)"
        strokeWidth={0.26}
      />
      <circle cx={-goalHalfW} cy={TARGET_GOAL_Z} r={0.28} fill="#FFFFFF" />
      <circle cx={goalHalfW} cy={TARGET_GOAL_Z} r={0.28} fill="#FFFFFF" />

      {/* Top-down Goal Blocker Bar Indicators */}
      {blockerPanels.map((p) => {
        const isTopOnly = p.shape === 'lower_open';
        const isBotOnly = p.shape === 'upper_open';
        return (
          <rect
            key={p.id}
            x={p.minX}
            y={TARGET_GOAL_Z - 0.28}
            width={Math.max(0.28, p.maxX - p.minX)}
            height={0.56}
            fill={isTopOnly ? '#38BDF8' : isBotOnly ? '#F59E0B' : '#D4AF37'}
            opacity={0.9}
          />
        );
      })}

      {/* Mini front-elevation Goal Cover inset badge in top-right when blocked */}
      {blockerPanels.length > 0 && (
        <g transform={`translate(${halfW - 6.8}, ${-halfL + 0.8}) scale(1.75)`}>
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
          cy={TARGET_GOAL_Z - 0.22}
          r={Math.max(0.4, gt.radius * 1.15)}
          fill="rgba(56, 189, 248, 0.28)"
          stroke="#FBBF24"
          strokeWidth={0.18}
        />
      ))}

      {/* Obstacle Cards & Boards */}
      {obstacles.map((obs) => {
        const isBoard = obs.role === 'board';
        const isKeeper = obs.role === 'keeper';
        const isTeammate = obs.role === 'teammate';
        const hw = (isBoard ? BOARD_HALF_W : CARD_HALF_W) * 1.35;
        const hd = (isBoard ? BOARD_HALF_D : CARD_HALF_D) * 1.35;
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
              rx={0.16}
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
              strokeWidth={0.16}
            />
            {!isBoard && (
              <line
                x1={-hw + 0.1}
                y1={0}
                x2={hw - 0.1}
                y2={0}
                stroke="rgba(255,255,255,0.8)"
                strokeWidth={0.12}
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
            strokeWidth={0.28}
            strokeDasharray="0.5 0.35"
          />
          <g
            transform={`translate(${striker.x}, ${striker.z}) rotate(${-striker.angleDeg})`}
          >
            <rect
              x={-CARD_HALF_W * 1.35}
              y={-CARD_HALF_D * 1.35}
              width={CARD_HALF_W * 2.7}
              height={CARD_HALF_D * 2.7}
              rx={0.16}
              fill="#2563EB"
              stroke="#DBEAFE"
              strokeWidth={0.18}
            />
          </g>
        </g>
      )}

      {/* Ball Start Marker */}
      <circle
        cx={ballStart.x}
        cy={ballStart.z}
        r={0.52}
        fill="#FFFFFF"
        stroke="#0F172A"
        strokeWidth={0.18}
      />
    </svg>
  );
};
