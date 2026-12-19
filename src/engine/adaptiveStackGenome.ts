// Adaptive Stack Genome & Closed-Loop Fabric System
// Encodes character silhouette, chroma strata, active system mode, embedded fabric physics,
// and a 3x3 environmental trigger matrix into a deterministic 16-byte (128-bit) portable genome,
// coupled with a zero-allocation critically damped closed-loop controller across all 3 realms.

export type AdaptiveModeId = 'fabric' | 'morph' | 'resonance' | 'lumen';

export type FabricTypeId =
  | 'woven-paper'
  | 'silk-organza'
  | 'raw-linen'
  | 'acoustic-felt'
  | 'brass-mesh'
  | 'iridescent-foil';

export type CharacterArchetypeId =
  | 'vellum-walker'
  | 'organza-kite'
  | 'felt-architect'
  | 'brass-meridian';

export type AdaptiveRealmId = 'paper-sky' | 'sanctuary' | 'pascal3d' | 'preview';

export interface EnvironmentalSensors {
  /** Normalized 0..1 combined player movement speed & proximity to surfaces/landmarks */
  proximitySpeed: number;
  /** Normalized 0..1 sky luminance, solar elevation, and Turrell aperture glow */
  skyLight: number;
  /** Normalized 0..1 Horizon audio spectrum amplitude & ambient resonance */
  audioResonance: number;
}

/**
 * 3x3 closed-loop coupling matrix mapping:
 * Rows (Actuators): 0 = Slice Relief & Scale, 1 = Elastic Shear & Flutter, 2 = Weave, Dither & Sheen
 * Cols (Sensors):   0 = Proximity & Speed,    1 = Sky Light & Aperture,    2 = Horizon Audio
 * Each weight is quantized to [-1, +1] (signed 4-bit: -7..+7).
 */
export interface TriggerMatrix3x3 {
  // Actuator 0: Slice spacing, scale, and stack height shifts
  reliefFromProximity: number;
  reliefFromSkyLight: number;
  reliefFromAudio: number;
  // Actuator 1: Elastic shear, flutter, and wind wave motion
  shearFromProximity: number;
  shearFromSkyLight: number;
  shearFromAudio: number;
  // Actuator 2: Surface weave shader, Bayer dither, and sheen changes
  weaveFromProximity: number;
  weaveFromSkyLight: number;
  weaveFromAudio: number;
}

export interface StackGenome {
  // Register 0 — Silhouette Grammar (32 bits / 4 bytes)
  archetype: CharacterArchetypeId;
  sliceCount: number; // 4..12 discrete sprite slices
  taperRatio: number; // 0.50..1.50
  flareRatio: number; // 0.60..1.70
  heightScale: number; // 0.72..1.38
  stanceBias: number; // -1.0..+1.0

  // Register 1 — Chroma & Strata Grammar (24 bits / 3 bytes)
  primaryInk: number; // 0..15 index into GENOME_INK_PALETTE
  accentInk: number; // 0..15 index into GENOME_INK_PALETTE
  strataContrast: number; // 0.0..1.0
  weaveScale: number; // 0.4..2.4

  // Register 2 — Mode & Embedded Fabric Physics (32 bits / 4 bytes)
  mode: AdaptiveModeId;
  fabricType: FabricTypeId;
  elasticity: number; // 0.0..1.0
  damping: number; // 0.15..1.0
  baseRelief: number; // 0.40..2.00
  homeostasisRate: number; // 0.20..1.00

  // Register 3 — Closed-Loop Trigger Matrix & Tension Regulator (40 bits / 5 bytes)
  matrix: TriggerMatrix3x3;
  tensionFeedback: number; // 0.0..1.0 Hookean self-limiting clamp & sheen redirection
}

export interface CharacterRosterEntry {
  id: string;
  name: string;
  note: string;
  builtIn?: boolean;
  code: string;
  genome: StackGenome;
  updatedAt: number;
}

export interface AdaptiveModeMeta {
  id: AdaptiveModeId;
  index: number;
  label: string;
  summary: string;
  /** Actuator gain multipliers: [relief, shear, weave] */
  actuatorBias: [number, number, number];
  /** Sensor priority weights: [proximity, skyLight, audio] */
  sensorBias: [number, number, number];
}

export interface FabricTypeMeta {
  id: FabricTypeId;
  index: number;
  label: string;
  weaveKind: string;
  summary: string;
  swatchHex: string;
  sheenRgb: [number, number, number];
  defaultElasticity: number;
  defaultDamping: number;
  defaultRelief: number;
  defaultWeaveScale: number;
  sheenBase: number;
  ditherBias: number;
  rippleBaseHz: number;
}

export interface AdaptiveRuntimeFrame {
  // Smoothed environmental sensors (0..1)
  proximitySpeed: number;
  skyLight: number;
  audioResonance: number;
  // Solved closed-loop actuator outputs
  reliefScale: number; // ~0.55..1.85 vertical slice spacing & scale multiplier
  shearWave: number; // 0.0..1.5 elastic shear & wind flutter amplitude
  weaveEnergy: number; // 0.0..1.5 weave texture contrast & ripple excitation
  rippleFreq: number; // Hz for shader traveling waves
  sheenIntensity: number; // 0.0..1.6 directional Fresnel / anisotropic sheen
  ditherShift: number; // -0.35..+0.35 Bayer threshold modulation
  tension: number; // 0.0..1.0 Hookean negative-feedback saturation meter
  phase: number; // Continuous phase accumulator
  // Direct shader convenience scalars
  fabricIndex: number;
  modeIndex: number;
  weaveScale: number;
  strataContrast: number;
  heightScale: number;
  flareRatio: number;
  taperRatio: number;
  sliceCount: number;
  primaryRgb: [number, number, number];
  accentRgb: [number, number, number];
  sheenRgb: [number, number, number];
}

export interface GenomeRegisterBreakdown {
  id: string;
  label: string;
  bits: number;
  bytes: number;
  hex: string;
  fields: string;
}

export interface StorageParadigmBenchmark {
  id: string;
  label: string;
  footprint: string;
  crossRealm: string;
  morphSpeed: string;
  tradeOff: string;
  active?: boolean;
}

// ─── Curated 16-Ink Architectural & Textile Palette ──────────────────────────
export const GENOME_INK_PALETTE: { name: string; hex: string; rgb: [number, number, number] }[] = [
  { name: 'Obsidian Ink', hex: '#14171f', rgb: [0.078, 0.09, 0.122] },
  { name: 'Cobalt Indigo', hex: '#284575', rgb: [0.157, 0.271, 0.459] },
  { name: 'Slate Indigo', hex: '#394c66', rgb: [0.224, 0.298, 0.4] },
  { name: 'Vellum Cream', hex: '#ece6d8', rgb: [0.925, 0.902, 0.847] },
  { name: 'Raw Linen', hex: '#d4c3a3', rgb: [0.831, 0.765, 0.639] },
  { name: 'Warm Ochre', hex: '#d89b3c', rgb: [0.847, 0.608, 0.235] },
  { name: 'Vermilion Seal', hex: '#c8453b', rgb: [0.784, 0.271, 0.231] },
  { name: 'Terracotta Clay', hex: '#b86443', rgb: [0.722, 0.392, 0.263] },
  { name: 'Blue Ridge Pine', hex: '#2e5746', rgb: [0.18, 0.341, 0.275] },
  { name: 'Moss Lichen', hex: '#5f825b', rgb: [0.373, 0.51, 0.357] },
  { name: 'Cerulean Sky', hex: '#4f86b8', rgb: [0.31, 0.525, 0.722] },
  { name: 'Glacier Mist', hex: '#9ec4d9', rgb: [0.62, 0.769, 0.851] },
  { name: 'Burnished Brass', hex: '#b69254', rgb: [0.714, 0.573, 0.329] },
  { name: 'Oxidized Copper', hex: '#4a857e', rgb: [0.29, 0.522, 0.494] },
  { name: 'Mulberry Dusk', hex: '#6c496e', rgb: [0.424, 0.286, 0.431] },
  { name: 'Pearl Organza', hex: '#f5f2eb', rgb: [0.961, 0.949, 0.922] },
];

export const ADAPTIVE_MODES: AdaptiveModeMeta[] = [
  {
    id: 'fabric',
    index: 0,
    label: 'Fabric',
    summary: 'Tactile cloth weave, velocity shear flutter, and directional sheen',
    actuatorBias: [0.85, 1.25, 1.25],
    sensorBias: [1.15, 0.9, 0.95],
  },
  {
    id: 'morph',
    index: 1,
    label: 'Morph',
    summary: 'Architectural slice spacing, stack height expansion, and form taper',
    actuatorBias: [1.4, 0.75, 0.85],
    sensorBias: [1.2, 1.0, 0.85],
  },
  {
    id: 'resonance',
    index: 2,
    label: 'Resonance',
    summary: 'Horizon audio harmonic breathing, standing-wave flutter, and dither pulse',
    actuatorBias: [1.1, 1.15, 1.1],
    sensorBias: [0.75, 0.7, 1.55],
  },
  {
    id: 'lumen',
    index: 3,
    label: 'Lumen',
    summary: 'Phototropic sky-light unfurling, aperture glow sheen, and tonal dither shift',
    actuatorBias: [1.05, 0.85, 1.4],
    sensorBias: [0.75, 1.55, 0.75],
  },
];

export const FABRIC_TYPES: FabricTypeMeta[] = [
  {
    id: 'woven-paper',
    index: 0,
    label: 'Woven Paper',
    weaveKind: 'Laid cross-fiber',
    summary: 'Crisp folded card stock with sharp strata ridges and springy crease recovery',
    swatchHex: '#e7dfce',
    sheenRgb: [0.98, 0.95, 0.88],
    defaultElasticity: 0.34,
    defaultDamping: 0.78,
    defaultRelief: 1.0,
    defaultWeaveScale: 1.1,
    sheenBase: 0.24,
    ditherBias: 0.04,
    rippleBaseHz: 2.2,
  },
  {
    id: 'silk-organza',
    index: 1,
    label: 'Silk Organza',
    weaveKind: 'Diagonal luminous twill',
    summary: 'Featherweight elastic drape with rapid wind ripples and pearlescent rim sheen',
    swatchHex: '#d7e2ec',
    sheenRgb: [0.92, 0.96, 1.0],
    defaultElasticity: 0.88,
    defaultDamping: 0.38,
    defaultRelief: 1.24,
    defaultWeaveScale: 1.55,
    sheenBase: 0.78,
    ditherBias: -0.1,
    rippleBaseHz: 5.4,
  },
  {
    id: 'raw-linen',
    index: 2,
    label: 'Raw Linen',
    weaveKind: 'Slubbed plain weave',
    summary: 'Organic architectural canvas with balanced wind sway and tactile matte tooth',
    swatchHex: '#cbb896',
    sheenRgb: [0.95, 0.89, 0.77],
    defaultElasticity: 0.56,
    defaultDamping: 0.62,
    defaultRelief: 1.08,
    defaultWeaveScale: 1.35,
    sheenBase: 0.34,
    ditherBias: 0.08,
    rippleBaseHz: 3.1,
  },
  {
    id: 'acoustic-felt',
    index: 3,
    label: 'Acoustic Felt',
    weaveKind: 'Dense wool stipple',
    summary: 'High-damping sound absorber that channels Horizon bass into thick stacked relief',
    swatchHex: '#4f5d66',
    sheenRgb: [0.76, 0.81, 0.84],
    defaultElasticity: 0.26,
    defaultDamping: 0.9,
    defaultRelief: 1.46,
    defaultWeaveScale: 0.85,
    sheenBase: 0.16,
    ditherBias: 0.18,
    rippleBaseHz: 1.5,
  },
  {
    id: 'brass-mesh',
    index: 4,
    label: 'Brass Mesh',
    weaveKind: 'Architectural wire lattice',
    summary: 'Semi-rigid metallic screen with crisp anisotropic catchlights and tight micro-vibration',
    swatchHex: '#b99352',
    sheenRgb: [1.0, 0.85, 0.52],
    defaultElasticity: 0.44,
    defaultDamping: 0.72,
    defaultRelief: 1.15,
    defaultWeaveScale: 1.85,
    sheenBase: 0.88,
    ditherBias: 0.12,
    rippleBaseHz: 6.2,
  },
  {
    id: 'iridescent-foil',
    index: 5,
    label: 'Iridescent Foil',
    weaveKind: 'Thin-film interference',
    summary: 'Phototropic membrane shifting chromatic sheen and crisp facet creases under sky light',
    swatchHex: '#8ba7c9',
    sheenRgb: [0.74, 0.9, 1.0],
    defaultElasticity: 0.74,
    defaultDamping: 0.48,
    defaultRelief: 1.32,
    defaultWeaveScale: 1.2,
    sheenBase: 1.05,
    ditherBias: -0.14,
    rippleBaseHz: 4.5,
  },
];

export const ARCHETYPE_IDS: CharacterArchetypeId[] = [
  'vellum-walker',
  'organza-kite',
  'felt-architect',
  'brass-meridian',
];

export const STORAGE_PARADIGM_BENCHMARKS: StorageParadigmBenchmark[] = [
  {
    id: 'genome-128',
    label: '128-Bit Parametric Stack Genome',
    footprint: '16 bytes',
    crossRealm: 'WebGL2 · Canvas2D · Three.js',
    morphSpeed: 'Zero-reload live uniforms',
    tradeOff: 'Procedural sprite-stack & composite grammar rather than arbitrary sculpts',
    active: true,
  },
  {
    id: 'rle-strip',
    label: 'RLE Voxel / Slice Strip',
    footprint: '1.5–12 KB',
    crossRealm: 'Needs per-engine slice decoder',
    morphSpeed: 'Re-uploads texture on edit',
    tradeOff: 'Supports hand-drawn pixels, but rigid under continuous adaptation',
  },
  {
    id: 'gltf-rig',
    label: 'Rigged Mesh + Blendshapes (glTF)',
    footprint: '200 KB–4 MB',
    crossRealm: 'Breaks 2D/sprite-stack parity',
    morphSpeed: 'Heavy skinning & asset fetch',
    tradeOff: 'High authoring cost; excessive payload for closed-loop adaptive entities',
  },
];

export function getAdaptiveModeMeta(id: AdaptiveModeId): AdaptiveModeMeta {
  return ADAPTIVE_MODES.find((m) => m.id === id) ?? ADAPTIVE_MODES[0];
}

export function getFabricTypeMeta(id: FabricTypeId): FabricTypeMeta {
  return FABRIC_TYPES.find((f) => f.id === id) ?? FABRIC_TYPES[0];
}

export function getGenomeInk(index: number) {
  const i = Math.max(0, Math.min(GENOME_INK_PALETTE.length - 1, Math.round(index)));
  return GENOME_INK_PALETTE[i];
}

// ─── Curated Starter Character Genomes ───────────────────────────────────────
export const BUILTIN_CHARACTER_SPECS: {
  id: string;
  name: string;
  note: string;
  genome: StackGenome;
}[] = [
  {
    id: 'vellum-walker',
    name: 'Vellum Walker',
    note: 'Balanced Paper Sky silhouette · crisp laid paper strata with responsive wind shear',
    genome: {
      archetype: 'vellum-walker',
      sliceCount: 6,
      taperRatio: 1.0,
      flareRatio: 1.05,
      heightScale: 1.0,
      stanceBias: 0.0,
      primaryInk: 1, // Cobalt Indigo
      accentInk: 3, // Vellum Cream
      strataContrast: 0.62,
      weaveScale: 1.1,
      mode: 'fabric',
      fabricType: 'woven-paper',
      elasticity: 0.42,
      damping: 0.72,
      baseRelief: 1.02,
      homeostasisRate: 0.65,
      matrix: {
        reliefFromProximity: 0.42,
        reliefFromSkyLight: 0.28,
        reliefFromAudio: 0.56,
        shearFromProximity: 0.72,
        shearFromSkyLight: 0.14,
        shearFromAudio: 0.42,
        weaveFromProximity: 0.28,
        weaveFromSkyLight: 0.56,
        weaveFromAudio: 0.42,
      },
      tensionFeedback: 0.6,
    },
  },
  {
    id: 'organza-kite',
    name: 'Organza Kite',
    note: 'High-elasticity silk glider · wide blooming cloak with pearlescent sky-light sheen',
    genome: {
      archetype: 'organza-kite',
      sliceCount: 9,
      taperRatio: 0.84,
      flareRatio: 1.48,
      heightScale: 1.08,
      stanceBias: 0.22,
      primaryInk: 10, // Cerulean Sky
      accentInk: 15, // Pearl Organza
      strataContrast: 0.48,
      weaveScale: 1.55,
      mode: 'fabric',
      fabricType: 'silk-organza',
      elasticity: 0.88,
      damping: 0.38,
      baseRelief: 1.24,
      homeostasisRate: 0.52,
      matrix: {
        reliefFromProximity: 0.56,
        reliefFromSkyLight: 0.42,
        reliefFromAudio: 0.28,
        shearFromProximity: 1.0,
        shearFromSkyLight: 0.28,
        shearFromAudio: 0.56,
        weaveFromProximity: 0.42,
        weaveFromSkyLight: 0.85,
        weaveFromAudio: 0.28,
      },
      tensionFeedback: 0.74,
    },
  },
  {
    id: 'felt-architect',
    name: 'Felt Architect',
    note: 'Acoustic wool monolith · converts Horizon bass into deep stacked slice relief',
    genome: {
      archetype: 'felt-architect',
      sliceCount: 11,
      taperRatio: 1.24,
      flareRatio: 0.82,
      heightScale: 1.14,
      stanceBias: -0.14,
      primaryInk: 8, // Blue Ridge Pine
      accentInk: 4, // Raw Linen
      strataContrast: 0.82,
      weaveScale: 0.85,
      mode: 'resonance',
      fabricType: 'acoustic-felt',
      elasticity: 0.28,
      damping: 0.88,
      baseRelief: 1.46,
      homeostasisRate: 0.78,
      matrix: {
        reliefFromProximity: 0.28,
        reliefFromSkyLight: 0.14,
        reliefFromAudio: 1.0,
        shearFromProximity: 0.28,
        shearFromSkyLight: 0.0,
        shearFromAudio: 0.56,
        weaveFromProximity: 0.14,
        weaveFromSkyLight: 0.42,
        weaveFromAudio: 0.85,
      },
      tensionFeedback: 0.53,
    },
  },
  {
    id: 'brass-meridian',
    name: 'Brass Meridian',
    note: 'Phototropic brass lattice · sharp dither harmonics & metallic aperture glint',
    genome: {
      archetype: 'brass-meridian',
      sliceCount: 8,
      taperRatio: 1.1,
      flareRatio: 1.18,
      heightScale: 1.04,
      stanceBias: 0.1,
      primaryInk: 12, // Burnished Brass
      accentInk: 6, // Vermilion Seal
      strataContrast: 0.76,
      weaveScale: 1.85,
      mode: 'lumen',
      fabricType: 'brass-mesh',
      elasticity: 0.46,
      damping: 0.7,
      baseRelief: 1.18,
      homeostasisRate: 0.7,
      matrix: {
        reliefFromProximity: 0.42,
        reliefFromSkyLight: 0.85,
        reliefFromAudio: 0.42,
        shearFromProximity: 0.56,
        shearFromSkyLight: 0.42,
        shearFromAudio: 0.42,
        weaveFromProximity: 0.42,
        weaveFromSkyLight: 1.0,
        weaveFromAudio: 0.56,
      },
      tensionFeedback: 0.8,
    },
  },
];

// ─── Bit-Exact 128-Bit (16-Byte) Genome Codec + CRC-8 Base32 ─────────────────
const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}

function quantize(v: number, min: number, max: number, bits: number): number {
  const maxInt = (1 << bits) - 1;
  const t = clamp01((v - min) / Math.max(1e-6, max - min));
  return Math.round(t * maxInt);
}

function dequantize(q: number, min: number, max: number, bits: number): number {
  const maxInt = (1 << bits) - 1;
  return min + (Math.max(0, Math.min(maxInt, q)) / maxInt) * (max - min);
}

function quantizeSigned4(v: number): number {
  const clamped = Math.max(-1, Math.min(1, Number.isFinite(v) ? v : 0));
  const s = Math.round(clamped * 7); // -7..+7
  return (s + 7) & 0x0f; // 0..14
}

function dequantizeSigned4(q: number): number {
  const clamped = Math.max(0, Math.min(14, q & 0x0f));
  return (clamped - 7) / 7;
}

class BitWriter {
  bytes = new Uint8Array(16);
  bitPos = 0;

  write(val: number, bits: number) {
    for (let i = bits - 1; i >= 0; i--) {
      const bit = (val >>> i) & 1;
      const byteIdx = this.bitPos >>> 3;
      const bitInByte = 7 - (this.bitPos & 7);
      if (byteIdx < this.bytes.length && bit) {
        this.bytes[byteIdx] |= 1 << bitInByte;
      }
      this.bitPos++;
    }
  }
}

class BitReader {
  bitPos = 0;
  constructor(private bytes: Uint8Array) {}

  read(bits: number): number {
    let out = 0;
    for (let i = 0; i < bits; i++) {
      const byteIdx = this.bitPos >>> 3;
      const bitInByte = 7 - (this.bitPos & 7);
      const bit = byteIdx < this.bytes.length ? (this.bytes[byteIdx] >>> bitInByte) & 1 : 0;
      out = (out << 1) | bit;
      this.bitPos++;
    }
    return out;
  }
}

export function encodeStackGenomeBytes(g: StackGenome): Uint8Array {
  const w = new BitWriter();

  // Register 0: Silhouette Grammar (32 bits)
  const archIdx = Math.max(0, ARCHETYPE_IDS.indexOf(g.archetype));
  w.write(archIdx, 2);
  w.write(quantize(g.sliceCount, 4, 12, 4), 4);
  w.write(quantize(g.taperRatio, 0.5, 1.5, 6), 6);
  w.write(quantize(g.flareRatio, 0.6, 1.7, 6), 6);
  w.write(quantize(g.heightScale, 0.72, 1.38, 7), 7);
  w.write(quantize(g.stanceBias, -1.0, 1.0, 7), 7);

  // Register 1: Chroma & Strata Grammar (24 bits)
  w.write(Math.max(0, Math.min(15, Math.round(g.primaryInk))), 4);
  w.write(Math.max(0, Math.min(15, Math.round(g.accentInk))), 4);
  w.write(quantize(g.strataContrast, 0.0, 1.0, 8), 8);
  w.write(quantize(g.weaveScale, 0.4, 2.4, 8), 8);

  // Register 2: Mode & Embedded Fabric Physics (32 bits)
  w.write(getAdaptiveModeMeta(g.mode).index, 2);
  w.write(getFabricTypeMeta(g.fabricType).index, 3);
  w.write(quantize(g.elasticity, 0.0, 1.0, 7), 7);
  w.write(quantize(g.damping, 0.15, 1.0, 7), 7);
  w.write(quantize(g.baseRelief, 0.4, 2.0, 7), 7);
  w.write(quantize(g.homeostasisRate, 0.2, 1.0, 6), 6);

  // Register 3: Closed-Loop 3x3 Trigger Matrix + Tension Feedback (40 bits)
  w.write(quantizeSigned4(g.matrix.reliefFromProximity), 4);
  w.write(quantizeSigned4(g.matrix.reliefFromSkyLight), 4);
  w.write(quantizeSigned4(g.matrix.reliefFromAudio), 4);
  w.write(quantizeSigned4(g.matrix.shearFromProximity), 4);
  w.write(quantizeSigned4(g.matrix.shearFromSkyLight), 4);
  w.write(quantizeSigned4(g.matrix.shearFromAudio), 4);
  w.write(quantizeSigned4(g.matrix.weaveFromProximity), 4);
  w.write(quantizeSigned4(g.matrix.weaveFromSkyLight), 4);
  w.write(quantizeSigned4(g.matrix.weaveFromAudio), 4);
  w.write(quantize(g.tensionFeedback, 0.0, 1.0, 4), 4);

  return w.bytes;
}

export function decodeStackGenomeBytes(bytes: Uint8Array): StackGenome {
  const r = new BitReader(bytes);

  const archIdx = r.read(2);
  const sliceCount = Math.round(dequantize(r.read(4), 4, 12, 4));
  const taperRatio = Number(dequantize(r.read(6), 0.5, 1.5, 6).toFixed(3));
  const flareRatio = Number(dequantize(r.read(6), 0.6, 1.7, 6).toFixed(3));
  const heightScale = Number(dequantize(r.read(7), 0.72, 1.38, 7).toFixed(3));
  const stanceBias = Number(dequantize(r.read(7), -1.0, 1.0, 7).toFixed(3));

  const primaryInk = r.read(4);
  const accentInk = r.read(4);
  const strataContrast = Number(dequantize(r.read(8), 0.0, 1.0, 8).toFixed(3));
  const weaveScale = Number(dequantize(r.read(8), 0.4, 2.4, 8).toFixed(3));

  const modeIdx = r.read(2);
  const fabricIdx = r.read(3);
  const elasticity = Number(dequantize(r.read(7), 0.0, 1.0, 7).toFixed(3));
  const damping = Number(dequantize(r.read(7), 0.15, 1.0, 7).toFixed(3));
  const baseRelief = Number(dequantize(r.read(7), 0.4, 2.0, 7).toFixed(3));
  const homeostasisRate = Number(dequantize(r.read(6), 0.2, 1.0, 6).toFixed(3));

  const matrix: TriggerMatrix3x3 = {
    reliefFromProximity: Number(dequantizeSigned4(r.read(4)).toFixed(3)),
    reliefFromSkyLight: Number(dequantizeSigned4(r.read(4)).toFixed(3)),
    reliefFromAudio: Number(dequantizeSigned4(r.read(4)).toFixed(3)),
    shearFromProximity: Number(dequantizeSigned4(r.read(4)).toFixed(3)),
    shearFromSkyLight: Number(dequantizeSigned4(r.read(4)).toFixed(3)),
    shearFromAudio: Number(dequantizeSigned4(r.read(4)).toFixed(3)),
    weaveFromProximity: Number(dequantizeSigned4(r.read(4)).toFixed(3)),
    weaveFromSkyLight: Number(dequantizeSigned4(r.read(4)).toFixed(3)),
    weaveFromAudio: Number(dequantizeSigned4(r.read(4)).toFixed(3)),
  };
  const tensionFeedback = Number(dequantize(r.read(4), 0.0, 1.0, 4).toFixed(3));

  return {
    archetype: ARCHETYPE_IDS[archIdx] ?? 'vellum-walker',
    sliceCount,
    taperRatio,
    flareRatio,
    heightScale,
    stanceBias,
    primaryInk,
    accentInk,
    strataContrast,
    weaveScale,
    mode: ADAPTIVE_MODES[modeIdx]?.id ?? 'fabric',
    fabricType: FABRIC_TYPES[fabricIdx]?.id ?? 'woven-paper',
    elasticity,
    damping,
    baseRelief,
    homeostasisRate,
    matrix,
    tensionFeedback,
  };
}

function crc8(bytes: Uint8Array): number {
  let crc = 0x5a;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i];
    for (let b = 0; b < 8; b++) {
      crc = (crc & 0x80) !== 0 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
    }
  }
  return crc;
}

/** Encodes 16-byte genome + 1-byte CRC8 into a compact 28-char Crockford Base32 Stack Code */
export function encodeStackGenomeCode(g: StackGenome): string {
  const payload = encodeStackGenomeBytes(g);
  const full = new Uint8Array(17);
  full.set(payload, 0);
  full[16] = crc8(payload);

  // 17 bytes = 136 bits -> 28 Base32 chars (140 bits, 4 trailing zero bits)
  let raw = '';
  let bitBuf = 0;
  let bitCount = 0;
  for (let i = 0; i < full.length; i++) {
    bitBuf = (bitBuf << 8) | full[i];
    bitCount += 8;
    while (bitCount >= 5) {
      bitCount -= 5;
      raw += CROCKFORD_ALPHABET[(bitBuf >>> bitCount) & 0x1f];
    }
  }
  if (bitCount > 0) {
    raw += CROCKFORD_ALPHABET[(bitBuf << (5 - bitCount)) & 0x1f];
  }
  // Group into readable 7x4 blocks prefixed with STK
  const groups: string[] = [];
  for (let i = 0; i < raw.length; i += 4) {
    groups.push(raw.slice(i, i + 4));
  }
  return `STK-${groups.join('-')}`;
}

export function decodeStackGenomeCode(
  input: string,
): { ok: true; genome: StackGenome; bytes: Uint8Array } | { ok: false; error: string } {
  const cleaned = input
    .trim()
    .toUpperCase()
    .replace(/^STK[-:\s]*/, '')
    .replace(/[-\s]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');

  if (cleaned.length !== 28) {
    return {
      ok: false,
      error: `Expected 28 Base32 characters (got ${cleaned.length}).`,
    };
  }

  const out = new Uint8Array(17);
  let bitBuf = 0;
  let bitCount = 0;
  let outIdx = 0;
  for (let i = 0; i < cleaned.length; i++) {
    const val = CROCKFORD_ALPHABET.indexOf(cleaned[i]);
    if (val < 0) {
      return { ok: false, error: `Invalid symbol "${cleaned[i]}" at position ${i + 1}.` };
    }
    bitBuf = (bitBuf << 5) | val;
    bitCount += 5;
    while (bitCount >= 8 && outIdx < 17) {
      bitCount -= 8;
      out[outIdx++] = (bitBuf >>> bitCount) & 0xff;
    }
  }

  const payload = out.slice(0, 16);
  const expectedCrc = crc8(payload);
  if (out[16] !== expectedCrc) {
    return { ok: false, error: 'Checksum mismatch — verify code characters.' };
  }

  return {
    ok: true,
    genome: decodeStackGenomeBytes(payload),
    bytes: payload,
  };
}

function bytesToHex(bytes: Uint8Array, start: number, len: number): string {
  let s = '';
  for (let i = start; i < start + len; i++) {
    s += bytes[i].toString(16).toUpperCase().padStart(2, '0');
  }
  return s;
}

export function inspectGenomeRegisters(g: StackGenome): GenomeRegisterBreakdown[] {
  const bytes = encodeStackGenomeBytes(g);
  return [
    {
      id: 'R0',
      label: 'Silhouette Grammar',
      bits: 32,
      bytes: 4,
      hex: bytesToHex(bytes, 0, 4),
      fields: `${g.sliceCount} slices · H ${g.heightScale.toFixed(2)} · Flare ${g.flareRatio.toFixed(2)} · Taper ${g.taperRatio.toFixed(2)}`,
    },
    {
      id: 'R1',
      label: 'Chroma & Strata',
      bits: 24,
      bytes: 3,
      hex: bytesToHex(bytes, 4, 3),
      fields: `${getGenomeInk(g.primaryInk).name} / ${getGenomeInk(g.accentInk).name} · Weave ${g.weaveScale.toFixed(2)}×`,
    },
    {
      id: 'R2',
      label: 'Mode & Fabric Physics',
      bits: 32,
      bytes: 4,
      hex: bytesToHex(bytes, 7, 4),
      fields: `${getAdaptiveModeMeta(g.mode).label} · ${getFabricTypeMeta(g.fabricType).label} · E ${Math.round(g.elasticity * 100)}% · D ${Math.round(g.damping * 100)}%`,
    },
    {
      id: 'R3',
      label: 'Closed-Loop 3×3 Matrix',
      bits: 40,
      bytes: 5,
      hex: bytesToHex(bytes, 11, 5),
      fields: `9 signed weights · Tension Clamp ${Math.round(g.tensionFeedback * 100)}%`,
    },
  ];
}

// ─── Zero-Allocation Closed-Loop Adaptive Kernel ─────────────────────────────
export class AdaptiveStackKernel {
  private sProx = 0;
  private sSky = 0.65;
  private sAudio = 0;

  // Critically damped second-order spring states (position & velocity)
  private reliefPos = 1.0;
  private reliefVel = 0;
  private shearPos = 0.1;
  private shearVel = 0;
  private weavePos = 0.25;
  private weaveVel = 0;
  private tensionPos = 0;
  private phase = 0;

  public readonly frame: AdaptiveRuntimeFrame = {
    proximitySpeed: 0,
    skyLight: 0.65,
    audioResonance: 0,
    reliefScale: 1.0,
    shearWave: 0.1,
    weaveEnergy: 0.25,
    rippleFreq: 2.5,
    sheenIntensity: 0.3,
    ditherShift: 0,
    tension: 0,
    phase: 0,
    fabricIndex: 0,
    modeIndex: 0,
    weaveScale: 1.1,
    strataContrast: 0.62,
    heightScale: 1.0,
    flareRatio: 1.05,
    taperRatio: 1.0,
    sliceCount: 6,
    primaryRgb: [0.16, 0.27, 0.46],
    accentRgb: [0.92, 0.9, 0.85],
    sheenRgb: [0.98, 0.95, 0.88],
  };

  public step(
    dtRaw: number,
    genome: StackGenome,
    sensors: EnvironmentalSensors,
    reducedMotion = false,
  ): AdaptiveRuntimeFrame {
    const dt = Math.max(0.001, Math.min(0.05, dtRaw));
    const mode = getAdaptiveModeMeta(genome.mode);
    const fabric = getFabricTypeMeta(genome.fabricType);

    // 1. SENSE: Smooth incoming environmental signals with exponential filter
    const senseAlpha = 1 - Math.exp(-8.5 * dt);
    const rawProx = clamp01(sensors.proximitySpeed);
    const rawSky = clamp01(sensors.skyLight);
    const rawAudio = clamp01(sensors.audioResonance);
    this.sProx += (rawProx - this.sProx) * senseAlpha;
    this.sSky += (rawSky - this.sSky) * senseAlpha;
    this.sAudio += (rawAudio - this.sAudio) * senseAlpha;

    // Apply mode-specific sensor priority weighting
    const eProx = this.sProx * mode.sensorBias[0];
    const eSky = this.sSky * mode.sensorBias[1];
    const eAudio = this.sAudio * mode.sensorBias[2];

    // 2. EVALUATE: 3x3 Trigger Matrix × Mode Actuator Bias × Embedded Fabric Physics
    const m = genome.matrix;
    const rawReliefDelta =
      (m.reliefFromProximity * eProx + m.reliefFromSkyLight * eSky + m.reliefFromAudio * eAudio) *
      0.34 *
      mode.actuatorBias[0];
    const rawShearDrive =
      Math.max(
        0,
        m.shearFromProximity * eProx + m.shearFromSkyLight * eSky + m.shearFromAudio * eAudio,
      ) *
      (0.32 + genome.elasticity * 0.92) *
      mode.actuatorBias[1];
    const rawWeaveDrive =
      Math.max(
        0,
        m.weaveFromProximity * eProx + m.weaveFromSkyLight * eSky + m.weaveFromAudio * eAudio,
      ) *
      0.72 *
      mode.actuatorBias[2];

    // 3. REGULATE (Closed-Loop Hookean Negative Feedback)
    // High combined strain feeds back negatively into stretch/flutter to prevent geometric blowup,
    // and redirects that clamped energy into surface sheen and wave frequency.
    const strain = clamp01((Math.abs(this.reliefPos - genome.baseRelief) * 0.8 + this.shearPos * 0.65) * 0.85);
    const fbTarget = strain * genome.tensionFeedback;
    this.tensionPos += (fbTarget - this.tensionPos) * (1 - Math.exp(-6.0 * dt));
    const clampScale = 1.0 - this.tensionPos * 0.42;

    const targetRelief = Math.max(
      0.55,
      Math.min(1.88, genome.baseRelief + rawReliefDelta * clampScale),
    );
    const motionDamp = reducedMotion ? 0.14 : 1.0;
    const targetShear = Math.max(0.0, Math.min(1.45, rawShearDrive * clampScale * motionDamp));
    const targetWeave = Math.max(
      0.08,
      Math.min(1.5, 0.22 + rawWeaveDrive + this.tensionPos * 0.42),
    );

    // 4. ACTUATE: Critically-damped second-order spring integration with homeostasis
    const omega = 4.0 + genome.homeostasisRate * 9.0; // Natural spring frequency
    const zeta = 0.45 + genome.damping * 0.85; // Damping ratio (prevents oscillation blowup)

    // Relief spring
    const aRelief = omega * omega * (targetRelief - this.reliefPos) - 2 * zeta * omega * this.reliefVel;
    this.reliefVel += aRelief * dt;
    this.reliefPos += this.reliefVel * dt;

    // Shear spring
    const shearOmega = omega * (0.85 + genome.elasticity * 0.55);
    const aShear = shearOmega * shearOmega * (targetShear - this.shearPos) - 2 * zeta * shearOmega * this.shearVel;
    this.shearVel += aShear * dt;
    this.shearPos = Math.max(0, this.shearPos + this.shearVel * dt);

    // Weave energy spring
    const aWeave = omega * omega * (targetWeave - this.weavePos) - 2 * zeta * omega * this.weaveVel;
    this.weaveVel += aWeave * dt;
    this.weavePos = Math.max(0, this.weavePos + this.weaveVel * dt);

    // Ripple frequency accelerates smoothly under redirected tension energy
    const rippleFreq =
      (fabric.rippleBaseHz + this.shearPos * 3.2 + this.tensionPos * 2.4) * (reducedMotion ? 0.2 : 1.0);
    this.phase = (this.phase + dt * rippleFreq) % 6283.185;

    // Directional sheen & Bayer dither shift
    const sheenIntensity = Math.max(
      0.05,
      Math.min(1.65, fabric.sheenBase + this.weavePos * 0.52 + this.tensionPos * 0.34),
    );
    const ditherShift = Math.max(
      -0.35,
      Math.min(0.35, fabric.ditherBias + (this.sSky - 0.5) * 0.18 + (this.weavePos - 0.4) * 0.14),
    );

    const pInk = getGenomeInk(genome.primaryInk).rgb;
    const aInk = getGenomeInk(genome.accentInk).rgb;

    const f = this.frame;
    f.proximitySpeed = this.sProx;
    f.skyLight = this.sSky;
    f.audioResonance = this.sAudio;
    f.reliefScale = Math.max(0.5, Math.min(1.95, this.reliefPos));
    f.shearWave = Math.max(0, Math.min(1.5, this.shearPos));
    f.weaveEnergy = Math.max(0, Math.min(1.5, this.weavePos));
    f.rippleFreq = rippleFreq;
    f.sheenIntensity = sheenIntensity;
    f.ditherShift = ditherShift;
    f.tension = this.tensionPos;
    f.phase = this.phase;
    f.fabricIndex = fabric.index;
    f.modeIndex = mode.index;
    f.weaveScale = genome.weaveScale;
    f.strataContrast = genome.strataContrast;
    f.heightScale = genome.heightScale;
    f.flareRatio = genome.flareRatio;
    f.taperRatio = genome.taperRatio;
    f.sliceCount = genome.sliceCount;
    f.primaryRgb[0] = pInk[0];
    f.primaryRgb[1] = pInk[1];
    f.primaryRgb[2] = pInk[2];
    f.accentRgb[0] = aInk[0];
    f.accentRgb[1] = aInk[1];
    f.accentRgb[2] = aInk[2];
    f.sheenRgb[0] = fabric.sheenRgb[0];
    f.sheenRgb[1] = fabric.sheenRgb[1];
    f.sheenRgb[2] = fabric.sheenRgb[2];
    return f;
  }
}

// ─── Shared Cross-Realm Hub & Persistent Character Roster ────────────────────
const STORAGE_KEY_GENOME = 'vs_adaptive_stack_genome_v1';
const STORAGE_KEY_ROSTER = 'vs_adaptive_stack_roster_v1';

export interface AdaptiveStackSnapshot {
  genome: StackGenome;
  code: string;
  activeCharacterId: string;
  roster: CharacterRosterEntry[];
  probeEnabled: boolean;
  probeSensors: EnvironmentalSensors;
  lastRealmSensors: EnvironmentalSensors;
  lastFrame: AdaptiveRuntimeFrame;
  version: number;
}

function cloneGenome(g: StackGenome): StackGenome {
  return {
    ...g,
    matrix: { ...g.matrix },
  };
}

function makeBuiltInRoster(): CharacterRosterEntry[] {
  return BUILTIN_CHARACTER_SPECS.map((spec, idx) => {
    // Round-trip through 128-bit codec so initial state matches bit-packed representation exactly
    const code = encodeStackGenomeCode(spec.genome);
    const decoded = decodeStackGenomeCode(code);
    const canonical = decoded.ok ? decoded.genome : cloneGenome(spec.genome);
    return {
      id: spec.id,
      name: spec.name,
      note: spec.note,
      builtIn: true,
      code,
      genome: canonical,
      updatedAt: idx,
    };
  });
}

class SharedAdaptiveStackHub {
  private genome: StackGenome;
  private code: string;
  private activeCharacterId: string;
  private roster: CharacterRosterEntry[];
  private probeEnabled = false;
  private probeSensors: EnvironmentalSensors = {
    proximitySpeed: 0.48,
    skyLight: 0.72,
    audioResonance: 0.38,
  };
  private lastRealmSensors: EnvironmentalSensors = {
    proximitySpeed: 0.2,
    skyLight: 0.68,
    audioResonance: 0.15,
  };
  private kernels: Record<AdaptiveRealmId, AdaptiveStackKernel> = {
    'paper-sky': new AdaptiveStackKernel(),
    sanctuary: new AdaptiveStackKernel(),
    pascal3d: new AdaptiveStackKernel(),
    preview: new AdaptiveStackKernel(),
  };
  private listeners = new Set<() => void>();
  private version = 1;
  private snapshotCache: AdaptiveStackSnapshot | null = null;

  constructor() {
    this.roster = this.loadRoster();
    const initial = this.loadInitialGenome();
    this.genome = initial.genome;
    this.code = initial.code;
    this.activeCharacterId = initial.characterId;
    // Prime preview kernel once
    this.kernels.preview.step(0.016, this.genome, this.lastRealmSensors, false);
  }

  private loadRoster(): CharacterRosterEntry[] {
    const builtins = makeBuiltInRoster();
    try {
      const raw = localStorage.getItem(STORAGE_KEY_ROSTER);
      if (!raw) return builtins;
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return builtins;
      const custom: CharacterRosterEntry[] = [];
      for (const item of parsed) {
        if (!item || typeof item.code !== 'string' || typeof item.name !== 'string') continue;
        const dec = decodeStackGenomeCode(item.code);
        if (!dec.ok) continue;
        custom.push({
          id: typeof item.id === 'string' ? item.id : `custom-${Date.now()}-${custom.length}`,
          name: item.name.slice(0, 32),
          note: typeof item.note === 'string' ? item.note.slice(0, 96) : 'Custom 128-bit genome',
          builtIn: false,
          code: encodeStackGenomeCode(dec.genome),
          genome: dec.genome,
          updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
        });
      }
      return [...builtins, ...custom];
    } catch {
      return builtins;
    }
  }

  private saveCustomRoster() {
    try {
      const custom = this.roster
        .filter((r) => !r.builtIn)
        .map((r) => ({
          id: r.id,
          name: r.name,
          note: r.note,
          code: r.code,
          updatedAt: r.updatedAt,
        }));
      localStorage.setItem(STORAGE_KEY_ROSTER, JSON.stringify(custom));
    } catch {
      // ignore storage quota issues
    }
  }

  private loadInitialGenome(): { genome: StackGenome; code: string; characterId: string } {
    const fallback = this.roster[0];
    try {
      const savedCode = localStorage.getItem(STORAGE_KEY_GENOME);
      if (savedCode) {
        const dec = decodeStackGenomeCode(savedCode);
        if (dec.ok) {
          const canonicalCode = encodeStackGenomeCode(dec.genome);
          const match = this.roster.find((r) => r.code === canonicalCode);
          return {
            genome: dec.genome,
            code: canonicalCode,
            characterId: match?.id ?? 'custom-live',
          };
        }
      }
    } catch {
      // ignore
    }
    return {
      genome: cloneGenome(fallback.genome),
      code: fallback.code,
      characterId: fallback.id,
    };
  }

  private persistActiveGenome() {
    try {
      localStorage.setItem(STORAGE_KEY_GENOME, this.code);
    } catch {
      // ignore
    }
  }

  private notify() {
    this.version++;
    this.snapshotCache = null;
    for (const cb of this.listeners) cb();
  }

  public subscribe(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  public getGenome(): StackGenome {
    return this.genome;
  }

  public getSnapshot(): AdaptiveStackSnapshot {
    if (!this.snapshotCache) {
      this.snapshotCache = {
        genome: cloneGenome(this.genome),
        code: this.code,
        activeCharacterId: this.activeCharacterId,
        roster: this.roster,
        probeEnabled: this.probeEnabled,
        probeSensors: { ...this.probeSensors },
        lastRealmSensors: { ...this.lastRealmSensors },
        lastFrame: { ...this.kernels.preview.frame },
        version: this.version,
      };
    }
    return this.snapshotCache;
  }

  public setGenome(next: StackGenome, characterId = 'custom-live') {
    // Canonicalize through 128-bit codec so UI sliders & stored code stay bit-identical
    const code = encodeStackGenomeCode(next);
    const dec = decodeStackGenomeCode(code);
    this.genome = dec.ok ? dec.genome : cloneGenome(next);
    this.code = code;
    this.activeCharacterId = characterId;
    this.persistActiveGenome();
    this.notify();
  }

  public patchGenome(patch: Partial<StackGenome>) {
    this.setGenome(
      {
        ...this.genome,
        ...patch,
        matrix: patch.matrix ? { ...this.genome.matrix, ...patch.matrix } : { ...this.genome.matrix },
      },
      'custom-live',
    );
  }

  public patchMatrix(patch: Partial<TriggerMatrix3x3>) {
    this.patchGenome({ matrix: { ...this.genome.matrix, ...patch } });
  }

  public selectFabricPreset(fabricType: FabricTypeId) {
    const meta = getFabricTypeMeta(fabricType);
    this.patchGenome({
      fabricType,
      elasticity: meta.defaultElasticity,
      damping: meta.defaultDamping,
      baseRelief: meta.defaultRelief,
      weaveScale: meta.defaultWeaveScale,
    });
  }

  public selectCharacter(id: string) {
    const found = this.roster.find((r) => r.id === id);
    if (!found) return;
    this.setGenome(found.genome, found.id);
  }

  public loadFromCode(code: string): { ok: true; code: string } | { ok: false; error: string } {
    const dec = decodeStackGenomeCode(code);
    if (!dec.ok) return dec;
    const canonical = encodeStackGenomeCode(dec.genome);
    const match = this.roster.find((r) => r.code === canonical);
    this.setGenome(dec.genome, match?.id ?? 'custom-live');
    return { ok: true, code: canonical };
  }

  public saveToRoster(name: string, note = ''): CharacterRosterEntry {
    const cleanName = name.trim().slice(0, 32) || `Stack ${this.roster.length + 1}`;
    const cleanNote =
      note.trim().slice(0, 96) ||
      `${getAdaptiveModeMeta(this.genome.mode).label} · ${getFabricTypeMeta(this.genome.fabricType).label}`;
    const entry: CharacterRosterEntry = {
      id: `custom-${Date.now().toString(36)}`,
      name: cleanName,
      note: cleanNote,
      builtIn: false,
      code: this.code,
      genome: cloneGenome(this.genome),
      updatedAt: Date.now(),
    };
    this.roster = [...this.roster, entry];
    this.activeCharacterId = entry.id;
    this.saveCustomRoster();
    this.notify();
    return entry;
  }

  public deleteFromRoster(id: string) {
    const target = this.roster.find((r) => r.id === id);
    if (!target || target.builtIn) return;
    this.roster = this.roster.filter((r) => r.id !== id);
    if (this.activeCharacterId === id) {
      this.activeCharacterId = 'custom-live';
    }
    this.saveCustomRoster();
    this.notify();
  }

  public setProbeEnabled(enabled: boolean) {
    if (this.probeEnabled === enabled) return;
    this.probeEnabled = enabled;
    this.notify();
  }

  public patchProbeSensors(patch: Partial<EnvironmentalSensors>) {
    this.probeSensors = {
      proximitySpeed: clamp01(patch.proximitySpeed ?? this.probeSensors.proximitySpeed),
      skyLight: clamp01(patch.skyLight ?? this.probeSensors.skyLight),
      audioResonance: clamp01(patch.audioResonance ?? this.probeSensors.audioResonance),
    };
    this.notify();
  }

  public exportJson(): string {
    return JSON.stringify(
      {
        schema: 'virginia-sylva.adaptive-stack-genome.v1',
        bytes: 16,
        bits: 128,
        code: this.code,
        genome: this.genome,
      },
      null,
      2,
    );
  }

  public importJson(raw: string): { ok: true; code: string } | { ok: false; error: string } {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.code === 'string') {
        return this.loadFromCode(parsed.code);
      }
      if (parsed && parsed.genome && typeof parsed.genome === 'object') {
        const g = parsed.genome as StackGenome;
        if (g.matrix && typeof g.sliceCount === 'number') {
          this.setGenome(g, 'custom-live');
          return { ok: true, code: this.code };
        }
      }
      return { ok: false, error: 'JSON does not contain a valid Stack Genome or STK code.' };
    } catch {
      return { ok: false, error: 'Invalid JSON payload.' };
    }
  }

  /**
   * Called once per animation frame by Paper Sky, Sanctuary, Pascal 3D, or Workbench Preview.
   * Zero-allocation hot path: mutates and returns the realm's internal AdaptiveRuntimeFrame.
   */
  public stepRealm(
    realm: AdaptiveRealmId,
    dt: number,
    liveSensors: EnvironmentalSensors,
    reducedMotion = false,
  ): AdaptiveRuntimeFrame {
    if (realm !== 'preview') {
      this.lastRealmSensors.proximitySpeed = clamp01(liveSensors.proximitySpeed);
      this.lastRealmSensors.skyLight = clamp01(liveSensors.skyLight);
      this.lastRealmSensors.audioResonance = clamp01(liveSensors.audioResonance);
    }
    const effectiveSensors = this.probeEnabled ? this.probeSensors : liveSensors;
    return this.kernels[realm].step(dt, this.genome, effectiveSensors, reducedMotion);
  }

  public getLastRealmSensors(): EnvironmentalSensors {
    return this.lastRealmSensors;
  }

  public getRealmFrame(realm: AdaptiveRealmId): AdaptiveRuntimeFrame {
    return this.kernels[realm].frame;
  }
}

export const sharedAdaptiveStackHub = new SharedAdaptiveStackHub();
