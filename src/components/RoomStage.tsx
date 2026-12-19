// RoomStage: Pure, full-bleed Destination Room view for the 4 selectable Video-Game Worlds
// (Virginia [Land], Masada [Water], Nest [Bird-POV/Sky], Rock-It [Platform in Space])
// with only a single quiet top-left Menu trigger on screen.

import React, { useEffect, useMemo, useRef } from 'react';
import { WeatherMode } from '../data/virginiaTrees';
import { CallRoomSnapshot } from '../engine/callRoomEngine';
import { WorldMapId } from '../engine/deckSystem';
import {
  DEFAULT_PHYSICS_TUNING,
  PhysicsSolverTuning,
} from '../engine/optical/opticalSchema';
import { PaperSkyVisualStyle } from '../engine/paperSky/CardAtlasShader';
import { RoomWorldEngine } from '../engine/RoomWorldEngine';
import { RoomCameraMode } from '../engine/roomWorldPhysics';
import { VisualFilterSettings } from '../engine/visualFilters';
import type { ViewportProjectionMode } from '../engine/spatialGlyphEngine';
import type { SpatialContainerId } from './PerspectiveMenu';

interface MediaTileProps {
  stream: MediaStream;
  label: string;
  accentHex: string;
  muted?: boolean;
  mirror?: boolean;
}

const RoomVideoTile: React.FC<MediaTileProps> = ({
  stream,
  label,
  accentHex,
  muted = false,
  mirror = false,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = stream;
    void el.play().catch(() => {});
    return () => {
      el.srcObject = null;
    };
  }, [stream]);

  return (
    <div
      style={{ borderColor: `${accentHex}88` }}
      className="relative w-36 sm:w-44 aspect-[4/3] overflow-hidden border bg-[#06070a]/90 shadow-lg shrink-0"
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        className={`w-full h-full object-cover ${mirror ? '-scale-x-100' : ''}`}
      />
      <div className="absolute inset-x-0 bottom-0 px-2 py-1 bg-gradient-to-t from-black/80 to-transparent flex items-center gap-1.5">
        <span
          className="w-1.5 h-1.5 rounded-full shrink-0"
          style={{ backgroundColor: accentHex }}
        />
        <span className="text-[10.5px] font-medium text-white truncate">{label}</span>
      </div>
    </div>
  );
};

export interface RoomStageProps {
  active: boolean;
  menuOpen?: boolean;
  worldMap: WorldMapId;
  paperSkyStyle: PaperSkyVisualStyle;
  visualFilter: VisualFilterSettings;
  physicsTuning?: PhysicsSolverTuning;
  cameraMode?: RoomCameraMode;
  timeOfDay: number;
  weather: WeatherMode;
  wind: number;
  callState: CallRoomSnapshot;
  projectionMode?: ViewportProjectionMode;
  onRegisterCanvasCapture?: (fn: (() => HTMLCanvasElement | null) | null) => void;
  onOpenMenu: (container?: SpatialContainerId | null, subTab?: string | null) => void;
  playSfx: (kind: 'tick' | 'pop' | 'open' | 'back' | 'whoosh') => void;
}

export const RoomStage: React.FC<RoomStageProps> = ({
  active,
  menuOpen = false,
  worldMap,
  paperSkyStyle,
  visualFilter,
  physicsTuning = DEFAULT_PHYSICS_TUNING,
  cameraMode = 'orbit',
  timeOfDay,
  weather,
  wind,
  callState,
  projectionMode = 'webgl',
  onRegisterCanvasCapture,
  onOpenMenu,
  playSfx,
}) => {
  const worldCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const worldEngineRef = useRef<RoomWorldEngine | null>(null);

  const isNonVirginia = active && worldMap !== 'virginia';

  // Mount/dispose RoomWorldEngine cleanly when viewing Masada, Nest, or Rock-It
  useEffect(() => {
    if (!isNonVirginia) {
      if (worldEngineRef.current) {
        worldEngineRef.current.dispose();
        worldEngineRef.current = null;
      }
      onRegisterCanvasCapture?.(null);
      return;
    }
    const canvas = worldCanvasRef.current;
    if (!canvas) return;
    try {
      const engine = new RoomWorldEngine(canvas, {
        worldMap,
        visualStyle: paperSkyStyle,
        visualFilter,
        timeOfDay,
        weather,
        wind,
        physicsTuning,
        cameraMode,
      });
      worldEngineRef.current = engine;
      onRegisterCanvasCapture?.(() => engine.captureCanvas());
      return () => {
        onRegisterCanvasCapture?.(null);
        engine.dispose();
        worldEngineRef.current = null;
      };
    } catch (err) {
      console.warn('RoomWorldEngine unavailable:', err);
    }
    // Only recreate WebGL context when switching into/out of non-Virginia worlds
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isNonVirginia]);

  // Live-sync all world + 3-layer visual + physics tuning settings into RoomWorldEngine
  useEffect(() => {
    if (!worldEngineRef.current) return;
    worldEngineRef.current.updateParams({
      worldMap,
      visualStyle: paperSkyStyle,
      visualFilter,
      timeOfDay,
      weather,
      wind,
      physicsTuning,
    });
  }, [worldMap, paperSkyStyle, visualFilter, timeOfDay, weather, wind, physicsTuning]);

  // Sync camera mode changes from PerspectiveMenu into RoomWorldEngine
  useEffect(() => {
    worldEngineRef.current?.setCameraMode(cameraMode);
  }, [cameraMode]);

  const activeVideoTiles = useMemo(() => {
    const tiles: {
      key: string;
      stream: MediaStream;
      label: string;
      accentHex: string;
      muted?: boolean;
      mirror?: boolean;
    }[] = [];
    if (callState.localCamStream) {
      tiles.push({
        key: 'local-cam',
        stream: callState.localCamStream,
        label: `${callState.myName} (You)`,
        accentHex: callState.myColorHex,
        muted: true,
        mirror: true,
      });
    }
    if (callState.localScreenStream) {
      tiles.push({
        key: 'local-screen',
        stream: callState.localScreenStream,
        label: 'Your Screen',
        accentHex: callState.myColorHex,
        muted: true,
      });
    }
    for (const peer of callState.peers) {
      if (peer.camStream) {
        tiles.push({
          key: `peer-cam-${peer.id}`,
          stream: peer.camStream,
          label: peer.name,
          accentHex: peer.colorHex,
          muted: peer.muted,
        });
      }
      if (peer.screenStream) {
        tiles.push({
          key: `peer-screen-${peer.id}`,
          stream: peer.screenStream,
          label: `${peer.name} · Screen`,
          accentHex: peer.colorHex,
          muted: true,
        });
      }
    }
    return tiles;
  }, [callState]);

  if (!active) return null;

  return (
    <div className="fixed inset-0 z-25 pointer-events-none select-none">
      {/* Procedural WebGL2 World Canvas for Masada / Nest / Rock-It (Virginia uses WebGLTreeEngine below) */}
      {isNonVirginia && (
        <canvas
          ref={worldCanvasRef}
          className={`fixed inset-0 w-full h-full block touch-none ${
            projectionMode !== 'webgl'
              ? 'opacity-0 pointer-events-none'
              : 'pointer-events-auto cursor-grab active:cursor-grabbing'
          }`}
        />
      )}

      {/* Periphery ONAROOM Video Tiles (Only shown during an active video call) */}
      {activeVideoTiles.length > 0 && (
        <div className="fixed bottom-4 right-4 z-30 flex flex-col sm:flex-row items-end gap-2 pointer-events-auto max-w-[calc(100vw-2rem)] overflow-x-auto sylva-no-scrollbar">
          {activeVideoTiles.map((tile) => (
            <RoomVideoTile
              key={tile.key}
              stream={tile.stream}
              label={tile.label}
              accentHex={tile.accentHex}
              muted={tile.muted}
              mirror={tile.mirror}
            />
          ))}
        </div>
      )}
    </div>
  );
};
