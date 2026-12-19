// VortexMenuKernel: Zero-Container Hybrid Kinetic Card Vortex + Camera-Rig Leap Simulation Core
// Shared across Paper Sky (native WebGL2 pre-filter pass), Pascal 3D (native Three.js PBR scene),
// and Sanctuary Rooms (Three.js spatial vortex stage).
//
// Core Game-UI Architecture Principles:
//   1. Menu is an active simulation state ('play' | 'vortex' | 'inspect' | 'leaping'), never a DOM pause modal.
//   2. 32 physical 3D beveled cards orbit in a camera-anchored helical tunnel around an open center aperture:
//      - Canopy (4 overhead header/status cards)
//      - Floor Runway (6 domain stepping-stone cards)
//      - Left Spiraling Wall (up to 14 selectable option portal cards)
//      - Right Spiraling Wall (up to 8 raycast-grabbable dial & action cards)
//   3. Zero-allocation hot loop + dirty-flagged 1024x1024 Canvas2D atlas bakery with automatic
//      negative-space polarity flip when visualFilter.invert or dark sky styles are active.

import type { WeatherMode } from '../data/virginiaTrees';
import {
  ADAPTIVE_MODES,
  FABRIC_TYPES,
  type AdaptiveModeId,
  type FabricTypeId,
  sharedAdaptiveStackHub,
} from './adaptiveStackGenome';
import {
  COLOR_PALETTES,
  WORLD_MAPS,
  type ColorPaletteId,
  type WorldMapId,
} from './deckSystem';
import {
  PAPER_SKY_STYLES,
  type PaperSkyVisualStyle,
  getPaperSkyStyleMeta,
} from './paperSky/CardAtlasShader';
import {
  PHYSICS_PROFILES,
  type PhysicsProfileId,
} from './paperSky/physicsProfiles';
import type { PascalCameraMode, PascalPresetId } from './pascal3d/pascalSchema';
import type { ViewportProjectionMode } from './spatialGlyphEngine';
import type { VisualFilterSettings, VisualFilterStyle } from './visualFilters';

export type VortexPhase = 'play' | 'vortex' | 'inspect' | 'leaping';

export type CameraInspectRig =
  | 'vortex'
  | 'fabric-closeup'
  | 'zenith'
  | 'sky-aperture';

export type VortexDomainId =
  | 'engines'
  | 'optics'
  | 'fabrics'
  | 'realms'
  | 'sky'
  | 'archive';

export type VortexCardZone = 'canopy' | 'runway' | 'left-wall' | 'right-wall';

export type VortexCardKind = 'header' | 'domain' | 'option' | 'dial' | 'toggle' | 'action';

export interface VortexDomainMeta {
  id: VortexDomainId;
  index: number;
  code: string;
  suit: string;
  label: string;
  shortLabel: string;
  subtitle: string;
}

export const VORTEX_DOMAINS: VortexDomainMeta[] = [
  {
    id: 'engines',
    index: 0,
    code: '01',
    suit: '♠',
    label: 'Visual Engines',
    shortLabel: 'ENGINES',
    subtitle: '14 Shaders · Projection · Tone',
  },
  {
    id: 'optics',
    index: 1,
    code: '02',
    suit: '♦',
    label: 'Optics & Palettes',
    shortLabel: 'OPTICS',
    subtitle: 'Lenses · 10 Palettes · Invert',
  },
  {
    id: 'fabrics',
    index: 2,
    code: '03',
    suit: '♣',
    label: 'Fabrics & Genome',
    shortLabel: 'FABRICS',
    subtitle: '6 Weaves · 4 Modes · 128-Bit Loop',
  },
  {
    id: 'realms',
    index: 3,
    code: '04',
    suit: '♥',
    label: 'Realms & Physics',
    shortLabel: 'REALMS',
    subtitle: 'Paper Sky · 4 Worlds · Pascal 3D',
  },
  {
    id: 'sky',
    index: 4,
    code: '05',
    suit: '◈',
    label: 'Sky & Atmosphere',
    shortLabel: 'SKY',
    subtitle: 'Solar Hour · Wind · Weather · Audio',
  },
  {
    id: 'archive',
    index: 5,
    code: '06',
    suit: '✦',
    label: 'Tour & Export',
    shortLabel: 'EXPORT',
    subtitle: 'Legibility Tour · Redbean .ZIP · HTML',
  },
];

export const INSPECT_RIG_ORDER: CameraInspectRig[] = [
  'vortex',
  'fabric-closeup',
  'zenith',
  'sky-aperture',
];

export const INSPECT_RIG_LABELS: Record<CameraInspectRig, string> = {
  vortex: 'Vortex Rig',
  'fabric-closeup': 'Fabric Close-Up',
  zenith: 'Zenith Plan',
  'sky-aperture': 'Sky Aperture',
};

export interface VortexCardDescriptor {
  slot: number;
  zone: VortexCardZone;
  kind: VortexCardKind;
  visible: boolean;
  code: string;
  suit: string;
  title: string;
  subtitle: string;
  valueLabel?: string;
  swatchHex?: string;
  active: boolean;
  /** 0..1 normalized value for dial cards */
  dialNorm?: number;
  actionId: string;
  actionPayload?: string;
}

export interface VortexWorldMirror {
  realm: 'paper-sky' | 'sanctuary' | 'pascal3d';
  worldMap: WorldMapId;
  paperSkyStyle: PaperSkyVisualStyle;
  physicsProfile: PhysicsProfileId;
  projectionMode: ViewportProjectionMode;
  visualFilter: VisualFilterSettings;
  timeOfDay: number;
  wind: number;
  season: number;
  weather: WeatherMode;
  soundEnabled: boolean;
  pascalPreset: PascalPresetId;
  pascalCameraMode: PascalCameraMode;
  fabricType: FabricTypeId;
  adaptiveMode: AdaptiveModeId;
  sliceCount: number;
  tensionFeedback: number;
  elasticity: number;
  weaveScale: number;
}

export interface VortexActionHandlers {
  onSelectPaperSkyStyle: (style: PaperSkyVisualStyle) => void;
  onSelectProjectionMode: (mode: ViewportProjectionMode) => void;
  onPatchVisualFilter: (patch: Partial<VisualFilterSettings>) => void;
  onSelectPhysicsProfile: (profile: PhysicsProfileId) => void;
  onSelectRealmPaperSky: () => void;
  onSelectRealmPascal3D: () => void;
  onSelectWorldMap: (map: WorldMapId) => void;
  onSelectPascalPreset: (preset: PascalPresetId) => void;
  onPatchSim: (patch: { timeOfDay?: number; wind?: number; season?: number; weather?: WeatherMode }) => void;
  onToggleSound: () => void;
  onStartTour: () => void;
  onExportRedbean: () => void;
  onExportAsciiHtml: () => void;
  onDownloadPng: () => void;
  onDownloadPaperSkyHtml: () => void;
  onOpenDebugDock: () => void;
  onPlaySfx?: (kind: 'tick' | 'pop' | 'open' | 'back' | 'whoosh') => void;
}

export interface VortexWhisperSnapshot {
  phase: VortexPhase;
  open: boolean;
  inspectRig: CameraInspectRig;
  inspectRigLabel: string;
  domainIndex: number;
  domainLabel: string;
  hoveredLabel: string | null;
  hoveredValue: string | null;
  hoveredIsDial: boolean;
  grabbedLabel: string | null;
  grabbedValue: string | null;
  negativePolarity: boolean;
}

export const VORTEX_CARD_COUNT = 32;
export const VORTEX_ATLAS_COLS = 8;
export const VORTEX_ATLAS_ROWS = 4;
export const VORTEX_TILE_W = 128;
export const VORTEX_TILE_H = 256;
export const VORTEX_ATLAS_W = VORTEX_ATLAS_COLS * VORTEX_TILE_W; // 1024
export const VORTEX_ATLAS_H = VORTEX_ATLAS_ROWS * VORTEX_TILE_H; // 1024

export interface VortexPickResult {
  hit: boolean;
  slotIndex: number;
  apertureHit: boolean;
  distance: number;
  localU: number;
  localV: number;
}

export interface VortexCardPose {
  slot: number;
  visible: boolean;
  // World-space center
  px: number;
  py: number;
  pz: number;
  // World-space orthonormal axes (unit vectors)
  rx: number;
  ry: number;
  rz: number;
  ux: number;
  uy: number;
  uz: number;
  nx: number;
  ny: number;
  nz: number;
  // Half-extents along right, up, normal
  halfW: number;
  halfH: number;
  halfD: number;
  // Visual highlight states (0..1)
  hoverSpring: number;
  activeGlow: number;
  grabGlow: number;
  alpha: number;
}

const OPTICAL_LENSES: { id: VisualFilterStyle; code: string; label: string; note: string; swatch: string }[] = [
  { id: 'natural', code: 'L0', label: 'Natural Lens', note: 'Pure 3D surface', swatch: '#8abbe0' },
  { id: 'ascii', code: 'L1', label: 'ASCII Glyph', note: 'Luminance type matrix', swatch: '#59d4a0' },
  { id: 'oil', code: 'L2', label: 'Oil Impasto', note: 'Directional brush glaze', swatch: '#e8a848' },
  { id: 'dots', code: 'L3', label: 'Halftone Dots', note: 'Rotated screen dots', swatch: '#ef6b57' },
  { id: 'grain', code: 'L4', label: 'Silver Grain', note: '35mm film emulsion', swatch: '#c7c2b6' },
  { id: 'scan', code: 'L5', label: 'CRT Scanlines', note: 'Phosphor beam raster', swatch: '#5aa0ff' },
  { id: 'stipple', code: 'L6', label: 'Stipple Mist', note: 'Prismatic airbrush dots', swatch: '#e86b9c' },
];

const WEATHER_OPTIONS: { id: WeatherMode; code: string; label: string; note: string; swatch: string }[] = [
  { id: 'clear', code: 'W1', label: 'Clear Sky', note: 'Direct solar shaft', swatch: '#7cc0eb' },
  { id: 'mist', code: 'W2', label: 'Blue Mist', note: 'Ridge valley haze', swatch: '#b9cad8' },
  { id: 'rain', code: 'W3', label: 'Appalachian Rain', note: 'Diagonal precipitation', swatch: '#5a82a6' },
  { id: 'snow', code: 'W4', label: 'Paper Snow', note: 'Drifting winter flakes', swatch: '#eef3f7' },
];

const PASCAL_PRESET_LIST: { id: PascalPresetId; code: string; label: string; note: string; swatch: string }[] = [
  { id: 'pavilion', code: 'A1', label: 'Blue Ridge Pavilion', note: 'Multi-level courtyard', swatch: '#d9c6a5' },
  { id: 'citadel', code: 'A2', label: 'Cliffside Citadel', note: 'Stepped monolith towers', swatch: '#9aa4ad' },
  { id: 'atelier', code: 'A3', label: 'Oculus Atelier', note: 'Skylight timber studio', swatch: '#c78c56' },
];

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function formatHourShort(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const hh = Math.floor(h);
  const mm = Math.floor((h - hh) * 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

function formatSeasonShort(s: number): string {
  if (s < 0.25) return 'SPRING';
  if (s < 0.5) return 'SUMMER';
  if (s < 0.75) return 'AUTUMN';
  return 'WINTER';
}

// ─── Procedural 1024×1024 Card-Face Atlas Bakery ─────────────────────────────
class VortexAtlasBakery {
  public readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  public version = 0;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = VORTEX_ATLAS_W;
    this.canvas.height = VORTEX_ATLAS_H;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) {
      throw new Error('2D context unavailable for VortexAtlasBakery');
    }
    this.ctx = ctx;
  }

  public bake(cards: VortexCardDescriptor[], negativePolarity: boolean): void {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, VORTEX_ATLAS_W, VORTEX_ATLAS_H);

    // Polarity tokens — automatic negative-space inversion
    const stockBg = negativePolarity ? '#10131a' : '#f4eee0';
    const stockBgActive = negativePolarity ? '#1b202d' : '#fffdf7';
    const ink = negativePolarity ? '#f3ede0' : '#14161c';
    const inkMuted = negativePolarity ? 'rgba(243,237,224,0.62)' : 'rgba(20,22,28,0.58)';
    const borderIdle = negativePolarity ? 'rgba(243,237,224,0.28)' : 'rgba(20,22,28,0.26)';
    const accentActive = negativePolarity ? '#f2c66d' : '#b82a24';
    const accentSubtle = negativePolarity ? 'rgba(242,198,109,0.22)' : 'rgba(184,42,36,0.14)';
    const trackBg = negativePolarity ? 'rgba(243,237,224,0.16)' : 'rgba(20,22,28,0.13)';

    for (let i = 0; i < VORTEX_CARD_COUNT; i++) {
      const c = cards[i];
      const col = i % VORTEX_ATLAS_COLS;
      const row = Math.floor(i / VORTEX_ATLAS_COLS);
      const ox = col * VORTEX_TILE_W;
      const oy = row * VORTEX_TILE_H;
      const w = VORTEX_TILE_W;
      const h = VORTEX_TILE_H;

      ctx.save();
      ctx.beginPath();
      ctx.rect(ox, oy, w, h);
      ctx.clip();

      if (!c || !c.visible) {
        ctx.fillStyle = negativePolarity ? '#0a0c10' : '#e6dfd0';
        ctx.fillRect(ox, oy, w, h);
        ctx.restore();
        continue;
      }

      // Base archival stock fill
      ctx.fillStyle = c.active ? stockBgActive : stockBg;
      ctx.fillRect(ox, oy, w, h);

      // Subtle linen paper / woven grain micro-lines
      ctx.strokeStyle = negativePolarity ? 'rgba(255,255,255,0.035)' : 'rgba(20,22,28,0.04)';
      ctx.lineWidth = 1;
      for (let y = 12; y < h; y += 16) {
        ctx.beginPath();
        ctx.moveTo(ox + 6, oy + y);
        ctx.lineTo(ox + w - 6, oy + y);
        ctx.stroke();
      }

      // Outer 10px margin reserved cleanly for Phase 2 Scantron fiducials
      const m = 8;
      ctx.strokeStyle = c.active ? accentActive : borderIdle;
      ctx.lineWidth = c.active ? 3 : 1.5;
      ctx.strokeRect(ox + m, oy + m, w - m * 2, h - m * 2);

      // Inner hairline ornamental frame
      ctx.strokeStyle = c.active ? accentSubtle : borderIdle;
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + m + 4, oy + m + 4, w - (m + 4) * 2, h - (m + 4) * 2);

      // Top-left & bottom-right classic card pips
      ctx.fillStyle = c.active ? accentActive : ink;
      ctx.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(c.code, ox + 15, oy + 15);

      ctx.font = '700 15px Georgia, serif';
      ctx.textAlign = 'right';
      ctx.fillText(c.suit, ox + w - 15, oy + 14);

      // Color swatch medallion / ribbon if present
      if (c.swatchHex) {
        ctx.fillStyle = c.swatchHex;
        ctx.fillRect(ox + 16, oy + 42, w - 32, 16);
        ctx.strokeStyle = borderIdle;
        ctx.lineWidth = 1;
        ctx.strokeRect(ox + 16, oy + 42, w - 32, 16);
      } else {
        // Horizontal rule under header pip
        ctx.strokeStyle = c.active ? accentActive : borderIdle;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ox + 16, oy + 38);
        ctx.lineTo(ox + w - 16, oy + 38);
        ctx.stroke();
      }

      // Main card title (editorial high-contrast wrap up to 2 lines)
      const titleY = c.swatchHex ? 74 : 58;
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font =
        c.kind === 'header' || c.kind === 'domain'
          ? '700 16px Georgia, "Times New Roman", serif'
          : '700 14px Georgia, "Times New Roman", serif';

      const words = c.title.split(' ');
      const lines: string[] = [];
      let current = '';
      for (const word of words) {
        const test = current ? `${current} ${word}` : word;
        if (ctx.measureText(test).width <= w - 28 || !current) {
          current = test;
        } else {
          lines.push(current);
          current = word;
        }
      }
      if (current) lines.push(current);
      const maxLines = lines.slice(0, 3);
      for (let li = 0; li < maxLines.length; li++) {
        ctx.fillText(maxLines[li], ox + w * 0.5, titleY + li * 20);
      }

      // Subtitle / descriptor
      const subY = titleY + maxLines.length * 20 + 10;
      ctx.fillStyle = inkMuted;
      ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      const subLines = c.subtitle.length > 18 ? [c.subtitle.slice(0, 18), c.subtitle.slice(18, 36)] : [c.subtitle];
      for (let si = 0; si < subLines.length; si++) {
        ctx.fillText(subLines[si].trim(), ox + w * 0.5, subY + si * 13);
      }

      // Physical Dial Gauge Bar (for raycast-draggable right-wall dial cards)
      if (c.kind === 'dial' && typeof c.dialNorm === 'number') {
        const norm = clamp01(c.dialNorm);
        const barX = ox + 18;
        const barY = oy + h - 78;
        const barW = w - 36;
        const barH = 16;

        // Readout value above bar
        ctx.fillStyle = accentActive;
        ctx.font = '700 16px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(c.valueLabel ?? `${Math.round(norm * 100)}%`, ox + w * 0.5, barY - 24);

        // Recessed track
        ctx.fillStyle = trackBg;
        ctx.fillRect(barX, barY, barW, barH);
        ctx.strokeStyle = borderIdle;
        ctx.lineWidth = 1;
        ctx.strokeRect(barX, barY, barW, barH);

        // Active fill + vertical brass/crimson thumb needle
        ctx.fillStyle = accentActive;
        ctx.fillRect(barX + 1, barY + 1, Math.max(2, (barW - 2) * norm), barH - 2);
        const thumbX = barX + norm * barW;
        ctx.fillStyle = ink;
        ctx.fillRect(thumbX - 2, barY - 4, 4, barH + 8);

        // Drag prompt etched into bottom of card
        ctx.fillStyle = inkMuted;
        ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText('◀ DRAG DIAL ▶', ox + w * 0.5, barY + 24);
      } else if (c.valueLabel) {
        // Active value stamp badge
        const stampY = oy + h - 56;
        ctx.fillStyle = c.active ? accentActive : trackBg;
        ctx.fillRect(ox + 18, stampY, w - 36, 22);
        ctx.fillStyle = c.active ? (negativePolarity ? '#0d1016' : '#fffdf7') : ink;
        ctx.font = '700 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(c.valueLabel, ox + w * 0.5, stampY + 11);
      }

      // Bottom active diamond mark + inverted corner pip
      ctx.fillStyle = c.active ? accentActive : inkMuted;
      ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(c.active ? '● ACTIVE' : c.code, ox + w - 15, oy + h - 14);

      ctx.restore();
    }

    this.version += 1;
  }
}

// ─── Shared Vortex Simulation & Event Hub ────────────────────────────────────
class VortexMenuHub {
  public phase: VortexPhase = 'play';
  public inspectRig: CameraInspectRig = 'vortex';
  public domainIndex = 0;

  // Smooth spring animation scalars (0..1)
  public vortexBlend = 0; // 0 = play, 1 = full helical card tunnel
  public leapBlend = 0; // 0..1 forward portal surge
  public spiralPhase = 0; // continuous ambient drift + wheel scroll offset
  private targetSpiralPhase = 0;
  private domainSpinOffset = 0;

  // Interaction state
  public hoveredSlot = -1;
  public grabbedSlot = -1;
  private grabStartNorm = 0;
  private grabStartX = 0;
  private grabStartY = 0;

  // Descriptors & poses (pre-allocated zero-GC arrays)
  public readonly cards: VortexCardDescriptor[] = [];
  public readonly poses: VortexCardPose[] = [];
  public readonly instanceMatrices = new Float32Array(VORTEX_CARD_COUNT * 16);
  // Per-card shader meta: [slotIndex, hoverSpring, activeGlow, alpha]
  public readonly instanceMeta = new Float32Array(VORTEX_CARD_COUNT * 4);

  public readonly bakery = new VortexAtlasBakery();
  private atlasDirty = true;

  private mirror: VortexWorldMirror = {
    realm: 'paper-sky',
    worldMap: 'virginia',
    paperSkyStyle: 'pixel',
    physicsProfile: 'glide',
    projectionMode: 'webgl',
    visualFilter: {
      style: 'natural',
      engineStyle: 'pixel',
      palette: 'natural',
      colorTint: 'full',
      density: 0.58,
      glow: 0.35,
      glowThreshold: 0.7,
      underImage: 0.16,
      exposure: 0,
      contrast: 1.0,
      gamma: 1.0,
      detail: 0,
      invert: false,
      glyphSet: 'classic',
      customGlyphs: '',
      motion: 'none',
      shimmer: true,
    },
    timeOfDay: 14.2,
    wind: 0.42,
    season: 0.35,
    weather: 'clear',
    soundEnabled: false,
    pascalPreset: 'pavilion',
    pascalCameraMode: 'third',
    fabricType: 'woven-paper',
    adaptiveMode: 'fabric',
    sliceCount: 8,
    tensionFeedback: 0.55,
    elasticity: 0.5,
    weaveScale: 1.0,
  };

  private handlers: VortexActionHandlers | null = null;
  private listeners = new Set<(snap: VortexWhisperSnapshot) => void>();
  private lastSnapKey = '';
  private lastSnap: VortexWhisperSnapshot;

  constructor() {
    for (let i = 0; i < VORTEX_CARD_COUNT; i++) {
      this.cards.push({
        slot: i,
        zone: i < 4 ? 'canopy' : i < 10 ? 'runway' : i < 24 ? 'left-wall' : 'right-wall',
        kind: 'option',
        visible: false,
        code: String(i).padStart(2, '0'),
        suit: '♠',
        title: '',
        subtitle: '',
        active: false,
        actionId: '',
      });
      this.poses.push({
        slot: i,
        visible: false,
        px: 0,
        py: 0,
        pz: 0,
        rx: 1,
        ry: 0,
        rz: 0,
        ux: 0,
        uy: 1,
        uz: 0,
        nx: 0,
        ny: 0,
        nz: 1,
        halfW: 0.32,
        halfH: 0.5,
        halfD: 0.02,
        hoverSpring: 0,
        activeGlow: 0,
        grabGlow: 0,
        alpha: 0,
      });
    }
    this.rebuildCardsForDomain();
    this.lastSnap = this.buildSnapshot();
  }

  public isOpen(): boolean {
    return this.phase === 'vortex' || this.phase === 'inspect';
  }

  public isActiveOrAnimating(): boolean {
    return this.phase !== 'play' || this.vortexBlend > 0.008 || this.leapBlend > 0.008;
  }

  public isNegativePolarity(): boolean {
    if (this.mirror.visualFilter.invert) return true;
    if (this.mirror.realm === 'pascal3d') return true;
    return getPaperSkyStyleMeta(this.mirror.paperSkyStyle).darkSky;
  }

  public registerHandlers(handlers: VortexActionHandlers | null): void {
    this.handlers = handlers;
  }

  public syncMirror(next: Partial<VortexWorldMirror>): void {
    Object.assign(this.mirror, next);
    const snap = sharedAdaptiveStackHub.getSnapshot();
    this.mirror.fabricType = snap.genome.fabricType;
    this.mirror.adaptiveMode = snap.genome.mode;
    this.mirror.sliceCount = snap.genome.sliceCount;
    this.mirror.tensionFeedback = snap.genome.tensionFeedback;
    this.mirror.elasticity = snap.genome.elasticity;
    this.mirror.weaveScale = snap.genome.weaveScale;
    this.rebuildCardsForDomain();
    this.emitIfChanged();
  }

  public openVortex(domain?: VortexDomainId): void {
    if (domain) {
      const found = VORTEX_DOMAINS.find((d) => d.id === domain);
      if (found) this.domainIndex = found.index;
    }
    this.phase = 'vortex';
    this.inspectRig = 'vortex';
    this.leapBlend = 0;
    this.grabbedSlot = -1;
    this.rebuildCardsForDomain();
    this.handlers?.onPlaySfx?.('open');
    this.emitIfChanged();
  }

  public closeToPlay(): void {
    if (this.phase === 'play') return;
    this.phase = 'play';
    this.inspectRig = 'vortex';
    this.hoveredSlot = -1;
    this.grabbedSlot = -1;
    this.handlers?.onPlaySfx?.('back');
    this.emitIfChanged();
  }

  public toggleVortex(): void {
    if (this.phase === 'vortex' || this.phase === 'inspect') {
      this.triggerPortalLeap();
    } else {
      this.openVortex();
    }
  }

  /** Portal Leap: camera surges forward through the hollow center aperture while cards flare outward */
  public triggerPortalLeap(): void {
    if (this.phase === 'play' || this.phase === 'leaping') return;
    this.phase = 'leaping';
    this.inspectRig = 'vortex';
    this.leapBlend = 0.001;
    this.hoveredSlot = -1;
    this.grabbedSlot = -1;
    this.handlers?.onPlaySfx?.('whoosh');
    this.emitIfChanged();
  }

  public cycleInspectRig(): void {
    if (this.phase === 'play') {
      this.openVortex();
    }
    const idx = INSPECT_RIG_ORDER.indexOf(this.inspectRig);
    this.inspectRig = INSPECT_RIG_ORDER[(idx + 1) % INSPECT_RIG_ORDER.length];
    this.phase = this.inspectRig === 'vortex' ? 'vortex' : 'inspect';
    this.rebuildCardsForDomain();
    this.handlers?.onPlaySfx?.('pop');
    this.emitIfChanged();
  }

  public setDomainIndex(nextIdx: number): void {
    const count = VORTEX_DOMAINS.length;
    const wrapped = ((nextIdx % count) + count) % count;
    if (wrapped === this.domainIndex) return;
    const delta = wrapped - this.domainIndex;
    this.domainIndex = wrapped;
    this.domainSpinOffset += delta > 0 ? 0.55 : -0.55;
    this.hoveredSlot = -1;
    this.grabbedSlot = -1;
    this.rebuildCardsForDomain();
    this.handlers?.onPlaySfx?.('tick');
    this.emitIfChanged();
  }

  public stepDomain(delta: number): void {
    this.setDomainIndex(this.domainIndex + delta);
  }

  public nudgeSpiral(delta: number): void {
    this.targetSpiralPhase += delta;
  }

  public getSnapshot(): VortexWhisperSnapshot {
    return this.lastSnap;
  }

  public subscribe(listener: (snap: VortexWhisperSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.lastSnap);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private buildSnapshot(): VortexWhisperSnapshot {
    const domain = VORTEX_DOMAINS[this.domainIndex] ?? VORTEX_DOMAINS[0];
    const hov = this.hoveredSlot >= 0 ? this.cards[this.hoveredSlot] : null;
    const grab = this.grabbedSlot >= 0 ? this.cards[this.grabbedSlot] : null;
    return {
      phase: this.phase,
      open: this.isOpen(),
      inspectRig: this.inspectRig,
      inspectRigLabel: INSPECT_RIG_LABELS[this.inspectRig],
      domainIndex: this.domainIndex,
      domainLabel: `${domain.code} ${domain.label}`,
      hoveredLabel: hov && hov.visible ? hov.title : null,
      hoveredValue: hov && hov.visible ? (hov.valueLabel ?? hov.subtitle) : null,
      hoveredIsDial: Boolean(hov && hov.visible && hov.kind === 'dial'),
      grabbedLabel: grab && grab.visible ? grab.title : null,
      grabbedValue: grab && grab.visible ? (grab.valueLabel ?? null) : null,
      negativePolarity: this.isNegativePolarity(),
    };
  }

  private emitIfChanged(): void {
    const next = this.buildSnapshot();
    const key = [
      next.phase,
      next.inspectRig,
      next.domainIndex,
      next.hoveredLabel ?? '',
      next.hoveredValue ?? '',
      next.grabbedLabel ?? '',
      next.grabbedValue ?? '',
      next.negativePolarity ? '1' : '0',
    ].join('|');
    if (key === this.lastSnapKey) return;
    this.lastSnapKey = key;
    this.lastSnap = next;
    for (const fn of this.listeners) {
      fn(next);
    }
  }

  private setCard(slot: number, desc: Omit<VortexCardDescriptor, 'slot' | 'zone'>): void {
    const target = this.cards[slot];
    target.kind = desc.kind;
    target.visible = desc.visible;
    target.code = desc.code;
    target.suit = desc.suit;
    target.title = desc.title;
    target.subtitle = desc.subtitle;
    target.valueLabel = desc.valueLabel;
    target.swatchHex = desc.swatchHex;
    target.active = desc.active;
    target.dialNorm = desc.dialNorm;
    target.actionId = desc.actionId;
    target.actionPayload = desc.actionPayload;
  }

  private clearRange(start: number, endInclusive: number): void {
    for (let i = start; i <= endInclusive; i++) {
      this.cards[i].visible = false;
      this.cards[i].active = false;
      this.cards[i].actionId = '';
    }
  }

  public rebuildCardsForDomain(): void {
    const m = this.mirror;
    const domain = VORTEX_DOMAINS[this.domainIndex] ?? VORTEX_DOMAINS[0];
    const styleMeta = getPaperSkyStyleMeta(m.paperSkyStyle);

    // ── CANOPY (Slots 0..3): Overhead sculptural header ribbon ───────────────
    this.setCard(0, {
      kind: 'header',
      visible: true,
      code: domain.code,
      suit: domain.suit,
      title: domain.label,
      subtitle: domain.subtitle,
      valueLabel: `${m.realm.toUpperCase()}`,
      active: true,
      actionId: 'next-domain',
    });
    this.setCard(1, {
      kind: 'action',
      visible: true,
      code: 'CAM',
      suit: '◎',
      title: INSPECT_RIG_LABELS[this.inspectRig],
      subtitle: 'Press C to cycle rig',
      valueLabel: this.inspectRig.toUpperCase(),
      active: this.inspectRig !== 'vortex',
      actionId: 'cycle-rig',
    });
    this.setCard(2, {
      kind: 'toggle',
      visible: true,
      code: 'INV',
      suit: '◐',
      title: 'Negative Space',
      subtitle: 'Flip ink & light polarity',
      valueLabel: m.visualFilter.invert ? 'INVERTED' : 'NATURAL',
      active: m.visualFilter.invert,
      actionId: 'toggle-invert',
    });
    this.setCard(3, {
      kind: 'action',
      visible: true,
      code: 'GO',
      suit: '➔',
      title: 'Portal Leap',
      subtitle: 'Plunge into live world',
      valueLabel: 'SPACE / CLICK',
      active: false,
      actionId: 'portal-leap',
    });

    // ── FLOOR RUNWAY (Slots 4..9): 6 Domain Stepping-Stone Cards ─────────────
    for (let i = 0; i < VORTEX_DOMAINS.length; i++) {
      const d = VORTEX_DOMAINS[i];
      this.setCard(4 + i, {
        kind: 'domain',
        visible: true,
        code: d.code,
        suit: d.suit,
        title: d.shortLabel,
        subtitle: d.label,
        valueLabel: i === this.domainIndex ? 'OPEN' : undefined,
        active: i === this.domainIndex,
        actionId: 'select-domain',
        actionPayload: String(i),
      });
    }

    // ── LEFT WALL (Slots 10..23) & RIGHT WALL (Slots 24..31) per Domain ──────
    this.clearRange(10, 31);

    if (domain.id === 'engines') {
      // Left Wall: 13 Visual Engines + 1 Projection Cycle
      for (let i = 0; i < PAPER_SKY_STYLES.length && i < 13; i++) {
        const st = PAPER_SKY_STYLES[i];
        this.setCard(10 + i, {
          kind: 'option',
          visible: true,
          code: st.code,
          suit: '♠',
          title: st.label,
          subtitle: st.family.toUpperCase(),
          swatchHex: st.swatch,
          active: m.paperSkyStyle === st.id,
          actionId: 'select-style',
          actionPayload: st.id,
        });
      }
      this.setCard(23, {
        kind: 'option',
        visible: true,
        code: 'PRJ',
        suit: '◈',
        title:
          m.projectionMode === 'webgl'
            ? '3D WebGL'
            : m.projectionMode === 'oklab'
              ? '16-Ink Oklab'
              : '2D 1-Bit Glyph',
        subtitle: 'Cycle viewport mode',
        valueLabel: m.projectionMode.toUpperCase(),
        active: m.projectionMode !== 'webgl',
        actionId: 'cycle-projection',
      });

      // Right Wall: Live Tone & Optical Dials + Projection shortcuts
      this.setCard(24, {
        kind: 'dial',
        visible: true,
        code: 'D1',
        suit: '♠',
        title: 'Contrast',
        subtitle: 'Luminance slope',
        dialNorm: clamp01((m.visualFilter.contrast - 0.5) / 2.0),
        valueLabel: `${Math.round(m.visualFilter.contrast * 100)}%`,
        active: Math.abs(m.visualFilter.contrast - 1.0) > 0.04,
        actionId: 'dial-contrast',
      });
      this.setCard(25, {
        kind: 'dial',
        visible: true,
        code: 'D2',
        suit: '♠',
        title: 'Exposure',
        subtitle: 'Aperture EV stop',
        dialNorm: clamp01((m.visualFilter.exposure + 2.0) / 4.0),
        valueLabel: `${m.visualFilter.exposure >= 0 ? '+' : ''}${m.visualFilter.exposure.toFixed(1)} EV`,
        active: Math.abs(m.visualFilter.exposure) > 0.05,
        actionId: 'dial-exposure',
      });
      this.setCard(26, {
        kind: 'dial',
        visible: true,
        code: 'D3',
        suit: '♠',
        title: 'Optical Density',
        subtitle: 'Glyph & screen pitch',
        dialNorm: clamp01(m.visualFilter.density),
        valueLabel: `${Math.round(m.visualFilter.density * 100)}%`,
        active: m.visualFilter.style !== 'natural',
        actionId: 'dial-density',
      });
      this.setCard(27, {
        kind: 'dial',
        visible: true,
        code: 'D4',
        suit: '♠',
        title: 'Bloom Glow',
        subtitle: 'Highlight halation',
        dialNorm: clamp01(m.visualFilter.glow),
        valueLabel: `${Math.round(m.visualFilter.glow * 100)}%`,
        active: m.visualFilter.glow > 0.4,
        actionId: 'dial-glow',
      });
      this.setCard(28, {
        kind: 'option',
        visible: true,
        code: '3D',
        suit: '◈',
        title: '3D WebGL',
        subtitle: 'Native spatial scene',
        active: m.projectionMode === 'webgl',
        actionId: 'set-projection',
        actionPayload: 'webgl',
      });
      this.setCard(29, {
        kind: 'option',
        visible: true,
        code: 'OKL',
        suit: '◈',
        title: '16-Ink Oklab',
        subtitle: 'Perceptual ink screen',
        active: m.projectionMode === 'oklab',
        actionId: 'set-projection',
        actionPayload: 'oklab',
      });
      this.setCard(30, {
        kind: 'option',
        visible: true,
        code: '1B',
        suit: '◈',
        title: '2D 1-Bit Glyph',
        subtitle: 'Compact spatial canvas',
        active: m.projectionMode === 'glyph2d',
        actionId: 'set-projection',
        actionPayload: 'glyph2d',
      });
      this.setCard(31, {
        kind: 'action',
        visible: true,
        code: 'RST',
        suit: '↺',
        title: 'Reset Tone',
        subtitle: 'Neutral optics',
        swatchHex: styleMeta.swatch,
        active: false,
        actionId: 'reset-optics',
      });
    } else if (domain.id === 'optics') {
      // Left Wall: 6 Optical Lenses + 8 Detached Palettes
      for (let i = 0; i < OPTICAL_LENSES.length; i++) {
        const l = OPTICAL_LENSES[i];
        this.setCard(10 + i, {
          kind: 'option',
          visible: true,
          code: l.code,
          suit: '♦',
          title: l.label,
          subtitle: l.note,
          swatchHex: l.swatch,
          active: m.visualFilter.style === l.id,
          actionId: 'select-lens',
          actionPayload: l.id,
        });
      }
      for (let i = 0; i < 8 && i < COLOR_PALETTES.length; i++) {
        const p = COLOR_PALETTES[i];
        this.setCard(16 + i, {
          kind: 'option',
          visible: true,
          code: p.code,
          suit: '♦',
          title: p.label,
          subtitle: p.shortLabel,
          swatchHex: p.threads[2],
          active: m.visualFilter.palette === p.id,
          actionId: 'select-palette',
          actionPayload: p.id,
        });
      }

      // Right Wall: Remaining 2 Palettes + 4 Optical Dials + Invert + Reset
      for (let i = 8; i < COLOR_PALETTES.length && i < 10; i++) {
        const p = COLOR_PALETTES[i];
        this.setCard(24 + (i - 8), {
          kind: 'option',
          visible: true,
          code: p.code,
          suit: '♦',
          title: p.label,
          subtitle: p.shortLabel,
          swatchHex: p.threads[2],
          active: m.visualFilter.palette === p.id,
          actionId: 'select-palette',
          actionPayload: p.id,
        });
      }
      this.setCard(26, {
        kind: 'dial',
        visible: true,
        code: 'D1',
        suit: '♦',
        title: 'Lens Density',
        subtitle: 'Cell resolution',
        dialNorm: clamp01(m.visualFilter.density),
        valueLabel: `${Math.round(m.visualFilter.density * 100)}%`,
        active: true,
        actionId: 'dial-density',
      });
      this.setCard(27, {
        kind: 'dial',
        visible: true,
        code: 'D2',
        suit: '♦',
        title: 'Glow Halation',
        subtitle: 'Specular bloom',
        dialNorm: clamp01(m.visualFilter.glow),
        valueLabel: `${Math.round(m.visualFilter.glow * 100)}%`,
        active: m.visualFilter.glow > 0.36,
        actionId: 'dial-glow',
      });
      this.setCard(28, {
        kind: 'dial',
        visible: true,
        code: 'D3',
        suit: '♦',
        title: 'Contrast',
        subtitle: 'Midtone punch',
        dialNorm: clamp01((m.visualFilter.contrast - 0.5) / 2.0),
        valueLabel: `${Math.round(m.visualFilter.contrast * 100)}%`,
        active: Math.abs(m.visualFilter.contrast - 1.0) > 0.04,
        actionId: 'dial-contrast',
      });
      this.setCard(29, {
        kind: 'dial',
        visible: true,
        code: 'D4',
        suit: '♦',
        title: 'Under Image',
        subtitle: 'Source bleed-through',
        dialNorm: clamp01(m.visualFilter.underImage / 0.6),
        valueLabel: `${Math.round(m.visualFilter.underImage * 100)}%`,
        active: m.visualFilter.underImage > 0.2,
        actionId: 'dial-underimage',
      });
      this.setCard(30, {
        kind: 'toggle',
        visible: true,
        code: 'INV',
        suit: '◐',
        title: 'Invert Polarity',
        subtitle: 'Negative-space frame',
        valueLabel: m.visualFilter.invert ? 'ON' : 'OFF',
        active: m.visualFilter.invert,
        actionId: 'toggle-invert',
      });
      this.setCard(31, {
        kind: 'action',
        visible: true,
        code: 'RST',
        suit: '↺',
        title: 'Natural Optics',
        subtitle: 'Clear lens & palette',
        active: false,
        actionId: 'reset-optics',
      });
    } else if (domain.id === 'fabrics') {
      // Left Wall: 6 Embedded Fabrics + 4 Adaptive Modes
      for (let i = 0; i < FABRIC_TYPES.length; i++) {
        const f = FABRIC_TYPES[i];
        this.setCard(10 + i, {
          kind: 'option',
          visible: true,
          code: `F${i + 1}`,
          suit: '♣',
          title: f.label,
          subtitle: f.weaveKind,
          swatchHex: f.swatchHex,
          active: m.fabricType === f.id,
          actionId: 'select-fabric',
          actionPayload: f.id,
        });
      }
      for (let i = 0; i < ADAPTIVE_MODES.length; i++) {
        const am = ADAPTIVE_MODES[i];
        this.setCard(16 + i, {
          kind: 'option',
          visible: true,
          code: `M${i + 1}`,
          suit: '♣',
          title: am.label,
          subtitle: 'Closed-loop mode',
          active: m.adaptiveMode === am.id,
          actionId: 'select-adaptive-mode',
          actionPayload: am.id,
        });
      }
      this.setCard(20, {
        kind: 'action',
        visible: true,
        code: 'CAM',
        suit: '◎',
        title: 'Fabric Close-Up',
        subtitle: 'Dolly rig to weave',
        valueLabel: this.inspectRig === 'fabric-closeup' ? 'LOCKED' : 'INSPECT',
        active: this.inspectRig === 'fabric-closeup',
        actionId: 'set-rig',
        actionPayload: 'fabric-closeup',
      });

      // Right Wall: 4 Continuous Genome/Fabric Dials + Impulse test
      this.setCard(24, {
        kind: 'dial',
        visible: true,
        code: 'G1',
        suit: '♣',
        title: 'Slice Stack',
        subtitle: 'Sprite strata count',
        dialNorm: clamp01((m.sliceCount - 4) / 8),
        valueLabel: `${Math.round(m.sliceCount)} SLICES`,
        active: true,
        actionId: 'dial-slices',
      });
      this.setCard(25, {
        kind: 'dial',
        visible: true,
        code: 'G2',
        suit: '♣',
        title: 'Hook Tension',
        subtitle: 'Negative feedback',
        dialNorm: clamp01(m.tensionFeedback),
        valueLabel: `${Math.round(m.tensionFeedback * 100)}%`,
        active: true,
        actionId: 'dial-tension',
      });
      this.setCard(26, {
        kind: 'dial',
        visible: true,
        code: 'G3',
        suit: '♣',
        title: 'Elasticity',
        subtitle: 'Shear & wind flutter',
        dialNorm: clamp01(m.elasticity),
        valueLabel: `${Math.round(m.elasticity * 100)}%`,
        active: true,
        actionId: 'dial-elasticity',
      });
      this.setCard(27, {
        kind: 'dial',
        visible: true,
        code: 'G4',
        suit: '♣',
        title: 'Weave Scale',
        subtitle: 'Thread frequency',
        dialNorm: clamp01((m.weaveScale - 0.4) / 2.0),
        valueLabel: `${m.weaveScale.toFixed(2)}×`,
        active: true,
        actionId: 'dial-weavescale',
      });
      this.setCard(28, {
        kind: 'action',
        visible: true,
        code: 'ZEN',
        suit: '◎',
        title: 'Zenith Rig',
        subtitle: 'Top-down elevation',
        active: this.inspectRig === 'zenith',
        actionId: 'set-rig',
        actionPayload: 'zenith',
      });
      this.setCard(29, {
        kind: 'action',
        visible: true,
        code: 'RST',
        suit: '↺',
        title: 'Reset Vortex Rig',
        subtitle: 'Return to tunnel view',
        active: this.inspectRig === 'vortex',
        actionId: 'set-rig',
        actionPayload: 'vortex',
      });
    } else if (domain.id === 'realms') {
      // Left Wall: Paper Sky + 4 Worlds + Pascal 3D + 3 Pascal Presets
      this.setCard(10, {
        kind: 'option',
        visible: true,
        code: 'R1',
        suit: '♥',
        title: 'Paper Sky',
        subtitle: 'Cardbridge aerial realm',
        swatchHex: '#7bb5dd',
        active: m.realm === 'paper-sky',
        actionId: 'enter-paper-sky',
      });
      for (let i = 0; i < WORLD_MAPS.length && i < 4; i++) {
        const wm = WORLD_MAPS[i];
        this.setCard(11 + i, {
          kind: 'option',
          visible: true,
          code: `W${i + 1}`,
          suit: '♥',
          title: wm.name,
          subtitle: `${wm.element} World`,
          swatchHex: wm.accentHex,
          active: m.realm === 'sanctuary' && m.worldMap === wm.id,
          actionId: 'select-world',
          actionPayload: wm.id,
        });
      }
      this.setCard(15, {
        kind: 'option',
        visible: true,
        code: 'P3D',
        suit: '♥',
        title: 'Pascal 3D',
        subtitle: 'Architectural PBR realm',
        swatchHex: '#d9c6a5',
        active: m.realm === 'pascal3d',
        actionId: 'enter-pascal3d',
      });
      for (let i = 0; i < PASCAL_PRESET_LIST.length; i++) {
        const pp = PASCAL_PRESET_LIST[i];
        this.setCard(16 + i, {
          kind: 'option',
          visible: true,
          code: pp.code,
          suit: '♥',
          title: pp.label,
          subtitle: pp.note,
          swatchHex: pp.swatch,
          active: m.realm === 'pascal3d' && m.pascalPreset === pp.id,
          actionId: 'select-pascal-preset',
          actionPayload: pp.id,
        });
      }

      // Right Wall: 4 Physics Solvers + Camera Rigs
      for (let i = 0; i < PHYSICS_PROFILES.length; i++) {
        const ph = PHYSICS_PROFILES[i];
        this.setCard(24 + i, {
          kind: 'option',
          visible: true,
          code: ph.code,
          suit: '♥',
          title: ph.label,
          subtitle: ph.shortLabel,
          swatchHex: ph.accentHex,
          active: m.physicsProfile === ph.id,
          actionId: 'select-physics',
          actionPayload: ph.id,
        });
      }
      this.setCard(28, {
        kind: 'action',
        visible: true,
        code: 'RIG',
        suit: '◎',
        title: 'Cycle Camera Rig',
        subtitle: INSPECT_RIG_LABELS[this.inspectRig],
        active: this.inspectRig !== 'vortex',
        actionId: 'cycle-rig',
      });
      this.setCard(29, {
        kind: 'action',
        visible: true,
        code: 'GO',
        suit: '➔',
        title: 'Portal Leap',
        subtitle: 'Enter selected realm',
        active: false,
        actionId: 'portal-leap',
      });
    } else if (domain.id === 'sky') {
      // Left Wall: 4 Weather Modes + Audio + Camera Rigs
      for (let i = 0; i < WEATHER_OPTIONS.length; i++) {
        const wOpt = WEATHER_OPTIONS[i];
        this.setCard(10 + i, {
          kind: 'option',
          visible: true,
          code: wOpt.code,
          suit: '◈',
          title: wOpt.label,
          subtitle: wOpt.note,
          swatchHex: wOpt.swatch,
          active: m.weather === wOpt.id,
          actionId: 'select-weather',
          actionPayload: wOpt.id,
        });
      }
      this.setCard(14, {
        kind: 'toggle',
        visible: true,
        code: 'SFX',
        suit: '◈',
        title: 'Ambient Audio',
        subtitle: 'Horizon soundfield',
        valueLabel: m.soundEnabled ? 'LIVE' : 'MUTED',
        active: m.soundEnabled,
        actionId: 'toggle-sound',
      });
      this.setCard(15, {
        kind: 'action',
        visible: true,
        code: 'SKY',
        suit: '◎',
        title: 'Sky Aperture Rig',
        subtitle: 'Tilt camera skyward',
        active: this.inspectRig === 'sky-aperture',
        actionId: 'set-rig',
        actionPayload: 'sky-aperture',
      });

      // Right Wall: Solar Hour, Wind, Season, Exposure dials
      this.setCard(24, {
        kind: 'dial',
        visible: true,
        code: 'S1',
        suit: '◈',
        title: 'Solar Hour',
        subtitle: 'Sun arc & zenith',
        dialNorm: clamp01(m.timeOfDay / 24),
        valueLabel: formatHourShort(m.timeOfDay),
        active: true,
        actionId: 'dial-time',
      });
      this.setCard(25, {
        kind: 'dial',
        visible: true,
        code: 'S2',
        suit: '◈',
        title: 'Wind Velocity',
        subtitle: 'Canopy & cloth gust',
        dialNorm: clamp01(m.wind),
        valueLabel: `${Math.round(m.wind * 100)}%`,
        active: m.wind > 0.5,
        actionId: 'dial-wind',
      });
      this.setCard(26, {
        kind: 'dial',
        visible: true,
        code: 'S3',
        suit: '◈',
        title: 'Season Arc',
        subtitle: 'Botanical palette',
        dialNorm: clamp01(m.season),
        valueLabel: formatSeasonShort(m.season),
        active: true,
        actionId: 'dial-season',
      });
      this.setCard(27, {
        kind: 'dial',
        visible: true,
        code: 'S4',
        suit: '◈',
        title: 'Exposure EV',
        subtitle: 'Sky luminance stop',
        dialNorm: clamp01((m.visualFilter.exposure + 2.0) / 4.0),
        valueLabel: `${m.visualFilter.exposure >= 0 ? '+' : ''}${m.visualFilter.exposure.toFixed(1)} EV`,
        active: Math.abs(m.visualFilter.exposure) > 0.05,
        actionId: 'dial-exposure',
      });
    } else if (domain.id === 'archive') {
      // Left Wall: Tour + Exports + Hidden Debug Dock escape hatch
      this.setCard(10, {
        kind: 'action',
        visible: true,
        code: 'E1',
        suit: '✦',
        title: 'Legibility Tour',
        subtitle: 'Step all styles (T)',
        swatchHex: '#f2c66d',
        valueLabel: 'LAUNCH',
        active: false,
        actionId: 'start-tour',
      });
      this.setCard(11, {
        kind: 'action',
        visible: true,
        code: 'E2',
        suit: '✦',
        title: 'Redbean .ZIP',
        subtitle: 'Single-file portable app',
        swatchHex: '#d45848',
        valueLabel: 'EXPORT',
        active: false,
        actionId: 'export-redbean',
      });
      this.setCard(12, {
        kind: 'action',
        visible: true,
        code: 'E3',
        suit: '✦',
        title: '1-Bit ASCII HTML',
        subtitle: 'Under 15KB offline world',
        swatchHex: '#59d4a0',
        valueLabel: 'EXPORT',
        active: false,
        actionId: 'export-ascii',
      });
      this.setCard(13, {
        kind: 'action',
        visible: true,
        code: 'E4',
        suit: '✦',
        title: 'Postcard PNG',
        subtitle: 'Capture active frame',
        swatchHex: '#7bb5dd',
        valueLabel: 'CAPTURE',
        active: false,
        actionId: 'download-png',
      });
      this.setCard(14, {
        kind: 'action',
        visible: true,
        code: 'E5',
        suit: '✦',
        title: 'Paper Sky HTML',
        subtitle: 'Offline flight plate',
        swatchHex: '#b39ddb',
        valueLabel: 'SAVE',
        active: false,
        actionId: 'download-sky-html',
      });
      this.setCard(15, {
        kind: 'action',
        visible: true,
        code: 'DBG',
        suit: '⌘',
        title: 'Debug Dock',
        subtitle: 'Legacy 7-panel workbench',
        valueLabel: 'CTRL+SHIFT+D',
        active: false,
        actionId: 'open-debug-dock',
      });

      // Right Wall: Quick Leap & Polarity
      this.setCard(24, {
        kind: 'toggle',
        visible: true,
        code: 'INV',
        suit: '◐',
        title: 'Negative Space',
        subtitle: 'Invert plate polarity',
        valueLabel: m.visualFilter.invert ? 'ON' : 'OFF',
        active: m.visualFilter.invert,
        actionId: 'toggle-invert',
      });
      this.setCard(25, {
        kind: 'action',
        visible: true,
        code: 'GO',
        suit: '➔',
        title: 'Portal Leap',
        subtitle: 'Return to live world',
        active: false,
        actionId: 'portal-leap',
      });
    }

    this.atlasDirty = true;
  }

  public ensureAtlasBaked(): number {
    if (this.atlasDirty) {
      this.bakery.bake(this.cards, this.isNegativePolarity());
      this.atlasDirty = false;
    }
    return this.bakery.version;
  }

  // ─── Simulation Tick & 3D Helical Card Pose Solver (Zero-Alloc) ────────────
  public step(
    dt: number,
    camPosX: number,
    camPosY: number,
    camPosZ: number,
    camRightX: number,
    camRightY: number,
    camRightZ: number,
    camUpX: number,
    camUpY: number,
    camUpZ: number,
    camFwdX: number,
    camFwdY: number,
    camFwdZ: number,
    elapsed: number,
  ): void {
    const safeDt = Math.min(0.05, Math.max(0.001, dt));

    // Advance state-machine springs
    if (this.phase === 'vortex' || this.phase === 'inspect') {
      const targetBlend = this.phase === 'inspect' ? 0.58 : 1.0;
      this.vortexBlend += (targetBlend - this.vortexBlend) * Math.min(1, safeDt * 7.5);
      this.leapBlend = Math.max(0, this.leapBlend - safeDt * 4.0);
    } else if (this.phase === 'leaping') {
      this.leapBlend = Math.min(1, this.leapBlend + safeDt * 2.15);
      this.vortexBlend = Math.max(0, 1.0 - easeOutCubic(this.leapBlend));
      if (this.leapBlend >= 1) {
        this.phase = 'play';
        this.leapBlend = 0;
        this.vortexBlend = 0;
        this.emitIfChanged();
      }
    } else {
      this.vortexBlend = Math.max(0, this.vortexBlend - safeDt * 6.5);
      this.leapBlend = Math.max(0, this.leapBlend - safeDt * 5.0);
    }

    // Damped spiral & domain spin
    this.spiralPhase += (this.targetSpiralPhase - this.spiralPhase) * Math.min(1, safeDt * 7.0);
    this.domainSpinOffset *= Math.exp(-safeDt * 6.5);

    if (this.vortexBlend <= 0.005 && this.leapBlend <= 0.005) {
      return;
    }

    const openEase = easeOutCubic(this.vortexBlend);
    const leapFlare = this.phase === 'leaping' ? easeOutCubic(this.leapBlend) : 0;
    const inspectScale = this.phase === 'inspect' ? 1.24 : 1.0;

    // Count visible left/right wall cards for balanced helical distribution
    let leftTotal = 0;
    for (let i = 10; i <= 23; i++) if (this.cards[i].visible) leftTotal++;
    let rightTotal = 0;
    for (let i = 24; i <= 31; i++) if (this.cards[i].visible) rightTotal++;

    let leftSeen = 0;
    let rightSeen = 0;

    for (let i = 0; i < VORTEX_CARD_COUNT; i++) {
      const card = this.cards[i];
      const pose = this.poses[i];
      pose.visible = card.visible && openEase > 0.02;

      const targetHover = this.hoveredSlot === i || this.grabbedSlot === i ? 1.0 : 0.0;
      pose.hoverSpring += (targetHover - pose.hoverSpring) * Math.min(1, safeDt * 14.0);
      pose.activeGlow = card.active ? 1.0 : 0.0;
      pose.grabGlow = this.grabbedSlot === i ? 1.0 : 0.0;

      if (!pose.visible) {
        pose.alpha = 0;
        // Degenerate zero-scale matrix
        const off = i * 16;
        for (let k = 0; k < 16; k++) this.instanceMatrices[off + k] = 0;
        this.instanceMeta[i * 4 + 0] = i;
        this.instanceMeta[i * 4 + 1] = 0;
        this.instanceMeta[i * 4 + 2] = 0;
        this.instanceMeta[i * 4 + 3] = 0;
        continue;
      }

      // Local camera-space coordinates:
      // lx = right (+X), ly = up (+Y), lz = forward distance in front of camera (+Z)
      let lx = 0;
      let ly = 0;
      let lz = 4.0;
      let yawIn = 0; // rotation around local up axis (facing center/camera)
      let pitchIn = 0; // rotation around local right axis
      let rollIn = 0; // helical card dance roll
      let cardW = 0.56;
      let cardH = 0.94;
      const cardD = 0.026;

      const gentleBreath = Math.sin(elapsed * 1.65 + i * 0.62) * 0.035;
      const spinWave = this.domainSpinOffset * 0.45;

      if (i < 4) {
        // ── CANOPY (Overhead Ribbon Arch) ──────────────────────────────────
        const frac = (i - 1.5) / 1.5; // -1..+1
        lx = frac * 1.48 * inspectScale;
        ly = (1.32 - frac * frac * 0.14) * inspectScale + gentleBreath;
        lz = 3.55 + Math.abs(frac) * 0.22;
        yawIn = -frac * 0.22;
        pitchIn = 0.26;
        rollIn = -frac * 0.08;
        cardW = 0.64;
        cardH = 0.68;
      } else if (i < 10) {
        // ── FLOOR RUNWAY (6 Domain Stepping-Stone Cards) ───────────────────
        const idx = i - 4;
        const frac = (idx - 2.5) / 2.5; // -1..+1
        const isCur = idx === this.domainIndex;
        lx = frac * 1.82 * inspectScale;
        ly = (-1.18 + Math.abs(frac) * 0.14 + (isCur ? 0.14 : 0)) * inspectScale + gentleBreath * 0.6;
        lz = 3.25 + Math.abs(frac) * 0.25 - (isCur ? 0.22 : 0);
        yawIn = -frac * 0.28;
        pitchIn = -0.34;
        rollIn = frac * 0.07;
        cardW = 0.52;
        cardH = 0.62;
      } else if (i < 24) {
        // ── LEFT SPIRALING WALL (Helical Option Portal Ring) ───────────────
        const idx = leftSeen++;
        const count = Math.max(1, leftTotal);
        // Split into outer front spiral & inner deeper spiral so all 14 cards are cleanly readable & pickable
        const ring = idx >= 7 ? 1 : 0;
        const ringCount = ring === 0 ? Math.min(7, count) : Math.max(1, count - 7);
        const posInRing = ring === 0 ? idx : idx - 7;
        const t = ringCount > 1 ? posInRing / (ringCount - 1) : 0.5; // 0 (top) .. 1 (bottom)

        const angle = lerp(2.22, 4.06, t) + Math.sin(this.spiralPhase * 0.4 + ring) * 0.06 + spinWave * 0.22;
        const radiusX = (ring === 0 ? 2.18 : 1.56) * inspectScale;
        const radiusY = (ring === 0 ? 1.24 : 0.96) * inspectScale;
        lx = Math.cos(angle) * radiusX - (ring === 0 ? 0.18 : 0.02);
        ly = Math.sin(angle) * radiusY + gentleBreath;
        lz = (ring === 0 ? 3.55 : 4.45) + (0.5 - Math.abs(t - 0.5)) * -0.22;

        // Angle card inward toward the hollow center aperture & viewer
        yawIn = ring === 0 ? 0.44 : 0.34;
        pitchIn = (t - 0.5) * -0.18;
        rollIn = Math.cos(angle) * 0.12 + (t - 0.5) * 0.16;
        cardW = ring === 0 ? 0.54 : 0.52;
        cardH = ring === 0 ? 0.84 : 0.80;
      } else {
        // ── RIGHT SPIRALING WALL (Raycast-Grabbable Physical Dials & Actions)
        const idx = rightSeen++;
        const count = Math.max(1, rightTotal);
        const ring = idx >= 4 ? 1 : 0;
        const ringCount = ring === 0 ? Math.min(4, count) : Math.max(1, count - 4);
        const posInRing = ring === 0 ? idx : idx - 4;
        const t = ringCount > 1 ? posInRing / (ringCount - 1) : 0.5;

        const angle = lerp(0.84, -0.84, t) - Math.sin(this.spiralPhase * 0.4 + ring) * 0.06 - spinWave * 0.22;
        const radiusX = (ring === 0 ? 2.02 : 1.52) * inspectScale;
        const radiusY = (ring === 0 ? 1.12 : 0.86) * inspectScale;
        lx = Math.cos(angle) * radiusX + (ring === 0 ? 0.16 : 0.04);
        ly = Math.sin(angle) * radiusY + gentleBreath;
        lz = (ring === 0 ? 3.45 : 4.25) + (0.5 - Math.abs(t - 0.5)) * -0.18;

        yawIn = ring === 0 ? -0.42 : -0.32;
        pitchIn = (t - 0.5) * -0.15;
        rollIn = -0.12 - (t - 0.5) * 0.14;
        cardW = 0.58;
        cardH = 0.88;
      }

      // Hover & grab tactile pull-out toward viewer
      const lift = pose.hoverSpring * 0.34 + pose.grabGlow * 0.14;
      lz -= lift;
      lx *= 1 - pose.hoverSpring * 0.06;
      const scalePop = 1 + pose.hoverSpring * 0.11 + pose.grabGlow * 0.06;
      cardW *= scalePop;
      cardH *= scalePop;

      // Opening swirl-in & Portal Leap radial outward flare!
      const radialExpand = 1.0 + (1.0 - openEase) * 1.45 + leapFlare * 2.4;
      const swirlAngle = (1.0 - openEase) * 0.85 + leapFlare * 0.65;
      const cosSw = Math.cos(swirlAngle);
      const sinSw = Math.sin(swirlAngle);
      const sx0 = (lx * cosSw - ly * sinSw) * radialExpand;
      const sy0 = (lx * sinSw + ly * cosSw) * radialExpand;
      lx = sx0;
      ly = sy0;
      lz = lz - leapFlare * 4.2 + (1.0 - openEase) * 1.8;

      // Convert camera-space position to world space
      pose.px = camPosX + camRightX * lx + camUpX * ly + camFwdX * lz;
      pose.py = camPosY + camRightY * lx + camUpY * ly + camFwdY * lz;
      pose.pz = camPosZ + camRightZ * lx + camUpZ * ly + camFwdZ * lz;

      // Construct local orientation basis in camera space (facing back toward camera = -camFwd)
      // Start with card right = +camRight, card up = +camUp, card normal = -camFwd
      // Apply yawIn (around camUp), pitchIn (around cardRight), rollIn (around cardNormal)
      const cy = Math.cos(yawIn);
      const sy = Math.sin(yawIn);
      const cp = Math.cos(pitchIn);
      const sp = Math.sin(pitchIn);
      const cr = Math.cos(rollIn);
      const sr = Math.sin(rollIn);

      // Local basis vectors expressed in (camRight, camUp, camFwd) coordinates:
      // Yaw around Y, then Pitch around X, then Roll around Z (with base normal = -Z):
      const rCx = cy * cr + sy * sp * sr;
      const rCy = cp * sr;
      const rCz = -sy * cr + cy * sp * sr;

      const uCx = -cy * sr + sy * sp * cr;
      const uCy = cp * cr;
      const uCz = sy * sr + cy * sp * cr;

      const nCx = -sy * cp;
      const nCy = sp;
      const nCz = -cy * cp;

      // Transform local basis vectors to world space
      pose.rx = camRightX * rCx + camUpX * rCy + camFwdX * rCz;
      pose.ry = camRightY * rCx + camUpY * rCy + camFwdY * rCz;
      pose.rz = camRightZ * rCx + camUpZ * rCy + camFwdZ * rCz;

      pose.ux = camRightX * uCx + camUpX * uCy + camFwdX * uCz;
      pose.uy = camRightY * uCx + camUpY * uCy + camFwdY * uCz;
      pose.uz = camRightZ * uCx + camUpZ * uCy + camFwdZ * uCz;

      pose.nx = camRightX * nCx + camUpX * nCy + camFwdX * nCz;
      pose.ny = camRightY * nCx + camUpY * nCy + camFwdY * nCz;
      pose.nz = camRightZ * nCx + camUpZ * nCy + camFwdZ * nCz;

      pose.halfW = cardW * 0.5;
      pose.halfH = cardH * 0.5;
      pose.halfD = cardD * 0.5;
      pose.alpha = clamp01(openEase * (1.0 - leapFlare * 0.92));

      // Write column-major 4x4 matrix directly for instanced WebGL2 / Three.js
      // Note: createBeveledCardGeometry() spans [-0.5..+0.5] in X (width), [-0.5..+0.5] in Y (thickness), [-0.5..+0.5] in Z (length)!
      // For our dedicated Vortex Card Shader we use a clean upright unit quad/beveled card with X=width, Y=height, Z=thickness.
      const off = i * 16;
      this.instanceMatrices[off + 0] = pose.rx * cardW;
      this.instanceMatrices[off + 1] = pose.ry * cardW;
      this.instanceMatrices[off + 2] = pose.rz * cardW;
      this.instanceMatrices[off + 3] = 0;

      this.instanceMatrices[off + 4] = pose.ux * cardH;
      this.instanceMatrices[off + 5] = pose.uy * cardH;
      this.instanceMatrices[off + 6] = pose.uz * cardH;
      this.instanceMatrices[off + 7] = 0;

      this.instanceMatrices[off + 8] = pose.nx * cardD;
      this.instanceMatrices[off + 9] = pose.ny * cardD;
      this.instanceMatrices[off + 10] = pose.nz * cardD;
      this.instanceMatrices[off + 11] = 0;

      this.instanceMatrices[off + 12] = pose.px;
      this.instanceMatrices[off + 13] = pose.py;
      this.instanceMatrices[off + 14] = pose.pz;
      this.instanceMatrices[off + 15] = 1;

      this.instanceMeta[i * 4 + 0] = i;
      this.instanceMeta[i * 4 + 1] = clamp01(pose.hoverSpring + pose.grabGlow * 0.6);
      this.instanceMeta[i * 4 + 2] = pose.activeGlow;
      this.instanceMeta[i * 4 + 3] = pose.alpha;
    }
  }

  // ─── Zero-Allocation Analytical Ray vs 32 Oriented 3D Cards Picker ─────────
  public pickRay(
    origX: number,
    origY: number,
    origZ: number,
    dirX: number,
    dirY: number,
    dirZ: number,
    ndcX: number,
    ndcY: number,
  ): VortexPickResult {
    let bestSlot = -1;
    let bestT = 1e9;
    let bestU = 0;
    let bestV = 0;

    if (this.isOpen() && this.vortexBlend > 0.25) {
      for (let i = 0; i < VORTEX_CARD_COUNT; i++) {
        const p = this.poses[i];
        if (!p.visible || p.alpha < 0.2) continue;

        const denom = dirX * p.nx + dirY * p.ny + dirZ * p.nz;
        if (Math.abs(denom) < 1e-5) continue;

        const ocx = p.px - origX;
        const ocy = p.py - origY;
        const ocz = p.pz - origZ;
        const t = (ocx * p.nx + ocy * p.ny + ocz * p.nz) / denom;
        if (t <= 0.15 || t >= bestT) continue;

        const hx = origX + dirX * t - p.px;
        const hy = origY + dirY * t - p.py;
        const hz = origZ + dirZ * t - p.pz;

        const u = (hx * p.rx + hy * p.ry + hz * p.rz) / Math.max(0.01, p.halfW);
        const v = (hx * p.ux + hy * p.uy + hz * p.uz) / Math.max(0.01, p.halfH);

        if (u >= -1.04 && u <= 1.04 && v >= -1.04 && v <= 1.04) {
          bestT = t;
          bestSlot = i;
          bestU = (u + 1) * 0.5;
          bestV = (v + 1) * 0.5;
        }
      }
    }

    // Hollow central aperture check (inner ellipse of viewport when no card was hit)
    const apertureHit =
      bestSlot < 0 &&
      this.isOpen() &&
      this.vortexBlend > 0.4 &&
      ndcX * ndcX * 3.8 + ndcY * ndcY * 4.5 < 1.0;

    return {
      hit: bestSlot >= 0,
      slotIndex: bestSlot,
      apertureHit,
      distance: bestT,
      localU: bestU,
      localV: bestV,
    };
  }

  // ─── Pointer Interaction API (Shared by PaperSkyEngine, Pascal3DEngine, Sanctuary) ─
  public handleHover(slotIndex: number): boolean {
    if (this.grabbedSlot >= 0) return true;
    if (slotIndex !== this.hoveredSlot) {
      this.hoveredSlot = slotIndex;
      this.emitIfChanged();
    }
    return slotIndex >= 0;
  }

  public handlePointerDown(
    slotIndex: number,
    apertureHit: boolean,
    clientX: number,
    clientY: number,
    localU: number,
  ): 'card-clicked' | 'dial-grabbed' | 'aperture-leap' | 'miss' {
    if (!this.isOpen()) return 'miss';

    if (slotIndex >= 0) {
      const card = this.cards[slotIndex];
      if (!card || !card.visible) return 'miss';

      if (card.kind === 'dial') {
        this.grabbedSlot = slotIndex;
        this.hoveredSlot = slotIndex;
        this.grabStartNorm = card.dialNorm ?? clamp01(localU);
        this.grabStartX = clientX;
        this.grabStartY = clientY;
        // Immediate click-to-position scrub on dial gauge
        this.applyDialValue(card.actionId, clamp01(localU));
        this.handlers?.onPlaySfx?.('tick');
        this.emitIfChanged();
        return 'dial-grabbed';
      }

      this.executeCardAction(card);
      return 'card-clicked';
    }

    if (apertureHit) {
      this.triggerPortalLeap();
      return 'aperture-leap';
    }

    return 'miss';
  }

  public handlePointerDrag(clientX: number, clientY: number): boolean {
    if (this.grabbedSlot < 0) return false;
    const card = this.cards[this.grabbedSlot];
    if (!card || card.kind !== 'dial') {
      this.grabbedSlot = -1;
      return false;
    }
    const dx = (clientX - this.grabStartX) / 180;
    const dy = (this.grabStartY - clientY) / 260;
    const nextNorm = clamp01(this.grabStartNorm + dx + dy * 0.35);
    this.applyDialValue(card.actionId, nextNorm);
    this.emitIfChanged();
    return true;
  }

  public handlePointerUp(): void {
    if (this.grabbedSlot >= 0) {
      this.grabbedSlot = -1;
      this.emitIfChanged();
    }
  }

  public isGrabbingDial(): boolean {
    return this.grabbedSlot >= 0;
  }

  private applyDialValue(actionId: string, norm: number): void {
    const n = clamp01(norm);
    const h = this.handlers;
    switch (actionId) {
      case 'dial-contrast':
        h?.onPatchVisualFilter({ contrast: Number((0.5 + n * 2.0).toFixed(2)) });
        break;
      case 'dial-exposure':
        h?.onPatchVisualFilter({ exposure: Number((-2.0 + n * 4.0).toFixed(2)) });
        break;
      case 'dial-density':
        h?.onPatchVisualFilter({ density: Number(n.toFixed(2)) });
        break;
      case 'dial-glow':
        h?.onPatchVisualFilter({ glow: Number(n.toFixed(2)) });
        break;
      case 'dial-underimage':
        h?.onPatchVisualFilter({ underImage: Number((n * 0.6).toFixed(2)) });
        break;
      case 'dial-slices': {
        const slices = Math.round(4 + n * 8);
        sharedAdaptiveStackHub.patchGenome({ sliceCount: slices });
        this.mirror.sliceCount = slices;
        this.rebuildCardsForDomain();
        break;
      }
      case 'dial-tension': {
        const val = Number(n.toFixed(2));
        sharedAdaptiveStackHub.patchGenome({ tensionFeedback: val });
        this.mirror.tensionFeedback = val;
        this.rebuildCardsForDomain();
        break;
      }
      case 'dial-elasticity': {
        const val = Number(n.toFixed(2));
        sharedAdaptiveStackHub.patchGenome({ elasticity: val });
        this.mirror.elasticity = val;
        this.rebuildCardsForDomain();
        break;
      }
      case 'dial-weavescale': {
        const val = Number((0.4 + n * 2.0).toFixed(2));
        sharedAdaptiveStackHub.patchGenome({ weaveScale: val });
        this.mirror.weaveScale = val;
        this.rebuildCardsForDomain();
        break;
      }
      case 'dial-time':
        h?.onPatchSim({ timeOfDay: Number((n * 24).toFixed(2)) });
        break;
      case 'dial-wind':
        h?.onPatchSim({ wind: Number(n.toFixed(2)) });
        break;
      case 'dial-season':
        h?.onPatchSim({ season: Number(n.toFixed(2)) });
        break;
    }
  }

  private executeCardAction(card: VortexCardDescriptor): void {
    const h = this.handlers;
    switch (card.actionId) {
      case 'next-domain':
        this.stepDomain(1);
        return;
      case 'select-domain':
        this.setDomainIndex(Number(card.actionPayload ?? 0));
        return;
      case 'cycle-rig':
        this.cycleInspectRig();
        return;
      case 'set-rig': {
        const rig = (card.actionPayload as CameraInspectRig) ?? 'vortex';
        this.inspectRig = rig;
        this.phase = rig === 'vortex' ? 'vortex' : 'inspect';
        this.rebuildCardsForDomain();
        h?.onPlaySfx?.('pop');
        this.emitIfChanged();
        return;
      }
      case 'portal-leap':
        this.triggerPortalLeap();
        return;
      case 'toggle-invert':
        h?.onPatchVisualFilter({ invert: !this.mirror.visualFilter.invert });
        h?.onPlaySfx?.('pop');
        return;
      case 'select-style':
        if (card.actionPayload) {
          h?.onSelectPaperSkyStyle(card.actionPayload as PaperSkyVisualStyle);
          h?.onPlaySfx?.('pop');
        }
        return;
      case 'cycle-projection': {
        const order: ViewportProjectionMode[] = ['webgl', 'oklab', 'glyph2d'];
        const next = order[(order.indexOf(this.mirror.projectionMode) + 1) % order.length];
        h?.onSelectProjectionMode(next);
        h?.onPlaySfx?.('pop');
        return;
      }
      case 'set-projection':
        if (card.actionPayload) {
          h?.onSelectProjectionMode(card.actionPayload as ViewportProjectionMode);
          h?.onPlaySfx?.('pop');
        }
        return;
      case 'select-lens':
        if (card.actionPayload) {
          h?.onPatchVisualFilter({ style: card.actionPayload as VisualFilterStyle });
          h?.onPlaySfx?.('pop');
        }
        return;
      case 'select-palette':
        if (card.actionPayload) {
          h?.onPatchVisualFilter({ palette: card.actionPayload as ColorPaletteId });
          h?.onPlaySfx?.('pop');
        }
        return;
      case 'reset-optics':
        h?.onPatchVisualFilter({
          style: 'natural',
          palette: 'natural',
          exposure: 0,
          contrast: 1.0,
          gamma: 1.0,
          detail: 0,
          glow: 0.35,
          invert: false,
        });
        h?.onPlaySfx?.('back');
        return;
      case 'select-fabric':
        if (card.actionPayload) {
          const fid = card.actionPayload as FabricTypeId;
          const meta = FABRIC_TYPES.find((f) => f.id === fid);
          sharedAdaptiveStackHub.patchGenome({
            fabricType: fid,
            ...(meta
              ? {
                  elasticity: meta.defaultElasticity,
                  damping: meta.defaultDamping,
                  baseRelief: meta.defaultRelief,
                  weaveScale: meta.defaultWeaveScale,
                }
              : {}),
          });
          this.syncMirror({});
          h?.onPlaySfx?.('pop');
        }
        return;
      case 'select-adaptive-mode':
        if (card.actionPayload) {
          sharedAdaptiveStackHub.patchGenome({ mode: card.actionPayload as AdaptiveModeId });
          this.syncMirror({});
          h?.onPlaySfx?.('pop');
        }
        return;
      case 'enter-paper-sky':
        h?.onSelectRealmPaperSky();
        this.triggerPortalLeap();
        return;
      case 'enter-pascal3d':
        h?.onSelectRealmPascal3D();
        this.triggerPortalLeap();
        return;
      case 'select-world':
        if (card.actionPayload) {
          h?.onSelectWorldMap(card.actionPayload as WorldMapId);
          this.triggerPortalLeap();
        }
        return;
      case 'select-pascal-preset':
        if (card.actionPayload) {
          h?.onSelectPascalPreset(card.actionPayload as PascalPresetId);
          h?.onSelectRealmPascal3D();
          h?.onPlaySfx?.('pop');
        }
        return;
      case 'select-physics':
        if (card.actionPayload) {
          h?.onSelectPhysicsProfile(card.actionPayload as PhysicsProfileId);
          h?.onPlaySfx?.('pop');
        }
        return;
      case 'select-weather':
        if (card.actionPayload) {
          h?.onPatchSim({ weather: card.actionPayload as WeatherMode });
          h?.onPlaySfx?.('pop');
        }
        return;
      case 'toggle-sound':
        h?.onToggleSound();
        return;
      case 'start-tour':
        this.closeToPlay();
        h?.onStartTour();
        return;
      case 'export-redbean':
        h?.onExportRedbean();
        h?.onPlaySfx?.('pop');
        return;
      case 'export-ascii':
        h?.onExportAsciiHtml();
        h?.onPlaySfx?.('pop');
        return;
      case 'download-png':
        this.closeToPlay();
        h?.onDownloadPng();
        return;
      case 'download-sky-html':
        h?.onDownloadPaperSkyHtml();
        h?.onPlaySfx?.('pop');
        return;
      case 'open-debug-dock':
        this.closeToPlay();
        h?.onOpenDebugDock();
        return;
    }
  }
}

export const sharedVortexMenuHub = new VortexMenuHub();

// ─── Dedicated GLSL ES 3.00 Shader for Native WebGL2 Vortex Cards (Paper Sky) ─
// Renders beveled/thick 3D cards sampling the 8x4 VortexAtlasBakery texture with rim lighting,
// hover lift glow, active gilded/crimson bevel highlight, and pre-filter integration!
export const VORTEX_CARD_VS = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;    // [-0.5..+0.5] box: X=width, Y=height, Z=thickness
layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec2 aUv;
layout(location = 3) in float aFace;  // 1.0 = front face, 0.0 = bevel edge / back

layout(location = 4) in vec4 aModel0;
layout(location = 5) in vec4 aModel1;
layout(location = 6) in vec4 aModel2;
layout(location = 7) in vec4 aModel3;
layout(location = 8) in vec4 aMeta;   // x=slotIndex, y=hover, z=active, w=alpha

uniform mat4 uViewProj;

out vec2 vUv;
out vec3 vNormal;
out vec3 vWorldPos;
out float vFace;
out vec4 vMeta;

void main() {
  mat4 model = mat4(aModel0, aModel1, aModel2, aModel3);
  vec4 wp = model * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(model) * aNormal);
  vUv = aUv;
  vFace = aFace;
  vMeta = aMeta;
  gl_Position = uViewProj * wp;
}
`;

export const VORTEX_CARD_FS = `#version 300 es
precision highp float;

uniform sampler2D uVortexAtlas;
uniform vec3 uCamPos;
uniform float uNegativePolarity;

in vec2 vUv;
in vec3 vNormal;
in vec3 vWorldPos;
in float vFace;
in vec4 vMeta;

out vec4 outColor;

void main() {
  float alpha = vMeta.w;
  if (alpha < 0.02) discard;

  float slot = floor(vMeta.x + 0.5);
  float hover = vMeta.y;
  float active = vMeta.z;

  float col = mod(slot, 8.0);
  float row = floor(slot / 8.0);
  // Flip V so Canvas2D top-down maps upright onto +Y card face
  vec2 tileUv = vec2((col + vUv.x) / 8.0, (row + (1.0 - vUv.y)) / 4.0);

  vec3 N = normalize(vNormal);
  vec3 V = normalize(uCamPos - vWorldPos);
  vec3 L = normalize(vec3(0.35, 0.72, 0.58));

  float ndl = 0.76 + 0.28 * max(dot(N, L), 0.0);
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.6);

  vec3 accentCol = uNegativePolarity > 0.5
    ? vec3(0.95, 0.78, 0.43)
    : vec3(0.76, 0.19, 0.16);
  vec3 edgeCol = uNegativePolarity > 0.5
    ? vec3(0.24, 0.27, 0.34)
    : vec3(0.84, 0.78, 0.67);

  vec3 baseCol;
  if (vFace > 0.5) {
    baseCol = texture(uVortexAtlas, tileUv).rgb * ndl;
  } else {
    baseCol = mix(edgeCol, accentCol, max(active * 0.65, hover * 0.85)) * ndl;
  }

  // Crisp edge rim on hover or active card
  float edgeMask = max(
    smoothstep(0.45, 0.5, abs(vUv.x - 0.5)),
    smoothstep(0.46, 0.5, abs(vUv.y - 0.5))
  );
  baseCol += accentCol * (hover * 0.26 + active * 0.10) * (0.35 + edgeMask * 1.1 + fresnel * 0.85);

  outColor = vec4(baseCol, alpha * 0.96);
}
`;

// ─── Lightweight Beveled Upright Card Geometry for WebGL2 (X=width, Y=height, Z=depth) ─
export function createUprightVortexCardGeometry(): {
  vertices: Float32Array;
  indices: Uint16Array;
} {
  // 24 vertices (6 faces of a thin beveled card box): pos(3), normal(3), uv(2), face(1) = 9 floats
  const hw = 0.5;
  const hh = 0.5;
  const hd = 0.5;
  const verts: number[] = [];
  const idx: number[] = [];

  const pushFace = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number],
    faceFlag: number,
  ) => {
    const base = verts.length / 9;
    verts.push(
      p0[0], p0[1], p0[2], n[0], n[1], n[2], 0, 0, faceFlag,
      p1[0], p1[1], p1[2], n[0], n[1], n[2], 1, 0, faceFlag,
      p2[0], p2[1], p2[2], n[0], n[1], n[2], 1, 1, faceFlag,
      p3[0], p3[1], p3[2], n[0], n[1], n[2], 0, 1, faceFlag,
    );
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };

  // Front (+Z) — faces camera
  pushFace([-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd], [0, 0, 1], 1);
  // Back (-Z) — also shows atlas mirrored gently if viewed from behind
  pushFace([hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd], [0, 0, -1], 1);
  // Top (+Y)
  pushFace([-hw, hh, hd], [hw, hh, hd], [hw, hh, -hd], [-hw, hh, -hd], [0, 1, 0], 0);
  // Bottom (-Y)
  pushFace([-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, hd], [-hw, -hh, hd], [0, -1, 0], 0);
  // Right (+X)
  pushFace([hw, -hh, hd], [hw, -hh, -hd], [hw, hh, -hd], [hw, hh, hd], [1, 0, 0], 0);
  // Left (-X)
  pushFace([-hw, -hh, -hd], [-hw, -hh, hd], [-hw, hh, hd], [-hw, hh, -hd], [-1, 0, 0], 0);

  return {
    vertices: new Float32Array(verts),
    indices: new Uint16Array(idx),
  };
}
