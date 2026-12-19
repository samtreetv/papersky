// Spatial-Glyph Codec, Multi-Solver 2D Physics Engine, 16-Ink Oklab Dither LUT,
// Pointillism 1.0 Blue-Noise Tile Generator, and Weightroom Quantization Telemetry.
// Synthesizes engineering primitives from The Road (BARS), Ride 24, The Weightroom, and Apple Park.

import type { WorldMapId } from './deckSystem';
import { sampleHandSpatialField } from './handKitEngine';
import { sampleLumenFieldAt } from './lumenEngine';

export type ViewportProjectionMode = 'webgl' | 'oklab' | 'glyph2d';
export type SpatialSolverId = 'world-room' | 'road' | 'ride' | 'rigid2d' | 'hand' | 'lumen';
export type GlyphSynthMode = 'grammar' | 'braille' | 'contour' | 'kinetic' | 'certainty';
export type CellBitDepth = 2 | 4 | 6 | 8;
export type DitherKernelId = 'blue' | 'ordered' | 'grain' | 'none';
export type OklabInkPresetId = 'Night' | 'Neon' | 'Earth' | 'Paper' | 'Mono' | 'OpenDoc';
export type ResolutionTier = 96 | 144 | 240 | 360 | 480;
export type EpistemicCertainty = 'documented' | 'reconstructed' | 'unknown';

// ── Path B: Locked 1-Byte-Per-Cell Predetermined 2D Grammar ──────────────────
// Bits 7..4 (4 bits): Quantized elevation / density (0..15)
// Bits 3..2 (2 bits): Material Texture Class (0=void, 1=solid, 2=fluid, 3=air)
// Bits 1..0 (2 bits): Epistemic / Entity Tag (0=unknown, 1=reconstructed, 2=documented, 3=entity)
export type CellMaterialClass = 0 | 1 | 2 | 3;

export const CELL_MATERIAL_LABELS: Record<CellMaterialClass, string> = {
  0: 'Void / Negative Space',
  1: 'Solid / Stone & Structure',
  2: 'Fluid / Water & Wave',
  3: 'Air / Thermal & Kinetic',
};

export function packPredeterminedCellByte(
  density01: number,
  material: CellMaterialClass,
  certainty: EpistemicCertainty,
  isEntity = false,
): number {
  const q4 = Math.max(0, Math.min(15, Math.round(density01 * 15)));
  const tag2 = isEntity
    ? 3
    : certainty === 'documented'
      ? 2
      : certainty === 'reconstructed'
        ? 1
        : 0;
  return ((q4 & 0x0f) << 4) | ((material & 0x03) << 2) | (tag2 & 0x03);
}

export function unpackPredeterminedCellByte(byte: number): {
  density: number;
  material: CellMaterialClass;
  certainty: EpistemicCertainty;
  isEntity: boolean;
} {
  const q4 = (byte >> 4) & 0x0f;
  const material = ((byte >> 2) & 0x03) as CellMaterialClass;
  const tag2 = byte & 0x03;
  return {
    density: q4 / 15,
    material,
    certainty: tag2 === 2 || tag2 === 3 ? 'documented' : tag2 === 1 ? 'reconstructed' : 'unknown',
    isEntity: tag2 === 3,
  };
}

export interface WorldRoom2DContext {
  realm: 'paper-sky' | 'sanctuary' | 'pascal3d';
  worldMap: WorldMapId;
  wind: number;
  timeOfDay: number;
  weather: string;
}

export const DEFAULT_WORLD_ROOM_CONTEXT: WorldRoom2DContext = {
  realm: 'paper-sky',
  worldMap: 'virginia',
  wind: 0.4,
  timeOfDay: 11.5,
  weather: 'clear',
};

export interface SpatialLabConfig {
  solver: SpatialSolverId;
  viewMode: 'glyph' | 'oklab';
  synthMode: GlyphSynthMode;
  bitsPerCell: CellBitDepth;
  inkPreset: OklabInkPresetId;
  ditherKernel: DitherKernelId;
  calmPenalty: number; // 0.0..1.5 (Ride 24 Oklab pair distance penalty)
  resolutionTier: ResolutionTier;
  certaintyLens: boolean;
  invert?: boolean;
  // Ride / Road / World physics tuning
  gravity: number; // 3..20
  vmax: number; // 10..60
  leanAssist: number; // 0..1
  lift: number; // 0..1 camera altitude morph
  restitution: number; // 0.1..0.95 for rigid2d
}

export const DEFAULT_SPATIAL_LAB_CONFIG: SpatialLabConfig = {
  solver: 'world-room',
  viewMode: 'glyph',
  synthMode: 'grammar',
  bitsPerCell: 8,
  inkPreset: 'Paper',
  ditherKernel: 'blue',
  calmPenalty: 0.4,
  resolutionTier: 240,
  certaintyLens: false,
  invert: false,
  gravity: 9.8,
  vmax: 34,
  leanAssist: 0.6,
  lift: 0.14,
  restitution: 0.55,
};

// 16-Ink Palettes (Ride 24 + Apple Park + OpenDoc)
export const OKLAB_INK_PRESETS: Record<OklabInkPresetId, string[]> = {
  Night: [
    '#06070b', '#10142a', '#1d2447', '#2a1633',
    '#0f2e2c', '#3a4151', '#2d4fe0', '#19a7d6',
    '#27c4a8', '#58d65a', '#f2c230', '#ff7a2e',
    '#f0413f', '#d63fae', '#8b5cf6', '#f4f0e6',
  ],
  Neon: [
    '#050508', '#0d0b1f', '#1a0f33', '#22103f',
    '#0a1f2e', '#262a40', '#4d6bff', '#00e5ff',
    '#00ff9c', '#b6ff00', '#fff200', '#ff9e00',
    '#ff2e63', '#ff00c8', '#9d4dff', '#ffffff',
  ],
  Earth: [
    '#0b0a08', '#1b1712', '#2b241b', '#3a3025',
    '#24301f', '#4a4a3a', '#2f5a5a', '#6b8f8a',
    '#4f6b3a', '#7a8f4a', '#c9a45c', '#c96a3b',
    '#a0522d', '#8c6b3f', '#6b5a3e', '#efe6d2',
  ],
  Paper: [
    '#141416', '#2a2a2e', '#55565c', '#8e9096',
    '#c9c9cc', '#ecebe7', '#ffffff', '#c9a57a',
    '#8a6a4a', '#4b86b4', '#8cc2de', '#e9b949',
    '#d9524a', '#f2cfb0', '#3f9e6e', '#8a5cd8',
  ],
  Mono: Array.from({ length: 16 }, (_, i) => {
    const h = Math.round(i * 17).toString(16).padStart(2, '0');
    return `#${h}${h}${h}`;
  }),
  OpenDoc: [
    '#020a86', '#0b1aa8', '#1a33c4', '#36367f',
    '#5a6fe4', '#b9c3f2', '#e9dcff', '#fff3d2',
    '#ffd56a', '#f2b066', '#e4903f', '#c8691d',
    '#983d14', '#c8341c', '#6a3a08', '#2b1203',
  ],
};

// ── Deterministic Void-and-Cluster Blue Noise (64×64 & 32×32) ─────────────────
function buildBlueNoise(N: number, sigma: number, R: number, seedInit: number): Float32Array {
  const n = N * N;
  const kernel: number[] = [];
  for (let y = -R; y <= R; y++) {
    for (let x = -R; x <= R; x++) {
      kernel.push(y, x, Math.exp(-(x * x + y * y) / (2 * sigma * sigma)));
    }
  }
  const energy = new Float32Array(n);
  const placed = new Uint8Array(n);
  const out = new Float32Array(n);
  let s = seedInit;
  const rnd = () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 12345) | 0;
    return (s >>> 0) / 4294967296;
  };
  for (let i = 0; i < n; i++) energy[i] = rnd() * 1e-4;
  for (let k = 0; k < n; k++) {
    let best = -1;
    let bestVal = 1e9;
    for (let i = 0; i < n; i++) {
      if (!placed[i] && energy[i] < bestVal) {
        bestVal = energy[i];
        best = i;
      }
    }
    placed[best] = 1;
    out[best] = (k + 0.5) / n;
    const bx = best % N;
    const by = (best - bx) / N;
    for (let j = 0; j < kernel.length; j += 3) {
      const yy = ((by + kernel[j]) % N + N) % N;
      const xx = ((bx + kernel[j + 1]) % N + N) % N;
      energy[yy * N + xx] += kernel[j + 2];
    }
  }
  return out;
}

let cachedBN64: Float32Array | null = null;
let cachedBN32: Float32Array | null = null;

export function getBlueNoise64(): Float32Array {
  if (!cachedBN64) cachedBN64 = buildBlueNoise(64, 1.6, 5, 99);
  return cachedBN64;
}

export function getBlueNoise32(): Float32Array {
  if (!cachedBN32) cachedBN32 = buildBlueNoise(32, 1.5, 4, 11);
  return cachedBN32;
}

const BAYER_8X8 = [
  0, 32, 8, 40, 2, 34, 10, 42,
  48, 16, 56, 24, 50, 18, 58, 26,
  12, 44, 4, 36, 14, 46, 6, 38,
  60, 28, 52, 20, 62, 30, 54, 22,
  3, 35, 11, 43, 1, 33, 9, 41,
  51, 19, 59, 27, 49, 17, 57, 25,
  15, 47, 7, 39, 13, 45, 5, 37,
  63, 31, 55, 23, 61, 29, 53, 21,
];

export function buildThresholdTable(kernel: DitherKernelId, out?: Float32Array): Float32Array {
  const th = out ?? new Float32Array(4096);
  if (kernel === 'blue') {
    th.set(getBlueNoise64());
  } else if (kernel === 'none') {
    th.fill(0.5);
  } else if (kernel === 'ordered') {
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        th[(y << 6) | x] = (BAYER_8X8[((y & 7) << 3) | (x & 7)] + 0.5) / 64;
      }
    }
  } else {
    for (let i = 0; i < 4096; i++) th[i] = Math.random();
  }
  return th;
}

// ── Pointillism 1.0 Blue-Noise CSS Tile Generator (Apple Park Ethos) ──────────
export interface PointillismTiles {
  grain: string;
  glow: string;
  shade: string;
  fade: string;
}

const pointillismCache: Partial<Record<'light' | 'dark', PointillismTiles>> = {};

export function getPointillismTiles(dark: boolean): PointillismTiles {
  const key = dark ? 'dark' : 'light';
  const existing = pointillismCache[key];
  if (existing) return existing;
  if (typeof document === 'undefined') {
    return { grain: 'none', glow: 'none', shade: 'none', fade: 'none' };
  }
  const B = getBlueNoise32();
  const T = (x: number, y: number, o = 0) => B[((y + o) & 31) * 32 + ((x + o * 3) & 31)];
  const ss = (t: number) => t * t * (3 - 2 * t);
  const makeTile = (
    w: number,
    h: number,
    fn: (x: number, y: number) => [number, number, number, number?] | null,
  ) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) return 'none';
    const im = g.createImageData(w, h);
    const p = im.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = fn(x, y);
        if (v) {
          const o = (y * w + x) * 4;
          p[o] = v[0];
          p[o + 1] = v[1];
          p[o + 2] = v[2];
          p[o + 3] = v[3] ?? 255;
        }
      }
    }
    g.putImageData(im, 0, 0);
    return `url(${c.toDataURL()})`;
  };

  const A: [number, number, number] = dark ? [85, 86, 92] : [201, 201, 204];
  const W: [number, number, number] = dark ? [138, 106, 74] : [201, 165, 122];
  const L: [number, number, number] = dark ? [142, 144, 150] : [255, 255, 255];
  const D: [number, number, number] = [20, 20, 22];

  const tiles: PointillismTiles = {
    grain: makeTile(64, 64, (x, y) => {
      const t = T(x, y, 0);
      return t < (dark ? 0.055 : 0.065) ? A : t > (dark ? 0.96 : 0.95) ? W : null;
    }),
    glow: makeTile(64, 64, (x, y) => (T(x, y, 5) < (dark ? 0.045 : 0.22) ? L : null)),
    shade: makeTile(64, 64, (x, y) => (T(x, y, 9) < 0.3 ? D : null)),
    fade: makeTile(8, 96, (x, y) => (T(x, y, 3) < ss(y / 95) * 0.85 ? [255, 255, 255] : null)),
  };
  pointillismCache[key] = tiles;
  return tiles;
}

// ── Oklab 12-Bit RGB444 Optical Two-Ink Mixer (Ride 24 & Apple Park) ─────────
const srgbToLin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

function linToOklab(r: number, g: number, b: number): [number, number, number] {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export class OklabInkDitherer {
  private preset: OklabInkPresetId = 'Night';
  private calmPenalty = 0.4;
  private inkRgb: [number, number, number][] = [];
  private inkLin: [number, number, number][] = [];
  private inkLab: [number, number, number][] = [];
  private lut = new Uint32Array(4096);

  constructor(preset: OklabInkPresetId = 'Night', calmPenalty = 0.4) {
    this.configure(preset, calmPenalty);
  }

  configure(preset: OklabInkPresetId, calmPenalty: number) {
    if (this.preset === preset && Math.abs(this.calmPenalty - calmPenalty) < 0.005 && this.inkRgb.length === 16) {
      return;
    }
    this.preset = preset;
    this.calmPenalty = calmPenalty;
    const hexes = OKLAB_INK_PRESETS[preset] ?? OKLAB_INK_PRESETS.Night;
    this.inkRgb = [];
    this.inkLin = [];
    this.inkLab = [];
    for (const h of hexes) {
      const v = parseInt(h.slice(1), 16);
      const r = (v >> 16) & 255;
      const g = (v >> 8) & 255;
      const b = v & 255;
      const lin: [number, number, number] = [srgbToLin(r / 255), srgbToLin(g / 255), srgbToLin(b / 255)];
      this.inkRgb.push([r, g, b]);
      this.inkLin.push(lin);
      this.inkLab.push(linToOklab(lin[0], lin[1], lin[2]));
    }
    this.lut.fill(0);
  }

  private solvePair(r: number, g: number, b: number): number {
    const lin = [srgbToLin(r / 255), srgbToLin(g / 255), srgbToLin(b / 255)];
    const tg = linToOklab(lin[0], lin[1], lin[2]);
    const near6 = this.inkLab
      .map((lab, idx) => [
        (lab[0] - tg[0]) ** 2 + (lab[1] - tg[1]) ** 2 + (lab[2] - tg[2]) ** 2,
        idx,
      ] as [number, number])
      .sort((a, b2) => a[0] - b2[0])
      .slice(0, 6)
      .map((x) => x[1]);

    let bestErr = 1e9;
    let bestA = 0;
    let bestB = 0;
    let bestU = 0;

    for (let i = 0; i < near6.length; i++) {
      for (let j = i; j < near6.length; j++) {
        const a = near6[i];
        const b2 = near6[j];
        const lA = this.inkLab[a];
        const lB = this.inkLab[b2];
        const cA = this.inkLin[a];
        const cB = this.inkLin[b2];
        const gap = (lA[0] - lB[0]) ** 2 + (lA[1] - lB[1]) ** 2 + (lA[2] - lB[2]) ** 2;
        const steps = a === b2 ? 0 : 16;
        for (let q = 0; q <= steps; q++) {
          const u = q / 16;
          const mix = linToOklab(
            cA[0] + (cB[0] - cA[0]) * u,
            cA[1] + (cB[1] - cA[1]) * u,
            cA[2] + (cB[2] - cA[2]) * u,
          );
          const err =
            (mix[0] - tg[0]) ** 2 +
            (mix[1] - tg[1]) ** 2 +
            (mix[2] - tg[2]) ** 2 +
            this.calmPenalty * u * (1 - u) * gap;
          if (err < bestErr) {
            bestErr = err;
            bestA = a;
            bestB = b2;
            bestU = u;
          }
        }
      }
    }
    return ((bestA | (bestB << 4) | (Math.round(bestU * 255) << 8) | (1 << 16)) >>> 0);
  }

  quantizeImageData(img: ImageData, thresholdTable: Float32Array) {
    const { data, width, height } = img;
    const bn = getBlueNoise64();
    for (let y = 0, idx = 0; y < height; y++) {
      const by = (y & 63) << 6;
      const ny = ((y + 11) & 63) << 6;
      for (let x = 0; x < width; x++, idx++) {
        const o = idx * 4;
        const pre = (bn[ny | ((x + 7) & 63)] - 0.5) * 16;
        const r = Math.max(0, Math.min(255, (data[o] + pre) | 0));
        const g = Math.max(0, Math.min(255, (data[o + 1] + pre) | 0));
        const b = Math.max(0, Math.min(255, (data[o + 2] + pre) | 0));
        const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
        let pair = this.lut[key];
        if (!pair) {
          pair = this.lut[key] = this.solvePair((r >> 4) * 17, (g >> 4) * 17, (b >> 4) * 17);
        }
        const t = thresholdTable[by | (x & 63)] * 255;
        const chosen = t < ((pair >>> 8) & 255) ? (pair >> 4) & 15 : pair & 15;
        const rgb = this.inkRgb[chosen];
        data[o] = rgb[0];
        data[o + 1] = rgb[1];
        data[o + 2] = rgb[2];
        data[o + 3] = 255;
      }
    }
  }
}

// ── Multi-Solver 2D Spatial Physics World ─────────────────────────────────────
export interface RigidBody2D {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  angle: number;
  omega: number;
  mass: number;
  invMass: number;
  kind: 'box' | 'disc';
  certainty: EpistemicCertainty;
  label: string;
}

export interface CutTrail {
  pts: { x: number; z: number }[];
  bars: number[];
}

export interface SpatialPhysicsState {
  time: number;
  // Native 4-Room & Paper Sky 2D Playable Avatar State (normalized 0..1 space)
  px: number;
  py: number;
  pvx: number;
  pvy: number;
  onGround: boolean;
  splash: number;
  portalsCrossed: number;
  // Road / Ride vehicle state
  x: number;
  z: number;
  yaw: number;
  speed: number;
  lean: number;
  lift: number;
  curvature: number;
  roadOffset: number;
  draft: { x: number; z: number }[];
  cuts: CutTrail[];
  rideRoadPts: { x: number; z: number; h: number; k: number }[];
  // Rigid2D state (Matter.js-class impulse & Apple Park seismic isolator floor)
  bodies: RigidBody2D[];
  quakePhase: number;
  quakeAmp: number;
  isolatorShiftX: number;
  nextBodyId: number;
}

function buildGaussianRideRoad(seed = 42): { x: number; z: number; h: number; k: number }[] {
  const n = 96;
  const seg = 2.4;
  const dh = new Float32Array(n);
  let s = seed;
  const rnd = () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822507) + 12345) | 0;
    return (s >>> 0) / 4294967296;
  };
  for (let b = 0; b < 3; b++) {
    const c = rnd() * n;
    const w = 8 + rnd() * 14;
    const amp = (rnd() * 2 - 1) * 0.055;
    for (let i = 0; i < n; i++) {
      dh[i] += amp * Math.exp(-Math.pow((i - c) / w, 2));
    }
  }
  const pts: { x: number; z: number; h: number; k: number }[] = [];
  let x = 0;
  let z = 0;
  let h = 0;
  for (let i = 0; i < n; i++) {
    pts.push({ x, z, h, k: dh[i] / seg });
    const q = h + dh[i] * 0.5;
    x += Math.sin(q) * seg;
    z += Math.cos(q) * seg;
    h += dh[i];
  }
  return pts;
}

export function computeCutSignature(pts: { x: number; z: number }[]): number[] {
  if (pts.length < 2) return Array(12).fill(0.2);
  const a = pts[0];
  const b = pts[pts.length - 1];
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dz) || 1;
  const nx = -dz / len;
  const nz = dx / len;
  const dev: number[] = [];
  let maxD = 0.001;
  for (let i = 0; i < 12; i++) {
    const p = pts[Math.round((i / 11) * (pts.length - 1))];
    const d = (p.x - a.x) * nx + (p.z - a.z) * nz;
    dev.push(d);
    maxD = Math.max(maxD, Math.abs(d));
  }
  return dev.map((d) => Number((0.12 + 0.88 * Math.min(1, Math.abs(d) / maxD)).toFixed(2)));
}

export function createInitialSpatialPhysics(): SpatialPhysicsState {
  const bodies: RigidBody2D[] = [
    { id: 1, x: 0.28, y: 0.72, vx: 0, vy: 0, w: 0.14, h: 0.08, angle: 0, omega: 0, mass: 2.2, invMass: 1 / 2.2, kind: 'box', certainty: 'documented', label: 'RING-SEG' },
    { id: 2, x: 0.5, y: 0.72, vx: 0, vy: 0, w: 0.16, h: 0.08, angle: 0, omega: 0, mass: 2.5, invMass: 1 / 2.5, kind: 'box', certainty: 'documented', label: 'SLAB-4300' },
    { id: 3, x: 0.72, y: 0.72, vx: 0, vy: 0, w: 0.14, h: 0.08, angle: 0, omega: 0, mass: 2.2, invMass: 1 / 2.2, kind: 'box', certainty: 'reconstructed', label: 'CANOPY' },
    { id: 4, x: 0.39, y: 0.54, vx: 0.03, vy: 0, w: 0.13, h: 0.08, angle: 0.04, omega: 0, mass: 1.8, invMass: 1 / 1.8, kind: 'box', certainty: 'reconstructed', label: 'GLASS-45' },
    { id: 5, x: 0.61, y: 0.54, vx: -0.02, vy: 0, w: 0.13, h: 0.08, angle: -0.03, omega: 0, mass: 1.8, invMass: 1 / 1.8, kind: 'box', certainty: 'unknown', label: 'INTERIOR' },
    { id: 6, x: 0.5, y: 0.32, vx: 0.05, vy: 0, w: 0.08, h: 0.08, angle: 0, omega: 0.4, mass: 1.4, invMass: 1 / 1.4, kind: 'disc', certainty: 'documented', label: 'SOLAR-17' },
  ];

  return {
    time: 0,
    px: 0.34,
    py: 0.56,
    pvx: 0,
    pvy: 0,
    onGround: false,
    splash: 0,
    portalsCrossed: 0,
    x: 0,
    z: 0,
    yaw: 0,
    speed: 12,
    lean: 0,
    lift: 0.15,
    curvature: 0,
    roadOffset: 0,
    draft: [],
    cuts: [],
    rideRoadPts: buildGaussianRideRoad(24),
    bodies,
    quakePhase: 0,
    quakeAmp: 0,
    isolatorShiftX: 0,
    nextBodyId: 7,
  };
}

export function spawnRigidBody(state: SpatialPhysicsState, kind: 'box' | 'disc' = 'box') {
  if (state.bodies.length >= 16) state.bodies.shift();
  const certPool: EpistemicCertainty[] = ['documented', 'reconstructed', 'unknown'];
  const id = state.nextBodyId++;
  const mass = kind === 'disc' ? 1.5 : 2.0;
  state.bodies.push({
    id,
    x: 0.25 + ((id * 0.19) % 0.5),
    y: 0.16,
    vx: ((id % 3) - 1) * 0.14,
    vy: 0.05,
    w: kind === 'disc' ? 0.085 : 0.13,
    h: 0.08,
    angle: ((id % 5) - 2) * 0.08,
    omega: ((id % 3) - 1) * 0.8,
    mass,
    invMass: 1 / mass,
    kind,
    certainty: certPool[id % 3],
    label: kind === 'disc' ? `ORB-${id}` : `SLAB-${id}`,
  });
}

export function triggerSeismicQuake(state: SpatialPhysicsState) {
  state.quakeAmp = 1.0;
  for (const b of state.bodies) {
    b.vy -= 0.18 + Math.random() * 0.12;
    b.vx += (Math.random() - 0.5) * 0.25;
    b.omega += (Math.random() - 0.5) * 1.6;
  }
}

export interface SpatialInput {
  steer: number; // -1..1 horizontal
  vertical?: number; // -1..1 vertical (W/S or Up/Down)
  throttle: boolean;
  brake: boolean;
  lift: boolean;
  action?: boolean; // Space: jump / swim up / flap
  dive?: boolean; // Shift: dive / descend
}

const FIXED_DT = 1 / 60;

export function stepSpatialPhysics(
  state: SpatialPhysicsState,
  cfg: SpatialLabConfig,
  input: SpatialInput,
  worldCtx: WorldRoom2DContext = DEFAULT_WORLD_ROOM_CONTEXT,
) {
  state.time += FIXED_DT;
  const smooth = (cur: number, target: number, rate: number) =>
    cur + (target - cur) * (1 - Math.exp(-rate * FIXED_DT));

  if (cfg.solver === 'world-room') {
    const gScale = cfg.gravity / 9.8;
    const ax = input.steer;
    const ay = input.vertical ?? 0;
    const space = Boolean(input.action);
    const dive = Boolean(input.dive);
    const wind = worldCtx.wind;

    if (worldCtx.realm === 'paper-sky') {
      // Paper Sky opening threshold: thermal wind glide + pathway card stepping
      state.pvx += (ax * 0.95 + Math.sin(state.time * 0.7) * wind * 0.18) * FIXED_DT;
      const thermalLift = Math.abs(((state.px * 3) % 1) - 0.5) < 0.16 ? 0.42 : 0;
      state.pvy += (0.34 * gScale - (space ? 0.95 : 0) - thermalLift + (dive ? 0.85 : 0) + ay * 0.5) * FIXED_DT;
      state.pvx *= Math.pow(0.28, FIXED_DT);
      state.pvy *= Math.pow(0.32, FIXED_DT);
      state.px = ((state.px + state.pvx * FIXED_DT) % 1 + 1) % 1;
      state.py = Math.max(0.12, Math.min(0.84, state.py + state.pvy * FIXED_DT));
      state.onGround = state.py >= 0.82;
      state.speed = Math.hypot(state.pvx, state.pvy) * 42;
      state.lean = smooth(state.lean, state.pvx * 1.4, 6);
    } else if (worldCtx.worldMap === 'masada') {
      // Masada (Water): elevated central mesa + buoyant sinusoidal coastal sea
      const seaY = 0.62 + Math.sin(state.px * 12 + state.time * (1.8 + wind * 2.2)) * 0.032;
      const onMesaX = Math.abs(state.px - 0.5) < 0.16;
      state.pvx += (ax * 1.05 + wind * 0.14) * FIXED_DT;
      if (onMesaX && state.py <= 0.54) {
        state.pvy += 1.35 * gScale * FIXED_DT;
        state.pvx *= Math.pow(0.08, FIXED_DT);
        if (space && state.onGround) state.pvy = -0.62;
      } else if (state.py > seaY - 0.02) {
        const sub = Math.max(0, state.py - seaY);
        state.pvy += (0.45 * gScale - sub * 3.8) * FIXED_DT;
        if (space) state.pvy -= 1.05 * FIXED_DT;
        if (dive || ay > 0) state.pvy += 1.05 * FIXED_DT;
        state.pvx *= Math.pow(0.16, FIXED_DT);
        state.pvy *= Math.pow(0.22, FIXED_DT);
        state.splash = Math.min(1, state.splash + 0.08);
      } else {
        state.pvy += 1.25 * gScale * FIXED_DT;
        state.splash *= 0.92;
      }
      state.px = ((state.px + state.pvx * FIXED_DT) % 1 + 1) % 1;
      state.py = Math.max(0.08, Math.min(0.92, state.py + state.pvy * FIXED_DT));
      if (onMesaX && state.py >= 0.51 && state.py <= 0.57 && state.pvy >= 0) {
        state.py = 0.51;
        state.pvy = 0;
        state.onGround = true;
      } else {
        state.onGround = false;
      }
      state.speed = Math.hypot(state.pvx, state.pvy) * 45;
      state.lean = smooth(state.lean, state.pvx * 1.1, 6);
    } else if (worldCtx.worldMap === 'nest') {
      // Nest (Bird-POV / Sky): dual thermal updraft columns + sky-deck soaring
      const inThermal = Math.abs(state.px - 0.28) < 0.09 || Math.abs(state.px - 0.72) < 0.09;
      state.pvx += (ax * 1.1 + wind * 0.22) * FIXED_DT;
      state.pvy += (0.42 * gScale - (space ? 1.15 : 0) - (inThermal ? 0.68 : 0) + (dive ? 0.95 : 0) + ay * 0.45) * FIXED_DT;
      state.pvx *= Math.pow(0.36, FIXED_DT);
      state.pvy *= Math.pow(0.38, FIXED_DT);
      state.px = ((state.px + state.pvx * FIXED_DT) % 1 + 1) % 1;
      state.py = Math.max(0.08, Math.min(0.88, state.py + state.pvy * FIXED_DT));
      state.onGround = false;
      state.speed = Math.hypot(state.pvx, state.pvy) * 48;
      state.lean = smooth(state.lean, state.pvx * 1.5, 7);
    } else if (worldCtx.worldMap === 'rock-it') {
      // Rock-It (Space Platform): radial planetoid gravity + zero-G drift thrusters
      const dx = 0.5 - state.px;
      const dy = 0.54 - state.py;
      const dist = Math.hypot(dx, dy) + 0.06;
      state.pvx += (ax * 0.72 + (dx / dist) * 0.22 * gScale) * FIXED_DT;
      state.pvy += (ay * 0.72 + (dy / dist) * 0.22 * gScale + (space ? -0.65 : 0) + (dive ? 0.65 : 0)) * FIXED_DT;
      const damp = Math.pow(0.72, FIXED_DT);
      state.pvx *= damp;
      state.pvy *= damp;
      state.px = Math.max(0.06, Math.min(0.94, state.px + state.pvx * FIXED_DT));
      state.py = Math.max(0.08, Math.min(0.92, state.py + state.pvy * FIXED_DT));
      state.onGround = dist < 0.16;
      state.speed = Math.hypot(state.pvx, state.pvy) * 52;
      state.lean = smooth(state.lean, state.pvx * 1.2, 5);
    } else {
      // Virginia (Land): grounded botanical garden, terraced floor, stone pond & canopy
      const groundY = 0.80 - Math.sin(state.px * Math.PI * 2) * 0.025;
      state.pvx += (ax * 1.25 + Math.sin(state.time * 1.2) * wind * 0.1) * FIXED_DT;
      state.pvy += 1.45 * gScale * FIXED_DT;
      if (space && state.onGround) state.pvy = -0.68;
      state.pvx *= Math.pow(0.07, FIXED_DT);
      state.px = ((state.px + state.pvx * FIXED_DT) % 1 + 1) % 1;
      state.py = Math.max(0.08, state.py + state.pvy * FIXED_DT);
      if (state.py >= groundY) {
        state.py = groundY;
        state.pvy = 0;
        state.onGround = true;
      } else {
        state.onGround = false;
      }
      state.speed = Math.hypot(state.pvx, state.pvy) * 44;
      state.lean = smooth(state.lean, state.pvx * 0.9, 6);
    }
    return;
  }

  if (cfg.solver === 'road') {
    // Exact The Road (BARS) exponential smoothing + oval spline carving
    const targetSpeed = input.brake ? 0 : input.lift ? 26 : input.throttle ? 18 : 9;
    state.speed = Math.max(0, smooth(state.speed, targetSpeed, input.brake ? 4.5 : 2.6));
    const turnRate = 0.48 + 0.9 * Math.min(1, state.speed / 16);
    const autoSteer = input.steer !== 0 ? input.steer : Math.sin(state.time * 0.55) * 0.38;
    state.yaw += autoSteer * turnRate * FIXED_DT;
    state.x += Math.sin(state.yaw) * state.speed * FIXED_DT;
    state.z += Math.cos(state.yaw) * state.speed * FIXED_DT;

    // Soft circular containment (radius 48)
    const dist = Math.hypot(state.x, state.z);
    if (dist > 48) {
      state.x = (state.x / dist) * 48;
      state.z = (state.z / dist) * 48;
      state.yaw += 0.08;
      state.speed *= 0.92;
    }

    // Distance from canonical loop (radius 28)
    const loopErr = Math.abs(dist - 28);
    state.roadOffset = dist - 28;
    state.curvature = autoSteer * 0.04;
    state.lean = smooth(state.lean, autoSteer * Math.min(1, state.speed / 10), 7.5);
    const targetLift = input.lift ? 1 : cfg.lift;
    state.lift = smooth(state.lift, targetLift, 3.4);

    if (loopErr > 6.5 && state.lift < 0.5) {
      const last = state.draft[state.draft.length - 1];
      if (!last || Math.hypot(state.x - last.x, state.z - last.z) >= 2.2) {
        state.draft.push({ x: state.x, z: state.z });
        if (state.draft.length > 36) state.draft.shift();
      }
    } else if (state.draft.length >= 5) {
      if (state.cuts.length >= 3) state.cuts.shift();
      state.cuts.push({
        pts: state.draft.map((p) => ({ ...p })),
        bars: computeCutSignature(state.draft),
      });
      state.draft = [];
    }
  } else if (cfg.solver === 'ride') {
    // Exact Ride 24 Frenet-frame coordinated turn: tan(lean) = v^2 * k / g
    const kCurve =
      0.032 * Math.sin(state.time * 0.65) +
      0.022 * Math.cos(state.time * 1.17) +
      0.014 * Math.sin(state.time * 0.29);
    state.curvature = kCurve;
    const autoSteer = input.steer !== 0 ? input.steer : Math.sin(state.time * 0.85) * 0.28;
    const needLean = Math.atan((state.speed * state.speed * kCurve) / Math.max(2, cfg.gravity));
    const targetLean = Math.max(-1.15, Math.min(1.15, autoSteer * 0.82 + cfg.leanAssist * needLean));
    state.lean += (targetLean - state.lean) * Math.min(1, FIXED_DT * 5.2);
    state.yaw += (cfg.gravity * Math.tan(state.lean)) / Math.max(state.speed, 4) * FIXED_DT;

    const accel = input.brake ? -16 : 6.2 * (1 - state.speed / Math.max(8, cfg.vmax)) * Math.cos(state.lean);
    state.speed = Math.max(3, state.speed + accel * FIXED_DT);
    state.x += Math.sin(state.yaw) * state.speed * FIXED_DT;
    state.z += Math.cos(state.yaw) * state.speed * FIXED_DT;
    state.roadOffset = Math.sin(state.time * 0.9) * 2.2 + state.lean * 2.6;
    state.lift = smooth(state.lift, input.lift ? 1 : cfg.lift, input.lift ? 1.5 : 2.6);
  } else {
    // Rigid2D: Matter.js-class impulse collision + Apple Park seismic base-isolator floor
    if (state.quakeAmp > 0.005) {
      state.quakePhase += FIXED_DT * 19;
      state.quakeAmp *= 0.982;
      state.isolatorShiftX = Math.sin(state.quakePhase) * 0.055 * state.quakeAmp;
    } else {
      state.quakeAmp = 0;
      state.isolatorShiftX *= 0.85;
    }

    const gNorm = (cfg.gravity / 9.8) * 1.45;
    const floorY = 0.86;
    const rest = cfg.restitution;

    for (const b of state.bodies) {
      b.vy += gNorm * FIXED_DT;
      // Gentle steering tilt force when user holds A/D
      b.vx += input.steer * 0.55 * FIXED_DT;
      b.x += b.vx * FIXED_DT;
      b.y += b.vy * FIXED_DT;
      b.angle += b.omega * FIXED_DT;
      b.omega *= 0.975;

      const hh = b.h * 0.5;
      const hw = b.w * 0.5;
      // Floor collision (base isolator slides underneath with friction damping)
      if (b.y + hh > floorY) {
        b.y = floorY - hh;
        if (b.vy > 0) b.vy = -b.vy * rest;
        if (Math.abs(b.vy) < 0.04) b.vy = 0;
        b.vx = b.vx * 0.88 + state.isolatorShiftX * 0.45;
        b.angle *= 0.9;
        b.omega *= 0.84;
      }
      if (b.x - hw < 0.05) {
        b.x = 0.05 + hw;
        b.vx = Math.abs(b.vx) * rest;
      } else if (b.x + hw > 0.95) {
        b.x = 0.95 - hw;
        b.vx = -Math.abs(b.vx) * rest;
      }
      if (b.y - hh < 0.06) {
        b.y = 0.06 + hh;
        b.vy = Math.abs(b.vy) * rest;
      }
    }

    // Pairwise AABB / Circle impulse resolution (2 solver iterations for crisp stacking)
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < state.bodies.length; i++) {
        for (let j = i + 1; j < state.bodies.length; j++) {
          const A = state.bodies[i];
          const B = state.bodies[j];
          const dx = B.x - A.x;
          const dy = B.y - A.y;
          const ox = (A.w + B.w) * 0.5 - Math.abs(dx);
          const oy = (A.h + B.h) * 0.5 - Math.abs(dy);
          if (ox > 0 && oy > 0) {
            const invSum = A.invMass + B.invMass;
            let nx = 0;
            let ny = 0;
            let pen = 0;
            if (ox < oy) {
              nx = dx < 0 ? -1 : 1;
              pen = ox;
            } else {
              ny = dy < 0 ? -1 : 1;
              pen = oy;
            }
            const corr = (pen * 0.82) / invSum;
            A.x -= nx * corr * A.invMass;
            A.y -= ny * corr * A.invMass;
            B.x += nx * corr * B.invMass;
            B.y += ny * corr * B.invMass;

            const rvx = B.vx - A.vx;
            const rvy = B.vy - A.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const imp = (-(1 + rest * 0.7) * vn) / invSum;
              A.vx -= imp * nx * A.invMass;
              A.vy -= imp * ny * A.invMass;
              B.vx += imp * nx * B.invMass;
              B.vy += imp * ny * B.invMass;
              // Tangential friction + spin
              const tx = -ny;
              const ty = nx;
              const vt = rvx * tx + rvy * ty;
              const fImp = (-vt * 0.22) / invSum;
              A.vx -= fImp * tx * A.invMass;
              B.vx += fImp * tx * B.invMass;
              A.omega -= fImp * 1.4;
              B.omega += fImp * 1.4;
            }
          }
        }
      }
    }
  }
}

// ── Spatial Field Sampler (Direct Continuous Spatial Field + Predetermined Material Grammar) ──
interface SpatialSample {
  density: number; // 0..1 solid occupancy / height
  gx: number; // spatial gradient X
  gy: number; // spatial gradient Y
  velocity: number; // 0..1 local kinetic intensity
  certainty: EpistemicCertainty;
  material: CellMaterialClass; // 0=void, 1=solid, 2=fluid, 3=air
  isEntity?: boolean;
  entityGlyph?: string;
  hue: number; // 0..360 semantic color
}

function sampleWorldRoomField(
  u: number,
  v: number,
  state: SpatialPhysicsState,
  worldCtx: WorldRoom2DContext,
): SpatialSample {
  // Player entity (@) and Portal landmark (◊)
  if (Math.hypot((u - state.px) * 1.45, v - state.py) < 0.026) {
    return {
      density: 1.0,
      gx: state.pvx,
      gy: state.pvy,
      velocity: Math.min(1, Math.hypot(state.pvx, state.pvy) * 2.5),
      certainty: 'documented',
      material: 1,
      isEntity: true,
      entityGlyph: '@',
      hue: 32,
    };
  }
  if (Math.hypot((u - 0.91) * 1.45, v - 0.48) < 0.032) {
    return {
      density: 0.95,
      gx: 0,
      gy: 1,
      velocity: 0.65,
      certainty: 'documented',
      material: 3,
      isEntity: true,
      entityGlyph: '◊',
      hue: 48,
    };
  }

  const t = state.time;
  const wind = worldCtx.wind;

  if (worldCtx.realm === 'paper-sky') {
    // Opposite-facing serene Paper Sky: floating pathway cards + gentle thermal updrafts + clean negative-space sky
    const cardCenters = [
      { cx: 0.24, cy: 0.64, w: 0.11, h: 0.14 },
      { cx: 0.50, cy: 0.54, w: 0.13, h: 0.16 },
      { cx: 0.75, cy: 0.62, w: 0.11, h: 0.14 },
    ];
    for (const card of cardCenters) {
      const bob = Math.sin(t * 1.1 + card.cx * 9) * 0.018;
      const dx = u - card.cx;
      const dy = v - (card.cy + bob);
      if (Math.abs(dx) < card.w * 0.5 && Math.abs(dy) < card.h * 0.5) {
        const edge = Math.min(card.w * 0.5 - Math.abs(dx), card.h * 0.5 - Math.abs(dy));
        return {
          density: edge < 0.012 ? 0.96 : 0.68,
          gx: edge < 0.012 ? Math.sign(dx) : 0,
          gy: edge < 0.012 ? Math.sign(dy) : 1,
          velocity: 0.18,
          certainty: 'documented',
          material: 1,
          hue: 38,
        };
      }
    }
    // Lower cloud horizon deck
    const cloudY = 0.84 + Math.sin(u * 9 + t * 0.45) * 0.035;
    if (v > cloudY) {
      return {
        density: 0.36 + (v - cloudY) * 2.2,
        gx: 0.4,
        gy: 0.9,
        velocity: 0.35 + wind * 0.3,
        certainty: 'reconstructed',
        material: 3,
        hue: 204,
      };
    }
    // Thermal streams
    const inThermal = Math.abs(((u * 3) % 1) - 0.5) < 0.11;
    if (inThermal && v > 0.22 && v < 0.82) {
      const stream = Math.sin(v * 26 + t * 4.2) * 0.5 + 0.5;
      if (stream > 0.58) {
        return {
          density: 0.34 * stream,
          gx: 0,
          gy: -1,
          velocity: 0.72,
          certainty: 'reconstructed',
          material: 3,
          hue: 192,
        };
      }
    }
    return { density: 0.02, gx: 0, gy: 0, velocity: 0, certainty: 'unknown', material: 0, hue: 210 };
  }

  if (worldCtx.worldMap === 'masada') {
    // Masada (Water): central architectural desert mesa + animated sinusoidal sea + sky horizon
    const seaY = 0.62 + Math.sin(u * 12 + t * (1.8 + wind * 2.2)) * 0.032;
    if (Math.abs(u - 0.5) < 0.17 && v >= 0.52 && v <= 0.88) {
      const edge = Math.abs(Math.abs(u - 0.5) - 0.17) < 0.018 || Math.abs(v - 0.52) < 0.018;
      return {
        density: edge ? 0.96 : 0.72,
        gx: Math.sign(u - 0.5),
        gy: v < 0.56 ? -1 : 0.2,
        velocity: 0.05,
        certainty: 'documented',
        material: 1,
        hue: 30,
      };
    }
    if (v >= seaY) {
      const depth = Math.min(1, (v - seaY) * 2.6);
      const waveCrest = Math.sin(u * 22 + t * 2.6 + v * 10) * 0.5 + 0.5;
      return {
        density: 0.34 + depth * 0.45 + (waveCrest > 0.72 ? 0.2 : 0),
        gx: 0.8,
        gy: 0.2,
        velocity: 0.45 + wind * 0.3,
        certainty: depth < 0.35 ? 'documented' : 'reconstructed',
        material: 2,
        hue: 196,
      };
    }
    return { density: v > 0.48 ? 0.09 : 0.02, gx: 0, gy: 0, velocity: 0, certainty: 'unknown', material: 0, hue: 214 };
  }

  if (worldCtx.worldMap === 'nest') {
    // Nest (Bird-POV / Sky): dual soaring thermal updraft columns + floating terraced sky-perches
    const perches = [
      { cx: 0.22, cy: 0.68, w: 0.16 },
      { cx: 0.52, cy: 0.52, w: 0.18 },
      { cx: 0.78, cy: 0.66, w: 0.15 },
    ];
    for (const p of perches) {
      if (Math.abs(u - p.cx) < p.w * 0.5 && Math.abs(v - p.cy) < 0.032) {
        return {
          density: 0.92,
          gx: 0,
          gy: -1,
          velocity: 0.1,
          certainty: 'documented',
          material: 1,
          hue: 36,
        };
      }
    }
    if (Math.abs(u - 0.28) < 0.085 || Math.abs(u - 0.72) < 0.085) {
      const updraft = Math.sin(v * 24 + t * 5.2) * 0.5 + 0.5;
      return {
        density: 0.26 + updraft * 0.46,
        gx: 0,
        gy: -1,
        velocity: 0.85,
        certainty: 'reconstructed',
        material: 3,
        hue: 168,
      };
    }
    return { density: 0.03, gx: 0, gy: 0, velocity: 0.1, certainty: 'unknown', material: 0, hue: 205 };
  }

  if (worldCtx.worldMap === 'rock-it') {
    // Rock-It (Platform in Space): central solid planetoid + orbital ring + starfield void
    const dx = (u - 0.5) * 1.48;
    const dy = v - 0.54;
    const r = Math.hypot(dx, dy);
    if (r < 0.16) {
      const rim = Math.abs(r - 0.16) < 0.02;
      return {
        density: rim ? 0.98 : 0.68,
        gx: dx / Math.max(0.001, r),
        gy: dy / Math.max(0.001, r),
        velocity: 0.1,
        certainty: 'documented',
        material: 1,
        hue: 268,
      };
    }
    if (Math.abs(r - 0.30) < 0.028) {
      const arc = Math.sin(Math.atan2(dy, dx) * 6 + t * 1.2) * 0.5 + 0.5;
      return {
        density: 0.4 + arc * 0.48,
        gx: -dy / Math.max(0.001, r),
        gy: dx / Math.max(0.001, r),
        velocity: 0.75,
        certainty: 'reconstructed',
        material: 3,
        hue: 192,
      };
    }
    const star = Math.sin(u * 137.5) * Math.cos(v * 119.3) > 0.92;
    return {
      density: star ? 0.38 : 0.01,
      gx: 0,
      gy: 0,
      velocity: 0,
      certainty: 'unknown',
      material: 0,
      hue: 230,
    };
  }

  // Virginia (Land): sculpted botanical earth, reflective garden pond, specimen trees & canopy
  const groundY = 0.80 - Math.sin(u * Math.PI * 2) * 0.025;
  if (v >= groundY) {
    // Reflective water pond recessed in right-center terrace
    if (u > 0.54 && u < 0.78 && v < groundY + 0.085) {
      const ripple = Math.sin(u * 38 + t * 2.4) * 0.5 + 0.5;
      return {
        density: 0.48 + ripple * 0.34,
        gx: 0.7,
        gy: 0.2,
        velocity: 0.38,
        certainty: 'documented',
        material: 2,
        hue: 192,
      };
    }
    const edge = v - groundY < 0.022;
    return {
      density: edge ? 0.94 : 0.62,
      gx: 0,
      gy: -1,
      velocity: 0.04,
      certainty: 'documented',
      material: 1,
      hue: 112,
    };
  }
  // Specimen trees (trunks + foliage crowns)
  const trees = [
    { tx: 0.20, h: 0.34, cr: 0.085 },
    { tx: 0.42, h: 0.40, cr: 0.10 },
    { tx: 0.82, h: 0.32, cr: 0.08 },
  ];
  for (const tr of trees) {
    const base = 0.80 - Math.sin(tr.tx * Math.PI * 2) * 0.025;
    const crownY = base - tr.h;
    const sway = Math.sin(t * 1.4 + tr.tx * 7) * 0.008 * (0.4 + wind);
    if (Math.hypot((u - (tr.tx + sway)) * 1.35, v - crownY) < tr.cr) {
      return {
        density: 0.76,
        gx: u - tr.tx,
        gy: v - crownY,
        velocity: 0.22 + wind * 0.25,
        certainty: 'documented',
        material: 1,
        hue: 132,
      };
    }
    if (Math.abs(u - tr.tx) < 0.014 && v > crownY && v < base) {
      return {
        density: 0.9,
        gx: 1,
        gy: 0,
        velocity: 0.05,
        certainty: 'documented',
        material: 1,
        hue: 28,
      };
    }
  }
  // High gentle breeze ribbons
  if (v < 0.28 && Math.sin(u * 14 - t * (1.2 + wind * 2) + v * 12) > 0.86) {
    return {
      density: 0.28,
      gx: 1,
      gy: 0,
      velocity: 0.55,
      certainty: 'reconstructed',
      material: 3,
      hue: 200,
    };
  }
  return { density: 0.02, gx: 0, gy: 0, velocity: 0, certainty: 'unknown', material: 0, hue: 206 };
}

function sampleSpatialField(
  u: number, // 0..1 horizontal
  v: number, // 0..1 vertical
  state: SpatialPhysicsState,
  cfg: SpatialLabConfig,
  worldCtx: WorldRoom2DContext = DEFAULT_WORLD_ROOM_CONTEXT,
): SpatialSample {
  if (cfg.solver === 'world-room') {
    return sampleWorldRoomField(u, v, state, worldCtx);
  }

  if (cfg.solver === 'hand') {
    return sampleHandSpatialField(u, v, state.time, state.roadOffset * 0.15);
  }

  if (cfg.solver === 'lumen') {
    return sampleLumenFieldAt(u, v, state.time, undefined, 'dawn');
  }

  if (cfg.solver === 'rigid2d') {
    // Seismic isolator floor band at v ~ 0.86
    if (v > 0.86) {
      const isoWave = Math.sin((u + state.isolatorShiftX) * Math.PI * 14);
      return {
        density: v < 0.91 ? (isoWave > 0 ? 0.85 : 0.45) : 0.28,
        gx: isoWave * 0.5,
        gy: 1.0,
        velocity: Math.min(1, Math.abs(state.isolatorShiftX) * 18),
        certainty: 'documented',
        material: 1,
        hue: 210,
      };
    }

    for (const b of state.bodies) {
      const dx = u - b.x;
      const dy = v - b.y;
      const c = Math.cos(-b.angle);
      const s = Math.sin(-b.angle);
      const lx = dx * c - dy * s;
      const ly = dx * s + dy * c;
      if (b.kind === 'disc') {
        const r = b.w * 0.55;
        const d = Math.hypot(lx, ly);
        if (d <= r) {
          const edge = 1 - d / Math.max(0.001, r);
          const spd = Math.min(1, Math.hypot(b.vx, b.vy) * 1.8);
          return {
            density: 0.45 + 0.55 * Math.min(1, edge * 2.5),
            gx: lx / Math.max(0.001, d),
            gy: ly / Math.max(0.001, d),
            velocity: spd,
            certainty: b.certainty,
            material: 1,
            hue: b.certainty === 'documented' ? 152 : b.certainty === 'reconstructed' ? 42 : 220,
          };
        }
      } else {
        const hw = b.w * 0.5;
        const hh = b.h * 0.5;
        if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) {
          const ex = hw - Math.abs(lx);
          const ey = hh - Math.abs(ly);
          const edgeMin = Math.min(ex, ey);
          const spd = Math.min(1, Math.hypot(b.vx, b.vy) * 1.7 + Math.abs(b.omega) * 0.35);
          return {
            density: edgeMin < 0.014 ? 0.95 : 0.62,
            gx: ex < ey ? Math.sign(lx) : 0,
            gy: ey <= ex ? Math.sign(ly) : 0,
            velocity: spd,
            certainty: b.certainty,
            material: 1,
            hue: b.certainty === 'documented' ? 152 : b.certainty === 'reconstructed' ? 42 : 220,
          };
        }
      }
    }
    // Subtle background field lines
    const gridWave = Math.sin(u * Math.PI * 10) * Math.sin(v * Math.PI * 8);
    return {
      density: Math.max(0, gridWave * 0.08),
      gx: 0,
      gy: 0,
      velocity: 0,
      certainty: 'unknown',
      material: 0,
      hue: 225,
    };
  }

  // Road or Ride 24: Morph seamlessly between perspective road view (lift=0) and top-down plan (lift=1)
  const lift = state.lift;
  if (lift > 0.58) {
    // Top-down Plan / Spline Carving field
    const wx = (u - 0.5) * 96;
    const wz = (v - 0.5) * 76;
    const r = Math.hypot(wx, wz);
    const onLoop = Math.abs(r - 28);
    const playerD = Math.hypot(wx - state.x, wz - state.z);
    if (playerD < 3.4) {
      return {
        density: 1.0,
        gx: Math.sin(state.yaw),
        gy: Math.cos(state.yaw),
        velocity: Math.min(1, state.speed / 24),
        certainty: 'documented',
        material: 1,
        isEntity: true,
        entityGlyph: '@',
        hue: 48,
      };
    }
    if (onLoop < 3.2) {
      return {
        density: 0.92 - onLoop * 0.15,
        gx: wx / Math.max(1, r),
        gy: wz / Math.max(1, r),
        velocity: 0.25,
        certainty: 'documented',
        material: 1,
        hue: 196,
      };
    }
    // Check carved CUT trails
    for (const cut of state.cuts) {
      for (const p of cut.pts) {
        if (Math.hypot(wx - p.x, wz - p.z) < 2.6) {
          return {
            density: 0.78,
            gx: 0.7,
            gy: -0.7,
            velocity: 0.7,
            certainty: 'reconstructed',
            material: 3,
            hue: 16,
          };
        }
      }
    }
    return {
      density: Math.abs(r - 42) < 1.2 ? 0.25 : 0.04,
      gx: wx / Math.max(1, r),
      gy: wz / Math.max(1, r),
      velocity: 0,
      certainty: 'unknown',
      material: 0,
      hue: 230,
    };
  }

  // Perspective Rider View (Mode-7 ground plane + leaning horizon + Frenet curved ribbon)
  const horizon = 0.36 - lift * 0.14;
  const roll = state.lean * 0.22;
  const cu = u - 0.5;
  const cv = v - horizon;
  const ru = cu * Math.cos(roll) - cv * Math.sin(roll);
  const rv = cu * Math.sin(roll) + cv * Math.cos(roll);

  if (rv <= 0.008) {
    // Atmospheric sky bands
    const sky = Math.max(0, 1 - Math.abs(rv) * 2.4);
    const wave = Math.sin(ru * 14 + state.yaw * 2.5) * 0.5 + 0.5;
    return {
      density: sky * 0.28 + (wave > 0.78 ? 0.16 : 0),
      gx: 1,
      gy: 0,
      velocity: Math.min(1, state.speed / 40) * 0.3,
      certainty: 'unknown',
      material: wave > 0.78 ? 3 : 0,
      hue: cfg.solver === 'ride' ? 255 : 228,
    };
  }

  // Perspective road depth z
  const depth = 1 / (rv * 3.8);
  const curveOffset = state.curvature * depth * depth * 1.45 - state.roadOffset * 0.028 * depth;
  const roadCenter = curveOffset;
  const roadHalfW = 0.18 / Math.max(0.25, depth * 0.28);
  const distFromRoad = Math.abs(ru - roadCenter);
  const speedNorm = Math.min(1, state.speed / Math.max(10, cfg.vmax));
  const stripe = Math.sin(depth * 4.5 - state.time * state.speed * 0.65);

  if (distFromRoad < roadHalfW) {
    const edgeDist = roadHalfW - distFromRoad;
    const isEdge = edgeDist < roadHalfW * 0.18;
    const isCenterDash = distFromRoad < roadHalfW * 0.08 && stripe > 0.15;
    return {
      density: isEdge ? 0.96 : isCenterDash ? 0.88 : 0.42 + (stripe > 0 ? 0.12 : 0),
      gx: Math.sign(ru - roadCenter) * (isEdge ? 1 : 0.3),
      gy: 0.85,
      velocity: speedNorm * (0.4 + 0.6 * Math.min(1, 1 / Math.max(0.4, depth * 0.5))),
      certainty: isEdge ? 'documented' : 'reconstructed',
      material: isEdge ? 1 : 3,
      hue: isEdge ? 38 : cfg.solver === 'ride' ? 172 : 28,
    };
  }

  // Mode-7 perspective ground grid outside the road
  const worldZ = depth * 3.2 + state.time * state.speed * 0.4;
  const worldX = (ru - roadCenter) * depth * 3.2;
  const checker = ((Math.floor(worldX) + Math.floor(worldZ)) & 1) === 0;
  const fogFade = Math.max(0, 1 - depth * 0.085);
  return {
    density: (checker ? 0.26 : 0.09) * fogFade,
    gx: 0.2,
    gy: 0.9,
    velocity: speedNorm * 0.35 * fogFade,
    certainty: 'unknown',
    material: checker ? 2 : 0,
    hue: cfg.solver === 'ride' ? 235 : 220,
  };
}

// ── Weightroom Quantization Telemetry ─────────────────────────────────────────
export interface HardwareEnvelopeFit {
  name: string;
  capLabel: string;
  budgetKB: number;
  usedKB: number;
  fits: boolean;
  pct: number;
}

export interface WeightroomTelemetry {
  cols: number;
  rows: number;
  totalCells: number;
  bitsPerCell: CellBitDepth;
  levels: number;
  frameBytes: number;
  packed1ByteRaw: number;
  deltaBytes: number;
  minuteStreamKB: number;
  meanQuantErrorPct: number;
  materialCounts: { void: number; solid: number; fluid: number; air: number };
  sampleOriginals: number[]; // 24 continuous samples
  sampleQuantized: number[]; // 24 quantized samples
  sample0Bits: string;
  hardwareFit: HardwareEnvelopeFit[];
}

export interface QuantizedGlyphFrame {
  cols: number;
  rows: number;
  lines: string[];
  colors: string[]; // per-cell hex or rgb
  certainties: EpistemicCertainty[];
  packedBytes: Uint8Array; // Locked 1-byte-per-cell predetermined 2D grammar buffer
  telemetry: WeightroomTelemetry;
}

const CONTOUR_GLYPHS = ['─', '╱', '│', '╲', '─', '╱', '│', '╲'];
const KINETIC_RAMP = [' ', '·', '∘', '›', '»', '░', '▒', '▓', '█'];

export function synthesizeQuantizedGlyphFrame(
  state: SpatialPhysicsState,
  cfg: SpatialLabConfig,
  cols = 64,
  rows = 24,
  worldCtx: WorldRoom2DContext = DEFAULT_WORLD_ROOM_CONTEXT,
  prevPackedBytes?: Uint8Array | null,
): QuantizedGlyphFrame {
  const bn = getBlueNoise64();
  const levels = Math.pow(2, cfg.bitsPerCell); // 4, 16, 64, 256
  const qMax = levels - 1;
  const inks = OKLAB_INK_PRESETS[cfg.inkPreset] ?? OKLAB_INK_PRESETS.Night;
  const invertOn = Boolean(cfg.invert);

  const lines: string[] = [];
  const colors: string[] = [];
  const certainties: EpistemicCertainty[] = [];
  const packedBytes = new Uint8Array(cols * rows);
  const materialCounts = { void: 0, solid: 0, fluid: 0, air: 0 };

  const sampleOriginals: number[] = [];
  const sampleQuantized: number[] = [];
  let sample0Int = 0;
  let absErrSum = 0;
  let absValSum = 0;
  let changedCells = 0;
  const sampleStride = Math.max(1, Math.floor((cols * rows) / 24));

  for (let r = 0; r < rows; r++) {
    let rowStr = '';
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const u = (c + 0.5) / cols;
      const v = (r + 0.5) / rows;
      const s = sampleSpatialField(u, v, state, cfg, worldCtx);

      // Pack locked 1-byte-per-cell predetermined 2D grammar byte
      const packed = packPredeterminedCellByte(s.density, s.material, s.certainty, Boolean(s.isEntity));
      packedBytes[idx] = packed;
      if (!prevPackedBytes || prevPackedBytes.length !== packedBytes.length || prevPackedBytes[idx] !== packed) {
        changedCells++;
      }
      if (s.material === 0) materialCounts.void++;
      else if (s.material === 1) materialCounts.solid++;
      else if (s.material === 2) materialCounts.fluid++;
      else materialCounts.air++;

      // Quantize continuous spatial density to exact bit-depth grid
      const qInt = Math.max(0, Math.min(qMax, Math.round(s.density * qMax)));
      const qVal = qInt / qMax;
      absErrSum += Math.abs(s.density - qVal);
      absValSum += Math.max(0.05, s.density);

      if (sampleOriginals.length < 24 && idx % sampleStride === 0) {
        sampleOriginals.push(Number(s.density.toFixed(4)));
        sampleQuantized.push(Number(qVal.toFixed(4)));
        if (sampleOriginals.length === 1) sample0Int = cfg.synthMode === 'grammar' ? packed : qInt;
      }

      let ch = ' ';
      if (s.isEntity && s.entityGlyph) {
        ch = s.entityGlyph;
      } else if (cfg.synthMode === 'grammar') {
        // Locked Predetermined 2D Grammar:
        // 0=void (pure negative space), 1=solid (architectural contour), 2=fluid (blue-noise Braille), 3=air (kinetic shear)
        if (s.material === 0 || qVal < 0.06) {
          ch = ' ';
        } else if (s.material === 1) {
          if (qVal > 0.85 && Math.hypot(s.gx, s.gy) > 0.25) {
            const ang = ((Math.atan2(s.gy, s.gx) + Math.PI) / Math.PI) * 4;
            ch = CONTOUR_GLYPHS[((Math.round(ang) % 8) + 8) % 8];
          } else if (qVal > 0.68) {
            ch = '▓';
          } else if (qVal > 0.44) {
            ch = '┼';
          } else {
            ch = '▪';
          }
        } else if (s.material === 2) {
          // Fluid class -> Blue-noise Braille ripples
          let mask = 0;
          const bitMap = [
            [0, 1, 0x02], [0, 2, 0x04], [1, 1, 0x10], [1, 2, 0x20], [0, 3, 0x40], [1, 3, 0x80],
          ];
          for (const [ox, oy, bit] of bitMap) {
            const th = bn[(((r * 4 + oy) & 63) << 6) | ((c * 2 + ox) & 63)];
            if (qVal > th * 0.92) mask |= bit;
          }
          ch = mask === 0 ? '~' : String.fromCharCode(0x2800 + mask);
        } else {
          // Air / Thermal / Kinetic class
          if (s.gy < -0.5) ch = qVal > 0.55 ? '^' : '·';
          else if (s.velocity > 0.55) ch = state.lean < -0.15 ? '«' : '»';
          else ch = qVal > 0.45 ? '›' : '·';
        }
      } else if (cfg.synthMode === 'braille') {
        // 2×4 Sub-pixel Braille synthesis with stochastic blue-noise threshold
        let mask = 0;
        const bitMap = [
          [0, 0, 0x01], [0, 1, 0x02], [0, 2, 0x04], [0, 3, 0x40],
          [1, 0, 0x08], [1, 1, 0x10], [1, 2, 0x20], [1, 3, 0x80],
        ];
        for (const [ox, oy, bit] of bitMap) {
          const su = (c + (ox + 0.5) * 0.5) / cols;
          const sv = (r + (oy + 0.5) * 0.25) / rows;
          const sub = sampleSpatialField(su, sv, state, cfg, worldCtx);
          const subQ = Math.round(sub.density * qMax) / qMax;
          const th = bn[(((r * 4 + oy) & 63) << 6) | ((c * 2 + ox) & 63)];
          const effectiveTh = cfg.ditherKernel === 'none' ? 0.5 : th;
          if (subQ > effectiveTh * 0.92 && subQ > 0.06) mask |= bit;
        }
        ch = String.fromCharCode(0x2800 + mask);
      } else if (cfg.synthMode === 'contour') {
        if (qVal < 0.08) {
          ch = ' ';
        } else if (qVal > 0.82 && Math.hypot(s.gx, s.gy) > 0.35) {
          const ang = ((Math.atan2(s.gy, s.gx) + Math.PI) / Math.PI) * 4;
          ch = CONTOUR_GLYPHS[((Math.round(ang) % 8) + 8) % 8];
        } else if (qVal > 0.55) {
          ch = '┼';
        } else if (qVal > 0.28) {
          ch = '·';
        } else {
          ch = '˙';
        }
      } else if (cfg.synthMode === 'kinetic') {
        const energy = Math.min(1, qVal * 0.65 + s.velocity * 0.55);
        const kIdx = Math.min(KINETIC_RAMP.length - 1, Math.round(energy * (KINETIC_RAMP.length - 1)));
        if (s.velocity > 0.55 && qVal > 0.3) {
          ch = state.lean > 0.15 ? '»' : state.lean < -0.15 ? '«' : '彡';
        } else {
          ch = KINETIC_RAMP[kIdx];
        }
      } else {
        // Epistemic Certainty Field (Apple Park ● / ◐ / ○)
        if (qVal < 0.07) {
          ch = ' ';
        } else if (s.certainty === 'documented') {
          ch = qVal > 0.6 ? '●' : '▪';
        } else if (s.certainty === 'reconstructed') {
          ch = qVal > 0.45 ? '◐' : '▫';
        } else {
          ch = qVal > 0.25 ? '○' : '·';
        }
      }

      rowStr += ch;
      certainties.push(s.certainty);

      // Semantic / Certainty / Ink color resolution with Negative-Space Inverse Polarity support
      if (cfg.certaintyLens || cfg.synthMode === 'certainty') {
        colors.push(
          s.certainty === 'documented'
            ? '#3f9e6e'
            : s.certainty === 'reconstructed'
              ? '#e8b823'
              : '#8e9096',
        );
      } else if (s.isEntity) {
        colors.push(invertOn ? '#ffd56a' : '#d9524a');
      } else if (cfg.inkPreset === 'Paper') {
        // Archival Paper Ink Polarity: dark graphite/teal/terracotta on ivory, inverted to luminous parchment on obsidian
        if (invertOn) {
          colors.push(
            s.material === 2 ? '#8cc2de' : s.material === 3 ? '#e9b949' : qVal > 0.72 ? '#ffffff' : '#c9c9cc',
          );
        } else {
          colors.push(
            s.material === 2 ? '#2c6896' : s.material === 3 ? '#8a6a4a' : qVal > 0.72 ? '#141416' : '#55565c',
          );
        }
      } else {
        const rawIdx = Math.min(15, Math.max(1, Math.round(qVal * 14) + 1));
        const inkIdx = invertOn ? 15 - rawIdx : rawIdx;
        colors.push(inks[Math.max(0, Math.min(15, inkIdx))]);
      }
    }
    lines.push(rowStr);
  }

  const totalCells = cols * rows;
  const packed1ByteRaw = totalCells;
  const frameBytes = Math.ceil((totalCells * cfg.bitsPerCell) / 8) + 64;
  const deltaBytes = Math.min(packed1ByteRaw, changedCells * 2 + 16);
  const minuteStreamKB = Number(((Math.min(frameBytes, deltaBytes) * 15 * 60) / 1024).toFixed(1));
  const meanQuantErrorPct = Number(((absErrSum / Math.max(0.001, absValSum)) * 100).toFixed(2));
  const bitLen = cfg.synthMode === 'grammar' ? 8 : cfg.bitsPerCell;
  const sample0Bits = sample0Int.toString(2).padStart(bitLen, '0');

  // Weightroom Hardware Envelopes ("Who can lift this spatial artifact?")
  const usedFrameKB = frameBytes / 1024;
  const hardwareFit: HardwareEnvelopeFit[] = [
    { name: 'Single-File <16 KB', capLabel: '16 KB artifact cap', budgetKB: 16, usedKB: usedFrameKB, fits: usedFrameKB <= 16, pct: Math.min(100, (usedFrameKB / 16) * 100) },
    { name: '1984 Mac (128 KB)', capLabel: '128 KB RAM', budgetKB: 128, usedKB: minuteStreamKB, fits: minuteStreamKB <= 128, pct: Math.min(100, (minuteStreamKB / 128) * 100) },
    { name: 'Budget Mobile Web', capLabel: '512 KB cache', budgetKB: 512, usedKB: minuteStreamKB, fits: minuteStreamKB <= 512, pct: Math.min(100, (minuteStreamKB / 512) * 100) },
    { name: 'Offline HTML Book', capLabel: '2,048 KB cap', budgetKB: 2048, usedKB: minuteStreamKB, fits: minuteStreamKB <= 2048, pct: Math.min(100, (minuteStreamKB / 2048) * 100) },
  ];

  return {
    cols,
    rows,
    lines,
    colors,
    certainties,
    packedBytes,
    telemetry: {
      cols,
      rows,
      totalCells,
      bitsPerCell: cfg.bitsPerCell,
      levels,
      frameBytes,
      packed1ByteRaw,
      deltaBytes,
      minuteStreamKB,
      meanQuantErrorPct,
      materialCounts,
      sampleOriginals,
      sampleQuantized,
      sample0Bits,
      hardwareFit,
    },
  };
}

// ── 16-Ink Oklab Integer-Scaled Optical Renderer (Ride 24 + Apple Park Lens) ──
export function renderOklabSpatialCanvas(
  ctx: CanvasRenderingContext2D,
  state: SpatialPhysicsState,
  cfg: SpatialLabConfig,
  ditherer: OklabInkDitherer,
  thresholdTable: Float32Array,
  worldCtx: WorldRoom2DContext = DEFAULT_WORLD_ROOM_CONTEXT,
) {
  const aspect = ctx.canvas.clientWidth > 0 && ctx.canvas.clientHeight > 0
    ? ctx.canvas.clientWidth / ctx.canvas.clientHeight
    : 16 / 10;
  const targetH = Math.max(72, Math.min(260, Math.round(cfg.resolutionTier * 0.56)));
  const targetW = Math.max(96, Math.round(targetH * aspect));
  if (ctx.canvas.width !== targetW || ctx.canvas.height !== targetH) {
    ctx.canvas.width = targetW;
    ctx.canvas.height = targetH;
  }

  const img = ctx.createImageData(targetW, targetH);
  const d = img.data;
  ditherer.configure(cfg.inkPreset, cfg.calmPenalty);
  if (cfg.ditherKernel === 'grain') {
    buildThresholdTable('grain', thresholdTable);
  }
  const invertOn = Boolean(cfg.invert);

  const hslToRgb = (h: number, s: number, l: number): [number, number, number] => {
    const hn = ((h % 360) + 360) % 360 / 60;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs((hn % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (hn < 1) { r = c; g = x; }
    else if (hn < 2) { r = x; g = c; }
    else if (hn < 3) { g = c; b = x; }
    else if (hn < 4) { g = x; b = c; }
    else if (hn < 5) { r = x; b = c; }
    else { r = c; b = x; }
    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
  };

  for (let y = 0, i = 0; y < targetH; y++) {
    const v = (y + 0.5) / targetH;
    for (let x = 0; x < targetW; x++, i++) {
      const u = (x + 0.5) / targetW;
      const sample = sampleSpatialField(u, v, state, cfg, worldCtx);
      let rgb: [number, number, number];
      if (cfg.certaintyLens) {
        if (sample.certainty === 'documented') {
          rgb = [63, 158, 110];
        } else if (sample.certainty === 'reconstructed') {
          rgb = [233, 185, 73];
        } else {
          const lum = Math.round(35 + sample.density * 185);
          rgb = [lum, lum, Math.min(255, lum + 8)];
        }
      } else {
        const sat = 0.52 + sample.velocity * 0.36;
        const baseL = cfg.inkPreset === 'Paper' ? 0.92 - sample.density * 0.78 : 0.08 + sample.density * 0.74;
        rgb = hslToRgb(sample.hue, sat, Math.max(0.05, Math.min(0.95, baseL)));
      }
      if (invertOn) {
        rgb = [255 - rgb[0], 255 - rgb[1], 255 - rgb[2]];
      }
      const o = i * 4;
      d[o] = rgb[0];
      d[o + 1] = rgb[1];
      d[o + 2] = rgb[2];
      d[o + 3] = 255;
    }
  }

  ditherer.quantizeImageData(img, thresholdTable);
  ctx.putImageData(img, 0, 0);
}

export function exportGlyphArtifactText(frame: QuantizedGlyphFrame, cfg: SpatialLabConfig): string {
  const header = [
    `# QUANTIZED 2D SPATIAL-GLYPH ARTIFACT (LOCKED 1-BYTE PREDETERMINED GRAMMAR)`,
    `# Solver: ${cfg.solver.toUpperCase()} | Mode: ${cfg.synthMode} | Precision: ${cfg.bitsPerCell}-bit/cell (${frame.telemetry.levels} levels)`,
    `# Footprint: ${frame.telemetry.frameBytes} B/fr (1B Grammar Raw: ${frame.telemetry.packed1ByteRaw} B, Delta: ${frame.telemetry.deltaBytes} B) | Avg Error: ${frame.telemetry.meanQuantErrorPct}%`,
    '',
  ];
  return [...header, ...frame.lines].join('\n');
}

export function exportGlyphArtifactJson(frame: QuantizedGlyphFrame, cfg: SpatialLabConfig): string {
  return JSON.stringify(
    {
      format: 'onaroom-spatial-glyph-v1',
      timestamp: new Date().toISOString(),
      config: cfg,
      weightroom: {
        cols: frame.cols,
        rows: frame.rows,
        bitsPerCell: frame.telemetry.bitsPerCell,
        frameBytes: frame.telemetry.frameBytes,
        minuteStreamKB: frame.telemetry.minuteStreamKB,
        meanQuantErrorPct: frame.telemetry.meanQuantErrorPct,
        sample0Bits: frame.telemetry.sample0Bits,
      },
      artifactLines: frame.lines,
    },
    null,
    2,
  );
}
