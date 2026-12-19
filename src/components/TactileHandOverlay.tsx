// TactileHandOverlay:
// Live procedural capsule hand reaching cleanly from the nearest viewport edge toward
// the pointer's exact pinch point (center-locked), easing smoothly open -> pinch on press.
// Matches Clean / OpenDoc / Pointillism Dots aesthetics with zero pointer interception.

import React, { useEffect, useRef } from 'react';
import {
  DEFAULT_HAND_KIT_CONFIG,
  HandSkinId,
  HandSleeveId,
  HandStyleId,
  drawHandAsset,
} from '../engine/handKitEngine';

export interface TactileHandOverlayProps {
  active: boolean;
  styleMode: HandStyleId;
  skin?: HandSkinId;
  sleeve?: HandSleeveId;
}

const CANVAS_SIZE = 216;

export const TactileHandOverlay: React.FC<TactileHandOverlayProps> = ({
  active,
  styleMode,
  skin = 'warm',
  sleeve = 'navy',
}) => {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const styleRef = useRef<HandStyleId>(styleMode);
  const skinRef = useRef<HandSkinId>(skin);
  const sleeveRef = useRef<HandSleeveId>(sleeve);

  styleRef.current = styleMode;
  skinRef.current = skin;
  sleeveRef.current = sleeve;

  useEffect(() => {
    if (!active) return;

    const state = {
      visible: false,
      x: window.innerWidth * 0.5,
      y: window.innerHeight * 0.5,
      tx: window.innerWidth * 0.5,
      ty: window.innerHeight * 0.5,
      down: false,
      blend: 0,
      ang: 0,
      lastDrawKey: '',
    };

    const onMove = (e: PointerEvent) => {
      state.tx = e.clientX;
      state.ty = e.clientY;
      if (!state.visible) {
        state.x = e.clientX;
        state.y = e.clientY;
        state.visible = true;
      }
    };
    const onDown = (e: PointerEvent) => {
      state.tx = e.clientX;
      state.ty = e.clientY;
      state.visible = true;
      state.down = true;
    };
    const onUp = () => {
      state.down = false;
    };
    const onLeave = () => {
      state.down = false;
      state.visible = false;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    window.addEventListener('pointercancel', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const wrap = wrapRef.current;
      const canvas = canvasRef.current;
      if (!wrap || !canvas) return;

      if (!state.visible) {
        wrap.style.opacity = '0';
        return;
      }
      wrap.style.opacity = '1';

      // Smooth cursor & pinch interpolation
      state.x += (state.tx - state.x) * 0.34;
      state.y += (state.ty - state.y) * 0.34;
      const targetBlend = state.down ? 1 : 0;
      state.blend += (targetBlend - state.blend) * 0.24;

      // Aim arm cleanly from the nearest screen edge toward the pointer
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const nx = (state.x / vw) * 2 - 1;
      const ny = (state.y / vh) * 2 - 1;
      const desiredRad = Math.atan2(ny * 0.72, nx + (Math.abs(nx) < 0.15 ? 0.45 : 0));
      const desiredDeg = ((desiredRad * 180) / Math.PI + 360) % 360;

      let diff = ((desiredDeg - state.ang + 540) % 360) - 180;
      state.ang = (state.ang + diff * 0.14 + 360) % 360;

      // Center-locked to exact pinch point
      wrap.style.transform = `translate3d(${Math.round(state.x - CANVAS_SIZE * 0.5)}px, ${Math.round(state.y - CANVAS_SIZE * 0.5)}px, 0)`;

      // Quantized redraw key so static cursor uses 0% CPU
      const qBlend = Math.round(state.blend * 16);
      const qAng = Math.round(state.ang / 4) * 4;
      const drawKey = `${styleRef.current}|${skinRef.current}|${sleeveRef.current}|${qBlend}|${qAng}`;
      if (drawKey !== state.lastDrawKey) {
        state.lastDrawKey = drawKey;
        drawHandAsset(
          canvas,
          CANVAS_SIZE,
          'open',
          'pinch',
          qBlend / 16,
          qAng,
          {
            style: styleRef.current,
            skin: skinRef.current,
            sleeve: sleeveRef.current,
            dot: styleRef.current === 'dots' ? 5 : DEFAULT_HAND_KIT_CONFIG.dot,
            size: 0.21,
            shadow: true,
          },
          null,
        );
      }
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="fixed top-0 left-0 z-[82] pointer-events-none transition-opacity duration-150 will-change-transform"
      style={{ width: CANVAS_SIZE, height: CANVAS_SIZE, opacity: 0 }}
    >
      <canvas
        ref={canvasRef}
        width={CANVAS_SIZE}
        height={CANVAS_SIZE}
        className="w-full h-full block"
      />
    </div>
  );
};
