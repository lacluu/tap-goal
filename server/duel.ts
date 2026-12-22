import express from 'express';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { WebSocket, WebSocketServer } from 'ws';
import { LEVELS } from '../src/levels/levels';
import { Match, player } from './match';
import { capacity, MODE_LABELS, type DuelState, type MatchMode } from '../src/types/duel';

const app = express();
const server = createServer(app);
const sockets = new WebSocketServer({ noServer: true, maxPayload: 2048 });
interface Room {
  state: DuelState;
  tokens: string[];
  peers: (WebSocket | null)[];
  match: Match;
  watching: number[];
  sent: (string | null)[];
  updated: number;
}
const rooms = new Map<string, Room>();
const validMode = (mode: unknown): mode is MatchMode => typeof mode === "string" && Object.hasOwn(MODE_LABELS, mode);
const validName = (value: unknown) =>
  typeof value === 'string' &&
  value.trim().length > 0 &&
  value.trim().length <= 24;
app.use(express.json({ limit: '2kb' }));
app.use('/api', (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.post('/api/rooms', (req, res) => {
  const { name, levelId, mode = 'duel' } = req.body ?? {};
  if (
    !validMode(mode) ||
    !validName(name) ||
    !LEVELS.some((l) => l.id === levelId)
  )
    return res.status(400).json({ error: 'Choose a name and map.' });
  if (rooms.size >= 200)
    return res.status(503).json({ error: 'All tables are occupied.' });
  const id = randomUUID(),
    token = randomUUID();
  const match = new Match(mode, levelId, name.trim());
  rooms.set(id, {
    match,
    state: match.s,
    tokens: [token],
    peers: [null],
    watching: [0],
    sent: [null],
    updated: Date.now(),
  });
  res.status(201).json({ id, token, seat: 0 });
});
app.post('/api/rooms/:id/join', (req, res) => {
  const room = rooms.get(req.params.id);
  if (!room)
    return res.status(404).json({ error: 'Room expired or unavailable.' });
  if (room.tokens.length >= capacity(room.state.mode))
    return res.status(409).json({ error: 'This room is full.' });
  if (!validName(req.body?.name))
    return res.status(400).json({ error: 'Enter a name.' });
  const token = randomUUID();
  room.tokens.push(token);
  const seat = room.peers.length;
  room.watching.push(seat);
  room.sent.push(null);
  room.peers.push(null);
  room.state.players.push(player(req.body.name.trim()));
  broadcast(room);
  res.json({ id: req.params.id, token, seat });
});
function broadcast(room: Room) {
  if (room.peers.some(Boolean)) room.updated = Date.now();
  const now = Date.now(),
    s = room.state;
  room.peers.forEach((ws, seat) => {
    if (ws?.readyState !== WebSocket.OPEN) return;
    let clip = s.replay,
      start = room.match.replayStart;
    if (s.mode === 'cup') {
      let follow = seat;
      if (s.players[seat].out) {
        follow = room.watching[seat];
        if (!s.players[follow] || s.players[follow].out)
          follow = s.players.findIndex((p) => !p.out);
        room.watching[seat] = follow;
      }
      const entry = room.match.clips.get(follow);
      clip = entry?.rec ?? null;
      start = entry?.start ?? 0;
    }
    const id = clip?.id ?? null;
    const sendClip = id !== room.sent[seat] ? clip : null;
    room.sent[seat] = id;
    ws.send(
      JSON.stringify({
        type: 'state',
        now,
        watching: room.watching[seat],
        clipId: id,
        state: {
          ...s,
          replay: sendClip,
          replayElapsed: clip ? (now - start) / 1000 : 0,
        },
      }),
    );
  });
}
server.on('upgrade', (req, socket, head) => {
  if (req.url !== '/duel-socket') return socket.destroy();
  sockets.handleUpgrade(req, socket, head, (ws) =>
    sockets.emit('connection', ws),
  );
});
sockets.on('connection', (ws: WebSocket) => {
  let room: Room | undefined,
    seat = -1;
  const timeout = setTimeout(() => ws.close(1008, 'Sign in'), 8000);
  const error = (message: string) =>
    ws.send(JSON.stringify({ type: 'error', message }));
  ws.on('error', () => ws.terminate());
  ws.on('message', (data) => {
    let m;
    try {
      m = JSON.parse(data.toString());
    } catch {
      return ws.close(1008);
    }
    if (!m || typeof m !== 'object') return ws.close(1008);
    if (!room) {
      const target = rooms.get(m.id);
      seat = target?.tokens.indexOf(m.token) ?? -1;
      if (m.type !== 'resume' || !target || seat < 0)
        return ws.close(1008, 'Room or session expired');
      room = target;
      clearTimeout(timeout);
      room.peers[seat]?.close(4001, 'Joined in another tab');
      room.peers[seat] = ws;
      room.sent[seat] = null;
      room.state.players[seat].connected = true;
      return broadcast(room);
    }
    if (room.peers[seat] !== ws) return;
    const s = room.state;
    const now = Date.now();
    if (room.match.tick(now)) broadcast(room);
    try {
      if (m.type === 'ready' && s.phase === 'lobby') {
        s.players[seat].ready = true;
        if (
          s.players.length === capacity(s.mode) &&
          s.players.every((p) => p.ready)
        )
          room.match.start(now);
      } else if (m.type === 'shoot')
        room.match.shoot(seat, m.turn, m.stage, m.attempt, m, now);
      else if (m.type === 'keeper')
        room.match.lockKeeper(seat, m.turn, m.x, now);
      else if (m.type === 'wall') room.match.lockWall(seat, m.turn, m.points);
      else if (
        m.type === 'watch' &&
        s.mode === 'cup' &&
        s.players[seat].out &&
        Number.isInteger(m.seat) &&
        s.players[m.seat] &&
        !s.players[m.seat].out
      ) {
        room.watching[seat] = m.seat;
        room.sent[seat] = null;
      } else return error('Action unavailable.');
      broadcast(room);
    } catch (e) {
      error(e instanceof Error ? e.message : 'Invalid action.');
    }
  });
  ws.on('close', () => {
    clearTimeout(timeout);
    if (room && room.peers[seat] === ws) {
      room.peers[seat] = null;
      room.updated = Date.now();
      room.state.players[seat].connected = false;
      broadcast(room);
    }
  });
});
setInterval(() => {
  for (const room of rooms.values())
    if (room.match.tick(Date.now())) broadcast(room);
}, 150).unref();
setInterval(() => {
  for (const [id, room] of rooms)
    if (!room.peers.some(Boolean) && Date.now() - room.updated > 3600000)
      rooms.delete(id);
}, 60000).unref();
app.use(
  express.static(path.resolve('dist'), {
    index: 'index.html',
    dotfiles: 'deny',
  }),
);
const port = Number(process.env.DUEL_PORT ?? 4175);
server.listen(port, process.env.DUEL_HOST ?? '127.0.0.1', () =>
  console.log('Paper Strike online listening on port', port),
);
