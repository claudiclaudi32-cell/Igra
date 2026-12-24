import * as THREE from 'three';
import { TextureBundle } from './textures';
import {
  BoxObstacle,
  CylinderObstacle,
  MarkerId,
  OUTFIT_PRESETS,
  OutfitVariant,
  PAINT_COLORS,
  PlayerId,
} from './types';

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

/**
 * Shared PBR material library tuned for crisp outdoor sunlit realism.
 */
export interface MaterialLibrary {
  ground: THREE.MeshStandardMaterial;
  dirtPath: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  sandbag: THREE.MeshStandardMaterial;
  tire: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  leaf: THREE.MeshStandardMaterial;
  pine: THREE.MeshStandardMaterial;
  rock: THREE.MeshStandardMaterial;
  steelDark: THREE.MeshStandardMaterial;
  steelBrushed: THREE.MeshStandardMaterial;
  metalBlue: THREE.MeshStandardMaterial;
  metalRed: THREE.MeshStandardMaterial;
  maskVisor: THREE.MeshPhysicalMaterial;
  netting: THREE.MeshStandardMaterial;
  barrelHazard: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  containerMat: (tint: number) => THREE.MeshStandardMaterial;
  barrelMat: (tint: number) => THREE.MeshStandardMaterial;
  applyPhotoMap: (kind: 'ground' | 'wood' | 'container', tex: THREE.Texture) => void;
  dispose: () => void;
}

export function createMaterialLibrary(textures: TextureBundle, isSoftwareGl: boolean): MaterialLibrary {
  const all: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    all.push(m);
    return m;
  };

  const ground = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.groundColor,
      bumpMap: textures.groundBump,
      bumpScale: 0.06,
      roughnessMap: textures.groundRoughness,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const dirtPath = reg(
    new THREE.MeshStandardMaterial({
      color: 0x7b6a52,
      bumpMap: textures.groundBump,
      bumpScale: 0.04,
      roughness: 0.92,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const wood = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.woodColor,
      bumpMap: textures.woodBump,
      bumpScale: 0.045,
      roughnessMap: textures.woodRoughness,
      roughness: 0.86,
      metalness: 0.0,
    }),
  );

  const woodDark = reg(
    new THREE.MeshStandardMaterial({
      color: 0x5c4734,
      bumpMap: textures.woodBump,
      bumpScale: 0.035,
      roughness: 0.9,
      metalness: 0.0,
    }),
  );

  const sandbag = reg(
    new THREE.MeshStandardMaterial({
      color: 0xa6987e,
      map: textures.sandbagColor,
      bumpMap: textures.sandbagBump,
      bumpScale: 0.068,
      roughness: 0.96,
      metalness: 0.0,
    }),
  );

  const tire = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.tireColor,
      bumpMap: textures.tireBump,
      bumpScale: 0.05,
      roughness: 0.88,
      metalness: 0.04,
    }),
  );

  const bark = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.barkColor,
      bumpMap: textures.barkBump,
      bumpScale: 0.07,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );

  const leaf = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.leafCluster,
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.0,
    }),
  );

  const pine = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.pineBough,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 0.78,
      metalness: 0.0,
    }),
  );

  const rock = reg(
    new THREE.MeshStandardMaterial({
      color: 0x6f6e68,
      bumpMap: textures.groundBump,
      bumpScale: 0.07,
      roughness: 0.9,
      metalness: 0.04,
    }),
  );

  const steelDark = reg(
    new THREE.MeshStandardMaterial({
      color: 0x202326,
      roughness: 0.38,
      metalness: 0.82,
    }),
  );

  const steelBrushed = reg(
    new THREE.MeshStandardMaterial({
      color: 0x8d959e,
      roughness: 0.26,
      metalness: 0.9,
    }),
  );

  const metalBlue = reg(
    new THREE.MeshStandardMaterial({
      color: 0x1d6de0,
      roughness: 0.28,
      metalness: 0.78,
    }),
  );

  const metalRed = reg(
    new THREE.MeshStandardMaterial({
      color: 0xd9352b,
      roughness: 0.28,
      metalness: 0.78,
    }),
  );

  const maskVisor = reg(
    new THREE.MeshPhysicalMaterial({
      color: 0x18222a,
      roughness: 0.08,
      metalness: 0.32,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.95,
      envMapIntensity: isSoftwareGl ? 1.0 : 1.35,
    }),
  );

  const netting = reg(
    new THREE.MeshStandardMaterial({
      color: 0x222922,
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0.38,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  const barrelHazard = reg(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.barrelHazard,
      roughness: 0.58,
      metalness: 0.32,
    }),
  );

  const contactShadow = reg(
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );

  const containerCache = new Map<number, THREE.MeshStandardMaterial>();
  const barrelCache = new Map<number, THREE.MeshStandardMaterial>();
  let activeContainerMap: THREE.Texture = textures.containerColor;

  return {
    ground,
    dirtPath,
    wood,
    woodDark,
    sandbag,
    tire,
    bark,
    leaf,
    pine,
    rock,
    steelDark,
    steelBrushed,
    metalBlue,
    metalRed,
    maskVisor,
    netting,
    barrelHazard,
    contactShadow,
    containerMat: (tint: number) => {
      if (!containerCache.has(tint)) {
        // Blend container tint toward white so photographic chipped paint & rust stay rich and crisp
        const lifted = new THREE.Color(tint).lerp(new THREE.Color(0xffffff), 0.52);
        const m = reg(
          new THREE.MeshStandardMaterial({
            color: lifted,
            map: activeContainerMap,
            bumpMap: textures.containerBump,
            bumpScale: 0.085,
            roughnessMap: textures.containerRoughness,
            roughness: 0.56,
            metalness: 0.48,
          }),
        );
        containerCache.set(tint, m);
      }
      return containerCache.get(tint)!;
    },
    barrelMat: (tint: number) => {
      if (!barrelCache.has(tint)) {
        const m = reg(
          new THREE.MeshStandardMaterial({
            color: tint,
            bumpMap: textures.barrelBump,
            bumpScale: 0.055,
            roughness: 0.44,
            metalness: 0.68,
          }),
        );
        barrelCache.set(tint, m);
      }
      return barrelCache.get(tint)!;
    },
    applyPhotoMap: (kind, tex) => {
      if (kind === 'ground') {
        ground.map = tex;
        ground.needsUpdate = true;
      } else if (kind === 'wood') {
        wood.map = tex;
        wood.bumpScale = 0.055;
        wood.needsUpdate = true;
      } else {
        activeContainerMap = tex;
        containerCache.forEach((m) => {
          m.map = tex;
          m.needsUpdate = true;
        });
      }
    },
    dispose: () => {
      all.forEach((m) => m.dispose());
    },
  };
}

/**
 * Detailed composite 3D Paintball Marker builder shared by both world models
 * and high-craft 1st-person viewmodels.
 */
export function buildPaintballMarker(
  markerId: MarkerId,
  playerId: PlayerId,
  mats: MaterialLibrary,
  highDetail = false,
): { group: THREE.Group; muzzleOffset: THREE.Vector3; boltMesh: THREE.Object3D; triggerMesh: THREE.Object3D } {
  const g = new THREE.Group();
  const accentMat = playerId === 1 ? mats.metalBlue : mats.metalRed;
  const polymerMat = new THREE.MeshStandardMaterial({
    color: markerId === 'precision' ? 0x3b3d35 : 0x1c1f22,
    roughness: 0.72,
    metalness: 0.08,
  });

  // Main anodized receiver body (beveled extrude silhouette)
  const bodyShape = makeRoundedRectShape(0.28, 0.068, 0.012);
  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 0.044,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: highDetail ? 3 : 1,
  });
  bodyGeo.center();
  const body = new THREE.Mesh(bodyGeo, mats.steelDark);
  body.position.set(0, 0, 0);
  body.rotation.y = Math.PI * 0.5;
  g.add(body);

  // Colored anodized accent trim strip
  const accent = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.014, 0.22), accentMat);
  accent.position.set(0, 0.012, -0.01);
  g.add(accent);

  // Bolt carrier (animated kickback on shot)
  const bolt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.016, 0.016, 0.09, 10),
    mats.steelBrushed,
  );
  bolt.rotation.x = Math.PI * 0.5;
  bolt.position.set(0, 0.018, 0.04);
  g.add(bolt);

  // Barrel length varies distinctly across Standard / Speedball / Precision
  const barrelLen = markerId === 'precision' ? 0.56 : markerId === 'speedball' ? 0.30 : 0.40;
  const barrelR = markerId === 'precision' ? 0.0135 : 0.0155;
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(barrelR, barrelR + 0.003, barrelLen, highDetail ? 16 : 10),
    mats.steelDark,
  );
  barrel.rotation.x = Math.PI * 0.5;
  barrel.position.set(0, 0.008, -0.14 - barrelLen * 0.5);
  g.add(barrel);

  // Ported anodized barrel tip sleeve
  const tip = new THREE.Mesh(
    new THREE.CylinderGeometry(barrelR + 0.003, barrelR + 0.003, 0.09, 12),
    accentMat,
  );
  tip.rotation.x = Math.PI * 0.5;
  tip.position.set(0, 0.008, -0.14 - barrelLen + 0.035);
  g.add(tip);

  // Foregrip / tactical shroud
  if (markerId === 'standard' || markerId === 'precision') {
    const shroud = new THREE.Mesh(
      new THREE.BoxGeometry(0.056, 0.058, markerId === 'precision' ? 0.28 : 0.18),
      polymerMat,
    );
    shroud.position.set(0, -0.002, markerId === 'precision' ? -0.25 : -0.21);
    g.add(shroud);

    // Picatinny top rail
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.012, 0.24), mats.steelBrushed);
    rail.position.set(0, 0.044, -0.08);
    g.add(rail);
  }

  // Vertical foregrip
  const foregrip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.105, 10), polymerMat);
  foregrip.position.set(0, -0.075, -0.14);
  foregrip.rotation.x = markerId === 'speedball' ? 0.22 : 0.08;
  g.add(foregrip);

  // Pistol grip frame
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.125, 0.052), polymerMat);
  grip.position.set(0, -0.085, 0.08);
  grip.rotation.x = 0.28;
  g.add(grip);

  // Trigger guard & moving trigger
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.008, 0.075), mats.steelDark);
  guard.position.set(0, -0.068, 0.028);
  g.add(guard);

  const trigger = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.038, 0.012), accentMat);
  trigger.position.set(0, -0.045, 0.035);
  trigger.rotation.x = 0.18;
  g.add(trigger);

  // HPA Air Tank & ASA regulator (rear stock)
  const tank = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.042, 0.15, 6, 12),
    markerId === 'speedball' ? accentMat : mats.steelDark,
  );
  tank.rotation.x = Math.PI * 0.5;
  tank.position.set(0, -0.045, 0.23);
  g.add(tank);

  // Rear tank buttpad rubber
  const butt = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.042, 0.028, 12), polymerMat);
  butt.rotation.x = Math.PI * 0.5;
  butt.position.set(0, -0.045, 0.34);
  g.add(butt);

  // Feedneck + Hopper / Loader (signature paintball marker silhouette!)
  const feedneck = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.021, 0.055, 10), mats.steelDark);
  feedneck.position.set(0, 0.06, -0.02);
  g.add(feedneck);

  if (markerId === 'speedball') {
    // Low-profile electronic speedball hopper
    const hopper = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 12), polymerMat);
    hopper.scale.set(0.76, 0.85, 1.48);
    hopper.position.set(0.01, 0.125, -0.005);
    g.add(hopper);
    const speedFeed = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.016, 10), accentMat);
    speedFeed.position.set(0.01, 0.175, 0.01);
    g.add(speedFeed);
  } else if (markerId === 'precision') {
    // Precision rifle optic scope + side offset mag-fed mini hopper
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.22, 12), mats.steelDark);
    scope.rotation.x = Math.PI * 0.5;
    scope.position.set(0, 0.088, -0.05);
    g.add(scope);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.019, 12), mats.maskVisor);
    lens.position.set(0, 0.088, 0.061);
    g.add(lens);
    const sideMag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.16, 0.056), polymerMat);
    sideMag.position.set(0, -0.095, -0.06);
    sideMag.rotation.x = -0.15;
    g.add(sideMag);
    const miniHop = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.026, 0.06, 10), polymerMat);
    miniHop.position.set(0.05, 0.082, -0.01);
    g.add(miniHop);
  } else {
    // Classic woodland gravity/force loader hopper offset slightly right so iron sight reads
    const hopper = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), polymerMat);
    hopper.scale.set(0.82, 0.9, 1.38);
    hopper.position.set(0.042, 0.12, -0.01);
    g.add(hopper);
    const neckAng = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.055, 8), mats.steelDark);
    neckAng.position.set(0.022, 0.082, -0.01);
    neckAng.rotation.z = -0.6;
    g.add(neckAng);
    // Reflex red-dot sight on top rail
    const dotFrame = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.036, 0.056), mats.steelDark);
    dotFrame.position.set(0, 0.072, -0.06);
    g.add(dotFrame);
    const dotGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.024, 0.022), mats.maskVisor);
    dotGlass.position.set(0, 0.074, -0.031);
    g.add(dotGlass);
  }

  // Visible paintball peeking inside top of hopper feed (world cue!)
  const paintBallPeek = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 8, 8),
    new THREE.MeshStandardMaterial({
      color: playerId === 1 ? PAINT_COLORS.p1 : PAINT_COLORS.p2,
      roughness: 0.15,
      metalness: 0.0,
    }),
  );
  paintBallPeek.position.set(markerId === 'standard' ? 0.042 : 0.01, 0.115, -0.01);
  g.add(paintBallPeek);

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = !highDetail;
      o.receiveShadow = true;
    }
  });

  const muzzleOffset = new THREE.Vector3(0, 0.008, -0.14 - barrelLen);
  return { group: g, muzzleOffset, boltMesh: bolt, triggerMesh: trigger };
}

/**
 * First-person viewmodel: detailed marker + realistic gloved hands & tactical sleeves.
 */
export function buildViewmodel(
  markerId: MarkerId,
  playerId: PlayerId,
  outfit: OutfitVariant,
  mats: MaterialLibrary,
  textures: TextureBundle,
): {
  root: THREE.Group;
  markerGroup: THREE.Group;
  boltMesh: THREE.Object3D;
  triggerMesh: THREE.Object3D;
  muzzleLocal: THREE.Vector3;
} {
  const root = new THREE.Group();
  const preset = OUTFIT_PRESETS[outfit];
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: preset.primaryColor,
    bumpMap: textures.fabricBump,
    bumpScale: 0.025,
    roughness: 0.88,
    metalness: 0.0,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: 0x1e2022,
    roughness: 0.62,
    metalness: 0.08,
  });
  const knuckleMat = playerId === 1 ? mats.metalBlue : mats.metalRed;

  const built = buildPaintballMarker(markerId, playerId, mats, true);
  root.add(built.group);

  // Right hand gripping pistol grip
  const rGlove = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.082, 0.078), gloveMat);
  rGlove.position.set(0.005, -0.095, 0.078);
  rGlove.rotation.x = 0.25;
  root.add(rGlove);
  const rKnuckle = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.016, 0.018), knuckleMat);
  rKnuckle.position.set(0.005, -0.065, 0.042);
  root.add(rKnuckle);
  const rSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.058, 0.34, 10), sleeveMat);
  rSleeve.rotation.x = Math.PI * 0.44;
  rSleeve.rotation.z = -0.22;
  rSleeve.position.set(0.085, -0.16, 0.24);
  root.add(rSleeve);

  // Left hand gripping foregrip
  const lGlove = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.072, 0.082), gloveMat);
  lGlove.position.set(-0.018, -0.065, -0.145);
  lGlove.rotation.set(0.1, 0.25, 0.15);
  root.add(lGlove);
  const lKnuckle = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.016, 0.018), knuckleMat);
  lKnuckle.position.set(-0.024, -0.042, -0.176);
  root.add(lKnuckle);
  const lSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.058, 0.44, 10), sleeveMat);
  lSleeve.rotation.x = Math.PI * 0.46;
  lSleeve.rotation.z = 0.48;
  lSleeve.position.set(-0.19, -0.165, -0.01);
  root.add(lSleeve);

  root.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = false;
      o.receiveShadow = false;
      o.frustumCulled = false;
    }
  });

  return {
    root,
    markerGroup: built.group,
    boltMesh: built.boltMesh,
    triggerMesh: built.triggerMesh,
    muzzleLocal: built.muzzleOffset,
  };
}

export interface PlayerRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  markerHolder: THREE.Group;
  markerMesh: THREE.Group;
  muzzleLocal: THREE.Vector3;
  splatLayer: THREE.Group;
  contactShadow: THREE.Mesh;
  materialsToFlash: THREE.MeshStandardMaterial[];
  setMarker: (id: MarkerId) => void;
  addSplatter: (worldLocalPos: THREE.Vector3, paintColor: PlayerId) => void;
  clearSplatters: () => void;
}

/**
 * Detailed rigged human paintball player (composite ~28 parts across silhouette tiers).
 * Bottom-center pivot sits strictly at y = 0 (boot soles).
 */
export function buildPlayerRig(
  playerId: PlayerId,
  outfit: OutfitVariant,
  markerId: MarkerId,
  mats: MaterialLibrary,
  textures: TextureBundle,
): PlayerRig {
  const preset = OUTFIT_PRESETS[outfit];
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const teamColor = playerId === 1 ? PAINT_COLORS.p1 : PAINT_COLORS.p2;
  const accentMat = new THREE.MeshStandardMaterial({
    color: teamColor,
    roughness: 0.42,
    metalness: 0.15,
  });
  const jerseyMat = new THREE.MeshStandardMaterial({
    color: preset.primaryColor,
    bumpMap: textures.fabricBump,
    bumpScale: 0.03,
    roughness: 0.85,
    metalness: 0.0,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: preset.secondaryColor,
    bumpMap: textures.fabricBump,
    bumpScale: 0.03,
    roughness: 0.9,
    metalness: 0.0,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: preset.vestColor,
    roughness: 0.78,
    metalness: 0.05,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x22201d,
    roughness: 0.78,
    metalness: 0.06,
  });
  const maskShellMat = new THREE.MeshStandardMaterial({
    color: 0x1a1d20,
    roughness: 0.48,
    metalness: 0.22,
  });
  const materialsToFlash = [jerseyMat, vestMat, pantsMat, maskShellMat];

  // --- TORSO & TACTICAL VEST / POD PACK ---
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.24), pantsMat);
  pelvis.position.set(0, 0.92, 0);
  bodyPivot.add(pelvis);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.26), jerseyMat);
  torso.position.set(0, 1.21, 0);
  bodyPivot.add(torso);

  // Armored chest plate / speedball jersey padding
  const vestW = preset.harnessType === 'plate' ? 0.39 : 0.36;
  const vestH = preset.harnessType === 'plate' ? 0.38 : 0.26;
  const vest = new THREE.Mesh(new THREE.BoxGeometry(vestW, vestH, 0.30), vestMat);
  vest.position.set(0, 1.22, 0.01);
  bodyPivot.add(vest);

  // Distinct team identification stripes on chest, shoulders, & back
  const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.065, 0.312), accentMat);
  chestStripe.position.set(0, 1.32, 0.01);
  bodyPivot.add(chestStripe);

  // Pod pack belt on lower back holding 4 cylindrical paintball loader pods!
  const podBelt = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.11, 0.28), vestMat);
  podBelt.position.set(0, 0.98, 0.02);
  bodyPivot.add(podBelt);
  for (let i = -1.5; i <= 1.5; i += 1) {
    const pod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.034, 0.19, 8),
      i === -0.5 || i === 0.5 ? accentMat : mats.steelDark,
    );
    pod.position.set(i * 0.088, 1.01, 0.185);
    bodyPivot.add(pod);
  }

  // --- HEAD & PROTECTIVE PAINTBALL MASK + REFLECTIVE GOGGLES ---
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.50, 0);
  bodyPivot.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 10), maskShellMat);
  neck.position.set(0, -0.02, 0);
  headGroup.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), preset.helmetStyle === 'tactical' ? vestMat : jerseyMat);
  skull.scale.set(0.92, 1.05, 1.02);
  skull.position.set(0, 0.11, 0);
  headGroup.add(skull);

  if (preset.helmetStyle === 'tactical') {
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.22), vestMat);
    brim.position.set(0, 0.185, -0.05);
    headGroup.add(brim);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.275, 0.026, 0.285), accentMat);
    band.position.set(0, 0.17, 0);
    headGroup.add(band);
  } else {
    // Low-profile athletic headwrap headband + trailing knot
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.042, 0.295), accentMat);
    band.position.set(0, 0.175, 0);
    headGroup.add(band);
  }

  // Protective lower mask chin/cheek guard
  const lowerMask = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.135, 0.18), maskShellMat);
  lowerMask.position.set(0, 0.035, -0.075);
  headGroup.add(lowerMask);

  // Colored jaw vent accent
  const vent = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.042, 0.04), accentMat);
  vent.position.set(0, 0.02, -0.156);
  headGroup.add(vent);

  // Reflective curved goggle visor facing forward (-Z)
  const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.092, 14, 1, false, Math.PI * 0.65, Math.PI * 0.7), mats.maskVisor);
  visor.position.set(0, 0.125, -0.028);
  headGroup.add(visor);

  // --- ARTICULATED ARMS + GLOVED HANDS ---
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.27, 1.38, 0);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 8), accentMat);
    arm.add(shoulder);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.058, 0.28, 10), jerseyMat);
    upper.position.set(0, -0.14, 0);
    arm.add(upper);
    const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.064, 8, 8), vestMat);
    elbowPad.position.set(0, -0.28, 0.01);
    arm.add(elbowPad);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.24, 10), jerseyMat);
    forearm.position.set(0, -0.36, -0.09);
    forearm.rotation.x = 0.78;
    arm.add(forearm);
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.068, 0.092), bootMat);
    glove.position.set(0, -0.44, -0.21);
    arm.add(glove);
    return arm;
  };
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  leftArm.rotation.x = 0.42;
  rightArm.rotation.x = 0.56;
  bodyPivot.add(leftArm, rightArm);

  // Marker mounted at right-side aim position
  const markerHolder = new THREE.Group();
  markerHolder.position.set(0.14, 1.24, -0.30);
  bodyPivot.add(markerHolder);

  let currentMarkerBuilt = buildPaintballMarker(markerId, playerId, mats, false);
  markerHolder.add(currentMarkerBuilt.group);

  // --- ARTICULATED LEGS + KNEEPADS + BOOTS ---
  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.125, 0.88, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.078, 0.42, 10), pantsMat);
    thigh.position.set(0, -0.21, 0);
    leg.add(thigh);
    const knee = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.125, 0.09), vestMat);
    knee.position.set(0, -0.42, -0.05);
    leg.add(knee);
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.06, 0.36, 10), pantsMat);
    calf.position.set(0, -0.61, 0);
    leg.add(calf);
    // Grounded boot sole flush with y = 0 when leg is vertical
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.11, 0.255), bootMat);
    boot.position.set(0, -0.825, -0.045);
    leg.add(boot);
    const bootStripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.12), accentMat);
    bootStripe.position.set(0, -0.80, -0.08);
    leg.add(bootStripe);
    return leg;
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Paint splatter attachment layer on player clothing/mask
  const splatLayer = new THREE.Group();
  bodyPivot.add(splatLayer);

  // Soft radial contact shadow grounded beneath boots
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), mats.contactShadow);
  contactShadow.rotation.x = -Math.PI * 0.5;
  contactShadow.position.y = 0.022;
  root.add(contactShadow);

  bodyPivot.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  const rig: PlayerRig = {
    root,
    bodyPivot,
    headGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    markerHolder,
    markerMesh: currentMarkerBuilt.group,
    muzzleLocal: currentMarkerBuilt.muzzleOffset.clone(),
    splatLayer,
    contactShadow,
    materialsToFlash,
    setMarker: (id: MarkerId) => {
      markerHolder.remove(currentMarkerBuilt.group);
      currentMarkerBuilt = buildPaintballMarker(id, playerId, mats, false);
      markerHolder.add(currentMarkerBuilt.group);
      rig.markerMesh = currentMarkerBuilt.group;
      rig.muzzleLocal.copy(currentMarkerBuilt.muzzleOffset);
    },
    addSplatter: (worldLocalPos: THREE.Vector3, paintColor: PlayerId) => {
      const texArr = paintColor === 1 ? textures.splattersBlue : textures.splattersRed;
      const tex = texArr[Math.floor(Math.random() * texArr.length)];
      const m = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        side: THREE.DoubleSide,
      });
      const splat = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), m);
      splat.position.copy(worldLocalPos);
      splat.lookAt(worldLocalPos.x * 2, worldLocalPos.y, worldLocalPos.z * 2);
      splat.rotation.z = Math.random() * Math.PI * 2;
      splatLayer.add(splat);
    },
    clearSplatters: () => {
      while (splatLayer.children.length > 0) {
        const ch = splatLayer.children[0] as THREE.Mesh;
        ch.geometry.dispose();
        (ch.material as THREE.Material).dispose();
        splatLayer.remove(ch);
      }
    },
  };

  return rig;
}

/**
 * Detailed wooden bunker, barricade, container, sandbag wall, cabin, or elevated platform.
 */
const BOX_STENCILS: Record<string, { label: string; color: string; w: number; h: number }> = {
  center_fort_w: { label: '01', color: '#e8dcc0', w: 1.5, h: 0.56 },
  center_fort_e: { label: '02', color: '#e8dcc0', w: 1.5, h: 0.56 },
  center_sandbag_mid: { label: 'MID', color: '#f0b429', w: 1.65, h: 0.62 },
  east_container_center: { label: 'OUTPOST', color: '#e6d8be', w: 2.8, h: 1.0 },
  p1_home_left: { label: 'A1', color: '#8ac4ff', w: 1.4, h: 0.52 },
  p2_home_left: { label: 'B1', color: '#ff968f', w: 1.4, h: 0.52 },
  p1_rear_wing_r: { label: 'ALPHA', color: '#9ac8ff', w: 2.2, h: 0.8 },
  p2_rear_wing_r: { label: 'BRAVO', color: '#ffa29c', w: 2.2, h: 0.8 },
};

export function buildBoxProp(
  box: BoxObstacle,
  mats: MaterialLibrary,
  textures?: TextureBundle,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(box.x, box.y, box.z);
  if (box.rotY) g.rotation.y = box.rotY;

  if (box.kind === 'bunker_wood' || box.kind === 'barricade' || box.kind === 'cabin_wall') {
    const core = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, box.d), mats.wood);
    core.position.y = box.h * 0.5;
    core.castShadow = true;
    core.receiveShadow = true;
    g.add(core);

    // Timber framing studs & top/bottom trim boards (secondary silhouette relief!)
    const studCount = Math.max(2, Math.floor(Math.max(box.w, box.d) / 1.45) + 1);
    const alongX = box.w >= box.d;
    for (let i = 0; i < studCount; i++) {
      const t = studCount === 1 ? 0 : i / (studCount - 1) - 0.5;
      const stud = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? 0.11 : box.w + 0.08, box.h + 0.04, alongX ? box.d + 0.08 : 0.11),
        mats.woodDark,
      );
      stud.position.set(alongX ? t * (box.w - 0.14) : 0, box.h * 0.5, alongX ? 0 : t * (box.d - 0.14));
      stud.castShadow = true;
      stud.receiveShadow = true;
      g.add(stud);
    }
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(box.w + 0.09, 0.09, box.d + 0.09),
      mats.woodDark,
    );
    cap.position.y = box.h - 0.03;
    g.add(cap);
  } else if (box.kind === 'cabin_roof') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h * 0.55, box.d), mats.woodDark);
    base.position.y = box.h * 0.27;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);
    // Subtle pitched tin-like overhang ridge
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(box.w * 0.65, 0.24, box.d + 0.12), mats.containerMat(0x464a46));
    ridge.position.y = box.h * 0.65;
    ridge.castShadow = true;
    g.add(ridge);
  } else if (box.kind === 'container') {
    const tint = box.colorTint ?? 0x5c3c2e;
    const mat = mats.containerMat(tint);
    const body = new THREE.Mesh(new THREE.BoxGeometry(box.w, box.h, box.d), mat);
    body.position.y = box.h * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Corner steel frame posts + lock bars
    const corners: Array<[number, number]> = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    for (const [cx, cz] of corners) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, box.h + 0.04, 0.16), mats.steelDark);
      post.position.set(cx * (box.w * 0.5 - 0.04), box.h * 0.5, cz * (box.d * 0.5 - 0.04));
      g.add(post);
    }
    // End lock rods
    for (const sx of [-0.55, 0.55]) {
      for (const ez of [-1, 1]) {
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, box.h - 0.28, 6), mats.steelBrushed);
        rod.position.set(sx, box.h * 0.5, ez * (box.d * 0.5 + 0.025));
        g.add(rod);
      }
    }
  } else if (box.kind === 'sandbag') {
    // Tightly stacked plump burlap sandbag wall (overlapping courses, zero air gaps!)
    const rows = 4;
    const bagH = box.h / rows;
    const cols = Math.max(4, Math.round(box.w / 0.62));
    const bagW = box.w / cols;
    const bagGeo = new THREE.CapsuleGeometry(bagH * 0.56, bagW * 0.54, 4, 8);
    bagGeo.rotateZ(Math.PI * 0.5);
    for (let r = 0; r < rows; r++) {
      const offset = r % 2 === 1 ? bagW * 0.24 : -bagW * 0.14;
      for (let c = 0; c < cols; c++) {
        const bag = new THREE.Mesh(bagGeo, mats.sandbag);
        bag.position.set(
          -box.w * 0.5 + bagW * (c + 0.5) + offset * 0.5,
          bagH * (r + 0.44),
          (r % 2 === 0 ? 0.035 : -0.035),
        );
        bag.scale.set(1.12, 1.08, 1.52);
        bag.castShadow = true;
        bag.receiveShadow = true;
        g.add(bag);
      }
    }
  } else if (box.kind === 'platform' || box.kind === 'ramp') {
    // Deck planks
    const deck = new THREE.Mesh(new THREE.BoxGeometry(box.w, 0.18, box.d), mats.wood);
    deck.position.y = box.h - 0.09;
    deck.castShadow = true;
    deck.receiveShadow = true;
    g.add(deck);
    // Corner heavy timber support legs
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, box.h - 0.16, 0.16), mats.woodDark);
        leg.position.set(sx * (box.w * 0.5 - 0.12), (box.h - 0.16) * 0.5, sz * (box.d * 0.5 - 0.12));
        leg.castShadow = true;
        leg.receiveShadow = true;
        g.add(leg);
      }
    }
    // Cross brace planks
    const brace = new THREE.Mesh(new THREE.BoxGeometry(box.w - 0.18, 0.14, box.d - 0.18), mats.woodDark);
    brace.position.y = box.h * 0.45;
    g.add(brace);
  } else if (box.kind === 'log') {
    const log = new THREE.Mesh(
      new THREE.CylinderGeometry(box.h * 0.46, box.h * 0.52, box.w, 12),
      mats.bark,
    );
    log.rotation.z = Math.PI * 0.5;
    log.position.y = box.h * 0.46;
    log.castShadow = true;
    log.receiveShadow = true;
    g.add(log);
  }

  // Worn stenciled tactical callout plate on landmark bunkers & shipping containers
  const stencil = textures ? BOX_STENCILS[box.id] : undefined;
  if (stencil) {
    const tex = textures!.getStencil(stencil.label, stencil.color);
    const decalMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const plateGeo = new THREE.PlaneGeometry(stencil.w, stencil.h);
    if (box.d > box.w) {
      // Side-facing shipping container walls (+X / -X)
      const sideL = new THREE.Mesh(plateGeo, decalMat);
      sideL.position.set(-box.w * 0.5 - 0.015, box.h * 0.58, 0);
      sideL.rotation.y = -Math.PI * 0.5;
      const sideR = new THREE.Mesh(plateGeo, decalMat);
      sideR.position.set(box.w * 0.5 + 0.015, box.h * 0.58, 0);
      sideR.rotation.y = Math.PI * 0.5;
      g.add(sideL, sideR);
    } else {
      // Front & rear faces (+Z / -Z)
      const front = new THREE.Mesh(plateGeo, decalMat);
      front.position.set(0, box.h * 0.56, box.d * 0.5 + 0.016);
      const back = new THREE.Mesh(plateGeo, decalMat);
      back.position.set(0, box.h * 0.56, -box.d * 0.5 - 0.016);
      back.rotation.y = Math.PI;
      g.add(front, back);
    }
  }

  return g;
}

export interface PennantFlagRig {
  group: THREE.Group;
  cloth: THREE.Mesh;
  basePositions: Float32Array;
  phase: number;
}

/**
 * Slim wooden tactical flagpole with a subdivided cloth pennant animated in the wind.
 */
export function buildPennantFlag(
  colorHex: number,
  poleHeight: number,
  mats: MaterialLibrary,
  phase: number,
): PennantFlagRig {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.022, 0.032, poleHeight, 7),
    mats.woodDark,
  );
  pole.position.y = poleHeight * 0.5;
  pole.castShadow = true;
  group.add(pole);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), mats.steelBrushed);
  finial.position.y = poleHeight + 0.02;
  group.add(finial);

  const fw = 0.88;
  const fh = 0.44;
  const clothGeo = new THREE.PlaneGeometry(fw, fh, 8, 2);
  const pos = clothGeo.attributes.position;
  // Anchor left edge at x = 0 and taper slightly to a swallowtail/pennant tip
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + fw * 0.5;
    const t = x / fw;
    const y = pos.getY(i) * (1 - t * 0.55);
    pos.setXYZ(i, x, y, 0);
  }
  clothGeo.computeVertexNormals();
  const basePositions = new Float32Array(pos.array.length);
  basePositions.set(pos.array as Float32Array);

  const clothMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.78,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const cloth = new THREE.Mesh(clothGeo, clothMat);
  cloth.position.set(0.02, poleHeight - fh * 0.56, 0);
  group.add(cloth);

  return { group, cloth, basePositions, phase };
}

/**
 * Detailed cylinder prop: rolled-steel oil barrel, stacked rubber tires, natural oak/pine tree, or boulder.
 */
export function buildCylinderProp(cyl: CylinderObstacle, mats: MaterialLibrary): THREE.Group {
  const g = new THREE.Group();
  g.position.set(cyl.x, cyl.y, cyl.z);

  if (cyl.kind === 'barrel') {
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(cyl.radius, cyl.radius, cyl.height, 18),
      mats.barrelMat(cyl.colorTint ?? 0x3b4d44),
    );
    body.position.y = cyl.height * 0.5;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    // Rolled metallic hoops & bung cap
    for (const fy of [0.03, 0.34, 0.65, 0.94]) {
      const hoop = new THREE.Mesh(
        new THREE.TorusGeometry(cyl.radius + 0.008, 0.014, 6, 18),
        mats.steelDark,
      );
      hoop.rotation.x = Math.PI * 0.5;
      hoop.position.y = fy * cyl.height;
      g.add(hoop);
    }
    const bung = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 8), mats.steelBrushed);
    bung.position.set(0.14, cyl.height + 0.01, 0.08);
    g.add(bung);

    // Subtle weathered yellow/black hazard stripe band on select barrels
    const hash = Math.abs(Math.sin(cyl.x * 9.3 + cyl.z * 5.7));
    if (hash > 0.52) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(cyl.radius + 0.005, cyl.radius + 0.005, 0.14, 18, 1, true),
        mats.barrelHazard,
      );
      band.position.y = cyl.height * 0.5;
      g.add(band);
    }
  } else if (cyl.kind === 'tire_stack') {
    const count = cyl.count ?? 3;
    const tireH = 0.32;
    for (let i = 0; i < count; i++) {
      const tire = new THREE.Mesh(
        new THREE.TorusGeometry(cyl.radius * 0.72, 0.165, 10, 18),
        mats.tire,
      );
      tire.rotation.x = Math.PI * 0.5;
      tire.position.set((i % 2 === 0 ? 1 : -1) * 0.025, 0.155 + i * tireH, (i % 2 === 0 ? -0.02 : 0.02));
      tire.castShadow = true;
      tire.receiveShadow = true;
      g.add(tire);
    }
  } else if (cyl.kind === 'rock') {
    const geo = new THREE.DodecahedronGeometry(cyl.radius, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n = 0.86 + Math.sin(vx * 5.3 + vz * 4.1) * 0.12 + Math.cos(vy * 3.7) * 0.08;
      pos.setXYZ(i, vx * n, vy * n * 0.72, vz * n);
    }
    geo.computeVertexNormals();
    const rock = new THREE.Mesh(geo, mats.rock);
    rock.position.y = cyl.radius * 0.38;
    rock.castShadow = true;
    rock.receiveShadow = true;
    g.add(rock);
  } else if (cyl.kind === 'tree_trunk') {
    g.add(buildRealisticTree(cyl.radius, cyl.height, mats, Math.abs(Math.sin(cyl.x * 12.9 + cyl.z * 7.3))));
  }

  return g;
}

/**
 * Multi-part natural woodland tree (oak or conifer pine) built from tapered bark trunk,
 * exposed roots, branching limbs, and layered alpha-tested foliage cards (NO plastic spheres!).
 */
export function buildRealisticTree(
  trunkRadius: number,
  height: number,
  mats: MaterialLibrary,
  seed: number,
): THREE.Group {
  const g = new THREE.Group();
  const isPine = seed > 0.45;

  // Tapered main trunk
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(trunkRadius * 0.42, trunkRadius * 1.15, height * 0.85, 10),
    mats.bark,
  );
  trunk.position.y = height * 0.42;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  // Exposed flared root buttresses at ground level
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + seed * 3;
    const root = new THREE.Mesh(
      new THREE.CylinderGeometry(trunkRadius * 0.15, trunkRadius * 0.42, trunkRadius * 2.2, 6),
      mats.bark,
    );
    root.position.set(Math.cos(a) * trunkRadius * 0.75, trunkRadius * 0.38, Math.sin(a) * trunkRadius * 0.75);
    root.rotation.z = Math.cos(a) * 0.85;
    root.rotation.x = -Math.sin(a) * 0.85;
    g.add(root);
  }

  const cardGeo = new THREE.PlaneGeometry(isPine ? 3.8 : 3.2, isPine ? 2.4 : 3.0);
  if (isPine) {
    // Tiered conifer pine bough whorls rising up the trunk
    const tiers = 5;
    for (let t = 0; t < tiers; t++) {
      const f = t / (tiers - 1);
      const y = height * (0.34 + f * 0.56);
      const spread = (1.15 - f * 0.65) * 1.55;
      const cards = 4;
      for (let c = 0; c < cards; c++) {
        const a = (c / cards) * Math.PI * 2 + t * 0.75 + seed * 4;
        const bough = new THREE.Mesh(cardGeo, mats.pine);
        bough.position.set(Math.cos(a) * spread * 0.35, y, Math.sin(a) * spread * 0.35);
        bough.rotation.y = a;
        bough.rotation.x = -0.78 - (1 - f) * 0.18;
        bough.scale.setScalar(1.15 - f * 0.42);
        bough.castShadow = false;
        g.add(bough);
      }
    }
  } else {
    // Broad-leaf oak limbs + layered cross-card foliage canopy
    const branches = 4;
    for (let b = 0; b < branches; b++) {
      const a = (b / branches) * Math.PI * 2 + seed * 5;
      const limb = new THREE.Mesh(
        new THREE.CylinderGeometry(trunkRadius * 0.12, trunkRadius * 0.28, 2.2, 6),
        mats.bark,
      );
      limb.position.set(Math.cos(a) * 0.65, height * 0.58, Math.sin(a) * 0.65);
      limb.rotation.z = -Math.cos(a) * 0.65;
      limb.rotation.x = Math.sin(a) * 0.65;
      g.add(limb);

      for (let k = 0; k < 2; k++) {
        const leafCard = new THREE.Mesh(cardGeo, mats.leaf);
        leafCard.position.set(
          Math.cos(a) * (1.25 + k * 0.3),
          height * (0.68 + k * 0.12),
          Math.sin(a) * (1.25 + k * 0.3),
        );
        leafCard.rotation.set(-0.35 + k * 0.5, a + k * 1.15, 0);
        leafCard.scale.setScalar(1.05 + (b % 2) * 0.15);
        g.add(leafCard);
      }
    }
    const crown = new THREE.Mesh(cardGeo, mats.leaf);
    crown.position.set(0, height * 0.88, 0);
    crown.rotation.x = -Math.PI * 0.38;
    crown.scale.setScalar(1.3);
    g.add(crown);
  }

  return g;
}

/**
 * Training target silhouette stand with wooden tripod and reactive torso/head plates.
 */
export function buildTrainingTarget(mats: MaterialLibrary): {
  group: THREE.Group;
  plateMat: THREE.MeshStandardMaterial;
  hitFlash: () => void;
  reset: () => void;
} {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.55, 0.11), mats.woodDark);
  post.position.y = 0.77;
  g.add(post);

  const base = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.55), mats.wood);
  base.position.y = 0.04;
  g.add(base);

  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xd9d2c0,
    roughness: 0.7,
    metalness: 0.05,
  });

  const torsoPlate = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.68, 0.06), plateMat);
  torsoPlate.position.y = 1.18;
  g.add(torsoPlate);

  const bullseye = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 16),
    new THREE.MeshBasicMaterial({ color: 0xc2382b }),
  );
  bullseye.position.set(0, 1.22, 0.036);
  g.add(bullseye);
  const bullseyeBack = bullseye.clone();
  bullseyeBack.position.z = -0.036;
  bullseyeBack.rotation.y = Math.PI;
  g.add(bullseyeBack);

  const headPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.06, 14), plateMat);
  headPlate.rotation.x = Math.PI * 0.5;
  headPlate.position.y = 1.66;
  g.add(headPlate);

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return {
    group: g,
    plateMat,
    hitFlash: () => {
      plateMat.color.setHex(0xe63228);
      plateMat.emissive.setHex(0x661510);
      g.rotation.x = -0.35;
    },
    reset: () => {
      plateMat.color.setHex(0xd9d2c0);
      plateMat.emissive.setHex(0x000000);
      g.rotation.x = 0;
    },
  };
}
