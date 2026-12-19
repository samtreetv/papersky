// Module 1: Declarative Schema & Opcode Rulebook (User-Facing Bit Allocation & Quantization)
// Eliminates brittle hardcoded bit offsets and QR universality bloat.
// Every parameter carries a configurable bit-width (2-bit, 4-bit, or 5-bit for continuous sliders;
// compact exact bits for enums), min/max bounds, and linear or logarithmic quantization curve,
// hashed into a deterministic 16-bit Schema Fingerprint placed at the start of every optical payload.

import type { WeatherMode } from '../../data/virginiaTrees';
import {
  COLOR_PALETTES,
  ColorPaletteId,
  DeckRecipe,
  OPTICAL_LENSES,
  OpticalLensId,
  STRUCTURAL_ENGINES,
  StructuralEngineId,
  WORLD_MAPS,
  WorldMapId,
} from '../deckSystem';
import type { PhysicsProfileId } from '../paperSky/physicsProfiles';
import type { AsciiGlyphSetId, MotionFxMode } from '../visualFilters';

export type QuantCurve = 'linear' | 'log';
export type EditableBitWidth = 2 | 4 | 5;

export interface PhysicsSolverTuning {
  gravityScale: number; // 0.45..1.85 (1.0 = calibrated default)
  liftOrBuoyancy: number; // 0.50..1.80 (1.0 = calibrated default)
  dragOrGrip: number; // 0.50..1.80 (1.0 = calibrated default)
  windCoupling: number; // 0.00..1.50 (1.0 = calibrated default)
}

export const DEFAULT_PHYSICS_TUNING: PhysicsSolverTuning = {
  gravityScale: 1.0,
  liftOrBuoyancy: 1.0,
  dragOrGrip: 1.0,
  windCoupling: 1.0,
};

export type OpticalParamKey =
  | 'engine'
  | 'palette'
  | 'invert'
  | 'lens'
  | 'glyphSet'
  | 'motion'
  | 'density'
  | 'glow'
  | 'exposure'
  | 'contrast'
  | 'worldMap'
  | 'weather'
  | 'timeOfDay'
  | 'wind'
  | 'physicsProfile'
  | 'soundEnabled'
  | 'gravityScale'
  | 'liftOrBuoyancy'
  | 'dragOrGrip'
  | 'windCoupling';

export interface OpticalParamSpec {
  key: OpticalParamKey;
  label: string;
  kind: 'enum' | 'bool' | 'number';
  bits: number; // 1..5
  editableBits: boolean; // true for continuous sliders so user can choose 2 / 4 / 5 bit depth
  min: number;
  max: number;
  curve: QuantCurve;
  enumValues?: readonly string[];
}

export interface OpticalOperationSlot {
  opcode: number;
  id: string;
  label: string;
  enabled: boolean;
  params: OpticalParamSpec[];
}

export interface OpticalSchema {
  version: number;
  name: string;
  parityRatio: number; // 0.25 -> ~25% Reed-Solomon error correction overhead
  operations: OpticalOperationSlot[];
}

export const ENGINE_ENUM: readonly StructuralEngineId[] = STRUCTURAL_ENGINES.map((e) => e.id);
export const PALETTE_ENUM: readonly ColorPaletteId[] = COLOR_PALETTES.map((p) => p.id);
export const LENS_ENUM: readonly OpticalLensId[] = OPTICAL_LENSES.map((l) => l.id);
export const GLYPH_ENUM: readonly AsciiGlyphSetId[] = [
  'classic',
  'fine',
  'blocks',
  'binary',
  'katakana',
  'kanji',
];
export const MOTION_ENUM: readonly MotionFxMode[] = ['none', 'pulse', 'shimmer', 'reveal', 'push'];
export const MAP_ENUM: readonly WorldMapId[] = WORLD_MAPS.map((m) => m.id);
export const WEATHER_ENUM: readonly WeatherMode[] = ['clear', 'mist', 'rain', 'snow'];
export const PHYSICS_ENUM: readonly PhysicsProfileId[] = ['glide', 'arcade', 'moon', 'skate'];

export function createDefaultOnaroomSchema(): OpticalSchema {
  return {
    version: 1,
    name: 'Onaroom Spatial Rulebook v1',
    parityRatio: 0.25,
    operations: [
      {
        opcode: 0,
        id: 'surface-palette',
        label: 'Surface Engine & Palette',
        enabled: true,
        params: [
          {
            key: 'engine',
            label: 'Visual Engine',
            kind: 'enum',
            bits: 3,
            editableBits: false,
            min: 0,
            max: 7,
            curve: 'linear',
            enumValues: ENGINE_ENUM,
          },
          {
            key: 'palette',
            label: 'Color Palette',
            kind: 'enum',
            bits: 4,
            editableBits: false,
            min: 0,
            max: 9,
            curve: 'linear',
            enumValues: PALETTE_ENUM,
          },
          {
            key: 'invert',
            label: 'Invert Tone',
            kind: 'bool',
            bits: 1,
            editableBits: false,
            min: 0,
            max: 1,
            curve: 'linear',
          },
        ],
      },
      {
        opcode: 1,
        id: 'optical-lens',
        label: 'Optical Lens & Grade',
        enabled: true,
        params: [
          {
            key: 'lens',
            label: 'Optical Lens',
            kind: 'enum',
            bits: 3,
            editableBits: false,
            min: 0,
            max: 4,
            curve: 'linear',
            enumValues: LENS_ENUM,
          },
          {
            key: 'glyphSet',
            label: 'ASCII Ramp',
            kind: 'enum',
            bits: 3,
            editableBits: false,
            min: 0,
            max: 5,
            curve: 'linear',
            enumValues: GLYPH_ENUM,
          },
          {
            key: 'motion',
            label: 'Motion FX',
            kind: 'enum',
            bits: 3,
            editableBits: false,
            min: 0,
            max: 4,
            curve: 'linear',
            enumValues: MOTION_ENUM,
          },
          {
            key: 'density',
            label: 'Cell Density',
            kind: 'number',
            bits: 4,
            editableBits: true,
            min: 0,
            max: 1,
            curve: 'linear',
          },
          {
            key: 'glow',
            label: 'Bloom Glow',
            kind: 'number',
            bits: 4,
            editableBits: true,
            min: 0,
            max: 1,
            curve: 'linear',
          },
          {
            key: 'exposure',
            label: 'Exposure EV',
            kind: 'number',
            bits: 4,
            editableBits: true,
            min: -2,
            max: 2,
            curve: 'linear',
          },
          {
            key: 'contrast',
            label: 'Contrast',
            kind: 'number',
            bits: 4,
            editableBits: true,
            min: 0.5,
            max: 2.5,
            curve: 'log',
          },
        ],
      },
      {
        opcode: 2,
        id: 'world-atmosphere',
        label: 'World Map & Sky',
        enabled: true,
        params: [
          {
            key: 'worldMap',
            label: 'World Map',
            kind: 'enum',
            bits: 2,
            editableBits: false,
            min: 0,
            max: 3,
            curve: 'linear',
            enumValues: MAP_ENUM,
          },
          {
            key: 'weather',
            label: 'Weather',
            kind: 'enum',
            bits: 2,
            editableBits: false,
            min: 0,
            max: 3,
            curve: 'linear',
            enumValues: WEATHER_ENUM,
          },
          {
            key: 'timeOfDay',
            label: 'Daylight Hour',
            kind: 'number',
            bits: 5,
            editableBits: true,
            min: 0,
            max: 23.9,
            curve: 'linear',
          },
          {
            key: 'wind',
            label: 'Wind Speed',
            kind: 'number',
            bits: 4,
            editableBits: true,
            min: 0,
            max: 1,
            curve: 'linear',
          },
        ],
      },
      {
        opcode: 3,
        id: 'physics-solver',
        label: 'Perceptual Physics Solver',
        enabled: true,
        params: [
          {
            key: 'physicsProfile',
            label: 'Solver Mode',
            kind: 'enum',
            bits: 2,
            editableBits: false,
            min: 0,
            max: 3,
            curve: 'linear',
            enumValues: PHYSICS_ENUM,
          },
          {
            key: 'soundEnabled',
            label: 'Ambient Audio',
            kind: 'bool',
            bits: 1,
            editableBits: false,
            min: 0,
            max: 1,
            curve: 'linear',
          },
          {
            key: 'gravityScale',
            label: 'Gravity Scale',
            kind: 'number',
            bits: 4,
            editableBits: true,
            min: 0.45,
            max: 1.85,
            curve: 'log',
          },
          {
            key: 'liftOrBuoyancy',
            label: 'Lift / Buoyancy',
            kind: 'number',
            bits: 4,
            editableBits: true,
            min: 0.5,
            max: 1.8,
            curve: 'linear',
          },
          {
            key: 'dragOrGrip',
            label: 'Edge Grip / Drag',
            kind: 'number',
            bits: 4,
            editableBits: true,
            min: 0.5,
            max: 1.8,
            curve: 'linear',
          },
          {
            key: 'windCoupling',
            label: 'Wind Coupling',
            kind: 'number',
            bits: 2,
            editableBits: true,
            min: 0.0,
            max: 1.5,
            curve: 'linear',
          },
        ],
      },
    ],
  };
}

export const DEFAULT_ONAROOM_SCHEMA: OpticalSchema = createDefaultOnaroomSchema();

/**
 * Computes a deterministic 16-bit Schema Fingerprint (FNV-1a folded to 16 bits)
 * over all enabled operations, parameter keys, bit-widths, bounds, and curves.
 */
export function computeSchemaFingerprint(schema: OpticalSchema): number {
  let h = 0x811c9dc5;
  const mixStr = (s: string) => {
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
  };
  mixStr(`v${schema.version}:`);
  for (const op of schema.operations) {
    if (!op.enabled) continue;
    mixStr(`op${op.opcode}:${op.id}:`);
    for (const p of op.params) {
      mixStr(`${p.key}:${p.bits}:${p.curve}:${p.min}:${p.max};`);
    }
  }
  return ((h >>> 16) ^ (h & 0xffff)) & 0xffff;
}

export function formatSchemaFingerprint(fp: number): string {
  return `#${(fp & 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
}

/**
 * Quantizes a continuous float into an integer in [0 .. (1 << bits) - 1]
 * using either linear or logarithmic scaling.
 */
export function quantizeParam(value: number, spec: OpticalParamSpec): number {
  const maxCode = (1 << spec.bits) - 1;
  if (maxCode <= 0) return 0;
  const clamped = Math.max(spec.min, Math.min(spec.max, value));
  let norm = 0;
  if (spec.curve === 'log' && spec.min > 0 && spec.max > spec.min) {
    const ratio = spec.max / spec.min;
    norm = Math.log(clamped / spec.min) / Math.log(ratio);
  } else {
    norm = (clamped - spec.min) / Math.max(1e-6, spec.max - spec.min);
  }
  return Math.max(0, Math.min(maxCode, Math.round(norm * maxCode)));
}

/**
 * Reconstructs a continuous float from an integer code using the parameter's
 * linear or logarithmic inverse curve.
 */
export function dequantizeParam(code: number, spec: OpticalParamSpec): number {
  const maxCode = (1 << spec.bits) - 1;
  if (maxCode <= 0) return spec.min;
  const norm = Math.max(0, Math.min(1, code / maxCode));
  let raw = spec.min;
  if (spec.curve === 'log' && spec.min > 0 && spec.max > spec.min) {
    raw = spec.min * Math.pow(spec.max / spec.min, norm);
  } else {
    raw = spec.min + norm * (spec.max - spec.min);
  }
  return Number(raw.toFixed(3));
}

export interface SchemaBitBudget {
  headerBits: number; // 16-bit fingerprint + 8-bit opmask + 8-bit payload length = 32 bits
  paramBits: number;
  payloadBytes: number;
  parityBytes: number;
  totalBytes: number;
  totalBits: number;
  cells2Bit: number;
  recommendedGridN: number;
}

export function measureSchemaBudget(schema: OpticalSchema): SchemaBitBudget {
  const headerBits = 24; // 16-bit schema fingerprint + 8-bit enabled-op bitmask
  let paramBits = 0;
  for (const op of schema.operations) {
    if (!op.enabled) continue;
    for (const p of op.params) {
      paramBits += p.bits;
    }
  }
  const payloadBytes = Math.ceil((headerBits + paramBits) / 8);
  // Enforce Shannon 20-28% parity budget (minimum 6 RS parity bytes = corrects up to 3 arbitrary byte errors)
  const parityBytes = Math.max(6, Math.min(12, Math.ceil(payloadBytes * Math.max(0.22, schema.parityRatio)) * 2 / 2));
  const evenParity = parityBytes % 2 === 0 ? parityBytes : parityBytes + 1;
  const totalBytes = payloadBytes + evenParity;
  const totalBits = totalBytes * 8;
  const cells2Bit = Math.ceil(totalBits / 2);

  // Grid N×N minus 36 cells reserved for the 4 (3×3) asymmetric corner fiducials
  // Also reserve 2 header cells for totalBytes + parityBytes framing -> +2 cells
  const neededCells = cells2Bit + 4;
  let recommendedGridN = 12;
  while (recommendedGridN * recommendedGridN - 36 < neededCells && recommendedGridN < 24) {
    recommendedGridN += 2;
  }

  return {
    headerBits,
    paramBits,
    payloadBytes,
    parityBytes: evenParity,
    totalBytes,
    totalBits,
    cells2Bit,
    recommendedGridN,
  };
}

export interface FullSpatialState {
  recipe: DeckRecipe;
  tuning: PhysicsSolverTuning;
}

export function extractParamValue(state: FullSpatialState, key: OpticalParamKey): string | number | boolean {
  const { recipe, tuning } = state;
  switch (key) {
    case 'engine':
      return recipe.engine;
    case 'palette':
      return recipe.palette;
    case 'invert':
      return recipe.invert;
    case 'lens':
      return recipe.lens;
    case 'glyphSet':
      return recipe.glyphSet;
    case 'motion':
      return recipe.motion;
    case 'density':
      return recipe.density;
    case 'glow':
      return recipe.glow;
    case 'exposure':
      return recipe.exposure;
    case 'contrast':
      return recipe.contrast;
    case 'worldMap':
      return recipe.worldMap;
    case 'weather':
      return recipe.weather;
    case 'timeOfDay':
      return recipe.timeOfDay;
    case 'wind':
      return recipe.wind;
    case 'physicsProfile':
      return recipe.physicsProfile;
    case 'soundEnabled':
      return recipe.soundEnabled;
    case 'gravityScale':
      return tuning.gravityScale;
    case 'liftOrBuoyancy':
      return tuning.liftOrBuoyancy;
    case 'dragOrGrip':
      return tuning.dragOrGrip;
    case 'windCoupling':
      return tuning.windCoupling;
  }
}

export function applyParamValue(
  state: FullSpatialState,
  key: OpticalParamKey,
  val: string | number | boolean,
): void {
  const { recipe, tuning } = state;
  switch (key) {
    case 'engine':
      recipe.engine = val as StructuralEngineId;
      break;
    case 'palette':
      recipe.palette = val as ColorPaletteId;
      break;
    case 'invert':
      recipe.invert = Boolean(val);
      break;
    case 'lens':
      recipe.lens = val as OpticalLensId;
      break;
    case 'glyphSet':
      recipe.glyphSet = val as AsciiGlyphSetId;
      break;
    case 'motion':
      recipe.motion = val as MotionFxMode;
      break;
    case 'density':
      recipe.density = Number(val);
      break;
    case 'glow':
      recipe.glow = Number(val);
      break;
    case 'exposure':
      recipe.exposure = Number(val);
      break;
    case 'contrast':
      recipe.contrast = Number(val);
      break;
    case 'worldMap':
      recipe.worldMap = val as WorldMapId;
      break;
    case 'weather':
      recipe.weather = val as WeatherMode;
      break;
    case 'timeOfDay':
      recipe.timeOfDay = Number(val);
      break;
    case 'wind':
      recipe.wind = Number(val);
      break;
    case 'physicsProfile':
      recipe.physicsProfile = val as PhysicsProfileId;
      break;
    case 'soundEnabled':
      recipe.soundEnabled = Boolean(val);
      break;
    case 'gravityScale':
      tuning.gravityScale = Number(val);
      break;
    case 'liftOrBuoyancy':
      tuning.liftOrBuoyancy = Number(val);
      break;
    case 'dragOrGrip':
      tuning.dragOrGrip = Number(val);
      break;
    case 'windCoupling':
      tuning.windCoupling = Number(val);
      break;
  }
}
