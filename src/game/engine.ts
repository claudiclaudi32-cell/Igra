import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PaintballAudio } from './audio';
import {
  ARENA_HALF_D,
  ARENA_HALF_W,
  BOX_OBSTACLES,
  CYLINDER_OBSTACLES,
  P1_SPAWN,
  P2_SPAWN,
  TERRAIN_SIZE,
  TRAINING_TARGETS,
  groundHeightAt,
} from './mapLayout';
import {
  MaterialLibrary,
  PennantFlagRig,
  PlayerRig,
  buildBoxProp,
  buildCylinderProp,
  buildPennantFlag,
  buildPlayerRig,
  buildRealisticTree,
  buildTrainingTarget,
  buildViewmodel,
  createMaterialLibrary,
} from './models';
import {
  ADS_SPEED_MULT,
  CROUCH_SPEED,
  GRAVITY,
  JUMP_SPEED,
  SPRINT_SPEED,
  WALK_SPEED,
  applyDeadzone,
  applyHitDamage,
  checkMatchWinner,
  intersectSegmentPlayerHitboxes,
  maxHpForRuleMode,
  pullBackCamera,
  resolvePlayerCollisions,
  roundsToWinForFormat,
  stepBallistics,
  sweepEnvironment,
} from './rules';
import { TextureBundle, createTextureBundle } from './textures';
import {
  CameraPerspective,
  FireMode,
  GameMode,
  GameScreen,
  GameSettings,
  HitZone,
  HudSnapshot,
  MARKER_SPECS,
  MatchConfig,
  MatchPhase,
  PAINT_COLORS,
  PLAYER_EYE_CROUCH,
  PLAYER_EYE_STAND,
  PlayerBoxState,
  PlayerHudState,
  PlayerId,
  RoundRecord,
  SurfaceType,
} from './types';

interface ProjectileEntity {
  active: boolean;
  owner: PlayerId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravityScale: number;
  life: number;
  damage: number;
  mesh: THREE.Mesh;
  trail: THREE.Mesh;
}

interface ParticleEntity {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

interface PlayerRuntime {
  id: PlayerId;
  box: PlayerBoxState;
  camera: THREE.PerspectiveCamera;
  vmScene: THREE.Scene;
  vmCamera: THREE.PerspectiveCamera;
  vmBuilt: ReturnType<typeof buildViewmodel>;
  rig: PlayerRig;
  fireMode: FireMode;
  ammo: number;
  reserveAmmo: number;
  reloading: boolean;
  reloadTimer: number;
  fireCooldown: number;
  burstRemaining: number;
  burstTimer: number;
  prevTriggerHeld: boolean;
  prevFireModePressed: boolean;
  prevJumpPressed: boolean;
  prevReloadPressed: boolean;
  sprinting: boolean;
  aiming: boolean;
  stamina: number;
  roundsWon: number;
  shotsFired: number;
  shotsHit: number;
  lastHitZone?: HitZone;
  hitMarkerAlpha: number;
  hitScreenFlash: number;
  hitFlashTimer: number;
  trauma: number;
  recoilOffset: number;
  recoilPitch: number;
  boltKick: number;
  walkCycle: number;
  footstepDist: number;
  currentSurface: SurfaceType;
  eyeHeight: number;
  adsBlend: number;
  koProgress: number;
  gamepadConnected: boolean;
  gamepadLabel: string;
  smoothedBobX: number;
  smoothedBobY: number;
  swayX: number;
  swayY: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
}

interface TrainingTargetRuntime {
  id: string;
  x: number;
  y: number;
  z: number;
  hit: boolean;
  built: ReturnType<typeof buildTrainingTarget>;
}

const MAX_PROJECTILES = 96;
const MAX_PARTICLES = 360;
const MAX_DECALS = 220;

// Reusable scratch objects (zero allocations in frame loop!)
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _vForward = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _dummy = new THREE.Object3D();
const _colTmp = new THREE.Color();

export class PaintballEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private audio = new PaintballAudio();

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private textures!: TextureBundle;
  private mats!: MaterialLibrary;
  private isSoftwareGl = false;

  private titleCamera!: THREE.PerspectiveCamera;
  private p1!: PlayerRuntime;
  private p2!: PlayerRuntime;

  private projectiles: ProjectileEntity[] = [];
  private particles: ParticleEntity[] = [];
  private particleInstanced!: THREE.InstancedMesh;
  private decals: THREE.Mesh[] = [];
  private decalCursor = 0;
  private decalGeo = new THREE.PlaneGeometry(0.46, 0.46);
  private decalGroup = new THREE.Group();
  private trainingTargets: TrainingTargetRuntime[] = [];
  private trainingGroup = new THREE.Group();
  private forestMotes!: THREE.Points;
  private swayTrees: Array<{ group: THREE.Object3D; phase: number; amp: number }> = [];
  private pennantFlags: PennantFlagRig[] = [];
  private sunbeamMat: THREE.ShaderMaterial | null = null;
  private mistCards: Array<{ mesh: THREE.Mesh; baseX: number; speed: number; phase: number; amp: number }> = [];

  private screen: GameScreen = 'title';
  private config: MatchConfig;
  private settings: GameSettings;
  private phase: MatchPhase = 'countdown';
  private roundNumber = 1;
  private countdownTimer = 3.0;
  private lastCountdownBeep = 4;
  private roundTimeRemaining = 120;
  private roundElapsed = 0;
  private roundOverTimer = 0;
  private roundWinner: PlayerId | 0 | null = null;
  private roundEndReason = '';
  private matchWinner: PlayerId | 0 | null = null;
  private roundHistory: RoundRecord[] = [];
  private trainingHits = 0;

  private hitstopTimer = 0;
  private simTime = 0;
  private hudEmitAccum = 0;
  private frameId = 0;
  private lastFrameMs = 0;
  private disposed = false;
  private width = 1280;
  private height = 720;

  // Input state
  private keys = new Set<string>();
  private mouseButtons = new Set<number>();
  private mouseDeltaX = 0;
  private mouseDeltaY = 0;
  private draggingLook = false;
  private pointerLocked = false;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    initialConfig: MatchConfig,
    initialSettings: GameSettings,
    onHudUpdate: (snapshot: HudSnapshot) => void,
  ) {
    this.container = container;
    this.config = structuredClone(initialConfig);
    this.settings = { ...initialSettings };
    this.onHudUpdate = onHudUpdate;
    this.audio.setVolume(this.settings.volume, this.settings.muted);

    this.initRendererAndScene();
    this.buildWorld();
    this.initPlayers();
    this.initPools();
    this.initTrainingTargets();
    this.bindEvents();
    this.handleResize();

    this.lastFrameMs = performance.now();
    this.emitHud(true);
    this.tick();
  }

  private detectSoftwareGl(): boolean {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.autoClear = false;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'paintball-canvas');
    this.container.innerHTML = '';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc2c8bd);
    this.scene.fog = new THREE.FogExp2(0xc2c8bd, 0.0098);

    // Zero-dependency procedural studio environment reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.textures = createTextureBundle(this.renderer.capabilities.getMaxAnisotropy());
    this.mats = createMaterialLibrary(this.textures, this.isSoftwareGl);
    // Hot-swap seamless photographic ground, timber & corrugated steel maps as soon as loaded
    this.textures.loadPhotoMaps((kind, tex) => {
      if (!this.disposed) this.mats.applyPhotoMap(kind, tex);
    });

    // Dramatic late-afternoon golden-hour Pacific Northwest lighting rig
    const hemi = new THREE.HemisphereLight(0x8bb6d1, 0x3b452c, 0.88);
    hemi.position.set(0, 60, 0);
    this.scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xffcb8c, 2.95);
    sun.position.set(46, 20, 26);
    sun.castShadow = !this.isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 5;
    sun.shadow.camera.far = 125;
    sun.shadow.camera.left = -40;
    sun.shadow.camera.right = 40;
    sun.shadow.camera.top = 40;
    sun.shadow.camera.bottom = -40;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun);

    const rim = new THREE.DirectionalLight(0xffb574, 0.58);
    rim.position.set(-32, 18, -30);
    this.scene.add(rim);

    // Rich golden-hour sky dome with slate-blue zenith & warm sunlit horizon scatter
    const skyGeo = new THREE.SphereGeometry(140, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x46749e) },
        midColor: { value: new THREE.Color(0x9bb3af) },
        horizonColor: { value: new THREE.Color(0xe8cfa9) },
        sunDir: { value: new THREE.Vector3(46, 20, 26).normalize() },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        varying vec3 vWorldPos;
        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 sky = mix(horizonColor, midColor, smoothstep(0.0, 0.28, h));
          sky = mix(sky, topColor, smoothstep(0.24, 0.85, h));
          float sunDot = max(dot(dir, sunDir), 0.0);
          sky += vec3(1.0, 0.78, 0.48) * pow(sunDot, 10.0) * 0.52;
          sky += vec3(1.0, 0.92, 0.74) * pow(sunDot, 140.0) * 1.1;
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));

    this.titleCamera = new THREE.PerspectiveCamera(56, 16 / 9, 0.1, 200);
    this.scene.add(this.decalGroup);
    this.scene.add(this.trainingGroup);
  }

  private buildWorld(): void {
    // 1. Displaced natural woodland terrain with vertex tint variation
    const segs = 72;
    const terrainGeo = new THREE.PlaneGeometry(TERRAIN_SIZE, TERRAIN_SIZE, segs, segs);
    terrainGeo.rotateX(-Math.PI * 0.5);
    const pos = terrainGeo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const c = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const y = groundHeightAt(x, z);
      pos.setY(i, y);

      // Blend worn dirt lanes, lush grass flanks, and darker forest floor under outer trees
      const onCenterPath = Math.exp(-Math.pow(x / 2.6, 2)) * (Math.abs(z) < 25 ? 1 : 0);
      const onCrossPath = Math.exp(-Math.pow(z / 2.2, 2)) * (Math.abs(x) < 20 ? 1 : 0);
      const dirtFactor = Math.min(1, Math.max(onCenterPath, onCrossPath));
      const outerShade = Math.min(1, Math.max(0, (Math.max(Math.abs(x) - 22, Math.abs(z) - 26)) / 18));

      c.setRGB(1.0, 1.0, 0.96); // keep photographic ground floor rich & natural
      if (dirtFactor > 0.1) {
        c.lerp(_colTmp.setRGB(1.08, 0.92, 0.72), dirtFactor * 0.55);
      }
      if (outerShade > 0.05) {
        c.lerp(_colTmp.setRGB(0.58, 0.66, 0.52), outerShade * 0.78);
      }
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    terrainGeo.computeVertexNormals();

    this.mats.ground.vertexColors = true;
    const terrain = new THREE.Mesh(terrainGeo, this.mats.ground);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // 2. Playable arena cover props (boxes & cylinders)
    for (const box of BOX_OBSTACLES) {
      this.scene.add(buildBoxProp(box, this.mats, this.textures));
    }
    for (const cyl of CYLINDER_OBSTACLES) {
      const prop = buildCylinderProp(cyl, this.mats);
      this.scene.add(prop);
      if (cyl.kind === 'tree_trunk') {
        this.swayTrees.push({ group: prop, phase: cyl.x * 0.37 + cyl.z * 0.21, amp: 0.008 });
      }
    }

    // 3. Subtle team base markers (paintball field start station banners!)
    for (const [z, tint, label] of [
      [25.3, PAINT_COLORS.p1, 'BLUE'],
      [-25.3, PAINT_COLORS.p2, 'RED'],
    ] as const) {
      const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.1, 8), this.mats.woodDark);
      const poleR = poleL.clone();
      poleL.position.set(-2.9, groundHeightAt(-2.9, z) + 1.55, z);
      poleR.position.set(2.9, groundHeightAt(2.9, z) + 1.55, z);
      this.scene.add(poleL, poleR);

      const bCanvas = document.createElement('canvas');
      bCanvas.width = 256;
      bCanvas.height = 64;
      const bCtx = bCanvas.getContext('2d')!;
      bCtx.fillStyle = label === 'BLUE' ? '#124696' : '#8a1e18';
      bCtx.fillRect(0, 0, 256, 64);
      bCtx.strokeStyle = 'rgba(255,255,255,0.65)';
      bCtx.lineWidth = 4;
      bCtx.strokeRect(6, 6, 244, 52);
      bCtx.fillStyle = '#f4f7f5';
      bCtx.font = 'bold 28px sans-serif';
      bCtx.textAlign = 'center';
      bCtx.textBaseline = 'middle';
      bCtx.fillText(`${label} BASE`, 128, 34);
      const bTex = new THREE.CanvasTexture(bCanvas);
      bTex.colorSpace = THREE.SRGBColorSpace;
      const banner = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 0.88),
        new THREE.MeshStandardMaterial({
          map: bTex,
          roughness: 0.78,
          side: THREE.DoubleSide,
        }),
      );
      banner.position.set(0, groundHeightAt(0, z) + 2.65, z);
      this.scene.add(banner);
      void tint;
    }

    // 4. Timber netting perimeter fence around the commercial paintball field
    const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 4.2, 8);
    const addFenceSpan = (x1: number, z1: number, x2: number, z2: number) => {
      const dist = Math.hypot(x2 - x1, z2 - z1);
      const posts = Math.ceil(dist / 6);
      for (let i = 0; i <= posts; i++) {
        const t = i / posts;
        const px = x1 + (x2 - x1) * t;
        const pz = z1 + (z2 - z1) * t;
        const py = groundHeightAt(px, pz);
        const post = new THREE.Mesh(postGeo, this.mats.woodDark);
        post.position.set(px, py + 2.0, pz);
        post.castShadow = !this.isSoftwareGl;
        this.scene.add(post);
      }
      const net = new THREE.Mesh(new THREE.PlaneGeometry(dist, 3.6), this.mats.netting);
      const mx = (x1 + x2) * 0.5;
      const mz = (z1 + z2) * 0.5;
      net.position.set(mx, groundHeightAt(mx, mz) + 1.85, mz);
      net.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      this.scene.add(net);
    };
    addFenceSpan(-ARENA_HALF_W, -ARENA_HALF_D, ARENA_HALF_W, -ARENA_HALF_D);
    addFenceSpan(-ARENA_HALF_W, ARENA_HALF_D, ARENA_HALF_W, ARENA_HALF_D);
    addFenceSpan(-ARENA_HALF_W, -ARENA_HALF_D, -ARENA_HALF_W, ARENA_HALF_D);
    addFenceSpan(ARENA_HALF_W, -ARENA_HALF_D, ARENA_HALF_W, ARENA_HALF_D);

    // 5. Dense outer woodland forest grove (natural horizon perimeter, no void edge!)
    const rng = (n: number) => {
      const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    for (let i = 0; i < 62; i++) {
      const angle = (i / 62) * Math.PI * 2 + (rng(i) - 0.5) * 0.14;
      const ring = i % 2 === 0 ? 31 + rng(i + 9) * 10 : 44 + rng(i + 21) * 18;
      const tx = Math.cos(angle) * ring * 1.05;
      const tz = Math.sin(angle) * ring * 1.15;
      if (Math.abs(tx) < ARENA_HALF_W + 2.5 && Math.abs(tz) < ARENA_HALF_D + 2.5) continue;
      const tree = buildRealisticTree(0.42 + rng(i + 3) * 0.25, 8.5 + rng(i + 7) * 5.2, this.mats, rng(i + 15));
      tree.position.set(tx, groundHeightAt(tx, tz) - 0.2, tz);
      this.scene.add(tree);
      if (i % 3 === 0) {
        this.swayTrees.push({ group: tree, phase: i * 0.9, amp: 0.006 });
      }
    }

    // 6. Undergrowth grass/fern bush clusters inside & around arena edges (InstancedMesh)
    const bushCardGeo = new THREE.PlaneGeometry(1.15, 0.85);
    bushCardGeo.translate(0, 0.38, 0);
    const bushCount = 180;
    const bushMesh = new THREE.InstancedMesh(bushCardGeo, this.mats.leaf, bushCount);
    let bIdx = 0;
    for (let i = 0; i < bushCount; i++) {
      const rx = (rng(i * 3 + 1) - 0.5) * 62;
      const rz = (rng(i * 3 + 2) - 0.5) * 68;
      // Keep center dirt path & immediate spawns clear
      if (Math.abs(rx) < 3.2 && Math.abs(rz) < 23) continue;
      const gy = groundHeightAt(rx, rz);
      _dummy.position.set(rx, gy, rz);
      _dummy.rotation.set(0, rng(i * 5) * Math.PI * 2, 0);
      const sc = 0.72 + rng(i * 7) * 0.75;
      _dummy.scale.set(sc, sc * 0.85, sc);
      _dummy.updateMatrix();
      bushMesh.setMatrixAt(bIdx, _dummy.matrix);
      _colTmp.setHSL(0.24 + (rng(i) - 0.5) * 0.06, 0.28, 0.65 + rng(i + 4) * 0.25);
      bushMesh.setColorAt(bIdx, _colTmp);
      bIdx++;
    }
    bushMesh.count = bIdx;
    bushMesh.instanceMatrix.needsUpdate = true;
    if (bushMesh.instanceColor) bushMesh.instanceColor.needsUpdate = true;
    bushMesh.computeBoundingSphere();
    this.scene.add(bushMesh);

    // 7. Old paintball shells scattered subtly on ground (commercial field detail)
    const shellGeo = new THREE.SphereGeometry(0.032, 6, 5);
    const shellMat = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.0 });
    const shells = new THREE.InstancedMesh(shellGeo, shellMat, 90);
    for (let i = 0; i < 90; i++) {
      const sx = (rng(i * 11 + 5) - 0.5) * 34;
      const sz = (rng(i * 11 + 8) - 0.5) * 40;
      _dummy.position.set(sx, groundHeightAt(sx, sz) + 0.015, sz);
      _dummy.scale.set(1.2, 0.45, 1.0);
      _dummy.rotation.set(0, rng(i) * Math.PI, 0);
      _dummy.updateMatrix();
      shells.setMatrixAt(i, _dummy.matrix);
      shells.setColorAt(i, _colTmp.setHex(i % 2 === 0 ? 0x1d68c7 : 0xc63a2e));
    }
    shells.instanceMatrix.needsUpdate = true;
    if (shells.instanceColor) shells.instanceColor.needsUpdate = true;
    shells.computeBoundingSphere();
    this.scene.add(shells);

    // 8. Atmospheric forest sunlit pollen / dust motes (soft circular bokeh texture!)
    const moteCanvas = document.createElement('canvas');
    moteCanvas.width = 64;
    moteCanvas.height = 64;
    const mCtx = moteCanvas.getContext('2d')!;
    const mGrad = mCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
    mGrad.addColorStop(0, 'rgba(255, 248, 224, 0.95)');
    mGrad.addColorStop(0.4, 'rgba(255, 244, 210, 0.38)');
    mGrad.addColorStop(1, 'rgba(255, 244, 210, 0)');
    mCtx.fillStyle = mGrad;
    mCtx.fillRect(0, 0, 64, 64);
    const moteTex = new THREE.CanvasTexture(moteCanvas);
    moteTex.colorSpace = THREE.SRGBColorSpace;

    const moteCount = 150;
    const motePos = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * 44;
      motePos[i * 3 + 1] = 0.9 + Math.random() * 6.0;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 48;
    }
    const moteGeo = new THREE.BufferGeometry();
    moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
    const moteMat = new THREE.PointsMaterial({
      map: moteTex,
      size: 0.16,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    this.forestMotes = new THREE.Points(moteGeo, moteMat);
    this.scene.add(this.forestMotes);

    // 9. Fluttering cloth pennant flags atop key bunkers, platform & flanks
    const flagSpecs: Array<{ x: number; y: number; z: number; color: number; h: number }> = [
      { x: -4.1, y: groundHeightAt(-4.1, 0) + 2.08, z: 0, color: 0x1d6de0, h: 1.55 },
      { x: 4.1, y: groundHeightAt(4.1, 0) + 2.08, z: 0, color: 0xd9352b, h: 1.55 },
      { x: 0, y: groundHeightAt(0, 0) + 1.76, z: 0, color: 0xf0b429, h: 1.9 },
      { x: 11.4, y: groundHeightAt(11.4, 0) + 1.25, z: -2.0, color: 0xf0b429, h: 2.35 },
      { x: -8.1, y: groundHeightAt(-8.1, 17.5) + 1.63, z: 17.5, color: 0x1d6de0, h: 1.45 },
      { x: -8.1, y: groundHeightAt(-8.1, -17.5) + 1.63, z: -17.5, color: 0xd9352b, h: 1.45 },
    ];
    flagSpecs.forEach((fs, idx) => {
      const flag = buildPennantFlag(fs.color, fs.h, this.mats, idx * 1.37);
      flag.group.position.set(fs.x, fs.y, fs.z);
      flag.group.rotation.y = 0.35; // leeward breeze angle
      this.scene.add(flag.group);
      this.pennantFlags.push(flag);
    });

    // 10. Volumetric golden-hour sunbeam god-ray shafts slanting through canopy openings
    this.sunbeamMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uColor: { value: new THREE.Color(0xffd28e) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float edgeX = sin(vUv.x * 3.14159265);
          edgeX = pow(max(edgeX, 0.0), 1.85);
          float fadeY = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
          float shimmer = 0.82 + 0.18 * sin(uTime * 0.55 + vUv.x * 8.0);
          float alpha = edgeX * fadeY * shimmer * 0.085;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
    const beamSpots: Array<[number, number, number, number, number]> = [
      [-6, 9.5, -10, 7.5, 28],
      [8, 10.0, -4, 8.5, 30],
      [-2, 9.0, 6, 7.0, 27],
      [12, 9.5, 11, 6.8, 28],
      [-14, 10.2, 4, 8.0, 30],
      [2, 10.5, -16, 7.2, 29],
    ];
    for (const [bx, by, bz, bw, bh] of beamSpots) {
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), this.sunbeamMat);
      beam.position.set(bx, by, bz);
      beam.rotation.set(0.18, 0.52, -0.62); // slanted along golden-hour sun vector
      this.scene.add(beam);
    }

    // 11. Drifting low-lying woodland perimeter mist wisps for cinema foreground/background depth
    const mistMat = new THREE.MeshBasicMaterial({
      map: this.textures.mistPuff,
      color: 0xe6e0cc,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const mistGeo = new THREE.PlaneGeometry(24, 6.8);
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + 0.15;
      const dist = 28 + (i % 3) * 5;
      const mx = Math.cos(angle) * dist;
      const mz = Math.sin(angle) * dist * 1.1;
      const mesh = new THREE.Mesh(mistGeo, mistMat);
      mesh.position.set(mx, groundHeightAt(mx, mz) + 2.1 + (i % 2) * 0.9, mz);
      mesh.lookAt(0, mesh.position.y, 0);
      this.scene.add(mesh);
      this.mistCards.push({
        mesh,
        baseX: mx,
        speed: 0.22 + (i % 3) * 0.08,
        phase: i * 1.1,
        amp: 1.8 + (i % 2) * 0.9,
      });
    }
  }

  private createViewmodelScene(playerId: PlayerId): {
    vmScene: THREE.Scene;
    vmCamera: THREE.PerspectiveCamera;
    vmBuilt: ReturnType<typeof buildViewmodel>;
  } {
    const vmScene = new THREE.Scene();
    const vmCam = new THREE.PerspectiveCamera(62, 1, 0.03, 12);
    const hemi = new THREE.HemisphereLight(0xd0e4f2, 0x454a34, 1.15);
    vmScene.add(hemi);
    const key = new THREE.DirectionalLight(0xffebd0, 2.1);
    key.position.set(2, 4, 3);
    vmScene.add(key);
    const rim = new THREE.DirectionalLight(0x88b4db, 0.65);
    rim.position.set(-2, 1, -2);
    vmScene.add(rim);

    // Attach RoomEnvironment reflections so metallic marker barrel gleams!
    vmScene.environment = this.scene.environment;

    const loadout = playerId === 1 ? this.config.p1 : this.config.p2;
    const vmBuilt = buildViewmodel(loadout.marker, playerId, loadout.outfit, this.mats, this.textures);
    vmScene.add(vmBuilt.root);
    return { vmScene, vmCamera: vmCam, vmBuilt };
  }

  private makePlayerRuntime(id: PlayerId): PlayerRuntime {
    const spawn = id === 1 ? P1_SPAWN : P2_SPAWN;
    const loadout = id === 1 ? this.config.p1 : this.config.p2;
    const spec = MARKER_SPECS[loadout.marker];
    const maxHp = maxHpForRuleMode(this.config.ruleMode);
    const camera = new THREE.PerspectiveCamera(this.settings.fov, 1, 0.06, 220);
    const vm = this.createViewmodelScene(id);
    // Attach viewmodel directly to player camera (matches world lighting seamlessly, zero 2nd pass!)
    vm.vmBuilt.root.scale.setScalar(0.54);
    camera.add(vm.vmBuilt.root);
    this.scene.add(camera);
    const rig = buildPlayerRig(id, loadout.outfit, loadout.marker, this.mats, this.textures);
    this.scene.add(rig.root);

    const gy = groundHeightAt(spawn.pos.x, spawn.pos.z);
    return {
      id,
      box: {
        x: spawn.pos.x,
        y: gy,
        z: spawn.pos.z,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: spawn.yaw,
        pitch: 0,
        crouching: false,
        grounded: true,
        eliminated: false,
        hp: maxHp,
        maxHp,
      },
      camera,
      vmScene: vm.vmScene,
      vmCamera: vm.vmCamera,
      vmBuilt: vm.vmBuilt,
      rig,
      fireMode: spec.defaultFireMode,
      ammo: spec.magSize,
      reserveAmmo: spec.reserveAmmo,
      reloading: false,
      reloadTimer: 0,
      fireCooldown: 0,
      burstRemaining: 0,
      burstTimer: 0,
      prevTriggerHeld: false,
      prevFireModePressed: false,
      prevJumpPressed: false,
      prevReloadPressed: false,
      sprinting: false,
      aiming: false,
      stamina: 1,
      roundsWon: 0,
      shotsFired: 0,
      shotsHit: 0,
      hitMarkerAlpha: 0,
      hitScreenFlash: 0,
      hitFlashTimer: 0,
      trauma: 0,
      recoilOffset: 0,
      recoilPitch: 0,
      boltKick: 0,
      walkCycle: 0,
      footstepDist: 0,
      currentSurface: 'dirt',
      eyeHeight: PLAYER_EYE_STAND,
      adsBlend: 0,
      koProgress: 0,
      gamepadConnected: false,
      gamepadLabel: '',
      smoothedBobX: 0,
      smoothedBobY: 0,
      swayX: 0,
      swayY: 0,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
    };
  }

  private initPlayers(): void {
    this.p1 = this.makePlayerRuntime(1);
    this.p2 = this.makePlayerRuntime(2);
    this.syncRigFromState(this.p1);
    this.syncRigFromState(this.p2);
  }

  private rebuildPlayerVisuals(p: PlayerRuntime): void {
    const loadout = p.id === 1 ? this.config.p1 : this.config.p2;
    this.scene.remove(p.rig.root);
    p.rig = buildPlayerRig(p.id, loadout.outfit, loadout.marker, this.mats, this.textures);
    this.scene.add(p.rig.root);

    p.camera.remove(p.vmBuilt.root);
    p.vmBuilt = buildViewmodel(loadout.marker, p.id, loadout.outfit, this.mats, this.textures);
    p.vmBuilt.root.scale.setScalar(0.54);
    p.camera.add(p.vmBuilt.root);
  }

  private initPools(): void {
    // Projectile pool (physical glossy paintball + subtle readable motion tail!)
    const ballGeo = new THREE.SphereGeometry(0.055, 8, 8);
    const trailGeo = new THREE.CylinderGeometry(0.018, 0.042, 0.58, 6);
    trailGeo.rotateX(Math.PI * 0.5);

    for (let i = 0; i < MAX_PROJECTILES; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: PAINT_COLORS.p1,
        emissive: PAINT_COLORS.p1,
        emissiveIntensity: 0.45,
        roughness: 0.15,
        metalness: 0.0,
      });
      const mesh = new THREE.Mesh(ballGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);

      const tMat = new THREE.MeshBasicMaterial({
        color: PAINT_COLORS.p1,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      });
      const trail = new THREE.Mesh(trailGeo, tMat);
      trail.visible = false;
      this.scene.add(trail);

      this.projectiles.push({
        active: false,
        owner: 1,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravityScale: 0.72,
        life: 0,
        damage: 1,
        mesh,
        trail,
      });
    }

    // Wet paint droplet particle ring buffer
    const dropGeo = new THREE.SphereGeometry(0.042, 5, 5);
    const dropMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleInstanced = new THREE.InstancedMesh(dropGeo, dropMat, MAX_PARTICLES);
    this.particleInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleInstanced.frustumCulled = false;
    this.scene.add(this.particleInstanced);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -100,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.5,
        scale: 0,
        color: new THREE.Color(PAINT_COLORS.p1),
      });
      _dummy.position.set(0, -100, 0);
      _dummy.scale.setScalar(0);
      _dummy.updateMatrix();
      this.particleInstanced.setMatrixAt(i, _dummy.matrix);
      this.particleInstanced.setColorAt(i, _colTmp.setHex(PAINT_COLORS.p1));
    }
    this.particleInstanced.instanceMatrix.needsUpdate = true;
    if (this.particleInstanced.instanceColor) this.particleInstanced.instanceColor.needsUpdate = true;
  }

  private initTrainingTargets(): void {
    for (const spec of TRAINING_TARGETS) {
      const built = buildTrainingTarget(this.mats);
      const y = groundHeightAt(spec.x, spec.z);
      built.group.position.set(spec.x, y, spec.z);
      built.group.rotation.y = spec.yaw;
      this.trainingGroup.add(built.group);
      this.trainingTargets.push({
        id: spec.id,
        x: spec.x,
        y,
        z: spec.z,
        hit: false,
        built,
      });
    }
    this.trainingGroup.visible = false;
  }

  private clearDecals(): void {
    for (const d of this.decals) {
      (d.material as THREE.Material).dispose();
      this.decalGroup.remove(d);
    }
    this.decals = [];
    this.decalCursor = 0;
  }

  private spawnDecal(point: THREE.Vector3, normal: THREE.Vector3, owner: PlayerId, size = 0.44): void {
    const texList = owner === 1 ? this.textures.splattersBlue : this.textures.splattersRed;
    const tex = texList[Math.floor(Math.random() * texList.length)];
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      roughness: 0.16, // glossy wet paint!
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });

    if (this.decals.length < MAX_DECALS) {
      const mesh = new THREE.Mesh(this.decalGeo, mat);
      this.placeDecal(mesh, point, normal, size);
      this.decalGroup.add(mesh);
      this.decals.push(mesh);
    } else {
      const mesh = this.decals[this.decalCursor];
      (mesh.material as THREE.Material).dispose();
      mesh.material = mat;
      this.placeDecal(mesh, point, normal, size);
      this.decalCursor = (this.decalCursor + 1) % MAX_DECALS;
    }
  }

  private placeDecal(mesh: THREE.Mesh, point: THREE.Vector3, normal: THREE.Vector3, size: number): void {
    mesh.position.copy(point).addScaledVector(normal, 0.022);
    _vA.copy(point).addScaledVector(normal, 2);
    mesh.lookAt(_vA);
    mesh.rotateZ(Math.random() * Math.PI * 2);
    const s = (size / 0.46) * (0.85 + Math.random() * 0.45);
    mesh.scale.set(s, s, 1);
  }

  private spawnPaintBurst(point: THREE.Vector3, normal: THREE.Vector3, owner: PlayerId, count: number): void {
    const colorHex = owner === 1 ? PAINT_COLORS.p1 : PAINT_COLORS.p2;
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const pt = this.particles[i];
      if (pt.active) continue;
      pt.active = true;
      pt.x = point.x + normal.x * 0.06;
      pt.y = point.y + normal.y * 0.06;
      pt.z = point.z + normal.z * 0.06;
      const spread = 2.6 + Math.random() * 4.4;
      pt.vx = normal.x * (1.8 + Math.random() * 2.5) + (Math.random() - 0.5) * spread;
      pt.vy = Math.abs(normal.y) * 2.2 + 1.0 + Math.random() * 3.4;
      pt.vz = normal.z * (1.8 + Math.random() * 2.5) + (Math.random() - 0.5) * spread;
      pt.maxLife = 0.28 + Math.random() * 0.36;
      pt.life = pt.maxLife;
      pt.scale = 0.7 + Math.random() * 0.9;
      pt.color.setHex(colorHex);
      spawned++;
    }
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    window.addEventListener('gamepadconnected', this.onGamepadChange);
    window.addEventListener('gamepaddisconnected', this.onGamepadChange);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    } else {
      window.addEventListener('resize', this.handleResize);
    }
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const gameCodes = new Set([
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'Space',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ]);
    if (gameCodes.has(e.code) && this.screen === 'playing') {
      e.preventDefault();
    }
    this.keys.add(e.code);

    if (this.screen === 'playing' && e.code === 'KeyT' && this.config.mode === 'training') {
      this.resetTrainingTargets();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent): void => {
    this.audio.unlock();
    if (this.screen !== 'playing') return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('button, input, select, [data-ui-control="true"]')) return;

    this.mouseButtons.add(e.button);
    this.draggingLook = true;
    // Request PointerLock for authentic mouse-aim inside real browsers (silently skipped if blocked)
    if (!this.pointerLocked && this.renderer.domElement.requestPointerLock) {
      try {
        const res = this.renderer.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // Fallback drag look remains active
      }
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    this.mouseButtons.delete(e.button);
    if (this.mouseButtons.size === 0) {
      this.draggingLook = false;
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.screen !== 'playing') return;
    if (this.pointerLocked || this.draggingLook) {
      this.mouseDeltaX += e.movementX;
      this.mouseDeltaY += e.movementY;
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.screen === 'playing') {
      e.preventDefault();
    }
  };

  private onBlur = (): void => {
    this.keys.clear();
    this.mouseButtons.clear();
    this.draggingLook = false;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.keys.clear();
      this.mouseButtons.clear();
      this.draggingLook = false;
    }
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud(true);
  };

  private onGamepadChange = (): void => {
    this.emitHud(true);
  };

  private handleResize(): void {
    const rect = this.container.getBoundingClientRect();
    this.width = Math.max(320, Math.floor(rect.width || window.innerWidth));
    this.height = Math.max(200, Math.floor(rect.height || window.innerHeight));
    this.renderer.setSize(this.width, this.height, false);
    this.titleCamera.aspect = this.width / this.height;
    this.titleCamera.updateProjectionMatrix();
  }

  // --- PUBLIC CONTROL API FOR REACT SHELL ---

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.audio.setVolume(this.settings.volume, this.settings.muted);
    this.p1.camera.fov = this.settings.fov;
    this.p2.camera.fov = this.settings.fov;
    this.p1.camera.updateProjectionMatrix();
    this.p2.camera.updateProjectionMatrix();
    this.emitHud(true);
  }

  public updateConfig(next: MatchConfig): void {
    const p1Changed =
      next.p1.marker !== this.config.p1.marker || next.p1.outfit !== this.config.p1.outfit;
    const p2Changed =
      next.p2.marker !== this.config.p2.marker || next.p2.outfit !== this.config.p2.outfit;
    this.config = structuredClone(next);
    if (p1Changed) this.rebuildPlayerVisuals(this.p1);
    if (p2Changed) this.rebuildPlayerVisuals(this.p2);
    this.emitHud(true);
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    document.body.dataset.state =
      screen === 'playing'
        ? 'playing'
        : screen === 'paused'
          ? 'paused'
          : screen === 'result'
            ? 'gameover'
            : 'title';

    if (screen !== 'playing') {
      this.keys.clear();
      this.mouseButtons.clear();
      this.draggingLook = false;
      try {
        if (document.pointerLockElement) document.exitPointerLock();
      } catch {
        // Ignore
      }
    }
    this.emitHud(true);
  }

  public startMatch(modeOverride?: GameMode): void {
    if (modeOverride) {
      this.config.mode = modeOverride;
    }
    this.roundNumber = 1;
    this.roundHistory = [];
    this.matchWinner = null;
    this.roundWinner = null;
    this.roundEndReason = '';
    this.p1.roundsWon = 0;
    this.p2.roundsWon = 0;
    this.p1.shotsFired = 0;
    this.p1.shotsHit = 0;
    this.p2.shotsFired = 0;
    this.p2.shotsHit = 0;
    this.trainingHits = 0;

    this.clearDecals();
    this.trainingGroup.visible = this.config.mode === 'training';
    if (this.config.mode === 'training') {
      this.resetTrainingTargets();
    }
    this.resetRound(this.config.mode === 'local1v1');
    this.setScreen('playing');
  }

  public resetTrainingTargets(): void {
    for (const t of this.trainingTargets) {
      t.hit = false;
      t.built.reset();
    }
    this.emitHud(true);
  }

  public togglePerspective(): void {
    this.settings.perspective = this.settings.perspective === 'first' ? 'third' : 'first';
    this.emitHud(true);
  }

  private resetRound(withCountdown: boolean): void {
    // Clear active projectiles
    for (const pr of this.projectiles) {
      pr.active = false;
      pr.mesh.visible = false;
      pr.trail.visible = false;
    }

    const maxHp = maxHpForRuleMode(this.config.ruleMode);
    const resetPlayer = (p: PlayerRuntime, spawn: typeof P1_SPAWN) => {
      const loadout = p.id === 1 ? this.config.p1 : this.config.p2;
      const spec = MARKER_SPECS[loadout.marker];
      p.box.x = spawn.pos.x;
      p.box.z = spawn.pos.z;
      p.box.y = groundHeightAt(spawn.pos.x, spawn.pos.z);
      p.box.vx = 0;
      p.box.vy = 0;
      p.box.vz = 0;
      p.box.yaw = spawn.yaw;
      p.box.pitch = 0;
      p.box.crouching = false;
      p.box.grounded = true;
      p.box.eliminated = false;
      p.box.hp = maxHp;
      p.box.maxHp = maxHp;
      p.ammo = spec.magSize;
      p.reserveAmmo = spec.reserveAmmo;
      p.fireMode = spec.defaultFireMode;
      p.reloading = false;
      p.reloadTimer = 0;
      p.fireCooldown = 0;
      p.burstRemaining = 0;
      p.stamina = 1;
      p.hitMarkerAlpha = 0;
      p.hitScreenFlash = 0;
      p.hitFlashTimer = 0;
      p.trauma = 0;
      p.recoilOffset = 0;
      p.recoilPitch = 0;
      p.koProgress = 0;
      p.eyeHeight = PLAYER_EYE_STAND;
      p.rig.clearSplatters();
      this.syncRigFromState(p);
    };

    resetPlayer(this.p1, P1_SPAWN);
    resetPlayer(this.p2, P2_SPAWN);

    this.p1.rig.root.visible = this.config.mode === 'local1v1';
    this.p2.rig.root.visible = true;

    this.roundTimeRemaining = this.config.roundTimeSec;
    this.roundElapsed = 0;
    this.roundWinner = null;
    this.roundEndReason = '';

    if (withCountdown) {
      this.phase = 'countdown';
      this.countdownTimer = 2.0;
      this.lastCountdownBeep = 3;
    } else {
      this.phase = 'active';
      this.countdownTimer = 0;
    }
    this.emitHud(true);
  }

  // --- INPUT READING (STRICT P1 / P2 ISOLATION) ---

  private readGamepadInput(index: number): {
    connected: boolean;
    label: string;
    moveX: number;
    moveZ: number;
    lookX: number;
    lookY: number;
    shoot: boolean;
    aim: boolean;
    jump: boolean;
    sprint: boolean;
    reload: boolean;
    crouch: boolean;
    fireMode: boolean;
  } {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads?.[index] ?? null;
    if (!pad || !pad.connected) {
      return {
        connected: false,
        label: '',
        moveX: 0,
        moveZ: 0,
        lookX: 0,
        lookY: 0,
        shoot: false,
        aim: false,
        jump: false,
        sprint: false,
        reload: false,
        crouch: false,
        fireMode: false,
      };
    }

    const btn = (i: number) => Boolean(pad.buttons[i]?.pressed || (pad.buttons[i]?.value ?? 0) > 0.35);
    return {
      connected: true,
      label: pad.id.slice(0, 26),
      moveX: applyDeadzone(pad.axes[0] ?? 0, 0.16),
      moveZ: applyDeadzone(pad.axes[1] ?? 0, 0.16), // +1 back, -1 forward
      lookX: applyDeadzone(pad.axes[2] ?? 0, 0.14),
      lookY: applyDeadzone(pad.axes[3] ?? 0, 0.14),
      shoot: (pad.buttons[7]?.value ?? 0) > 0.3 || btn(7), // RT
      aim: (pad.buttons[6]?.value ?? 0) > 0.3 || btn(6), // LT
      jump: btn(0), // A
      reload: btn(1), // B
      crouch: btn(5) || btn(2), // RB or X
      fireMode: btn(3), // Y
      sprint: btn(10) || btn(4), // L3 or LB
    };
  }

  private sampleControls(p: PlayerRuntime, dt: number): {
    moveX: number;
    moveZ: number;
    lookDeltaYaw: number;
    lookDeltaPitch: number;
    shootHeld: boolean;
    aimHeld: boolean;
    jumpHeld: boolean;
    sprintHeld: boolean;
    reloadHeld: boolean;
    crouchHeld: boolean;
    fireModeHeld: boolean;
  } {
    const invY = this.settings.invertY ? -1 : 1;
    const gSens = this.settings.gamepadSensitivity * 2.45;
    const mSens = this.settings.mouseSensitivity * 0.0028;

    if (p.id === 1) {
      // PLAYER 1: Gamepad index 0 (primary requested controller!)
      const gp = this.readGamepadInput(0);
      p.gamepadConnected = gp.connected;
      p.gamepadLabel = gp.label;

      if (gp.connected) {
        return {
          moveX: gp.moveX,
          moveZ: gp.moveZ,
          lookDeltaYaw: -gp.lookX * gSens * dt,
          lookDeltaPitch: -gp.lookY * gSens * 0.78 * dt * invY,
          shootHeld: gp.shoot,
          aimHeld: gp.aim,
          jumpHeld: gp.jump,
          sprintHeld: gp.sprint,
          reloadHeld: gp.reload,
          crouchHeld: gp.crouch,
          fireModeHeld: gp.fireMode,
        };
      }

      // Independent Arrow-key backup when no gamepad is plugged in (NEVER steals P2 WASD!)
      const mx = (this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('ArrowLeft') ? 1 : 0);
      const mz = (this.keys.has('ArrowDown') ? 1 : 0) - (this.keys.has('ArrowUp') ? 1 : 0);
      const turnX = (this.keys.has('KeyL') ? 1 : 0) - (this.keys.has('KeyJ') ? 1 : 0);
      const turnY = (this.keys.has('KeyK') ? 1 : 0) - (this.keys.has('KeyI') ? 1 : 0);
      return {
        moveX: mx,
        moveZ: mz,
        lookDeltaYaw: -turnX * 1.9 * dt,
        lookDeltaPitch: -turnY * 1.4 * dt * invY,
        shootHeld: this.keys.has('Enter') || this.keys.has('Numpad0'),
        aimHeld: this.keys.has('Slash'),
        jumpHeld: this.keys.has('ShiftRight'),
        sprintHeld: this.keys.has('Period'),
        reloadHeld: this.keys.has('KeyM'),
        crouchHeld: this.keys.has('ControlRight'),
        fireModeHeld: this.keys.has('KeyU'),
      };
    }

    // PLAYER 2: Either Keyboard+Mouse (default) or Gamepad index 1 (dual gamepad mode)
    if (this.settings.controlScheme === 'dual_gamepad') {
      const gp = this.readGamepadInput(1);
      p.gamepadConnected = gp.connected;
      p.gamepadLabel = gp.label;
      return {
        moveX: gp.moveX,
        moveZ: gp.moveZ,
        lookDeltaYaw: -gp.lookX * gSens * dt,
        lookDeltaPitch: -gp.lookY * gSens * 0.78 * dt * invY,
        shootHeld: gp.shoot,
        aimHeld: gp.aim,
        jumpHeld: gp.jump,
        sprintHeld: gp.sprint,
        reloadHeld: gp.reload,
        crouchHeld: gp.crouch,
        fireModeHeld: gp.fireMode,
      };
    }

    p.gamepadConnected = false;
    p.gamepadLabel = 'Keyboard + Mouse';
    const mx = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
    const mz = (this.keys.has('KeyS') ? 1 : 0) - (this.keys.has('KeyW') ? 1 : 0);
    const dyaw = -this.mouseDeltaX * mSens;
    const dpitch = -this.mouseDeltaY * mSens * invY;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;

    return {
      moveX: mx,
      moveZ: mz,
      lookDeltaYaw: dyaw,
      lookDeltaPitch: dpitch,
      shootHeld: this.mouseButtons.has(0) || this.keys.has('KeyF'),
      aimHeld: this.mouseButtons.has(2),
      jumpHeld: this.keys.has('Space'),
      sprintHeld: this.keys.has('ShiftLeft'),
      reloadHeld: this.keys.has('KeyR'),
      crouchHeld: this.keys.has('KeyC'),
      fireModeHeld: this.keys.has('KeyQ'),
    };
  }

  private fireMarker(p: PlayerRuntime): void {
    const loadout = p.id === 1 ? this.config.p1 : this.config.p2;
    const spec = MARKER_SPECS[loadout.marker];
    if (p.ammo <= 0 || p.reloading) {
      if (p.ammo <= 0 && p.reserveAmmo > 0 && !p.reloading) {
        this.startReload(p);
      }
      return;
    }

    p.ammo -= 1;
    p.shotsFired += 1;
    p.fireCooldown = 1 / spec.fireRateRps;
    p.recoilOffset = Math.min(0.11, p.recoilOffset + 0.045);
    p.recoilPitch += spec.recoilKick * (p.aiming ? 0.55 : 1.0);
    p.boltKick = 1.0;
    p.trauma = Math.min(1, p.trauma + 0.14);

    // Compute world muzzle position & aim direction from player's camera
    const eyeY = p.box.y + p.eyeHeight;
    _vA.set(p.box.x, eyeY, p.box.z);
    _vForward.set(0, 0, -1).applyEuler(new THREE.Euler(p.box.pitch, p.box.yaw, 0, 'YXZ')).normalize();
    _vRight.set(1, 0, 0).applyEuler(new THREE.Euler(0, p.box.yaw, 0, 'YXZ'));

    // Slight right-hand offset matching 1st-person barrel tip
    _vB.copy(_vA).addScaledVector(_vRight, 0.14).addScaledVector(_vUp, -0.07).addScaledVector(_vForward, 0.55);

    // Apply physical firing spread (tighter when ADS!)
    const spread = (p.aiming ? spec.adsSpreadRad : spec.spreadRad) * (p.sprinting ? 1.55 : p.box.crouching ? 0.72 : 1.0);
    const sx = (Math.random() - 0.5) * 2 * spread;
    const sy = (Math.random() - 0.5) * 2 * spread;
    _vC.copy(_vForward).addScaledVector(_vRight, sx).addScaledVector(_vUp, sy).normalize();

    const slot = this.projectiles.find((pr) => !pr.active);
    if (slot) {
      const colorHex = p.id === 1 ? PAINT_COLORS.p1 : PAINT_COLORS.p2;
      slot.active = true;
      slot.owner = p.id;
      slot.x = _vB.x;
      slot.y = _vB.y;
      slot.z = _vB.z;
      slot.vx = _vC.x * spec.muzzleVelocity;
      slot.vy = _vC.y * spec.muzzleVelocity + 0.45; // tiny upward hop like real paintball backspin
      slot.vz = _vC.z * spec.muzzleVelocity;
      slot.gravityScale = spec.gravityScale;
      slot.life = 2.6;
      slot.damage = spec.damage;

      (slot.mesh.material as THREE.MeshStandardMaterial).color.setHex(colorHex);
      (slot.mesh.material as THREE.MeshStandardMaterial).emissive.setHex(colorHex);
      (slot.trail.material as THREE.MeshBasicMaterial).color.setHex(colorHex);
      slot.mesh.position.set(slot.x, slot.y, slot.z);
      slot.mesh.visible = true;
      slot.trail.visible = true;
    }

    const pan = this.config.mode === 'training' ? 0 : p.id === 1 ? -0.45 : 0.45;
    this.audio.playShot(loadout.marker, pan);

    if (p.ammo === 0 && p.reserveAmmo > 0) {
      this.startReload(p);
    }
  }

  private startReload(p: PlayerRuntime): void {
    if (p.reloading || p.reserveAmmo <= 0) return;
    const loadout = p.id === 1 ? this.config.p1 : this.config.p2;
    const spec = MARKER_SPECS[loadout.marker];
    if (p.ammo >= spec.magSize) return;
    p.reloading = true;
    p.reloadTimer = spec.reloadSec;
    p.burstRemaining = 0;
    this.audio.playReload(this.config.mode === 'training' ? 0 : p.id === 1 ? -0.45 : 0.45);
  }

  private updatePlayer(p: PlayerRuntime, dt: number): void {
    const loadout = p.id === 1 ? this.config.p1 : this.config.p2;
    const spec = MARKER_SPECS[loadout.marker];
    const allowInput =
      this.screen === 'playing' &&
      !p.box.eliminated &&
      (this.phase === 'active' || (this.phase === 'countdown' && false));

    // Visual decays tick even during round_over/countdown
    p.hitMarkerAlpha = Math.max(0, p.hitMarkerAlpha - dt * 3.0);
    p.hitScreenFlash = Math.max(0, p.hitScreenFlash - dt * 2.2);
    p.hitFlashTimer = Math.max(0, p.hitFlashTimer - dt);
    p.trauma = Math.max(0, p.trauma - dt * 2.4);
    p.recoilOffset = THREE.MathUtils.damp(p.recoilOffset, 0, 14, dt);
    p.recoilPitch = THREE.MathUtils.damp(p.recoilPitch, 0, 12, dt);
    p.boltKick = Math.max(0, p.boltKick - dt * 16);

    if (p.box.eliminated) {
      p.koProgress = Math.min(1, p.koProgress + dt * 3.2);
      this.syncRigFromState(p);
      this.updateCameraRig(p, dt);
      return;
    }

    const input = this.sampleControls(p, dt);

    if (allowInput) {
      p.box.yaw += input.lookDeltaYaw;
      p.box.pitch = Math.max(-1.28, Math.min(1.28, p.box.pitch + input.lookDeltaPitch));
      p.swayX = THREE.MathUtils.damp(p.swayX, Math.max(-0.045, Math.min(0.045, -input.lookDeltaYaw * 1.4)), 10, dt);
      p.swayY = THREE.MathUtils.damp(p.swayY, Math.max(-0.035, Math.min(0.035, input.lookDeltaPitch * 1.2)), 10, dt);

      // Fire mode cycling (edge-triggered Y / Q)
      if (input.fireModeHeld && !p.prevFireModePressed) {
        const modes = spec.supportedFireModes;
        if (modes.length > 1) {
          const idx = modes.indexOf(p.fireMode);
          p.fireMode = modes[(idx + 1) % modes.length];
        }
      }
      p.prevFireModePressed = input.fireModeHeld;

      // Crouch & ADS
      p.box.crouching = input.crouchHeld;
      p.aiming = input.aimHeld && !p.reloading;
      const moveLen = Math.hypot(input.moveX, input.moveZ);
      p.sprinting =
        input.sprintHeld && moveLen > 0.2 && !p.box.crouching && !p.aiming && p.stamina > 0.08;

      if (p.sprinting) {
        p.stamina = Math.max(0, p.stamina - dt * 0.26);
      } else {
        p.stamina = Math.min(1, p.stamina + dt * 0.22);
      }

      let speed = p.box.crouching ? CROUCH_SPEED : p.sprinting ? SPRINT_SPEED : WALK_SPEED;
      if (p.aiming) speed *= ADS_SPEED_MULT;

      const sinY = Math.sin(p.box.yaw);
      const cosY = Math.cos(p.box.yaw);
      const wishX = input.moveX * cosY + input.moveZ * sinY;
      const wishZ = -input.moveX * sinY + input.moveZ * cosY;
      const wishLen = Math.hypot(wishX, wishZ) || 1;
      const scale = moveLen > 1 ? 1 / wishLen : 1;

      const targetVx = wishX * scale * speed;
      const targetVz = wishZ * scale * speed;
      const accel = p.box.grounded ? 15 : 4.5;
      p.box.vx = THREE.MathUtils.damp(p.box.vx, targetVx, accel, dt);
      p.box.vz = THREE.MathUtils.damp(p.box.vz, targetVz, accel, dt);

      // Jump buffering & coyote time
      if (input.jumpHeld && !p.prevJumpPressed) {
        p.jumpBufferTimer = 0.12;
      }
      p.prevJumpPressed = input.jumpHeld;
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
      if (p.box.grounded) p.coyoteTimer = 0.1;
      else p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);

      if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0 && !p.box.crouching) {
        p.box.vy = JUMP_SPEED;
        p.box.grounded = false;
        p.coyoteTimer = 0;
        p.jumpBufferTimer = 0;
      }

      // Reload edge trigger
      if (input.reloadHeld && !p.prevReloadPressed) {
        this.startReload(p);
      }
      p.prevReloadPressed = input.reloadHeld;

      // Update reload progress
      if (p.reloading) {
        p.reloadTimer -= dt;
        if (p.reloadTimer <= 0) {
          const needed = spec.magSize - p.ammo;
          const load = Math.min(needed, p.reserveAmmo);
          p.ammo += load;
          p.reserveAmmo -= load;
          p.reloading = false;
          p.reloadTimer = 0;
        }
      }

      // Firing logic (semi / burst / full-auto)
      p.fireCooldown = Math.max(0, p.fireCooldown - dt);
      if (p.burstRemaining > 0) {
        p.burstTimer -= dt;
        if (p.burstTimer <= 0) {
          this.fireMarker(p);
          p.burstRemaining -= 1;
          p.burstTimer = 0.075;
        }
      } else if (input.shootHeld && p.fireCooldown <= 0 && !p.reloading) {
        if (p.fireMode === 'auto') {
          this.fireMarker(p);
        } else if (p.fireMode === 'burst' && !p.prevTriggerHeld) {
          this.fireMarker(p);
          p.burstRemaining = 2;
          p.burstTimer = 0.075;
        } else if (p.fireMode === 'semi' && !p.prevTriggerHeld) {
          this.fireMarker(p);
        }
      }
      p.prevTriggerHeld = input.shootHeld;
    } else {
      p.box.vx = THREE.MathUtils.damp(p.box.vx, 0, 10, dt);
      p.box.vz = THREE.MathUtils.damp(p.box.vz, 0, 10, dt);
      p.sprinting = false;
      p.aiming = false;
      p.prevTriggerHeld = false;
    }

    // Physics integration + collisions
    p.box.vy -= GRAVITY * dt;
    p.box.x += p.box.vx * dt;
    p.box.z += p.box.vz * dt;
    p.box.y += p.box.vy * dt;

    const { supportY, surface } = resolvePlayerCollisions(p.box, BOX_OBSTACLES, CYLINDER_OBSTACLES);
    p.currentSurface = surface;

    if (p.box.y <= supportY) {
      p.box.y = supportY;
      p.box.vy = 0;
      p.box.grounded = true;
    } else if (p.box.y - supportY > 0.08) {
      p.box.grounded = false;
    }

    // Distance-synced walk bob & footsteps
    const horizSpeed = Math.hypot(p.box.vx, p.box.vz);
    if (p.box.grounded && horizSpeed > 0.45 && allowInput) {
      p.walkCycle += horizSpeed * dt * 1.95;
      p.footstepDist += horizSpeed * dt;
      const stepDist = p.sprinting ? 1.8 : 2.15;
      if (p.footstepDist >= stepDist) {
        p.footstepDist = 0;
        this.audio.playFootstep(
          p.currentSurface,
          this.config.mode === 'training' ? 0 : p.id === 1 ? -0.4 : 0.4,
          p.sprinting,
        );
      }
    }

    const targetEye = p.box.crouching ? PLAYER_EYE_CROUCH : PLAYER_EYE_STAND;
    p.eyeHeight = THREE.MathUtils.damp(p.eyeHeight, targetEye, 14, dt);
    p.adsBlend = THREE.MathUtils.damp(p.adsBlend, p.aiming ? 1 : 0, 16, dt);

    const bobAmp = p.box.grounded && horizSpeed > 0.4 ? Math.min(1, horizSpeed / 5) * (p.aiming ? 0.004 : p.sprinting ? 0.022 : 0.012) : 0;
    p.smoothedBobX = THREE.MathUtils.damp(p.smoothedBobX, Math.cos(p.walkCycle * 0.5) * bobAmp, 12, dt);
    p.smoothedBobY = THREE.MathUtils.damp(p.smoothedBobY, Math.abs(Math.sin(p.walkCycle)) * bobAmp * 1.35, 12, dt);

    this.syncRigFromState(p);
    this.updateCameraRig(p, dt);
  }

  private syncRigFromState(p: PlayerRuntime): void {
    const r = p.rig;
    r.root.position.set(p.box.x, p.box.y, p.box.z);
    r.root.rotation.y = p.box.yaw;

    // Ground contact shadow height
    r.contactShadow.position.y = 0.022;

    // Hit flash feedback
    const flash = p.hitFlashTimer > 0 ? 0.85 : 0;
    for (const m of r.materialsToFlash) {
      m.emissive.setHex(p.id === 1 ? 0x6ea8ff : 0xff7b72);
      m.emissiveIntensity = flash;
    }

    // Crouch / KO pose
    if (p.box.eliminated) {
      r.bodyPivot.rotation.x = p.koProgress * 1.42;
      r.bodyPivot.position.y = -p.koProgress * 0.28;
      return;
    }
    r.bodyPivot.rotation.x = p.box.crouching ? -0.18 : 0;
    r.bodyPivot.position.y = p.box.crouching ? -0.34 : 0;

    // Walk/sprint leg & arm swing
    const spd = Math.hypot(p.box.vx, p.box.vz);
    const swing = p.box.grounded && spd > 0.35 ? Math.sin(p.walkCycle) * Math.min(0.65, spd * 0.1) : 0;
    r.leftLeg.rotation.x = swing;
    r.rightLeg.rotation.x = -swing;
    r.headGroup.rotation.x = p.box.pitch * 0.65;
    r.markerHolder.rotation.x = p.box.pitch * 0.72;
    r.leftArm.rotation.x = 0.42 - swing * 0.18;
    r.rightArm.rotation.x = 0.56 + p.box.pitch * 0.55;
  }

  private updateCameraRig(p: PlayerRuntime, dt: number): void {
    const loadout = p.id === 1 ? this.config.p1 : this.config.p2;
    const spec = MARKER_SPECS[loadout.marker];
    const shake = p.trauma * p.trauma * 0.065;
    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake;

    const targetFov =
      this.settings.fov - p.adsBlend * (loadout.marker === 'precision' ? 24 : 11) + (p.sprinting ? 6 : 0);
    if (Math.abs(p.camera.fov - targetFov) > 0.05) {
      p.camera.fov = THREE.MathUtils.damp(p.camera.fov, targetFov, 14, dt);
      p.camera.updateProjectionMatrix();
    }

    const eyeY = p.box.y + p.eyeHeight + (p.box.eliminated ? -p.koProgress * 1.15 : 0);
    const eyePos = { x: p.box.x, y: eyeY, z: p.box.z };

    if (this.settings.perspective === 'third' || p.box.eliminated) {
      const dist = p.box.eliminated ? 3.8 : 3.2;
      const forward = _vForward
        .set(0, 0, -1)
        .applyEuler(new THREE.Euler(p.box.pitch * 0.55, p.box.yaw, 0, 'YXZ'));
      const right = _vRight.set(1, 0, 0).applyEuler(new THREE.Euler(0, p.box.yaw, 0, 'YXZ'));
      const desired = {
        x: eyePos.x - forward.x * dist + right.x * 0.55,
        y: eyePos.y + 0.58 - forward.y * dist * 0.45,
        z: eyePos.z - forward.z * dist + right.z * 0.55,
      };
      const safe = pullBackCamera(eyePos, desired, BOX_OBSTACLES, CYLINDER_OBSTACLES);
      p.camera.position.set(safe.x, Math.max(groundHeightAt(safe.x, safe.z) + 0.28, safe.y), safe.z);
      p.camera.lookAt(eyePos.x + forward.x * 12, eyePos.y + forward.y * 10, eyePos.z + forward.z * 12);
    } else {
      p.camera.position.set(eyePos.x + p.smoothedBobX, eyePos.y + p.smoothedBobY, eyePos.z);
      p.camera.rotation.order = 'YXZ';
      p.camera.rotation.y = p.box.yaw + sx;
      p.camera.rotation.x = p.box.pitch + p.recoilPitch + sy;
      p.camera.rotation.z = p.smoothedBobX * -0.35;
    }

    // First-person viewmodel marker animation (sway, bob, ADS alignment, recoil, reload dip)
    const vm = p.vmBuilt;
    const reloadT = p.reloading ? Math.sin((1 - p.reloadTimer / spec.reloadSec) * Math.PI) : 0;
    const hipX = 0.138;
    const hipY = -0.118;
    const hipZ = -0.22;
    const adsX = 0.0;
    const adsY = -0.078;
    const adsZ = -0.19;

    vm.root.position.set(
      THREE.MathUtils.lerp(hipX, adsX, p.adsBlend) + p.smoothedBobX * 0.7 + p.swayX * 0.55,
      THREE.MathUtils.lerp(hipY, adsY, p.adsBlend) - p.smoothedBobY * 0.6 + p.swayY * 0.55 - reloadT * 0.09,
      THREE.MathUtils.lerp(hipZ, adsZ, p.adsBlend) + p.recoilOffset * 0.55,
    );
    vm.root.rotation.set(
      p.recoilPitch * 2.1 - reloadT * 0.48 + (p.sprinting ? -0.16 : 0),
      p.swayX * 1.2 + (p.sprinting ? 0.30 : 0),
      (p.sprinting ? 0.20 : 0) - reloadT * 0.34,
    );
    vm.boltMesh.position.z = 0.04 + p.boltKick * 0.055;
    vm.triggerMesh.rotation.x = 0.18 + (p.prevTriggerHeld ? 0.42 : 0);
  }

  private updateProjectiles(dt: number): void {
    const prev = { x: 0, y: 0, z: 0 };
    const next = { x: 0, y: 0, z: 0 };

    for (let i = 0; i < this.projectiles.length; i++) {
      const pr = this.projectiles[i];
      if (!pr.active) continue;

      pr.life -= dt;
      if (pr.life <= 0) {
        pr.active = false;
        pr.mesh.visible = false;
        pr.trail.visible = false;
        continue;
      }

      prev.x = pr.x;
      prev.y = pr.y;
      prev.z = pr.z;

      const stepped = stepBallistics(pr, pr.gravityScale, dt);
      next.x = stepped.x;
      next.y = stepped.y;
      next.z = stepped.z;

      // 1. Check solid environment obstacles & terrain first
      const envHit = sweepEnvironment(prev, next, BOX_OBSTACLES, CYLINDER_OBSTACLES);
      let hitT = envHit ? envHit.t : 2;

      // 2. Check opponent player hitbox (head/torso/arms/legs)
      let hitPlayer: PlayerRuntime | null = null;
      let hitZone: HitZone = 'torso';
      let hitPoint = envHit?.point ?? next;
      let hitNormal = envHit?.normal ?? { x: 0, y: 1, z: 0 };

      if (this.config.mode === 'local1v1' && this.phase === 'active') {
        const target = pr.owner === 1 ? this.p2 : this.p1;
        if (!target.box.eliminated) {
          const ph = intersectSegmentPlayerHitboxes(prev, next, target.box, target.box.crouching);
          if (ph && ph.t < hitT) {
            hitT = ph.t;
            hitPlayer = target;
            hitZone = ph.zone;
            hitPoint = ph.point;
            hitNormal = ph.normal;
          }
        }
      }

      // 3. Check training targets
      let hitTarget: TrainingTargetRuntime | null = null;
      if (this.config.mode === 'training') {
        for (const tr of this.trainingTargets) {
          const ph = intersectSegmentPlayerHitboxes(prev, next, tr, false);
          if (ph && ph.t < hitT) {
            hitT = ph.t;
            hitTarget = tr;
            hitPoint = ph.point;
            hitNormal = ph.normal;
          }
        }
      }

      if (hitPlayer) {
        const shooter = pr.owner === 1 ? this.p1 : this.p2;
        shooter.shotsHit += 1;
        shooter.hitMarkerAlpha = 1.0;
        shooter.lastHitZone = hitZone;
        hitPlayer.hitFlashTimer = 0.08;
        hitPlayer.hitScreenFlash = 1.0;
        hitPlayer.trauma = Math.min(1, hitPlayer.trauma + 0.55);

        _vA.set(hitPoint.x, hitPoint.y, hitPoint.z);
        _vB.set(hitNormal.x, hitNormal.y, hitNormal.z);
        this.spawnPaintBurst(_vA, _vB, pr.owner, 22);

        // Attach paint mark onto target rig!
        const localHit = _vC.set(
          hitPoint.x - hitPlayer.box.x,
          Math.max(0.25, Math.min(1.68, hitPoint.y - hitPlayer.box.y)),
          hitPoint.z - hitPlayer.box.z,
        );
        localHit.applyAxisAngle(_vUp, -hitPlayer.box.yaw);
        hitPlayer.rig.addSplatter(localHit, pr.owner);

        this.audio.playImpact('player', hitPlayer.id === 1 ? -0.35 : 0.35, 1.15);

        const res = applyHitDamage(hitPlayer.box.hp, pr.damage, this.config.ruleMode);
        hitPlayer.box.hp = res.newHp;
        if (res.eliminated) {
          hitPlayer.box.eliminated = true;
          this.hitstopTimer = 0.06;
          this.audio.playElimination();
          this.finishRound(pr.owner, `${hitZone.toUpperCase()} ELIMINATION`);
        } else {
          this.emitHud(true);
        }

        pr.active = false;
        pr.mesh.visible = false;
        pr.trail.visible = false;
        continue;
      }

      if (hitTarget) {
        const shooter = pr.owner === 1 ? this.p1 : this.p2;
        shooter.shotsHit += 1;
        shooter.hitMarkerAlpha = 1.0;
        if (!hitTarget.hit) {
          hitTarget.hit = true;
          hitTarget.built.hitFlash();
          this.trainingHits += 1;
        }
        _vA.set(hitPoint.x, hitPoint.y, hitPoint.z);
        _vB.set(hitNormal.x, hitNormal.y, hitNormal.z);
        this.spawnPaintBurst(_vA, _vB, pr.owner, 14);
        this.audio.playImpact('wood', 0, 1.0);

        pr.active = false;
        pr.mesh.visible = false;
        pr.trail.visible = false;
        this.emitHud(true);
        continue;
      }

      if (envHit) {
        _vA.set(envHit.point.x, envHit.point.y, envHit.point.z);
        _vB.set(envHit.normal.x, envHit.normal.y, envHit.normal.z);
        this.spawnDecal(_vA, _vB, pr.owner, envHit.surface === 'grass' ? 0.56 : 0.44);
        this.spawnPaintBurst(_vA, _vB, pr.owner, envHit.surface === 'metal' ? 14 : 11);
        this.audio.playImpact(envHit.surface, 0, 0.72);

        pr.active = false;
        pr.mesh.visible = false;
        pr.trail.visible = false;
        continue;
      }

      // Advance free-flight projectile & orient readable paint trail tail
      pr.x = stepped.x;
      pr.y = stepped.y;
      pr.z = stepped.z;
      pr.vx = stepped.vx;
      pr.vy = stepped.vy;
      pr.vz = stepped.vz;

      pr.mesh.position.set(pr.x, pr.y, pr.z);
      pr.trail.position.set(pr.x - pr.vx * 0.005, pr.y - pr.vy * 0.005, pr.z - pr.vz * 0.005);
      _vA.set(pr.x + pr.vx, pr.y + pr.vy, pr.z + pr.vz);
      pr.trail.lookAt(_vA);
    }
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      dirty = true;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleInstanced.setMatrixAt(i, _mat4);
        continue;
      }
      pt.vy -= 14.5 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.z += pt.vz * dt;
      const gy = groundHeightAt(pt.x, pt.z);
      if (pt.y < gy + 0.02) {
        pt.y = gy + 0.02;
        pt.vy *= -0.18;
        pt.vx *= 0.4;
        pt.vz *= 0.4;
      }
      const f = pt.life / pt.maxLife;
      const sc = pt.scale * Math.min(1, f * 2.2);
      _quat.identity();
      _vA.set(pt.x, pt.y, pt.z);
      _vB.set(sc, sc, sc);
      _mat4.compose(_vA, _quat, _vB);
      this.particleInstanced.setMatrixAt(i, _mat4);
      this.particleInstanced.setColorAt(i, pt.color);
    }
    if (dirty) {
      this.particleInstanced.instanceMatrix.needsUpdate = true;
      if (this.particleInstanced.instanceColor) this.particleInstanced.instanceColor.needsUpdate = true;
    }
  }

  private finishRound(winner: PlayerId | 0, reason: string): void {
    if (this.phase === 'round_over' || this.phase === 'match_over') return;
    this.phase = 'round_over';
    this.roundWinner = winner;
    this.roundEndReason = reason;
    this.roundOverTimer = 2.6;

    if (winner === 1) this.p1.roundsWon += 1;
    if (winner === 2) this.p2.roundsWon += 1;

    this.roundHistory.push({
      round: this.roundNumber,
      winner,
      durationSec: Math.round(this.roundElapsed),
      hitZone: winner === 1 ? this.p1.lastHitZone : winner === 2 ? this.p2.lastHitZone : undefined,
    });

    const matchWin = checkMatchWinner(this.p1.roundsWon, this.p2.roundsWon, this.config.format);
    if (matchWin !== null) {
      this.matchWinner = matchWin;
    }
    this.emitHud(true);
  }

  private updateMatchFlow(dt: number): void {
    if (this.screen !== 'playing' || this.config.mode !== 'local1v1') return;

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      const sec = Math.ceil(this.countdownTimer);
      if (sec < this.lastCountdownBeep && sec >= 1) {
        this.lastCountdownBeep = sec;
        this.audio.playCountdownBeep(false);
        this.emitHud(true);
      }
      if (this.countdownTimer <= 0) {
        this.phase = 'active';
        this.audio.playCountdownBeep(true);
        this.emitHud(true);
      }
    } else if (this.phase === 'active') {
      this.roundElapsed += dt;
      this.roundTimeRemaining -= dt;
      if (this.roundTimeRemaining <= 0) {
        this.roundTimeRemaining = 0;
        const winner: PlayerId | 0 =
          this.p1.box.hp > this.p2.box.hp ? 1 : this.p2.box.hp > this.p1.box.hp ? 2 : 0;
        this.finishRound(winner, 'TIME EXPIRED');
      }
    } else if (this.phase === 'round_over') {
      this.roundOverTimer -= dt;
      if (this.roundOverTimer <= 0) {
        if (this.matchWinner !== null) {
          this.phase = 'match_over';
          this.setScreen('result');
        } else {
          this.roundNumber += 1;
          this.resetRound(true);
        }
      }
    }
  }

  private updateAtmosphere(dt: number): void {
    this.simTime += dt;
    for (let i = 0; i < this.swayTrees.length; i++) {
      const tr = this.swayTrees[i];
      tr.group.rotation.z = Math.sin(this.simTime * 0.9 + tr.phase) * tr.amp;
      tr.group.rotation.x = Math.cos(this.simTime * 0.65 + tr.phase) * tr.amp * 0.7;
    }
    if (this.forestMotes) {
      this.forestMotes.rotation.y = this.simTime * 0.014;
      this.forestMotes.position.y = Math.sin(this.simTime * 0.35) * 0.25;
    }
    if (this.sunbeamMat) {
      this.sunbeamMat.uniforms.uTime.value = this.simTime;
    }
    // Gentle breeze rippling every cloth pennant flag
    for (let f = 0; f < this.pennantFlags.length; f++) {
      const flag = this.pennantFlags[f];
      const pos = flag.cloth.geometry.attributes.position as THREE.BufferAttribute;
      const base = flag.basePositions;
      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3];
        const wave = Math.sin(this.simTime * 4.2 - bx * 5.6 + flag.phase) * bx * 0.14;
        const flutter = Math.sin(this.simTime * 8.5 - bx * 9.0 + flag.phase) * bx * 0.04;
        pos.setZ(i, wave + flutter);
      }
      pos.needsUpdate = true;
    }
    // Soft lateral drift for perimeter forest mist layers
    for (let m = 0; m < this.mistCards.length; m++) {
      const mc = this.mistCards[m];
      mc.mesh.position.x = mc.baseX + Math.sin(this.simTime * mc.speed + mc.phase) * mc.amp;
    }
  }

  private renderScene(): void {
    const r = this.renderer;
    const w = this.width;
    const h = this.height;

    r.setScissorTest(false);
    r.clear();

    // Title / Setup / Result / Exited: Live sweeping Woodland Combat Field camera tour!
    if (this.screen === 'title' || this.screen === 'setup' || this.screen === 'result' || this.screen === 'exited') {
      const t = this.simTime * 0.14;
      const radius = 21.5;
      this.titleCamera.position.set(
        Math.sin(t) * radius,
        6.8 + Math.sin(t * 1.4) * 1.2,
        Math.cos(t) * radius * 0.85,
      );
      this.titleCamera.lookAt(0, 1.5, 0);
      this.p1.rig.root.visible = true;
      this.p2.rig.root.visible = true;
      this.p1.vmBuilt.root.visible = false;
      this.p2.vmBuilt.root.visible = false;
      r.setViewport(0, 0, w, h);
      r.render(this.scene, this.titleCamera);
      return;
    }

    // SOLO TRAINING MODE: Full-viewport view driven by Player 2 (KB+M) or P1 (Gamepad)
    if (this.config.mode === 'training') {
      const activeP = this.settings.controlScheme === 'dual_gamepad' ? this.p1 : this.p2;
      const otherP = activeP === this.p1 ? this.p2 : this.p1;
      const showSelf = this.settings.perspective === 'third';
      activeP.rig.root.visible = showSelf;
      otherP.rig.root.visible = false;
      activeP.vmBuilt.root.visible = !showSelf;
      otherP.vmBuilt.root.visible = false;
      activeP.camera.aspect = w / h;
      activeP.camera.updateProjectionMatrix();
      r.setViewport(0, 0, w, h);
      r.render(this.scene, activeP.camera);
      return;
    }

    // TRUE VERTICAL SPLIT-SCREEN (Left half = P1 Blue / Right half = P2 Red)
    const halfW = Math.floor(w / 2);
    const rightW = w - halfW;
    r.setScissorTest(true);

    const renderViewport = (p: PlayerRuntime, other: PlayerRuntime, vx: number, vw: number) => {
      // Hide own body mesh in 1st person so camera never clips mask; keep opponent visible!
      const showSelf = this.settings.perspective === 'third' || p.box.eliminated;
      p.rig.root.visible = showSelf;
      other.rig.root.visible = true;
      p.vmBuilt.root.visible = !showSelf;
      other.vmBuilt.root.visible = false;

      p.camera.aspect = vw / h;
      p.camera.updateProjectionMatrix();

      r.setViewport(vx, 0, vw, h);
      r.setScissor(vx, 0, vw, h);
      r.render(this.scene, p.camera);
    };

    renderViewport(this.p1, this.p2, 0, halfW);
    renderViewport(this.p2, this.p1, halfW, rightW);
    r.setScissorTest(false);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.max(0.001, (now - this.lastFrameMs) / 1000);
    this.lastFrameMs = now;
    const dt = Math.min(rawDt, 0.05);

    if (this.screen !== 'paused') {
      this.updateAtmosphere(dt);

      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else if (this.screen === 'playing') {
        this.updateMatchFlow(dt);
        if (this.config.mode === 'training') {
          const solo = this.settings.controlScheme === 'dual_gamepad' ? this.p1 : this.p2;
          this.updatePlayer(solo, dt);
        } else {
          this.updatePlayer(this.p1, dt);
          this.updatePlayer(this.p2, dt);
        }
        this.updateProjectiles(dt);
        this.updateParticles(dt);
      } else {
        this.updateParticles(dt);
      }
    }

    this.renderScene();

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.095) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private playerHud(p: PlayerRuntime): PlayerHudState {
    const loadout = p.id === 1 ? this.config.p1 : this.config.p2;
    const spec = MARKER_SPECS[loadout.marker];
    return {
      id: p.id,
      name: loadout.name,
      marker: loadout.marker,
      markerName: spec.name,
      fireMode: p.fireMode,
      ammo: p.ammo,
      magSize: spec.magSize,
      reserveAmmo: p.reserveAmmo,
      hp: p.box.hp,
      maxHp: p.box.maxHp,
      reloading: p.reloading,
      reloadProgress: p.reloading ? 1 - p.reloadTimer / spec.reloadSec : 0,
      crouching: p.box.crouching,
      sprinting: p.sprinting,
      aiming: p.aiming,
      eliminated: p.box.eliminated,
      roundsWon: p.roundsWon,
      shotsFired: p.shotsFired,
      shotsHit: p.shotsHit,
      lastHitZone: p.lastHitZone,
      hitMarkerAlpha: p.hitMarkerAlpha,
      hitScreenFlash: p.hitScreenFlash,
      perspective: this.settings.perspective,
      gamepadConnected: p.gamepadConnected,
      gamepadLabel: p.gamepadLabel,
      stamina: p.stamina,
    };
  }

  private emitHud(_immediate: boolean): void {
    const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter((g) => g?.connected).length : 0;
    this.onHudUpdate({
      screen: this.screen,
      mode: this.config.mode,
      ruleMode: this.config.ruleMode,
      format: this.config.format,
      phase: this.phase,
      roundNumber: this.roundNumber,
      roundsToWin: roundsToWinForFormat(this.config.format),
      countdownSec: Math.ceil(Math.max(0, this.countdownTimer)),
      roundTimeRemaining: this.roundTimeRemaining,
      roundWinner: this.roundWinner,
      roundEndReason: this.roundEndReason,
      matchWinner: this.matchWinner,
      roundHistory: [...this.roundHistory],
      trainingHits: this.trainingHits,
      trainingTargetsRemaining: this.trainingTargets.filter((t) => !t.hit).length,
      trainingTotalTargets: this.trainingTargets.length,
      pointerLocked: this.pointerLocked,
      gamepadsDetected: pads,
      p1: this.playerHud(this.p1),
      p2: this.playerHud(this.p2),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    window.removeEventListener('gamepadconnected', this.onGamepadChange);
    window.removeEventListener('gamepaddisconnected', this.onGamepadChange);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();

    this.clearDecals();
    this.decalGeo.dispose();
    this.sunbeamMat?.dispose();
    this.mats.dispose();
    this.textures.dispose();
    this.audio.dispose();
    this.renderer.dispose();
  }
}
