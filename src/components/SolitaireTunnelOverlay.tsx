// SolitaireTunnelOverlay:
// Stage 1 ('solitaire'): Floating Solitaire review spread of all 6 deck cards directly over
//   the live 3D Paper Sky (zero opaque fullscreen blackout), inheriting active cardTheme stock.
// Stage 2 ('tunnel'): Intentional Screenshot 2026-11-22 7-plane black-void perspective room
//   assembly opening a luminous central tunnel directly into the selected World Map Room.

import React, { useEffect, useMemo, useState } from 'react';
import {
  DECK_PATHWAY_STATIONS,
  DeckPathwaySlot,
  DeckRecipe,
  encodeDeckCode,
  getColorPaletteMeta,
  getStructuralEngineMeta,
  getWorldMapMeta,
} from '../engine/deckSystem';
import { PaperSkyVisualStyle } from '../engine/paperSky/CardAtlasShader';
import { getPhysicsProfile } from '../engine/paperSky/physicsProfiles';
import { getVisualFilterMeta } from '../engine/visualFilters';
import { getPlayingCardTheme } from './playingCardThemes';

export interface SolitaireTunnelOverlayProps {
  mode: 'closed' | 'solitaire' | 'tunnel';
  recipe: DeckRecipe;
  paperSkyStyle: PaperSkyVisualStyle;
  solidifiedSlots: number[];
  onClose: () => void;
  onEditSlot: (slot: DeckPathwaySlot) => void;
  onBeginMakeRoom: () => void;
  onEnterRoom: () => void;
  onOpenRug: () => void;
}

export const SolitaireTunnelOverlay: React.FC<SolitaireTunnelOverlayProps> = ({
  mode,
  recipe,
  paperSkyStyle,
  solidifiedSlots,
  onClose,
  onEditSlot,
  onBeginMakeRoom,
  onEnterRoom,
  onOpenRug,
}) => {
  const [assembled, setAssembled] = useState(false);
  const cardTheme = useMemo(() => getPlayingCardTheme(paperSkyStyle), [paperSkyStyle]);

  useEffect(() => {
    if (mode !== 'tunnel') {
      setAssembled(false);
      return;
    }
    const timer = window.setTimeout(() => setAssembled(true), 60);
    return () => window.clearTimeout(timer);
  }, [mode]);

  useEffect(() => {
    if (mode === 'closed') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, onClose]);

  if (mode === 'closed') return null;

  const engineMeta = getStructuralEngineMeta(recipe.engine);
  const paletteMeta = getColorPaletteMeta(recipe.palette);
  const lensMeta = getVisualFilterMeta(recipe.lens);
  const mapMeta = getWorldMapMeta(recipe.worldMap);
  const physicsMeta = getPhysicsProfile(recipe.physicsProfile);
  const deckCode = encodeDeckCode(recipe);

  const cardDetails = [
    {
      slot: 0 as DeckPathwaySlot,
      value: engineMeta.label,
      sub: engineMeta.note,
      accent: engineMeta.swatch,
    },
    {
      slot: 1 as DeckPathwaySlot,
      value: paletteMeta.label,
      sub: paletteMeta.note,
      accent: paletteMeta.threads[2],
    },
    {
      slot: 2 as DeckPathwaySlot,
      value: lensMeta.title,
      sub:
        recipe.lens === 'ascii'
          ? `Glyphs: ${recipe.glyphSet} · Bloom ${Math.round(recipe.glow * 100)}%`
          : lensMeta.summary,
      accent: paletteMeta.threads[1],
    },
    {
      slot: 3 as DeckPathwaySlot,
      value: `${mapMeta.name} · ${mapMeta.element}`,
      sub: mapMeta.subtitle,
      accent: mapMeta.accentHex,
    },
    {
      slot: 4 as DeckPathwaySlot,
      value: `${recipe.weather[0].toUpperCase()}${recipe.weather.slice(1)} · ${Math.floor(recipe.timeOfDay)}:00`,
      sub: `Wind ${Math.round(recipe.wind * 100)}% · Atmospheric lighting`,
      accent: mapMeta.skyHex,
    },
    {
      slot: 5 as DeckPathwaySlot,
      value: physicsMeta.label,
      sub: `${physicsMeta.solverTitle} · ${recipe.soundEnabled ? 'Audio On' : 'Quiet'}`,
      accent: paletteMeta.threads[2],
    },
  ];

  // ── STAGE 1: FLOATING SOLITAIRE REVIEW SPREAD (Sky remains alive behind cards) ──
  if (mode === 'solitaire') {
    const stockStyle: React.CSSProperties = {
      backgroundColor: cardTheme.stockBg,
      color: cardTheme.ink,
      borderColor: cardTheme.border,
    };
    const activeStyle: React.CSSProperties = {
      backgroundColor: cardTheme.activeBg,
      color: cardTheme.activeInk,
      borderColor: cardTheme.activeBg,
    };
    const subtleStyle: React.CSSProperties = {
      backgroundColor: cardTheme.subtleBg,
      color: cardTheme.ink,
      borderColor: cardTheme.subtleBorder,
    };

    return (
      <div
        className="fixed inset-0 z-50 pointer-events-none flex flex-col justify-between p-4 sm:p-6 overflow-y-auto"
        role="dialog"
        aria-label="Solitaire Deck Review"
      >
        {/* Top Floating Header Strip */}
        <div
          style={stockStyle}
          className="pointer-events-auto w-full max-w-5xl mx-auto border px-4 py-2.5 backdrop-blur-md flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl leading-tight">
              Your Deck Spread
            </h2>
            <p
              style={{ color: cardTheme.mutedInk }}
              className="font-mono text-[10.5px] mt-0.5 tabular-nums truncate"
            >
              {deckCode} · {solidifiedSlots.length}/6 solidified · click any card to jump back &amp; edit
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenRug}
              style={subtleStyle}
              className="px-3 py-1.5 border text-[11px] font-mono uppercase whitespace-nowrap cursor-pointer"
            >
              Optical Folio
            </button>
            <button
              type="button"
              onClick={onClose}
              style={activeStyle}
              className="px-3 py-1.5 border text-[11px] font-mono uppercase whitespace-nowrap cursor-pointer"
            >
              Back to Sky
            </button>
          </div>
        </div>

        {/* Floating Solitaire Cascade Row — live 3D sky breathes between cards */}
        <div className="pointer-events-auto w-full max-w-5xl mx-auto my-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-3.5">
          {DECK_PATHWAY_STATIONS.map((station, idx) => {
            const detail = cardDetails[idx];
            const isSolid = solidifiedSlots.includes(station.slot);
            return (
              <button
                key={station.slot}
                type="button"
                onClick={() => onEditSlot(station.slot)}
                className="group relative flex flex-col justify-between min-h-[205px] sm:min-h-[240px] p-3 text-left border backdrop-blur-md shadow-lg transition-all duration-300 hover:-translate-y-2 cursor-pointer"
                style={{
                  backgroundColor: cardTheme.stockBg,
                  color: cardTheme.ink,
                  borderColor: isSolid ? cardTheme.suitRed : cardTheme.border,
                  transform: `translateY(${(idx % 2) * 10}px)`,
                }}
              >
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span style={{ color: isSolid ? cardTheme.suitRed : cardTheme.ink }}>
                    {station.rank}
                    {station.suit}
                  </span>
                  <span style={{ color: cardTheme.mutedInk }}>0{station.slot + 1}</span>
                </div>

                <div className="my-2.5">
                  <div
                    className="w-full h-11 mb-2.5 border flex items-center justify-center"
                    style={{
                      borderColor: cardTheme.innerRule,
                      background: `linear-gradient(135deg, ${paletteMeta.threads[0]}, ${detail.accent})`,
                    }}
                  >
                    <span className="font-mono text-[10px] uppercase tracking-widest text-white/95 drop-shadow">
                      {station.shortTitle}
                    </span>
                  </div>
                  <div className="text-xs font-semibold leading-snug">
                    {detail.value}
                  </div>
                  <div
                    style={{ color: cardTheme.mutedInk }}
                    className="mt-1 text-[10px] line-clamp-3 leading-relaxed"
                  >
                    {detail.sub}
                  </div>
                </div>

                <div
                  style={{ borderColor: cardTheme.innerRule }}
                  className="flex items-center justify-between pt-2 border-t font-mono text-[10px]"
                >
                  <span style={{ color: isSolid ? cardTheme.suitRed : cardTheme.mutedInk }}>
                    {isSolid ? 'Locked' : 'Default'}
                  </span>
                  <span style={{ color: cardTheme.ink }} className="opacity-75 group-hover:opacity-100">
                    Edit →
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Bottom Floating Primary CTA Strip */}
        <div
          style={stockStyle}
          className="pointer-events-auto w-full max-w-5xl mx-auto border px-4 py-2.5 backdrop-blur-md flex flex-col sm:flex-row items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 text-xs">
            <div className="flex items-center gap-1">
              {paletteMeta.threads.map((hex, i) => (
                <span
                  key={i}
                  className="w-3 h-3 border"
                  style={{ backgroundColor: hex, borderColor: cardTheme.innerRule }}
                />
              ))}
            </div>
            <span>
              Destination: <strong>{mapMeta.name}</strong> ({mapMeta.element}) · Live {lensMeta.shortLabel} lens
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenRug}
              style={subtleStyle}
              className="px-3.5 py-2 border text-xs font-medium whitespace-nowrap cursor-pointer"
            >
              Weave Rug Card
            </button>
            <button
              type="button"
              onClick={onBeginMakeRoom}
              style={activeStyle}
              className="px-5 py-2 border text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              Make Room →
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── STAGE 2: 7-PLANE BLACK-VOID PERSPECTIVE ROOM ASSEMBLY & CENTRAL TUNNEL ─
  const t0 = paletteMeta.threads[0];
  const t1 = paletteMeta.threads[1];
  const t2 = paletteMeta.threads[2];
  const t3 = paletteMeta.threads[3];

  const planeTransition = 'all 750ms cubic-bezier(0.22, 1, 0.36, 1)';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050608] text-[#f5efe2] overflow-hidden flex flex-col"
      role="dialog"
      aria-label="Room Perspective Tunnel"
    >
      {/* Converging Perspective Sightline Geometry */}
      <svg
        className="pointer-events-none absolute inset-0 w-full h-full"
        viewBox="0 0 1000 600"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <line x1="0" y1="0" x2="415" y2="210" stroke="rgba(245,239,226,0.22)" strokeWidth="1" />
        <line x1="1000" y1="0" x2="585" y2="210" stroke="rgba(245,239,226,0.22)" strokeWidth="1" />
        <line x1="0" y1="600" x2="415" y2="390" stroke="rgba(245,239,226,0.22)" strokeWidth="1" />
        <line x1="1000" y1="600" x2="585" y2="390" stroke="rgba(245,239,226,0.22)" strokeWidth="1" />
        <rect
          x="415"
          y="210"
          width="170"
          height="180"
          fill="none"
          stroke="rgba(244,220,130,0.45)"
          strokeWidth="1.2"
        />
        <rect
          x="445"
          y="240"
          width="110"
          height="120"
          fill="none"
          stroke="rgba(244,220,130,0.26)"
          strokeWidth="1"
        />
        <rect
          x="472"
          y="268"
          width="56"
          height="64"
          fill="none"
          stroke="rgba(244,220,130,0.16)"
          strokeWidth="0.9"
        />
      </svg>

      {/* Minimal Header */}
      <div className="relative z-20 flex items-center justify-between px-5 py-4">
        <div className="font-mono text-[11px] text-[#a5acb8] tabular-nums">
          {deckCode} · {mapMeta.name} ({mapMeta.element}) · {engineMeta.shortLabel} × {paletteMeta.shortLabel}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenRug}
            className="px-3 py-1.5 text-[11px] font-mono uppercase whitespace-nowrap text-[#f4dc82] border border-[#f4dc82]/35 hover:border-[#f4dc82] transition-colors cursor-pointer"
          >
            Optical Folio
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-[11px] font-mono uppercase whitespace-nowrap text-[#d6dce6] border border-white/20 hover:bg-white/10 transition-colors cursor-pointer"
          >
            Cancel
          </button>
        </div>
      </div>

      {/* 7-Plane Perspective Architectural Chamber (Screenshot 2026-11-22 Composition) */}
      <div className="relative flex-1 w-full max-w-6xl mx-auto">
        {/* Ceiling Trapezoid — Card 05 Sky & Weather */}
        <div
          className="absolute left-1/2 top-[4%] w-[44%] h-[21%] -translate-x-1/2 border border-white/25 overflow-hidden flex items-center justify-center"
          style={{
            clipPath: 'polygon(0% 0%, 100% 0%, 88% 100%, 12% 100%)',
            background: `linear-gradient(180deg, ${t0}, ${t1})`,
            transition: planeTransition,
            transform: assembled ? 'translate(-50%, 0)' : 'translate(-50%, -65px) scale(0.84)',
            opacity: assembled ? 0.94 : 0,
          }}
        >
          <div className="text-center font-mono text-[10px] uppercase tracking-widest text-white/90">
            05 Sky · {recipe.weather} · {Math.floor(recipe.timeOfDay)}:00
          </div>
        </div>

        {/* Far-Left Outer Perspective Wall — Card 01 Engine */}
        <div
          className="absolute left-[2%] top-[18%] w-[21%] h-[62%] border border-white/25 overflow-hidden flex items-center justify-center p-3"
          style={{
            clipPath: 'polygon(0% 0%, 100% 18%, 100% 82%, 0% 100%)',
            background: `linear-gradient(135deg, ${t2}, ${t0})`,
            transition: planeTransition,
            transform: assembled ? 'translateX(0)' : 'translateX(-80px) scale(0.86)',
            opacity: assembled ? 0.95 : 0,
          }}
        >
          <div className="text-center font-mono text-[10px] uppercase tracking-wider text-white/95">
            01 Engine
            <div className="font-display text-sm normal-case mt-1">{engineMeta.shortLabel}</div>
          </div>
        </div>

        {/* Mid-Left Inner Wall — Card 02 Palette */}
        <div
          className="absolute left-[25%] top-[32%] w-[15%] h-[35%] border border-white/25 overflow-hidden flex flex-col items-center justify-center p-2"
          style={{
            clipPath: 'polygon(0% 0%, 100% 4%, 100% 96%, 0% 100%)',
            background: `linear-gradient(140deg, ${t3}, ${t1})`,
            transition: planeTransition,
            transitionDelay: '70ms',
            transform: assembled ? 'translateX(0)' : 'translateX(-45px) scale(0.85)',
            opacity: assembled ? 0.95 : 0,
          }}
        >
          <span className="font-mono text-[9px] uppercase text-[#12141a] font-semibold">
            02 Palette
          </span>
          <span className="font-display text-xs text-[#12141a] mt-0.5">{paletteMeta.shortLabel}</span>
        </div>

        {/* CENTRAL ENTRY TUNNEL PORTAL */}
        <button
          type="button"
          onClick={onEnterRoom}
          className="group absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[28%] min-w-[200px] max-w-[280px] aspect-square border-2 border-[#f4dc82]/85 bg-[#090c14] shadow-[0_0_70px_rgba(244,220,130,0.28)] hover:shadow-[0_0_95px_rgba(244,220,130,0.48)] hover:scale-[1.03] transition-all duration-500 flex flex-col items-center justify-center p-4 text-center cursor-pointer z-10"
          style={{
            background: `radial-gradient(circle at 50% 50%, ${mapMeta.accentHex}38 0%, ${t0}dd 65%, #050608 100%)`,
          }}
        >
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#f4dc82]">
            Enter Tunnel
          </span>
          <span className="font-display text-2xl sm:text-3xl text-[#f5efe2] mt-1">
            {mapMeta.name}
          </span>
          <span className="font-mono text-[10px] text-[#c7cfdc] mt-1">
            {mapMeta.element} · ONAROOM Ready
          </span>
          <span className="mt-4 px-4 py-1.5 text-[11px] font-semibold bg-[#f5efe2] text-[#0c0e14] group-hover:bg-white transition-colors">
            Step Inside →
          </span>
        </button>

        {/* Mid-Right Inner Wall — Card 03 Optical Lens */}
        <div
          className="absolute right-[25%] top-[32%] w-[15%] h-[35%] border border-white/25 overflow-hidden flex flex-col items-center justify-center p-2"
          style={{
            clipPath: 'polygon(0% 4%, 100% 0%, 100% 100%, 0% 96%)',
            background: `linear-gradient(220deg, ${t3}, ${t2})`,
            transition: planeTransition,
            transitionDelay: '70ms',
            transform: assembled ? 'translateX(0)' : 'translateX(45px) scale(0.85)',
            opacity: assembled ? 0.95 : 0,
          }}
        >
          <span className="font-mono text-[9px] uppercase text-[#12141a] font-semibold">
            03 Lens
          </span>
          <span className="font-display text-xs text-[#12141a] mt-0.5">{lensMeta.shortLabel}</span>
        </div>

        {/* Far-Right Outer Perspective Wall — Card 04 World Map */}
        <div
          className="absolute right-[2%] top-[18%] w-[21%] h-[62%] border border-white/25 overflow-hidden flex items-center justify-center p-3"
          style={{
            clipPath: 'polygon(0% 18%, 100% 0%, 100% 100%, 0% 82%)',
            background: `linear-gradient(225deg, ${mapMeta.accentHex}, ${t0})`,
            transition: planeTransition,
            transform: assembled ? 'translateX(0)' : 'translateX(80px) scale(0.86)',
            opacity: assembled ? 0.95 : 0,
          }}
        >
          <div className="text-center font-mono text-[10px] uppercase tracking-wider text-white/95">
            04 Map
            <div className="font-display text-sm normal-case mt-1">{mapMeta.name}</div>
          </div>
        </div>

        {/* Floor Trapezoid — Card 06 Physics & Sound */}
        <div
          className="absolute left-1/2 bottom-[5%] w-[44%] h-[20%] -translate-x-1/2 border border-white/25 overflow-hidden flex items-center justify-center"
          style={{
            clipPath: 'polygon(12% 0%, 88% 0%, 100% 100%, 0% 100%)',
            background: `linear-gradient(0deg, ${t2}cc, ${t1}aa)`,
            transition: planeTransition,
            transform: assembled ? 'translate(-50%, 0)' : 'translate(-50%, 65px) scale(0.84)',
            opacity: assembled ? 0.94 : 0,
          }}
        >
          <div className="text-center font-mono text-[10px] uppercase tracking-widest text-white/95">
            06 Feel · {physicsMeta.shortLabel} · {recipe.soundEnabled ? 'Audio On' : 'Quiet'}
          </div>
        </div>
      </div>

      {/* Bottom Whisper */}
      <div className="relative z-20 pb-4 text-center font-mono text-[11px] text-[#9ea6b3]">
        Click the central tunnel to enter {mapMeta.name} with ONAROOM calling &amp; live {lensMeta.shortLabel} optics
      </div>
    </div>
  );
};
