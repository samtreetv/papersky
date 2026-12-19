// Game-Native Chromatic Stipple Mist Leaping Portal Menu
// Two-stage spatial interaction:
//   1. 'floor'   — Unboxed ceiling title, 100% open live center world, and a foreshortened
//                  gliding floor track of 6 solid matte art-cards (← / →, wheel, or click).
//   2. 'overlay' — Leaping forward (Enter / Space / ↑ / click active card) opens crisp solid
//                  matte Left & Right game cards at the outer margins around an unobstructed
//                  center viewport so every change transforms the live world in place.

import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  Eye,
  Package,
  Sparkles,
  X,
} from 'lucide-react';
import {
  PAPER_SKY_STYLES,
  PaperSkyVisualStyle,
  getPaperSkyStyleMeta,
} from '../engine/paperSky/CardAtlasShader';
import {
  PHYSICS_PROFILES,
  PhysicsProfileId,
} from '../engine/paperSky/physicsProfiles';
import {
  COLOR_PALETTES,
  WORLD_MAPS,
  WorldMapId,
} from '../engine/deckSystem';
import {
  SCREEN_FILTER_META,
  VisualFilterSettings,
  VisualFilterStyle,
  getScreenFilterMeta,
} from '../engine/visualFilters';
import type { ViewportProjectionMode } from '../engine/spatialGlyphEngine';
import type { SceneSimulationState } from '../engine/rendererTypes';
import {
  ADAPTIVE_MODES,
  FABRIC_TYPES,
  getAdaptiveModeMeta,
  getFabricTypeMeta,
  sharedAdaptiveStackHub,
} from '../engine/adaptiveStackGenome';
import {
  PASCAL_PRESETS,
  PascalCameraMode,
  PascalPresetId,
  PascalSceneDocument,
} from '../engine/pascal3d/pascalSchema';
import {
  CURATED_UI_TEMPLATES,
  CuratedUiTemplateId,
} from '../engine/psychophysicsStore';
import { formatSeasonLabel, formatTimeOfDay, WeatherMode } from '../data/virginiaTrees';
import type { SpatialContainerId } from './PerspectiveMenu';

type PortalId = 'engines' | 'optics' | 'genome' | 'world' | 'sky' | 'studio';
type PortalStage = 'floor' | 'overlay';

interface PortalDeckEntry {
  id: PortalId;
  title: string;
  tagline: string;
  accentDay: string;
  accentNight: string;
  deepContainer: SpatialContainerId;
  deepSub?: string;
}

const PORTAL_DECK: PortalDeckEntry[] = [
  {
    id: 'engines',
    title: 'Visual Style',
    tagline: 'Chromatic stipple & 14 world shaders',
    accentDay: '#e6392e',
    accentNight: '#f2be22',
    deepContainer: 'style',
    deepSub: 'engines',
  },
  {
    id: 'optics',
    title: 'Optical Lens',
    tagline: 'Stipple mist, 16-ink Oklab & themes',
    accentDay: '#2154b8',
    accentNight: '#6cc3f5',
    deepContainer: 'style',
    deepSub: 'spatial',
  },
  {
    id: 'genome',
    title: 'Stack & Fabrics',
    tagline: 'Embedded weaves & adaptive loops',
    accentDay: '#1f9d68',
    accentNight: '#58d49c',
    deepContainer: 'style',
    deepSub: 'genome',
  },
  {
    id: 'world',
    title: 'Worlds & Pascal',
    tagline: 'Paper Sky, Sanctuary & architecture',
    accentDay: '#d9771c',
    accentNight: '#f4a259',
    deepContainer: 'world',
    deepSub: 'pascal3d',
  },
  {
    id: 'sky',
    title: 'Sky & Weather',
    tagline: 'Solar hour, season, wind & palettes',
    accentDay: '#c73e79',
    accentNight: '#f27aa8',
    deepContainer: 'sky',
    deepSub: 'atmosphere',
  },
  {
    id: 'studio',
    title: 'Tour & Exports',
    tagline: 'Legibility tour & Redbean archive',
    accentDay: '#3c527a',
    accentNight: '#a8bfff',
    deepContainer: 'archive',
    deepSub: 'exports',
  },
];

// Promote Chromatic Stipple first inside Visual Style so players can inspect it immediately
const ORDERED_STYLES = [
  ...PAPER_SKY_STYLES.filter((s) => s.id === 'stipple'),
  ...PAPER_SKY_STYLES.filter((s) => s.id !== 'stipple'),
];

const ORDERED_LENSES = [
  ...SCREEN_FILTER_META.filter((f) => f.id === 'stipple'),
  ...SCREEN_FILTER_META.filter((f) => f.id !== 'stipple'),
];

export interface PortalOverlayMenuProps {
  open: boolean;
  onOpenVortex: () => void;
  onOpenDeepDock: (container: SpatialContainerId, subTab?: string | null) => void;
  onClose: () => void;
  onStartTour: () => void;
  onExportRedbeanBundle: () => void;
  onOpenOnaroomStudio: () => void;
  onOpenD4n1a: () => void;
  realm: 'paper-sky' | 'sanctuary' | 'pascal3d';
  worldMap: WorldMapId;
  onSelectWorldMap: (map: WorldMapId) => void;
  projectionMode: ViewportProjectionMode;
  onSelectProjectionMode: (pm: ViewportProjectionMode) => void;
  paperSkyStyle: PaperSkyVisualStyle;
  onSelectPaperSkyStyle: (st: PaperSkyVisualStyle) => void;
  physicsProfile: PhysicsProfileId;
  onSelectPhysicsProfile: (p: PhysicsProfileId) => void;
  uiTemplate: CuratedUiTemplateId;
  onSelectUiTemplate: (tpl: CuratedUiTemplateId) => void;
  sim: SceneSimulationState;
  onPatch: (patch: Partial<SceneSimulationState>) => void;
  onEnterPaperSky: () => void;
  onDropIntoSanctuary: (presetId?: string) => void;
  onEnterPascal3D: () => void;
  pascalDoc: PascalSceneDocument;
  pascalCameraMode: PascalCameraMode;
  onSelectPascalPreset: (preset: PascalPresetId) => void;
  onChangePascalCameraMode: (mode: PascalCameraMode) => void;
  onDownloadPng: () => void;
  onExportAsciiHtml: () => void;
  onDownloadPaperSkyHtml: () => void;
  playSfx: (kind: 'tick' | 'pop' | 'open' | 'back' | 'whoosh') => void;
}

/** Custom inline SVG miniatures inspired directly by the Chromatic Stipple Mist reference art */
const PortalCardArtwork: React.FC<{ id: PortalId; inverted: boolean }> = ({ id, inverted }) => {
  const paperBg = inverted ? '#13151c' : '#f2efe8';
  const wallFill = inverted ? '#ebe6dc' : '#fbf9f4';
  const wallShadow = inverted ? '#c8c2b6' : '#ddd7cb';
  const ink = inverted ? '#f4efe6' : '#171614';

  if (id === 'engines') {
    return (
      <svg viewBox="0 0 180 86" className="w-full h-full block" aria-hidden="true">
        <rect width="180" height="86" fill={paperBg} />
        <defs>
          <linearGradient id="sm-hill" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0%" stopColor="#e86b9c" stopOpacity="0.72" />
            <stop offset="48%" stopColor="#f2be22" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#1f9d68" stopOpacity="0.58" />
          </linearGradient>
        </defs>
        <path d="M-8 86 L68 18 L188 74 L188 86 Z" fill="url(#sm-hill)" />
        {/* Stochastic airbrush stipple canopy accents */}
        <circle cx="34" cy="54" r="14" fill="#2154b8" fillOpacity="0.58" />
        <circle cx="144" cy="56" r="12" fill="#1f9d68" fillOpacity="0.55" />
        <circle cx="132" cy="60" r="9" fill="#2154b8" fillOpacity="0.52" />
        <circle cx="52" cy="36" r="1.4" fill="#e86b9c" />
        <circle cx="62" cy="29" r="1.4" fill="#f2be22" />
        <circle cx="76" cy="33" r="1.5" fill="#e86b9c" />
        <circle cx="88" cy="40" r="1.4" fill="#2154b8" />
        <circle cx="104" cy="44" r="1.5" fill="#f2be22" />
        <circle cx="118" cy="51" r="1.4" fill="#1f9d68" />
        <circle cx="42" cy="64" r="1.5" fill="#1f9d68" />
        <circle cx="152" cy="68" r="1.5" fill="#e86b9c" />
        {/* Crisp architectural white house with vermilion roof */}
        <polygon points="72,56 96,56 96,72 72,72" fill={wallFill} />
        <polygon points="60,60 72,56 72,72 60,72" fill={wallShadow} />
        <polygon points="68,56 76,47 100,47 96,56" fill="#e6392e" />
        <polygon points="58,60 66,53 76,53 72,60" fill="#e6392e" />
        <rect x="78" y="61" width="3.5" height="4.5" fill="#f2be22" />
        <rect x="85" y="61" width="3.5" height="4.5" fill="#1f9d68" />
        <rect x="89" y="66" width="3.5" height="6" fill="#e6392e" />
      </svg>
    );
  }

  if (id === 'optics') {
    return (
      <svg viewBox="0 0 180 86" className="w-full h-full block" aria-hidden="true">
        <rect width="180" height="86" fill={paperBg} />
        <defs>
          <linearGradient id="sm-prism" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2154b8" stopOpacity="0.82" />
            <stop offset="32%" stopColor="#1f9d68" stopOpacity="0.62" />
            <stop offset="65%" stopColor="#f2be22" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#e86b9c" stopOpacity="0.78" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="180" height="24" fill="url(#sm-prism)" />
        <rect x="0" y="62" width="180" height="24" fill="#e86b9c" fillOpacity="0.48" />
        <circle cx="90" cy="43" r="22" fill={paperBg} stroke={ink} strokeWidth="1.5" />
        <circle cx="90" cy="43" r="14" fill="none" stroke="#2154b8" strokeWidth="1.2" strokeDasharray="2 3" />
        <circle cx="90" cy="43" r="5" fill="#e6392e" />
        <circle cx="32" cy="36" r="1.6" fill="#2154b8" />
        <circle cx="44" cy="48" r="1.4" fill="#1f9d68" />
        <circle cx="138" cy="35" r="1.6" fill="#f2be22" />
        <circle cx="148" cy="50" r="1.5" fill="#e86b9c" />
      </svg>
    );
  }

  if (id === 'genome') {
    return (
      <svg viewBox="0 0 180 86" className="w-full h-full block" aria-hidden="true">
        <rect width="180" height="86" fill={paperBg} />
        {[0, 1, 2, 3, 4].map((idx) => {
          const y = 62 - idx * 9;
          const colors = ['#2154b8', '#1f9d68', '#f2be22', '#e86b9c', '#e6392e'];
          return (
            <g key={idx}>
              <path
                d={`M36 ${y} Q90 ${y - 10 + idx * 1.5} 144 ${y} L134 ${y + 6} Q90 ${y - 4 + idx * 1.5} 46 ${y + 6} Z`}
                fill={colors[idx]}
                fillOpacity={0.28 + idx * 0.13}
                stroke={colors[idx]}
                strokeWidth="1"
              />
            </g>
          );
        })}
        <path d="M90 14 L90 74" stroke={ink} strokeWidth="1.2" strokeDasharray="3 3" opacity="0.65" />
      </svg>
    );
  }

  if (id === 'world') {
    return (
      <svg viewBox="0 0 180 86" className="w-full h-full block" aria-hidden="true">
        <rect width="180" height="86" fill={paperBg} />
        <path d="M0 72 Q54 44 96 58 T180 42 L180 86 L0 86 Z" fill="#f2be22" fillOpacity="0.45" />
        <path d="M0 58 Q48 28 84 48 L84 86 L0 86 Z" fill="#e86b9c" fillOpacity="0.34" />
        <circle cx="136" cy="36" r="13" fill="#1f9d68" fillOpacity="0.62" />
        <circle cx="122" cy="40" r="9" fill="#2154b8" fillOpacity="0.58" />
        {/* Crisp isometric architectural volume */}
        <polygon points="56,34 86,26 112,36 82,44" fill="#e6392e" />
        <polygon points="56,34 82,44 82,66 56,56" fill={wallFill} stroke={ink} strokeWidth="0.9" />
        <polygon points="82,44 112,36 112,58 82,66" fill={wallShadow} stroke={ink} strokeWidth="0.9" />
        <rect x="65" y="45" width="5" height="8" fill="#2154b8" />
      </svg>
    );
  }

  if (id === 'sky') {
    return (
      <svg viewBox="0 0 180 86" className="w-full h-full block" aria-hidden="true">
        <rect width="180" height="86" fill={paperBg} />
        <defs>
          <linearGradient id="sm-sky" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#2154b8" stopOpacity="0.68" />
            <stop offset="45%" stopColor="#f2be22" stopOpacity="0.74" />
            <stop offset="100%" stopColor="#e86b9c" stopOpacity="0.68" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="180" height="52" fill="url(#sm-sky)" />
        <circle cx="90" cy="48" r="17" fill="#fbf9f4" />
        <circle cx="90" cy="48" r="12" fill="#f2be22" />
        <line x1="20" y1="54" x2="160" y2="54" stroke={ink} strokeWidth="1.2" opacity="0.55" />
        <path d="M24 66 Q90 58 156 66" fill="none" stroke="#e86b9c" strokeWidth="1.8" strokeDasharray="2 4" />
        <path d="M36 74 Q90 68 144 74" fill="none" stroke="#2154b8" strokeWidth="1.5" strokeDasharray="2 5" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 180 86" className="w-full h-full block" aria-hidden="true">
      <rect width="180" height="86" fill={paperBg} />
      <circle cx="56" cy="44" r="24" fill="#f2be22" fillOpacity="0.34" />
      <circle cx="122" cy="44" r="24" fill="#e86b9c" fillOpacity="0.32" />
      <circle cx="90" cy="43" r="21" fill={wallFill} stroke={ink} strokeWidth="1.4" />
      <circle cx="90" cy="43" r="6" fill="#e6392e" />
      {/* Viewfinder frame ticks */}
      <path d="M36 24 L36 16 L46 16 M134 16 L144 16 L144 24 M36 62 L36 70 L46 70 M134 70 L144 70 L144 62" fill="none" stroke={ink} strokeWidth="1.3" opacity="0.7" />
    </svg>
  );
};

interface TactileSliderProps {
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  inverted: boolean;
  accent: string;
  onChange: (v: number) => void;
}

const TactileSlider: React.FC<TactileSliderProps> = ({
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  inverted,
  accent,
  onChange,
}) => (
  <label className="flex flex-col gap-1.5">
    <div className="flex items-center justify-between text-[12px] leading-none">
      <span className={inverted ? 'text-[#c8c3b8]' : 'text-[#4e4a43]'}>{label}</span>
      <span className={`font-mono text-[11px] font-semibold tabular-nums ${inverted ? 'text-[#f4efe6]' : 'text-[#171614]'}`}>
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
      style={{ accentColor: accent }}
      className={`w-full h-1.5 rounded-full cursor-pointer ${inverted ? 'bg-white/16' : 'bg-[#171614]/14'}`}
    />
  </label>
);

export const PortalOverlayMenu: React.FC<PortalOverlayMenuProps> = ({
  open,
  onOpenVortex,
  onOpenDeepDock,
  onClose,
  onStartTour,
  onExportRedbeanBundle,
  onOpenOnaroomStudio,
  onOpenD4n1a,
  realm,
  worldMap,
  onSelectWorldMap,
  projectionMode,
  onSelectProjectionMode,
  paperSkyStyle,
  onSelectPaperSkyStyle,
  physicsProfile,
  onSelectPhysicsProfile,
  uiTemplate,
  onSelectUiTemplate,
  sim,
  onPatch,
  onEnterPaperSky,
  onDropIntoSanctuary,
  onEnterPascal3D,
  pascalDoc,
  pascalCameraMode,
  onSelectPascalPreset,
  onChangePascalCameraMode,
  onDownloadPng,
  onExportAsciiHtml,
  onDownloadPaperSkyHtml,
  playSfx,
}) => {
  const [stage, setStage] = useState<PortalStage>('floor');
  const [activeIndex, setActiveIndex] = useState(0);
  const [adaptiveSnap, setAdaptiveSnap] = useState(() => sharedAdaptiveStackHub.getSnapshot());
  const wheelLockRef = useRef(0);

  useEffect(() => {
    return sharedAdaptiveStackHub.subscribe(() => {
      setAdaptiveSnap(sharedAdaptiveStackHub.getSnapshot());
    });
  }, []);

  // Reset cleanly to gliding floor track whenever reopened
  useEffect(() => {
    if (open) {
      setStage('floor');
    }
  }, [open]);

  const inverted = sim.visualFilter.invert;
  const activePortal = PORTAL_DECK[activeIndex];
  const activeAccent = inverted ? activePortal.accentNight : activePortal.accentDay;

  const patchVf = (patch: Partial<VisualFilterSettings>) =>
    onPatch({ visualFilter: { ...sim.visualFilter, ...patch } });

  const stepPortal = (delta: -1 | 1) => {
    playSfx('tick');
    setActiveIndex((prev) => (prev + delta + PORTAL_DECK.length) % PORTAL_DECK.length);
  };

  const leapIntoPortal = (idx?: number) => {
    if (typeof idx === 'number' && idx !== activeIndex) {
      setActiveIndex(idx);
    }
    playSfx('open');
    setStage('overlay');
  };

  const stepBackToFloor = () => {
    playSfx('back');
    setStage('floor');
  };

  // Capture-phase keyboard harmony so Esc / Arrows / Enter / Space feel native to the game
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (e.code === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        stepPortal(1);
        return;
      }
      if (e.code === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        stepPortal(-1);
        return;
      }
      if (e.code === 'KeyI' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        e.stopPropagation();
        playSfx('pop');
        onPatch({ visualFilter: { ...sim.visualFilter, invert: !sim.visualFilter.invert } });
        return;
      }

      if (stage === 'floor') {
        if (e.code === 'Enter' || e.code === 'Space' || e.code === 'ArrowUp') {
          e.preventDefault();
          e.stopPropagation();
          leapIntoPortal();
          return;
        }
        if (e.code === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          playSfx('back');
          onClose();
          return;
        }
      } else {
        if (e.code === 'ArrowDown' || e.code === 'Backspace' || e.code === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          stepBackToFloor();
          return;
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, stage, activeIndex, sim.visualFilter, onClose, onPatch, playSfx]);

  if (!open) return null;

  const styleMeta = getPaperSkyStyleMeta(paperSkyStyle);
  const filterMeta = getScreenFilterMeta(sim.visualFilter.style);
  const timeInfo = formatTimeOfDay(sim.timeOfDay);
  const seasonInfo = formatSeasonLabel(sim.season);

  const liveSubtitle =
    activePortal.id === 'engines'
      ? `${styleMeta.label} · ${styleMeta.mechanismNote}`
      : activePortal.id === 'optics'
        ? `${projectionMode === 'webgl' ? '3D WebGL' : projectionMode === 'oklab' ? '16-Ink Oklab' : '2D 1B Glyph'} · ${filterMeta.title}`
        : activePortal.id === 'genome'
          ? `${getFabricTypeMeta(adaptiveSnap.genome.fabricType).label} · ${getAdaptiveModeMeta(adaptiveSnap.genome.mode).label}`
          : activePortal.id === 'world'
            ? `${realm === 'paper-sky' ? 'Paper Sky' : realm === 'pascal3d' ? 'Pascal 3D' : 'Sanctuary'} · ${pascalDoc.name}`
            : activePortal.id === 'sky'
              ? `${seasonInfo.seasonName} · ${timeInfo.clock} · ${sim.weather}`
              : 'Live legibility tour & portable Redbean archive';

  // Solid matte card stock tokens — zero murky dark translucent boxes
  const cardSurface = inverted
    ? 'bg-[#1a1c24] text-[#f4efe6] border border-[#f4efe6]/18 shadow-[0_20px_48px_rgba(0,0,0,0.58)]'
    : 'bg-[#f8f5ee] text-[#171614] border border-[#171614]/16 shadow-[0_18px_40px_rgba(23,22,20,0.18)]';

  const inkPrimary = inverted ? 'text-[#f4efe6]' : 'text-[#171614]';
  const inkMuted = inverted ? 'text-[#b6b1a6]' : 'text-[#5a564f]';
  const dividerClass = inverted ? 'border-[#f4efe6]/14' : 'border-[#171614]/12';

  const itemButtonClass = (selected: boolean) =>
    selected
      ? inverted
        ? 'bg-[#f4efe6] text-[#14161d] border-[#f4efe6] font-semibold'
        : 'bg-[#171614] text-[#f8f5ee] border-[#171614] font-semibold'
      : inverted
        ? 'bg-[#222530] text-[#e8e2d6] border-[#f4efe6]/12 hover:border-[#f4efe6]/36'
        : 'bg-[#f1ede4] text-[#171614] border-[#171614]/12 hover:border-[#171614]/38';

  const quietActionClass = inverted
    ? 'bg-[#1a1c24] text-[#f4efe6] border border-[#f4efe6]/20 hover:bg-[#262a36]'
    : 'bg-[#f8f5ee] text-[#171614] border border-[#171614]/18 hover:bg-[#ede8dc]';

  const handleFloorWheel = (e: React.WheelEvent) => {
    const now = performance.now();
    if (now - wheelLockRef.current < 150) return;
    const dominant = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(dominant) < 12) return;
    wheelLockRef.current = now;
    stepPortal(dominant > 0 ? 1 : -1);
  };

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Game Settings Portal"
      className="fixed inset-0 z-[72] pointer-events-none select-none overflow-hidden flex flex-col justify-between"
    >
      {/* Soft borderless atmospheric edge mist behind unboxed Ceiling Title ONLY (center stays 100% open) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 top-0 h-36 transition-opacity duration-200 ${
          inverted
            ? 'bg-gradient-to-b from-[#121318]/92 via-[#121318]/44 to-transparent'
            : 'bg-gradient-to-b from-[#f2efe8]/92 via-[#f2efe8]/46 to-transparent'
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 transition-opacity duration-200 ${
          stage === 'floor' ? 'h-48' : 'h-24'
        } ${
          inverted
            ? 'bg-gradient-to-t from-[#121318]/90 via-[#121318]/40 to-transparent'
            : 'bg-gradient-to-t from-[#f2efe8]/90 via-[#f2efe8]/40 to-transparent'
        }`}
      />

      {/* ── CEILING TITLE PLANE (Unboxed Typography + Quiet Game Controls) ── */}
      <header className="relative z-10 flex items-start justify-between gap-4 px-4 sm:px-6 pt-4">
        {/* Top-left quiet mode switch */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playSfx('tick');
              setStage('floor');
            }}
            className={`px-3 h-9 text-[12px] font-medium tracking-tight whitespace-nowrap cursor-pointer transition-colors ${
              inverted
                ? 'bg-[#f4efe6] text-[#14161d]'
                : 'bg-[#171614] text-[#f8f5ee]'
            }`}
          >
            Portal
          </button>
          <button
            type="button"
            onClick={() => {
              playSfx('whoosh');
              onClose();
              onOpenVortex();
            }}
            className={`px-3 h-9 text-[12px] font-medium tracking-tight whitespace-nowrap cursor-pointer transition-colors ${quietActionClass}`}
          >
            3D Vortex
          </button>
          <button
            type="button"
            onClick={() => {
              playSfx('open');
              onClose();
              onOpenDeepDock(activePortal.deepContainer, activePortal.deepSub ?? null);
            }}
            className={`hidden sm:inline-flex items-center px-3 h-9 text-[12px] font-medium tracking-tight whitespace-nowrap cursor-pointer transition-colors ${quietActionClass}`}
          >
            Deep Dock
          </button>
        </div>

        {/* Center unboxed game headline */}
        <div className="text-center max-w-[560px] min-w-0 px-2">
          <div className="flex items-center justify-center gap-2">
            <span
              className="w-2.5 h-2.5 shrink-0"
              style={{ backgroundColor: activeAccent }}
            />
            <h2
              className={`font-serif text-[26px] sm:text-[32px] leading-[1.08] tracking-tight font-medium text-balance ${inkPrimary}`}
            >
              {activePortal.title}
            </h2>
          </div>
          <p className={`mt-1 text-[13px] leading-snug truncate ${inkMuted}`}>
            {liveSubtitle}
          </p>
        </div>

        {/* Top-right quiet game actions */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              playSfx('pop');
              patchVf({ invert: !inverted });
            }}
            title="Flip luminous cream mist and nocturnal velvet negative space (I)"
            className={`px-3 h-9 text-[12px] font-medium tracking-tight whitespace-nowrap cursor-pointer transition-colors ${
              inverted
                ? 'bg-[#f2be22] text-[#14161d] border border-[#f2be22]'
                : quietActionClass
            }`}
          >
            Invert Space
          </button>
          <button
            type="button"
            onClick={() => {
              playSfx('back');
              onClose();
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 h-9 text-[12px] font-medium tracking-tight whitespace-nowrap cursor-pointer transition-colors ${
              inverted
                ? 'bg-[#f4efe6] text-[#14161d]'
                : 'bg-[#171614] text-[#f8f5ee]'
            }`}
          >
            <span>Resume Play</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* ── STAGE 2: LEAPED-FORWARD LIVE OVERLAY (100% Open Center Viewport) ── */}
      {stage === 'overlay' ? (
        <main className="relative z-10 flex-1 min-h-0 flex items-center justify-between px-4 sm:px-6 py-3 pointer-events-none">
          {/* LEFT SOLID MATTE ART-CARD: Choices & Presets */}
          <aside
            className={`pointer-events-auto w-[256px] sm:w-[278px] max-h-[62vh] flex flex-col overflow-hidden transition-transform duration-200 ease-out motion-reduce:transition-none ${cardSurface}`}
          >
            <div className={`px-4 py-3 border-b flex items-center justify-between gap-2 shrink-0 ${dividerClass}`}>
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 shrink-0" style={{ backgroundColor: activeAccent }} />
                <span className="text-[13px] font-semibold tracking-tight truncate">
                  {activePortal.id === 'engines'
                    ? 'World Shaders'
                    : activePortal.id === 'optics'
                      ? 'Projection & Lenses'
                      : activePortal.id === 'genome'
                        ? 'Embedded Fabrics'
                        : activePortal.id === 'world'
                          ? 'Realms & Worlds'
                          : activePortal.id === 'sky'
                            ? 'Weather & Palettes'
                            : 'Tour & Portable Bundles'}
                </span>
              </div>
              <button
                type="button"
                onClick={stepBackToFloor}
                className={`text-[11px] font-medium whitespace-nowrap cursor-pointer ${inkMuted} hover:underline`}
              >
                Floor
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto sylva-scroll p-3.5 flex flex-col gap-2">
              {activePortal.id === 'engines' && (
                <div className="grid grid-cols-1 gap-1.5">
                  {ORDERED_STYLES.map((st) => {
                    const selected = paperSkyStyle === st.id;
                    const isStipple = st.id === 'stipple';
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          playSfx('pop');
                          onSelectPaperSkyStyle(st.id);
                          if (st.id === 'stipple') {
                            onSelectUiTemplate('chromatic-stipple');
                          }
                        }}
                        className={`w-full text-left px-3 py-2 border transition-colors cursor-pointer flex items-center justify-between gap-2 ${itemButtonClass(selected)}`}
                      >
                        <div className="min-w-0">
                          <div className="text-[12.5px] leading-tight truncate">
                            {isStipple ? 'Chromatic Stipple' : st.label}
                          </div>
                          <div className={`text-[11px] truncate mt-0.5 ${selected ? 'opacity-80' : inkMuted}`}>
                            {st.mechanismNote}
                          </div>
                        </div>
                        <span
                          className="w-2.5 h-2.5 shrink-0"
                          style={{
                            backgroundColor: isStipple ? '#e6392e' : selected ? activeAccent : 'transparent',
                            border: isStipple || selected ? 'none' : '1px solid currentColor',
                            opacity: isStipple || selected ? 1 : 0.25,
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              {activePortal.id === 'optics' && (
                <>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['webgl', '3D WebGL'],
                        ['oklab', 'Oklab'],
                        ['glyph2d', '2D 1B'],
                      ] as [ViewportProjectionMode, string][]
                    ).map(([pm, lbl]) => (
                      <button
                        key={pm}
                        type="button"
                        onClick={() => {
                          playSfx('tick');
                          onSelectProjectionMode(pm);
                        }}
                        className={`h-9 px-2 border text-[11.5px] whitespace-nowrap cursor-pointer transition-colors ${itemButtonClass(projectionMode === pm)}`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 mt-1">
                    {ORDERED_LENSES.map((lens) => {
                      const selected = sim.visualFilter.style === lens.id;
                      return (
                        <button
                          key={lens.id}
                          type="button"
                          onClick={() => {
                            playSfx('pop');
                            patchVf({ style: lens.id as VisualFilterStyle });
                          }}
                          className={`w-full text-left px-3 py-2 border transition-colors cursor-pointer ${itemButtonClass(selected)}`}
                        >
                          <div className="text-[12.5px] leading-tight">{lens.title}</div>
                          <div className={`text-[11px] mt-0.5 ${selected ? 'opacity-80' : inkMuted}`}>
                            {lens.summary}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {activePortal.id === 'genome' && (
                <>
                  <div className="grid grid-cols-1 gap-1.5">
                    {FABRIC_TYPES.map((fab) => {
                      const selected = adaptiveSnap.genome.fabricType === fab.id;
                      return (
                        <button
                          key={fab.id}
                          type="button"
                          onClick={() => {
                            playSfx('pop');
                            sharedAdaptiveStackHub.patchGenome({ fabricType: fab.id });
                          }}
                          className={`w-full text-left px-3 py-2 border transition-colors cursor-pointer ${itemButtonClass(selected)}`}
                        >
                          <div className="text-[12.5px] leading-tight">{fab.label}</div>
                          <div className={`text-[11px] mt-0.5 truncate ${selected ? 'opacity-80' : inkMuted}`}>
                            {fab.summary}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className={`pt-2 mt-1 border-t grid grid-cols-2 gap-1.5 ${dividerClass}`}>
                    {ADAPTIVE_MODES.map((am) => {
                      const selected = adaptiveSnap.genome.mode === am.id;
                      return (
                        <button
                          key={am.id}
                          type="button"
                          onClick={() => {
                            playSfx('tick');
                            sharedAdaptiveStackHub.patchGenome({ mode: am.id });
                          }}
                          className={`h-9 px-2 border text-[11.5px] truncate cursor-pointer transition-colors ${itemButtonClass(selected)}`}
                        >
                          {am.label}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {activePortal.id === 'world' && (
                <>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('open');
                        onEnterPaperSky();
                      }}
                      className={`h-9 px-2 border text-[11.5px] whitespace-nowrap cursor-pointer transition-colors ${itemButtonClass(realm === 'paper-sky')}`}
                    >
                      Paper Sky
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('open');
                        onDropIntoSanctuary();
                      }}
                      className={`h-9 px-2 border text-[11.5px] whitespace-nowrap cursor-pointer transition-colors ${itemButtonClass(realm === 'sanctuary')}`}
                    >
                      Sanctuary
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('open');
                        onEnterPascal3D();
                      }}
                      className={`h-9 px-2 border text-[11.5px] whitespace-nowrap cursor-pointer transition-colors ${itemButtonClass(realm === 'pascal3d')}`}
                    >
                      Pascal 3D
                    </button>
                  </div>

                  <div className={`pt-2 mt-1 border-t flex flex-col gap-1.5 ${dividerClass}`}>
                    <div className={`text-[11px] font-medium ${inkMuted}`}>World Maps</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {WORLD_MAPS.map((wm) => (
                        <button
                          key={wm.id}
                          type="button"
                          onClick={() => {
                            playSfx('pop');
                            onSelectWorldMap(wm.id);
                          }}
                          className={`h-9 px-2.5 border text-[11.5px] truncate text-left cursor-pointer transition-colors ${itemButtonClass(worldMap === wm.id)}`}
                        >
                          {wm.name}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={`pt-2 mt-1 border-t flex flex-col gap-1.5 ${dividerClass}`}>
                    <div className={`text-[11px] font-medium ${inkMuted}`}>Pascal Architecture</div>
                    <div className="grid grid-cols-1 gap-1.5">
                      {PASCAL_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            playSfx('pop');
                            onSelectPascalPreset(preset.id);
                            onEnterPascal3D();
                          }}
                          className={`w-full text-left px-3 py-2 border text-[12px] cursor-pointer transition-colors ${itemButtonClass(
                            realm === 'pascal3d' && pascalDoc.name === preset.name,
                          )}`}
                        >
                          {preset.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {activePortal.id === 'sky' && (
                <>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['clear', 'mist', 'rain', 'snow'] as WeatherMode[]).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => {
                          playSfx('tick');
                          onPatch({ weather: w });
                        }}
                        className={`h-9 px-3 border text-[12px] capitalize cursor-pointer transition-colors ${itemButtonClass(sim.weather === w)}`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                  <div className={`pt-2 mt-1 border-t flex flex-col gap-1.5 ${dividerClass}`}>
                    <div className={`text-[11px] font-medium ${inkMuted}`}>Color Palettes</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {COLOR_PALETTES.map((pal) => (
                        <button
                          key={pal.id}
                          type="button"
                          onClick={() => {
                            playSfx('tick');
                            patchVf({ palette: pal.id });
                          }}
                          className={`px-2.5 py-2 border text-[11.5px] text-left truncate flex items-center gap-2 cursor-pointer transition-colors ${itemButtonClass(sim.visualFilter.palette === pal.id)}`}
                        >
                          <span
                            className="w-2.5 h-2.5 shrink-0"
                            style={{ backgroundColor: pal.threads[2] ?? activeAccent }}
                          />
                          <span className="truncate">{pal.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {activePortal.id === 'studio' && (
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('open');
                      onClose();
                      onStartTour();
                    }}
                    className={`w-full px-3.5 py-2.5 border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${itemButtonClass(true)}`}
                  >
                    <Eye className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="text-[12.5px] font-semibold">Start Legibility Tour</div>
                      <div className="text-[11px] opacity-80">Step through every style & lens live</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('open');
                      onClose();
                      onOpenOnaroomStudio();
                    }}
                    className={`w-full px-3.5 py-2.5 border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${itemButtonClass(false)}`}
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="text-[12.5px] font-semibold">ONAROOM Paper Sky Lobby</div>
                      <div className={`text-[11px] ${inkMuted}`}>Live 6-style preview & patched index.html</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('open');
                      onClose();
                      onOpenD4n1a();
                    }}
                    className={`w-full px-3.5 py-2.5 border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${itemButtonClass(false)}`}
                  >
                    <Compass className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="text-[12.5px] font-semibold">D4N1A Edition · Sky Architecture</div>
                      <div className={`text-[11px] ${inkMuted}`}>Call-first tower, Chains, 7-node randomizer & Receipt</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('open');
                      onExportRedbeanBundle();
                    }}
                    className={`w-full px-3.5 py-2.5 border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${itemButtonClass(false)}`}
                  >
                    <Package className="w-4 h-4 shrink-0" />
                    <div>
                      <div className="text-[12.5px] font-medium">Export Redbean Bundle</div>
                      <div className={`text-[11px] ${inkMuted}`}>Single-file portable .zip archive</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('pop');
                      onExportAsciiHtml();
                    }}
                    className={`w-full px-3.5 py-2 border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${itemButtonClass(false)}`}
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span className="text-[12px]">Export 2D World HTML</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('pop');
                      onDownloadPng();
                    }}
                    className={`w-full px-3.5 py-2 border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${itemButtonClass(false)}`}
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span className="text-[12px]">Capture Postcard PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('pop');
                      onDownloadPaperSkyHtml();
                    }}
                    className={`w-full px-3.5 py-2 border text-left flex items-center gap-2.5 cursor-pointer transition-colors ${itemButtonClass(false)}`}
                  >
                    <Download className="w-4 h-4 shrink-0" />
                    <span className="text-[12px]">Download Offline HTML</span>
                  </button>
                </div>
              )}
            </div>
          </aside>

          {/* OPEN LIVE CENTER GAME VIEWPORT — 100% UNOBSTRUCTED */}
          <div className="flex-1 pointer-events-none" aria-hidden="true" />

          {/* RIGHT SOLID MATTE ART-CARD: Direct Tactile Tuning */}
          <aside
            className={`pointer-events-auto w-[256px] sm:w-[278px] max-h-[62vh] flex flex-col overflow-hidden transition-transform duration-200 ease-out motion-reduce:transition-none ${cardSurface}`}
          >
            <div className={`px-4 py-3 border-b flex items-center justify-between gap-2 shrink-0 ${dividerClass}`}>
              <span className="text-[13px] font-semibold tracking-tight">Live Tuning</span>
              <span className={`text-[11px] font-mono tabular-nums ${inkMuted}`}>
                {inverted ? 'Velvet Ink' : 'Paper Mist'}
              </span>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto sylva-scroll p-4 flex flex-col gap-3.5">
              {(activePortal.id === 'engines' || activePortal.id === 'optics') && (
                <>
                  <TactileSlider
                    label="Stipple Density"
                    valueLabel={`${Math.round(sim.visualFilter.density * 100)}%`}
                    min={0.15}
                    max={1}
                    step={0.01}
                    value={sim.visualFilter.density}
                    inverted={inverted}
                    accent={activeAccent}
                    onChange={(v) => patchVf({ density: v })}
                  />
                  <TactileSlider
                    label="Contrast"
                    valueLabel={`${Math.round(sim.visualFilter.contrast * 100)}%`}
                    min={0.5}
                    max={1.6}
                    step={0.02}
                    value={sim.visualFilter.contrast}
                    inverted={inverted}
                    accent={activeAccent}
                    onChange={(v) => patchVf({ contrast: v })}
                  />
                  <TactileSlider
                    label="Exposure"
                    valueLabel={`${Math.round(sim.visualFilter.exposure * 100)}%`}
                    min={0.6}
                    max={1.45}
                    step={0.02}
                    value={sim.visualFilter.exposure}
                    inverted={inverted}
                    accent={activeAccent}
                    onChange={(v) => patchVf({ exposure: v })}
                  />
                  <TactileSlider
                    label="Mist Glow"
                    valueLabel={`${Math.round(sim.visualFilter.glow * 100)}%`}
                    min={0}
                    max={1}
                    step={0.02}
                    value={sim.visualFilter.glow}
                    inverted={inverted}
                    accent={activeAccent}
                    onChange={(v) => patchVf({ glow: v })}
                  />

                  <div className={`pt-3 border-t flex flex-col gap-1.5 ${dividerClass}`}>
                    <div className={`text-[11px] font-medium ${inkMuted}`}>Curated UI Theme</div>
                    <div className="grid grid-cols-1 gap-1">
                      {CURATED_UI_TEMPLATES.map((tpl) => {
                        const selected = uiTemplate === tpl.id;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => {
                              playSfx('tick');
                              onSelectUiTemplate(tpl.id);
                            }}
                            className={`px-2.5 py-1.5 border text-left text-[11.5px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${itemButtonClass(selected)}`}
                          >
                            <span className="truncate">{tpl.label}</span>
                            <span
                              className="w-2.5 h-2.5 shrink-0"
                              style={{ backgroundColor: tpl.normal.accent }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {activePortal.id === 'genome' && (
                <>
                  <TactileSlider
                    label="Stack Slices"
                    valueLabel={`${adaptiveSnap.genome.sliceCount}`}
                    min={6}
                    max={32}
                    step={1}
                    value={adaptiveSnap.genome.sliceCount}
                    inverted={inverted}
                    accent={activeAccent}
                    onChange={(v) => sharedAdaptiveStackHub.patchGenome({ sliceCount: Math.round(v) })}
                  />
                  <TactileSlider
                    label="Hook Tension"
                    valueLabel={`${Math.round(adaptiveSnap.genome.tensionFeedback * 100)}%`}
                    min={0}
                    max={1}
                    step={0.02}
                    value={adaptiveSnap.genome.tensionFeedback}
                    inverted={inverted}
                    accent={activeAccent}
                    onChange={(v) => sharedAdaptiveStackHub.patchGenome({ tensionFeedback: v })}
                  />
                  <TactileSlider
                    label="Weave Scale"
                    valueLabel={`${adaptiveSnap.genome.weaveScale.toFixed(2)}×`}
                    min={0.5}
                    max={2.4}
                    step={0.05}
                    value={adaptiveSnap.genome.weaveScale}
                    inverted={inverted}
                    accent={activeAccent}
                    onChange={(v) => sharedAdaptiveStackHub.patchGenome({ weaveScale: v })}
                  />
                  <div className={`p-3 border ${dividerClass} ${inverted ? 'bg-[#13151c]' : 'bg-[#f1ede4]'}`}>
                    <div className={`text-[11px] ${inkMuted}`}>16-Byte Genome Code</div>
                    <div className="mt-1 font-mono text-[11.5px] break-all select-text">
                      {adaptiveSnap.code}
                    </div>
                  </div>
                </>
              )}

              {activePortal.id === 'world' && (
                <>
                  <div className="flex flex-col gap-1.5">
                    <div className={`text-[11px] font-medium ${inkMuted}`}>Movement Physics</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {PHYSICS_PROFILES.map((prof) => (
                        <button
                          key={prof.id}
                          type="button"
                          onClick={() => {
                            playSfx('tick');
                            onSelectPhysicsProfile(prof.id);
                          }}
                          className={`h-9 px-2 border text-[11.5px] truncate cursor-pointer transition-colors ${itemButtonClass(physicsProfile === prof.id)}`}
                        >
                          {prof.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className={`pt-3 border-t flex flex-col gap-1.5 ${dividerClass}`}>
                    <div className={`text-[11px] font-medium ${inkMuted}`}>Pascal 3D Camera</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          ['third', 'Third Person'],
                          ['first', 'First Person'],
                          ['orbit', 'Orbit'],
                          ['plan', 'Top Plan'],
                        ] as [PascalCameraMode, string][]
                      ).map(([cm, lbl]) => (
                        <button
                          key={cm}
                          type="button"
                          onClick={() => {
                            playSfx('tick');
                            onChangePascalCameraMode(cm);
                          }}
                          className={`h-9 px-2 border text-[11.5px] whitespace-nowrap cursor-pointer transition-colors ${itemButtonClass(pascalCameraMode === cm)}`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {activePortal.id === 'sky' && (
                <>
                  <TactileSlider
                    label="Solar Hour"
                    valueLabel={timeInfo.clock}
                    min={0}
                    max={24}
                    step={0.1}
                    value={sim.timeOfDay}
                    inverted={inverted}
                    accent={activeAccent}
                    onChange={(v) => onPatch({ timeOfDay: v })}
                  />
                  <TactileSlider
                    label="Season"
                    valueLabel={seasonInfo.seasonName}
                    min={0}
                    max={3.99}
                    step={0.02}
                    value={sim.season}
                    inverted={inverted}
                    accent={activeAccent}
                    onChange={(v) => onPatch({ season: v })}
                  />
                  <TactileSlider
                    label="Wind Speed"
                    valueLabel={`${Math.round(sim.wind * 100)}%`}
                    min={0}
                    max={1}
                    step={0.02}
                    value={sim.wind}
                    inverted={inverted}
                    accent={activeAccent}
                    onChange={(v) => onPatch({ wind: v })}
                  />
                </>
              )}

              {activePortal.id === 'studio' && (
                <div className="flex flex-col gap-3">
                  <p className={`text-[12.5px] leading-relaxed ${inkMuted}`}>
                    Lock ideal chromatic stipple, optical lens, and palette specs during the live legibility tour, then package your world as a self-contained Redbean bundle.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      playSfx('open');
                      onClose();
                      onOpenDeepDock(activePortal.deepContainer, activePortal.deepSub ?? null);
                    }}
                    className={`h-10 px-3 border text-[12px] font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors ${itemButtonClass(false)}`}
                  >
                    <Compass className="w-4 h-4" />
                    <span>Open Deep Dock</span>
                  </button>
                </div>
              )}

              {/* Quick Deep Dock & Chromatic Stipple shortcut on every card */}
              <div className={`mt-auto pt-3 border-t flex items-center justify-between gap-2 ${dividerClass}`}>
                <button
                  type="button"
                  onClick={() => {
                    playSfx('pop');
                    onSelectPaperSkyStyle('stipple');
                    patchVf({ style: 'stipple' });
                    onSelectUiTemplate('chromatic-stipple');
                  }}
                  className="inline-flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer hover:underline"
                  style={{ color: activeAccent }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Full Stipple Mist</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSfx('open');
                    onClose();
                    onOpenDeepDock(activePortal.deepContainer, activePortal.deepSub ?? null);
                  }}
                  className={`text-[11.5px] font-medium cursor-pointer hover:underline ${inkMuted}`}
                >
                  Deep Dock
                </button>
              </div>
            </div>
          </aside>
        </main>
      ) : (
        /* STAGE 1 OPEN CENTER APERTURE — 100% LIVE GAME WORLD */
        <div className="flex-1 pointer-events-none" aria-hidden="true" />
      )}

      {/* ── BOTTOM FLOOR HORIZON: GLIDING ART-CARD TRACK OR QUIET STEPPER ── */}
      <footer className="relative z-10 px-4 sm:px-6 pb-4">
        {stage === 'floor' ? (
          <div
            onWheel={handleFloorWheel}
            className="pointer-events-auto flex flex-col items-center gap-2.5"
          >
            {/* Gliding Floor Card Track */}
            <div className="relative w-full max-w-[1040px] h-[166px] sm:h-[176px] flex items-end justify-center overflow-visible">
              {/* Left / Right Glide Arrows */}
              <button
                type="button"
                aria-label="Glide left to previous portal card"
                onClick={() => stepPortal(-1)}
                className={`absolute left-0 sm:left-2 bottom-14 z-30 w-10 h-10 flex items-center justify-center cursor-pointer transition-colors ${quietActionClass}`}
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                aria-label="Glide right to next portal card"
                onClick={() => stepPortal(1)}
                className={`absolute right-0 sm:right-2 bottom-14 z-30 w-10 h-10 flex items-center justify-center cursor-pointer transition-colors ${quietActionClass}`}
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              {PORTAL_DECK.map((entry, idx) => {
                // Circular signed offset (-2..+3) so track glides seamlessly infinitely
                const total = PORTAL_DECK.length;
                let offset = idx - activeIndex;
                if (offset > total / 2) offset -= total;
                if (offset < -total / 2) offset += total;
                const absOffset = Math.abs(offset);
                const isCenter = offset === 0;
                const isVisible = absOffset <= 2;
                const accent = inverted ? entry.accentNight : entry.accentDay;

                // Foreshortened floor arc: center stands tall & crisp, neighbors tuck softly into distance
                const translateX = offset * 198;
                const translateY = isCenter ? -10 : absOffset === 1 ? 8 : 26;
                const scale = isCenter ? 1.04 : absOffset === 1 ? 0.88 : 0.74;
                const opacity = isCenter ? 1 : absOffset === 1 ? 0.92 : isVisible ? 0.62 : 0;

                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      if (isCenter) {
                        leapIntoPortal(idx);
                      } else {
                        playSfx('tick');
                        setActiveIndex(idx);
                      }
                    }}
                    style={{
                      transform: `translate3d(${translateX}px, ${translateY}px, 0) scale(${scale})`,
                      opacity,
                      zIndex: 20 - absOffset * 4,
                      pointerEvents: isVisible ? 'auto' : 'none',
                    }}
                    className={`absolute bottom-1 w-[196px] sm:w-[210px] text-left overflow-hidden cursor-pointer transition-[transform,opacity] duration-200 ease-out motion-reduce:transition-none ${cardSurface}`}
                  >
                    {/* Crisp focal top bar on active card */}
                    <div
                      className="h-1 w-full transition-opacity duration-200"
                      style={{
                        backgroundColor: accent,
                        opacity: isCenter ? 1 : 0.35,
                      }}
                    />
                    <div className="h-[82px] w-full overflow-hidden">
                      <PortalCardArtwork id={entry.id} inverted={inverted} />
                    </div>
                    <div className="px-3 py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className={`text-[13.5px] font-semibold leading-tight truncate ${inkPrimary}`}>
                          {entry.title}
                        </div>
                        <div className={`text-[11px] leading-tight truncate mt-0.5 ${inkMuted}`}>
                          {entry.tagline}
                        </div>
                      </div>
                      {isCenter && (
                        <span
                          className="shrink-0 w-7 h-7 flex items-center justify-center text-white"
                          style={{ backgroundColor: accent }}
                          title="Leap forward into settings"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Quiet unboxed navigation cue */}
            <div className={`flex items-center gap-4 text-[12px] ${inkMuted}`}>
              <span>← / → Glide floor</span>
              <span>·</span>
              <button
                type="button"
                onClick={() => leapIntoPortal()}
                className={`font-medium cursor-pointer hover:underline ${inkPrimary}`}
              >
                Enter / ↑ Leap into {activePortal.title}
              </button>
            </div>
          </div>
        ) : (
          /* STAGE 2 QUIET FLOOR STEPPER */
          <div className="pointer-events-auto flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => stepPortal(-1)}
              className={`inline-flex items-center gap-1.5 px-3.5 h-10 text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${quietActionClass}`}
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{PORTAL_DECK[(activeIndex - 1 + PORTAL_DECK.length) % PORTAL_DECK.length].title}</span>
            </button>
            <button
              type="button"
              onClick={stepBackToFloor}
              className={`inline-flex items-center gap-1.5 px-4 h-10 text-[12px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                inverted
                  ? 'bg-[#f4efe6] text-[#14161d]'
                  : 'bg-[#171614] text-[#f8f5ee]'
              }`}
            >
              <ArrowDown className="w-3.5 h-3.5" />
              <span>Step Back to Floor</span>
            </button>
            <button
              type="button"
              onClick={() => stepPortal(1)}
              className={`inline-flex items-center gap-1.5 px-3.5 h-10 text-[12px] font-medium whitespace-nowrap cursor-pointer transition-colors ${quietActionClass}`}
            >
              <span>{PORTAL_DECK[(activeIndex + 1) % PORTAL_DECK.length].title}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </footer>
    </div>
  );
};
