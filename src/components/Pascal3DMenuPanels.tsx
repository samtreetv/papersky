// Pascal3DMenuPanels:
// Native architectural sub-panel workspaces mounted directly inside PerspectiveMenu:
//   1. Pascal3DWorldPanel  -> Mounted inside [04 WORLD] (Playable Iteration, Presets, Camera, Cutaway, Build Tools)
//   2. Pascal3DGraphPanel  -> Mounted inside [07 STUDIO & MONOGRAPH] (Semantic Scene Graph Tree, JSON I/O, Agent/MCP Console)

import React, { useMemo, useRef, useState } from 'react';
import {
  Box,
  Compass,
  Copy,
  Download,
  Eye,
  Footprints,
  Layers,
  Map as MapIcon,
  Play,
  Plus,
  Redo2,
  Sparkles,
  Terminal,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import type { PascalRuntimeTelemetry } from '../engine/pascal3d/Pascal3DEngine';
import {
  PASCAL_ITEM_CATALOG,
  PASCAL_MATERIALS,
  PASCAL_PRESETS,
  PascalCameraMode,
  PascalCommand,
  PascalItemKind,
  PascalMaterialId,
  PascalPresetId,
  PascalSceneDocument,
  PascalToolId,
  computeBuildingMetrics,
  getLevels,
  parsePascalDocument,
  serializePascalDocument,
} from '../engine/pascal3d/pascalSchema';

export interface Pascal3DWorldPanelProps {
  isActiveRealm: boolean;
  doc: PascalSceneDocument;
  cameraMode: PascalCameraMode;
  tool: PascalToolId;
  activeMaterial: PascalMaterialId;
  activeItemKind: PascalItemKind;
  levelFilter: 'all' | string;
  canUndo: boolean;
  canRedo: boolean;
  telemetry: PascalRuntimeTelemetry | null;
  onEnterPascal3D: () => void;
  onSelectPreset: (presetId: PascalPresetId) => void;
  onChangeCameraMode: (mode: PascalCameraMode) => void;
  onChangeTool: (tool: PascalToolId) => void;
  onChangeMaterial: (mat: PascalMaterialId) => void;
  onChangeItemKind: (kind: PascalItemKind) => void;
  onChangeLevelFilter: (filter: 'all' | string) => void;
  onSetActiveLevelId: (levelId: string) => void;
  onDispatchCommand: (cmd: PascalCommand) => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenGraphStudio: () => void;
  playSfx: (kind: 'tick' | 'pop' | 'open' | 'back' | 'whoosh') => void;
}

const TOOL_OPTIONS: { id: PascalToolId; label: string; hint: string }[] = [
  { id: 'explore', label: 'Play / Explore', hint: 'Walk, open doors, resonate beacons' },
  { id: 'place-wall', label: 'Draw Wall', hint: 'Click start + end on 0.5m grid' },
  { id: 'place-door', label: 'Cut Door', hint: 'Click any wall to punch hinged door' },
  { id: 'place-window', label: 'Cut Window', hint: 'Click any wall to punch glazed bay' },
  { id: 'place-item', label: 'Place Prop', hint: 'Click floor to place chosen item' },
  { id: 'paint-material', label: 'Paint PBR', hint: 'Click wall or slab to apply finish' },
  { id: 'delete', label: 'Remove Node', hint: 'Click any wall or item to delete' },
];

export const Pascal3DWorldPanel: React.FC<Pascal3DWorldPanelProps> = ({
  isActiveRealm,
  doc,
  cameraMode,
  tool,
  activeMaterial,
  activeItemKind,
  levelFilter,
  canUndo,
  canRedo,
  telemetry,
  onEnterPascal3D,
  onSelectPreset,
  onChangeCameraMode,
  onChangeTool,
  onChangeMaterial,
  onChangeItemKind,
  onChangeLevelFilter,
  onSetActiveLevelId,
  onDispatchCommand,
  onUndo,
  onRedo,
  onOpenGraphStudio,
  playSfx,
}) => {
  const levels = useMemo(() => getLevels(doc), [doc]);
  const metrics = useMemo(() => computeBuildingMetrics(doc), [doc]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 flex-1 min-h-[420px]">
      {/* Col 1: Playable Architectural Worlds & Building Metrics */}
      <section className="sylva-arch-plane bg-[#0b0d10] flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#101318]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-[#8ee6a8]" />
            <span className="font-mono text-[10px] font-bold tracking-[0.12em] uppercase">
              04P · PASCAL 3D WORLDS
            </span>
          </div>
          <span className="font-mono text-[9px] text-[#8ee6a8] uppercase">
            {isActiveRealm ? 'LIVE' : 'STANDBY'}
          </span>
        </div>

        <div className="p-3.5 flex flex-col gap-3 flex-1 overflow-y-auto sylva-scroll">
          <button
            type="button"
            onClick={() => {
              playSfx('open');
              onEnterPascal3D();
            }}
            className="w-full py-2.5 px-3 bg-[#8ee6a8] text-[#050608] hover:bg-white font-mono text-[10px] font-bold tracking-[0.12em] uppercase flex items-center justify-between cursor-pointer transition-colors"
          >
            <span>{isActiveRealm ? 'RETURN TO LIVE PASCAL 3D' : 'ENTER PLAYABLE PASCAL 3D'}</span>
            <Play className="w-3.5 h-3.5" />
          </button>

          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-white/55">
              Multi-Level Architectural Presets (3)
            </span>
            {PASCAL_PRESETS.map((p) => {
              const cur = doc.presetId === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    playSfx('pop');
                    onSelectPreset(p.id);
                    onEnterPascal3D();
                  }}
                  className={`p-2.5 border text-left cursor-pointer transition-colors ${
                    cur
                      ? 'bg-white text-[#050608] border-white'
                      : 'border-white/20 hover:border-white/75 bg-[#06080a]'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 shrink-0" style={{ backgroundColor: p.accentHex }} />
                      <span>{p.name}</span>
                    </span>
                    <span className="opacity-65">{p.levels} LVL</span>
                  </div>
                  <div className={`mt-1 font-mono text-[8.5px] leading-snug ${cur ? 'text-[#050608]/75' : 'text-white/55'}`}>
                    {p.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live Semantic Metrics */}
          <div className="mt-auto p-2.5 border border-white/15 bg-[#050608] font-mono text-[9px] uppercase space-y-1.5 tabular-nums">
            <div className="flex justify-between text-white/60">
              <span>Floor Area</span>
              <span className="text-white font-bold">{metrics.totalFloorAreaM2} m²</span>
            </div>
            <div className="flex justify-between text-white/60">
              <span>Walls / Openings</span>
              <span className="text-white">
                {metrics.wallCount} W · {metrics.doorCount} D · {metrics.windowCount} Win
              </span>
            </div>
            <div className="flex justify-between text-white/60">
              <span>Beacons Resonated</span>
              <span className="text-[#8ee6a8] font-bold">
                {metrics.beaconActivated} / {metrics.beaconTotal}
              </span>
            </div>
            {telemetry && (
              <div className="flex justify-between text-white/60 pt-1 border-t border-white/10">
                <span>Active Floor</span>
                <span className="text-[#f3c978] truncate max-w-[160px]">{telemetry.currentLevelName}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Col 2: Camera Rigs & Multi-Level Floor Cutaway */}
      <section className="sylva-arch-plane bg-[#0b0d10] flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#101318]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-[#f3c978]" />
            <span className="font-mono text-[10px] font-bold tracking-[0.12em] uppercase">
              04Q · CAMERA &amp; LEVEL CUTAWAY
            </span>
          </div>
          <span className="font-mono text-[9px] text-white/60 uppercase">{cameraMode}</span>
        </div>

        <div className="p-3.5 flex flex-col gap-3 flex-1 overflow-y-auto sylva-scroll">
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'third', label: '3rd Person', Icon: Footprints },
                { id: 'fps', label: '1st Person', Icon: Eye },
                { id: 'orbit', label: 'Architect Orbit', Icon: Compass },
                { id: 'plan', label: 'Top Plan', Icon: MapIcon },
              ] as { id: PascalCameraMode; label: string; Icon: React.FC<{ className?: string }> }[]
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  playSfx('tick');
                  onChangeCameraMode(id);
                }}
                className={`py-2 px-2.5 border font-mono text-[9.5px] font-bold uppercase flex items-center justify-between cursor-pointer ${
                  cameraMode === id
                    ? 'bg-white text-[#050608] border-white'
                    : 'border-white/25 hover:border-white'
                }`}
              >
                <span>{label}</span>
                <Icon className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>

          <div className="pt-2 border-t border-white/15 flex flex-col gap-1.5">
            <div className="flex items-center justify-between font-mono text-[9px] uppercase text-white/60">
              <span>Pascal3D Level Cutaway</span>
              <span>{levels.length} STORIES</span>
            </div>
            <button
              type="button"
              onClick={() => {
                playSfx('tick');
                onChangeLevelFilter('all');
              }}
              className={`py-1.5 px-2.5 border font-mono text-[9.5px] font-bold uppercase flex items-center justify-between cursor-pointer ${
                levelFilter === 'all'
                  ? 'bg-[#f3c978] text-[#050608] border-[#f3c978]'
                  : 'border-white/25 hover:border-white'
              }`}
            >
              <span>ALL LEVELS (FULL SECTION)</span>
              <Layers className="w-3.5 h-3.5" />
            </button>

            <div className="flex flex-col gap-1">
              {levels.map((lvl) => {
                const isCut = levelFilter === lvl.id;
                const isActiveBuild = doc.activeLevelId === lvl.id;
                return (
                  <div key={lvl.id} className="grid grid-cols-[1fr_auto] gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('tick');
                        onChangeLevelFilter(lvl.id);
                        onSetActiveLevelId(lvl.id);
                      }}
                      className={`py-1.5 px-2.5 border text-left font-mono text-[9.5px] uppercase flex items-center justify-between cursor-pointer ${
                        isCut
                          ? 'bg-white text-[#050608] border-white font-bold'
                          : 'border-white/20 hover:border-white/70'
                      }`}
                    >
                      <span className="truncate">{lvl.name}</span>
                      <span className="text-[8.5px] opacity-65 tabular-nums">+{lvl.elevation.toFixed(1)}m</span>
                    </button>
                    <button
                      type="button"
                      title="Set as active build floor"
                      onClick={() => {
                        playSfx('tick');
                        onSetActiveLevelId(lvl.id);
                      }}
                      className={`px-2 border font-mono text-[8.5px] font-bold uppercase cursor-pointer ${
                        isActiveBuild
                          ? 'border-[#8ee6a8] text-[#8ee6a8]'
                          : 'border-white/20 text-white/45 hover:border-white/60'
                      }`}
                    >
                      EDIT
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                playSfx('pop');
                onDispatchCommand({ op: 'add-level' });
              }}
              className="py-1.5 px-2.5 border border-dashed border-white/35 hover:border-white font-mono text-[9px] font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>ADD UPPER STORY LEVEL</span>
            </button>
          </div>

          <div className="mt-auto p-2.5 border border-white/15 bg-[#050608] font-mono text-[8.5px] text-white/65 uppercase space-y-1">
            <div className="flex justify-between">
              <span>WALK / SPRINT</span>
              <span className="text-white">WASD · SHIFT</span>
            </div>
            <div className="flex justify-between">
              <span>LOOK / ORBIT / ZOOM</span>
              <span className="text-white">DRAG · WHEEL</span>
            </div>
            <div className="flex justify-between">
              <span>JUMP / DOUBLE-GLIDE</span>
              <span className="text-white">SPACE (×2)</span>
            </div>
            <div className="flex justify-between">
              <span>DOOR / BEACON · CAMERA</span>
              <span className="text-white">E / CLICK · V</span>
            </div>
          </div>
        </div>
      </section>

      {/* Col 3: Standalone Architectural Build Tools & Material Palette */}
      <section className="sylva-arch-plane bg-[#0b0d10] flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#101318]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-[#7bb5dd]" />
            <span className="font-mono text-[10px] font-bold tracking-[0.12em] uppercase">
              04R · LIVE BUILD &amp; MATERIALS
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!canUndo}
              onClick={() => {
                playSfx('back');
                onUndo();
              }}
              title="Undo semantic edit"
              className="p-1 border border-white/25 hover:border-white disabled:opacity-30 cursor-pointer"
            >
              <Undo2 className="w-3 h-3" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={() => {
                playSfx('tick');
                onRedo();
              }}
              title="Redo semantic edit"
              className="p-1 border border-white/25 hover:border-white disabled:opacity-30 cursor-pointer"
            >
              <Redo2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        <div className="p-3.5 flex flex-col gap-3 flex-1 overflow-y-auto sylva-scroll">
          <div className="grid grid-cols-2 gap-1">
            {TOOL_OPTIONS.map((t) => {
              const active = tool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    playSfx('tick');
                    onChangeTool(t.id);
                    if (t.id !== 'explore' && (cameraMode === 'fps' || cameraMode === 'third')) {
                      onChangeCameraMode('orbit');
                    }
                  }}
                  title={t.hint}
                  className={`py-1.5 px-2 border text-left font-mono text-[9px] font-bold uppercase cursor-pointer ${
                    active
                      ? 'bg-white text-[#050608] border-white'
                      : 'border-white/20 hover:border-white/70'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="pt-2 border-t border-white/15 flex flex-col gap-1">
            <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-white/55">
              PBR Architectural Materials (7)
            </span>
            <div className="grid grid-cols-2 gap-1">
              {PASCAL_MATERIALS.map((mat) => (
                <button
                  key={mat.id}
                  type="button"
                  onClick={() => {
                    playSfx('tick');
                    onChangeMaterial(mat.id);
                  }}
                  className={`px-2 py-1 border font-mono text-[8.5px] uppercase flex items-center gap-1.5 cursor-pointer ${
                    activeMaterial === mat.id
                      ? 'bg-white text-[#050608] border-white font-bold'
                      : 'border-white/20 hover:border-white/70'
                  }`}
                >
                  <span className="w-2.5 h-2.5 shrink-0 border border-black/30" style={{ backgroundColor: mat.swatch }} />
                  <span className="truncate">{mat.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-white/15 flex flex-col gap-1">
            <span className="font-mono text-[8.5px] uppercase tracking-[0.1em] text-white/55">
              Placeable Composite Props (6)
            </span>
            <div className="grid grid-cols-2 gap-1">
              {PASCAL_ITEM_CATALOG.map((it) => (
                <button
                  key={it.kind}
                  type="button"
                  onClick={() => {
                    playSfx('tick');
                    onChangeItemKind(it.kind);
                    onChangeTool('place-item');
                  }}
                  className={`px-2 py-1 border font-mono text-[8.5px] uppercase flex items-center gap-1.5 cursor-pointer ${
                    activeItemKind === it.kind && tool === 'place-item'
                      ? 'bg-[#f3c978] text-[#050608] border-[#f3c978] font-bold'
                      : 'border-white/20 hover:border-white/70'
                  }`}
                >
                  <span className="w-2 h-2 shrink-0" style={{ backgroundColor: it.swatch }} />
                  <span className="truncate">{it.label}</span>
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playSfx('open');
              onOpenGraphStudio();
            }}
            className="mt-auto py-2 px-3 border border-[#7bb5dd] text-[#7bb5dd] hover:bg-[#7bb5dd] hover:text-[#050608] font-mono text-[9.5px] font-bold uppercase flex items-center justify-between cursor-pointer"
          >
            <span>PASCAL 3D SCENE GRAPH &amp; JSON/MCP</span>
            <Terminal className="w-3.5 h-3.5" />
          </button>
        </div>
      </section>
    </div>
  );
};

// ============================================================================
// 2. PASCAL 3D SEMANTIC SCENE GRAPH, JSON I/O & AGENT/MCP CONSOLE ([07 STUDIO])
// ============================================================================

export interface Pascal3DGraphPanelProps {
  doc: PascalSceneDocument;
  selectedNodeId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  onFocusNode: (nodeId: string) => void;
  onDispatchCommand: (cmd: PascalCommand) => void;
  onReplaceDocument: (next: PascalSceneDocument) => void;
  onEnterPascal3D: () => void;
  playSfx: (kind: 'tick' | 'pop' | 'open' | 'back' | 'whoosh') => void;
}

const SAMPLE_COMMANDS: { label: string; cmd: PascalCommand }[] = [
  {
    label: '+ Cedar Wall',
    cmd: { op: 'add-wall', start: [-4, 3], end: [2, 3], material: 'cedar', name: 'Cedar Pavilion Screen' },
  },
  {
    label: '+ Beacon Orb',
    cmd: { op: 'add-item', kind: 'beacon-orb', position: [3.5, 0, -4.5], name: 'Atelier Resonance Orb' },
  },
  {
    label: '+ Courtyard Tree',
    cmd: { op: 'add-item', kind: 'courtyard-tree', position: [-5.5, 0, 11.5], name: 'South Entry Maple' },
  },
  {
    label: '+ Story Level',
    cmd: { op: 'add-level', name: 'Rooftop Sky Deck', height: 3.2 },
  },
];

export const Pascal3DGraphPanel: React.FC<Pascal3DGraphPanelProps> = ({
  doc,
  selectedNodeId,
  onSelectNode,
  onFocusNode,
  onDispatchCommand,
  onReplaceDocument,
  onEnterPascal3D,
  playSfx,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cmdDraft, setCmdDraft] = useState(
    JSON.stringify(
      {
        op: 'add-wall',
        start: [-4.5, 4.0],
        end: [1.5, 4.0],
        material: 'travertine',
        name: 'Parametric Courtyard Wall',
      },
      null,
      2,
    ),
  );
  const [status, setStatus] = useState('Pascal3D v1 flat-dictionary scene graph ready.');

  const levels = useMemo(() => getLevels(doc), [doc]);
  const metrics = useMemo(() => computeBuildingMetrics(doc), [doc]);

  const handleExportJson = () => {
    const text = serializePascalDocument(doc);
    const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${doc.id || 'pascal3d-scene'}.pascal3d.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(`Exported ${doc.name} (${metrics.nodeCount} semantic nodes).`);
  };

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(serializePascalDocument(doc));
      setStatus('Copied Pascal3D semantic scene graph JSON to clipboard.');
    } catch {
      setStatus('Clipboard write unavailable — use Export .JSON.');
    }
  };

  const handleImportFile = async (file: File) => {
    const raw = await file.text();
    const parsed = parsePascalDocument(raw);
    if (!parsed) {
      setStatus('Invalid Pascal3D JSON schema (requires schema/rootId/buildingId/nodes).');
      return;
    }
    onReplaceDocument(parsed);
    setStatus(`Imported ${parsed.name} (${Object.keys(parsed.nodes).length} nodes).`);
  };

  const handleRunCommand = () => {
    try {
      const parsed = JSON.parse(cmdDraft) as PascalCommand | PascalCommand[];
      const list = Array.isArray(parsed) ? parsed : [parsed];
      for (const c of list) {
        if (!c || typeof c !== 'object' || !('op' in c)) {
          setStatus('Each command must include an "op" field.');
          return;
        }
        onDispatchCommand(c);
      }
      playSfx('pop');
      setStatus(`Executed ${list.length} Pascal3D semantic command(s).`);
    } catch {
      setStatus('JSON syntax error in command console.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-4 flex-1 min-h-[440px]">
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportFile(f);
          e.target.value = '';
        }}
      />

      {/* Left: Hierarchical Semantic Scene Graph Inspector */}
      <section className="sylva-arch-plane bg-[#0a0c10]/95 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#10141b]">
          <div className="flex items-center gap-2">
            <Box className="w-3.5 h-3.5 text-[#8ee6a8]" />
            <span className="font-mono text-[10px] font-bold tracking-[0.12em] uppercase">
              PASCAL 3D SEMANTIC SCENE GRAPH
            </span>
          </div>
          <span className="font-mono text-[9px] text-white/60 uppercase tabular-nums">
            {metrics.nodeCount} NODES · {metrics.totalFloorAreaM2} m²
          </span>
        </div>

        <div className="p-3 flex flex-col gap-2.5 flex-1 overflow-y-auto sylva-scroll font-mono text-[9.5px]">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/15">
            <div>
              <div className="text-[10px] font-bold uppercase text-white">{doc.name}</div>
              <div className="text-[8.5px] text-white/55">
                schema: {doc.schema} · root: {doc.rootId} → {doc.buildingId}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                playSfx('open');
                onEnterPascal3D();
              }}
              className="px-2.5 py-1.5 bg-[#8ee6a8] text-[#050608] font-bold uppercase text-[9px] cursor-pointer"
            >
              VIEW IN 3D
            </button>
          </div>

          {levels.map((lvl) => (
            <div key={lvl.id} className="border border-white/15 bg-[#06080a]">
              <div className="px-2.5 py-1.5 border-b border-white/10 bg-[#10141a] flex items-center justify-between">
                <span className="font-bold uppercase text-[#f3c978]">
                  {lvl.name} (+{lvl.elevation.toFixed(1)}m)
                </span>
                <span className="text-[8.5px] text-white/55">{lvl.children.length} children</span>
              </div>
              <div className="divide-y divide-white/10">
                {lvl.children.map((cid) => {
                  const node = doc.nodes[cid];
                  if (!node) return null;
                  const selected = selectedNodeId === node.id;
                  return (
                    <div
                      key={node.id}
                      className={`px-2.5 py-1.5 flex items-center justify-between gap-2 ${
                        selected ? 'bg-white/12' : 'hover:bg-white/5'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          playSfx('tick');
                          onSelectNode(node.id);
                          onFocusNode(node.id);
                        }}
                        className="flex-1 min-w-0 text-left flex items-center gap-2 cursor-pointer"
                      >
                        <span className="px-1 py-0.5 border border-white/25 text-[8px] uppercase text-white/75 shrink-0">
                          {node.type}
                        </span>
                        <span className="truncate text-white/90">{node.name}</span>
                        {node.type === 'wall' && node.openings.length > 0 && (
                          <span className="text-[8px] text-[#7bb5dd] shrink-0">
                            ({node.openings.length} op)
                          </span>
                        )}
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        {node.type === 'wall' &&
                          node.openings
                            .filter((o) => o.kind === 'door')
                            .map((d) => (
                              <button
                                key={d.id}
                                type="button"
                                onClick={() => {
                                  playSfx('tick');
                                  onDispatchCommand({
                                    op: 'toggle-door',
                                    wallId: node.id,
                                    openingId: d.id,
                                  });
                                }}
                                className="px-1.5 py-0.5 border border-white/25 hover:border-white text-[8px] uppercase cursor-pointer"
                              >
                                {(d.openRatio ?? 0) > 0.35 ? 'CLOSE' : 'OPEN'}
                              </button>
                            ))}
                        <button
                          type="button"
                          title="Remove node from semantic graph"
                          onClick={() => {
                            playSfx('back');
                            onDispatchCommand({ op: 'remove-node', nodeId: node.id });
                          }}
                          className="p-1 text-white/45 hover:text-[#f26a56] cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Right: Round-Trip Pascal3D JSON & Agent/MCP Command Console */}
      <section className="sylva-arch-plane bg-[#0a0c10]/95 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#10141b]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#f3c978]" />
            <span className="font-mono text-[10px] font-bold tracking-[0.12em] uppercase">
              JSON INTEROP &amp; AGENT / MCP CONSOLE
            </span>
          </div>
          <span className="font-mono text-[8.5px] text-white/55 uppercase">STANDALONE + BRIDGE</span>
        </div>

        <div className="p-3.5 flex flex-col gap-3 flex-1 overflow-y-auto sylva-scroll font-mono">
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => {
                playSfx('pop');
                handleExportJson();
              }}
              className="py-2 px-2 bg-white text-[#050608] hover:bg-[#f3c978] text-[9px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playSfx('tick');
                void handleCopyJson();
              }}
              className="py-2 px-2 border border-white/30 hover:bg-white hover:text-[#050608] text-[9px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer"
            >
              <Copy className="w-3 h-3" />
              <span>Copy Graph</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="py-2 px-2 border border-dashed border-white/40 hover:border-white text-[9px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer"
            >
              <Upload className="w-3 h-3" />
              <span>Import JSON</span>
            </button>
          </div>

          <div className="pt-2 border-t border-white/15 flex flex-col gap-1.5">
            <span className="text-[8.5px] uppercase text-white/55">
              Quick Semantic Mutations (No Extra Tools Needed)
            </span>
            <div className="grid grid-cols-2 gap-1">
              {SAMPLE_COMMANDS.map((sc) => (
                <button
                  key={sc.label}
                  type="button"
                  onClick={() => {
                    playSfx('pop');
                    setCmdDraft(JSON.stringify(sc.cmd, null, 2));
                    onDispatchCommand(sc.cmd);
                    setStatus(`Dispatched ${sc.label}`);
                  }}
                  className="py-1.5 px-2 border border-white/25 hover:bg-white hover:text-[#050608] text-[8.5px] font-bold uppercase text-left cursor-pointer"
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex flex-col gap-1 flex-1 min-h-[160px]">
            <span className="text-[8.5px] uppercase text-white/55">
              JSON Command Payload (Single Command or Array)
            </span>
            <textarea
              value={cmdDraft}
              onChange={(e) => setCmdDraft(e.target.value)}
              spellCheck={false}
              className="w-full flex-1 min-h-[140px] p-2.5 bg-[#050608] border border-white/25 text-[#8ee6a8] text-[10px] leading-relaxed resize-none outline-none focus:border-white"
            />
          </label>

          <button
            type="button"
            onClick={handleRunCommand}
            className="py-2.5 bg-[#7bb5dd] text-[#050608] hover:bg-white text-[9.5px] font-bold uppercase tracking-[0.12em] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>EXECUTE SEMANTIC COMMAND ON LIVE 3D BUILDING</span>
          </button>

          <div className="p-2 border border-white/15 bg-[#050608] text-[9px] text-white/75">
            {status}
          </div>
        </div>
      </section>
    </div>
  );
};
