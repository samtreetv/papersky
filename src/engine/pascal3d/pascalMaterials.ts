// Procedural PBR Material Library for Pascal3D
// Synthesizes crisp tiled CanvasTexture albedo + bump/roughness maps so architectural
// surfaces have tactile grain, mortar joints, timber slats, and metallic sheen with zero external assets.

import * as THREE from 'three';
import type { PascalMaterialId } from './pascalSchema';

export interface PascalFabricUniforms {
  uFabricAnim: { value: THREE.Vector4 }; // x=reliefScale, y=shearWave, z=phase, w=weaveEnergy
  uFabricStyle: { value: THREE.Vector4 }; // x=fabricIndex, y=weaveScale, z=sheenIntensity, w=ditherShift
  uFabricSheen: { value: THREE.Color };
  uPlayerPos: { value: THREE.Vector3 };
}

export interface PascalMaterialSet {
  materials: Record<PascalMaterialId, THREE.MeshStandardMaterial>;
  glass: THREE.MeshPhysicalMaterial;
  water: THREE.MeshStandardMaterial;
  waterUniforms: { uTime: { value: number } };
  fabricUniforms: PascalFabricUniforms;
  foliagePrimary: THREE.MeshStandardMaterial;
  foliageSecondary: THREE.MeshStandardMaterial;
  bark: THREE.MeshStandardMaterial;
  beaconIdle: THREE.MeshStandardMaterial;
  beaconActive: THREE.MeshStandardMaterial;
  lanternGlow: THREE.MeshStandardMaterial;
  avatarCloak: THREE.MeshStandardMaterial;
  avatarAccent: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  anisotropy: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function buildTravertineTextures(aniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const [cCol, col] = makeCanvas(size);
  const [cBmp, bmp] = makeCanvas(size);
  const rnd = mulberry32(101);

  col.fillStyle = '#ddd1bc';
  col.fillRect(0, 0, size, size);
  bmp.fillStyle = '#c8c8c8';
  bmp.fillRect(0, 0, size, size);

  // Ashlar stone courses with mineral veins
  const rows = 4;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const cols = 2;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset;
      const tone = 212 + Math.floor((rnd() - 0.5) * 18);
      col.fillStyle = `rgb(${tone + 8}, ${tone - 3}, ${tone - 22})`;
      col.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
      const bVal = 188 + Math.floor((rnd() - 0.5) * 28);
      bmp.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bmp.fillRect(x + 2, y + 2, colW - 4, rowH - 4);
    }
    // Horizontal sedimentary veining
    for (let v = 0; v < 22; v++) {
      const vy = y + rnd() * rowH;
      col.fillStyle = rnd() > 0.5 ? 'rgba(148,130,104,0.14)' : 'rgba(252,246,236,0.16)';
      col.fillRect(0, vy, size, 1 + rnd() * 2);
      bmp.fillStyle = 'rgba(110,110,110,0.16)';
      bmp.fillRect(0, vy, size, 1);
    }
    // Mortar line
    col.fillStyle = 'rgba(98,86,70,0.42)';
    col.fillRect(0, y, size, 2);
    bmp.fillStyle = '#404040';
    bmp.fillRect(0, y, size, 2);
  }

  return {
    map: finalizeTexture(cCol, true, 0.35, 0.35, aniso),
    bump: finalizeTexture(cBmp, false, 0.35, 0.35, aniso),
  };
}

function buildConcreteTextures(aniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const [cCol, col] = makeCanvas(size);
  const [cBmp, bmp] = makeCanvas(size);
  const rnd = mulberry32(202);

  col.fillStyle = '#a5aaa9';
  col.fillRect(0, 0, size, size);
  bmp.fillStyle = '#b4b4b4';
  bmp.fillRect(0, 0, size, size);

  // Subtle architectural formwork planks
  const boards = 6;
  const bh = size / boards;
  for (let i = 0; i < boards; i++) {
    const y = i * bh;
    const shade = 154 + Math.floor((rnd() - 0.5) * 16);
    col.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 3})`;
    col.fillRect(0, y + 1, size, bh - 2);
    col.fillStyle = 'rgba(55,60,64,0.34)';
    col.fillRect(0, y, size, 1.5);
    bmp.fillStyle = '#505050';
    bmp.fillRect(0, y, size, 2);
  }

  // Fine mineral speckle
  for (let i = 0; i < 900; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const a = 0.05 + rnd() * 0.09;
    col.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(40,44,48,${a})`;
    col.fillRect(x, y, 2, 2);
    bmp.fillStyle = rnd() > 0.5 ? 'rgba(220,220,220,0.22)' : 'rgba(90,90,90,0.22)';
    bmp.fillRect(x, y, 2, 2);
  }

  // Tie-rod architectural dots
  for (const [tx, ty] of [
    [64, 64],
    [192, 64],
    [64, 192],
    [192, 192],
  ]) {
    col.fillStyle = 'rgba(58,62,66,0.55)';
    col.beginPath();
    col.arc(tx, ty, 3.2, 0, Math.PI * 2);
    col.fill();
    bmp.fillStyle = '#202020';
    bmp.beginPath();
    bmp.arc(tx, ty, 3.5, 0, Math.PI * 2);
    bmp.fill();
  }

  return {
    map: finalizeTexture(cCol, true, 0.38, 0.38, aniso),
    bump: finalizeTexture(cBmp, false, 0.38, 0.38, aniso),
  };
}

function buildCedarTextures(aniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const [cCol, col] = makeCanvas(size);
  const [cBmp, bmp] = makeCanvas(size);
  const rnd = mulberry32(303);

  const slats = 10;
  const sw = size / slats;
  for (let i = 0; i < slats; i++) {
    const x = i * sw;
    const r = 166 + Math.floor((rnd() - 0.5) * 28);
    const g = 104 + Math.floor((rnd() - 0.5) * 18);
    const b = 64 + Math.floor((rnd() - 0.5) * 14);
    col.fillStyle = `rgb(${r},${g},${b})`;
    col.fillRect(x + 2, 0, sw - 3, size);
    bmp.fillStyle = '#d4d4d4';
    bmp.fillRect(x + 2, 0, sw - 3, size);

    // Grain streaks
    for (let k = 0; k < 14; k++) {
      col.fillStyle = rnd() > 0.5 ? 'rgba(80,40,18,0.16)' : 'rgba(230,175,125,0.14)';
      col.fillRect(x + 2 + rnd() * (sw - 4), 0, 1.3, size);
    }

    // Shadow reveal groove
    col.fillStyle = '#3b2416';
    col.fillRect(x, 0, 2.5, size);
    bmp.fillStyle = '#181818';
    bmp.fillRect(x, 0, 3, size);
  }

  return {
    map: finalizeTexture(cCol, true, 0.45, 0.45, aniso),
    bump: finalizeTexture(cBmp, false, 0.45, 0.45, aniso),
  };
}

function buildPlasterTextures(aniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const [cCol, col] = makeCanvas(size);
  const [cBmp, bmp] = makeCanvas(size);
  const rnd = mulberry32(404);

  col.fillStyle = '#ece5d8';
  col.fillRect(0, 0, size, size);
  bmp.fillStyle = '#bcbcbc';
  bmp.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const rad = 10 + rnd() * 28;
    const grad = col.createRadialGradient(x, y, 1, x, y, rad);
    grad.addColorStop(0, rnd() > 0.5 ? 'rgba(255,252,245,0.12)' : 'rgba(182,168,146,0.10)');
    grad.addColorStop(1, 'rgba(236,229,216,0)');
    col.fillStyle = grad;
    col.fillRect(x - rad, y - rad, rad * 2, rad * 2);

    bmp.fillStyle = rnd() > 0.5 ? 'rgba(210,210,210,0.08)' : 'rgba(140,140,140,0.08)';
    bmp.beginPath();
    bmp.arc(x, y, rad * 0.5, 0, Math.PI * 2);
    bmp.fill();
  }

  return {
    map: finalizeTexture(cCol, true, 0.35, 0.35, aniso),
    bump: finalizeTexture(cBmp, false, 0.35, 0.35, aniso),
  };
}

function buildSlateTextures(aniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const [cCol, col] = makeCanvas(size);
  const [cBmp, bmp] = makeCanvas(size);
  const rnd = mulberry32(505);

  col.fillStyle = '#383e46';
  col.fillRect(0, 0, size, size);
  bmp.fillStyle = '#909090';
  bmp.fillRect(0, 0, size, size);

  const tiles = 4;
  const tw = size / tiles;
  for (let y = 0; y < tiles; y++) {
    for (let x = 0; x < tiles; x++) {
      const v = 54 + Math.floor((rnd() - 0.5) * 16);
      col.fillStyle = `rgb(${v}, ${v + 5}, ${v + 12})`;
      col.fillRect(x * tw + 2, y * tw + 2, tw - 4, tw - 4);
      const bv = 155 + Math.floor((rnd() - 0.5) * 30);
      bmp.fillStyle = `rgb(${bv},${bv},${bv})`;
      bmp.fillRect(x * tw + 2, y * tw + 2, tw - 4, tw - 4);
    }
  }
  col.strokeStyle = 'rgba(22,25,30,0.7)';
  col.lineWidth = 2;
  for (let i = 0; i <= tiles; i++) {
    col.beginPath();
    col.moveTo(i * tw, 0);
    col.lineTo(i * tw, size);
    col.stroke();
    col.beginPath();
    col.moveTo(0, i * tw);
    col.lineTo(size, i * tw);
    col.stroke();
  }

  return {
    map: finalizeTexture(cCol, true, 0.45, 0.45, aniso),
    bump: finalizeTexture(cBmp, false, 0.45, 0.45, aniso),
  };
}

function buildOakTextures(aniso: number): {
  map: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const size = 256;
  const [cCol, col] = makeCanvas(size);
  const [cBmp, bmp] = makeCanvas(size);
  const rnd = mulberry32(606);

  const planks = 8;
  const ph = size / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * ph;
    const r = 198 + Math.floor((rnd() - 0.5) * 20);
    const g = 160 + Math.floor((rnd() - 0.5) * 18);
    const b = 112 + Math.floor((rnd() - 0.5) * 14);
    col.fillStyle = `rgb(${r},${g},${b})`;
    col.fillRect(0, y + 1, size, ph - 2);
    bmp.fillStyle = '#c8c8c8';
    bmp.fillRect(0, y + 1, size, ph - 2);
    for (let k = 0; k < 10; k++) {
      col.fillStyle = rnd() > 0.5 ? 'rgba(110,75,40,0.12)' : 'rgba(245,220,180,0.12)';
      col.fillRect(0, y + 2 + rnd() * (ph - 4), size, 1.2);
    }
    col.fillStyle = 'rgba(78,56,34,0.42)';
    col.fillRect(0, y, size, 1.5);
    bmp.fillStyle = '#404040';
    bmp.fillRect(0, y, size, 2);
  }

  return {
    map: finalizeTexture(cCol, true, 0.42, 0.42, aniso),
    bump: finalizeTexture(cBmp, false, 0.42, 0.42, aniso),
  };
}

export function createPascalMaterialSet(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
): PascalMaterialSet {
  const aniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const textures: THREE.Texture[] = [];

  const trav = buildTravertineTextures(aniso);
  const conc = buildConcreteTextures(aniso);
  const ced = buildCedarTextures(aniso);
  const plas = buildPlasterTextures(aniso);
  const slat = buildSlateTextures(aniso);
  const oak = buildOakTextures(aniso);

  textures.push(
    trav.map,
    trav.bump,
    conc.map,
    conc.bump,
    ced.map,
    ced.bump,
    plas.map,
    plas.bump,
    slat.map,
    slat.bump,
    oak.map,
    oak.bump,
  );

  const materials: Record<PascalMaterialId, THREE.MeshStandardMaterial> = {
    travertine: new THREE.MeshStandardMaterial({
      map: trav.map,
      bumpMap: trav.bump,
      bumpScale: 0.035,
      roughness: 0.72,
      metalness: 0.04,
      envMapIntensity: 0.9,
    }),
    concrete: new THREE.MeshStandardMaterial({
      map: conc.map,
      bumpMap: conc.bump,
      bumpScale: 0.04,
      roughness: 0.82,
      metalness: 0.05,
      envMapIntensity: 0.75,
    }),
    cedar: new THREE.MeshStandardMaterial({
      map: ced.map,
      bumpMap: ced.bump,
      bumpScale: 0.06,
      roughness: 0.68,
      metalness: 0.02,
      envMapIntensity: 0.85,
    }),
    plaster: new THREE.MeshStandardMaterial({
      map: plas.map,
      bumpMap: plas.bump,
      bumpScale: 0.022,
      roughness: 0.86,
      metalness: 0.0,
      envMapIntensity: 0.7,
    }),
    slate: new THREE.MeshStandardMaterial({
      map: slat.map,
      bumpMap: slat.bump,
      bumpScale: 0.045,
      roughness: 0.54,
      metalness: 0.14,
      envMapIntensity: 1.05,
    }),
    oak: new THREE.MeshStandardMaterial({
      map: oak.map,
      bumpMap: oak.bump,
      bumpScale: 0.03,
      roughness: 0.56,
      metalness: 0.04,
      envMapIntensity: 0.95,
    }),
    bronze: new THREE.MeshStandardMaterial({
      color: new THREE.Color('#5a4b3f'),
      roughness: 0.28,
      metalness: 0.86,
      envMapIntensity: 1.35,
    }),
  };

  // Architectural curtain-wall glass (software-GL safe)
  const glass = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#cbe3ef'),
    roughness: 0.08,
    metalness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.62,
    opacity: isSoftwareGl ? 0.34 : 0.42,
    transparent: true,
    ior: 1.48,
    reflectivity: 0.9,
    envMapIntensity: 1.4,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // Animated reflecting pool water using onBeforeCompile on MeshStandardMaterial
  // so it preserves full PBR sky/environment reflections & shadows!
  const waterUniforms = { uTime: { value: 0 } };
  const water = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#2d6b7c'),
    roughness: 0.12,
    metalness: 0.32,
    envMapIntensity: 1.65,
    transparent: true,
    opacity: 0.88,
  });
  water.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterUniforms.uTime;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         varying vec2 vWaterPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vWaterPos = position.xz;
         float w1 = sin(position.x * 16.0 + uTime * 1.5) * cos(position.z * 14.5 - uTime * 1.15);
         float w2 = sin((position.x + position.z) * 24.0 - uTime * 2.1);
         transformed.y += (w1 * 0.012 + w2 * 0.006);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         varying vec2 vWaterPos;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         float ripple = sin(vWaterPos.x * 26.0 + uTime * 1.8) * sin(vWaterPos.y * 24.0 - uTime * 1.5);
         float ripple2 = cos((vWaterPos.x - vWaterPos.y) * 19.0 + uTime * 1.2);
         diffuseColor.rgb += vec3(0.055, 0.11, 0.14) * max(0.0, ripple * 0.65 + ripple2 * 0.35);`,
      );
  };

  const foliagePrimary = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4f7e53'),
    roughness: 0.78,
    metalness: 0.02,
    envMapIntensity: 0.65,
  });

  const foliageSecondary = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c86b4a'),
    roughness: 0.74,
    metalness: 0.02,
    envMapIntensity: 0.7,
  });

  const bark = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#5a4638'),
    roughness: 0.9,
    metalness: 0.0,
    envMapIntensity: 0.45,
  });

  const beaconIdle = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d8b46a'),
    emissive: new THREE.Color('#b6782a'),
    emissiveIntensity: 0.85,
    roughness: 0.22,
    metalness: 0.65,
    envMapIntensity: 1.4,
  });

  const beaconActive = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9ff5c4'),
    emissive: new THREE.Color('#3fd98a'),
    emissiveIntensity: 1.65,
    roughness: 0.16,
    metalness: 0.45,
    envMapIntensity: 1.5,
  });

  const lanternGlow = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#fff2d4'),
    emissive: new THREE.Color('#ffbf62'),
    emissiveIntensity: 1.4,
    roughness: 0.35,
    metalness: 0.0,
  });

  const avatarCloak = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#232c36'),
    roughness: 0.65,
    metalness: 0.12,
    envMapIntensity: 0.9,
  });

  const avatarAccent = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#e8c37a'),
    emissive: new THREE.Color('#8e6426'),
    emissiveIntensity: 0.35,
    roughness: 0.3,
    metalness: 0.7,
    envMapIntensity: 1.25,
  });

  // Shared Closed-Loop Adaptive Fabric Uniforms injected via onBeforeCompile
  // Preserves full PBR shadows, bump maps, and RoomEnvironment reflections!
  const fabricUniforms: PascalFabricUniforms = {
    uFabricAnim: { value: new THREE.Vector4(1.0, 0.15, 0.0, 0.35) },
    uFabricStyle: { value: new THREE.Vector4(0.0, 1.1, 0.35, 0.0) },
    uFabricSheen: { value: new THREE.Color('#f5efe0') },
    uPlayerPos: { value: new THREE.Vector3(0, 0, 0) },
  };

  const attachFabricPbr = (mat: THREE.MeshStandardMaterial, isCloak: boolean) => {
    const strength = isCloak ? '1.0' : '0.46';
    mat.customProgramCacheKey = () => (isCloak ? 'pascal-fabric-cloak-v1' : 'pascal-fabric-arch-v1');
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uFabricAnim = fabricUniforms.uFabricAnim;
      shader.uniforms.uFabricStyle = fabricUniforms.uFabricStyle;
      shader.uniforms.uFabricSheen = fabricUniforms.uFabricSheen;
      shader.uniforms.uPlayerPos = fabricUniforms.uPlayerPos;

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform vec4 uFabricAnim;
           uniform vec3 uPlayerPos;
           varying vec3 vFabWorldPos;
           varying float vFabProx;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           vec4 fabWp = modelMatrix * vec4(transformed, 1.0);
           float fabDist = length(fabWp.xyz - uPlayerPos);
           vFabProx = clamp(1.0 - fabDist / 11.0, 0.0, 1.0);
           ${
             isCloak
               ? `float hemWeight = clamp(0.5 - position.y, 0.0, 1.0);
                  float cWave = sin(uFabricAnim.z * 1.15 + position.x * 8.0 + position.z * 6.0);
                  transformed.x += cWave * uFabricAnim.y * 0.055 * hemWeight;
                  transformed.z += cos(uFabricAnim.z * 0.9 + position.y * 5.0) * uFabricAnim.y * 0.055 * hemWeight;
                  transformed.y *= mix(1.0, max(0.75, uFabricAnim.x), 0.16);`
               : `float archWave = sin(uFabricAnim.z * 0.6 + fabWp.x * 1.4 + fabWp.z * 1.4 + fabWp.y * 2.2);
                  transformed += normal * archWave * uFabricAnim.y * 0.012 * (0.25 + vFabProx * 0.75);`
           }
           vFabWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform vec4 uFabricAnim;
           uniform vec4 uFabricStyle;
           uniform vec3 uFabricSheen;
           varying vec3 vFabWorldPos;
           varying float vFabProx;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           {
             int fId = int(floor(uFabricStyle.x + 0.5));
             float wScale = max(0.35, uFabricStyle.y);
             float energy = clamp(uFabricAnim.w, 0.0, 1.5);
             float phase = uFabricAnim.z;
             vec2 fc = (vFabWorldPos.xz + vec2(vFabWorldPos.y * 0.72, -vFabWorldPos.y * 0.58)) * 5.5 * wScale;
             float weave = 0.0;
             if (fId == 0) {
               weave = (sin(fc.y * 4.0) * 0.65 + sin(fc.x * 1.7) * 0.35) * 0.09;
             } else if (fId == 1) {
               weave = (sin((fc.x + fc.y) * 4.8 + phase * 0.45) * 0.65 + cos((fc.x - fc.y) * 3.0) * 0.35) * 0.11;
             } else if (fId == 2) {
               weave = (sin(fc.x * 5.5 + sin(fc.y) * 0.6) * sin(fc.y * 5.5)) * 0.12;
             } else if (fId == 3) {
               float st = fract(sin(dot(floor(fc * 2.4), vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
               weave = st * 0.15;
             } else if (fId == 4) {
               vec2 cell = abs(fract(fc * 0.65) - 0.5);
               float wire = 1.0 - smoothstep(0.06, 0.16, min(cell.x, cell.y));
               weave = (wire - 0.35) * 0.18;
             } else {
               weave = sin(fc.x * 2.4 + phase * 0.4) * cos(fc.y * 2.4 - phase * 0.3) * 0.12;
             }
             float mixAmt = ${strength} * (0.42 + vFabProx * 0.58);
             float dGrain = (fract(sin(dot(floor(gl_FragCoord.xy * 0.5), vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * uFabricStyle.w * 0.22;
             diffuseColor.rgb *= (1.0 + weave * (0.45 + energy * 0.6) * mixAmt + dGrain * mixAmt);
             if (fId == 5) {
               vec3 irid = 0.5 + 0.5 * cos(phase * 0.35 + vFabWorldPos.y * 0.8 + vec3(0.0, 2.094, 4.188));
               diffuseColor.rgb = mix(diffuseColor.rgb, irid, 0.18 * uFabricStyle.z * mixAmt);
             }
             diffuseColor.rgb += uFabricSheen * uFabricStyle.z * (0.06 + energy * 0.08) * mixAmt;
           }`,
        );
    };
  };

  // Attach adaptive fabric shader extension to architectural finishes & playable avatar cloak
  attachFabricPbr(materials.travertine, false);
  attachFabricPbr(materials.concrete, false);
  attachFabricPbr(materials.cedar, false);
  attachFabricPbr(materials.plaster, false);
  attachFabricPbr(materials.slate, false);
  attachFabricPbr(materials.oak, false);
  attachFabricPbr(materials.bronze, false);
  attachFabricPbr(avatarCloak, true);

  const allMaterials: THREE.Material[] = [
    ...Object.values(materials),
    glass,
    water,
    foliagePrimary,
    foliageSecondary,
    bark,
    beaconIdle,
    beaconActive,
    lanternGlow,
    avatarCloak,
    avatarAccent,
  ];

  return {
    materials,
    glass,
    water,
    waterUniforms,
    fabricUniforms,
    foliagePrimary,
    foliageSecondary,
    bark,
    beaconIdle,
    beaconActive,
    lanternGlow,
    avatarCloak,
    avatarAccent,
    textures,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
