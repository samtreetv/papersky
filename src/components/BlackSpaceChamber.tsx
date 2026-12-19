import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  Download,
  Eye,
  Image as ImageIcon,
  Maximize2,
  Mic,
  MicOff,
  Music,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Type,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SPACE_PRESETS } from '../data/virginiaTrees';
import { CallRoomSnapshot } from '../engine/callRoomEngine';
import { CustomBackdropSnapshot, sharedCustomBackdropHub } from '../engine/customBackdropHub';
import {
  COLOR_PALETTES,
  STRUCTURAL_ENGINES,
  WORLD_MAPS,
  WorldMapId,
  getColorPaletteMeta,
} from '../engine/deckSystem';
import {
  HorizonAudioSourceMeta,
  VOICE_COLOR_PRESETS,
  sharedHorizonAudioHub,
} from '../engine/horizonAudioHub';
import { InstrumentEnsembleSnapshot, sharedInstrumentAudio } from '../engine/instrumentAudio';
import {
  PAPER_SKY_STYLES,
  PaperSkyVisualStyle,
  getPaperSkyStyleMeta,
} from '../engine/paperSky/CardAtlasShader';
import { CardChoreographySettings } from '../engine/paperSky/InstancedWorldBuilder';
import { PaperSkyDropZone } from '../engine/paperSky/PaperSkyEngine';
import {
  DEFAULT_PHYSICS_TUNING,
  PHYSICS_PROFILES,
  PhysicsProfileId,
  PhysicsSolverTuning,
  getPhysicsProfile,
} from '../engine/paperSky/physicsProfiles';
import {
  ASCII_GLYPH_SETS,
  ASCII_LOOK_PRESETS,
  FilterColorTint,
  MOTION_FX_OPTIONS,
  MotionFxMode,
  SCREEN_FILTER_META,
  VisualFilterSettings,
  VisualFilterStyle,
  densityToCellPx,
  getScreenFilterMeta,
} from '../engine/visualFilters';
import { ApertureWindow } from './ApertureWindow';
import { ApertureLightPalette, PlayingCardSuit } from './playingCardThemes';
import { SpatialContainerId } from './PerspectiveMenu';

export type ChamberFocusId =
  | 'filter-studio'
  | 'tone-motion'
  | 'engines-gallery'
  | 'backdrop-studio'
  | 'flight-physics'
  | 'sky-choreography'
  | 'horizon-audio'
  | 'studio-stage';

export type ChamberLayoutMode = 'perspective' | 'split';

export interface ApertureRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

const DEFAULT_COMPANION: Record<ChamberFocusId, ChamberFocusId> = {
  'filter-studio': 'tone-motion',
  'tone-motion': 'filter-studio',
  'engines-gallery': 'filter-studio',
  'backdrop-studio': 'engines-gallery',
  'flight-physics': 'sky-choreography',
  'sky-choreography': 'flight-physics',
  'horizon-audio': 'flight-physics',
  'studio-stage': 'engines-gallery',
};

const PILLAR_TABS: {
  id: ChamberFocusId;
  rank: string;
  suit: PlayingCardSuit;
  label: string;
  groupIds: ChamberFocusId[];
}[] = [
  {
    id: 'filter-studio',
    rank: 'A',
    suit: '♠',
    label: 'Filter & Optics',
    groupIds: ['filter-studio', 'tone-motion'],
  },
  {
    id: 'engines-gallery',
    rank: '2',
    suit: '♠',
    label: 'Engines & Maps',
    groupIds: ['engines-gallery', 'backdrop-studio'],
  },
  {
    id: 'flight-physics',
    rank: 'K',
    suit: '♥',
    label: 'Flight & Sky',
    groupIds: ['flight-physics', 'sky-choreography'],
  },
  {
    id: 'horizon-audio',
    rank: 'Q',
    suit: '♣',
    label: 'Horizon Audio',
    groupIds: ['horizon-audio'],
  },
  {
    id: 'studio-stage',
    rank: 'J',
    suit: '♦',
    label: 'Studio & Export',
    groupIds: ['studio-stage'],
  },
];

const TINT_SWATCHES: { id: FilterColorTint; label: string; swatch: string }[] = [
  { id: 'full', label: 'Full Color', swatch: 'linear-gradient(135deg,#ff6c5c,#f4dc82,#70b8ff)' },
  { id: 'mono', label: 'Monochrome', swatch: 'linear-gradient(135deg,#ffffff,#8c93a3)' },
  { id: 'gold', label: 'Amber Gold', swatch: 'linear-gradient(135deg,#fff0b8,#f0b34c)' },
  { id: 'blue', label: 'Cobalt Blue', swatch: 'linear-gradient(135deg,#c9e6ff,#4f95ff)' },
];

const MOTION_DESCRIPTIONS: Record<MotionFxMode, string> = {
  none: 'Static optical surface',
  pulse: 'Soft breathing brightness wave',
  shimmer: 'Sparkling phosphor micro-glint',
  reveal: 'Sweeping light curtain',
  push: 'Subtle horizontal kinetic drift',
};

interface ChamberSliderProps {
  label: string;
  hint?: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (value: number) => void;
}

const ChamberSlider: React.FC<ChamberSliderProps> = ({
  label,
  hint,
  valueLabel,
  min,
  max,
  step,
  value,
  onChange,
}) => (
  <div className="flex flex-col gap-1.5">
    <div className="flex items-baseline justify-between gap-2">
      <div className="min-w-0">
        <span className="text-[12.5px] font-medium text-[#f5f3ec]">{label}</span>
        {hint && <span className="ml-2 text-[11px] text-white/48">{hint}</span>}
      </div>
      <span className="font-mono text-[11.5px] font-semibold text-white/90 tabular-nums shrink-0">
        {valueLabel}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="sylva-chamber-slider"
    />
  </div>
);

export interface BlackSpaceChamberProps {
  open: boolean;
  focus: ChamberFocusId;
  layoutMode: ChamberLayoutMode;
  light: ApertureLightPalette;
  paperSkyStyle: PaperSkyVisualStyle;
  physicsProfile: PhysicsProfileId;
  physicsTuning?: PhysicsSolverTuning;
  visualFilter: VisualFilterSettings;
  cardChoreography: CardChoreographySettings;
  dreamSightActive: boolean;
  activeDropZone: PaperSkyDropZone;
  skyCardsVisible: boolean;
  pixelTypography: boolean;
  soundEnabled: boolean;
  backdropSnap: CustomBackdropSnapshot;
  trackInfo: ReturnType<typeof sharedHorizonAudioHub.getTrackInfo>;
  activeSources: HorizonAudioSourceMeta[];
  localMicOn: boolean;
  ensembleSnap: InstrumentEnsembleSnapshot;
  callState: CallRoomSnapshot;
  onSelectFocus: (focus: ChamberFocusId) => void;
  onSelectLayoutMode: (mode: ChamberLayoutMode) => void;
  onClose: () => void;
  onViewportRectChange: (rect: ApertureRect | null) => void;
  onSeamDraggingChange?: (dragging: boolean) => void;
  onSelectPaperSkyStyle: (style: PaperSkyVisualStyle) => void;
  onSelectPhysicsProfile: (profile: PhysicsProfileId) => void;
  onPatchPhysicsTuning?: (patch: Partial<PhysicsSolverTuning>) => void;
  onResetPhysicsTuning?: () => void;
  onSelectVisualFilter: (style: VisualFilterStyle) => void;
  onPatchVisualFilter: (patch: Partial<VisualFilterSettings>) => void;
  onResetVisualTone: () => void;
  onPatchCardChoreography: (patch: Partial<CardChoreographySettings>) => void;
  onToggleDreamSight: () => void;
  onSelectDropPreset: (presetId: string) => void;
  onTriggerCloudDescent: () => void;
  onOpenAudioPicker: () => void;
  onOpenBackdropPicker: () => void;
  onDropAudioFiles: (files: FileList | null) => void;
  onDropBackdropFiles: (files: FileList | null) => void;
  onToggleSkyCards: () => void;
  onTogglePixelTypography: () => void;
  onToggleSound: () => void;
  onDownloadPng: () => void;
  onDownloadOfflineHtml: () => void;
  onOpenMenu: (container?: SpatialContainerId | null) => void;
  worldMap?: WorldMapId;
  onSelectWorldMap?: (map: WorldMapId) => void;
  onOpenRug?: () => void;
  onOpenSolitaire?: () => void;
  playSfx: (kind: 'tick' | 'pop' | 'open' | 'back' | 'whoosh') => void;
}

export const BlackSpaceChamber: React.FC<BlackSpaceChamberProps> = ({
  open,
  focus,
  layoutMode,
  light,
  paperSkyStyle,
  physicsProfile,
  physicsTuning = DEFAULT_PHYSICS_TUNING,
  visualFilter,
  cardChoreography,
  dreamSightActive,
  activeDropZone,
  skyCardsVisible,
  pixelTypography,
  soundEnabled,
  backdropSnap,
  trackInfo,
  activeSources,
  localMicOn,
  ensembleSnap,
  callState,
  onSelectFocus,
  onSelectLayoutMode,
  onClose,
  onViewportRectChange,
  onSeamDraggingChange,
  onSelectPaperSkyStyle,
  onSelectPhysicsProfile,
  onPatchPhysicsTuning,
  onResetPhysicsTuning,
  onSelectVisualFilter,
  onPatchVisualFilter,
  onResetVisualTone,
  onPatchCardChoreography,
  onToggleDreamSight,
  onSelectDropPreset,
  onTriggerCloudDescent,
  onOpenAudioPicker,
  onOpenBackdropPicker,
  onDropAudioFiles,
  onDropBackdropFiles,
  onToggleSkyCards,
  onTogglePixelTypography,
  onToggleSound,
  onDownloadPng,
  onDownloadOfflineHtml,
  onOpenMenu,
  worldMap = 'virginia',
  onSelectWorldMap,
  onOpenRug,
  onOpenSolitaire,
  playSfx,
}) => {
  const stageBodyRef = useRef<HTMLDivElement | null>(null);
  const viewportSlotRef = useRef<HTMLDivElement | null>(null);

  const [splitX, setSplitX] = useState(0.54);
  const [splitY, setSplitY] = useState(0.64);
  const [dragAxis, setDragAxis] = useState<'x' | 'y' | null>(null);
  const [companionOverride, setCompanionOverride] = useState<ChamberFocusId | null>(null);
  const [dragBackdropOver, setDragBackdropOver] = useState(false);
  const [dragAudioOver, setDragAudioOver] = useState(false);

  const companion: ChamberFocusId =
    companionOverride && companionOverride !== focus
      ? companionOverride
      : DEFAULT_COMPANION[focus];

  // Report exact live viewport aperture bounding box so PaperSkyStage frames the persistent WebGL canvas cleanly
  const reportSlotRect = useCallback(() => {
    if (!open || !viewportSlotRef.current) {
      onViewportRectChange(null);
      return;
    }
    const r = viewportSlotRef.current.getBoundingClientRect();
    if (r.width > 40 && r.height > 40) {
      onViewportRectChange({
        left: Math.round(r.left),
        top: Math.round(r.top),
        width: Math.round(r.width),
        height: Math.round(r.height),
      });
    }
  }, [open, onViewportRectChange]);

  useEffect(() => {
    if (!open) {
      onViewportRectChange(null);
      return;
    }
    reportSlotRect();
    const el = viewportSlotRef.current;
    const ro = el ? new ResizeObserver(() => reportSlotRect()) : null;
    if (el && ro) ro.observe(el);
    window.addEventListener('resize', reportSlotRect);
    const raf = requestAnimationFrame(reportSlotRect);
    return () => {
      cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', reportSlotRect);
    };
  }, [open, splitX, splitY, layoutMode, reportSlotRect, onViewportRectChange]);

  // Draggable black-space gutter pointer handlers
  const handleSeamPointerDown = (axis: 'x' | 'y', e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragAxis(axis);
    onSeamDraggingChange?.(true);
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
  };

  const handleSeamPointerMove = (axis: 'x' | 'y', e: React.PointerEvent<HTMLDivElement>) => {
    if (dragAxis !== axis || !stageBodyRef.current) return;
    const bounds = stageBodyRef.current.getBoundingClientRect();
    if (axis === 'x') {
      const ratio = (e.clientX - bounds.left) / Math.max(1, bounds.width);
      setSplitX(Math.max(0.36, Math.min(0.66, ratio)));
    } else {
      const ratio = (e.clientY - bounds.top) / Math.max(1, bounds.height);
      setSplitY(Math.max(0.46, Math.min(0.78, ratio)));
    }
  };

  const handleSeamPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragAxis) return;
    setDragAxis(null);
    onSeamDraggingChange?.(false);
    if ((e.currentTarget as HTMLDivElement).hasPointerCapture(e.pointerId)) {
      (e.currentTarget as HTMLDivElement).releasePointerCapture(e.pointerId);
    }
  };

  if (!open) return null;

  const activeFilterMeta = getScreenFilterMeta(visualFilter.style);
  const activeEngineMeta = getPaperSkyStyleMeta(paperSkyStyle);
  const activePhysicsMeta = getPhysicsProfile(physicsProfile);
  const exposureLabel = `${visualFilter.exposure >= 0 ? '+' : ''}${visualFilter.exposure.toFixed(1)} EV`;
  const cellPx = densityToCellPx(visualFilter.density);

  const promoteCompanion = () => {
    playSfx('pop');
    const prevPrimary = focus;
    setCompanionOverride(prevPrimary);
    onSelectFocus(companion);
  };

  const switchFocus = (next: ChamberFocusId) => {
    playSfx('tick');
    setCompanionOverride(null);
    onSelectFocus(next);
  };

  const segBtn = (active: boolean): React.CSSProperties =>
    active
      ? {
          backgroundColor: light.accentHex,
          color: light.accentInk,
          borderColor: light.accentHex,
        }
      : {
          backgroundColor: 'rgba(255, 255, 255, 0.04)',
          color: 'rgba(245, 243, 236, 0.84)',
          borderColor: 'rgba(255, 255, 255, 0.14)',
        };

  const renderStudioWindow = (id: ChamberFocusId, tier: 'primary' | 'flank') => {
    const isFlank = tier === 'flank';
    const perspectiveTilt =
      layoutMode === 'perspective' && isFlank ? 'floor' : 'none';

    switch (id) {
      case 'filter-studio': {
        const isAscii = visualFilter.style === 'ascii';
        const isRaw = visualFilter.style === 'natural';
        return (
          <ApertureWindow
            rank="3"
            suit="♠"
            title={activeFilterMeta.title}
            subtitle={activeFilterMeta.summary}
            tier={tier}
            perspectiveTilt={perspectiveTilt}
            light={light}
            onPromote={isFlank ? promoteCompanion : undefined}
            headerRight={
              !isFlank && (
                <button
                  type="button"
                  onClick={() => {
                    playSfx('back');
                    onResetVisualTone();
                  }}
                  className="px-2.5 py-1 rounded-[4px] border border-white/16 bg-white/[0.04] hover:bg-white/[0.12] text-[11px] font-medium text-white/80 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  Reset Tone
                </button>
              )
            }
          >
            <div className="flex flex-col gap-5">
              {/* Layer 2: 10 Detached Color Palettes */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-white/55">
                    Layer 2 · Detached Color Palette
                  </span>
                  <span className="font-mono text-[11px] text-white/70">
                    {getColorPaletteMeta(visualFilter.palette).label}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                  {COLOR_PALETTES.map((pal) => {
                    const active = visualFilter.palette === pal.id;
                    return (
                      <button
                        key={pal.id}
                        type="button"
                        onClick={() => {
                          playSfx('pop');
                          onPatchVisualFilter({ palette: pal.id });
                        }}
                        style={segBtn(active)}
                        className="flex items-center gap-1.5 px-2 py-1.5 rounded-[4px] border text-left text-[11px] font-medium cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-0.5 shrink-0">
                          {pal.threads.slice(0, 3).map((hex, idx) => (
                            <span
                              key={idx}
                              className="w-1.5 h-3 rounded-[1px]"
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </span>
                        <span className="truncate">{pal.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Layer 3: Active Optical Lens Switcher Bar */}
              <div className="flex flex-col gap-2 pt-3 border-t border-white/[0.08]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-white/55">
                    Layer 3 · Active Optical Lens
                  </span>
                  <span className="font-mono text-[11px] text-white/65">
                    {activeFilterMeta.shortLabel}
                  </span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {SCREEN_FILTER_META.map((fm) => (
                    <button
                      key={fm.id}
                      type="button"
                      onClick={() => {
                        playSfx('pop');
                        onSelectVisualFilter(fm.id);
                      }}
                      style={segBtn(visualFilter.style === fm.id)}
                      className="py-2 px-1.5 rounded-[4px] border font-mono text-[11px] font-semibold tracking-[0.06em] uppercase whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {fm.shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* ASCII Look Presets — Instant Visual Clarity when in ASCII */}
              {isAscii && (
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-white/55">
                      ASCII Look Presets
                    </span>
                    <span className="text-[11px] text-white/45">
                      One-click starting points
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {ASCII_LOOK_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          playSfx('open');
                          onPatchVisualFilter(preset.patch);
                        }}
                        className="group flex items-center gap-3 p-2.5 rounded-[5px] border border-white/14 bg-white/[0.03] hover:bg-white/[0.08] hover:border-white/30 text-left cursor-pointer transition-colors"
                      >
                        <span
                          className="w-8 h-8 rounded-[4px] border border-white/20 shrink-0"
                          style={{ background: preset.swatch }}
                        />
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-semibold text-[#faf8f2] truncate">
                            {preset.label}
                          </div>
                          <div className="text-[11px] text-white/55 truncate">
                            {preset.caption}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* ASCII Glyph Ramp & Custom Characters */}
              {isAscii && (
                <div className="flex flex-col gap-3 pt-3 border-t border-white/[0.08]">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-white/55">
                      Character Ramp
                    </span>
                    <span className="text-[11px] text-white/45">
                      Darkest shadows to brightest sky
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {ASCII_GLYPH_SETS.map((gs) => {
                      const active =
                        visualFilter.glyphSet === gs.id && !visualFilter.customGlyphs.trim();
                      return (
                        <button
                          key={gs.id}
                          type="button"
                          onClick={() => {
                            playSfx('tick');
                            onPatchVisualFilter({ glyphSet: gs.id, customGlyphs: '' });
                          }}
                          style={segBtn(active)}
                          className="p-2 rounded-[4px] border text-left cursor-pointer transition-colors"
                        >
                          <div className="text-[11.5px] font-semibold leading-tight">
                            {gs.label}
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] opacity-75 truncate">
                            {gs.chars.trim()}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="chamber-custom-glyphs"
                        className="text-[12px] font-medium text-white/80"
                      >
                        Custom Characters
                      </label>
                      {visualFilter.customGlyphs.trim().length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            playSfx('tick');
                            onPatchVisualFilter({ customGlyphs: '' });
                          }}
                          className="text-[11px] text-white/60 hover:text-white underline cursor-pointer"
                        >
                          Clear Custom
                        </button>
                      )}
                    </div>
                    <input
                      id="chamber-custom-glyphs"
                      type="text"
                      value={visualFilter.customGlyphs}
                      onChange={(e) => onPatchVisualFilter({ customGlyphs: e.target.value })}
                      placeholder="Type any symbols (e.g. .:-=+*#%@ or ♠♥♣♦)"
                      className="w-full px-3 py-2 rounded-[4px] border border-white/18 bg-black/45 text-[12.5px] font-mono text-[#faf8f2] placeholder:text-white/35 focus:outline-none focus:border-white/55"
                    />
                  </div>
                </div>
              )}

              {/* Grid / Kernel Scale + Color Tint */}
              <div className="flex flex-col gap-4 pt-3 border-t border-white/[0.08]">
                {!isRaw && (
                  <ChamberSlider
                    label={activeFilterMeta.densityLabel}
                    hint={isAscii ? 'Smaller px = sharper detail' : 'Cell or stroke resolution'}
                    valueLabel={isAscii ? `${cellPx} px` : `${Math.round(visualFilter.density * 100)}%`}
                    min={0.12}
                    max={1}
                    step={0.02}
                    value={visualFilter.density}
                    onChange={(v) => onPatchVisualFilter({ density: v })}
                  />
                )}

                <div className="flex flex-col gap-2">
                  <span className="text-[12px] font-medium text-white/85">Color Tint</span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {TINT_SWATCHES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          playSfx('tick');
                          onPatchVisualFilter({ colorTint: t.id });
                        }}
                        style={segBtn(visualFilter.colorTint === t.id)}
                        className="flex items-center gap-2 px-2.5 py-2 rounded-[4px] border text-[11.5px] font-medium whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <span
                          className="w-3 h-3 rounded-[2px] border border-black/30 shrink-0"
                          style={{ background: t.swatch }}
                        />
                        <span className="truncate">{t.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Luminous Blend & Sky Bleed */}
              <div className="flex flex-col gap-4 pt-3 border-t border-white/[0.08]">
                {!isRaw && (
                  <ChamberSlider
                    label={isAscii ? 'Sky Under Glyphs' : 'Original Sky Blend'}
                    hint="Lets live 3D sky show beneath texture"
                    valueLabel={`${Math.round(visualFilter.underImage * 100)}%`}
                    min={0}
                    max={0.6}
                    step={0.02}
                    value={visualFilter.underImage}
                    onChange={(v) => onPatchVisualFilter({ underImage: v })}
                  />
                )}
                <ChamberSlider
                  label="Glow Intensity"
                  hint="Radiant bloom on bright characters & cards"
                  valueLabel={`${Math.round(visualFilter.glow * 100)}%`}
                  min={0}
                  max={1}
                  step={0.02}
                  value={visualFilter.glow}
                  onChange={(v) => onPatchVisualFilter({ glow: v })}
                />
                <ChamberSlider
                  label="Glow Threshold"
                  hint="Brightness where bloom begins"
                  valueLabel={`${Math.round(visualFilter.glowThreshold * 100)}%`}
                  min={0.3}
                  max={0.95}
                  step={0.02}
                  value={visualFilter.glowThreshold}
                  onChange={(v) => onPatchVisualFilter({ glowThreshold: v })}
                />
              </div>

              {isRaw && (
                <div className="p-3 rounded-[5px] border border-white/12 bg-white/[0.03] text-[12px] text-white/70 leading-relaxed">
                  Select <strong className="text-white">ASCII</strong>,{' '}
                  <strong className="text-white">OIL</strong>,{' '}
                  <strong className="text-white">DOTS</strong>,{' '}
                  <strong className="text-white">GRAIN</strong>, or{' '}
                  <strong className="text-white">SCAN</strong> above to reveal its dedicated
                  texture controls, or tune exposure and contrast in the Tone &amp; Motion aperture.
                </div>
              )}
            </div>
          </ApertureWindow>
        );
      }

      case 'tone-motion':
        return (
          <ApertureWindow
            rank="4"
            suit="♠"
            title="Tone, Clarity & Motion"
            subtitle="Shapes scene contrast before glyphs and filters sample brightness."
            tier={tier}
            perspectiveTilt={perspectiveTilt}
            light={light}
            onPromote={isFlank ? promoteCompanion : undefined}
            headerRight={
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playSfx('tick');
                    onPatchVisualFilter({ invert: !visualFilter.invert });
                  }}
                  style={segBtn(visualFilter.invert)}
                  className="px-2.5 py-1 rounded-[4px] border text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors"
                >
                  Invert {visualFilter.invert ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSfx('back');
                    onResetVisualTone();
                  }}
                  className="px-2.5 py-1 rounded-[4px] border border-white/16 bg-white/[0.04] hover:bg-white/[0.12] text-[11px] font-medium text-white/80 whitespace-nowrap cursor-pointer transition-colors"
                >
                  Reset
                </button>
              </div>
            }
          >
            <div
              className={`grid gap-4 ${
                isFlank ? 'grid-cols-1 xl:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3.5">
                <ChamberSlider
                  label="Exposure"
                  valueLabel={exposureLabel}
                  min={-3}
                  max={3}
                  step={0.1}
                  value={visualFilter.exposure}
                  onChange={(v) => onPatchVisualFilter({ exposure: v })}
                />
                <ChamberSlider
                  label="Contrast"
                  valueLabel={`${Math.round(visualFilter.contrast * 100)}%`}
                  min={0.5}
                  max={3.0}
                  step={0.05}
                  value={visualFilter.contrast}
                  onChange={(v) => onPatchVisualFilter({ contrast: v })}
                />
                <ChamberSlider
                  label="Midtones"
                  valueLabel={visualFilter.gamma.toFixed(2)}
                  min={0.3}
                  max={3.0}
                  step={0.05}
                  value={visualFilter.gamma}
                  onChange={(v) => onPatchVisualFilter({ gamma: v })}
                />
                <ChamberSlider
                  label="Edge Detail"
                  valueLabel={`${Math.round(visualFilter.detail * 100)}%`}
                  min={0}
                  max={3.0}
                  step={0.05}
                  value={visualFilter.detail}
                  onChange={(v) => onPatchVisualFilter({ detail: v })}
                />
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-white/55">
                  Live Motion FX
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {MOTION_FX_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        playSfx('tick');
                        onPatchVisualFilter({
                          motion: m.id,
                          shimmer: m.id === 'shimmer' || m.id === 'pulse',
                        });
                      }}
                      style={segBtn(visualFilter.motion === m.id)}
                      className="py-2 px-1 rounded-[4px] border font-mono text-[10.5px] font-semibold uppercase whitespace-nowrap cursor-pointer transition-colors"
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                <p className="text-[11.5px] text-white/55">
                  {MOTION_DESCRIPTIONS[visualFilter.motion]}
                </p>
              </div>
            </div>
          </ApertureWindow>
        );

      case 'engines-gallery':
        return (
          <ApertureWindow
            rank="2"
            suit="♠"
            title="Layer 1 · Visual Engines & World Maps"
            subtitle={`Surface: ${activeEngineMeta.label} · Color Palettes are now independent in Filter & Optics`}
            tier={tier}
            perspectiveTilt={perspectiveTilt}
            light={light}
            onPromote={isFlank ? promoteCompanion : undefined}
            headerRight={
              !isFlank && (
                <button
                  type="button"
                  onClick={() => switchFocus('backdrop-studio')}
                  className="px-2.5 py-1 rounded-[4px] border border-white/18 bg-white/[0.05] hover:bg-white/[0.14] text-[11px] font-medium text-white/90 whitespace-nowrap cursor-pointer transition-colors"
                >
                  Backdrop Studio
                </button>
              )
            }
          >
            <div className="flex flex-col gap-5">
              {/* 8 Structural Surface Engines */}
              <div className="flex flex-col gap-2">
                <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-white/55">
                  8 Structural Visual Engines
                </span>
                <div
                  className={`grid gap-2 ${
                    isFlank ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-4'
                  }`}
                >
                  {STRUCTURAL_ENGINES.map((eng) => {
                    const isSelected = paperSkyStyle === eng.id;
                    return (
                      <button
                        key={eng.id}
                        type="button"
                        onClick={() => {
                          playSfx('pop');
                          onSelectPaperSkyStyle(eng.id);
                        }}
                        style={
                          isSelected
                            ? {
                                borderColor: light.rimHex,
                                backgroundColor: 'rgba(255, 255, 255, 0.12)',
                              }
                            : undefined
                        }
                        className="group flex flex-col gap-1.5 p-2.5 rounded-[5px] border border-white/12 bg-white/[0.03] hover:bg-white/[0.08] text-left cursor-pointer transition-colors"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="w-5 h-3 rounded-[2px] border border-white/25 shrink-0"
                            style={{ backgroundColor: eng.swatch }}
                          />
                          <span className="font-mono text-[9.5px] text-white/50 capitalize">
                            {eng.rugMedallion}
                          </span>
                        </div>
                        <div className="text-[12.5px] font-semibold text-[#faf8f2] truncate">
                          {eng.label}
                        </div>
                        {!isFlank && (
                          <div className="text-[10.5px] text-white/55 line-clamp-2 leading-snug">
                            {eng.note}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4 Selectable Destination World Maps */}
              {onSelectWorldMap && (
                <div className="flex flex-col gap-2 pt-3 border-t border-white/[0.08]">
                  <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-white/55">
                    Destination Room Map (ONAROOM)
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {WORLD_MAPS.map((m) => {
                      const activeMap = worldMap === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            playSfx('pop');
                            onSelectWorldMap(m.id);
                          }}
                          style={segBtn(activeMap)}
                          className="p-2.5 rounded-[5px] border text-left cursor-pointer transition-colors"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-[12.5px] font-semibold">{m.name}</span>
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/25 shrink-0"
                              style={{ backgroundColor: m.accentHex }}
                            />
                          </div>
                          <div className="mt-0.5 text-[10.5px] opacity-75 truncate">{m.subtitle}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Legacy 5 Retro Hardware Shaders (preserved for quick switching) */}
              {!isFlank && (
                <div className="flex flex-col gap-2 pt-3 border-t border-white/[0.08]">
                  <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-white/48">
                    Classic Combined Hardware Presets
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {PAPER_SKY_STYLES.filter(
                      (st) => !STRUCTURAL_ENGINES.some((se) => se.id === st.id),
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          playSfx('pop');
                          onSelectPaperSkyStyle(st.id);
                        }}
                        style={segBtn(paperSkyStyle === st.id)}
                        className="px-2 py-1.5 rounded-[4px] border text-[11px] font-medium truncate cursor-pointer transition-colors"
                      >
                        {st.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ApertureWindow>
        );

      case 'backdrop-studio':
        return (
          <ApertureWindow
            rank="6"
            suit="♠"
            title="Custom Backdrop Studio"
            subtitle="Replace the sky dome with photos, 360° panoramas, or 3D Gaussian splats."
            tier={tier}
            perspectiveTilt={perspectiveTilt}
            light={light}
            onPromote={isFlank ? promoteCompanion : undefined}
          >
            <div
              className="flex flex-col gap-4"
              onDragOver={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragBackdropOver(true);
              }}
              onDragLeave={() => setDragBackdropOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDragBackdropOver(false);
                onDropBackdropFiles(e.dataTransfer.files);
              }}
            >
              <button
                type="button"
                onClick={onOpenBackdropPicker}
                style={
                  dragBackdropOver
                    ? { borderColor: light.rimHex, backgroundColor: 'rgba(255,255,255,0.10)' }
                    : undefined
                }
                className="w-full py-6 px-4 rounded-[5px] border border-dashed border-white/26 bg-white/[0.03] hover:bg-white/[0.07] flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition-colors"
              >
                <Upload className="w-5 h-5 text-white/80" />
                <span className="text-[13px] font-semibold text-[#faf8f2]">
                  {backdropSnap.loading
                    ? 'Loading backdrop...'
                    : backdropSnap.active && backdropSnap.fileName
                      ? backdropSnap.fileName
                      : 'Drop or Choose Backdrop Media'}
                </span>
                <span className="font-mono text-[10.5px] text-white/50">
                  PNG · JPG · 360° Panorama · .SPLAT · .PLY
                </span>
              </button>

              {backdropSnap.active && (
                <div className="flex flex-col gap-4 pt-2 border-t border-white/[0.08]">
                  {backdropSnap.sourceKind === 'image' && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          playSfx('tick');
                          sharedCustomBackdropHub.setProjection('photo-360');
                        }}
                        style={segBtn(backdropSnap.projection === 'photo-360')}
                        className="py-2 px-3 rounded-[4px] border text-[12px] font-medium cursor-pointer"
                      >
                        360° Dome Projection
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playSfx('tick');
                          sharedCustomBackdropHub.setProjection('photo-parallax');
                        }}
                        style={segBtn(backdropSnap.projection === 'photo-parallax')}
                        className="py-2 px-3 rounded-[4px] border text-[12px] font-medium cursor-pointer"
                      >
                        2.5D Depth Parallax
                      </button>
                    </div>
                  )}

                  <ChamberSlider
                    label="Engine Stylize Blend"
                    hint="How strongly the active Visual Engine grades your photo"
                    valueLabel={`${Math.round(backdropSnap.stylizeAmount * 100)}%`}
                    min={0}
                    max={1}
                    step={0.05}
                    value={backdropSnap.stylizeAmount}
                    onChange={(v) => sharedCustomBackdropHub.setStylizeAmount(v)}
                  />

                  <button
                    type="button"
                    onClick={() => {
                      playSfx('back');
                      sharedCustomBackdropHub.clear();
                    }}
                    className="self-start px-3 py-1.5 rounded-[4px] border border-white/20 bg-white/[0.05] hover:bg-white/[0.12] text-[12px] font-medium text-white/85 flex items-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore Procedural Sky</span>
                  </button>
                </div>
              )}
            </div>
          </ApertureWindow>
        );

      case 'flight-physics':
        return (
          <ApertureWindow
            rank="K"
            suit="♥"
            title="Flight Physics & Drop Sites"
            subtitle={`Active: ${activePhysicsMeta.label} · ${activeDropZone.presetName}`}
            tier={tier}
            perspectiveTilt={perspectiveTilt}
            light={light}
            onPromote={isFlank ? promoteCompanion : undefined}
            headerRight={
              <button
                type="button"
                onClick={() => {
                  playSfx('open');
                  onClose();
                  onTriggerCloudDescent();
                }}
                style={{
                  backgroundColor: light.accentHex,
                  color: light.accentInk,
                }}
                className="px-2.5 py-1 rounded-[4px] text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <ArrowDown className="w-3.5 h-3.5" />
                <span>Drop to Site</span>
              </button>
            }
          >
            <div className="flex flex-col gap-5">
              <div className={`grid gap-2 ${isFlank ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'}`}>
                {PHYSICS_PROFILES.map((prof) => {
                  const selected = physicsProfile === prof.id;
                  return (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() => {
                        playSfx('pop');
                        onSelectPhysicsProfile(prof.id);
                      }}
                      style={
                        selected
                          ? {
                              borderColor: light.rimHex,
                              backgroundColor: 'rgba(255, 255, 255, 0.11)',
                            }
                          : undefined
                      }
                      className="flex flex-col gap-1.5 p-3 rounded-[5px] border border-white/14 bg-white/[0.03] hover:bg-white/[0.07] text-left cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-[#faf8f2]">
                          {prof.label}
                        </span>
                        <span className="font-mono text-[10px] text-white/60 tabular-nums">
                          {prof.maxJumps}× Jump
                        </span>
                      </div>
                      {!isFlank && (
                        <>
                          <div className="font-mono text-[10px] text-white/70 truncate">
                            {prof.solverTitle}
                          </div>
                          <p className="text-[11px] text-white/58 leading-snug">{prof.feelNote}</p>
                        </>
                      )}
                    </button>
                  );
                })}
              </div>

              {!isFlank && (
                <div className="flex flex-col gap-3 pt-3 border-t border-white/[0.08]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium tracking-[0.06em] uppercase text-white/60">
                        Active Solver · {activePhysicsMeta.solverTitle}
                      </div>
                      <div className="font-mono text-[10.5px] text-white/82 mt-0.5 truncate">
                        {activePhysicsMeta.solverEquation}
                      </div>
                    </div>
                    {onResetPhysicsTuning && (
                      <button
                        type="button"
                        onClick={() => {
                          playSfx('back');
                          onResetPhysicsTuning();
                        }}
                        className="px-2 py-1 rounded-[4px] border border-white/18 bg-white/[0.04] hover:bg-white/[0.12] font-mono text-[10px] uppercase text-white/80 whitespace-nowrap cursor-pointer shrink-0"
                      >
                        Reset 1.0×
                      </button>
                    )}
                  </div>

                  {onPatchPhysicsTuning && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <ChamberSlider
                        label="Gravity Scale"
                        valueLabel={`${physicsTuning.gravityScale.toFixed(2)}×`}
                        min={0.45}
                        max={1.85}
                        step={0.05}
                        value={physicsTuning.gravityScale}
                        onChange={(v) => onPatchPhysicsTuning({ gravityScale: v })}
                      />
                      <ChamberSlider
                        label="Lift / Buoyancy"
                        valueLabel={`${physicsTuning.liftOrBuoyancy.toFixed(2)}×`}
                        min={0.5}
                        max={1.8}
                        step={0.05}
                        value={physicsTuning.liftOrBuoyancy}
                        onChange={(v) => onPatchPhysicsTuning({ liftOrBuoyancy: v })}
                      />
                      <ChamberSlider
                        label="Edge Grip / Drag"
                        valueLabel={`${physicsTuning.dragOrGrip.toFixed(2)}×`}
                        min={0.5}
                        max={1.8}
                        step={0.05}
                        value={physicsTuning.dragOrGrip}
                        onChange={(v) => onPatchPhysicsTuning({ dragOrGrip: v })}
                      />
                      <ChamberSlider
                        label="Wind Coupling"
                        valueLabel={`${Math.round(physicsTuning.windCoupling * 100)}%`}
                        min={0}
                        max={1.5}
                        step={0.05}
                        value={physicsTuning.windCoupling}
                        onChange={(v) => onPatchPhysicsTuning({ windCoupling: v })}
                      />
                    </div>
                  )}
                </div>
              )}

              {!isFlank && (
                <div className="flex flex-col gap-2 pt-3 border-t border-white/[0.08]">
                  <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-white/55">
                    Virginia Sylva Landing Grounds
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {SPACE_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          playSfx('pop');
                          onSelectDropPreset(preset.id);
                        }}
                        style={segBtn(activeDropZone.presetId === preset.id)}
                        className="px-3 py-2 rounded-[4px] border text-[12px] font-medium text-left truncate cursor-pointer transition-colors"
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ApertureWindow>
        );

      case 'sky-choreography':
        return (
          <ApertureWindow
            rank="3"
            suit="♥"
            title="Angelic Card Choreography"
            subtitle="Controls how 3D sky cards catch your fall, bank nearby, and orbit your slipstream."
            tier={tier}
            perspectiveTilt={perspectiveTilt}
            light={light}
            onPromote={isFlank ? promoteCompanion : undefined}
            headerRight={
              <button
                type="button"
                onClick={() => {
                  playSfx('pop');
                  onToggleDreamSight();
                }}
                style={segBtn(dreamSightActive)}
                className="px-2.5 py-1 rounded-[4px] border text-[11px] font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Dream Sight</span>
              </button>
            }
          >
            <div
              className={`grid gap-4 ${
                isFlank ? 'grid-cols-1 md:grid-cols-3 items-center' : 'grid-cols-1'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  playSfx('pop');
                  onPatchCardChoreography({
                    catchCardsEnabled: !cardChoreography.catchCardsEnabled,
                  });
                }}
                style={segBtn(cardChoreography.catchCardsEnabled)}
                className="px-3.5 py-2.5 rounded-[5px] border flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
              >
                <div>
                  <div className="text-[12.5px] font-semibold">Dynamic Catch-Cards</div>
                  <div className="text-[11px] opacity-75">
                    Sky cards peel out to meet you (Shift dives past)
                  </div>
                </div>
                <span className="font-mono text-[11px] font-bold uppercase shrink-0">
                  {cardChoreography.catchCardsEnabled ? 'ON' : 'OFF'}
                </span>
              </button>

              <ChamberSlider
                label="Proximity Wake"
                hint="Nearby cards lift & bank"
                valueLabel={`${Math.round(cardChoreography.proximityWake * 100)}%`}
                min={0}
                max={1}
                step={0.05}
                value={cardChoreography.proximityWake}
                onChange={(v) => onPatchCardChoreography({ proximityWake: v })}
              />

              <ChamberSlider
                label="Slipstream Orbit"
                hint="Sky vortex follows glide"
                valueLabel={`${Math.round(cardChoreography.slipstreamOrbit * 100)}%`}
                min={0}
                max={1}
                step={0.05}
                value={cardChoreography.slipstreamOrbit}
                onChange={(v) => onPatchCardChoreography({ slipstreamOrbit: v })}
              />
            </div>
          </ApertureWindow>
        );

      case 'horizon-audio':
        return (
          <ApertureWindow
            rank="Q"
            suit="♣"
            title="Horizon Audio & Ensemble"
            subtitle="Soundtrack deck, voice color synthesis, and procedural sky instruments."
            tier={tier}
            perspectiveTilt={perspectiveTilt}
            light={light}
            onPromote={isFlank ? promoteCompanion : undefined}
          >
            <div className="flex flex-col gap-5">
              {/* Audio Track Deck */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragAudioOver(true);
                }}
                onDragLeave={() => setDragAudioOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setDragAudioOver(false);
                  onDropAudioFiles(e.dataTransfer.files);
                }}
                className={`p-3.5 rounded-[5px] border ${
                  dragAudioOver ? 'border-white/60 bg-white/[0.08]' : 'border-white/14 bg-white/[0.03]'
                } flex flex-col gap-3`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold text-[#faf8f2] truncate">
                      {trackInfo.name || 'Ambient Sky Soundtrack'}
                    </div>
                    <div className="text-[11px] text-white/52">
                      {activeSources.filter((s) => s.active).length} active audio streams ·{' '}
                      {callState.mode === 'room' ? `Room #${callState.roomId}` : 'Solo flight'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('tick');
                        sharedHorizonAudioHub.toggleTrackPlayback();
                      }}
                      disabled={!trackInfo.hasTrack}
                      style={segBtn(trackInfo.playing)}
                      className="px-3 py-1.5 rounded-[4px] border text-[11.5px] font-medium flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
                    >
                      {trackInfo.playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{trackInfo.playing ? 'Pause' : 'Play'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenAudioPicker}
                      className="px-3 py-1.5 rounded-[4px] border border-white/18 bg-white/[0.05] hover:bg-white/[0.12] text-[11.5px] font-medium text-white/90 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Music className="w-3.5 h-3.5" />
                      <span>Load Audio</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Procedural Ensemble */}
              <div className="flex flex-col gap-2.5 pt-2 border-t border-white/[0.08]">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-white/55">
                      Sanctuary Cloud Ensemble
                    </span>
                    <div className="text-[12px] text-white/80 tabular-nums">
                      {ensembleSnap.activeInstrumentCount} sanctuary instruments active
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('pop');
                        sharedInstrumentAudio.toggleEnabled();
                      }}
                      style={segBtn(ensembleSnap.enabled)}
                      className="px-3 py-1.5 rounded-[4px] border text-[11.5px] font-semibold cursor-pointer"
                    >
                      {ensembleSnap.enabled ? 'Cloud Drift On' : 'Enable Cloud Drift'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('open');
                        onClose();
                        onOpenMenu('botanicals');
                      }}
                      className="px-2.5 py-1.5 rounded-[4px] border border-white/18 bg-white/[0.04] hover:bg-white/[0.12] text-[11px] text-white/85 cursor-pointer"
                    >
                      Flora &amp; Sound
                    </button>
                  </div>
                </div>
              </div>

              {/* Mic & Voice Color */}
              <div className="flex flex-col gap-2.5 pt-2 border-t border-white/[0.08]">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-white/55">
                    Horizon Ring &amp; Microphone Color
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('pop');
                      void sharedHorizonAudioHub.toggleStandaloneMicMonitor();
                    }}
                    style={segBtn(localMicOn)}
                    className="px-2.5 py-1 rounded-[4px] border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer"
                  >
                    {localMicOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
                    <span>{localMicOn ? 'Mic Active' : 'Enable Mic'}</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {VOICE_COLOR_PRESETS.map((preset) => (
                    <button
                      key={preset.hex}
                      type="button"
                      onClick={() => {
                        playSfx('tick');
                        sharedHorizonAudioHub.setTrackColor(preset.hex);
                        sharedHorizonAudioHub.setAmbientColor(preset.hex);
                        sharedHorizonAudioHub.setLocalVoiceColor(preset.hex);
                      }}
                      style={segBtn(trackInfo.colorHex === preset.hex)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-[4px] border text-[11px] cursor-pointer transition-colors"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/30"
                        style={{ backgroundColor: preset.hex }}
                      />
                      <span>{preset.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </ApertureWindow>
        );

      case 'studio-stage':
        return (
          <ApertureWindow
            rank="J"
            suit="♦"
            title="Studio, Deck & Export"
            subtitle="Interface typography, sound feedback, and archival exports."
            tier={tier}
            perspectiveTilt={perspectiveTilt}
            light={light}
            onPromote={isFlank ? promoteCompanion : undefined}
          >
            <div className="flex flex-col gap-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playSfx('tick');
                    onTogglePixelTypography();
                  }}
                  style={segBtn(pixelTypography)}
                  className="p-3 rounded-[5px] border flex items-center justify-between gap-2 text-[12px] font-medium cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Type className="w-4 h-4" />
                    <span>Pixel Type</span>
                  </span>
                  <span className="font-mono text-[10.5px]">{pixelTypography ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleSound}
                  style={segBtn(soundEnabled)}
                  className="p-3 rounded-[5px] border flex items-center justify-between gap-2 text-[12px] font-medium cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                    <span>UI Audio</span>
                  </span>
                  <span className="font-mono text-[10.5px]">{soundEnabled ? 'ON' : 'MUTED'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleSkyCards}
                  style={segBtn(skyCardsVisible)}
                  className="p-3 rounded-[5px] border flex items-center justify-between gap-2 text-[12px] font-medium cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4" />
                    <span>Flight Cards</span>
                  </span>
                  <span className="font-mono text-[10.5px]">{skyCardsVisible ? 'SHOWN' : 'HIDDEN'}</span>
                </button>
              </div>

              <div className="flex flex-col gap-2 pt-3 border-t border-white/[0.08]">
                <span className="text-[11px] font-medium tracking-[0.06em] uppercase text-white/55">
                  Export &amp; Full Perspective Archive
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onDownloadPng}
                    className="p-3 rounded-[5px] border border-white/16 bg-white/[0.04] hover:bg-white/[0.10] flex items-center justify-between text-[12.5px] font-medium text-[#faf8f2] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <ImageIcon className="w-4 h-4" />
                      <span>Save Postcard PNG</span>
                    </span>
                    <span className="font-mono text-[10.5px] text-white/55">PNG</span>
                  </button>

                  <button
                    type="button"
                    onClick={onDownloadOfflineHtml}
                    className="p-3 rounded-[5px] border border-white/16 bg-white/[0.04] hover:bg-white/[0.10] flex items-center justify-between text-[12.5px] font-medium text-[#faf8f2] cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Download className="w-4 h-4" />
                      <span>Offline Paper Sky</span>
                    </span>
                    <span className="font-mono text-[10.5px] text-white/55">HTML</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    playSfx('open');
                    onClose();
                    onOpenMenu(null);
                  }}
                  className="mt-1 w-full py-2.5 px-4 rounded-[5px] border border-white/22 bg-white/[0.07] hover:bg-white/[0.14] text-[12.5px] font-medium text-[#faf8f2] cursor-pointer transition-colors"
                >
                  Open 7-Panel Perspective Gallery (Virginia Sylva &amp; BIM)
                </button>
              </div>
            </div>
          </ApertureWindow>
        );
    }
  };

  return (
    <div
      style={{
        ['--aperture-rim' as string]: light.rimHex,
        ['--aperture-glow' as string]: light.primaryGlow,
        ['--aperture-glow-2' as string]: light.secondaryGlow,
        ['--aperture-accent' as string]: light.accentHex,
      }}
      className="fixed inset-0 z-40 sylva-chamber-stage flex flex-col p-3 sm:p-4 gap-3 text-[#f5f3ec] pointer-events-none"
    >
      {/* Ambient Deep Black-Space Turrell Atmospheric Halo */}
      <div
        aria-hidden="true"
        style={{
          background: `radial-gradient(48% 42% at 28% 36%, ${light.primaryGlow}, transparent 72%), radial-gradient(42% 48% at 76% 52%, ${light.secondaryGlow}, transparent 74%)`,
        }}
        className="pointer-events-none absolute inset-0 opacity-45"
      />

      {/* ── TIER-3 CEILING APERTURE: CONTEXTUAL NAVIGATION & FILTER STRIP ──── */}
      <header className="relative z-10 pointer-events-auto flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-[6px] border border-white/[0.12] bg-[#0a0c11]/92 backdrop-blur-md shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto sylva-no-scrollbar">
          {PILLAR_TABS.map((tab) => {
            const active = tab.groupIds.includes(focus);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchFocus(tab.id)}
                style={segBtn(active)}
                className="px-3 py-1.5 rounded-[4px] border text-[12px] font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <span className="font-mono text-[10.5px] opacity-80">
                  {tab.rank}
                  {tab.suit}
                </span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 ml-auto shrink-0">
          {/* Quick Optical Mode Pills inside Ceiling */}
          <div className="hidden xl:flex items-center gap-1 px-1.5 py-1 rounded-[4px] border border-white/10 bg-black/45">
            {SCREEN_FILTER_META.map((fm) => (
              <button
                key={fm.id}
                type="button"
                onClick={() => {
                  playSfx('pop');
                  onSelectVisualFilter(fm.id);
                  switchFocus('filter-studio');
                }}
                style={segBtn(visualFilter.style === fm.id)}
                className="px-2 py-0.5 rounded-[3px] border font-mono text-[10px] font-semibold uppercase whitespace-nowrap cursor-pointer transition-colors"
              >
                {fm.shortLabel}
              </button>
            ))}
          </div>

          {/* Chamber Perspective vs Flat Split Toggle */}
          <div className="hidden md:flex items-center gap-1 p-0.5 rounded-[4px] border border-white/12 bg-black/40">
            <button
              type="button"
              onClick={() => {
                playSfx('tick');
                onSelectLayoutMode('perspective');
              }}
              style={segBtn(layoutMode === 'perspective')}
              className="px-2 py-1 rounded-[3px] border text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors"
            >
              Chamber
            </button>
            <button
              type="button"
              onClick={() => {
                playSfx('tick');
                onSelectLayoutMode('split');
              }}
              style={segBtn(layoutMode === 'split')}
              className="px-2 py-1 rounded-[3px] border text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors"
            >
              Split
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              playSfx('open');
              onClose();
              onOpenMenu(null);
            }}
            className="px-3 py-1.5 rounded-[4px] border border-[#f3c978]/50 bg-[#f3c978]/12 hover:bg-[#f3c978] hover:text-[#050608] text-[12px] font-semibold text-[#f3c978] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            7-Panel UI
          </button>

          {onOpenRug && (
            <button
              type="button"
              onClick={() => {
                playSfx('open');
                onClose();
                onOpenRug();
              }}
              className="px-3 py-1.5 rounded-[4px] border border-white/18 bg-white/[0.06] hover:bg-white/[0.14] text-[12px] font-medium text-[#f5f3ec] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Rug Card
            </button>
          )}

          {onOpenSolitaire && (
            <button
              type="button"
              onClick={() => {
                playSfx('open');
                onClose();
                onOpenSolitaire();
              }}
              className="px-3 py-1.5 rounded-[4px] border border-white/25 bg-white/[0.12] hover:bg-white/[0.2] text-[12px] font-semibold text-[#f5f3ec] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              Make Room
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              playSfx('back');
              onClose();
            }}
            style={{
              backgroundColor: light.accentHex,
              color: light.accentInk,
            }}
            className="px-3.5 py-1.5 rounded-[4px] text-[12px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-opacity hover:opacity-90"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Return to Flight</span>
          </button>
        </div>
      </header>

      {/* ── MAIN BLACK-SPACE MULTI-WINDOW STAGE ────────────────────────────── */}
      <div
        ref={stageBodyRef}
        className="relative z-10 flex-1 min-h-0 flex flex-col lg:flex-row gap-0"
      >
        {/* LEFT COLUMN: LIVE 3D VIEWPORT APERTURE + HORIZONTAL BLACK-SPACE SEAM + FLANKING COMPANION */}
        <div
          style={{
            flexBasis: `${Math.round(splitX * 1000) / 10}%`,
          }}
          className="flex flex-col min-h-0 min-w-0 lg:shrink-0 h-[44%] lg:h-full"
        >
          {/* Live 3D WebGL Canvas Aperture Slot — measured via ResizeObserver so the persistent canvas aligns here */}
          <div
            ref={viewportSlotRef}
            style={{
              flexBasis: `${Math.round(splitY * 1000) / 10}%`,
            }}
            className="relative min-h-[160px] flex-1 lg:flex-none lg:shrink-0 rounded-[6px] pointer-events-none"
          />

          {/* Horizontal Black-Space Draggable Seam (Desktop) */}
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize live viewport and companion aperture"
            data-dragging={dragAxis === 'y'}
            onPointerDown={(e) => handleSeamPointerDown('y', e)}
            onPointerMove={(e) => handleSeamPointerMove('y', e)}
            onPointerUp={handleSeamPointerUp}
            onPointerCancel={handleSeamPointerUp}
            className="hidden lg:flex pointer-events-auto h-4 shrink-0 sylva-seam-handle sylva-seam-h"
          />

          {/* TIER-2 FLANKING FLOOR APERTURE (Desktop — click Focus to promote to Tier-1!) */}
          <div className="hidden lg:flex flex-1 min-h-0 pointer-events-auto">
            {renderStudioWindow(companion, 'flank')}
          </div>
        </div>

        {/* Vertical Black-Space Draggable Seam (Desktop) */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize live viewport and primary settings aperture"
          data-dragging={dragAxis === 'x'}
          onPointerDown={(e) => handleSeamPointerDown('x', e)}
          onPointerMove={(e) => handleSeamPointerMove('x', e)}
          onPointerUp={handleSeamPointerUp}
          onPointerCancel={handleSeamPointerUp}
          className="hidden lg:flex pointer-events-auto w-4 shrink-0 sylva-seam-handle sylva-seam-v"
        />

        {/* RIGHT COLUMN: TIER-1 PRIMARY FOCAL DECISION APERTURE */}
        <div className="flex-1 min-h-0 min-w-0 flex flex-col pt-3 lg:pt-0 pointer-events-auto">
          {renderStudioWindow(focus, 'primary')}
        </div>
      </div>
    </div>
  );
};
