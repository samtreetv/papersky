// DeckAstrolabeOverlay: Ace Engine Card fly-in into a radial astronomical spoke wheel
// floating directly over the live 3D Paper Sky (zero opaque fullscreen blackout).
// Strictly inherits the active visual engine's cardTheme hairline stock & typography.

import React, { useEffect, useMemo, useState } from 'react';
import {
  DECK_PATHWAY_STATIONS,
  DeckPathwaySlot,
  DeckRecipe,
  getColorPaletteMeta,
  getStructuralEngineMeta,
  getWorldMapMeta,
} from '../engine/deckSystem';
import { PaperSkyVisualStyle } from '../engine/paperSky/CardAtlasShader';
import { getPhysicsProfile } from '../engine/paperSky/physicsProfiles';
import { getVisualFilterMeta } from '../engine/visualFilters';
import { getPlayingCardTheme } from './playingCardThemes';

export interface DeckAstrolabeOverlayProps {
  open: boolean;
  recipe: DeckRecipe;
  paperSkyStyle: PaperSkyVisualStyle;
  solidifiedSlots: number[];
  onClose: () => void;
  onSelectStation: (slot: DeckPathwaySlot) => void;
  onOpenChamber: (slot: DeckPathwaySlot) => void;
  onOpenSolitaire: () => void;
  onOpenRug: () => void;
}

export const DeckAstrolabeOverlay: React.FC<DeckAstrolabeOverlayProps> = ({
  open,
  recipe,
  paperSkyStyle,
  solidifiedSlots,
  onClose,
  onSelectStation,
  onOpenChamber,
  onOpenSolitaire,
  onOpenRug,
}) => {
  const [entered, setEntered] = useState(false);

  const cardTheme = useMemo(() => getPlayingCardTheme(paperSkyStyle), [paperSkyStyle]);

  useEffect(() => {
    if (!open) {
      setEntered(false);
      return;
    }
    const id = requestAnimationFrame(() => setEntered(true));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const engineMeta = getStructuralEngineMeta(recipe.engine);
  const paletteMeta = getColorPaletteMeta(recipe.palette);
  const lensMeta = getVisualFilterMeta(recipe.lens);
  const mapMeta = getWorldMapMeta(recipe.worldMap);
  const physicsMeta = getPhysicsProfile(recipe.physicsProfile);

  const valueForSlot = (slot: DeckPathwaySlot): string => {
    switch (slot) {
      case 0:
        return engineMeta.shortLabel;
      case 1:
        return paletteMeta.shortLabel;
      case 2:
        return lensMeta.shortLabel;
      case 3:
        return mapMeta.name;
      case 4:
        return `${recipe.weather[0].toUpperCase()}${recipe.weather.slice(1)} · ${Math.floor(recipe.timeOfDay)}:00`;
      case 5:
        return physicsMeta.shortLabel;
    }
  };

  const stockSurface: React.CSSProperties = {
    backgroundColor: cardTheme.stockBg,
    color: cardTheme.ink,
    borderColor: cardTheme.border,
  };

  const activeSurface: React.CSSProperties = {
    backgroundColor: cardTheme.activeBg,
    color: cardTheme.activeInk,
    borderColor: cardTheme.activeBg,
  };

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-none flex flex-col items-center justify-between p-4 sm:p-6 transition-opacity duration-300"
      style={{
        opacity: entered ? 1 : 0,
        background: cardTheme.isDark
          ? 'radial-gradient(circle at 50% 50%, rgba(6,8,14,0.34) 0%, rgba(6,8,14,0.12) 62%, rgba(6,8,14,0.0) 100%)'
          : 'radial-gradient(circle at 50% 50%, rgba(244,239,228,0.26) 0%, rgba(244,239,228,0.08) 62%, rgba(244,239,228,0.0) 100%)',
      }}
      role="dialog"
      aria-label="Deck Astrolabe"
    >
      {/* Top Bar (Hairline floating cardTheme strip — sky visible all around) */}
      <div
        style={stockSurface}
        className="pointer-events-auto w-full max-w-4xl border px-3.5 py-2 backdrop-blur-md flex items-center justify-between gap-3"
      >
        <div className="flex items-baseline gap-3 min-w-0">
          <span className="font-display text-base sm:text-lg tracking-tight truncate">
            Deck Astrolabe
          </span>
          <span
            style={{ color: cardTheme.mutedInk }}
            className="font-mono text-[10.5px] tabular-nums whitespace-nowrap"
          >
            {solidifiedSlots.length}/6 solidified · {mapMeta.name}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSolitaire}
            style={{
              backgroundColor: cardTheme.subtleBg,
              color: cardTheme.ink,
              borderColor: cardTheme.subtleBorder,
            }}
            className="px-2.5 py-1 border text-[11px] font-mono uppercase whitespace-nowrap cursor-pointer"
          >
            Solitaire
          </button>
          <button
            type="button"
            onClick={onOpenRug}
            style={{
              backgroundColor: cardTheme.subtleBg,
              color: cardTheme.ink,
              borderColor: cardTheme.subtleBorder,
            }}
            className="px-2.5 py-1 border text-[11px] font-mono uppercase whitespace-nowrap cursor-pointer"
          >
            Optical Folio
          </button>
          <button
            type="button"
            onClick={onClose}
            style={activeSurface}
            className="px-2.5 py-1 border text-[11px] font-mono uppercase whitespace-nowrap cursor-pointer"
          >
            Fly
          </button>
        </div>
      </div>

      {/* Central Radial Astrolabe Wheel + Ace of Engines Medallion */}
      <div className="relative w-full max-w-[540px] aspect-square max-h-[68vh] flex items-center justify-center my-2">
        <svg
          viewBox="-260 -260 520 520"
          className="w-full h-full select-none overflow-visible pointer-events-none"
          aria-hidden="true"
        >
          {/* Outer celestial rings */}
          <circle
            cx="0"
            cy="0"
            r="232"
            fill="none"
            stroke={cardTheme.border}
            strokeOpacity="0.45"
            strokeWidth="1"
          />
          <circle
            cx="0"
            cy="0"
            r="176"
            fill="none"
            stroke={cardTheme.border}
            strokeOpacity="0.32"
            strokeWidth="1"
            strokeDasharray="3 5"
          />
          <circle
            cx="0"
            cy="0"
            r="96"
            fill="none"
            stroke={cardTheme.suitRed}
            strokeOpacity="0.52"
            strokeWidth="1.1"
          />

          {/* 12 Lunar phase pips around the outer ring */}
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
            const px = Math.cos(a) * 206;
            const py = Math.sin(a) * 206;
            return (
              <g key={i} transform={`translate(${px}, ${py})`}>
                <circle
                  r="6"
                  fill={cardTheme.stockBg}
                  stroke={cardTheme.border}
                  strokeWidth="0.9"
                />
                {i > 0 && i < 11 && (
                  <path
                    d="M 0 -6 A 6 6 0 0 1 0 6 Z"
                    fill={cardTheme.ink}
                    fillOpacity="0.65"
                    transform={`rotate(${i * 30})`}
                  />
                )}
              </g>
            );
          })}

          {/* 16-pointed radiant compass star behind the Ace card */}
          {Array.from({ length: 16 }).map((_, i) => {
            const a = (i / 16) * Math.PI * 2;
            const aPrev = a - Math.PI / 16;
            const aNext = a + Math.PI / 16;
            const outerR = i % 2 === 0 ? 114 : 92;
            const innerR = 54;
            const fill =
              i % 2 === 0
                ? `${paletteMeta.threads[2]}40`
                : `${paletteMeta.threads[1]}30`;
            const d = `M ${Math.cos(aPrev) * innerR} ${Math.sin(aPrev) * innerR} L ${Math.cos(a) * outerR} ${Math.sin(a) * outerR} L ${Math.cos(aNext) * innerR} ${Math.sin(aNext) * innerR} Z`;
            return (
              <path
                key={i}
                d={d}
                fill={fill}
                stroke={cardTheme.border}
                strokeOpacity="0.45"
                strokeWidth="0.7"
              />
            );
          })}

          {/* 6 Radial Spokes connecting Ace Center to the 6 Deck Settings */}
          {DECK_PATHWAY_STATIONS.map((st, idx) => {
            const a = (idx / 6) * Math.PI * 2 - Math.PI / 2;
            const x2 = Math.cos(a) * 176;
            const y2 = Math.sin(a) * 176;
            const isSolid = solidifiedSlots.includes(st.slot);
            return (
              <line
                key={st.slot}
                x1="0"
                y1="0"
                x2={x2}
                y2={y2}
                stroke={isSolid ? cardTheme.suitRed : cardTheme.border}
                strokeOpacity={isSolid ? '0.85' : '0.45'}
                strokeWidth={isSolid ? '1.5' : '1'}
              />
            );
          })}
        </svg>

        {/* Central Ace of Engines Card */}
        <button
          type="button"
          onClick={() => onOpenChamber(0)}
          style={{
            ...stockSurface,
            transform: entered ? 'scale(1) translateY(0)' : 'scale(0.72) translateY(18px)',
          }}
          className="pointer-events-auto absolute w-28 sm:w-32 h-36 sm:h-40 flex flex-col justify-between p-2.5 text-left border shadow-lg backdrop-blur-md hover:scale-105 transition-all duration-400 cursor-pointer"
        >
          <div
            style={{ color: cardTheme.suitRed }}
            className="flex items-center justify-between font-mono text-[10px] font-bold"
          >
            <span>A♠</span>
            <span>ACE</span>
          </div>
          <div className="text-center">
            <div className="font-display text-sm sm:text-base leading-tight">
              {engineMeta.shortLabel}
            </div>
            <div className="mt-1.5 flex items-center justify-center gap-1">
              {paletteMeta.threads.map((hex, i) => (
                <span
                  key={i}
                  className="w-2.5 h-2.5 border"
                  style={{ backgroundColor: hex, borderColor: cardTheme.innerRule }}
                />
              ))}
            </div>
          </div>
          <div
            style={{ color: cardTheme.mutedInk }}
            className="text-[9px] font-mono uppercase tracking-wider text-center"
          >
            Open Chamber
          </div>
        </button>

        {/* 6 Interactive Spoke Station Cards */}
        {DECK_PATHWAY_STATIONS.map((st, idx) => {
          const a = (idx / 6) * Math.PI * 2 - Math.PI / 2;
          const pctX = 50 + Math.cos(a) * 38.5;
          const pctY = 50 + Math.sin(a) * 38.5;
          const isSolid = solidifiedSlots.includes(st.slot);

          return (
            <div
              key={st.slot}
              className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-400"
              style={{
                left: `${pctX}%`,
                top: `${pctY}%`,
                transitionDelay: `${idx * 40}ms`,
                opacity: entered ? 1 : 0,
              }}
            >
              <button
                type="button"
                onClick={() => onSelectStation(st.slot)}
                style={{
                  backgroundColor: cardTheme.stockBg,
                  color: cardTheme.ink,
                  borderColor: isSolid ? cardTheme.suitRed : cardTheme.border,
                }}
                className="group w-28 sm:w-32 px-2.5 py-2 text-left border backdrop-blur-md shadow-md hover:-translate-y-0.5 transition-all cursor-pointer"
              >
                <div
                  style={{ color: cardTheme.mutedInk }}
                  className="flex items-center justify-between font-mono text-[10px]"
                >
                  <span>
                    {st.rank}
                    {st.suit}
                  </span>
                  <span style={{ color: isSolid ? cardTheme.suitRed : cardTheme.mutedInk }}>
                    0{st.slot + 1}
                  </span>
                </div>
                <div className="mt-0.5 text-[11px] font-semibold leading-tight truncate">
                  {st.title}
                </div>
                <div
                  style={{ color: cardTheme.mutedInk }}
                  className="mt-0.5 font-mono text-[10px] truncate"
                >
                  {valueForSlot(st.slot)}
                </div>
              </button>
            </div>
          );
        })}
      </div>

      {/* Bottom Floating Action Strip */}
      <div
        style={stockSurface}
        className="pointer-events-auto border px-3 py-2 backdrop-blur-md flex flex-wrap items-center justify-center gap-2.5 text-[11px]"
      >
        <button
          type="button"
          onClick={() => onOpenChamber(0)}
          style={activeSurface}
          className="px-3.5 py-1.5 border text-[11.5px] font-semibold whitespace-nowrap cursor-pointer"
        >
          Unfold 7-Plane Chamber
        </button>
        <button
          type="button"
          onClick={onOpenSolitaire}
          style={{
            backgroundColor: cardTheme.subtleBg,
            color: cardTheme.ink,
            borderColor: cardTheme.subtleBorder,
          }}
          className="px-3.5 py-1.5 border text-[11.5px] font-medium whitespace-nowrap cursor-pointer"
        >
          Review &amp; Make Room
        </button>
        <span
          style={{ color: cardTheme.mutedInk }}
          className="font-mono text-[10px] hidden sm:inline"
        >
          Click any spoke to land on its card · Esc to fly
        </span>
      </div>
    </div>
  );
};
