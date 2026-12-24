export type GameScreen = 'title' | 'setup' | 'playing' | 'paused' | 'result' | 'exited';

export type GameMode = 'local1v1' | 'training';

export type MatchRuleMode = 'elimination' | 'casual';

export type MatchFormat = 3 | 5 | 7;

export type MarkerId = 'standard' | 'speedball' | 'precision';

export type FireMode = 'semi' | 'burst' | 'auto';

export type CameraPerspective = 'first' | 'third';

export type ControlScheme = 'gamepad_kbm' | 'dual_gamepad';

export type OutfitVariant = 'ranger' | 'ghost' | 'striker' | 'vanguard';

export type HitZone = 'head' | 'torso' | 'arms' | 'legs';

export type SurfaceType = 'wood' | 'metal' | 'dirt' | 'grass' | 'rubber' | 'bark' | 'fabric' | 'player';

export type PlayerId = 1 | 2;

export interface MarkerSpec {
  id: MarkerId;
  name: string;
  role: string;
  magSize: number;
  reserveAmmo: number;
  fireRateRps: number;
  muzzleVelocity: number; // m/s
  spreadRad: number; // base hip spread
  adsSpreadRad: number; // aiming down sights spread
  reloadSec: number;
  recoilKick: number;
  gravityScale: number;
  defaultFireMode: FireMode;
  supportedFireModes: FireMode[];
  damage: number;
  rangeRating: number; // 1-10 for UI bars
  rateRating: number;
  accuracyRating: number;
}

export const MARKER_SPECS: Record<MarkerId, MarkerSpec> = {
  standard: {
    id: 'standard',
    name: 'Apex M4 Tactical',
    role: 'Balanced field marker with dependable accuracy and cadence',
    magSize: 40,
    reserveAmmo: 200,
    fireRateRps: 6.5,
    muzzleVelocity: 58,
    spreadRad: 0.017,
    adsSpreadRad: 0.0055,
    reloadSec: 1.45,
    recoilKick: 0.032,
    gravityScale: 0.72,
    defaultFireMode: 'semi',
    supportedFireModes: ['semi', 'burst'],
    damage: 1,
    rangeRating: 7,
    rateRating: 6,
    accuracyRating: 7,
  },
  speedball: {
    id: 'speedball',
    name: 'Viper X9 Electro',
    role: 'High-cycle electronic marker built for aggressive pushes',
    magSize: 65,
    reserveAmmo: 260,
    fireRateRps: 11.5,
    muzzleVelocity: 54,
    spreadRad: 0.025,
    adsSpreadRad: 0.011,
    reloadSec: 1.75,
    recoilKick: 0.022,
    gravityScale: 0.8,
    defaultFireMode: 'auto',
    supportedFireModes: ['auto', 'burst', 'semi'],
    damage: 1,
    rangeRating: 5,
    rateRating: 10,
    accuracyRating: 5,
  },
  precision: {
    id: 'precision',
    name: 'Kestrel DMR Long',
    role: 'Long-barrel regulated marker for tight sightlines',
    magSize: 24,
    reserveAmmo: 144,
    fireRateRps: 3.1,
    muzzleVelocity: 72,
    spreadRad: 0.009,
    adsSpreadRad: 0.0018,
    reloadSec: 1.55,
    recoilKick: 0.048,
    gravityScale: 0.55,
    defaultFireMode: 'semi',
    supportedFireModes: ['semi'],
    damage: 1,
    rangeRating: 10,
    rateRating: 3,
    accuracyRating: 10,
  },
};

export interface OutfitPreset {
  id: OutfitVariant;
  name: string;
  description: string;
  primaryColor: number;
  secondaryColor: number;
  vestColor: number;
  helmetStyle: 'tactical' | 'headwrap';
  harnessType: 'plate' | 'speedpack';
}

export const OUTFIT_PRESETS: Record<OutfitVariant, OutfitPreset> = {
  ranger: {
    id: 'ranger',
    name: 'Woodland Tactical',
    description: 'Dark charcoal jersey, heavy plate vest, full shroud mask',
    primaryColor: 0x262c2e,
    secondaryColor: 0x1a1e20,
    vestColor: 0x2b3235,
    helmetStyle: 'tactical',
    harnessType: 'plate',
  },
  ghost: {
    id: 'ghost',
    name: 'Stealth Recon',
    description: 'Slate-olive padded jersey, low-profile harness, headwrap',
    primaryColor: 0x3b4237,
    secondaryColor: 0x252a22,
    vestColor: 0x30362e,
    helmetStyle: 'headwrap',
    harnessType: 'speedpack',
  },
  striker: {
    id: 'striker',
    name: 'Field Competitor',
    description: 'Steel-grey athletic jersey, tournament pod pack, venting mask',
    primaryColor: 0x45474a,
    secondaryColor: 0x222326,
    vestColor: 0x2c2928,
    helmetStyle: 'headwrap',
    harnessType: 'speedpack',
  },
  vanguard: {
    id: 'vanguard',
    name: 'Forest Guard',
    description: 'Earth-tan combat top, dark cargo trousers, ballistic rig',
    primaryColor: 0x5c5342,
    secondaryColor: 0x2e2a23,
    vestColor: 0x363129,
    helmetStyle: 'tactical',
    harnessType: 'plate',
  },
};

export interface PlayerLoadout {
  marker: MarkerId;
  outfit: OutfitVariant;
  name: string;
}

export interface GameSettings {
  fov: number;
  mouseSensitivity: number;
  gamepadSensitivity: number;
  invertY: boolean;
  perspective: CameraPerspective;
  controlScheme: ControlScheme;
  volume: number;
  muted: boolean;
  showControlsHint: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  fov: 74,
  mouseSensitivity: 1.0,
  gamepadSensitivity: 1.0,
  invertY: false,
  perspective: 'first',
  controlScheme: 'gamepad_kbm',
  volume: 0.72,
  muted: false,
  showControlsHint: true,
};

export interface MatchConfig {
  mode: GameMode;
  ruleMode: MatchRuleMode;
  format: MatchFormat;
  roundTimeSec: number;
  p1: PlayerLoadout;
  p2: PlayerLoadout;
}

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  mode: 'local1v1',
  ruleMode: 'elimination',
  format: 5,
  roundTimeSec: 120,
  p1: {
    marker: 'standard',
    outfit: 'ranger',
    name: 'PLAYER 1',
  },
  p2: {
    marker: 'precision',
    outfit: 'vanguard',
    name: 'PLAYER 2',
  },
};

export interface RoundRecord {
  round: number;
  winner: PlayerId | 0; // 0 = draw
  durationSec: number;
  hitZone?: HitZone;
}

export interface PlayerHudState {
  id: PlayerId;
  name: string;
  marker: MarkerId;
  markerName: string;
  fireMode: FireMode;
  ammo: number;
  magSize: number;
  reserveAmmo: number;
  hp: number;
  maxHp: number;
  reloading: boolean;
  reloadProgress: number; // 0..1
  crouching: boolean;
  sprinting: boolean;
  aiming: boolean;
  eliminated: boolean;
  roundsWon: number;
  shotsFired: number;
  shotsHit: number;
  lastHitZone?: HitZone;
  hitMarkerAlpha: number; // 0..1
  hitScreenFlash: number; // 0..1
  perspective: CameraPerspective;
  gamepadConnected: boolean;
  gamepadLabel: string;
  stamina: number; // 0..1
}

export type MatchPhase = 'countdown' | 'active' | 'round_over' | 'match_over';

export interface HudSnapshot {
  screen: GameScreen;
  mode: GameMode;
  ruleMode: MatchRuleMode;
  format: MatchFormat;
  phase: MatchPhase;
  roundNumber: number;
  roundsToWin: number;
  countdownSec: number;
  roundTimeRemaining: number;
  roundWinner: PlayerId | 0 | null;
  roundEndReason: string;
  matchWinner: PlayerId | 0 | null;
  roundHistory: RoundRecord[];
  trainingHits: number;
  trainingTargetsRemaining: number;
  trainingTotalTargets: number;
  pointerLocked: boolean;
  gamepadsDetected: number;
  p1: PlayerHudState;
  p2: PlayerHudState;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BoxObstacle {
  id: string;
  kind:
    | 'bunker_wood'
    | 'barricade'
    | 'container'
    | 'sandbag'
    | 'cabin_wall'
    | 'cabin_roof'
    | 'platform'
    | 'ramp'
    | 'log'
    | 'fence_post';
  x: number; // center X
  y: number; // bottom Y
  z: number; // center Z
  w: number; // width X
  h: number; // height Y
  d: number; // depth Z
  rotY?: number;
  surface: SurfaceType;
  blocksPlayer?: boolean;
  blocksProjectile?: boolean;
  walkableTop?: boolean;
  colorTint?: number;
}

export interface CylinderObstacle {
  id: string;
  kind: 'barrel' | 'tire_stack' | 'tree_trunk' | 'rock';
  x: number;
  y: number; // bottom Y
  z: number;
  radius: number;
  height: number;
  surface: SurfaceType;
  count?: number; // for tire stacks
  colorTint?: number;
}

export interface PlayerBoxState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  crouching: boolean;
  grounded: boolean;
  eliminated: boolean;
  hp: number;
  maxHp: number;
}

export interface HitboxSpec {
  zone: HitZone;
  offsetY: number; // relative to player feet
  radius: number;
  halfHeight: number;
}

export const PLAYER_RADIUS = 0.38;
export const PLAYER_STAND_HEIGHT = 1.78;
export const PLAYER_CROUCH_HEIGHT = 1.18;
export const PLAYER_EYE_STAND = 1.62;
export const PLAYER_EYE_CROUCH = 1.04;

export const PAINT_COLORS = {
  p1: 0x1a7cff, // Blue paint
  p1Css: '#2d8bff',
  p1DarkCss: '#0c3d82',
  p2: 0xe63228, // Red paint
  p2Css: '#ef4438',
  p2DarkCss: '#7d1712',
} as const;
