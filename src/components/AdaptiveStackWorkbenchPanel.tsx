import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ADAPTIVE_MODES,
  AdaptiveModeId,
  AdaptiveRuntimeFrame,
  FABRIC_TYPES,
  FabricTypeId,
  GENOME_INK_PALETTE,
  STORAGE_PARADIGM_BENCHMARKS,
  TriggerMatrix3x3,
  getAdaptiveModeMeta,
  getFabricTypeMeta,
  getGenomeInk,
  inspectGenomeRegisters,
  sharedAdaptiveStackHub,
} from '../engine/adaptiveStackGenome';

interface AdaptiveStackWorkbenchPanelProps {
  realm: 'paper-sky' | 'sanctuary' | 'pascal3d';
  reducedMotion: boolean;
  onCloseMenu: () => void;
}

type WorkbenchTabId = 'mode-fabric' | 'matrix' | 'storage';
type PreviewFormId = 'character' | 'slab';

const MATRIX_ROWS: {
  label: string;
  unit: string;
  keys: [keyof TriggerMatrix3x3, keyof TriggerMatrix3x3, keyof TriggerMatrix3x3];
}[] = [
  {
    label: 'Slice Relief & Scale',
    unit: 'Spacing · Height',
    keys: ['reliefFromProximity', 'reliefFromSkyLight', 'reliefFromAudio'],
  },
  {
    label: 'Elastic Shear & Flutter',
    unit: 'Wave · Wind Bend',
    keys: ['shearFromProximity', 'shearFromSkyLight', 'shearFromAudio'],
  },
  {
    label: 'Weave, Dither & Sheen',
    unit: 'Grain · Fresnel',
    keys: ['weaveFromProximity', 'weaveFromSkyLight', 'weaveFromAudio'],
  },
];

const SENSOR_COLUMNS = [
  { id: 'proximitySpeed' as const, label: 'Proximity & Speed' },
  { id: 'skyLight' as const, label: 'Sky Light & Aperture' },
  { id: 'audioResonance' as const, label: 'Horizon Audio' },
];

function rgbCss(rgb: [number, number, number], alpha = 1): string {
  const r = Math.round(Math.max(0, Math.min(1, rgb[0])) * 255);
  const g = Math.round(Math.max(0, Math.min(1, rgb[1])) * 255);
  const b = Math.round(Math.max(0, Math.min(1, rgb[2])) * 255);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const AdaptiveStackWorkbenchPanel: React.FC<AdaptiveStackWorkbenchPanelProps> = ({
  realm,
  reducedMotion,
  onCloseMenu,
}) => {
  const [snap, setSnap] = useState(() => sharedAdaptiveStackHub.getSnapshot());
  const [tab, setTab] = useState<WorkbenchTabId>('mode-fabric');
  const [previewForm, setPreviewForm] = useState<PreviewFormId>('character');
  const [liveReadout, setLiveReadout] = useState<AdaptiveRuntimeFrame>(() => ({
    ...sharedAdaptiveStackHub.getRealmFrame('preview'),
  }));

  // Codec & Roster UI state
  const [copiedCode, setCopiedCode] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [codeStatus, setCodeStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [saveName, setSaveName] = useState('');
  const [jsonDrawerOpen, setJsonDrawerOpen] = useState(false);
  const [jsonText, setJsonText] = useState('');

  // Preview turntable canvas refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const yawRef = useRef<number>(0.45);
  const draggingRef = useRef<boolean>(false);
  const dragXRef = useRef<number>(0);

  useEffect(() => {
    return sharedAdaptiveStackHub.subscribe(() => {
      setSnap(sharedAdaptiveStackHub.getSnapshot());
    });
  }, []);

  // Real-time interactive sprite-stack turntable preview loop
  useEffect(() => {
    let raf = 0;
    let lastTs = performance.now();
    let uiSyncAccum = 0;

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;

      if (!draggingRef.current && !reducedMotion) {
        yawRef.current = (yawRef.current + dt * 0.52) % (Math.PI * 2);
      }

      const liveSensors = sharedAdaptiveStackHub.getLastRealmSensors();
      const frame = sharedAdaptiveStackHub.stepRealm('preview', dt, liveSensors, reducedMotion);

      uiSyncAccum += dt;
      if (uiSyncAccum >= 0.1) {
        uiSyncAccum = 0;
        setLiveReadout({ ...frame });
      }

      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = canvas.clientWidth || 320;
      const cssH = canvas.clientHeight || 240;
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Subtle architectural backdrop responding to Sky Light sensor
      const skyGlow = frame.skyLight;
      const grad = ctx.createLinearGradient(0, 0, 0, cssH);
      grad.addColorStop(0, `rgba(${Math.round(14 + skyGlow * 28)}, ${Math.round(19 + skyGlow * 34)}, ${Math.round(28 + skyGlow * 44)}, 1)`);
      grad.addColorStop(1, '#0b0d11');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, cssW, cssH);

      // Architectural floor turntable ring
      const cx = cssW * 0.5;
      const baseY = cssH * 0.77;
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(cx, baseY, 74, 21, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(cx, baseY, 46 * frame.flareRatio, 13 * frame.flareRatio, 0, 0, Math.PI * 2);
      ctx.fill();

      // Render discrete stacked sprite slices from bottom to top
      const slices = Math.max(4, Math.min(12, Math.round(frame.sliceCount)));
      const totalH = (previewForm === 'character' ? 116 : 62) * frame.heightScale * (0.72 + frame.reliefScale * 0.28);
      const stepY = totalH / slices;
      const yaw = yawRef.current;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);

      for (let s = 0; s < slices; s++) {
        const t = s / Math.max(1, slices - 1);
        const y = baseY - 6 - s * stepY;

        // Closed-loop elastic shear offset increases with slice altitude
        const shearWave =
          Math.sin(frame.phase + t * 4.4) * frame.shearWave * 14 * Math.pow(t, 1.15);
        const shearZ =
          Math.cos(frame.phase * 0.75 + t * 3.2) * frame.shearWave * 4.5 * t;

        // Slice silhouette profile (Character vs. Architectural Card Slab)
        let rx = 38;
        let ry = 11.5;
        let useAccent = false;

        if (previewForm === 'character') {
          if (t < 0.56) {
            // Flared pleated cloak / dress base
            const skirtT = t / 0.56;
            rx = (44 * frame.flareRatio * (1 - skirtT * 0.55) + 12) * frame.taperRatio;
            ry = rx * 0.29;
          } else if (t < 0.82) {
            // Bodice + accent collar / pinafore strata
            const torsoT = (t - 0.56) / 0.26;
            rx = (20 + Math.sin(torsoT * Math.PI) * 6) * frame.taperRatio;
            ry = rx * 0.31;
            useAccent = s % 2 === 1;
          } else {
            // Crown / head silhouette + architectural hat brim
            rx = (t > 0.92 ? 22 : 14) * frame.taperRatio;
            ry = rx * 0.32;
            useAccent = t > 0.92;
          }
        } else {
          // 5-to-12-layer Sprite-Stacked Architectural Card Slab
          const stepBevel = s % 2 === 0 ? 1.0 : 0.95;
          rx = 66 * frame.flareRatio * stepBevel;
          ry = 22 * frame.taperRatio * stepBevel;
          useAccent = s === slices - 1 || s === 0;
        }

        const sliceX = cx + shearWave;
        const sliceY = y + shearZ * 0.3;

        // Alternating strata shading contrast
        const baseRgb = useAccent ? frame.accentRgb : frame.primaryRgb;
        const bandDelta = s % 2 === 0 ? 1.0 + frame.strataContrast * 0.16 : 1.0 - frame.strataContrast * 0.18;
        const lightLift = 0.78 + t * 0.28 + skyGlow * 0.14;
        const colRgb: [number, number, number] = [
          Math.min(1, baseRgb[0] * bandDelta * lightLift),
          Math.min(1, baseRgb[1] * bandDelta * lightLift),
          Math.min(1, baseRgb[2] * bandDelta * lightLift),
        ];

        ctx.save();
        ctx.translate(sliceX, sliceY);

        if (previewForm === 'slab') {
          // Rotated isometric parallelogram slice for card/architectural slab
          const hw = rx;
          const hd = ry * 1.45;
          const pts: [number, number][] = [
            [-hw * cosY - hd * sinY, (-hw * sinY + hd * cosY) * 0.34],
            [hw * cosY - hd * sinY, (hw * sinY + hd * cosY) * 0.34],
            [hw * cosY + hd * sinY, (hw * sinY - hd * cosY) * 0.34],
            [-hw * cosY + hd * sinY, (-hw * sinY - hd * cosY) * 0.34],
          ];
          ctx.beginPath();
          ctx.moveTo(pts[0][0], pts[0][1]);
          ctx.lineTo(pts[1][0], pts[1][1]);
          ctx.lineTo(pts[2][0], pts[2][1]);
          ctx.lineTo(pts[3][0], pts[3][1]);
          ctx.closePath();
          ctx.fillStyle = rgbCss(colRgb, 0.96);
          ctx.fill();
          ctx.strokeStyle = rgbCss(frame.sheenRgb, Math.min(0.82, 0.2 + frame.sheenIntensity * 0.35));
          ctx.lineWidth = 1;
          ctx.stroke();
        } else {
          // Layered pleated oval sprite disc with subtle rotation pleats
          ctx.beginPath();
          const segs = 22;
          for (let i = 0; i <= segs; i++) {
            const a = (i / segs) * Math.PI * 2 + yaw;
            const pleat =
              t < 0.56 ? 1.0 + Math.sin(a * 5 + s * 0.6) * (0.045 + frame.weaveEnergy * 0.035) : 1.0;
            const px = Math.cos(a) * rx * pleat;
            const py = Math.sin(a) * ry * pleat;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fillStyle = rgbCss(colRgb, 0.96);
          ctx.fill();

          // Embedded Fabric weave micro-lines across slice face
          ctx.save();
          ctx.clip();
          const fId = Math.round(frame.fabricIndex);
          const step = Math.max(3, Math.round(8 / Math.max(0.4, frame.weaveScale)));
          ctx.strokeStyle =
            fId === 5
              ? `hsla(${Math.round((frame.phase * 28 + s * 28) % 360)}, 75%, 74%, ${0.22 + frame.sheenIntensity * 0.25})`
              : rgbCss(frame.sheenRgb, 0.14 + frame.weaveEnergy * 0.16);
          ctx.lineWidth = fId === 4 ? 0.9 : 0.7;

          if (fId === 0 || fId === 2) {
            // Laid paper / raw linen horizontal + warp lines
            for (let gx = -rx; gx <= rx; gx += step) {
              ctx.beginPath();
              ctx.moveTo(gx, -ry);
              ctx.lineTo(gx, ry);
              ctx.stroke();
            }
          } else if (fId === 1) {
            // Silk organza diagonal twill
            for (let gx = -rx - ry; gx <= rx + ry; gx += step) {
              ctx.beginPath();
              ctx.moveTo(gx, -ry);
              ctx.lineTo(gx + ry * 1.4, ry);
              ctx.stroke();
            }
          } else if (fId === 4) {
            // Brass mesh cross-lattice
            for (let gx = -rx; gx <= rx; gx += step) {
              ctx.beginPath();
              ctx.moveTo(gx, -ry);
              ctx.lineTo(gx, ry);
              ctx.stroke();
            }
            for (let gy = -ry; gy <= ry; gy += Math.max(3, Math.round(step * 0.6))) {
              ctx.beginPath();
              ctx.moveTo(-rx, gy);
              ctx.lineTo(rx, gy);
              ctx.stroke();
            }
          } else if (fId === 5) {
            // Iridescent foil diagonal shimmer bands
            for (let gx = -rx; gx <= rx; gx += step + 2) {
              ctx.beginPath();
              ctx.moveTo(gx, -ry);
              ctx.lineTo(gx - 8, ry);
              ctx.stroke();
            }
          }
          ctx.restore();

          // Rim sheen outline
          ctx.strokeStyle = rgbCss(frame.sheenRgb, Math.min(0.85, 0.16 + frame.sheenIntensity * 0.34));
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore();
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [previewForm, reducedMotion]);

  const g = snap.genome;
  const activeMode = getAdaptiveModeMeta(g.mode);
  const activeFabric = getFabricTypeMeta(g.fabricType);
  const registers = useMemo(() => inspectGenomeRegisters(g), [g]);
  const activeRosterItem = snap.roster.find((r) => r.id === snap.activeCharacterId);

  const handleCopyCode = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(snap.code).catch(() => {});
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 1600);
  };

  const handleLoadCode = () => {
    const res = sharedAdaptiveStackHub.loadFromCode(codeInput);
    if (res.ok) {
      setCodeStatus({ kind: 'ok', text: `Loaded 128-bit genome ${res.code}` });
      setCodeInput('');
    } else {
      setCodeStatus({ kind: 'err', text: res.error });
    }
  };

  const handleSaveCharacter = () => {
    const created = sharedAdaptiveStackHub.saveToRoster(
      saveName || `${activeFabric.label} ${activeMode.label}`,
    );
    setSaveName('');
    setCodeStatus({ kind: 'ok', text: `Saved "${created.name}" (${created.code.slice(0, 13)}...)` });
  };

  const handleExportJson = () => {
    setJsonText(sharedAdaptiveStackHub.exportJson());
    setJsonDrawerOpen(true);
  };

  const handleImportJson = () => {
    const res = sharedAdaptiveStackHub.importJson(jsonText);
    if (res.ok) {
      setCodeStatus({ kind: 'ok', text: `Imported genome ${res.code}` });
      setJsonDrawerOpen(false);
    } else {
      setCodeStatus({ kind: 'err', text: res.error });
    }
  };

  const handleResetMatrix = () => {
    sharedAdaptiveStackHub.patchMatrix({
      reliefFromProximity: 0.42,
      reliefFromSkyLight: 0.28,
      reliefFromAudio: 0.56,
      shearFromProximity: 0.72,
      shearFromSkyLight: 0.14,
      shearFromAudio: 0.42,
      weaveFromProximity: 0.28,
      weaveFromSkyLight: 0.56,
      weaveFromAudio: 0.42,
    });
  };

  const realmLabel =
    realm === 'paper-sky' ? 'Paper Sky' : realm === 'pascal3d' ? 'Pascal 3D' : 'Sanctuary';

  return (
    <div className="flex flex-col gap-5 text-[#e6e8ee] bg-[#0b0d11] border border-white/10 p-5">
      {/* Top Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight text-white">
            Adaptive Stack Genome &amp; Fabric Workbench
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-white/55 mt-1 font-mono tabular-nums">
            <span>{activeRosterItem ? activeRosterItem.name : 'Custom Genome'}</span>
            <span aria-hidden="true">·</span>
            <span>16 bytes (128 bits)</span>
            <span aria-hidden="true">·</span>
            <span>{activeMode.label} Mode</span>
            <span aria-hidden="true">·</span>
            <span>{activeFabric.label}</span>
            <span aria-hidden="true">·</span>
            <span>Synced to {realmLabel} &amp; All Realms</span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleCopyCode}
            className="px-3.5 py-2 text-xs font-medium border border-white/15 bg-[#131720] text-white/85 hover:border-white/40 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {copiedCode ? <Check className="w-3.5 h-3.5 text-[#e8a838]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedCode ? 'Code Copied' : 'Copy 128-Bit Code'}</span>
          </button>
          <button
            type="button"
            onClick={onCloseMenu}
            className="px-4 py-2 text-xs font-semibold bg-[#e8a838] text-[#0b0d11] hover:bg-[#f2ba54] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Inspect in {realmLabel}
          </button>
        </div>
      </div>

      {/* Main Two-Column Studio Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Live Sprite-Stack Turntable & Closed-Loop Readout */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="bg-[#131720] border border-white/10 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white/90">Live Sprite-Stack Preview</span>
              <div className="flex items-center gap-1 bg-[#0b0d11] p-0.5 border border-white/10">
                <button
                  type="button"
                  onClick={() => setPreviewForm('character')}
                  className={`px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    previewForm === 'character'
                      ? 'bg-[#e8a838] text-[#0b0d11]'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  Character Stack
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewForm('slab')}
                  className={`px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    previewForm === 'slab'
                      ? 'bg-[#e8a838] text-[#0b0d11]'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  Card / Facade Slab
                </button>
              </div>
            </div>

            <div
              className="relative w-full h-[228px] border border-white/10 overflow-hidden cursor-grab active:cursor-grabbing select-none"
              onPointerDown={(e) => {
                draggingRef.current = true;
                dragXRef.current = e.clientX;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!draggingRef.current) return;
                const dx = e.clientX - dragXRef.current;
                dragXRef.current = e.clientX;
                yawRef.current += dx * 0.014;
              }}
              onPointerUp={(e) => {
                draggingRef.current = false;
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
              }}
            >
              <canvas ref={canvasRef} className="w-full h-full block" />
              <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[11px] text-white/55 font-mono tabular-nums pointer-events-none">
                <span>Drag to orbit · {g.sliceCount} slices</span>
                <span>{liveReadout.rippleFreq.toFixed(1)} Hz</span>
              </div>
            </div>

            {/* Closed-Loop Actuator Output Readout */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-1 border-t border-white/10">
              {[
                {
                  label: 'Slice Relief Scale',
                  val: `${liveReadout.reliefScale.toFixed(2)}×`,
                  pct: Math.min(100, Math.max(4, ((liveReadout.reliefScale - 0.5) / 1.4) * 100)),
                },
                {
                  label: 'Elastic Shear Wave',
                  val: `${Math.round(liveReadout.shearWave * 100)}%`,
                  pct: Math.min(100, Math.max(2, (liveReadout.shearWave / 1.45) * 100)),
                },
                {
                  label: 'Weave & Sheen',
                  val: `${Math.round(liveReadout.sheenIntensity * 100)}%`,
                  pct: Math.min(100, Math.max(4, (liveReadout.sheenIntensity / 1.6) * 100)),
                },
                {
                  label: 'Hookean Tension Clamp',
                  val: `${Math.round(liveReadout.tension * 100)}%`,
                  pct: Math.min(100, Math.max(2, liveReadout.tension * 100)),
                },
              ].map((m) => (
                <div key={m.label} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-white/60">{m.label}</span>
                    <span className="font-mono tabular-nums text-white/90">{m.val}</span>
                  </div>
                  <div className="h-1 bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#e8a838] transition-all duration-150"
                      style={{ width: `${m.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Environmental Sensor Source & Sandbox Probe */}
          <div className="bg-[#131720] border border-white/10 p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-white/90">Environmental Signal Source</div>
                <div className="text-[11px] text-white/50 mt-0.5">
                  {snap.probeEnabled
                    ? 'Manual Sandbox Probe driving preview & live 3D realms'
                    : `Reading live sensors from ${realmLabel}`}
                </div>
              </div>
              <div className="flex items-center gap-1 bg-[#0b0d11] p-0.5 border border-white/10 shrink-0">
                <button
                  type="button"
                  onClick={() => sharedAdaptiveStackHub.setProbeEnabled(false)}
                  className={`px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    !snap.probeEnabled
                      ? 'bg-[#e8a838] text-[#0b0d11]'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  Live Realm
                </button>
                <button
                  type="button"
                  onClick={() => sharedAdaptiveStackHub.setProbeEnabled(true)}
                  className={`px-2.5 py-1 text-[11px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                    snap.probeEnabled
                      ? 'bg-[#e8a838] text-[#0b0d11]'
                      : 'text-white/65 hover:text-white'
                  }`}
                >
                  Sandbox Probe
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              {SENSOR_COLUMNS.map((s) => {
                const liveVal = liveReadout[s.id];
                const probeVal = snap.probeSensors[s.id];
                const displayVal = snap.probeEnabled ? probeVal : liveVal;
                return (
                  <label key={s.id} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-white/75">{s.label}</span>
                      <span className="font-mono tabular-nums text-white/90">
                        {Math.round(displayVal * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.01}
                      value={displayVal}
                      onChange={(e) => {
                        if (!snap.probeEnabled) sharedAdaptiveStackHub.setProbeEnabled(true);
                        sharedAdaptiveStackHub.patchProbeSensors({
                          [s.id]: parseFloat(e.target.value),
                        });
                      }}
                      className="w-full accent-[#e8a838] cursor-pointer"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Cohesive Mode, Fabric, 3x3 Trigger Matrix & 128-Bit Storage */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {/* Sub-Workbench Navigation */}
          <div className="flex items-center gap-1 border-b border-white/10 pb-3">
            {[
              { id: 'mode-fabric' as const, label: 'Modes, Fabrics & Silhouette' },
              { id: 'matrix' as const, label: 'Closed-Loop 3×3 Matrix' },
              { id: 'storage' as const, label: '128-Bit Storage & Roster' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-2 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap shrink-0 border ${
                  tab === item.id
                    ? 'bg-[#e8a838] text-[#0b0d11] border-[#e8a838] font-semibold'
                    : 'bg-[#131720] text-white/75 border-white/10 hover:border-white/30 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* TAB 1: MODES, EMBEDDED FABRICS & SILHOUETTE */}
          {tab === 'mode-fabric' && (
            <div className="flex flex-col gap-5">
              {/* Cohesive System Modes (Fabric is 1 of 4 modes) */}
              <div className="bg-[#131720] border border-white/10 p-4 flex flex-col gap-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-white">Adaptive System Mode</span>
                  <span className="text-[11px] text-white/50">
                    Fabric is one operating mode within the closed-loop kernel
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {ADAPTIVE_MODES.map((m) => {
                    const active = g.mode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => sharedAdaptiveStackHub.patchGenome({ mode: m.id as AdaptiveModeId })}
                        className={`p-2.5 text-left border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#e8a838] text-[#0b0d11] border-[#e8a838]'
                            : 'bg-[#0b0d11] text-white/85 border-white/10 hover:border-white/30'
                        }`}
                      >
                        <div className="text-xs font-semibold">{m.label}</div>
                        <div
                          className={`text-[10.5px] mt-0.5 leading-snug ${
                            active ? 'text-[#0b0d11]/80' : 'text-white/50'
                          }`}
                        >
                          {m.id === 'fabric'
                            ? 'Weave & cloth shear'
                            : m.id === 'morph'
                              ? 'Slice & height scale'
                              : m.id === 'resonance'
                                ? 'Audio harmonic loop'
                                : 'Sky & aperture sheen'}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-white/65 leading-relaxed">{activeMode.summary}</p>
              </div>

              {/* Embedded Fabric Swatch Library */}
              <div className="bg-[#131720] border border-white/10 p-4 flex flex-col gap-3">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-white">Embedded Fabric Types</span>
                  <span className="text-[11px] text-white/50 font-mono tabular-nums">
                    {activeFabric.weaveKind} · Base {activeFabric.rippleBaseHz.toFixed(1)} Hz
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {FABRIC_TYPES.map((f) => {
                    const active = g.fabricType === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => sharedAdaptiveStackHub.selectFabricPreset(f.id as FabricTypeId)}
                        className={`p-2.5 text-left border transition-colors cursor-pointer flex items-start gap-2.5 ${
                          active
                            ? 'bg-white/10 border-[#e8a838] text-white'
                            : 'bg-[#0b0d11] border-white/10 text-white/80 hover:border-white/30'
                        }`}
                      >
                        <span
                          className="w-4 h-4 mt-0.5 shrink-0 border border-white/20"
                          style={{ backgroundColor: f.swatchHex }}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{f.label}</div>
                          <div className="text-[10.5px] text-white/50 truncate">{f.weaveKind}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-xs text-white/60 leading-relaxed">{activeFabric.summary}</p>
              </div>

              {/* Silhouette Grammar, Chroma & Closed-Loop Dynamics */}
              <div className="bg-[#131720] border border-white/10 p-4 flex flex-col gap-4">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-white">
                    Silhouette Grammar &amp; Physical Constants
                  </span>
                  <span className="text-[11px] text-white/50 font-mono tabular-nums">
                    Quantized into R0–R2 (88 bits)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3">
                  {[
                    {
                      label: 'Sprite Slice Count',
                      val: `${g.sliceCount} layers`,
                      min: 4,
                      max: 12,
                      step: 1,
                      cur: g.sliceCount,
                      onChange: (v: number) => sharedAdaptiveStackHub.patchGenome({ sliceCount: Math.round(v) }),
                    },
                    {
                      label: 'Base Stack Relief',
                      val: `${g.baseRelief.toFixed(2)}×`,
                      min: 0.4,
                      max: 2.0,
                      step: 0.02,
                      cur: g.baseRelief,
                      onChange: (v: number) => sharedAdaptiveStackHub.patchGenome({ baseRelief: v }),
                    },
                    {
                      label: 'Height Scale',
                      val: `${g.heightScale.toFixed(2)}×`,
                      min: 0.72,
                      max: 1.38,
                      step: 0.01,
                      cur: g.heightScale,
                      onChange: (v: number) => sharedAdaptiveStackHub.patchGenome({ heightScale: v }),
                    },
                    {
                      label: 'Cloak / Skirt Flare',
                      val: `${g.flareRatio.toFixed(2)}×`,
                      min: 0.6,
                      max: 1.7,
                      step: 0.02,
                      cur: g.flareRatio,
                      onChange: (v: number) => sharedAdaptiveStackHub.patchGenome({ flareRatio: v }),
                    },
                    {
                      label: 'Elasticity',
                      val: `${Math.round(g.elasticity * 100)}%`,
                      min: 0,
                      max: 1,
                      step: 0.01,
                      cur: g.elasticity,
                      onChange: (v: number) => sharedAdaptiveStackHub.patchGenome({ elasticity: v }),
                    },
                    {
                      label: 'Spring Damping',
                      val: `${Math.round(g.damping * 100)}%`,
                      min: 0.15,
                      max: 1,
                      step: 0.01,
                      cur: g.damping,
                      onChange: (v: number) => sharedAdaptiveStackHub.patchGenome({ damping: v }),
                    },
                    {
                      label: 'Weave Pattern Scale',
                      val: `${g.weaveScale.toFixed(2)}×`,
                      min: 0.4,
                      max: 2.4,
                      step: 0.04,
                      cur: g.weaveScale,
                      onChange: (v: number) => sharedAdaptiveStackHub.patchGenome({ weaveScale: v }),
                    },
                    {
                      label: 'Tension Feedback Clamp',
                      val: `${Math.round(g.tensionFeedback * 100)}%`,
                      min: 0,
                      max: 1,
                      step: 0.06,
                      cur: g.tensionFeedback,
                      onChange: (v: number) => sharedAdaptiveStackHub.patchGenome({ tensionFeedback: v }),
                    },
                  ].map((sl) => (
                    <label key={sl.label} className="flex flex-col gap-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-white/75">{sl.label}</span>
                        <span className="font-mono tabular-nums text-white/90">{sl.val}</span>
                      </div>
                      <input
                        type="range"
                        min={sl.min}
                        max={sl.max}
                        step={sl.step}
                        value={sl.cur}
                        onChange={(e) => sl.onChange(parseFloat(e.target.value))}
                        className="w-full accent-[#e8a838] cursor-pointer"
                      />
                    </label>
                  ))}
                </div>

                {/* Primary & Accent 4-Bit Ink Selectors */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-white/10">
                  <div>
                    <div className="text-[11px] text-white/65 mb-2">
                      Primary Garment Ink · <span className="text-white">{getGenomeInk(g.primaryInk).name}</span>
                    </div>
                    <div className="grid grid-cols-8 gap-1.5">
                      {GENOME_INK_PALETTE.map((ink, idx) => (
                        <button
                          key={ink.name}
                          type="button"
                          title={ink.name}
                          onClick={() => sharedAdaptiveStackHub.patchGenome({ primaryInk: idx })}
                          className={`h-5 cursor-pointer border transition-transform ${
                            g.primaryInk === idx
                              ? 'border-[#e8a838] scale-110'
                              : 'border-white/15 hover:border-white/50'
                          }`}
                          style={{ backgroundColor: ink.hex }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-white/65 mb-2">
                      Accent Strata Ink · <span className="text-white">{getGenomeInk(g.accentInk).name}</span>
                    </div>
                    <div className="grid grid-cols-8 gap-1.5">
                      {GENOME_INK_PALETTE.map((ink, idx) => (
                        <button
                          key={ink.name}
                          type="button"
                          title={ink.name}
                          onClick={() => sharedAdaptiveStackHub.patchGenome({ accentInk: idx })}
                          className={`h-5 cursor-pointer border transition-transform ${
                            g.accentInk === idx
                              ? 'border-[#e8a838] scale-110'
                              : 'border-white/15 hover:border-white/50'
                          }`}
                          style={{ backgroundColor: ink.hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CLOSED-LOOP 3x3 TRIGGER MATRIX */}
          {tab === 'matrix' && (
            <div className="bg-[#131720] border border-white/10 p-4 flex flex-col gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-white">
                    Closed-Loop 3×3 Sensor-to-Actuator Matrix
                  </h3>
                  <p className="text-xs text-white/55 mt-1 leading-relaxed">
                    Each weight is signed (−100% to +100%, packed in 4 bits). Positive weights expand or energize a channel; negative weights compress or dampen it under load.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetMatrix}
                  className="px-3 py-1.5 text-[11px] font-medium border border-white/15 bg-[#0b0d11] text-white/80 hover:border-white/40 cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Matrix</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] text-white/55">
                      <th className="py-2 pr-3 font-medium">Actuator Output</th>
                      {SENSOR_COLUMNS.map((col) => (
                        <th key={col.id} className="py-2 px-2 font-medium">
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {MATRIX_ROWS.map((row) => (
                      <tr key={row.label} className="border-b border-white/8 align-top">
                        <td className="py-3 pr-3">
                          <div className="text-xs font-medium text-white">{row.label}</div>
                          <div className="text-[10.5px] text-white/45">{row.unit}</div>
                        </td>
                        {row.keys.map((key) => {
                          const val = g.matrix[key];
                          return (
                            <td key={key} className="py-3 px-2 min-w-[120px]">
                              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mb-1">
                                <span className="text-white/45">
                                  {val > 0.05 ? 'Amplify' : val < -0.05 ? 'Compress' : 'Neutral'}
                                </span>
                                <span className={Math.abs(val) > 0.05 ? 'text-[#e8a838]' : 'text-white/60'}>
                                  {val >= 0 ? `+${Math.round(val * 100)}%` : `${Math.round(val * 100)}%`}
                                </span>
                              </div>
                              <input
                                type="range"
                                min={-1}
                                max={1}
                                step={1 / 7}
                                value={val}
                                onChange={(e) =>
                                  sharedAdaptiveStackHub.patchMatrix({
                                    [key]: parseFloat(e.target.value),
                                  })
                                }
                                className="w-full accent-[#e8a838] cursor-pointer"
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Homeostasis & Negative Feedback Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-white/10">
                <label className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white/80">Homeostasis Return Speed</span>
                    <span className="font-mono tabular-nums text-white/90">
                      {Math.round(g.homeostasisRate * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1}
                    step={0.02}
                    value={g.homeostasisRate}
                    onChange={(e) =>
                      sharedAdaptiveStackHub.patchGenome({ homeostasisRate: parseFloat(e.target.value) })
                    }
                    className="w-full accent-[#e8a838] cursor-pointer"
                  />
                  <span className="text-[11px] text-white/45">
                    Controls spring recovery speed back to resting geometry
                  </span>
                </label>

                <label className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-white/80">Hookean Tension Feedback</span>
                    <span className="font-mono tabular-nums text-white/90">
                      {Math.round(g.tensionFeedback * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.06}
                    value={g.tensionFeedback}
                    onChange={(e) =>
                      sharedAdaptiveStackHub.patchGenome({ tensionFeedback: parseFloat(e.target.value) })
                    }
                    className="w-full accent-[#e8a838] cursor-pointer"
                  />
                  <span className="text-[11px] text-white/45">
                    Clamps extreme stretch and redirects excess strain into sheen &amp; ripple Hz
                  </span>
                </label>
              </div>
            </div>
          )}

          {/* TAB 3: 128-BIT COMPACT STORAGE, ROSTER & PARADIGM ANALYSIS */}
          {tab === 'storage' && (
            <div className="flex flex-col gap-4">
              {/* Live 128-Bit Stack Code & Loader */}
              <div className="bg-[#131720] border border-white/10 p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">
                    Portable 128-Bit Character Stack Code
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="px-2.5 py-1 text-[11px] border border-white/15 bg-[#0b0d11] text-white/80 hover:border-white/40 cursor-pointer flex items-center gap-1 whitespace-nowrap"
                    >
                      <Download className="w-3 h-3" />
                      <span>JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="px-2.5 py-1 text-[11px] border border-white/15 bg-[#0b0d11] text-white/80 hover:border-white/40 cursor-pointer flex items-center gap-1 whitespace-nowrap"
                    >
                      {copiedCode ? <Check className="w-3 h-3 text-[#e8a838]" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </div>

                <div className="bg-[#0b0d11] border border-white/10 px-3 py-2.5 font-mono tabular-nums text-xs text-[#e8a838] tracking-wider select-all break-all">
                  {snap.code}
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    placeholder="Paste STK-... code to decode instantly"
                    className="flex-1 min-w-[200px] bg-[#0b0d11] border border-white/15 px-3 py-1.5 text-xs font-mono text-white placeholder:text-white/35 focus:outline-none focus:border-[#e8a838]"
                  />
                  <button
                    type="button"
                    onClick={handleLoadCode}
                    className="px-3.5 py-1.5 text-xs font-medium bg-[#e8a838] text-[#0b0d11] hover:bg-[#f2ba54] cursor-pointer whitespace-nowrap"
                  >
                    Decode Code
                  </button>
                </div>

                {codeStatus && (
                  <div
                    className={`text-xs ${
                      codeStatus.kind === 'ok' ? 'text-[#8ee6a8]' : 'text-[#f27c72]'
                    }`}
                  >
                    {codeStatus.text}
                  </div>
                )}

                {jsonDrawerOpen && (
                  <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
                    <textarea
                      value={jsonText}
                      onChange={(e) => setJsonText(e.target.value)}
                      rows={6}
                      className="w-full bg-[#0b0d11] border border-white/15 p-2.5 text-[11px] font-mono text-white/85 focus:outline-none focus:border-[#e8a838]"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setJsonDrawerOpen(false)}
                        className="px-3 py-1 text-xs text-white/65 hover:text-white cursor-pointer"
                      >
                        Close
                      </button>
                      <button
                        type="button"
                        onClick={handleImportJson}
                        className="px-3 py-1 text-xs font-medium bg-[#e8a838] text-[#0b0d11] cursor-pointer flex items-center gap-1"
                      >
                        <Upload className="w-3 h-3" />
                        <span>Import JSON</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* 4-Register Bit Allocation Table */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/10">
                  {registers.map((reg) => (
                    <div
                      key={reg.id}
                      className="bg-[#0b0d11] border border-white/8 px-3 py-2 flex flex-col gap-0.5"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                        <span className="text-white/90 font-semibold">
                          {reg.id} · {reg.label}
                        </span>
                        <span className="text-[#e8a838]">{reg.bits}b</span>
                      </div>
                      <div className="text-[10.5px] font-mono tabular-nums text-white/50">
                        0x{reg.hex} · {reg.bytes}B
                      </div>
                      <div className="text-[11px] text-white/65 truncate">{reg.fields}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Character Roster Deck */}
              <div className="bg-[#131720] border border-white/10 p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white">
                    Character Roster ({snap.roster.length} stored · {snap.roster.length * 16} bytes total)
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={saveName}
                      onChange={(e) => setSaveName(e.target.value)}
                      placeholder="Character name"
                      maxLength={32}
                      className="w-36 bg-[#0b0d11] border border-white/15 px-2.5 py-1 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-[#e8a838]"
                    />
                    <button
                      type="button"
                      onClick={handleSaveCharacter}
                      className="px-3 py-1 text-xs font-medium bg-[#e8a838] text-[#0b0d11] hover:bg-[#f2ba54] cursor-pointer flex items-center gap-1 whitespace-nowrap"
                    >
                      <Save className="w-3 h-3" />
                      <span>Save Current</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {snap.roster.map((entry) => {
                    const active = snap.activeCharacterId === entry.id;
                    const pInk = getGenomeInk(entry.genome.primaryInk);
                    const aInk = getGenomeInk(entry.genome.accentInk);
                    return (
                      <div
                        key={entry.id}
                        className={`p-2.5 border flex items-start justify-between gap-2 transition-colors ${
                          active
                            ? 'bg-white/10 border-[#e8a838]'
                            : 'bg-[#0b0d11] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => sharedAdaptiveStackHub.selectCharacter(entry.id)}
                          className="flex-1 text-left min-w-0 cursor-pointer"
                        >
                          <div className="flex items-center gap-2">
                            <span className="flex items-center shrink-0">
                              <span
                                className="w-3 h-3 border border-white/25"
                                style={{ backgroundColor: pInk.hex }}
                              />
                              <span
                                className="w-2.5 h-3 border border-l-0 border-white/25"
                                style={{ backgroundColor: aInk.hex }}
                              />
                            </span>
                            <span className="text-xs font-semibold text-white truncate">
                              {entry.name}
                            </span>
                          </div>
                          <div className="text-[11px] text-white/55 mt-1 truncate">{entry.note}</div>
                          <div className="text-[10px] font-mono tabular-nums text-white/40 mt-0.5 truncate">
                            {entry.code}
                          </div>
                        </button>
                        {!entry.builtIn && (
                          <button
                            type="button"
                            title="Delete saved character"
                            onClick={() => sharedAdaptiveStackHub.deleteFromRoster(entry.id)}
                            className="p-1 text-white/40 hover:text-[#f27c72] cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Storage Efficiency Paradigm Comparison */}
              <div className="bg-[#131720] border border-white/10 p-4 flex flex-col gap-2.5">
                <div className="text-xs font-semibold text-white">
                  Compact Character Storage Architecture Comparison
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="border-b border-white/10 text-white/50">
                        <th className="py-1.5 pr-3 font-medium">Architecture</th>
                        <th className="py-1.5 px-2 font-medium">Size</th>
                        <th className="py-1.5 px-2 font-medium">Cross-Realm</th>
                        <th className="py-1.5 pl-2 font-medium">Adaptation Loop</th>
                      </tr>
                    </thead>
                    <tbody>
                      {STORAGE_PARADIGM_BENCHMARKS.map((row) => (
                        <tr
                          key={row.id}
                          className={`border-b border-white/8 ${
                            row.active ? 'text-white' : 'text-white/55'
                          }`}
                        >
                          <td className="py-2 pr-3 font-medium">
                            {row.label}
                            {row.active && (
                              <span className="text-[#e8a838] font-mono ml-1.5">Active</span>
                            )}
                          </td>
                          <td className="py-2 px-2 font-mono tabular-nums whitespace-nowrap">
                            {row.footprint}
                          </td>
                          <td className="py-2 px-2">{row.crossRealm}</td>
                          <td className="py-2 pl-2">{row.morphSpeed}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
