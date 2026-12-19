// SanctuaryVortexStage: Transparent Three.js 3D Kinetic Card Vortex canvas
// Mounted whenever Sanctuary Rooms (Virginia/Masada/Nest/Rock-It) or 2D/Oklab projections
// need the exact same 32-card helical 3D Vortex & Portal Leap experience as Paper Sky and Pascal 3D.

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  sharedVortexMenuHub,
  type VortexWhisperSnapshot,
} from '../engine/vortexMenuKernel';
import { VortexThreeRig } from '../engine/vortexThreeRig';

export interface SanctuaryVortexStageProps {
  /** Active whenever the host engine is not rendering the Vortex natively (Sanctuary or non-WebGL projection) */
  enabled: boolean;
}

export const SanctuaryVortexStage: React.FC<SanctuaryVortexStageProps> = ({ enabled }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [snap, setSnap] = useState<VortexWhisperSnapshot>(() => sharedVortexMenuHub.getSnapshot());

  useEffect(() => sharedVortexMenuHub.subscribe(setSnap), []);

  const shouldMount = enabled && snap.phase !== 'play';

  useEffect(() => {
    if (!shouldMount) return;
    const host = hostRef.current;
    if (!host) return;

    let softGl = false;
    try {
      const probe = document.createElement('canvas');
      const gl = probe.getContext('webgl2') || probe.getContext('webgl');
      const dbg = gl?.getExtension('WEBGL_debug_renderer_info');
      if (gl && dbg) {
        const str = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
        softGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(str);
      }
    } catch {
      softGl = false;
    }

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !softGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(softGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));

    const w = Math.max(1, host.clientWidth || window.innerWidth);
    const h = Math.max(1, host.clientHeight || window.innerHeight);
    renderer.setSize(w, h, false);
    const dom = renderer.domElement;
    dom.style.width = '100%';
    dom.style.height = '100%';
    dom.style.display = 'block';
    dom.style.touchAction = 'none';
    host.appendChild(dom);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(68, w / h, 0.1, 100);
    camera.position.set(0, 0, 0);
    camera.lookAt(0, 0, -1);

    const rig = new VortexThreeRig(renderer.capabilities.getMaxAnisotropy());
    scene.add(rig.mesh);

    let disposed = false;
    let rafId = 0;
    let softTimer = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    let grabbing = false;
    let wheelAccum = 0;

    const toNdc = (clientX: number, clientY: number): [number, number] => {
      const rect = dom.getBoundingClientRect();
      return [
        ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1,
        -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1),
      ];
    };

    const onPointerMove = (e: PointerEvent) => {
      if (grabbing) {
        sharedVortexMenuHub.handlePointerDrag(e.clientX, e.clientY);
        dom.style.cursor = 'ew-resize';
        return;
      }
      if (!sharedVortexMenuHub.isOpen()) return;
      const [nx, ny] = toNdc(e.clientX, e.clientY);
      const pick = rig.pickNdc(nx, ny, camera);
      sharedVortexMenuHub.handleHover(pick.slotIndex);
      if (pick.hit) {
        const card = sharedVortexMenuHub.cards[pick.slotIndex];
        dom.style.cursor = card?.kind === 'dial' ? 'ew-resize' : 'pointer';
      } else if (pick.apertureHit) {
        dom.style.cursor = 'zoom-in';
      } else {
        dom.style.cursor = 'default';
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || !sharedVortexMenuHub.isOpen()) return;
      const [nx, ny] = toNdc(e.clientX, e.clientY);
      const pick = rig.pickNdc(nx, ny, camera);
      const res = sharedVortexMenuHub.handlePointerDown(
        pick.slotIndex,
        pick.apertureHit,
        e.clientX,
        e.clientY,
        pick.localU,
      );
      if (res === 'dial-grabbed') {
        grabbing = true;
        dom.setPointerCapture(e.pointerId);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (grabbing) {
        grabbing = false;
        sharedVortexMenuHub.handlePointerUp();
        if (dom.hasPointerCapture(e.pointerId)) {
          dom.releasePointerCapture(e.pointerId);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (!sharedVortexMenuHub.isOpen()) return;
      e.preventDefault();
      sharedVortexMenuHub.nudgeSpiral(e.deltaY * 0.004);
      wheelAccum += e.deltaY;
      if (Math.abs(wheelAccum) >= 140) {
        sharedVortexMenuHub.stepDomain(wheelAccum > 0 ? 1 : -1);
        wheelAccum = 0;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        !sharedVortexMenuHub.isOpen() ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        sharedVortexMenuHub.triggerPortalLeap();
      } else if (e.code === 'KeyC' && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.repeat) {
        e.preventDefault();
        sharedVortexMenuHub.cycleInspectRig();
      } else if ((e.code === 'ArrowLeft' || e.code === 'BracketLeft') && !e.repeat) {
        e.preventDefault();
        sharedVortexMenuHub.stepDomain(-1);
      } else if ((e.code === 'ArrowRight' || e.code === 'BracketRight') && !e.repeat) {
        e.preventDefault();
        sharedVortexMenuHub.stepDomain(1);
      }
    };

    const onResize = () => {
      const rw = Math.max(1, host.clientWidth || window.innerWidth);
      const rh = Math.max(1, host.clientHeight || window.innerHeight);
      camera.aspect = rw / rh;
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh, false);
    };

    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onResize);

    const scheduleNext = () => {
      if (disposed) return;
      if (softGl) {
        softTimer = window.setTimeout(tick, 80);
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;

      const leapSurge = Math.sin(sharedVortexMenuHub.leapBlend * Math.PI);
      const targetFov = 68 + leapSurge * 20;
      if (Math.abs(camera.fov - targetFov) > 0.05) {
        camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 7, dt);
        camera.updateProjectionMatrix();
      }

      rig.update(dt, camera, elapsed);
      renderer.render(scene, camera);
      scheduleNext();
    };

    scheduleNext();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.clearTimeout(softTimer);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onResize);
      rig.dispose();
      renderer.dispose();
      if (dom.parentElement === host) {
        host.removeChild(dom);
      }
    };
  }, [shouldMount]);

  if (!shouldMount) return null;

  return (
    <div
      ref={hostRef}
      className="fixed inset-0 z-[58] pointer-events-auto select-none"
      aria-label="3D Kinetic Card Vortex"
    />
  );
};
