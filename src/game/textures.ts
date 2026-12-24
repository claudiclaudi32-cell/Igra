import * as THREE from 'three';

export interface TextureBundle {
  groundColor: THREE.Texture;
  groundBump: THREE.CanvasTexture;
  groundRoughness: THREE.CanvasTexture;
  woodColor: THREE.Texture;
  woodBump: THREE.CanvasTexture;
  woodRoughness: THREE.CanvasTexture;
  containerColor: THREE.Texture;
  containerBump: THREE.CanvasTexture;
  containerRoughness: THREE.CanvasTexture;
  sandbagColor: THREE.CanvasTexture;
  sandbagBump: THREE.CanvasTexture;
  tireColor: THREE.CanvasTexture;
  tireBump: THREE.CanvasTexture;
  barkColor: THREE.CanvasTexture;
  barkBump: THREE.CanvasTexture;
  barrelBump: THREE.CanvasTexture;
  barrelHazard: THREE.CanvasTexture;
  fabricBump: THREE.CanvasTexture;
  leafCluster: THREE.CanvasTexture;
  pineBough: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  mistPuff: THREE.CanvasTexture;
  splattersBlue: THREE.CanvasTexture[];
  splattersRed: THREE.CanvasTexture[];
  getStencil: (label: string, accentHex: string) => THREE.CanvasTexture;
  loadPhotoMaps: (onLoaded: (kind: 'ground' | 'wood' | 'container', tex: THREE.Texture) => void) => void;
  dispose: () => void;
}

function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTex(
  canvas: HTMLCanvasElement,
  opts: {
    srgb?: boolean;
    repeatX?: number;
    repeatY?: number;
    anisotropy?: number;
    clamp?: boolean;
  } = {},
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = opts.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  if (opts.repeatX || opts.repeatY) {
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.anisotropy = opts.anisotropy ?? 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Rich organic forest floor: mossy turf, grass blades, soil patches, pebbles, fallen leaves.
 */
function buildGroundTextures(aniso: number) {
  const size = 512;
  const [cCol, ctxC] = makeCanvas(size, size);
  const [cBmp, ctxB] = makeCanvas(size, size);
  const [cRgh, ctxR] = makeCanvas(size, size);
  const rng = seededRandom(4211);

  // Base warm woodland olive-brown earth
  ctxC.fillStyle = '#4f5638';
  ctxC.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#e0e0e0';
  ctxR.fillRect(0, 0, size, size);

  // Broad mottled moss / dry grass / damp soil patches
  for (let i = 0; i < 420; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 10 + rng() * 34;
    const kind = rng();
    let col = 'rgba(72, 86, 44, 0.28)';
    let rgh = 'rgba(220,220,220,0.22)';
    if (kind < 0.3) {
      col = 'rgba(84, 70, 50, 0.32)'; // soil patch
      rgh = 'rgba(240,240,240,0.25)';
    } else if (kind < 0.45) {
      col = 'rgba(58, 48, 36, 0.26)'; // damp mud
      rgh = 'rgba(135,135,135,0.28)'; // slightly lower roughness
    } else if (kind > 0.78) {
      col = 'rgba(104, 108, 56, 0.24)'; // sun-dried grass
    }
    // Draw wrapped for seamless tiling
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        if (x + ox + r < 0 || x + ox - r > size || y + oy + r < 0 || y + oy - r > size) continue;
        ctxC.fillStyle = col;
        ctxC.beginPath();
        ctxC.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctxC.fill();

        ctxR.fillStyle = rgh;
        ctxR.beginPath();
        ctxR.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctxR.fill();
      }
    }
  }

  // Fine grass blades
  for (let i = 0; i < 2400; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const ang = rng() * Math.PI * 2;
    const len = 3 + rng() * 7;
    const shade = 52 + Math.floor(rng() * 48);
    ctxC.strokeStyle = `rgba(${shade - 8}, ${shade + 18}, ${Math.floor(shade * 0.55)}, 0.55)`;
    ctxC.lineWidth = 0.8 + rng() * 0.9;
    ctxC.beginPath();
    ctxC.moveTo(x, y);
    ctxC.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctxC.stroke();

    ctxB.strokeStyle = `rgba(${145 + Math.floor(rng() * 75)},${145 + Math.floor(rng() * 75)},${145 + Math.floor(rng() * 75)},0.35)`;
    ctxB.lineWidth = 1;
    ctxB.beginPath();
    ctxB.moveTo(x, y);
    ctxB.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    ctxB.stroke();
  }

  // Small pebbles and fallen autumn oak leaves
  for (let i = 0; i < 260; i++) {
    const x = rng() * size;
    const y = rng() * size;
    if (rng() < 0.65) {
      // Fallen leaf
      const w = 3 + rng() * 4.5;
      const h = 1.5 + rng() * 2.5;
      const ang = rng() * Math.PI * 2;
      const palette = ['#7b5632', '#92673a', '#684727', '#866b3c', '#5e442c'];
      ctxC.save();
      ctxC.translate(x, y);
      ctxC.rotate(ang);
      ctxC.fillStyle = palette[Math.floor(rng() * palette.length)];
      ctxC.beginPath();
      ctxC.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
      ctxC.fill();
      ctxC.restore();

      ctxB.fillStyle = '#c8c8c8';
      ctxB.beginPath();
      ctxB.arc(x, y, 2, 0, Math.PI * 2);
      ctxB.fill();
    } else {
      // Pebble
      const r = 1.2 + rng() * 2.5;
      const g = 98 + Math.floor(rng() * 52);
      ctxC.fillStyle = `rgb(${g}, ${g - 4}, ${g - 9})`;
      ctxC.beginPath();
      ctxC.arc(x, y, r, 0, Math.PI * 2);
      ctxC.fill();
      ctxB.fillStyle = '#e2e2e2';
      ctxB.beginPath();
      ctxB.arc(x, y, r, 0, Math.PI * 2);
      ctxB.fill();
    }
  }

  return {
    groundColor: configureTex(cCol, { srgb: true, repeatX: 22, repeatY: 22, anisotropy: aniso }),
    groundBump: configureTex(cBmp, { repeatX: 22, repeatY: 22, anisotropy: aniso }),
    groundRoughness: configureTex(cRgh, { repeatX: 22, repeatY: 22, anisotropy: aniso }),
  };
}

/**
 * Weathered outdoor timber planks with grain, knots, nail heads, and subtle old paint scuffs.
 */
function buildWoodTextures(aniso: number) {
  const size = 512;
  const [cCol, ctxC] = makeCanvas(size, size);
  const [cBmp, ctxB] = makeCanvas(size, size);
  const [cRgh, ctxR] = makeCanvas(size, size);
  const rng = seededRandom(8831);

  const plankCount = 6;
  const plankH = size / plankCount;

  ctxC.fillStyle = '#6f5a42';
  ctxC.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#888888';
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#d4d4d4';
  ctxR.fillRect(0, 0, size, size);

  for (let p = 0; p < plankCount; p++) {
    const y0 = p * plankH;
    const toneShift = Math.floor((rng() - 0.5) * 26);
    const r = Math.max(40, Math.min(200, 118 + toneShift));
    const g = Math.max(35, Math.min(190, 94 + Math.floor(toneShift * 0.85)));
    const b = Math.max(25, Math.min(170, 68 + Math.floor(toneShift * 0.7)));
    ctxC.fillStyle = `rgb(${r},${g},${b})`;
    ctxC.fillRect(0, y0 + 2, size, plankH - 3);

    // Subtle wood grain fibers
    for (let s = 0; s < 55; s++) {
      const gy = y0 + 3 + rng() * (plankH - 6);
      const dark = rng() < 0.55;
      ctxC.strokeStyle = dark
        ? `rgba(${r - 30},${g - 26},${b - 22},${0.16 + rng() * 0.24})`
        : `rgba(${r + 22},${g + 18},${b + 14},${0.12 + rng() * 0.16})`;
      ctxC.lineWidth = 0.8 + rng() * 2.2;
      ctxC.beginPath();
      ctxC.moveTo(0, gy);
      for (let x = 32; x <= size; x += 32) {
        ctxC.lineTo(x, gy + Math.sin(x * 0.018 + s) * 2.4);
      }
      ctxC.stroke();

      ctxB.strokeStyle = dark ? 'rgba(65,65,65,0.25)' : 'rgba(175,175,175,0.2)';
      ctxB.lineWidth = 1.2;
      ctxB.beginPath();
      ctxB.moveTo(0, gy);
      ctxB.lineTo(size, gy);
      ctxB.stroke();
    }

    // Plank seam
    ctxC.fillStyle = 'rgba(28,22,16,0.92)';
    ctxC.fillRect(0, y0, size, 3);
    ctxB.fillStyle = '#141414';
    ctxB.fillRect(0, y0, size, 4);

    // Knots
    const knots = Math.floor(rng() * 2);
    for (let k = 0; k < knots; k++) {
      const kx = 40 + rng() * (size - 80);
      const ky = y0 + 18 + rng() * (plankH - 36);
      ctxC.fillStyle = 'rgba(56, 40, 26, 0.72)';
      ctxC.beginPath();
      ctxC.ellipse(kx, ky, 10 + rng() * 8, 5 + rng() * 4, 0, 0, Math.PI * 2);
      ctxC.fill();
      ctxB.fillStyle = '#383838';
      ctxB.beginPath();
      ctxB.ellipse(kx, ky, 9, 5, 0, 0, Math.PI * 2);
      ctxB.fill();
    }

    // Nails near ends & mid brace
    for (const nx of [20, size * 0.5, size - 20]) {
      for (const nyOff of [14, plankH - 14]) {
        ctxC.fillStyle = '#2b2520';
        ctxC.beginPath();
        ctxC.arc(nx, y0 + nyOff, 3, 0, Math.PI * 2);
        ctxC.fill();
      }
    }
  }

  // Subtle faded old paintball scuffs from prior commercial field matches
  for (let i = 0; i < 6; i++) {
    const sx = rng() * size;
    const sy = rng() * size;
    const col =
      rng() < 0.35
        ? 'rgba(35, 110, 200, 0.16)'
        : rng() < 0.7
          ? 'rgba(195, 55, 42, 0.16)'
          : 'rgba(208, 175, 45, 0.16)';
    ctxC.fillStyle = col;
    ctxC.beginPath();
    ctxC.ellipse(sx, sy, 8 + rng() * 14, 7 + rng() * 12, rng() * Math.PI, 0, Math.PI * 2);
    ctxC.fill();
    ctxR.fillStyle = 'rgba(95,95,95,0.22)';
    ctxR.beginPath();
    ctxR.arc(sx, sy, 10, 0, Math.PI * 2);
    ctxR.fill();
  }

  // Mossy damp bottom edge dirt
  const dirtGrad = ctxC.createLinearGradient(0, size * 0.72, 0, size);
  dirtGrad.addColorStop(0, 'rgba(48, 52, 34, 0)');
  dirtGrad.addColorStop(1, 'rgba(48, 46, 30, 0.45)');
  ctxC.fillStyle = dirtGrad;
  ctxC.fillRect(0, size * 0.72, size, size * 0.28);

  return {
    woodColor: configureTex(cCol, { srgb: true, anisotropy: aniso }),
    woodBump: configureTex(cBmp, { anisotropy: aniso }),
    woodRoughness: configureTex(cRgh, { anisotropy: aniso }),
  };
}

/**
 * Corrugated shipping container steel with ribs, rust streaks, and wear.
 */
function buildContainerTextures(aniso: number) {
  const size = 512;
  const [cCol, ctxC] = makeCanvas(size, size);
  const [cBmp, ctxB] = makeCanvas(size, size);
  const [cRgh, ctxR] = makeCanvas(size, size);
  const rng = seededRandom(3319);

  // Neutral bright base so material.color tints cleanly per container
  ctxC.fillStyle = '#c8c8c5';
  ctxC.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, size, size);
  ctxR.fillStyle = '#929292';
  ctxR.fillRect(0, 0, size, size);

  const ribs = 16;
  const ribW = size / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    const gCol = ctxC.createLinearGradient(x, 0, x + ribW, 0);
    gCol.addColorStop(0.0, '#969692');
    gCol.addColorStop(0.25, '#dcdcd8');
    gCol.addColorStop(0.6, '#d4d4d0');
    gCol.addColorStop(0.85, '#868682');
    gCol.addColorStop(1.0, '#969692');
    ctxC.fillStyle = gCol;
    ctxC.fillRect(x, 0, ribW, size);

    const gBmp = ctxB.createLinearGradient(x, 0, x + ribW, 0);
    gBmp.addColorStop(0.0, '#2c2c2c');
    gBmp.addColorStop(0.25, '#ededed');
    gBmp.addColorStop(0.65, '#eaeaea');
    gBmp.addColorStop(0.88, '#262626');
    gBmp.addColorStop(1.0, '#2c2c2c');
    ctxB.fillStyle = gBmp;
    ctxB.fillRect(x, 0, ribW, size);
  }

  // Heavy top & bottom structural steel rail frames
  ctxC.fillStyle = '#7e7e7a';
  ctxC.fillRect(0, 0, size, 26);
  ctxC.fillRect(0, size - 26, size, 26);

  // Subtle rust streaks & scuffs
  for (let i = 0; i < 45; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const w = 4 + rng() * 14;
    const h = 18 + rng() * 75;
    ctxC.fillStyle = `rgba(110, 62, 34, ${0.08 + rng() * 0.22})`;
    ctxC.fillRect(x, y, w, h);
    ctxR.fillStyle = `rgba(230, 230, 230, ${0.25 + rng() * 0.3})`;
    ctxR.fillRect(x, y, w, h);
  }

  return {
    containerColor: configureTex(cCol, { srgb: true, anisotropy: aniso }),
    containerBump: configureTex(cBmp, { anisotropy: aniso }),
    containerRoughness: configureTex(cRgh, { anisotropy: aniso }),
  };
}

/**
 * Woven burlap sandbag texture.
 */
function buildSandbagTextures(aniso: number) {
  const size = 256;
  const [cCol, ctxC] = makeCanvas(size, size);
  const [cBmp, ctxB] = makeCanvas(size, size);
  const rng = seededRandom(551);

  ctxC.fillStyle = '#8b7b5e';
  ctxC.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#7a7a7a';
  ctxB.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 4) {
    ctxC.fillStyle = y % 8 === 0 ? 'rgba(65,52,36,0.22)' : 'rgba(175,160,128,0.18)';
    ctxC.fillRect(0, y, size, 2);
    ctxB.fillStyle = y % 8 === 0 ? '#505050' : '#a8a8a8';
    ctxB.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 4) {
    ctxC.fillStyle = x % 8 === 0 ? 'rgba(65,52,36,0.18)' : 'rgba(175,160,128,0.12)';
    ctxC.fillRect(x, 0, 2, size);
  }
  // Dust mottling
  for (let i = 0; i < 90; i++) {
    ctxC.fillStyle = `rgba(92,76,54,${0.12 + rng() * 0.14})`;
    ctxC.beginPath();
    ctxC.arc(rng() * size, rng() * size, 8 + rng() * 18, 0, Math.PI * 2);
    ctxC.fill();
  }

  return {
    sandbagColor: configureTex(cCol, { srgb: true, repeatX: 2, repeatY: 2, anisotropy: aniso }),
    sandbagBump: configureTex(cBmp, { repeatX: 2, repeatY: 2, anisotropy: aniso }),
  };
}

/**
 * Muddy tire tread rubber.
 */
function buildTireTextures(aniso: number) {
  const size = 256;
  const [cCol, ctxC] = makeCanvas(size, size);
  const [cBmp, ctxB] = makeCanvas(size, size);
  ctxC.fillStyle = '#252627';
  ctxC.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#404040';
  ctxB.fillRect(0, 0, size, size);

  ctxB.strokeStyle = '#ececec';
  ctxB.lineWidth = 10;
  ctxC.strokeStyle = '#1b1c1d';
  ctxC.lineWidth = 10;
  for (let y = 0; y < size + 32; y += 28) {
    ctxB.beginPath();
    ctxB.moveTo(0, y);
    ctxB.lineTo(size * 0.5, y - 16);
    ctxB.lineTo(size, y);
    ctxB.stroke();

    ctxC.beginPath();
    ctxC.moveTo(0, y);
    ctxC.lineTo(size * 0.5, y - 16);
    ctxC.lineTo(size, y);
    ctxC.stroke();
  }
  // Dust in grooves
  const rng = seededRandom(123);
  for (let i = 0; i < 120; i++) {
    ctxC.fillStyle = `rgba(98,88,68,${0.06 + rng() * 0.14})`;
    ctxC.fillRect(rng() * size, rng() * size, 8 + rng() * 14, 4 + rng() * 8);
  }
  return {
    tireColor: configureTex(cCol, { srgb: true, repeatX: 3, repeatY: 1, anisotropy: aniso }),
    tireBump: configureTex(cBmp, { repeatX: 3, repeatY: 1, anisotropy: aniso }),
  };
}

/**
 * Deep fissured conifer/oak tree bark with moss patches.
 */
function buildBarkTextures(aniso: number) {
  const size = 256;
  const [cCol, ctxC] = makeCanvas(size, size);
  const [cBmp, ctxB] = makeCanvas(size, size);
  const rng = seededRandom(6671);

  ctxC.fillStyle = '#4b3b2c';
  ctxC.fillRect(0, 0, size, size);
  ctxB.fillStyle = '#808080';
  ctxB.fillRect(0, 0, size, size);

  for (let i = 0; i < 220; i++) {
    const x = rng() * size;
    const w = 2 + rng() * 7;
    const dark = rng() < 0.6;
    ctxC.fillStyle = dark ? `rgba(38,28,20,${0.35 + rng() * 0.45})` : `rgba(105,82,60,${0.25 + rng() * 0.35})`;
    ctxC.fillRect(x, 0, w, size);
    ctxB.fillStyle = dark ? `rgba(25,25,25,${0.5})` : `rgba(210,210,210,${0.45})`;
    ctxB.fillRect(x, 0, w, size);
  }
  // Subtle green woodland moss streaks
  for (let i = 0; i < 28; i++) {
    ctxC.fillStyle = `rgba(68,88,46,${0.22 + rng() * 0.25})`;
    ctxC.beginPath();
    ctxC.ellipse(rng() * size, rng() * size, 8 + rng() * 14, 16 + rng() * 26, 0, 0, Math.PI * 2);
    ctxC.fill();
  }

  return {
    barkColor: configureTex(cCol, { srgb: true, repeatX: 2, repeatY: 4, anisotropy: aniso }),
    barkBump: configureTex(cBmp, { repeatX: 2, repeatY: 4, anisotropy: aniso }),
  };
}

function buildSimpleBumps(aniso: number) {
  // Barrel rolling hoops & slight denting bump
  const [cBar, ctxBar] = makeCanvas(128, 256);
  ctxBar.fillStyle = '#808080';
  ctxBar.fillRect(0, 0, 128, 256);
  for (const ry of [64, 192]) {
    ctxBar.fillStyle = '#f0f0f0';
    ctxBar.fillRect(0, ry - 8, 128, 16);
    ctxBar.fillStyle = '#303030';
    ctxBar.fillRect(0, ry - 11, 128, 3);
    ctxBar.fillRect(0, ry + 8, 128, 3);
  }
  // Fabric ripstop micro-grid
  const [cFab, ctxFab] = makeCanvas(128, 128);
  ctxFab.fillStyle = '#787878';
  ctxFab.fillRect(0, 0, 128, 128);
  ctxFab.strokeStyle = '#9c9c9c';
  ctxFab.lineWidth = 1;
  for (let i = 0; i < 128; i += 8) {
    ctxFab.beginPath();
    ctxFab.moveTo(i, 0);
    ctxFab.lineTo(i, 128);
    ctxFab.moveTo(0, i);
    ctxFab.lineTo(128, i);
    ctxFab.stroke();
  }
  return {
    barrelBump: configureTex(cBar, { anisotropy: aniso }),
    fabricBump: configureTex(cFab, { repeatX: 4, repeatY: 4, anisotropy: aniso }),
  };
}

/**
 * Alpha-tested layered broad-leaf oak/birch cluster texture (no cartoon spheres!).
 */
function buildLeafClusterTexture(aniso: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const rng = seededRandom(909);
  ctx.clearRect(0, 0, size, size);

  // Fine twig stems
  ctx.strokeStyle = '#3d2f22';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(128, 240);
  ctx.quadraticCurveTo(124, 150, 128, 60);
  ctx.moveTo(126, 175);
  ctx.lineTo(68, 118);
  ctx.moveTo(127, 155);
  ctx.lineTo(192, 108);
  ctx.stroke();

  const greens = ['#324d26', '#3d5e2c', '#4a6b31', '#2c4422', '#577237', '#425928'];
  for (let i = 0; i < 42; i++) {
    const cx = 42 + rng() * 172;
    const cy = 28 + rng() * 175;
    const dist = Math.hypot(cx - 128, cy - 120);
    if (dist > 112) continue;
    const ang = rng() * Math.PI * 2;
    const w = 16 + rng() * 18;
    const h = 9 + rng() * 9;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = greens[Math.floor(rng() * greens.length)];
    ctx.beginPath();
    ctx.ellipse(0, 0, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
    // Leaf vein highlight
    ctx.strokeStyle = 'rgba(130, 158, 78, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-w * 0.7, 0);
    ctx.lineTo(w * 0.7, 0);
    ctx.stroke();
    ctx.restore();
  }

  return configureTex(canvas, { srgb: true, clamp: true, anisotropy: aniso });
}

/**
 * Alpha-tested conifer pine bough cluster texture.
 */
function buildPineBoughTexture(aniso: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const rng = seededRandom(404);
  ctx.clearRect(0, 0, size, size);

  const needles = ['#223823', '#294429', '#1e3220', '#314f2d', '#3a5933'];
  for (let i = 0; i < 210; i++) {
    const ang = Math.PI * 0.1 + rng() * Math.PI * 1.8;
    const len = 28 + rng() * 82;
    const ox = 128 + (rng() - 0.5) * 44;
    const oy = 128 + (rng() - 0.5) * 44;
    ctx.strokeStyle = needles[Math.floor(rng() * needles.length)];
    ctx.lineWidth = 3.2 + rng() * 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(ox + Math.cos(ang) * len, oy + Math.sin(ang) * len);
    ctx.stroke();
  }

  return configureTex(canvas, { srgb: true, clamp: true, anisotropy: aniso });
}

function buildContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const [canvas, ctx] = makeCanvas(size, size);
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.58)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return configureTex(canvas, { clamp: true });
}

/**
 * Natural irregular organic paintball splatter decals with spikes, satellite droplets, and wet highlight.
 */
function buildSplatterVariant(colorHex: string, highlightHex: string, seed: number): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const rng = seededRandom(seed);
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.48;

  // Main jagged paint impact blob
  ctx.fillStyle = colorHex;
  ctx.beginPath();
  const lobes = 22;
  for (let i = 0; i <= lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    const spike = Math.pow(rng(), 2.2) * 34;
    const r = 34 + Math.sin(a * 3 + seed) * 10 + spike;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else {
      const pa = ((i - 0.5) / lobes) * Math.PI * 2;
      const mr = 28 + rng() * 14;
      ctx.quadraticCurveTo(cx + Math.cos(pa) * mr, cy + Math.sin(pa) * mr, x, y);
    }
  }
  ctx.closePath();
  ctx.fill();

  // Radial spray streaks
  for (let i = 0; i < 18; i++) {
    const a = rng() * Math.PI * 2;
    const distStart = 34 + rng() * 16;
    const distEnd = 68 + rng() * 48;
    ctx.strokeStyle = colorHex;
    ctx.lineWidth = 2.5 + rng() * 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * distStart, cy + Math.sin(a) * distStart);
    ctx.lineTo(cx + Math.cos(a) * distEnd, cy + Math.sin(a) * distEnd);
    ctx.stroke();

    // Terminal droplet
    const dr = 3 + rng() * 6.5;
    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * (distEnd + dr * 1.1), cy + Math.sin(a) * (distEnd + dr * 1.1), dr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Satellite scattered micro-droplets
  for (let i = 0; i < 28; i++) {
    const a = rng() * Math.PI * 2;
    const d = 56 + rng() * 62;
    const r = 1.5 + rng() * 5.2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gravity paint drip streaks downward
  for (let d = 0; d < 2 + Math.floor(rng() * 2); d++) {
    const dx = cx + (rng() - 0.5) * 42;
    const dy = cy + 20 + rng() * 12;
    const dripLen = 28 + rng() * 48;
    ctx.fillStyle = colorHex;
    ctx.beginPath();
    ctx.moveTo(dx - 5, dy);
    ctx.lineTo(dx + 5, dy);
    ctx.lineTo(dx + 3, dy + dripLen);
    ctx.arc(dx, dy + dripLen, 4, 0, Math.PI);
    ctx.fill();
  }

  // Subtle wet glossy highlight & cracked gelatin shell rim
  ctx.fillStyle = highlightHex;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.ellipse(cx - 10, cy - 12, 16, 10, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  return configureTex(canvas, { srgb: true, clamp: true });
}

function buildMistPuffTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const rng = seededRandom(7123);
  ctx.clearRect(0, 0, size, size);

  // Layered soft organic fog lobes so mist cards never look like flat circles
  for (let i = 0; i < 9; i++) {
    const cx = 64 + rng() * 128;
    const cy = 78 + rng() * 100;
    const rx = 44 + rng() * 56;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, rx);
    grad.addColorStop(0, 'rgba(232, 228, 212, 0.42)');
    grad.addColorStop(0.5, 'rgba(218, 220, 206, 0.16)');
    grad.addColorStop(1, 'rgba(210, 216, 204, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 1.15, rx * 0.62, (rng() - 0.5) * 0.25, 0, Math.PI * 2);
    ctx.fill();
  }
  return configureTex(canvas, { srgb: true, clamp: true });
}

function buildHazardStripeTexture(aniso: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 64);
  const rng = seededRandom(9941);
  ctx.fillStyle = '#c89a2c';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#1b1d1c';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 56, 64);
    ctx.lineTo(x + 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  // Weathered scuffs & chipping so it looks photographed on a real field barrel
  for (let i = 0; i < 110; i++) {
    ctx.fillStyle = rng() < 0.6 ? 'rgba(65, 58, 46, 0.28)' : 'rgba(130, 124, 108, 0.22)';
    ctx.fillRect(rng() * 256, rng() * 64, 3 + rng() * 14, 2 + rng() * 6);
  }
  return configureTex(canvas, { srgb: true, repeatX: 2, repeatY: 1, anisotropy: aniso });
}

function createStencilTexture(label: string, accentHex: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 192);
  const rng = seededRandom(label.charCodeAt(0) * 97 + label.length * 13);
  ctx.clearRect(0, 0, 512, 192);

  // Subtle distressed painted backing bracket
  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 8;
  ctx.strokeRect(20, 18, 472, 156);

  // Corner tick cuts (military / commercial paintball stencil aesthetic)
  ctx.clearRect(120, 10, 272, 24);
  ctx.clearRect(120, 158, 272, 24);

  // Bold condensed stencil text with subtle dark edge for readability on weathered wood grain
  ctx.font = '800 108px "Barlow Condensed", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(18, 16, 12, 0.62)';
  ctx.strokeText(label, 256, 102);
  ctx.fillStyle = accentHex;
  ctx.fillText(label, 256, 102);

  // Subtle worn paint speckles punched out
  ctx.globalCompositeOperation = 'destination-out';
  ctx.globalAlpha = 1;
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.18 + rng() * 0.45})`;
    ctx.fillRect(rng() * 512, rng() * 192, 2 + rng() * 6, 1.5 + rng() * 4);
  }
  ctx.globalCompositeOperation = 'source-over';
  return configureTex(canvas, { srgb: true, clamp: true });
}

export const PHOTO_TEXTURE_URLS = {
  ground: '/src/assets/images/tex_woodland_ground_1798133785648.jpg',
  wood: '/src/assets/images/tex_weathered_timber_1798133787549.jpg',
  container: '/src/assets/images/tex_corrugated_steel_1798133788629.jpg',
} as const;

export function createTextureBundle(maxAnisotropy: number): TextureBundle {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));
  const ground = buildGroundTextures(aniso);
  const wood = buildWoodTextures(aniso);
  const container = buildContainerTextures(aniso);
  const sandbag = buildSandbagTextures(aniso);
  const tire = buildTireTextures(aniso);
  const bark = buildBarkTextures(aniso);
  const bumps = buildSimpleBumps(aniso);
  const barrelHazard = buildHazardStripeTexture(aniso);
  const leafCluster = buildLeafClusterTexture(aniso);
  const pineBough = buildPineBoughTexture(aniso);
  const contactShadow = buildContactShadowTexture();
  const mistPuff = buildMistPuffTexture();

  const splattersBlue = [
    buildSplatterVariant('#1e78ff', '#9ecaff', 101),
    buildSplatterVariant('#1668eb', '#88beff', 202),
    buildSplatterVariant('#2585ff', '#a8d1ff', 303),
    buildSplatterVariant('#145ad1', '#7ab6ff', 404),
  ];
  const splattersRed = [
    buildSplatterVariant('#e33228', '#ffaba6', 505),
    buildSplatterVariant('#cc261d', '#ff9993', 606),
    buildSplatterVariant('#ef3e34', '#ffb8b3', 707),
    buildSplatterVariant('#b92118', '#ff8e88', 808),
  ];

  const stencilCache = new Map<string, THREE.CanvasTexture>();
  const getStencil = (label: string, accentHex: string): THREE.CanvasTexture => {
    const key = `${label}::${accentHex}`;
    let tex = stencilCache.get(key);
    if (!tex) {
      tex = createStencilTexture(label, accentHex);
      stencilCache.set(key, tex);
    }
    return tex;
  };

  const all: THREE.Texture[] = [
    ground.groundColor,
    ground.groundBump,
    ground.groundRoughness,
    wood.woodColor,
    wood.woodBump,
    wood.woodRoughness,
    container.containerColor,
    container.containerBump,
    container.containerRoughness,
    sandbag.sandbagColor,
    sandbag.sandbagBump,
    tire.tireColor,
    tire.tireBump,
    bark.barkColor,
    bark.barkBump,
    bumps.barrelBump,
    barrelHazard,
    bumps.fabricBump,
    leafCluster,
    pineBough,
    contactShadow,
    mistPuff,
    ...splattersBlue,
    ...splattersRed,
  ];

  let disposed = false;
  const bundle: TextureBundle = {
    ...ground,
    ...wood,
    ...container,
    ...sandbag,
    ...tire,
    ...bark,
    ...bumps,
    barrelHazard,
    leafCluster,
    pineBough,
    contactShadow,
    mistPuff,
    splattersBlue,
    splattersRed,
    getStencil,
    loadPhotoMaps: (onLoaded) => {
      const loader = new THREE.TextureLoader();
      const apply = (
        kind: 'ground' | 'wood' | 'container',
        url: string,
        repX: number,
        repY: number,
      ) => {
        loader.load(
          url,
          (tex) => {
            if (disposed) {
              tex.dispose();
              return;
            }
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.wrapS = THREE.RepeatWrapping;
            tex.wrapT = THREE.RepeatWrapping;
            tex.repeat.set(repX, repY);
            tex.anisotropy = aniso;
            tex.needsUpdate = true;
            all.push(tex);
            if (kind === 'ground') bundle.groundColor = tex;
            else if (kind === 'wood') bundle.woodColor = tex;
            else bundle.containerColor = tex;
            onLoaded(kind, tex);
          },
          undefined,
          () => {
            // Keep procedural fallback silently if a texture cannot load
          },
        );
      };
      apply('ground', PHOTO_TEXTURE_URLS.ground, 26, 26);
      apply('wood', PHOTO_TEXTURE_URLS.wood, 1.35, 1.0);
      apply('container', PHOTO_TEXTURE_URLS.container, 1.6, 1.0);
    },
    dispose: () => {
      disposed = true;
      all.forEach((t) => t.dispose());
      stencilCache.forEach((t) => t.dispose());
      stencilCache.clear();
    },
  };

  return bundle;
}
