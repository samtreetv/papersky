// Experiential Legibility Empirics & Locked Ideal-Spec Registry
// Drives the step-by-step live visual calibration tour across all Visual Engines,
// Optical Lenses, 2D Glyph / 16-Ink Oklab Projections, and Adaptive Stack Fabrics.

import type { ColorPaletteId, WorldMapId } from './deckSystem';
import type { PaperSkyVisualStyle } from './paperSky/CardAtlasShader';
import { PAPER_SKY_STYLES } from './paperSky/CardAtlasShader';
import type { PhysicsProfileId } from './paperSky/physicsProfiles';
import type {
  AsciiGlyphSetId,
  FilterColorTint,
  MotionFxMode,
  VisualFilterSettings,
  VisualFilterStyle,
} from './visualFilters';
import {
  DEFAULT_VISUAL_FILTER,
  SCREEN_FILTER_META,
  densityToCellPx,
} from './visualFilters';
import type { ViewportProjectionMode } from './spatialGlyphEngine';
import type { AdaptiveModeId, FabricTypeId } from './adaptiveStackGenome';

export const LOCKED_SPECS_STORAGE_KEY = 'sylva_locked_legibility_specs_v1';

export type TourTrackId = 'all' | 'engines' | 'lenses' | 'projections';

export type LegibilityArtifactTag =
  | 'clean'
  | 'moire'
  | 'bloom-bleed'
  | 'low-contrast'
  | 'high-glare'
  | 'shimmer';

export const LEGIBILITY_ARTIFACT_TAGS: { id: LegibilityArtifactTag; label: string }[] = [
  { id: 'clean', label: 'Clean' },
  { id: 'moire', label: 'Moiré' },
  { id: 'bloom-bleed', label: 'Bloom Bleed' },
  { id: 'low-contrast', label: 'Low Contrast' },
  { id: 'high-glare', label: 'High Glare' },
  { id: 'shimmer', label: 'Shimmer' },
];

export interface CalibrationStation {
  id: string;
  code: string;
  track: Exclude<TourTrackId, 'all'>;
  category: string;
  title: string;
  subtitle: string;
  swatch: string;
  /** Default recommended spec applied when entering this station */
  defaults: {
    projectionMode: ViewportProjectionMode;
    paperSkyStyle: PaperSkyVisualStyle;
    physicsProfile?: PhysicsProfileId;
    filterPatch: Partial<VisualFilterSettings>;
    adaptiveMode?: AdaptiveModeId;
    fabricType?: FabricTypeId;
  };
  /** Guidance prompt explaining what legibility property to interrogate live */
  inquiryPrompt: string;
}

export interface EmpiricLegibilityMetrics {
  index: number; // 0..100 composite computed legibility score
  cellPx: number;
  contrastHeadroom: number; // 0..100
  glareSafety: number; // 0..100
  spatialClarity: number; // 0..100
  polarity: 'positive-paper' | 'negative-void' | 'inverted-negative';
  verdict: 'OPTIMAL' | 'BALANCED' | 'TUNE DENSITY' | 'CLIPPING RISK';
  diagnostics: string[];
}

export interface LockedModeSpec {
  stationId: string;
  stationCode: string;
  stationTitle: string;
  track: Exclude<TourTrackId, 'all'>;
  lockedAt: string;
  projectionMode: ViewportProjectionMode;
  paperSkyStyle: PaperSkyVisualStyle;
  palette: ColorPaletteId;
  filterStyle: VisualFilterStyle;
  colorTint: FilterColorTint;
  glyphSet: AsciiGlyphSetId;
  density: number;
  exposure: number;
  contrast: number;
  gamma: number;
  detail: number;
  glow: number;
  glowThreshold: number;
  underImage: number;
  invert: boolean;
  motion: MotionFxMode;
  physicsProfile: PhysicsProfileId;
  worldMap: WorldMapId;
  adaptiveMode: AdaptiveModeId;
  fabricType: FabricTypeId;
  ratings: {
    legibility: number; // 1..5
    comfort: number; // 1..5
    identity: number; // 1..5
  };
  artifacts: LegibilityArtifactTag[];
  computedIndex: number;
  note: string;
}

function buildEngineStations(): CalibrationStation[] {
  return PAPER_SKY_STYLES.map((st, idx) => ({
    id: `engine:${st.id}`,
    code: `E${String(idx + 1).padStart(2, '0')}`,
    track: 'engines',
    category: `VISUAL ENGINE · ${st.family.toUpperCase()}`,
    title: st.label,
    subtitle: st.mechanismNote,
    swatch: st.swatch,
    defaults: {
      projectionMode: 'webgl',
      paperSkyStyle: st.id,
      physicsProfile: st.recommendedPhysics,
      filterPatch: {
        ...DEFAULT_VISUAL_FILTER,
        style: 'natural',
        palette: 'natural',
        invert: false,
      },
    },
    inquiryPrompt:
      st.family === 'display'
        ? 'Check low-res pixel pitch and dither stability while moving the camera.'
        : st.family === 'lattice'
          ? 'Check dot/grid moiré and horizon edge crispness across light & dark sky.'
          : 'Check foreground card separation, tonal latitude, and horizon legibility.',
  }));
}

function buildLensStations(): CalibrationStation[] {
  const presets: Record<
    VisualFilterStyle,
    { swatch: string; patch: Partial<VisualFilterSettings>; prompt: string }
  > = {
    natural: {
      swatch: '#7bb5dd',
      patch: { style: 'natural', exposure: 0, contrast: 1.0, glow: 0.3, underImage: 0.16, invert: false },
      prompt: 'Baseline optical grade: lock neutral exposure and glow threshold reference.',
    },
    ascii: {
      swatch: '#9fd87a',
      patch: {
        style: 'ascii',
        glyphSet: 'classic',
        density: 0.64,
        underImage: 0.18,
        glow: 0.36,
        contrast: 1.32,
        detail: 0.45,
        invert: false,
      },
      prompt: 'Interrogate ASCII cell pitch vs. under-image bleed; toggle Invert (I) for ink-on-paper.',
    },
    oil: {
      swatch: '#e8a848',
      patch: { style: 'oil', density: 0.54, contrast: 1.16, glow: 0.28, detail: 0.25, invert: false },
      prompt: 'Tune brush kernel scale so silhouettes stay legible without muddy highlights.',
    },
    dots: {
      swatch: '#f26a56',
      patch: { style: 'dots', density: 0.6, contrast: 1.28, glow: 0.18, underImage: 0.12, invert: false },
      prompt: 'Check halftone dot pitch for zero moiré while panning horizontally.',
    },
    grain: {
      swatch: '#c8c4bc',
      patch: { style: 'grain', density: 0.66, contrast: 1.18, detail: 0.55, glow: 0.24, invert: false },
      prompt: 'Dial silver-grain fineness and unsharp detail before shadow noise clips.',
    },
    scan: {
      swatch: '#4d94ff',
      patch: { style: 'scan', density: 0.62, contrast: 1.24, glow: 0.42, glowThreshold: 0.66, invert: false },
      prompt: 'Balance phosphor scanline pitch and bloom threshold to eliminate eye fatigue.',
    },
    stipple: {
      swatch: '#e86b9c',
      patch: { style: 'stipple', density: 0.68, contrast: 1.12, exposure: 0.05, glow: 0.24, invert: false },
      prompt: 'Verify crisp focal subject separation against the luminous chromatic stipple mist; press I to invert space.',
    },
  };

  return SCREEN_FILTER_META.map((meta, idx) => {
    const p = presets[meta.id];
    return {
      id: `lens:${meta.id}`,
      code: `L${String(idx + 1).padStart(2, '0')}`,
      track: 'lenses',
      category: 'OPTICAL LENS',
      title: meta.title,
      subtitle: meta.summary,
      swatch: p.swatch,
      defaults: {
        projectionMode: 'webgl',
        paperSkyStyle: 'pixel',
        filterPatch: {
          ...DEFAULT_VISUAL_FILTER,
          ...p.patch,
        },
      },
      inquiryPrompt: p.prompt,
    };
  });
}

function buildProjectionAndFabricStations(): CalibrationStation[] {
  return [
    {
      id: 'proj:oklab',
      code: 'P01',
      track: 'projections',
      category: 'PROJECTION · 16-INK',
      title: '16-Ink Oklab Full-Bleed',
      subtitle: 'Perceptually uniform Oklab blue-noise dithering across the live 2D field',
      swatch: '#ff82c2',
      defaults: {
        projectionMode: 'oklab',
        paperSkyStyle: 'pixel',
        filterPatch: { ...DEFAULT_VISUAL_FILTER, style: 'natural', invert: false },
      },
      inquiryPrompt: 'Evaluate Oklab blue-noise chromatic calm and negative-space polarity.',
    },
    {
      id: 'proj:glyph2d',
      code: 'P02',
      track: 'projections',
      category: 'PROJECTION · 1B GRAMMAR',
      title: '2D Spatial-Glyph (1-Byte Cell)',
      subtitle: 'Predetermined 1-byte cell grammar — zero gimmick pure text spatial canvas',
      swatch: '#8ee6a8',
      defaults: {
        projectionMode: 'glyph2d',
        paperSkyStyle: 'pixel',
        filterPatch: { ...DEFAULT_VISUAL_FILTER, style: 'natural', invert: false },
      },
      inquiryPrompt: 'Verify pure monospace text readability, movement cadence, and silhouette contrast.',
    },
    {
      id: 'fabric:woven-paper',
      code: 'F01',
      track: 'projections',
      category: 'EMBEDDED FABRIC · 16B GENOME',
      title: 'Woven Paper + Fabric Mode',
      subtitle: 'Tactile cotton warp/weft with closed-loop spring flutter across sprite stacks',
      swatch: '#f3c978',
      defaults: {
        projectionMode: 'webgl',
        paperSkyStyle: 'pixel',
        filterPatch: { ...DEFAULT_VISUAL_FILTER, style: 'natural', invert: false },
        adaptiveMode: 'fabric',
        fabricType: 'woven-paper',
      },
      inquiryPrompt: 'Inspect slice spacing and paper weave legibility while orbiting or gliding.',
    },
    {
      id: 'fabric:silk-organza',
      code: 'F02',
      track: 'projections',
      category: 'EMBEDDED FABRIC · 16B GENOME',
      title: 'Silk Organza + Morph Mode',
      subtitle: 'Translucent elastic shear with specular rim sheen driven by motion & wind',
      swatch: '#c4b0ff',
      defaults: {
        projectionMode: 'webgl',
        paperSkyStyle: 'ink',
        filterPatch: { ...DEFAULT_VISUAL_FILTER, style: 'natural', invert: false },
        adaptiveMode: 'morph',
        fabricType: 'silk-organza',
      },
      inquiryPrompt: 'Check elastic silhouette shear and translucent sheen clarity against bright sky.',
    },
    {
      id: 'fabric:brass-mesh',
      code: 'F03',
      track: 'projections',
      category: 'EMBEDDED FABRIC · 16B GENOME',
      title: 'Brass Mesh + Lumen Mode',
      subtitle: 'Metallic architectural lattice that resonates with aperture light & audio',
      swatch: '#d99b38',
      defaults: {
        projectionMode: 'webgl',
        paperSkyStyle: 'blueprint',
        filterPatch: { ...DEFAULT_VISUAL_FILTER, style: 'natural', invert: false },
        adaptiveMode: 'lumen',
        fabricType: 'brass-mesh',
      },
      inquiryPrompt: 'Check metallic lattice contrast and architectural depth cues under dark ground.',
    },
  ];
}

export const CALIBRATION_STATIONS: CalibrationStation[] = [
  ...buildEngineStations(),
  ...buildLensStations(),
  ...buildProjectionAndFabricStations(),
];

export function getStationsForTrack(track: TourTrackId): CalibrationStation[] {
  if (track === 'all') return CALIBRATION_STATIONS;
  return CALIBRATION_STATIONS.filter((s) => s.track === track);
}

/**
 * Deterministic empirical legibility evaluator for current optical + style parameters.
 * Flags common psychophysical failure modes (contrast clipping, bloom washout, high-frequency moiré).
 */
export function evaluateLegibilityEmpirics(
  vf: VisualFilterSettings,
  paperSkyStyle: PaperSkyVisualStyle,
  projectionMode: ViewportProjectionMode,
): EmpiricLegibilityMetrics {
  const cellPx = densityToCellPx(vf.density);
  const styleMeta = PAPER_SKY_STYLES.find((s) => s.id === paperSkyStyle) ?? PAPER_SKY_STYLES[0];
  const diagnostics: string[] = [];

  // 1. Contrast headroom (ideal contrast 0.95..1.65, exposure -0.7..+0.7)
  const contrastPenalty =
    vf.contrast < 0.85
      ? (0.85 - vf.contrast) * 95
      : vf.contrast > 1.75
        ? (vf.contrast - 1.75) * 48
        : 0;
  const exposurePenalty = Math.max(0, Math.abs(vf.exposure) - 0.85) * 26;
  const contrastHeadroom = Math.max(12, Math.min(100, Math.round(98 - contrastPenalty - exposurePenalty)));

  if (vf.contrast > 1.8) diagnostics.push('Contrast clip risk on bright cards');
  if (vf.contrast < 0.85) diagnostics.push('Low figure-ground separation');
  if (Math.abs(vf.exposure) > 1.1) diagnostics.push('Extreme EV shift');

  // 2. Glare & bloom safety
  const bloomBleed = Math.max(0, vf.glow - (vf.glowThreshold - 0.12));
  const glarePenalty = bloomBleed * 62 + (vf.motion === 'shimmer' ? 8 : 0);
  const glareSafety = Math.max(15, Math.min(100, Math.round(96 - glarePenalty)));
  if (bloomBleed > 0.25) diagnostics.push('Bloom bleed over glyph/edge detail');

  // 3. Spatial clarity (cell pitch vs. filter mode)
  let spatialPenalty = 0;
  if (projectionMode === 'webgl' && (vf.style === 'ascii' || vf.style === 'dots' || vf.style === 'scan')) {
    if (cellPx < 8) {
      spatialPenalty += (8 - cellPx) * 11;
      diagnostics.push(`Dense ${cellPx}px pitch risks high-freq moiré`);
    } else if (cellPx > 18) {
      spatialPenalty += (cellPx - 18) * 7;
      diagnostics.push(`Coarse ${cellPx}px cells reduce silhouette detail`);
    }
    if (vf.style === 'ascii' && vf.underImage > 0.42) {
      spatialPenalty += 12;
      diagnostics.push('High under-image bleed competes with glyphs');
    }
  }
  if (vf.detail > 1.8) {
    spatialPenalty += (vf.detail - 1.8) * 18;
    diagnostics.push('Heavy unsharp haloing');
  }
  const spatialClarity = Math.max(18, Math.min(100, Math.round(97 - spatialPenalty)));

  if (diagnostics.length === 0) {
    diagnostics.push(
      vf.invert
        ? 'Clean negative-space polarity · zero clipping'
        : 'Balanced spatial pitch & tonal headroom',
    );
  }

  const index = Math.round(contrastHeadroom * 0.36 + glareSafety * 0.28 + spatialClarity * 0.36);

  const polarity: EmpiricLegibilityMetrics['polarity'] = vf.invert
    ? 'inverted-negative'
    : styleMeta.darkSky
      ? 'negative-void'
      : 'positive-paper';

  const verdict: EmpiricLegibilityMetrics['verdict'] =
    contrastHeadroom < 62 || glareSafety < 60
      ? 'CLIPPING RISK'
      : spatialClarity < 72
        ? 'TUNE DENSITY'
        : index >= 86
          ? 'OPTIMAL'
          : 'BALANCED';

  return {
    index,
    cellPx,
    contrastHeadroom,
    glareSafety,
    spatialClarity,
    polarity,
    verdict,
    diagnostics,
  };
}

// ── Persistent Locked Spec Store ─────────────────────────────────────────────

type Listener = () => void;
const listeners = new Set<Listener>();

function emitChange(): void {
  for (const fn of listeners) fn();
}

export function subscribeLockedSpecs(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function loadLockedModeSpecs(): Record<string, LockedModeSpec> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCKED_SPECS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, LockedModeSpec>) : {};
  } catch {
    return {};
  }
}

export function saveLockedModeSpec(spec: LockedModeSpec): Record<string, LockedModeSpec> {
  const current = loadLockedModeSpecs();
  const next = { ...current, [spec.stationId]: spec };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCKED_SPECS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota
    }
  }
  emitChange();
  return next;
}

export function deleteLockedModeSpec(stationId: string): Record<string, LockedModeSpec> {
  const current = loadLockedModeSpecs();
  const next = { ...current };
  delete next[stationId];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(LOCKED_SPECS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota
    }
  }
  emitChange();
  return next;
}

export function formatLockedSpecsMarkdown(specs: Record<string, LockedModeSpec>): string {
  const list = Object.values(specs).sort((a, b) => a.stationCode.localeCompare(b.stationCode));
  const lines: string[] = [
    '# Virginia Sylva · Locked Ideal Mode Specs (Legibility Empirics)',
    '',
    `Generated: ${new Date().toISOString()}`,
    `Locked Stations: ${list.length} / ${CALIBRATION_STATIONS.length}`,
    '',
    '| Code | Mode | Projection | Style | Lens | Density | Contrast | EV | Glow | Invert | Legibility | Comfort | Identity | Index |',
    '|---|---|---|---|---|---:|---:|---:|---:|---|---:|---:|---:|---:|',
  ];

  for (const s of list) {
    lines.push(
      `| ${s.stationCode} | ${s.stationTitle} | ${s.projectionMode} | ${s.paperSkyStyle} | ${s.filterStyle} | ${Math.round(
        s.density * 100,
      )}% | ${s.contrast.toFixed(2)} | ${s.exposure >= 0 ? '+' : ''}${s.exposure.toFixed(
        1,
      )} | ${Math.round(s.glow * 100)}% | ${s.invert ? 'YES' : 'NO'} | ${s.ratings.legibility}/5 | ${
        s.ratings.comfort
      }/5 | ${s.ratings.identity}/5 | ${s.computedIndex} |`,
    );
  }

  return lines.join('\n');
}
