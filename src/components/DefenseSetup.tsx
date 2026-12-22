import { useEffect, useRef, useState } from 'react';
import { keeperZ, matchPitch } from '../levels/matchPitch';
import type { GameController } from '../controllers/GameController';
import { validWall, type DuelState, type Position } from '../types/duel';

export function DefenseSetup({
  game,
  state,
  send,
}: {
  game: GameController;
  state: DuelState;
  send: (data: object) => void;
}) {
  const keeper = state.mode === 'penalty';
  const [points, setPoints] = useState<Position[]>(
    keeper ? [{ x: 0, z: keeperZ }] : [],
  );
  const dragging = useRef(-1);
  const pieces = useRef(points);
  useEffect(() => {
    pieces.current = points;
    game.loadMatchPitch(matchPitch(state, points));
    game.setMatchOverlay(!keeper);
    return () => game.setMatchOverlay(false);
  }, [points, game, keeper]);
  const locate = (x: number, y: number) => {
    const pt = game.matchPoint(x, y);
    if (!pt) return null;
    return keeper
      ? { x: Math.max(-1.25, Math.min(1.25, pt.x)), z: keeperZ }
      : pt;
  };
  const panel =
    'absolute bottom-3 left-1/2 z-30 w-max max-w-[96vw] -translate-x-1/2 rounded-xl bg-slate-950/95 p-3 text-center text-white';
  return (
    <>
      <div
        aria-label="Position defense on pitch"
        className="absolute inset-0 z-10 touch-none"
        onPointerDown={(e) => {
          const pt = locate(e.clientX, e.clientY);
          if (!pt) return;
          let i = keeper
            ? 0
            : points.findIndex((p) => Math.hypot(p.x - pt.x, p.z - pt.z) < 0.8);
          if (i < 0) {
            if (
              points.length >= 3 ||
              Math.abs(pt.x) > 3.55 ||
              pt.z < -4.8 ||
              pt.z > -2.2
            )
              return;
            i = points.length;
          }
          dragging.current = i;
          e.currentTarget.setPointerCapture(e.pointerId);
          const next = [...points];
          next[i] = pt;
          pieces.current = next;
          setPoints(next);
        }}
        onPointerMove={(e) => {
          const i = dragging.current;
          if (i < 0) return;
          const pt = locate(e.clientX, e.clientY);
          if (!pt) return;
          if (!keeper) {
            pt.x = Math.max(-3.55, Math.min(3.55, pt.x));
            pt.z = Math.max(-4.8, Math.min(-2.2, pt.z));
          }
          const next = [...pieces.current];
          next[i] = pt;
          pieces.current = next;
          game.moveDefensePreview(i, pt);
        }}
        onPointerUp={() => {
          if (dragging.current >= 0) setPoints([...pieces.current]);
          dragging.current = -1;
        }}
        onPointerCancel={() => {
          dragging.current = -1;
          setPoints([...pieces.current]);
        }}
      />
      <div className={panel}>
        <p className="mb-2 text-sm">
          {keeper
            ? 'Slide the keeper along the goal line.'
            : 'Tap inside the blue area to place three cards. Drag to adjust.'}
        </p>
        {keeper ? (
          <input
            aria-label="Keeper position"
            className="mr-3 align-middle"
            type="range"
            min="-125"
            max="125"
            value={Math.round(points[0].x * 100)}
            onChange={(e) =>
              setPoints([{ x: +e.target.value / 100, z: keeperZ }])
            }
          />
        ) : (
          <button className="mr-3 underline" onClick={() => setPoints([])}>
            Reset ({points.length}/3)
          </button>
        )}
        <button
          className="rounded bg-blue-600 px-3 py-2 font-bold disabled:opacity-40"
          disabled={!keeper && !validWall(points)}
          onClick={() =>
            send(
              keeper
                ? { type: 'keeper', turn: state.turns, x: points[0].x }
                : { type: 'wall', turn: state.turns, points },
            )
          }
        >
          {keeper ? 'Lock keeper' : 'Lock wall'}
        </button>
      </div>
    </>
  );
}
