// Pascal3DStage: Clean full-bleed playable Three.js architectural stage
// Honors the standing UX contract: single quiet top-left Menu trigger (z-[60]),
// zero backdrop-blur over WebGL canvas, zero extra floating modals or sidebars.

import React, { useEffect, useRef } from 'react';
import type { WeatherMode } from '../data/virginiaTrees';
import type { ColorPaletteId } from '../engine/deckSystem';
import {
  Pascal3DEngine,
  PascalRuntimeTelemetry,
} from '../engine/pascal3d/Pascal3DEngine';
import type {
  PascalCameraMode,
  PascalCommand,
  PascalItemKind,
  PascalMaterialId,
  PascalSceneDocument,
  PascalToolId,
} from '../engine/pascal3d/pascalSchema';
import type { SpatialContainerId } from './PerspectiveMenu';

export interface Pascal3DStageProps {
  active: boolean;
  menuOpen: boolean;
  doc: PascalSceneDocument;
  cameraMode: PascalCameraMode;
  tool: PascalToolId;
  activeMaterial: PascalMaterialId;
  activeItemKind: PascalItemKind;
  levelFilter: 'all' | string;
  selectedNodeId: string | null;
  focusNodeSignal: { nodeId: string; seq: number } | null;
  timeOfDay: number;
  weather: WeatherMode;
  wind: number;
  palette: ColorPaletteId;
  stippleMode?: boolean;
  invert?: boolean;
  soundEnabled: boolean;
  reducedMotion: boolean;
  onCommand: (cmd: PascalCommand) => void;
  onSelectNode: (nodeId: string | null) => void;
  onChangeCameraMode: (mode: PascalCameraMode) => void;
  onTelemetry: (t: PascalRuntimeTelemetry) => void;
  onNotice: (msg: string) => void;
  onOpenMenu: (container?: SpatialContainerId | null, subTab?: string | null) => void;
  onRegisterCanvasCapture?: (fn: () => HTMLCanvasElement | null) => void;
  playSfx: (kind: 'tick' | 'pop' | 'open' | 'back' | 'whoosh') => void;
}

export const Pascal3DStage: React.FC<Pascal3DStageProps> = ({
  active,
  menuOpen,
  doc,
  cameraMode,
  tool,
  activeMaterial,
  activeItemKind,
  levelFilter,
  selectedNodeId,
  focusNodeSignal,
  timeOfDay,
  weather,
  wind,
  palette,
  stippleMode,
  invert,
  soundEnabled,
  reducedMotion,
  onCommand,
  onSelectNode,
  onChangeCameraMode,
  onTelemetry,
  onNotice,
  onOpenMenu,
  onRegisterCanvasCapture,
  playSfx,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Pascal3DEngine | null>(null);

  const callbacksRef = useRef({
    onCommand,
    onSelectNode,
    onChangeCameraMode,
    onTelemetry,
    onNotice,
    onRegisterCanvasCapture,
  });
  callbacksRef.current = {
    onCommand,
    onSelectNode,
    onChangeCameraMode,
    onTelemetry,
    onNotice,
    onRegisterCanvasCapture,
  };

  const latestDocRef = useRef(doc);
  latestDocRef.current = doc;

  const latestFocusSignalRef = useRef(focusNodeSignal);
  latestFocusSignalRef.current = focusNodeSignal;

  const latestStateRef = useRef({
    cameraMode,
    tool,
    activeMaterial,
    activeItemKind,
    levelFilter,
    timeOfDay,
    weather,
    wind,
    palette,
    stippleMode,
    invert,
    soundEnabled,
    reducedMotion,
    selectedNodeId,
  });
  latestStateRef.current = {
    cameraMode,
    tool,
    activeMaterial,
    activeItemKind,
    levelFilter,
    timeOfDay,
    weather,
    wind,
    palette,
    stippleMode,
    invert,
    soundEnabled,
    reducedMotion,
    selectedNodeId,
  };

  // Mount Three.js engine once while stage is active (never recreate on telemetry/state renders)
  useEffect(() => {
    const el = mountRef.current;
    if (!el || !active) return;

    const engine = new Pascal3DEngine(
      el,
      latestDocRef.current,
      latestStateRef.current,
      {
        onCommand: (cmd) => callbacksRef.current.onCommand(cmd),
        onSelectNode: (id) => callbacksRef.current.onSelectNode(id),
        onCameraModeChange: (m) => callbacksRef.current.onChangeCameraMode(m),
        onTelemetry: (t) => callbacksRef.current.onTelemetry(t),
        onNotice: (msg) => callbacksRef.current.onNotice(msg),
      },
    );
    engineRef.current = engine;
    callbacksRef.current.onRegisterCanvasCapture?.(() => engine.getCanvas());
    if (latestFocusSignalRef.current?.nodeId) {
      engine.focusNode(latestFocusSignalRef.current.nodeId);
    }

    return () => {
      callbacksRef.current.onRegisterCanvasCapture?.(() => null);
      engine.dispose();
      engineRef.current = null;
    };
  }, [active]);

  // Sync semantic scene document updates
  useEffect(() => {
    engineRef.current?.updateDocument(doc);
  }, [doc]);

  // Sync atmosphere, camera mode, build tools, and cutaway level
  useEffect(() => {
    engineRef.current?.updateState({
      cameraMode,
      tool,
      activeMaterial,
      activeItemKind,
      levelFilter,
      timeOfDay,
      weather,
      wind,
      palette,
      stippleMode,
      invert,
      soundEnabled,
      reducedMotion,
      selectedNodeId,
    });
  }, [
    activeItemKind,
    activeMaterial,
    cameraMode,
    invert,
    levelFilter,
    palette,
    reducedMotion,
    selectedNodeId,
    soundEnabled,
    stippleMode,
    timeOfDay,
    tool,
    weather,
    wind,
  ]);

  // Pause gameplay input while PerspectiveMenu is open (keep 3D scene rendering live)
  useEffect(() => {
    engineRef.current?.setInputPaused(menuOpen);
  }, [menuOpen]);

  // Focus specific semantic node when clicked in Scene Graph Inspector
  useEffect(() => {
    if (focusNodeSignal?.nodeId) {
      engineRef.current?.focusNode(focusNodeSignal.nodeId);
    }
  }, [focusNodeSignal]);

  if (!active) return null;

  return (
    <div className="fixed inset-0 z-[22] bg-[#0c1117] overflow-hidden select-none">
      {/* Isolated WebGL mount container (no React children inside!) */}
      <div ref={mountRef} className="w-full h-full" />
    </div>
  );
};
