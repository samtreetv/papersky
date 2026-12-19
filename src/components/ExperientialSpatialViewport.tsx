// ExperientialSpatialViewport:
// Full-bleed (100vw x 100vh) native experiential viewport projection for Path A + Path B.
// Renders an edge-to-edge living 2D Spatial-Glyph (locked 1-byte 64x24 predetermined grammar)
// OR integer-scaled 16-ink Oklab dithered viewport with zero floating HUD chrome.

import React, { useEffect, useMemo, useRef } from 'react';
import {
  OklabInkDitherer,
  SpatialInput,
  SpatialLabConfig,
  SpatialPhysicsState,
  WeightroomTelemetry,
  WorldRoom2DContext,
  buildThresholdTable,
  createInitialSpatialPhysics,
  getPointillismTiles,
  renderOklabSpatialCanvas,
  spawnRigidBody,
  stepSpatialPhysics,
  synthesizeQuantizedGlyphFrame,
  triggerSeismicQuake,
} from '../engine/spatialGlyphEngine';

export interface SpatialActionSignal {
  seq: number;
  kind: 'spawn-box' | 'spawn-disc' | 'quake' | 'reset';
}

export interface ExperientialSpatialViewportProps {
  active: boolean;
  projectionMode: 'oklab' | 'glyph2d';
  config: SpatialLabConfig;
  worldCtx: WorldRoom2DContext;
  menuOpen: boolean;
  pointillismActive: boolean;
  invert: boolean;
  actionSignal: SpatialActionSignal | null;
  onTelemetry: (telemetry: WeightroomTelemetry) => void;
}

const GRID_COLS = 64;
const GRID_ROWS = 24;

export const ExperientialSpatialViewport: React.FC<ExperientialSpatialViewportProps> = ({
  active,
  projectionMode,
  config,
  worldCtx,
  menuOpen,
  pointillismActive,
  invert,
  actionSignal,
  onTelemetry,
}) => {
  const glyphCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const oklabCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const physicsRef = useRef<SpatialPhysicsState>(createInitialSpatialPhysics());
  const dithererRef = useRef<OklabInkDitherer>(new OklabInkDitherer());
  const thresholdRef = useRef<Float32Array>(buildThresholdTable(config.ditherKernel));
  const prevPackedRef = useRef<Uint8Array | null>(null);
  const lastTelemetryMsRef = useRef<number>(0);
  const keysRef = useRef<Set<string>>(new Set());
  const dragRef = useRef<{ active: boolean; steer: number; vertical: number }>({
    active: false,
    steer: 0,
    vertical: 0,
  });

  const configRef = useRef(config);
  configRef.current = config;
  const worldCtxRef = useRef(worldCtx);
  worldCtxRef.current = worldCtx;
  const projectionRef = useRef(projectionMode);
  projectionRef.current = projectionMode;
  const invertRef = useRef(invert);
  invertRef.current = invert;
  const menuOpenRef = useRef(menuOpen);
  menuOpenRef.current = menuOpen;
  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;

  // Rebuild dither threshold table when kernel changes
  useEffect(() => {
    buildThresholdTable(config.ditherKernel, thresholdRef.current);
  }, [config.ditherKernel]);

  // Reset player position softly when switching world rooms
  useEffect(() => {
    const st = physicsRef.current;
    st.px = 0.34;
    st.py = worldCtx.worldMap === 'masada' ? 0.38 : 0.54;
    st.pvx = 0;
    st.pvy = 0;
    st.splash = 0;
    prevPackedRef.current = null;
  }, [worldCtx.realm, worldCtx.worldMap]);

  // Respond to imperative solver actions from PerspectiveMenu & Paper Sky Deck Cards
  useEffect(() => {
    if (!actionSignal) return;
    const st = physicsRef.current;
    if (actionSignal.kind === 'spawn-box') spawnRigidBody(st, 'box');
    else if (actionSignal.kind === 'spawn-disc') spawnRigidBody(st, 'disc');
    else if (actionSignal.kind === 'quake') triggerSeismicQuake(st);
    else if (actionSignal.kind === 'reset') {
      physicsRef.current = createInitialSpatialPhysics();
      prevPackedRef.current = null;
    }
  }, [actionSignal]);

  // Live experiential keyboard steering when active & menu closed
  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (menuOpenRef.current) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (
        [
          'KeyW',
          'KeyA',
          'KeyS',
          'KeyD',
          'ArrowUp',
          'ArrowDown',
          'ArrowLeft',
          'ArrowRight',
          'Space',
          'ShiftLeft',
          'ShiftRight',
        ].includes(e.code)
      ) {
        if (e.code === 'Space' || e.code.startsWith('Arrow')) {
          e.preventDefault();
        }
        keysRef.current.add(e.code);
      } else if (e.code === 'KeyR' && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
        physicsRef.current = createInitialSpatialPhysics();
        prevPackedRef.current = null;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };
    const onBlur = () => {
      keysRef.current.clear();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [active]);

  const pointillismTiles = useMemo(
    () => (pointillismActive ? getPointillismTiles(invert) : null),
    [pointillismActive, invert],
  );

  // Main fixed-step 60Hz experiential simulation & full-bleed renderer
  useEffect(() => {
    if (!active) return;
    let rafId = 0;
    let lastTime = performance.now();
    let acc = 0;
    const FIXED_DT = 1 / 60;

    const tick = (now: number) => {
      const elapsed = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      acc += elapsed;

      const cfg: SpatialLabConfig = {
        ...configRef.current,
        invert: invertRef.current,
        viewMode: projectionRef.current === 'oklab' ? 'oklab' : 'glyph',
      };
      const wCtx = worldCtxRef.current;
      const keys = keysRef.current;
      const drag = dragRef.current;

      const keySteer =
        (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) -
        (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
      const keyVert =
        (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) -
        (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);

      const input: SpatialInput = {
        steer: drag.active ? drag.steer : keySteer,
        vertical: drag.active ? drag.vertical : keyVert,
        throttle: keys.has('KeyW') || keys.has('ArrowUp'),
        brake: keys.has('KeyS') || keys.has('ArrowDown'),
        lift: keys.has('KeyL'),
        action: keys.has('Space'),
        dive: keys.has('ShiftLeft') || keys.has('ShiftRight'),
      };

      while (acc >= FIXED_DT) {
        stepSpatialPhysics(physicsRef.current, cfg, input, wCtx);
        acc -= FIXED_DT;
      }

      // Always synthesize locked 1-byte glyph frame for Weightroom telemetry & glyph rendering
      const frame = synthesizeQuantizedGlyphFrame(
        physicsRef.current,
        cfg,
        GRID_COLS,
        GRID_ROWS,
        wCtx,
        prevPackedRef.current,
      );
      prevPackedRef.current = frame.packedBytes;

      // Render active full-bleed projection canvas
      if (projectionRef.current === 'glyph2d') {
        const canvas = glyphCanvasRef.current;
        if (canvas) {
          const dpr = Math.min(2, window.devicePixelRatio || 1);
          const cssW = canvas.clientWidth || window.innerWidth;
          const cssH = canvas.clientHeight || window.innerHeight;
          const pixW = Math.max(1, Math.round(cssW * dpr));
          const pixH = Math.max(1, Math.round(cssH * dpr));
          if (canvas.width !== pixW || canvas.height !== pixH) {
            canvas.width = pixW;
            canvas.height = pixH;
          }
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.save();
            ctx.scale(dpr, dpr);

            // Clean negative-space ground canvas honoring Inverse Polarity
            const isPaperPreset = cfg.inkPreset === 'Paper';
            const paperBg = isPaperPreset ? '#f4f1ea' : '#0b0c10';
            const invertedBg = isPaperPreset ? '#0c0d11' : '#f4f1ea';
            ctx.fillStyle = cfg.invert ? invertedBg : paperBg;
            ctx.fillRect(0, 0, cssW, cssH);

            // Generous margin leaving clean space for the single quiet top-left Menu trigger
            const padX = Math.max(16, Math.round(cssW * 0.032));
            const padTop = 52;
            const padBottom = 24;
            const availW = Math.max(200, cssW - padX * 2);
            const availH = Math.max(160, cssH - padTop - padBottom);
            const cellW = availW / frame.cols;
            const cellH = availH / frame.rows;
            const fontSize = Math.max(10, Math.min(cellH * 0.9, cellW * 1.58));

            ctx.font = `500 ${fontSize.toFixed(1)}px ui-monospace, SFMono-Regular, "IBM Plex Mono", Menlo, monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';

            for (let r = 0; r < frame.rows; r++) {
              const line = frame.lines[r];
              const cy = padTop + (r + 0.5) * cellH;
              for (let c = 0; c < frame.cols; c++) {
                const ch = line[c];
                if (!ch || ch === ' ') continue;
                const idx = r * frame.cols + c;
                ctx.fillStyle = frame.colors[idx];
                ctx.fillText(ch, padX + (c + 0.5) * cellW, cy);
              }
            }
            ctx.restore();
          }
        }
      } else {
        const canvas = oklabCanvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            renderOklabSpatialCanvas(
              ctx,
              physicsRef.current,
              cfg,
              dithererRef.current,
              thresholdRef.current,
              wCtx,
            );
          }
        }
      }

      // Throttled telemetry dispatch (~8 Hz) for Weightroom HUD inside PerspectiveMenu
      if (now - lastTelemetryMsRef.current > 125) {
        lastTelemetryMsRef.current = now;
        onTelemetryRef.current(frame.telemetry);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [active]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (menuOpen) return;
    if (config.solver === 'rigid2d') {
      spawnRigidBody(physicsRef.current, e.shiftKey ? 'disc' : 'box');
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    dragRef.current = { active: true, steer: nx, vertical: ny };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || menuOpen) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    dragRef.current.steer = Math.max(-1, Math.min(1, nx));
    dragRef.current.vertical = Math.max(-1, Math.min(1, ny));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
    dragRef.current.steer = 0;
    dragRef.current.vertical = 0;
  };

  if (!active) return null;

  return (
    <div
      className="fixed inset-0 z-[26] w-screen h-screen overflow-hidden select-none touch-none"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={{
        backgroundImage: pointillismTiles?.grain,
      }}
    >
      {/* Full-Bleed 2D Predetermined Spatial-Glyph Canvas */}
      <canvas
        ref={glyphCanvasRef}
        className={`w-full h-full block ${projectionMode === 'glyph2d' ? 'opacity-100' : 'hidden'}`}
      />

      {/* Full-Bleed Integer-Scaled 16-Ink Oklab Optical Canvas */}
      <canvas
        ref={oklabCanvasRef}
        className={`w-full h-full block [image-rendering:pixelated] ${
          projectionMode === 'oklab' ? 'opacity-100' : 'hidden'
        }`}
      />
    </div>
  );
};
