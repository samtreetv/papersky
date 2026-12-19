// Shared Psychophysics & Curated UI Template Registry
// Synchronizes controlled human visual-cortex trials between the Live 3D Portal Bench
// and the Standalone HTML Monograph (/audit-review.html) via shared localStorage.

import type { ColorPaletteId, WorldMapId } from './deckSystem';
import type { PaperSkyVisualStyle } from './paperSky/CardAtlasShader';
import type { PhysicsProfileId } from './paperSky/physicsProfiles';
import type { AsciiGlyphSetId, MotionFxMode, VisualFilterStyle } from './visualFilters';

export const PSYCHOPHYSICS_STORAGE_KEY = 'onaroom_psychophysics_trials_v1';

export type CuratedUiTemplateId =
  | 'archival-ivory'
  | 'onaroom-whisper'
  | 'medieval-astrolabe'
  | 'turrell-luminous'
  | 'glyph-field'
  | 'pointillism-dots'
  | 'chromatic-stipple';

export interface CuratedUiTemplateMeta {
  id: CuratedUiTemplateId;
  code: string;
  label: string;
  reference: string;
  description: string;
  normal: {
    wallBg: string;
    ceilingBg: string;
    floorBg: string;
    ink: string;
    muted: string;
    rule: string;
    accent: string;
    activeBg: string;
    activeInk: string;
    portalGlow: string;
    fontHeading: string;
    fontMono: string;
  };
  inverted: {
    wallBg: string;
    ceilingBg: string;
    floorBg: string;
    ink: string;
    muted: string;
    rule: string;
    accent: string;
    activeBg: string;
    activeInk: string;
    portalGlow: string;
    fontHeading: string;
    fontMono: string;
  };
}

export const CURATED_UI_TEMPLATES: CuratedUiTemplateMeta[] = [
  {
    id: 'archival-ivory',
    code: 'T01',
    label: 'Archival Ivory Rail',
    reference: 'IMG_9091 · Warm Parchment & Hairline',
    description: 'Calm warm alabaster stock, crisp 1px ink rules, zero shadows, serif display.',
    normal: {
      wallBg: 'rgba(247, 244, 238, 0.86)',
      ceilingBg: 'rgba(247, 244, 238, 0.82)',
      floorBg: 'rgba(239, 236, 228, 0.86)',
      ink: '#1a1816',
      muted: 'rgba(26, 24, 22, 0.62)',
      rule: 'rgba(26, 24, 22, 0.22)',
      accent: '#a83824',
      activeBg: '#1a1816',
      activeInk: '#f7f4ee',
      portalGlow: 'rgba(26, 24, 22, 0.25)',
      fontHeading: 'Georgia, Baskerville, "Times New Roman", serif',
      fontMono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    },
    inverted: {
      wallBg: 'rgba(14, 14, 15, 0.84)',
      ceilingBg: 'rgba(14, 14, 15, 0.78)',
      floorBg: 'rgba(18, 18, 20, 0.84)',
      ink: '#f5f1e8',
      muted: 'rgba(245, 241, 232, 0.62)',
      rule: 'rgba(245, 241, 232, 0.22)',
      accent: '#f2785c',
      activeBg: '#f5f1e8',
      activeInk: '#141312',
      portalGlow: 'rgba(245, 241, 232, 0.3)',
      fontHeading: 'Georgia, Baskerville, "Times New Roman", serif',
      fontMono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    },
  },
  {
    id: 'onaroom-whisper',
    code: 'T02',
    label: 'ONAROOM Whisper',
    reference: '10:00 AM Void · Borderless Hairline',
    description: 'Pure black-void translucent veil, whisper-thin tracked monospace, unboxed text controls.',
    normal: {
      wallBg: 'rgba(6, 6, 8, 0.76)',
      ceilingBg: 'rgba(6, 6, 8, 0.68)',
      floorBg: 'rgba(6, 6, 8, 0.78)',
      ink: '#efeae0',
      muted: 'rgba(239, 234, 224, 0.56)',
      rule: 'rgba(239, 234, 224, 0.16)',
      accent: '#d98c6c',
      activeBg: 'rgba(239, 234, 224, 0.14)',
      activeInk: '#ffffff',
      portalGlow: 'rgba(217, 140, 108, 0.28)',
      fontHeading: 'Georgia, Baskerville, serif',
      fontMono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    },
    inverted: {
      wallBg: 'rgba(250, 248, 244, 0.88)',
      ceilingBg: 'rgba(250, 248, 244, 0.82)',
      floorBg: 'rgba(244, 240, 233, 0.88)',
      ink: '#121212',
      muted: 'rgba(18, 18, 18, 0.55)',
      rule: 'rgba(18, 18, 18, 0.15)',
      accent: '#9a3412',
      activeBg: 'rgba(18, 18, 18, 0.1)',
      activeInk: '#000000',
      portalGlow: 'rgba(18, 18, 18, 0.22)',
      fontHeading: 'Georgia, Baskerville, serif',
      fontMono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    },
  },
  {
    id: 'medieval-astrolabe',
    code: 'T03',
    label: 'Medieval Manuscript',
    reference: 'IMG_8951 · Vellum & Astronomical Ink',
    description: 'Aged linen vellum, double-ruled manuscript framing, deep lapis & crimson ink.',
    normal: {
      wallBg: 'rgba(243, 235, 217, 0.88)',
      ceilingBg: 'rgba(243, 235, 217, 0.82)',
      floorBg: 'rgba(235, 224, 200, 0.88)',
      ink: '#211a14',
      muted: 'rgba(33, 26, 20, 0.65)',
      rule: 'rgba(92, 64, 38, 0.34)',
      accent: '#1e3a8a',
      activeBg: '#211a14',
      activeInk: '#f3ebd9',
      portalGlow: 'rgba(154, 98, 42, 0.32)',
      fontHeading: 'Georgia, "Palatino Linotype", Baskerville, serif',
      fontMono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    },
    inverted: {
      wallBg: 'rgba(19, 21, 32, 0.86)',
      ceilingBg: 'rgba(19, 21, 32, 0.8)',
      floorBg: 'rgba(14, 16, 25, 0.86)',
      ink: '#f1e5c8',
      muted: 'rgba(241, 229, 200, 0.62)',
      rule: 'rgba(212, 178, 108, 0.32)',
      accent: '#eab34b',
      activeBg: '#eab34b',
      activeInk: '#161824',
      portalGlow: 'rgba(234, 179, 75, 0.34)',
      fontHeading: 'Georgia, "Palatino Linotype", Baskerville, serif',
      fontMono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    },
  },
  {
    id: 'turrell-luminous',
    code: 'T04',
    label: 'Turrell Luminous Wall',
    reference: 'Pace J.T-33 / J.T-40 · Ambient Wash',
    description: 'Enveloping curved chromatic light wash with borderless typography and quiet glow.',
    normal: {
      wallBg: 'rgba(84, 52, 128, 0.68)',
      ceilingBg: 'rgba(72, 42, 114, 0.62)',
      floorBg: 'rgba(34, 18, 54, 0.72)',
      ink: '#faf5ff',
      muted: 'rgba(250, 245, 255, 0.68)',
      rule: 'rgba(250, 245, 255, 0.18)',
      accent: '#ff6b9e',
      activeBg: 'rgba(255, 255, 255, 0.18)',
      activeInk: '#ffffff',
      portalGlow: 'rgba(148, 120, 255, 0.55)',
      fontHeading: 'Georgia, Baskerville, serif',
      fontMono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    },
    inverted: {
      wallBg: 'rgba(176, 68, 106, 0.66)',
      ceilingBg: 'rgba(148, 52, 88, 0.62)',
      floorBg: 'rgba(54, 16, 32, 0.74)',
      ink: '#fff7f8',
      muted: 'rgba(255, 247, 248, 0.72)',
      rule: 'rgba(255, 247, 248, 0.2)',
      accent: '#fff3c4',
      activeBg: 'rgba(255, 255, 255, 0.22)',
      activeInk: '#ffffff',
      portalGlow: 'rgba(255, 110, 152, 0.58)',
      fontHeading: 'Georgia, Baskerville, serif',
      fontMono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    },
  },
  {
    id: 'glyph-field',
    code: 'T05',
    label: 'Glyph Text Grid',
    reference: 'Predetermined Monospace · Zero Gimmick',
    description: 'Crisp high-contrast 1:1 monospace text instrument tuned for ASCII & optical density.',
    normal: {
      wallBg: 'rgba(16, 20, 18, 0.86)',
      ceilingBg: 'rgba(16, 20, 18, 0.82)',
      floorBg: 'rgba(12, 16, 14, 0.88)',
      ink: '#e7f0e4',
      muted: 'rgba(231, 240, 228, 0.58)',
      rule: 'rgba(231, 240, 228, 0.22)',
      accent: '#9fd87a',
      activeBg: '#e7f0e4',
      activeInk: '#101412',
      portalGlow: 'rgba(159, 216, 122, 0.3)',
      fontHeading: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fontMono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    },
    inverted: {
      wallBg: 'rgba(244, 246, 241, 0.9)',
      ceilingBg: 'rgba(244, 246, 241, 0.86)',
      floorBg: 'rgba(234, 238, 229, 0.9)',
      ink: '#101512',
      muted: 'rgba(16, 21, 18, 0.58)',
      rule: 'rgba(16, 21, 18, 0.24)',
      accent: '#2c5e42',
      activeBg: '#101512',
      activeInk: '#f4f6f1',
      portalGlow: 'rgba(44, 94, 66, 0.25)',
      fontHeading: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      fontMono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    },
  },
  {
    id: 'pointillism-dots',
    code: 'T06',
    label: 'Pointillism 1.0',
    reference: 'Apple Park Breakout · Zero Lines, Dot Luminosity',
    description: 'Every surface is made of blue-noise dots. Zero borders or shadows; depth comes strictly from light step.',
    normal: {
      wallBg: 'rgba(246, 242, 234, 0.92)',
      ceilingBg: 'rgba(236, 231, 220, 0.90)',
      floorBg: 'rgba(255, 253, 248, 0.92)',
      ink: '#1f1d1a',
      muted: 'rgba(31, 29, 26, 0.62)',
      rule: 'transparent',
      accent: '#4b86b4',
      activeBg: '#4b86b4',
      activeInk: '#ffffff',
      portalGlow: 'rgba(242, 194, 48, 0.34)',
      fontHeading: 'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, sans-serif',
      fontMono: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    },
    inverted: {
      wallBg: 'rgba(28, 26, 23, 0.92)',
      ceilingBg: 'rgba(18, 17, 15, 0.90)',
      floorBg: 'rgba(39, 36, 31, 0.92)',
      ink: '#f2eee6',
      muted: 'rgba(242, 238, 230, 0.62)',
      rule: 'transparent',
      accent: '#8cc2de',
      activeBg: '#4b86b4',
      activeInk: '#ffffff',
      portalGlow: 'rgba(242, 194, 48, 0.36)',
      fontHeading: 'ui-rounded, "SF Pro Rounded", system-ui, -apple-system, sans-serif',
      fontMono: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    },
  },
  {
    id: 'chromatic-stipple',
    code: 'T07',
    label: 'Chromatic Stipple Mist',
    reference: 'Prismatic Airbrush · Solid Art-Card & Luminous Negative Space',
    description: 'High-key cream paper negative space, solid matte game cards, vermilion & cobalt focal accents.',
    normal: {
      wallBg: '#f8f5ee',
      ceilingBg: 'transparent',
      floorBg: '#f4efe4',
      ink: '#171614',
      muted: '#5a564f',
      rule: 'rgba(23, 22, 20, 0.16)',
      accent: '#e6392e',
      activeBg: '#171614',
      activeInk: '#f8f5ee',
      portalGlow: 'rgba(232, 107, 156, 0.28)',
      fontHeading: '"Fraunces", Georgia, Baskerville, serif',
      fontMono: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    },
    inverted: {
      wallBg: '#1a1c24',
      ceilingBg: 'transparent',
      floorBg: '#13151b',
      ink: '#f4efe6',
      muted: '#a4a096',
      rule: 'rgba(244, 239, 230, 0.18)',
      accent: '#f2be22',
      activeBg: '#f4efe6',
      activeInk: '#14151b',
      portalGlow: 'rgba(242, 190, 34, 0.28)',
      fontHeading: '"Fraunces", Georgia, Baskerville, serif',
      fontMono: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace',
    },
  },
];

export function getCuratedUiTemplate(id: CuratedUiTemplateId): CuratedUiTemplateMeta {
  return CURATED_UI_TEMPLATES.find((t) => t.id === id) ?? CURATED_UI_TEMPLATES[0];
}

export type OpticalArtifactFlag =
  | 'moire'
  | 'flicker'
  | 'afterimage'
  | 'contrast-clip'
  | 'ui-clutter'
  | 'zero-strain';

export const OPTICAL_ARTIFACT_OPTIONS: { id: OpticalArtifactFlag; label: string }[] = [
  { id: 'zero-strain', label: 'Clean / Zero Strain' },
  { id: 'moire', label: 'Moiré / Aliasing' },
  { id: 'flicker', label: 'Flicker / Shimmer' },
  { id: 'afterimage', label: 'Chromatic Afterimage' },
  { id: 'contrast-clip', label: 'Contrast Clipping' },
  { id: 'ui-clutter', label: 'UI Clutter Intrusion' },
];

export type TrialClassification = 'sweet-spot' | 'needs-tuning' | 'redundant' | 'fatiguing';

export interface TrialStimulusSnapshot {
  paperSkyStyle: PaperSkyVisualStyle;
  palette: ColorPaletteId;
  filterStyle: VisualFilterStyle;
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
  uiTemplate: CuratedUiTemplateId;
  quantizationMeta?: {
    solver: 'world-room' | 'road' | 'ride' | 'rigid2d' | 'hand' | 'lumen';
    viewMode: 'glyph' | 'oklab';
    synthMode: 'grammar' | 'braille' | 'contour' | 'kinetic' | 'certainty';
    bitsPerCell: 2 | 4 | 6 | 8;
    inkPreset: string;
    ditherKernel: 'blue' | 'ordered' | 'grain' | 'none';
    calmPenalty: number;
    resolutionTier: number;
    certaintyLens: boolean;
    frameBytes: number;
    meanQuantErrorPct: number;
  };
}

export interface PsychophysicsScores {
  v1Comfort: number; // 1..7 V1 Spatial-Frequency Comfort
  v4Stability: number; // 1..7 V4 Luminance & Chromatic Stability
  dorsalCoherence: number; // 1..7 Dorsal Depth & Motion Grounding
  limbicResonance: number; // 1..7 Limbic Autonomic Stillness / Awe
  distinction: number; // 1..7 Functional Distinction (Non-Redundancy)
}

export interface PsychophysicsTrial {
  id: string;
  timestamp: string;
  useCase: string;
  abRole: 'single' | 'A-control' | 'B-variant';
  dwellSeconds: number;
  stimulus: TrialStimulusSnapshot;
  scores: PsychophysicsScores;
  artifacts: OpticalArtifactFlag[];
  classification: TrialClassification;
  note: string;
}

export function loadPsychophysicsTrials(): PsychophysicsTrial[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PSYCHOPHYSICS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePsychophysicsTrials(trials: PsychophysicsTrial[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PSYCHOPHYSICS_STORAGE_KEY, JSON.stringify(trials));
  } catch {
    // ignore quota errors
  }
}

export function appendPsychophysicsTrial(
  trial: Omit<PsychophysicsTrial, 'id' | 'timestamp'>,
): PsychophysicsTrial[] {
  const existing = loadPsychophysicsTrials();
  const next: PsychophysicsTrial = {
    ...trial,
    id: `T-${String(existing.length + 1).padStart(3, '0')}`,
    timestamp: new Date().toISOString(),
  };
  const updated = [next, ...existing];
  savePsychophysicsTrials(updated);
  return updated;
}

export function removePsychophysicsTrial(id: string): PsychophysicsTrial[] {
  const updated = loadPsychophysicsTrials().filter((t) => t.id !== id);
  savePsychophysicsTrials(updated);
  return updated;
}

export function computeCorticalComfort(s: PsychophysicsScores): number {
  return Number(((s.v1Comfort + s.v4Stability + s.dorsalCoherence) / 3).toFixed(2));
}

export function computeResonanceDistinction(s: PsychophysicsScores): number {
  return Number(((s.limbicResonance + s.distinction) / 2).toFixed(2));
}
