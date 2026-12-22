import { useEffect, useRef, useState } from 'react';
import { LEVELS } from '../levels/levels';
import type { GameController } from '../controllers/GameController';
import type { GameSnapshot } from '../managers/GameStateManager';
import {
  allowedShot,
  shooter,
  MODE_LABELS,
  MATCH_RULES,
  capacity,
  type DuelState,
  type MatchMode,
} from '../types/duel';
import { matchPitch } from '../levels/matchPitch';
import { DefenseSetup } from './DefenseSetup';

interface Seat {
  id: string;
  token: string;
  seat: number;
}
const inviteId = new URLSearchParams(location.search).get('room');
const button =
  'rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white hover:bg-blue-500 disabled:opacity-40 cursor-pointer';
const panel =
  'rounded-xl border border-white/15 bg-[#141a20]/95 p-4 text-white shadow-xl';
function restore(): Seat | null {
  if (!inviteId) return null;
  try {
    return JSON.parse(sessionStorage.getItem('duel:' + inviteId) ?? 'null');
  } catch {
    return null;
  }
}

export function OnlineDuel({
  game,
  snapshot,
}: {
  game: GameController;
  snapshot: GameSnapshot;
}) {
  const [seat, setSeat] = useState<Seat | null>(restore);
  const [state, setState] = useState<DuelState | null>(null);
  const [name, setName] = useState('');
  const [level, setLevel] = useState(1);
  const [busy, setBusy] = useState(false);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const socket = useRef<WebSocket | null>(null);
  const latest = useRef<DuelState | null>(null);
  const turnKey = useRef('');
  const [mode, setMode] = useState<MatchMode>('duel');
  const [playing, setPlaying] = useState(false);
  const [watching, setWatching] = useState(0);
  const [clock, setClock] = useState(Date.now);
  const clockDiff = useRef(0);
  useEffect(() => {
    if (!state?.deadline || state.mode !== 'cup') return;
    const timer = setInterval(() => setClock(Date.now()), 200);
    return () => clearInterval(timer);
  }, [state?.deadline, state?.mode]);
  const canShoot =
    connected && !!state && !!seat && allowedShot(state, seat.seat) && !playing;
  const invite = seat ? location.origin + '/?room=' + seat.id : '';

  async function enter() {
    if (busy || !name.trim()) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(
        inviteId ? '/api/rooms/' + inviteId + '/join' : '/api/rooms',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: name.trim(), levelId: level, mode }),
        },
      );
      const data = await response.json();
      if (!response.ok) throw Error(data.error);
      sessionStorage.setItem('duel:' + data.id, JSON.stringify(data));
      history.replaceState(null, '', '/?room=' + data.id);
      setSeat(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not enter the room.');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    game.onlineInputLocked = true;
    let clipTimer = 0;
    let stopped = false,
      retry = 0;
    game.onlineShot = (shot) => {
      const ws = socket.current,
        s = latest.current;
      if (
        !ws ||
        ws.readyState !== WebSocket.OPEN ||
        !seat ||
        !s ||
        !allowedShot(s, seat.seat) ||
        game.onlineInputLocked
      )
        return;
      game.onlineInputLocked = true;
      ws.send(
        JSON.stringify({
          type: 'shoot',
          turn: s.turns,
          stage: s.stage,
          attempt: s.players[seat.seat].used,
          ...shot,
        }),
      );
    };
    function connect() {
      if (!seat) return;
      const ws = new WebSocket(
        (location.protocol === 'https:' ? 'wss:' : 'ws:') +
          '//' +
          location.host +
          '/duel-socket',
      );
      socket.current = ws;
      ws.onopen = () =>
        ws.send(
          JSON.stringify({ type: 'resume', id: seat.id, token: seat.token }),
        );
      ws.onmessage = (e) => {
        if (stopped) return;
        const message = JSON.parse(e.data);
        if (message.type === 'error') {
          setError(message.message);
          const s = latest.current;
          if (s && allowedShot(s, seat.seat)) {
            game.loadMatchPitch(matchPitch(s));
            game.onlineInputLocked = false;
          }
          return;
        }
        const s: DuelState = message.state;
        latest.current = s;
        setState(s);
        setConnected(true);
        setError('');
        clockDiff.current = message.now - Date.now();
        setClock(Date.now());
        setWatching(message.watching);
        const key = [s.phase, s.turns, s.stage, message.clipId].join(':');
        if (turnKey.current !== key) {
          clearTimeout(clipTimer);
          clipTimer = 0;
          turnKey.current = key;
          game.loadMatchPitch(matchPitch(s));
          game.setMatchOverlay(false, s.target);
          setPlaying(false);
          if (
            s.replay &&
            (s.mode !== 'cup' || s.replayElapsed < s.replay.duration)
          ) {
            game.playOnlineReplay(s.replay, s.replayElapsed);
            if (s.mode === 'cup') {
              setPlaying(true);
              clipTimer = window.setTimeout(
                () => {
                  setPlaying(false);
                  if (latest.current) {
                    game.loadMatchPitch(matchPitch(latest.current));
                    game.onlineInputLocked = !allowedShot(
                      latest.current,
                      seat.seat,
                    );
                  }
                  clipTimer = 0;
                },
                Math.max(0, s.replay.duration - s.replayElapsed) * 1000,
              );
            }
          } else clipTimer = 0;
        }
        game.onlineInputLocked = !allowedShot(s, seat.seat) || !!clipTimer;
      };
      ws.onclose = (e) => {
        if (stopped) return;
        clearTimeout(clipTimer);
        clipTimer = 0;
        setPlaying(false);
        game.onlineInputLocked = true;
        setConnected(false);
        turnKey.current = '';
        if (e.code === 1008 || e.code === 4001) {
          setError(e.reason || 'Session expired.');
          return;
        }
        retry = window.setTimeout(connect, 1500);
      };
    }
    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      clearTimeout(clipTimer);
      game.setMatchOverlay(false);
      socket.current?.close();
      game.onlineShot = null;
      game.onlineInputLocked = false;
    };
  }, [seat, game]);

  const shell = 'absolute inset-0 z-20 grid place-items-center bg-black/50 p-4';
  const exit = (
    <a href="/" className="text-sm text-slate-300 underline">
      Back to solo
    </a>
  );
  const notice = error && (
    <p role="alert" className="text-sm text-amber-300">
      {error}
    </p>
  );
  if (!seat)
    return (
      <div className={shell}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void enter();
          }}
          className={panel + ' grid w-full max-w-sm gap-4'}
        >
          <h1 className="font-display text-3xl">Paper Strike Online</h1>
          <label className="grid gap-1">
            Your name
            <input
              className="rounded bg-slate-800 p-2"
              maxLength={24}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          {!inviteId && (
            <label className="grid gap-1">
              Match mode
              <select
                className="rounded bg-slate-800 p-2"
                value={mode}
                onChange={(e) => setMode(e.target.value as MatchMode)}
              >
                {Object.entries(MODE_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
              <small className="text-slate-300">{MATCH_RULES[mode]}</small>
            </label>
          )}
          {!inviteId && (mode === 'cup' || mode === 'duel') && (
            <label className="grid gap-1">
              Match map
              <select
                className="rounded bg-slate-800 p-2"
                value={level}
                onChange={(e) => setLevel(+e.target.value)}
              >
                {LEVELS.map((l) => (
                  <option key={l.id} value={l.id}>
                    #{l.id} {l.title}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button className={button} disabled={busy || !name.trim()}>
            {inviteId ? 'Join room' : 'Create room'}
          </button>
          {notice}
          {exit}
        </form>
      </div>
    );
  if (!state || state.phase === 'lobby')
    return (
      <div className={shell}>
        <div
          className={
            panel + ' grid w-full max-w-md max-h-[95dvh] overflow-auto gap-3'
          }
        >
          <h1 className="font-display text-3xl">Match room</h1>
          <p>
            {state
              ? MODE_LABELS[state.mode] +
                ' · ' +
                state.players.length +
                '/' +
                capacity(state.mode) +
                ' players'
              : 'Connecting…'}
          </p>
          {state && (
            <p className="text-sm text-slate-300">{MATCH_RULES[state.mode]}</p>
          )}
          <label className="grid gap-1 text-sm text-slate-300">
            Invite link
            <input
              className="rounded bg-slate-800 p-2 text-white"
              readOnly
              value={invite}
              onFocus={(e) => e.target.select()}
            />
          </label>
          <button
            className={button}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(invite);
                setCopied(true);
              } catch {
                setError('Select and copy the invite link above.');
              }
            }}
          >
            {copied ? 'Copied' : 'Copy invite link'}
          </button>
          {state?.players.map((p, i) => (
            <div key={i}>
              {p.name} ·{' '}
              {p.ready ? 'Ready' : p.connected ? 'In room' : 'Reconnecting'}
            </div>
          ))}
          <button
            className={button}
            disabled={!connected || state?.players[seat.seat]?.ready}
            onClick={() =>
              socket.current?.send(JSON.stringify({ type: 'ready' }))
            }
          >
            Ready
          </button>
          {notice}
          {exit}
        </div>
      </div>
    );
  const [a, b] = state.players;
  const cup = state.mode === 'cup',
    defending = seat.seat !== shooter(state);
  const winner =
    state.winner === null ? 'Draw' : state.players[state.winner].name + ' wins';
  const setup =
    connected &&
    defending &&
    (state.phase === 'build' ||
      (state.phase === 'aim' &&
        state.mode === 'penalty' &&
        !state.keeperLocked));
  function matchStatus(state: DuelState, seat: Seat) {
    if (state.phase === 'finished') return winner;
    if (!connected) return 'Reconnecting…';
    if (cup) {
      if (state.players[seat.seat].out) return 'Spectating';
      if (!state.tied.length) return 'Score as many as you can';
      return state.tied.includes(seat.seat) ? 'Tie-break · aim for the gold ring' : 'Waiting for the tie-break';
    }
    if (state.phase === 'build') return defending ? 'Build your wall' : 'Opponent is placing the wall';
    if (state.phase === 'replay') return state.lastOutcome;
    if (state.keeperLocked) return 'Keeper locked · waiting for shot';
    if (state.shotLocked) return 'Shot locked · waiting for keeper';
    return canShoot ? 'Your turn' : state.players[shooter(state)].name + ' is shooting';
  }
  return (
    <>
      <div
        className={
          'absolute left-1/2 top-2 z-20 w-max max-w-[96vw] -translate-x-1/2 text-center ' +
          panel
        }
      >
        <strong>
          {cup
            ? 'Knockout Cup · Round ' + state.round + '/7'
            : a.name + ' ' + a.goals + ' – ' + b.goals + ' ' + b.name}
        </strong>
        <p className="text-sm text-slate-300">
          {matchStatus(state, seat)} ·{' '}
          {cup
            ? Math.max(
                0,
                Math.ceil((state.deadline - clock - clockDiff.current) / 1000),
              ) + 's'
            : state.mode === 'wall'
              ? 'Wall ' + Math.min(4, Math.floor(state.turns / 2) + 1) + '/4'
              : state.turns >= 10 && state.mode === 'penalty'
                ? 'Sudden death'
                : 'Pair ' + Math.min(5, Math.floor(state.turns / 2) + 1) + '/5'}
        </p>
        {cup && (
          <details>
            <summary className="cursor-pointer text-sm">
              Standings · {state.players[seat.seat].used}/
              {state.tied.length ? 1 : 3} shots
            </summary>
            {state.players.map((p, i) => (
              <div key={i} className="text-sm">
                {p.name} · {p.out ? 'Eliminated' : p.roundGoals + ' goals'}
                {state.tied.includes(i) ? ' · Tie-break' : ''}
              </div>
            ))}
          </details>
        )}
        {cup && state.players[seat.seat].out && state.phase !== 'finished' && (
          <select
            aria-label="Watch player"
            className="rounded bg-slate-800 p-1"
            value={watching}
            onChange={(e) =>
              socket.current?.send(
                JSON.stringify({ type: 'watch', seat: +e.target.value }),
              )
            }
          >
            {state.players.map(
              (p, i) =>
                !p.out && (
                  <option value={i} key={i}>
                    {p.name}
                  </option>
                ),
            )}
          </select>
        )}
        {state.phase !== 'finished' &&
          state.players.some((p) => !p.connected && !p.out) && (
            <small>Waiting for a player to reconnect</small>
          )}
        {notice}
      </div>
      {setup && (
        <DefenseSetup
          key={state.turns}
          game={game}
          state={state}
          send={(msg) => socket.current?.send(JSON.stringify(msg))}
        />
      )}
      {canShoot && (
        <div
          className={
            'absolute bottom-3 left-1/2 z-20 flex w-max max-w-[96vw] -translate-x-1/2 flex-wrap items-center justify-center gap-2 ' +
            panel
          }
        >
          <button className={button} onClick={() => game.autoPlaceBehindBall()}>
            Place behind ball
          </button>
          <label className="flex items-center gap-1">
            Edge
            <input
              type="range"
              aria-label="Contact edge"
              className="w-16"
              min={-56}
              max={56}
              value={Math.round(snapshot.strikerEdgeOffset * 100)}
              disabled={!snapshot.hasPlacedStriker}
              onChange={(e) => game.setStrikerEdgeOffset(+e.target.value / 100)}
            />
          </label>
          <label className="flex items-center gap-1">
            Angle
            <input
              type="range"
              aria-label="Shot angle"
              className="w-16"
              min={-85}
              max={85}
              value={snapshot.strikerAngleDeg}
              disabled={!snapshot.hasPlacedStriker}
              onChange={(e) => game.setStrikerAngleDeg(+e.target.value)}
            />
          </label>
          <button
            className={button + ' touch-none select-none'}
            disabled={!snapshot.hasPlacedStriker}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              game.beginChargeShot();
            }}
            onPointerUp={() => game.releaseChargeShot()}
            onPointerCancel={() => game.cancelOnlineCharge()}
            onKeyDown={(e) => {
              if (!e.repeat && (e.key === ' ' || e.key === 'Enter'))
                game.beginChargeShot();
            }}
            onKeyUp={(e) => {
              if (e.key === ' ' || e.key === 'Enter') game.releaseChargeShot();
            }}
          >
            Hold to shoot · {Math.round(snapshot.chargePower * 100)}%
          </button>
        </div>
      )}
      {state.phase === 'finished' && (
        <div className={'absolute bottom-8 left-1/2 -translate-x-1/2 ' + panel}>
          <a className={button} href="/?online">
            New match
          </a>{' '}
          {exit}
        </div>
      )}
    </>
  );
}
