import assert from 'node:assert/strict';
import test from 'node:test';
import { BOX_OBSTACLES, CYLINDER_OBSTACLES, P1_SPAWN, P2_SPAWN, groundHeightAt } from './mapLayout';
import {
  applyDeadzone,
  applyHitDamage,
  checkMatchWinner,
  intersectSegmentAABB,
  intersectSegmentPlayerHitboxes,
  resolvePlayerCollisions,
  roundsToWinForFormat,
  stepBallistics,
  sweepEnvironment,
} from './rules';
import { BoxObstacle, PlayerBoxState } from './types';

test('match format win thresholds match best-of rules', () => {
  assert.equal(roundsToWinForFormat(3), 2);
  assert.equal(roundsToWinForFormat(5), 3);
  assert.equal(roundsToWinForFormat(7), 4);
  assert.equal(checkMatchWinner(1, 1, 3), null);
  assert.equal(checkMatchWinner(2, 1, 3), 1);
  assert.equal(checkMatchWinner(1, 3, 5), 2);
  assert.equal(checkMatchWinner(3, 4, 7), 2);
});

test('hit damage respects elimination vs casual 3-hit mode', () => {
  assert.deepEqual(applyHitDamage(1, 1, 'elimination'), { newHp: 0, eliminated: true });
  assert.deepEqual(applyHitDamage(3, 1, 'casual'), { newHp: 2, eliminated: false });
  assert.deepEqual(applyHitDamage(1, 1, 'casual'), { newHp: 0, eliminated: true });
});

test('ballistic projectile drops with gravity and slows slightly from drag', () => {
  const start = { x: 0, y: 1.6, z: 0, vx: 0, vy: 0, vz: -60 };
  const after = stepBallistics(start, 0.75, 0.2);
  assert.ok(after.z < -10, 'projectile should move forward along -Z');
  assert.ok(after.vy < 0, 'gravity should pull vy downward');
  assert.ok(after.y < start.y, 'projectile y should drop below start height');
  assert.ok(Math.abs(after.vz) < 60, 'drag should reduce forward speed');
});

test('swept AABB collision catches thin wooden barricades without tunneling', () => {
  const wall: BoxObstacle = {
    id: 'thin_wall',
    kind: 'barricade',
    x: 0,
    y: 0,
    z: 0,
    w: 4,
    h: 2,
    d: 0.25,
    surface: 'wood',
  };
  const hit = intersectSegmentAABB(
    { x: 0, y: 1.2, z: 4 },
    { x: 0, y: 1.2, z: -4 },
    wall,
  );
  assert.ok(hit !== null, 'should hit thin barricade');
  assert.ok(Math.abs(hit.point.z - 0.125) < 0.01, 'impact should occur on front face');
  assert.equal(hit.normal.z, 1);
  assert.equal(hit.surface, 'wood');
});

test('player hitbox detects head, torso, and crouch reduction', () => {
  const playerPos = { x: 0, y: 0, z: 0 };
  const headHit = intersectSegmentPlayerHitboxes(
    { x: 0, y: 1.62, z: 3 },
    { x: 0, y: 1.62, z: -3 },
    playerPos,
    false,
  );
  assert.ok(headHit !== null);
  assert.equal(headHit.zone, 'head');

  const crouchMiss = intersectSegmentPlayerHitboxes(
    { x: 0, y: 1.62, z: 3 },
    { x: 0, y: 1.62, z: -3 },
    playerPos,
    true,
  );
  assert.equal(crouchMiss, null, 'crouching should lower profile below standing head height');

  const crouchHead = intersectSegmentPlayerHitboxes(
    { x: 0, y: 1.02, z: 3 },
    { x: 0, y: 1.02, z: -3 },
    playerPos,
    true,
  );
  assert.ok(crouchHead !== null);
  assert.equal(crouchHead.zone, 'head');
});

test('spawns sit on open ground with balanced distance and no embedded obstacles', () => {
  const p1: PlayerBoxState = {
    x: P1_SPAWN.pos.x,
    y: groundHeightAt(P1_SPAWN.pos.x, P1_SPAWN.pos.z),
    z: P1_SPAWN.pos.z,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: P1_SPAWN.yaw,
    pitch: 0,
    crouching: false,
    grounded: true,
    eliminated: false,
    hp: 1,
    maxHp: 1,
  };
  const p2: PlayerBoxState = {
    ...p1,
    x: P2_SPAWN.pos.x,
    z: P2_SPAWN.pos.z,
    y: groundHeightAt(P2_SPAWN.pos.x, P2_SPAWN.pos.z),
    yaw: P2_SPAWN.yaw,
  };

  resolvePlayerCollisions(p1, BOX_OBSTACLES, CYLINDER_OBSTACLES);
  resolvePlayerCollisions(p2, BOX_OBSTACLES, CYLINDER_OBSTACLES);

  assert.ok(Math.hypot(p1.x - P1_SPAWN.pos.x, p1.z - P1_SPAWN.pos.z) < 0.05, 'P1 spawn should be clear');
  assert.ok(Math.hypot(p2.x - P2_SPAWN.pos.x, p2.z - P2_SPAWN.pos.z) < 0.05, 'P2 spawn should be clear');
  assert.ok(Math.abs(p1.z) === Math.abs(p2.z), 'spawns should be symmetric');

  // Center bunker blocks direct instant spawn-kill shot
  const spawnLineHit = sweepEnvironment(
    { x: P1_SPAWN.pos.x, y: 1.5, z: P1_SPAWN.pos.z },
    { x: P2_SPAWN.pos.x, y: 1.5, z: P2_SPAWN.pos.z },
    BOX_OBSTACLES,
    CYLINDER_OBSTACLES,
  );
  assert.ok(spawnLineHit !== null, 'direct spawn-to-spawn line should be blocked by cover');
});

test('gamepad deadzone filters drift and scales smoothly', () => {
  assert.equal(applyDeadzone(0.05), 0);
  assert.equal(applyDeadzone(-0.12), 0);
  assert.ok(applyDeadzone(0.5) > 0);
  assert.ok(applyDeadzone(1) > 0.99);
  assert.ok(applyDeadzone(-1) < -0.99);
});
