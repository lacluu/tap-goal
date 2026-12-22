import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, player } from './match';
import { LEVELS } from '../src/levels/levels';
import { simulateShotToRecording } from '../src/engine/simulateShotToRecording';
import { TrajectoryPredictor } from '../src/engine/TrajectoryPredictor';
import type { MatchMode } from '../src/types/duel';

const shot = { strikerX: 0, strikerZ: 3.15, angleDeg: 0, power: 0.65 };
function start(mode: MatchMode, count = 2) {
  const m = new Match(mode, 1, 'A');
  for (let i = 1; i < count; i++) m.s.players.push(player('P' + i));
  m.start(1000);
  return m;
}
test('keeper lock is private in both orders; a level pair can enter sudden death', () => {
  const m = start('penalty');
  for (let i = 0; i < 12; i++) {
    const x = i === 11 ? 1.2 : 0,
      seat = i % 2;
    const shoot = () => m.shoot(seat, i, 0, 0, shot, 2000 * i);
    const defend = () => m.lockKeeper(1 - seat, i, x, 2000 * i);
    (i % 2 ? shoot : defend)();
    assert.equal(m.s.defense.length, 0);
    assert.equal(m.s.replay, null);
    (i % 2 ? defend : shoot)();
    assert.equal(m.s.replay!.outcome, x === 0 ? 'miss' : 'goal');
    assert.equal(m.s.defense[0].x, x);
    m.tick(m.s.deadline);
    if (i === 9) assert.equal(m.s.phase, 'aim');
  }
  assert.equal(m.s.winner, 1);
  assert.equal(m.s.phase, 'finished');
});
test('walls are bounded, separated and stay fixed for each pair of shots', () => {
  const m = start('wall');
  const wall = [
    { x: -2, z: -3 },
    { x: 0, z: -4 },
    { x: 2, z: -3 },
  ];
  assert.throws(() => m.lockWall(0, 0, wall));
  assert.throws(() => m.lockWall(1, 0, [wall[0], wall[0], wall[0]]));
  assert.throws(() => m.lockWall(1, 0, [{ x: 6, z: -3 }, ...wall.slice(1)]));
  for (let i = 0; i < 8; i++) {
    const seat = Math.floor(i / 2) % 2;
    if (i % 2 === 0) {
      assert.equal(m.s.phase, 'build');
      m.lockWall(1 - seat, i, wall);
    }
    assert.deepEqual(m.s.defense, wall);
    m.shoot(seat, i, 0, 0, shot, i);
    m.tick(m.s.deadline);
  }
  assert.equal(m.s.phase, 'finished');
  assert.deepEqual(
    m.s.players.map((p) => p.attempts),
    [4, 4],
  );
});
test('cup handles deadlines, duplicate inputs, three-way ties, one elimination each round', () => {
  const m = start('cup', 8),
    s = m.s;
  for (let i = 3; i < 8; i++) m.shoot(i, 0, s.stage, 0, shot, s.deadline - 1);
  assert.throws(() => m.shoot(3, 0, s.stage, 0, shot, s.deadline - 1));
  assert.throws(() => m.shoot(1, 0, s.stage, 0, shot, s.deadline));
  m.tick(s.deadline);
  assert.deepEqual(s.tied, [0, 1, 2]);
  assert.throws(() => m.shoot(7, 0, s.stage, 0, shot, s.deadline - 1));
  for (const i of [1, 2]) m.shoot(i, 0, s.stage, 0, shot, s.deadline - 1);
  m.tick(s.deadline);
  assert.equal(s.players[0].out, true);
  for (let round = 2; round <= 7; round++) {
    assert.equal(s.round, round);
    for (let i = round; i < 8; i++)
      m.shoot(i, 0, s.stage, 0, shot, s.deadline - 1);
    m.tick(s.deadline);
  }
  assert.equal(s.phase, 'finished');
  assert.equal(s.winner, 7);
  assert.equal(s.players.filter((p) => p.out).length, 7);
});
test('wind shifts chips in opposite directions; grass and predictions match the game rules', () => {
  const level = LEVELS[70];
  function path(wind: number, z: number) {
    return simulateShotToRecording(
      { ...level, wind },
      {
        ...shot,
        strikerZ: z,
        levelId: 71,
        levelTitle: level.title,
        playerId: 'classic',
        ballId: 'classic',
      },
    ).frames;
  }
  assert.deepEqual(path(4, 3.15), path(-4, 3.15));
  const left = path(-4, 2.4),
    right = path(4, 2.4);
  assert.ok(left[20].ballX < 0 && right[20].ballX > 0);
  const pred = new TrajectoryPredictor().predict(
    0,
    2.4,
    0,
    level.ballStart,
    0.65,
    [],
    false,
    3.2,
    [],
    4,
  );
  assert.ok(
    pred.points.some(
      (p) =>
        Math.abs(p.x - right[20].ballX) < 1e-9 &&
        Math.abs(p.z - right[20].ballZ) < 1e-9,
    ),
  );
});
