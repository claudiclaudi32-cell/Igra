import { BoxObstacle, CylinderObstacle, Vec3 } from './types';

export const ARENA_HALF_W = 24; // 48m wide playable zone (-24..+24)
export const ARENA_HALF_D = 28; // 56m deep playable zone (-28..+28)
export const TERRAIN_SIZE = 180;

/**
 * Deterministic terrain elevation. Kept nearly flat in the playable arena
 * for fair competitive sightlines, rising into natural woodland berms outside.
 */
export function groundHeightAt(x: number, z: number): number {
  const edgeX = Math.max(0, Math.abs(x) - (ARENA_HALF_W - 1.5));
  const edgeZ = Math.max(0, Math.abs(z) - (ARENA_HALF_D - 1.5));
  const outside = Math.sqrt(edgeX * edgeX + edgeZ * edgeZ);

  const subtleArenaRoll =
    Math.sin(x * 0.08) * Math.cos(z * 0.07) * 0.08 +
    Math.sin(x * 0.19 + z * 0.13) * 0.03;

  if (outside <= 0.01) {
    // Smooth micro-variation near edges, crisp flat around center combat lanes
    const centerFlatten = Math.min(1, Math.max(0, (Math.hypot(x, z) - 6) / 14));
    return subtleArenaRoll * centerFlatten;
  }

  // Rolling woodland embankment beyond the netting boundary
  const berm = Math.min(4.8, Math.pow(outside * 0.14, 1.35) * 2.1);
  const forestHills =
    Math.sin(x * 0.065 + 0.5) * Math.cos(z * 0.055) * Math.min(2.8, outside * 0.12) +
    Math.cos(x * 0.03 - z * 0.04) * Math.min(3.5, outside * 0.1);
  return subtleArenaRoll + berm + forestHills;
}

export interface SpawnPoint {
  pos: Vec3;
  yaw: number; // facing direction in radians (0 = -Z, Math.PI = +Z)
}

export const P1_SPAWN: SpawnPoint = {
  pos: { x: 0, y: 0, z: 22.5 },
  yaw: 0, // facing North (-Z) toward center & Player 2
};

export const P2_SPAWN: SpawnPoint = {
  pos: { x: 0, y: 0, z: -22.5 },
  yaw: Math.PI, // facing South (+Z) toward center & Player 1
};

/**
 * Authoritative WOODLAND COMBAT FIELD cover & obstacle definitions.
 * Carefully balanced across Z=0 so both P1 (+Z) and P2 (-Z) have fair
 * lanes, bunkers, elevated options, and flanking paths.
 */
export function buildBoxObstacles(): BoxObstacle[] {
  const boxes: BoxObstacle[] = [];

  const add = (b: Omit<BoxObstacle, 'y'> & { y?: number }) => {
    const gy = b.y !== undefined ? b.y : groundHeightAt(b.x, b.z);
    boxes.push({
      blocksPlayer: true,
      blocksProjectile: true,
      ...b,
      y: gy,
    });
  };

  // --- PLAYER 1 BASE (+Z) & PLAYER 2 BASE (-Z) HOME COVERS ---
  for (const sign of [1, -1] as const) {
    const tag = sign > 0 ? 'p1' : 'p2';
    // Home starting crouch-height breakout sandbag bunker (clear tactical vista over cover!)
    add({
      id: `${tag}_start_wall`,
      kind: 'sandbag',
      x: 0,
      z: sign * 18.8,
      w: 3.4,
      h: 1.02,
      d: 0.78,
      surface: 'fabric',
    });
    // Flanking tall home barricades protecting spawn angles
    add({
      id: `${tag}_home_left`,
      kind: 'bunker_wood',
      x: -6.8,
      z: sign * 17.5,
      w: 3.0,
      h: 1.65,
      d: 0.45,
      surface: 'wood',
    });
    add({
      id: `${tag}_home_right`,
      kind: 'barricade',
      x: 6.8,
      z: sign * 17.5,
      w: 3.0,
      h: 1.65,
      d: 0.42,
      surface: 'wood',
    });

    // Mid-base low sandbag walls for crouch-and-peek pushes
    add({
      id: `${tag}_mid_sandbag_l`,
      kind: 'sandbag',
      x: -4.2,
      z: sign * 11.4,
      w: 2.8,
      h: 1.05,
      d: 0.8,
      surface: 'fabric',
    });
    add({
      id: `${tag}_mid_sandbag_r`,
      kind: 'barricade',
      x: 4.5,
      z: sign * 11.0,
      w: 2.4,
      h: 1.95,
      d: 0.42,
      surface: 'wood',
    });

    // Corner woodland bunker shields near back flanks
    add({
      id: `${tag}_rear_wing_l`,
      kind: 'bunker_wood',
      x: -14.8,
      z: sign * 18.5,
      w: 3.2,
      h: 1.85,
      d: 0.42,
      surface: 'wood',
    });
    add({
      id: `${tag}_rear_wing_r`,
      kind: 'container',
      x: 15.2,
      z: sign * 16.5,
      w: 2.6,
      h: 2.55,
      d: 5.8,
      surface: 'metal',
      colorTint: sign > 0 ? 0x3b4d3e : 0x4b5561,
    });
  }

  // --- CENTRAL COMBAT AREA (Z near 0) ---
  // Iconic center wooden fort bunker (split wings so sightline crosses cleanly)
  add({
    id: 'center_fort_w',
    kind: 'bunker_wood',
    x: -2.9,
    z: 0,
    w: 2.8,
    h: 2.1,
    d: 0.55,
    surface: 'wood',
  });
  add({
    id: 'center_fort_e',
    kind: 'bunker_wood',
    x: 2.9,
    z: 0,
    w: 2.8,
    h: 2.1,
    d: 0.55,
    surface: 'wood',
  });
  // Center iconic tactical barrier blocking instant spawn-to-spawn shots
  add({
    id: 'center_sandbag_mid',
    kind: 'bunker_wood',
    x: 0,
    z: 0,
    w: 2.6,
    h: 1.78,
    d: 0.65,
    surface: 'wood',
  });

  // Flanking center angled wooden barricades (A-frame feel as perpendicular clusters)
  add({
    id: 'center_flank_sw',
    kind: 'barricade',
    x: -7.2,
    z: 4.8,
    w: 0.42,
    h: 1.75,
    d: 3.1,
    surface: 'wood',
  });
  add({
    id: 'center_flank_nw',
    kind: 'barricade',
    x: -7.2,
    z: -4.8,
    w: 0.42,
    h: 1.75,
    d: 3.1,
    surface: 'wood',
  });
  add({
    id: 'center_flank_se',
    kind: 'barricade',
    x: 7.4,
    z: 4.8,
    w: 0.42,
    h: 1.75,
    d: 3.1,
    surface: 'wood',
  });
  add({
    id: 'center_flank_ne',
    kind: 'barricade',
    x: 7.4,
    z: -4.8,
    w: 0.42,
    h: 1.75,
    d: 3.1,
    surface: 'wood',
  });

  // --- LEFT SIDE (-X): WOODLAND STRUCTURES & HIDING SPOTS ---
  add({
    id: 'west_log_1',
    kind: 'log',
    x: -13.2,
    z: 2.2,
    w: 4.2,
    h: 0.85,
    d: 0.88,
    surface: 'bark',
  });
  add({
    id: 'west_log_2',
    kind: 'log',
    x: -13.2,
    z: -2.2,
    w: 4.2,
    h: 0.85,
    d: 0.88,
    surface: 'bark',
  });
  add({
    id: 'west_blind_south',
    kind: 'bunker_wood',
    x: -17.5,
    z: 8.5,
    w: 2.9,
    h: 2.0,
    d: 0.45,
    surface: 'wood',
  });
  add({
    id: 'west_blind_north',
    kind: 'bunker_wood',
    x: -17.5,
    z: -8.5,
    w: 2.9,
    h: 2.0,
    d: 0.45,
    surface: 'wood',
  });
  // Abandoned wooden cabin / shack structure tucked along the west flank (with clear doorway)
  const cx = -19.5;
  const cz = 0;
  const cy = groundHeightAt(cx, cz);
  add({
    id: 'cabin_back',
    kind: 'cabin_wall',
    x: cx - 2.3,
    y: cy,
    z: cz,
    w: 0.35,
    h: 2.85,
    d: 6.0,
    surface: 'wood',
  });
  add({
    id: 'cabin_south',
    kind: 'cabin_wall',
    x: cx,
    y: cy,
    z: cz + 2.82,
    w: 4.6,
    h: 2.85,
    d: 0.35,
    surface: 'wood',
  });
  add({
    id: 'cabin_north',
    kind: 'cabin_wall',
    x: cx,
    y: cy,
    z: cz - 2.82,
    w: 4.6,
    h: 2.85,
    d: 0.35,
    surface: 'wood',
  });
  // Front wall jambs framing a wide 2.2m doorway facing east (+X) into the field
  add({
    id: 'cabin_front_s',
    kind: 'cabin_wall',
    x: cx + 2.12,
    y: cy,
    z: cz + 1.95,
    w: 0.35,
    h: 2.85,
    d: 1.9,
    surface: 'wood',
  });
  add({
    id: 'cabin_front_n',
    kind: 'cabin_wall',
    x: cx + 2.12,
    y: cy,
    z: cz - 1.95,
    w: 0.35,
    h: 2.85,
    d: 1.9,
    surface: 'wood',
  });
  add({
    id: 'cabin_roof',
    kind: 'cabin_roof',
    x: cx,
    y: cy + 2.85,
    z: cz,
    w: 5.5,
    h: 0.45,
    d: 6.8,
    surface: 'wood',
    blocksPlayer: false,
  });

  // --- RIGHT SIDE (+X): SHIPPING CONTAINERS & ELEVATED WOODEN PLATFORM ---
  add({
    id: 'east_container_center',
    kind: 'container',
    x: 15.8,
    z: 0,
    w: 2.65,
    h: 2.6,
    d: 6.8,
    surface: 'metal',
    colorTint: 0x6f4030, // weathered oxide red-brown container
  });
  // Elevated wooden shooting platform facing center west lane
  add({
    id: 'east_platform',
    kind: 'platform',
    x: 11.4,
    z: 0,
    w: 2.8,
    h: 1.25,
    d: 4.4,
    surface: 'wood',
    walkableTop: true,
  });
  // Low waist-high railing on the platform front edge
  add({
    id: 'east_platform_rail',
    kind: 'barricade',
    x: 10.15,
    y: groundHeightAt(11.4, 0) + 1.25,
    z: 0,
    w: 0.25,
    h: 0.72,
    d: 3.4,
    surface: 'wood',
  });
  // Stepped pallets / ramps north and south onto the platform so players can climb from either side
  add({
    id: 'east_step_s1',
    kind: 'ramp',
    x: 11.4,
    z: 3.1,
    w: 2.2,
    h: 0.62,
    d: 1.6,
    surface: 'wood',
    walkableTop: true,
  });
  add({
    id: 'east_step_n1',
    kind: 'ramp',
    x: 11.4,
    z: -3.1,
    w: 2.2,
    h: 0.62,
    d: 1.6,
    surface: 'wood',
    walkableTop: true,
  });

  // Back side secondary flanking shelters behind P1 & P2 bases
  add({
    id: 'back_shack_p1',
    kind: 'bunker_wood',
    x: 0,
    z: 25.8,
    w: 6.2,
    h: 2.2,
    d: 0.45,
    surface: 'wood',
  });
  add({
    id: 'back_shack_p2',
    kind: 'bunker_wood',
    x: 0,
    z: -25.8,
    w: 6.2,
    h: 2.2,
    d: 0.45,
    surface: 'wood',
  });

  return boxes;
}

export function buildCylinderObstacles(): CylinderObstacle[] {
  const list: CylinderObstacle[] = [];
  const add = (c: Omit<CylinderObstacle, 'y'>) => {
    list.push({ ...c, y: groundHeightAt(c.x, c.z) });
  };

  // --- METAL BARREL CLUSTERS (Central, East, Home) ---
  const barrels: Array<[number, number, number]> = [
    // [x, z, colorTint]
    [0.0, 7.6, 0x38524a],
    [0.92, 8.1, 0x6b352c],
    [0.0, -7.6, 0x38524a],
    [-0.92, -8.1, 0x6b352c],
    [12.4, 8.2, 0x454e59],
    [13.2, 8.7, 0x876832],
    [12.4, -8.2, 0x454e59],
    [13.2, -8.7, 0x876832],
    [19.2, 6.2, 0x3e4b3c],
    [19.2, -6.2, 0x3e4b3c],
    [-4.8, 1.4, 0x5c362e],
    [4.8, -1.4, 0x5c362e],
    [-10.4, 13.8, 0x3f474e],
    [10.4, -13.8, 0x3f474e],
  ];
  barrels.forEach(([x, z, tint], idx) => {
    add({
      id: `barrel_${idx}`,
      kind: 'barrel',
      x,
      z,
      radius: 0.34,
      height: 0.96,
      surface: 'metal',
      colorTint: tint,
    });
  });

  // --- STACKED TIRES ---
  const tireStacks: Array<[number, number, number]> = [
    [-4.6, -5.6, 3],
    [4.6, 5.6, 3],
    [-10.8, 6.4, 4],
    [-10.8, -6.4, 4],
    [9.2, 13.2, 3],
    [-9.2, -13.2, 3],
    [3.6, 15.2, 2],
    [-3.6, -15.2, 2],
    [18.8, 1.5, 4],
    [18.8, -1.5, 4],
  ];
  tireStacks.forEach(([x, z, count], idx) => {
    add({
      id: `tires_${idx}`,
      kind: 'tire_stack',
      x,
      z,
      radius: 0.56,
      height: count * 0.32,
      count,
      surface: 'rubber',
    });
  });

  // --- IN-ARENA WOODLAND TREES (providing natural cover trunks & overhead canopy) ---
  const innerTrees: Array<[number, number, number]> = [
    [-15.8, 13.2, 0.42],
    [-15.8, -13.2, 0.44],
    [-11.8, 1.1, 0.38],
    [-11.8, -1.1, 0.36],
    [-16.4, 4.2, 0.36],
    [-16.4, -4.2, 0.38],
    [20.2, 11.4, 0.42],
    [20.2, -11.4, 0.42],
    [-20.8, 15.2, 0.46],
    [-20.8, -15.2, 0.46],
    [-21.2, 21.0, 0.44],
    [-21.2, -21.0, 0.44],
    [21.0, 21.2, 0.44],
    [21.0, -21.2, 0.44],
  ];
  innerTrees.forEach(([x, z, r], idx) => {
    add({
      id: `inner_tree_${idx}`,
      kind: 'tree_trunk',
      x,
      z,
      radius: r,
      height: 7.5 + (idx % 3) * 1.4,
      surface: 'bark',
    });
  });

  // --- NATURAL ROCK OUTCROPS ---
  const rocks: Array<[number, number, number]> = [
    [-14.5, 9.8, 0.65],
    [-14.5, -9.8, 0.62],
    [-6.2, 14.5, 0.55],
    [6.2, -14.5, 0.55],
    [20.5, -13.5, 0.72],
    [-20.2, 10.6, 0.75],
  ];
  rocks.forEach(([x, z, r], idx) => {
    add({
      id: `rock_${idx}`,
      kind: 'rock',
      x,
      z,
      radius: r,
      height: r * 0.9,
      surface: 'dirt',
    });
  });

  return list;
}

export interface TrainingTargetSpec {
  id: string;
  x: number;
  z: number;
  yaw: number;
}

export const TRAINING_TARGETS: TrainingTargetSpec[] = [
  { id: 't1', x: -3.2, z: 9.2, yaw: 0 },
  { id: 't2', x: 3.6, z: 6.4, yaw: 0 },
  { id: 't3', x: 0.0, z: -2.0, yaw: 0 },
  { id: 't4', x: -9.8, z: 2.0, yaw: Math.PI / 4 },
  { id: 't5', x: 11.4, z: 0.0, yaw: -Math.PI / 2 },
  { id: 't6', x: -5.4, z: -10.8, yaw: 0 },
  { id: 't7', x: 6.2, z: -12.6, yaw: 0 },
  { id: 't8', x: 0.0, z: -17.5, yaw: 0 },
];

export const BOX_OBSTACLES: BoxObstacle[] = buildBoxObstacles();
export const CYLINDER_OBSTACLES: CylinderObstacle[] = buildCylinderObstacles();
