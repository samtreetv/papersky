// VortexWhisperLine: Single razor-thin, completely unboxed bottom spatial whisper line.
// Zero containers, zero bordered pills, zero dark overlays, < 4% viewport height.
// Communicates live 3D Kinetic Card Vortex focus & quiet inline triggers.

import React, { useEffect, useState } from 'react';
import {
  sharedVortexMenuHub,
  type VortexWhisperSnapshot,
} from '../engine/vortexMenuKernel';

export interface VortexWhisperLineProps {
  /** Hide when Portal, Debug Dock, or Legibility Tour is open */
  hidden?: boolean;
  onOpenPortal: () => void;
  onStartTour: () => void;
  onOpenOnaroomStudio: () => void;
  onOpenD4n1a: () => void;
}

export const VortexWhisperLine: React.FC<VortexWhisperLineProps> = ({
  hidden = false,
  onOpenPortal,
  onStartTour,
  onOpenOnaroomStudio,
  onOpenD4n1a,
}) => {
  const [snap, setSnap] = useState<VortexWhisperSnapshot>(() => sharedVortexMenuHub.getSnapshot());

  useEffect(() => sharedVortexMenuHub.subscribe(setSnap), []);

  if (hidden) return null;

  const isLightInk = snap.negativePolarity;
  const textClass = isLightInk
    ? 'text-[#f4eee0]/90 [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]'
    : 'text-[#12151c]/90 [text-shadow:0_1px_6px_rgba(255,253,246,0.92)]';
  const mutedClass = isLightInk ? 'text-[#f4eee0]/58' : 'text-[#12151c]/55';
  const accentClass = isLightInk ? 'text-[#f2c66d]' : 'text-[#b82a24]';

  const focusText = snap.grabbedLabel
    ? `${snap.grabbedLabel}${snap.grabbedValue ? ` · ${snap.grabbedValue}` : ''}`
    : snap.hoveredLabel
      ? `${snap.hoveredLabel}${snap.hoveredValue ? ` · ${snap.hoveredValue}` : ''}${snap.hoveredIsDial ? ' (drag)' : ''}`
      : snap.open
        ? `${snap.domainLabel} · ${snap.inspectRigLabel}`
        : null;

  return (
    <div
      className={`fixed bottom-2.5 inset-x-0 z-[62] pointer-events-none select-none flex items-center justify-center px-4 font-mono text-[10.5px] tracking-[0.12em] uppercase ${textClass}`}
    >
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-1 max-w-full">
        {snap.open ? (
          <>
            <button
              type="button"
              onClick={() => sharedVortexMenuHub.stepDomain(-1)}
              className="cursor-pointer hover:opacity-100 opacity-75 transition-opacity"
              title="Previous Vortex Domain (Left Arrow / Scroll)"
            >
              ←
            </button>
            <span className={`font-bold ${accentClass} truncate max-w-[44vw]`}>
              {focusText}
            </span>
            <button
              type="button"
              onClick={() => sharedVortexMenuHub.stepDomain(1)}
              className="cursor-pointer hover:opacity-100 opacity-75 transition-opacity"
              title="Next Vortex Domain (Right Arrow / Scroll)"
            >
              →
            </button>
            <span className={mutedClass}>·</span>
            <button
              type="button"
              onClick={() => {
                sharedVortexMenuHub.closeToPlay();
                onOpenPortal();
              }}
              className="cursor-pointer hover:opacity-100 opacity-80 transition-opacity"
              title="Switch to Gliding-Floor Portal Menu (M)"
            >
              M Portal
            </button>
            <span className={mutedClass}>·</span>
            <button
              type="button"
              onClick={() => sharedVortexMenuHub.cycleInspectRig()}
              className="cursor-pointer hover:opacity-100 opacity-80 transition-opacity"
              title="Cycle Camera-Rig Inspect (C)"
            >
              C {snap.inspectRigLabel}
            </button>
            <span className={mutedClass}>·</span>
            <button
              type="button"
              onClick={() => sharedVortexMenuHub.triggerPortalLeap()}
              className={`cursor-pointer font-bold hover:opacity-100 opacity-90 transition-opacity ${accentClass}`}
              title="Portal Leap back into live world (Space / V / Click Center)"
            >
              Space Leap
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onOpenPortal}
              className={`cursor-pointer font-bold hover:opacity-100 opacity-90 transition-opacity ${accentClass}`}
              title="Open Gliding-Floor Game Portal Menu (M)"
            >
              M Portal
            </button>
            <span className={mutedClass}>·</span>
            <button
              type="button"
              onClick={() => sharedVortexMenuHub.openVortex()}
              className="cursor-pointer font-bold hover:opacity-100 opacity-85 transition-opacity"
              title="Summon 3D Kinetic Card Vortex (V)"
            >
              V Vortex
            </button>
            <span className={mutedClass}>·</span>
            <button
              type="button"
              onClick={() => sharedVortexMenuHub.cycleInspectRig()}
              className="cursor-pointer hover:opacity-100 opacity-75 transition-opacity"
              title="Cycle Camera-Rig Inspect (C)"
            >
              C Camera Rig
            </button>
            <span className={mutedClass}>·</span>
            <button
              type="button"
              onClick={onStartTour}
              className="cursor-pointer hover:opacity-100 opacity-75 transition-opacity"
              title="Experiential Legibility Tour (T)"
            >
              T Tour
            </button>
            <span className={mutedClass}>·</span>
            <button
              type="button"
              onClick={onOpenOnaroomStudio}
              className="cursor-pointer font-bold hover:opacity-100 opacity-85 transition-opacity"
              title="Open ONAROOM Paper Sky Card Lobby Preview & Patched HTML Exporter"
            >
              ONAROOM Lobby
            </button>
            <span className={mutedClass}>·</span>
            <button
              type="button"
              onClick={onOpenD4n1a}
              className="cursor-pointer font-bold hover:opacity-100 opacity-90 transition-opacity"
              title="Open D4N1A Edition — Call-First Sky Architecture, Chains & Receipt Exporter"
            >
              D4N1A
            </button>
          </>
        )}
      </div>
    </div>
  );
};
