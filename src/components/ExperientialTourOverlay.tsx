// Experiential Legibility Calibration Mode Overlay
// Keeps 85%+ of the viewport pure live 3D/Optical/2D world while stepping one-by-one
// through every Visual Engine, Optical Lens, 2D Glyph/Oklab Projection, and Embedded Fabric
// to lock down empirically calibrated ideal specs per mode.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  Lock,
  RotateCcw,
  Sparkles,
  Table2,
  X,
} from 'lucide-react';
import type { WorldMapId } from '../engine/deckSystem';
import type { PaperSkyVisualStyle } from '../engine/paperSky/CardAtlasShader';
import type { PhysicsProfileId } from '../engine/paperSky/physicsProfiles';
import type { ViewportProjectionMode } from '../engine/spatialGlyphEngine';
import type { VisualFilterSettings } from '../engine/visualFilters';
import {
  CALIBRATION_STATIONS,
  LEGIBILITY_ARTIFACT_TAGS,
  LegibilityArtifactTag,
  LockedModeSpec,
  TourTrackId,
  deleteLockedModeSpec,
  evaluateLegibilityEmpirics,
  formatLockedSpecsMarkdown,
  getStationsForTrack,
  loadLockedModeSpecs,
  saveLockedModeSpec,
  subscribeLockedSpecs,
} from '../engine/legibilityEmpirics';
import { sharedAdaptiveStackHub } from '../engine/adaptiveStackGenome';
import { appendPsychophysicsTrial } from '../engine/psychophysicsStore';
import type { CuratedUiTemplateId } from '../engine/psychophysicsStore';

export interface ExperientialTourOverlayProps {
  open: boolean;
  onClose: () => void;
  worldMap: WorldMapId;
  projectionMode: ViewportProjectionMode;
  paperSkyStyle: PaperSkyVisualStyle;
  physicsProfile: PhysicsProfileId;
  visualFilter: VisualFilterSettings;
  uiTemplate: CuratedUiTemplateId;
  onSelectProjectionMode: (mode: ViewportProjectionMode) => void;
  onSelectPaperSkyStyle: (style: PaperSkyVisualStyle) => void;
  onSelectPhysicsProfile: (profile: PhysicsProfileId) => void;
  onPatchVisualFilter: (patch: Partial<VisualFilterSettings>) => void;
  onExportRedbeanBundle: () => void;
  playSfx: (kind: 'tick' | 'pop' | 'open' | 'back' | 'whoosh') => void;
}

export const ExperientialTourOverlay: React.FC<ExperientialTourOverlayProps> = ({
  open,
  onClose,
  worldMap,
  projectionMode,
  paperSkyStyle,
  physicsProfile,
  visualFilter,
  uiTemplate,
  onSelectProjectionMode,
  onSelectPaperSkyStyle,
  onSelectPhysicsProfile,
  onPatchVisualFilter,
  onExportRedbeanBundle,
  playSfx,
}) => {
  const [track, setTrack] = useState<TourTrackId>('all');
  const [stationIdx, setStationIdx] = useState(0);
  const [lockedSpecs, setLockedSpecs] = useState<Record<string, LockedModeSpec>>(() =>
    loadLockedModeSpecs(),
  );
  const [sheetOpen, setSheetOpen] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);

  // Per-station human empiric ratings
  const [legibility, setLegibility] = useState(4);
  const [comfort, setComfort] = useState(4);
  const [identity, setIdentity] = useState(4);
  const [artifacts, setArtifacts] = useState<LegibilityArtifactTag[]>(['clean']);
  const [note, setNote] = useState('');

  const stations = useMemo(() => getStationsForTrack(track), [track]);
  const safeIdx = Math.min(stationIdx, Math.max(0, stations.length - 1));
  const station = stations[safeIdx] ?? CALIBRATION_STATIONS[0];
  const existingLock = lockedSpecs[station.id];

  useEffect(() => {
    return subscribeLockedSpecs(() => {
      setLockedSpecs(loadLockedModeSpecs());
    });
  }, []);

  // Apply station defaults (or previously locked ideal spec if present) when entering station
  const applyStation = useCallback(
    (idx: number, useLockedIfAvailable = true) => {
      const target = stations[idx];
      if (!target) return;
      const saved = useLockedIfAvailable ? loadLockedModeSpecs()[target.id] : undefined;
      if (saved) {
        onSelectProjectionMode(saved.projectionMode);
        onSelectPaperSkyStyle(saved.paperSkyStyle);
        onSelectPhysicsProfile(saved.physicsProfile);
        onPatchVisualFilter({
          style: saved.filterStyle,
          palette: saved.palette,
          colorTint: saved.colorTint,
          glyphSet: saved.glyphSet,
          density: saved.density,
          exposure: saved.exposure,
          contrast: saved.contrast,
          gamma: saved.gamma,
          detail: saved.detail,
          glow: saved.glow,
          glowThreshold: saved.glowThreshold,
          underImage: saved.underImage,
          invert: saved.invert,
          motion: saved.motion,
        });
        sharedAdaptiveStackHub.patchGenome({
          mode: saved.adaptiveMode,
          fabricType: saved.fabricType,
        });
        setLegibility(saved.ratings.legibility);
        setComfort(saved.ratings.comfort);
        setIdentity(saved.ratings.identity);
        setArtifacts(saved.artifacts.length ? saved.artifacts : ['clean']);
        setNote(saved.note || '');
      } else {
        onSelectProjectionMode(target.defaults.projectionMode);
        onSelectPaperSkyStyle(target.defaults.paperSkyStyle);
        if (target.defaults.physicsProfile) {
          onSelectPhysicsProfile(target.defaults.physicsProfile);
        }
        onPatchVisualFilter(target.defaults.filterPatch);
        if (target.defaults.adaptiveMode || target.defaults.fabricType) {
          sharedAdaptiveStackHub.patchGenome({
            ...(target.defaults.adaptiveMode ? { mode: target.defaults.adaptiveMode } : {}),
            ...(target.defaults.fabricType ? { fabricType: target.defaults.fabricType } : {}),
          });
        }
        setLegibility(4);
        setComfort(4);
        setIdentity(4);
        setArtifacts(['clean']);
        setNote('');
      }
    },
    [
      onPatchVisualFilter,
      onSelectPaperSkyStyle,
      onSelectPhysicsProfile,
      onSelectProjectionMode,
      stations,
    ],
  );

  // When tour opens or station changes, push live world to that station
  useEffect(() => {
    if (!open) return;
    applyStation(safeIdx, true);
  }, [open, safeIdx, track, applyStation]);

  const metrics = useMemo(
    () => evaluateLegibilityEmpirics(visualFilter, paperSkyStyle, projectionMode),
    [paperSkyStyle, projectionMode, visualFilter],
  );

  const handleLockAndAdvance = useCallback(() => {
    const adaptive = sharedAdaptiveStackHub.getSnapshot().genome;
    const spec: LockedModeSpec = {
      stationId: station.id,
      stationCode: station.code,
      stationTitle: station.title,
      track: station.track,
      lockedAt: new Date().toISOString(),
      projectionMode,
      paperSkyStyle,
      palette: visualFilter.palette,
      filterStyle: visualFilter.style,
      colorTint: visualFilter.colorTint,
      glyphSet: visualFilter.glyphSet,
      density: visualFilter.density,
      exposure: visualFilter.exposure,
      contrast: visualFilter.contrast,
      gamma: visualFilter.gamma,
      detail: visualFilter.detail,
      glow: visualFilter.glow,
      glowThreshold: visualFilter.glowThreshold,
      underImage: visualFilter.underImage,
      invert: visualFilter.invert,
      motion: visualFilter.motion,
      physicsProfile,
      worldMap,
      adaptiveMode: adaptive.mode,
      fabricType: adaptive.fabricType,
      ratings: { legibility, comfort, identity },
      artifacts,
      computedIndex: metrics.index,
      note: note.trim(),
    };
    saveLockedModeSpec(spec);

    // Mirror into psychophysics store for monograph continuity
    appendPsychophysicsTrial({
      useCase: `Tour Lock · ${station.code} ${station.title}`,
      abRole: 'single',
      dwellSeconds: 10,
      stimulus: {
        paperSkyStyle,
        palette: visualFilter.palette,
        filterStyle: visualFilter.style,
        glyphSet: visualFilter.glyphSet,
        density: visualFilter.density,
        exposure: visualFilter.exposure,
        contrast: visualFilter.contrast,
        gamma: visualFilter.gamma,
        detail: visualFilter.detail,
        glow: visualFilter.glow,
        glowThreshold: visualFilter.glowThreshold,
        underImage: visualFilter.underImage,
        invert: visualFilter.invert,
        motion: visualFilter.motion,
        physicsProfile,
        worldMap,
        uiTemplate,
      },
      scores: {
        v1Comfort: Math.min(7, comfort + 2),
        v4Stability: Math.min(7, legibility + 2),
        dorsalCoherence: Math.min(7, Math.round((legibility + comfort) / 2) + 2),
        limbicResonance: Math.min(7, identity + 2),
        distinction: Math.min(7, identity + 2),
      },
      artifacts: artifacts.includes('clean') ? ['zero-strain'] : ['moire'],
      classification: legibility >= 4 && comfort >= 4 ? 'sweet-spot' : 'needs-tuning',
      note: note.trim() || `Locked via Experiential Tour (Idx ${metrics.index})`,
    });

    playSfx('pop');
    if (safeIdx < stations.length - 1) {
      setStationIdx(safeIdx + 1);
    }
  }, [
    artifacts,
    comfort,
    identity,
    legibility,
    metrics.index,
    note,
    paperSkyStyle,
    physicsProfile,
    playSfx,
    projectionMode,
    safeIdx,
    station,
    stations.length,
    uiTemplate,
    visualFilter,
    worldMap,
  ]);

  // Keyboard ergonomics while in Experiential Tour
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        playSfx('back');
        onClose();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        playSfx('tick');
        setStationIdx((i) => (i + 1) % stations.length);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        e.stopPropagation();
        playSfx('tick');
        setStationIdx((i) => (i - 1 + stations.length) % stations.length);
      } else if (e.code === 'KeyI') {
        e.preventDefault();
        e.stopPropagation();
        playSfx('tick');
        onPatchVisualFilter({ invert: !visualFilter.invert });
      } else if (e.code === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        handleLockAndAdvance();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    handleLockAndAdvance,
    onClose,
    onPatchVisualFilter,
    open,
    playSfx,
    stations.length,
    visualFilter.invert,
  ]);

  if (!open) return null;

  const lockedCount = Object.keys(lockedSpecs).length;
  const verdictColor =
    metrics.verdict === 'OPTIMAL'
      ? '#8ee6a8'
      : metrics.verdict === 'BALANCED'
        ? '#f3c978'
        : '#f26a56';

  const toggleArtifact = (tag: LegibilityArtifactTag) => {
    playSfx('tick');
    setArtifacts((prev) => {
      if (tag === 'clean') return ['clean'];
      const filtered = prev.filter((t) => t !== 'clean');
      return filtered.includes(tag)
        ? filtered.filter((t) => t !== tag).length
          ? filtered.filter((t) => t !== tag)
          : ['clean']
        : [...filtered, tag];
    });
  };

  return (
    <div className="fixed inset-0 z-[72] pointer-events-none select-none flex flex-col justify-between p-2.5 sm:p-3.5">
      {/* ── TOP WHISPER-THIN CALIBRATION HEADER (NEVER OBSTRUCTS CENTER VIEWPORT) ── */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 border border-white/22 bg-[#07090d]/92 text-white">
          <span
            className="w-2.5 h-2.5 shrink-0 border border-white/30"
            style={{ backgroundColor: station.swatch }}
          />
          <span className="font-mono text-[10px] font-bold tracking-[0.12em] uppercase text-[#f3c978]">
            {station.code} · {safeIdx + 1}/{stations.length}
          </span>
          <span className="font-display text-sm font-semibold tracking-tight">
            {station.title}
          </span>
          <span className="hidden md:inline font-mono text-[9px] uppercase text-white/55">
            {station.category}
          </span>
          {existingLock && (
            <span className="px-1.5 py-0.5 bg-[#8ee6a8]/18 border border-[#8ee6a8]/60 text-[#8ee6a8] font-mono text-[8.5px] font-bold uppercase flex items-center gap-1">
              <Lock className="w-2.5 h-2.5" />
              LOCKED
            </span>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {/* Live Computed Legibility Index */}
          <div className="px-2.5 py-1.5 border border-white/22 bg-[#07090d]/92 font-mono text-[9.5px] uppercase flex items-center gap-2">
            <Eye className="w-3 h-3 text-white/65" />
            <span className="text-white/60">LEGIBILITY</span>
            <span className="font-bold tabular-nums" style={{ color: verdictColor }}>
              {metrics.index} · {metrics.verdict}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              playSfx('tick');
              onPatchVisualFilter({ invert: !visualFilter.invert });
            }}
            title="Toggle Negative-Space Invert Polarity (I)"
            className={`px-2.5 py-1.5 border font-mono text-[9.5px] font-bold uppercase cursor-pointer transition-colors ${
              visualFilter.invert
                ? 'bg-white text-[#050608] border-white'
                : 'border-white/22 bg-[#07090d]/92 text-white/85 hover:border-white'
            }`}
          >
            INVERT (I)
          </button>

          <button
            type="button"
            onClick={() => {
              playSfx('tick');
              setSheetOpen((v) => !v);
            }}
            className={`px-2.5 py-1.5 border font-mono text-[9.5px] font-bold uppercase flex items-center gap-1 cursor-pointer transition-colors ${
              sheetOpen
                ? 'bg-[#f3c978] text-[#050608] border-[#f3c978]'
                : 'border-white/22 bg-[#07090d]/92 text-white/85 hover:border-white'
            }`}
          >
            <Table2 className="w-3 h-3" />
            <span>SPECS ({lockedCount}/{CALIBRATION_STATIONS.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playSfx('back');
              onClose();
            }}
            className="px-2.5 py-1.5 border border-white/40 bg-white text-[#050608] hover:bg-[#f26a56] hover:border-[#f26a56] hover:text-white font-mono text-[9.5px] font-bold uppercase flex items-center gap-1 cursor-pointer transition-colors"
          >
            <X className="w-3 h-3" />
            <span>EXIT</span>
          </button>
        </div>
      </div>

      {/* ── BOTTOM STACK: OPTIONAL SPEC SHEET + COMPACT CALIBRATION BAR ── */}
      <div className="flex flex-col items-center gap-2 w-full">
        {sheetOpen && (
          <div className="pointer-events-auto w-full max-w-[1160px] max-h-[34vh] flex flex-col border border-white/22 bg-[#07090d]/96 text-white shadow-[0_20px_54px_rgba(0,0,0,0.8)] overflow-hidden">
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-white/15 bg-[#050608]">
              <span className="font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#f3c978]">
                LOCKED IDEAL SPECS SHEET · EMPIRICAL LEGIBILITY LEDGER ({lockedCount}/{CALIBRATION_STATIONS.length})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(formatLockedSpecsMarkdown(lockedSpecs));
                    setCopiedMd(true);
                    playSfx('tick');
                    window.setTimeout(() => setCopiedMd(false), 1500);
                  }}
                  className="px-2 py-0.5 border border-white/25 hover:border-white font-mono text-[9px] font-bold uppercase flex items-center gap-1 cursor-pointer"
                >
                  {copiedMd ? <Check className="w-3 h-3 text-[#8ee6a8]" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedMd ? 'COPIED MD' : 'COPY MD'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playSfx('pop');
                    onExportRedbeanBundle();
                  }}
                  className="px-2 py-0.5 bg-[#8ee6a8] text-[#050608] font-mono text-[9px] font-bold uppercase flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" />
                  <span>REDBEAN .ZIP</span>
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto sylva-scroll p-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
              {Object.values(lockedSpecs).length === 0 ? (
                <div className="col-span-full py-4 text-center font-mono text-[10px] text-white/55">
                  No stations locked yet. Tune the live view below and press LOCK SPEC (Enter) to build your ideal spec sheet.
                </div>
              ) : (
                Object.values(lockedSpecs)
                  .sort((a, b) => a.stationCode.localeCompare(b.stationCode))
                  .map((sp) => (
                    <div
                      key={sp.stationId}
                      className="p-2 border border-white/15 bg-[#0b0e14] flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[9.5px] font-bold text-[#f3c978] truncate">
                          {sp.stationCode} · {sp.stationTitle}
                        </span>
                        <span className="font-mono text-[9px] text-[#8ee6a8] font-bold shrink-0">
                          IDX {sp.computedIndex}
                        </span>
                      </div>
                      <div className="font-mono text-[8.5px] text-white/65">
                        DENS {Math.round(sp.density * 100)}% · CTR {sp.contrast.toFixed(2)} · EV{' '}
                        {sp.exposure >= 0 ? '+' : ''}
                        {sp.exposure.toFixed(1)} · GLOW {Math.round(sp.glow * 100)}%
                        {sp.invert ? ' · INV' : ''}
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span className="font-mono text-[8.5px] text-white/55">
                          L{sp.ratings.legibility} · C{sp.ratings.comfort} · ID{sp.ratings.identity}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const idx = stations.findIndex((s) => s.id === sp.stationId);
                              if (idx >= 0) setStationIdx(idx);
                            }}
                            className="px-1.5 py-0.5 border border-white/25 hover:bg-white hover:text-[#050608] font-mono text-[8px] uppercase cursor-pointer"
                          >
                            JUMP
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteLockedModeSpec(sp.stationId)}
                            className="px-1.5 py-0.5 border border-white/15 hover:border-[#f26a56] hover:text-[#f26a56] font-mono text-[8px] uppercase cursor-pointer"
                          >
                            DEL
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        )}

        {/* ── COMPACT NON-DOMINATING BOTTOM CALIBRATION STRIP ── */}
        <div className="pointer-events-auto w-full max-w-[1160px] border border-white/24 bg-[#07090d]/95 text-white shadow-[0_20px_60px_rgba(0,0,0,0.82)] p-2.5 sm:p-3 flex flex-col gap-2">
          {/* Row 1: Track Switcher + Inquiry Guidance + Diagnostics */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 pb-2">
            <div className="flex items-center gap-1">
              {(
                [
                  ['all', `ALL (${CALIBRATION_STATIONS.length})`],
                  ['engines', '13 ENGINES'],
                  ['lenses', '6 LENSES'],
                  ['projections', '2D & FABRICS'],
                ] as [TourTrackId, string][]
              ).map(([tid, lbl]) => (
                <button
                  key={tid}
                  type="button"
                  onClick={() => {
                    playSfx('tick');
                    setTrack(tid);
                    setStationIdx(0);
                  }}
                  className={`px-2 py-0.5 border font-mono text-[8.5px] font-bold uppercase cursor-pointer transition-colors ${
                    track === tid
                      ? 'bg-white text-[#050608] border-white'
                      : 'border-white/20 text-white/65 hover:text-white'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex-1 min-w-[200px] font-mono text-[9.5px] text-white/80 truncate">
              <Sparkles className="w-3 h-3 inline mr-1 text-[#f3c978]" />
              {station.inquiryPrompt}
            </div>

            <div className="font-mono text-[8.5px] uppercase text-white/65 flex items-center gap-2">
              <span>{metrics.cellPx}PX CELL</span>
              <span>·</span>
              <span style={{ color: verdictColor }}>{metrics.diagnostics[0]}</span>
            </div>
          </div>

          {/* Row 2: Live Micro-Tuning Sliders */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-center">
            <label className="flex flex-col gap-0.5 font-mono text-[8.5px] uppercase text-white/70">
              <span className="flex justify-between">
                <span>DENSITY</span>
                <span className="text-white tabular-nums">{Math.round(visualFilter.density * 100)}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={visualFilter.density}
                onChange={(e) => onPatchVisualFilter({ density: Number(e.target.value) })}
                className="accent-[#f3c978] h-1.5 cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-0.5 font-mono text-[8.5px] uppercase text-white/70">
              <span className="flex justify-between">
                <span>CONTRAST</span>
                <span className="text-white tabular-nums">{visualFilter.contrast.toFixed(2)}</span>
              </span>
              <input
                type="range"
                min={0.6}
                max={2.4}
                step={0.05}
                value={visualFilter.contrast}
                onChange={(e) => onPatchVisualFilter({ contrast: Number(e.target.value) })}
                className="accent-[#f3c978] h-1.5 cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-0.5 font-mono text-[8.5px] uppercase text-white/70">
              <span className="flex justify-between">
                <span>EXPOSURE</span>
                <span className="text-white tabular-nums">
                  {visualFilter.exposure >= 0 ? '+' : ''}
                  {visualFilter.exposure.toFixed(1)} EV
                </span>
              </span>
              <input
                type="range"
                min={-1.6}
                max={1.6}
                step={0.1}
                value={visualFilter.exposure}
                onChange={(e) => onPatchVisualFilter({ exposure: Number(e.target.value) })}
                className="accent-[#f3c978] h-1.5 cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-0.5 font-mono text-[8.5px] uppercase text-white/70">
              <span className="flex justify-between">
                <span>GLOW</span>
                <span className="text-white tabular-nums">{Math.round(visualFilter.glow * 100)}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={visualFilter.glow}
                onChange={(e) => onPatchVisualFilter({ glow: Number(e.target.value) })}
                className="accent-[#f3c978] h-1.5 cursor-pointer"
              />
            </label>

            <label className="flex flex-col gap-0.5 font-mono text-[8.5px] uppercase text-white/70">
              <span className="flex justify-between">
                <span>UNDER-IMG</span>
                <span className="text-white tabular-nums">{Math.round(visualFilter.underImage * 100)}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={0.6}
                step={0.02}
                value={visualFilter.underImage}
                onChange={(e) => onPatchVisualFilter({ underImage: Number(e.target.value) })}
                className="accent-[#f3c978] h-1.5 cursor-pointer"
              />
            </label>
          </div>

          {/* Row 3: Empiric Human Verdict + Step & Lock Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/12">
            {/* Compact 1-5 Empiric Rating Pills */}
            <div className="flex flex-wrap items-center gap-3">
              {(
                [
                  ['LEG', legibility, setLegibility],
                  ['CMFT', comfort, setComfort],
                  ['ID', identity, setIdentity],
                ] as [string, number, React.Dispatch<React.SetStateAction<number>>][]
              ).map(([lbl, val, setter]) => (
                <div key={lbl} className="flex items-center gap-1 font-mono text-[8.5px]">
                  <span className="text-white/55">{lbl}</span>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        playSfx('tick');
                        setter(n);
                      }}
                      className={`w-5 h-5 border font-bold cursor-pointer transition-colors ${
                        val === n
                          ? 'bg-[#f3c978] text-[#050608] border-[#f3c978]'
                          : 'border-white/20 text-white/60 hover:border-white'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              ))}

              {/* Artifact Flags */}
              <div className="hidden lg:flex items-center gap-1">
                {LEGIBILITY_ARTIFACT_TAGS.slice(0, 4).map((tag) => {
                  const active = artifacts.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => toggleArtifact(tag.id)}
                      className={`px-1.5 py-0.5 border font-mono text-[8px] uppercase cursor-pointer ${
                        active
                          ? tag.id === 'clean'
                            ? 'bg-[#8ee6a8] text-[#050608] border-[#8ee6a8]'
                            : 'bg-[#f26a56] text-white border-[#f26a56]'
                          : 'border-white/20 text-white/55 hover:text-white'
                      }`}
                    >
                      {tag.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Navigation & Lock Actions */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  playSfx('tick');
                  applyStation(safeIdx, false);
                }}
                title="Reset station to factory default"
                className="px-2 py-1 border border-white/25 hover:border-white text-white/75 hover:text-white font-mono text-[9px] uppercase flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span className="hidden sm:inline">DEFAULT</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playSfx('tick');
                  setStationIdx((i) => (i - 1 + stations.length) % stations.length);
                }}
                title="Previous Station (←)"
                className="px-2 py-1 border border-white/25 hover:bg-white hover:text-[#050608] font-mono text-[9.5px] font-bold uppercase flex items-center gap-0.5 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>PREV</span>
              </button>

              <button
                type="button"
                onClick={handleLockAndAdvance}
                title="Lock Ideal Spec for this Mode and jump to next (Enter)"
                className="px-3 py-1 bg-[#8ee6a8] text-[#050608] hover:bg-[#f3c978] font-mono text-[9.5px] font-bold uppercase tracking-[0.08em] flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Lock className="w-3 h-3" />
                <span>LOCK SPEC &amp; NEXT</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  playSfx('tick');
                  setStationIdx((i) => (i + 1) % stations.length);
                }}
                title="Next Station (→)"
                className="px-2 py-1 border border-white/25 hover:bg-white hover:text-[#050608] font-mono text-[9.5px] font-bold uppercase flex items-center gap-0.5 cursor-pointer"
              >
                <span>NEXT</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
