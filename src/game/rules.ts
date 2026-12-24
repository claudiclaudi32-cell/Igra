import {
  ARENA_HALF_D,
  ARENA_HALF_W,
  groundHeightAt,
} from './mapLayout';
import {
  BoxObstacle,
  CylinderObstacle,
  HitZone,
  HitboxSpec,
  MatchFormat,
  MatchRuleMode,
  PLAYER_CROUCH_HEIGHT,
  PLAYER_RADIUS,
  PLAYER_STAND_HEIGHT,
  PlayerBoxState,
  PlayerId,
  SurfaceType,
  Vec3,
} from './types';

export const GRAVITY = 19.6; // crisp FPS jump gravity
export const PROJECTILE_GRAVITY = 9.81;
export const PROJECTILE_AIR_DRAG = 0.22; // gentle velocity bleed over long woodland shots
export const JUMP_SPEED = 7.4;
export const WALK_SPEED = 5.1;
export const SPRINT_SPEED = 7.6;
export const CROUCH_SPEED = 2.85;
export const ADS_SPEED_MULT = 0.62;

export function roundsToWinForFormat(format: MatchFormat): number {
  return Math.ceil(format / 2);
}

export function maxHpForRuleMode(ruleMode: MatchRuleMode): number {
  return ruleMode === 'elimination' ? 1 : 3;
}

export function checkMatchWinner(
  p1Wins: number,
  p2Wins: number,
  format: MatchFormat,
): PlayerId | 0 | null {
  const needed = roundsToWinForFormat(format);
  if (p1Wins >= needed) return 1;
  if (p2Wins >= needed) return 2;
  return null;
}

export function applyHitDamage(
  currentHp: number,
  damage: number,
  ruleMode: MatchRuleMode,
): { newHp: number; eliminated: boolean } {
  const actualDamage = ruleMode === 'elimination' ? currentHp : Math.max(1, damage);
  const newHp = Math.max(0, currentHp - actualDamage);
  return { newHp, eliminated: newHp <= 0 };
}

export function applyDeadzone(value: number, deadzone = 0.14): number {
  const abs = Math.abs(value);
  if (abs <= deadzone) return 0;
  const normalized = (abs - deadzone) / (1 - deadzone);
  // Subtle quadratic curve for fine micro-aiming with fast outer turn
  return Math.sign(value) * (normalized * 0.65 + normalized * normalized * 0.35);
}

export interface BallisticState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

export function stepBallistics(
  state: BallisticState,
  gravityScale: number,
  dt: number,
): BallisticState {
  const dragFactor = Math.max(0, 1 - PROJECTILE_AIR_DRAG * dt);
  const vx = state.vx * dragFactor;
  const vz = state.vz * dragFactor;
  const vy = state.vy * dragFactor - PROJECTILE_GRAVITY * gravityScale * dt;

  return {
    x: state.x + vx * dt,
    y: state.y + vy * dt,
    z: state.z + vz * dt,
    vx,
    vy,
    vz,
  };
}

export interface SegmentHit {
  t: number; // 0..1 along segment
  point: Vec3;
  normal: Vec3;
  surface: SurfaceType;
  obstacleId?: string;
}

/**
 * Slab-method ray/segment intersection against an axis-aligned BoxObstacle.
 */
export function intersectSegmentAABB(
  p0: Vec3,
  p1: Vec3,
  box: BoxObstacle,
): SegmentHit | null {
  const minX = box.x - box.w * 0.5;
  const maxX = box.x + box.w * 0.5;
  const minY = box.y;
  const maxY = box.y + box.h;
  const minZ = box.z - box.d * 0.5;
  const maxZ = box.z + box.d * 0.5;

  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const dz = p1.z - p0.z;

  let tMin = 0;
  let tMax = 1;
  let nx = 0;
  let ny = 0;
  let nz = 0;

  // X slab
  if (Math.abs(dx) < 1e-8) {
    if (p0.x < minX || p0.x > maxX) return null;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - p0.x) * inv;
    let t2 = (maxX - p0.x) * inv;
    let sign = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      sign = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      nx = sign;
      ny = 0;
      nz = 0;
    }
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  // Y slab
  if (Math.abs(dy) < 1e-8) {
    if (p0.y < minY || p0.y > maxY) return null;
  } else {
    const inv = 1 / dy;
    let t1 = (minY - p0.y) * inv;
    let t2 = (maxY - p0.y) * inv;
    let sign = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      sign = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      nx = 0;
      ny = sign;
      nz = 0;
    }
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  // Z slab
  if (Math.abs(dz) < 1e-8) {
    if (p0.z < minZ || p0.z > maxZ) return null;
  } else {
    const inv = 1 / dz;
    let t1 = (minZ - p0.z) * inv;
    let t2 = (maxZ - p0.z) * inv;
    let sign = -1;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
      sign = 1;
    }
    if (t1 > tMin) {
      tMin = t1;
      nx = 0;
      ny = 0;
      nz = sign;
    }
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (tMin < 0 || tMin > 1) return null;
  // If starting strictly inside and exiting, ensure normal points outward from entry
  if (nx === 0 && ny === 0 && nz === 0) {
    ny = 1;
  }

  return {
    t: tMin,
    point: {
      x: p0.x + dx * tMin,
      y: p0.y + dy * tMin,
      z: p0.z + dz * tMin,
    },
    normal: { x: nx, y: ny, z: nz },
    surface: box.surface,
    obstacleId: box.id,
  };
}

/**
 * Segment intersection against a vertical capped cylinder (barrels, tires, trunks).
 */
export function intersectSegmentCylinder(
  p0: Vec3,
  p1: Vec3,
  cyl: CylinderObstacle,
): SegmentHit | null {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const dz = p1.z - p0.z;

  const ox = p0.x - cyl.x;
  const oz = p0.z - cyl.z;
  const r = cyl.radius;
  const yMin = cyl.y;
  const yMax = cyl.y + cyl.height;

  let bestT = 2;
  let bestNormal: Vec3 = { x: 0, y: 1, z: 0 };

  // Side cylinder quadratic in XZ
  const a = dx * dx + dz * dz;
  if (a > 1e-8) {
    const b = 2 * (ox * dx + oz * dz);
    const c = ox * ox + oz * oz - r * r;
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const sqrtD = Math.sqrt(disc);
      const t = (-b - sqrtD) / (2 * a);
      if (t >= 0 && t <= 1) {
        const hitY = p0.y + dy * t;
        if (hitY >= yMin && hitY <= yMax) {
          bestT = t;
          const hx = ox + dx * t;
          const hz = oz + dz * t;
          const invLen = 1 / (Math.hypot(hx, hz) || 1);
          bestNormal = { x: hx * invLen, y: 0, z: hz * invLen };
        }
      }
    }
  }

  // Top cap
  if (dy < -1e-8) {
    const tCap = (yMax - p0.y) / dy;
    if (tCap >= 0 && tCap <= 1 && tCap < bestT) {
      const hx = ox + dx * tCap;
      const hz = oz + dz * tCap;
      if (hx * hx + hz * hz <= r * r) {
        bestT = tCap;
        bestNormal = { x: 0, y: 1, z: 0 };
      }
    }
  }

  if (bestT > 1) return null;

  return {
    t: bestT,
    point: {
      x: p0.x + dx * bestT,
      y: p0.y + dy * bestT,
      z: p0.z + dz * bestT,
    },
    normal: bestNormal,
    surface: cyl.surface,
    obstacleId: cyl.id,
  };
}

/**
 * Find closest environment hit (boxes, cylinders, ground) along projectile segment.
 */
export function sweepEnvironment(
  p0: Vec3,
  p1: Vec3,
  boxes: BoxObstacle[],
  cylinders: CylinderObstacle[],
): SegmentHit | null {
  let best: SegmentHit | null = null;

  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i];
    if (box.blocksProjectile === false) continue;
    const hit = intersectSegmentAABB(p0, p1, box);
    if (hit && (!best || hit.t < best.t)) {
      best = hit;
    }
  }

  for (let i = 0; i < cylinders.length; i++) {
    const cyl = cylinders[i];
    const hit = intersectSegmentCylinder(p0, p1, cyl);
    if (hit && (!best || hit.t < best.t)) {
      best = hit;
    }
  }

  // Ground plane check (coarse linear interpolation for smooth terrain)
  const g0 = groundHeightAt(p0.x, p0.z);
  const g1 = groundHeightAt(p1.x, p1.z);
  if (p0.y >= g0 && p1.y <= g1) {
    const denom = (p0.y - g0) - (p1.y - g1);
    const t = denom > 1e-6 ? Math.max(0, Math.min(1, (p0.y - g0) / denom)) : 0;
    if (!best || t < best.t) {
      const gx = p0.x + (p1.x - p0.x) * t;
      const gz = p0.z + (p1.z - p0.z) * t;
      const gy = groundHeightAt(gx, gz);
      const isDirtPath = Math.abs(gx) < 2.3 || Math.abs(gz) < 2.2;
      best = {
        t,
        point: { x: gx, y: gy, z: gz },
        normal: { x: 0, y: 1, z: 0 },
        surface: isDirtPath ? 'dirt' : 'grass',
      };
    }
  }

  return best;
}

export function getPlayerHitboxes(crouching: boolean): HitboxSpec[] {
  if (crouching) {
    return [
      { zone: 'head', offsetY: 1.02, radius: 0.21, halfHeight: 0.16 },
      { zone: 'torso', offsetY: 0.68, radius: 0.27, halfHeight: 0.24 },
      { zone: 'arms', offsetY: 0.72, radius: 0.37, halfHeight: 0.15 },
      { zone: 'legs', offsetY: 0.25, radius: 0.24, halfHeight: 0.25 },
    ];
  }
  return [
    { zone: 'head', offsetY: 1.60, radius: 0.21, halfHeight: 0.18 },
    { zone: 'torso', offsetY: 1.15, radius: 0.27, halfHeight: 0.32 },
    { zone: 'arms', offsetY: 1.20, radius: 0.39, halfHeight: 0.20 },
    { zone: 'legs', offsetY: 0.44, radius: 0.24, halfHeight: 0.44 },
  ];
}

export interface PlayerHitResult {
  t: number;
  point: Vec3;
  normal: Vec3;
  zone: HitZone;
}

/**
 * Swept projectile check against a player's Head/Mask, Torso, Arms, and Legs hitboxes.
 */
export function intersectSegmentPlayerHitboxes(
  p0: Vec3,
  p1: Vec3,
  playerPos: Vec3,
  crouching: boolean,
): PlayerHitResult | null {
  const hitboxes = getPlayerHitboxes(crouching);
  let best: PlayerHitResult | null = null;

  for (let i = 0; i < hitboxes.length; i++) {
    const hb = hitboxes[i];
    const cyl: CylinderObstacle = {
      id: `hb_${hb.zone}`,
      kind: 'barrel',
      x: playerPos.x,
      y: playerPos.y + hb.offsetY - hb.halfHeight,
      z: playerPos.z,
      radius: hb.radius,
      height: hb.halfHeight * 2,
      surface: 'player',
    };
    const hit = intersectSegmentCylinder(p0, p1, cyl);
    if (hit && (!best || hit.t < best.t || (Math.abs(hit.t - best.t) < 0.01 && hb.zone === 'head'))) {
      best = {
        t: hit.t,
        point: hit.point,
        normal: hit.normal,
        zone: hb.zone,
      };
    }
  }

  return best;
}

/**
 * Resolve horizontal player circle vs obstacle boxes/cylinders & arena netting boundary.
 * Returns updated position + supporting floor Y (ground or elevated wooden platform!).
 */
export function resolvePlayerCollisions(
  state: PlayerBoxState,
  boxes: BoxObstacle[],
  cylinders: CylinderObstacle[],
): { supportY: number; surface: SurfaceType } {
  const height = state.crouching ? PLAYER_CROUCH_HEIGHT : PLAYER_STAND_HEIGHT;
  let supportY = groundHeightAt(state.x, state.z);
  let supportSurface: SurfaceType =
    Math.abs(state.x) < 2.3 || Math.abs(state.z) < 2.2 ? 'dirt' : 'grass';

  // Arena netting perimeter clamp
  const maxX = ARENA_HALF_W - PLAYER_RADIUS - 0.3;
  const maxZ = ARENA_HALF_D - PLAYER_RADIUS - 0.3;
  if (state.x < -maxX) state.x = -maxX;
  if (state.x > maxX) state.x = maxX;
  if (state.z < -maxZ) state.z = -maxZ;
  if (state.z > maxZ) state.z = maxZ;

  // Box obstacles
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.blocksPlayer === false) continue;

    const minX = b.x - b.w * 0.5;
    const maxBx = b.x + b.w * 0.5;
    const minZ = b.z - b.d * 0.5;
    const maxBz = b.z + b.d * 0.5;
    const topY = b.y + b.h;

    const closestX = Math.max(minX, Math.min(state.x, maxBx));
    const closestZ = Math.max(minZ, Math.min(state.z, maxBz));
    const dx = state.x - closestX;
    const dz = state.z - closestZ;
    const distSq = dx * dx + dz * dz;

    if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
      // Allow climbing/standing on walkable platforms & steps smoothly
      const stepTolerance = b.walkableTop ? 0.68 : 0.35;
      if (state.y >= topY - stepTolerance) {
        if (topY > supportY) {
          supportY = topY;
          supportSurface = b.surface;
        }
        continue;
      }

      // Skip if completely above or below obstacle
      if (state.y + height <= b.y || state.y >= topY) continue;

      const dist = Math.sqrt(distSq);
      if (dist > 1e-5) {
        const push = PLAYER_RADIUS - dist;
        state.x += (dx / dist) * push;
        state.z += (dz / dist) * push;
      } else {
        // Inside AABB fallback: eject along shortest horizontal axis
        const penLeft = Math.abs(state.x - minX);
        const penRight = Math.abs(maxBx - state.x);
        const penFront = Math.abs(maxBz - state.z);
        const penBack = Math.abs(state.z - minZ);
        const m = Math.min(penLeft, penRight, penFront, penBack);
        if (m === penLeft) state.x = minX - PLAYER_RADIUS;
        else if (m === penRight) state.x = maxBx + PLAYER_RADIUS;
        else if (m === penBack) state.z = minZ - PLAYER_RADIUS;
        else state.z = maxBz + PLAYER_RADIUS;
      }
    }
  }

  // Cylinder obstacles (barrels, tire stacks, tree trunks, rocks)
  for (let i = 0; i < cylinders.length; i++) {
    const c = cylinders[i];
    const topY = c.y + c.height;
    if (state.y >= topY - 0.1 || state.y + height <= c.y) continue;

    const dx = state.x - c.x;
    const dz = state.z - c.z;
    const minDist = PLAYER_RADIUS + c.radius;
    const distSq = dx * dx + dz * dz;
    if (distSq < minDist * minDist) {
      const dist = Math.sqrt(distSq) || 0.0001;
      const push = minDist - dist;
      state.x += (dx / dist) * push;
      state.z += (dz / dist) * push;
    }
  }

  // Re-check terrain support after pushout
  const groundY = groundHeightAt(state.x, state.z);
  if (groundY > supportY) {
    supportY = groundY;
  }

  return { supportY, surface: supportSurface };
}

/**
 * Clamp third-person camera behind player so it never clips through solid cover.
 */
export function pullBackCamera(
  eye: Vec3,
  desiredCam: Vec3,
  boxes: BoxObstacle[],
  cylinders: CylinderObstacle[],
): Vec3 {
  const hit = sweepEnvironment(eye, desiredCam, boxes, cylinders);
  if (!hit) return desiredCam;
  const safeT = Math.max(0.18, hit.t - 0.12);
  return {
    x: eye.x + (desiredCam.x - eye.x) * safeT,
    y: eye.y + (desiredCam.y - eye.y) * safeT,
    z: eye.z + (desiredCam.z - eye.z) * safeT,
  };
}

export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}
