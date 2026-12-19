// MenuNativePanels:
// Native architectural sub-panel workspaces mounted directly inside PerspectiveMenu
// (zero competing standalone modals, zero z-index stacks over the live canvas):
//   1. LumenComposerPanel      -> Mounted inside [01 SKY & LUMEN]
//   2. SpatialProjectionPanel  -> Mounted inside [05 STYLE, 2D & CORTEX]
//   3. CortexTrialBenchPanel   -> Mounted inside [05 STYLE, 2D & CORTEX]
//   4. HandKitFoundryPanel     -> Mounted inside [07 STUDIO & MONOGRAPH]
//   5. DeterministicCapturePanel -> Mounted inside [07 STUDIO & MONOGRAPH]
//   6. AuditMonographPanel     -> Mounted inside [07 STUDIO & MONOGRAPH]

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  BookOpen,
  Download,
  Film,
  Hand,
  Maximize2,
  Mic,
  Minimize2,
  Pause,
  Play,
  Sparkles,
  Square,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_HAND_KIT_CONFIG,
  HAND_BACKDROPS,
  HAND_POSE_NAMES,
  HAND_SKINS,
  HAND_SLEEVES,
  HandBackdropId,
  HandKitConfig,
  HandPoseId,
  HandSkinId,
  HandSleeveId,
  HandStyleId,
  ZipEntry,
  canvasToPngBytes,
  drawHandAsset,
  exportDeterministicMp4OrZip,
  gestureBlendAt,
  gestureDuration,
  packStoredZip,
  triggerBlobDownload,
} from '../engine/handKitEngine';
import { sharedHorizonAudioHub } from '../engine/horizonAudioHub';
import {
  DEFAULT_LUMEN_CUES,
  DEFAULT_LUMEN_STYLE,
  LUMEN_PRESETS,
  LumenAudioAnalysis,
  LumenCue,
  LumenFeatures,
  LumenPresetId,
  LumenRenderer,
  analyseAudioBuffer,
  createLumenRenderer,
  featuresAt,
  readyLumenFonts,
  runLumenDeterminismAudit,
  synthLumenFeatures,
} from '../engine/lumenEngine';
import {
  CellBitDepth,
  DitherKernelId,
  GlyphSynthMode,
  OKLAB_INK_PRESETS,
  OklabInkDitherer,
  OklabInkPresetId,
  ResolutionTier,
  SpatialLabConfig,
  SpatialSolverId,
  ViewportProjectionMode,
  WeightroomTelemetry,
  WorldRoom2DContext,
  buildThresholdTable,
  createInitialSpatialPhysics,
  exportGlyphArtifactText,
  renderOklabSpatialCanvas,
  stepSpatialPhysics,
  synthesizeQuantizedGlyphFrame,
} from '../engine/spatialGlyphEngine';
import {
  CuratedUiTemplateId,
  OPTICAL_ARTIFACT_OPTIONS,
  OpticalArtifactFlag,
  PsychophysicsScores,
  PsychophysicsTrial,
  TrialClassification,
  TrialStimulusSnapshot,
  appendPsychophysicsTrial,
  computeCorticalComfort,
  computeResonanceDistinction,
  loadPsychophysicsTrials,
} from '../engine/psychophysicsStore';
import type { WorldMapId } from '../engine/deckSystem';
import type { PaperSkyVisualStyle } from '../engine/paperSky/CardAtlasShader';
import type { PhysicsProfileId } from '../engine/paperSky/physicsProfiles';
import type { VisualFilterSettings } from '../engine/visualFilters';

const COMPASS_ANGLES: [number, string][] = [
  [0, '→ R'],
  [45, '↘'],
  [90, '↓ B'],
  [135, '↙'],
  [180, '← L'],
  [225, '↖'],
  [270, '↑ T'],
  [315, '↗'],
];

const LUMEN_PRESET_LIST: LumenPresetId[] = ['dawn', 'skyspace', 'aura', 'fields'];

const DEFAULT_SCORES: PsychophysicsScores = {
  v1Comfort: 5,
  v4Stability: 5,
  dorsalCoherence: 5,
  limbicResonance: 5,
  distinction: 5,
};

// ============================================================================
// 1. LUMEN COMPOSER PANEL (Native Tab inside [01 SKY & LUMEN])
// ============================================================================

export interface LumenComposerPanelProps {
  lumenPreset: LumenPresetId;
  onSelectLumenPreset: (preset: LumenPresetId) => void;
  invert: boolean;
}

export const LumenComposerPanel: React.FC<LumenComposerPanelProps> = ({
  lumenPreset,
  onSelectLumenPreset,
  invert,
}) => {
  const [lumenPlaying, setLumenPlaying] = useState(true);
  const [lumenTime, setLumenTime] = useState(11.4);
  const [lumenDuration, setLumenDuration] = useState(30);
  const [lumenAudioMode, setLumenAudioMode] = useState<'synth' | 'horizon' | 'upload'>('synth');
  const [lumenAnalysis, setLumenAnalysis] = useState<LumenAudioAnalysis | null>(null);
  const [lumenAudioName, setLumenAudioName] = useState<string | null>(null);
  const [lumenFullscreen, setLumenFullscreen] = useState(false);
  const [lumenMorphText, setLumenMorphText] = useState('A sound becomes a shape.');
  const [lumenLineText, setLumenLineText] = useState('And the shape learns to speak.');
  const [lumenCodeText, setLumenCodeText] = useState(
    'voice    → form\nform     → language\nlanguage → world\n\nrender(t, features, cues, style)',
  );
  const [lumenExportRes, setLumenExportRes] = useState<'960x540' | '1280x720'>('960x540');
  const [lumenExportFps, setLumenExportFps] = useState<24 | 30>(30);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  const timeRef = useRef(lumenTime);
  timeRef.current = lumenTime;
  const playingRef = useRef(lumenPlaying);
  playingRef.current = lumenPlaying;
  const presetRef = useRef(lumenPreset);
  presetRef.current = lumenPreset;
  const invertRef = useRef(invert);
  invertRef.current = invert;
  const audioModeRef = useRef(lumenAudioMode);
  audioModeRef.current = lumenAudioMode;
  const analysisRef = useRef(lumenAnalysis);
  analysisRef.current = lumenAnalysis;
  const durationRef = useRef(lumenDuration);
  durationRef.current = lumenDuration;

  const lumenCues = useMemo<LumenCue[]>(() => {
    const scale = lumenDuration / 30;
    return [
      { kind: 'orb', t0: 0, t1: 11 * scale },
      {
        kind: 'morph',
        t0: 9.5 * scale,
        t1: 17 * scale,
        m0: 11 * scale,
        m1: 15 * scale,
        text: lumenMorphText || DEFAULT_LUMEN_CUES[1].text,
      },
      {
        kind: 'line',
        t0: 16.4 * scale,
        t1: 24 * scale,
        text: lumenLineText || DEFAULT_LUMEN_CUES[2].text,
      },
      {
        kind: 'code',
        t0: 22.5 * scale,
        t1: 30 * scale,
        y: 0.34,
        cps: 26,
        text: lumenCodeText || DEFAULT_LUMEN_CUES[3].text,
      },
    ];
  }, [lumenCodeText, lumenDuration, lumenLineText, lumenMorphText]);

  const cuesRef = useRef(lumenCues);
  cuesRef.current = lumenCues;

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!lumenFullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        setLumenFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [lumenFullscreen]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    void readyLumenFonts(DEFAULT_LUMEN_STYLE);

    const syncSize = () => {
      const targetW = lumenFullscreen ? Math.min(1280, Math.max(640, window.innerWidth)) : 800;
      const targetH = lumenFullscreen ? Math.min(720, Math.max(360, window.innerHeight)) : 450;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };
    syncSize();
    window.addEventListener('resize', syncSize);

    const renderer = createLumenRenderer(canvas);
    let raf = 0;
    let last = performance.now();
    let lastUiSync = 0;
    let prevHorizonEnergy = 0;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;

      let t = timeRef.current;
      const dur = durationRef.current;

      if (audioModeRef.current === 'upload' && audioElRef.current && analysisRef.current) {
        if (playingRef.current && audioElRef.current.paused) {
          audioElRef.current.currentTime = t % dur;
          void audioElRef.current.play().catch(() => undefined);
        } else if (!playingRef.current && !audioElRef.current.paused) {
          audioElRef.current.pause();
        }
        if (playingRef.current) {
          t = audioElRef.current.currentTime % dur;
          timeRef.current = t;
        }
      } else {
        if (audioElRef.current && !audioElRef.current.paused) {
          audioElRef.current.pause();
        }
        if (playingRef.current) {
          t = (t + dt) % dur;
          timeRef.current = t;
        }
      }

      let feat: LumenFeatures;
      if (audioModeRef.current === 'upload' && analysisRef.current) {
        feat = featuresAt(analysisRef.current, t);
      } else if (audioModeRef.current === 'horizon') {
        const u = sharedHorizonAudioHub.sampleUniforms(t);
        const raw = Math.min(1, u.masterEnergy * 1.65);
        const onset = Math.max(0, Math.min(1, (raw - prevHorizonEnergy) * 5.2));
        prevHorizonEnergy = raw;
        const baseSynth = synthLumenFeatures(t);
        feat = {
          level: Math.max(raw, baseSynth.level * 0.2),
          onset: Math.max(onset, baseSynth.onset * 0.18),
        };
      } else {
        feat = synthLumenFeatures(t);
      }

      renderer.render(t, feat, cuesRef.current, {
        ...DEFAULT_LUMEN_STYLE,
        preset: presetRef.current,
        invert: invertRef.current,
      });

      if (now - lastUiSync > 90) {
        lastUiSync = now;
        setLumenTime(t);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncSize);
      if (audioElRef.current) audioElRef.current.pause();
    };
  }, [lumenFullscreen]);

  const handleUploadAudio = async (file: File) => {
    try {
      const arrayBuf = await file.arrayBuffer();
      const ctx = new AudioContext();
      const decoded = await ctx.decodeAudioData(arrayBuf.slice(0));
      const analyzed = analyseAudioBuffer(decoded);
      await ctx.close();

      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      const nextUrl = URL.createObjectURL(file);
      objectUrlRef.current = nextUrl;

      setLumenAnalysis(analyzed);
      setLumenDuration(Math.max(4, Math.min(120, Math.round(analyzed.duration))));
      setLumenAudioName(file.name);
      setLumenAudioMode('upload');
      setLumenTime(0);
      timeRef.current = 0;

      if (audioElRef.current) {
        audioElRef.current.src = nextUrl;
        audioElRef.current.currentTime = 0;
        if (lumenPlaying) void audioElRef.current.play().catch(() => undefined);
      }
      setStatus(`Analysed audio: ${file.name} (${analyzed.duration.toFixed(1)}s)`);
    } catch {
      setStatus('Unable to decode audio file.');
    }
  };

  const handleSavePng = () => {
    const c = canvasRef.current;
    if (!c) return;
    c.toBlob((blob) => {
      if (blob) {
        const fname = `lumen-${lumenPreset}-${lumenTime.toFixed(1)}s.png`;
        triggerBlobDownload(fname, blob);
        setStatus(`Saved ${fname}`);
      }
    }, 'image/png');
  };

  const handleExportVideo = async () => {
    if (busy) return;
    setBusy(true);
    setProgress(0);
    setStatus('Rendering deterministic Lumen capture...');
    try {
      await readyLumenFonts(DEFAULT_LUMEN_STYLE);
      const [width, height] = lumenExportRes === '1280x720' ? [1280, 720] : [960, 540];
      const totalFrames = Math.round(lumenDuration * lumenExportFps);
      const cuesSnap = lumenCues;
      const analysisSnap = lumenAudioMode === 'upload' ? lumenAnalysis : null;
      let renderer: LumenRenderer | null = null;

      const res = await exportDeterministicMp4OrZip({
        width,
        height,
        fps: lumenExportFps,
        totalFrames,
        filenameBase: `lumen-${lumenPreset}-${lumenDuration}s`,
        drawFrame: (_idx, tSec, canvas) => {
          if (!renderer) renderer = createLumenRenderer(canvas);
          const feat = analysisSnap ? featuresAt(analysisSnap, tSec) : synthLumenFeatures(tSec);
          renderer.render(tSec, feat, cuesSnap, {
            ...DEFAULT_LUMEN_STYLE,
            preset: lumenPreset,
            invert,
          });
        },
        onProgress: (p, lbl) => {
          setProgress(p);
          setStatus(lbl);
        },
      });
      setStatus(`Exported ${res.filename} (${Math.round(res.bytes / 1024)} KB · ${res.format.toUpperCase()})`);
    } finally {
      setBusy(false);
    }
  };

  if (lumenFullscreen) {
    return (
      <div className="fixed inset-0 z-[105] bg-black overflow-hidden">
        <canvas ref={canvasRef} className="w-full h-full block" />
        <audio ref={audioElRef} loop className="hidden" />
        <div className="fixed bottom-4 right-4 z-[110] flex items-center gap-1.5 px-2.5 py-1.5 border border-white/30 bg-[#090c10]/90 text-white font-mono text-[10px] uppercase backdrop-blur-md">
          <button
            type="button"
            onClick={() => setLumenPlaying((p) => !p)}
            className="w-6 h-6 flex items-center justify-center border border-white/25 cursor-pointer"
          >
            {lumenPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          </button>
          <span className="tabular-nums px-1">{lumenTime.toFixed(1)}s</span>
          <button
            type="button"
            onClick={() => setLumenFullscreen(false)}
            className="px-2 py-1 border border-white bg-white text-[#050608] font-bold flex items-center gap-1 cursor-pointer"
          >
            <Minimize2 className="w-3 h-3" />
            <span>Exit Fullscreen</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4 min-h-[420px]">
      <audio ref={audioElRef} loop className="hidden" />
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleUploadAudio(f);
          e.target.value = '';
        }}
      />

      {/* Left: 16:9 Live Lumen Stage & Transport */}
      <section className="sylva-arch-plane bg-[#0a0c10]/92 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#10141b]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-[#f2b552]" />
            <span className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase">
              01D · LUMEN COMPOSER
            </span>
          </div>
          <span className="font-mono text-[9px] text-white/60 uppercase tabular-nums">
            {LUMEN_PRESETS[lumenPreset].label} · {lumenTime.toFixed(1)}s
          </span>
        </div>

        <div className="p-3.5 flex flex-col gap-3 flex-1">
          <div className="aspect-video w-full border border-white/20 relative overflow-hidden bg-black">
            <canvas ref={canvasRef} width={800} height={450} className="w-full h-full block" />
            <button
              type="button"
              onClick={() => setLumenFullscreen(true)}
              className="absolute top-2 right-2 px-2 py-1 border border-white/30 bg-[#090c10]/85 text-white hover:bg-white hover:text-[#050608] font-mono text-[9px] uppercase flex items-center gap-1 cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Fullscreen</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLumenPlaying((p) => !p)}
              className="w-7 h-7 flex items-center justify-center border border-white/30 hover:bg-white hover:text-[#050608] cursor-pointer shrink-0"
            >
              {lumenPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <input
              type="range"
              min={0}
              max={lumenDuration}
              step={0.05}
              value={lumenTime}
              onChange={(e) => {
                const v = Number(e.target.value);
                timeRef.current = v;
                setLumenTime(v);
                if (audioElRef.current && lumenAudioMode === 'upload') {
                  audioElRef.current.currentTime = v;
                }
              }}
              className="flex-1 h-1 accent-white cursor-pointer"
            />
            <span className="font-mono text-[9.5px] text-white/70 tabular-nums min-w-[66px] text-right">
              {lumenTime.toFixed(1)} / {lumenDuration}s
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {LUMEN_PRESET_LIST.map((pid) => (
              <button
                key={pid}
                type="button"
                onClick={() => onSelectLumenPreset(pid)}
                className={`py-1.5 border font-mono text-[9.5px] font-bold uppercase cursor-pointer ${
                  lumenPreset === pid
                    ? 'bg-white text-[#050608] border-white'
                    : 'border-white/25 hover:border-white/70'
                }`}
              >
                {LUMEN_PRESETS[pid].label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Right: Audio Driver, Cue Editor & Deterministic Capture */}
      <section className="sylva-arch-plane bg-[#0a0c10]/92 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#10141b]">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-[#7bb5dd]" />
            <span className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase">
              VOICE · CUES · CAPTURE
            </span>
          </div>
          <span className="font-mono text-[9px] text-white/55 uppercase">STATELESS</span>
        </div>

        <div className="p-3.5 flex flex-col gap-2.5 flex-1">
          <div className="font-mono text-[9px] uppercase tracking-[0.1em] text-white/60">
            Audio Driver {lumenAudioName && lumenAudioMode === 'upload' ? `· ${lumenAudioName}` : ''}
          </div>
          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => setLumenAudioMode('synth')}
              className={`py-1.5 border font-mono text-[9px] font-bold uppercase cursor-pointer ${
                lumenAudioMode === 'synth'
                  ? 'bg-white text-[#050608] border-white'
                  : 'border-white/25 hover:border-white/70'
              }`}
            >
              Synth Voice
            </button>
            <button
              type="button"
              onClick={() => setLumenAudioMode('horizon')}
              className={`py-1.5 border font-mono text-[9px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer ${
                lumenAudioMode === 'horizon'
                  ? 'bg-white text-[#050608] border-white'
                  : 'border-white/25 hover:border-white/70'
              }`}
            >
              <Mic className="w-3 h-3" />
              <span>Horizon</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`py-1.5 border font-mono text-[9px] font-bold uppercase flex items-center justify-center gap-1 cursor-pointer ${
                lumenAudioMode === 'upload'
                  ? 'bg-white text-[#050608] border-white'
                  : 'border-white/25 hover:border-white/70'
              }`}
            >
              <Upload className="w-3 h-3" />
              <span>Audio</span>
            </button>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-mono text-[8.5px] uppercase text-white/55">Morph Phrase</span>
            <input
              type="text"
              value={lumenMorphText}
              onChange={(e) => setLumenMorphText(e.target.value)}
              className="px-2 py-1.5 border border-white/25 bg-[#050608] text-white text-[11px] outline-none focus:border-white"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-mono text-[8.5px] uppercase text-white/55">Spoken Line</span>
            <input
              type="text"
              value={lumenLineText}
              onChange={(e) => setLumenLineText(e.target.value)}
              className="px-2 py-1.5 border border-white/25 bg-[#050608] text-white text-[11px] outline-none focus:border-white"
            />
          </label>

          <label className="flex flex-col gap-1 flex-1">
            <span className="font-mono text-[8.5px] uppercase text-white/55">Code Stanza</span>
            <textarea
              rows={4}
              value={lumenCodeText}
              onChange={(e) => setLumenCodeText(e.target.value)}
              className="px-2 py-1.5 border border-white/25 bg-[#050608] text-white font-mono text-[10px] resize-none flex-1 outline-none focus:border-white"
            />
          </label>

          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/15">
            <div className="grid grid-cols-2 gap-1">
              {(['960x540', '1280x720'] as ('960x540' | '1280x720')[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setLumenExportRes(r)}
                  className={`py-1 border font-mono text-[8.5px] tabular-nums cursor-pointer ${
                    lumenExportRes === r
                      ? 'bg-white text-[#050608] border-white'
                      : 'border-white/25 hover:border-white/70'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1">
              {([24, 30] as (24 | 30)[]).map((fps) => (
                <button
                  key={fps}
                  type="button"
                  onClick={() => setLumenExportFps(fps)}
                  className={`py-1 border font-mono text-[8.5px] tabular-nums cursor-pointer ${
                    lumenExportFps === fps
                      ? 'bg-white text-[#050608] border-white'
                      : 'border-white/25 hover:border-white/70'
                  }`}
                >
                  {fps} fps
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-[100px_1fr] gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleSavePng}
              className="py-2 border border-white/35 hover:bg-white hover:text-[#050608] font-mono text-[9.5px] font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PNG</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExportVideo()}
              className="py-2 bg-white text-[#050608] hover:bg-[#f2b552] font-mono text-[9.5px] font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Film className="w-3.5 h-3.5" />
              <span>Export MP4 / .ZIP</span>
            </button>
          </div>

          {(busy || status) && (
            <div className="pt-1.5 border-t border-white/15 flex items-center justify-between gap-2 font-mono text-[9px] text-white/75 tabular-nums">
              <span className="truncate">{status}</span>
              {busy && (
                <div className="w-24 h-1.5 border border-white/30 shrink-0 overflow-hidden">
                  <div className="h-full bg-white" style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

// ============================================================================
// 2. SPATIAL PROJECTION, 2D GLYPH 1B & 16-INK OKLAB PANEL ([05 STYLE])
// ============================================================================

export interface SpatialProjectionPanelProps {
  projectionMode: ViewportProjectionMode;
  onSelectProjectionMode: (mode: ViewportProjectionMode) => void;
  worldMap: WorldMapId;
  spatialConfig: SpatialLabConfig;
  onPatchSpatialConfig: (patch: Partial<SpatialLabConfig>) => void;
  onResetSpatialConfig: () => void;
  weightroom: WeightroomTelemetry | null;
  worldCtx: WorldRoom2DContext;
  invert: boolean;
  onSpatialAction: (kind: 'spawn-box' | 'spawn-disc' | 'quake' | 'reset') => void;
  onExportAsciiHtml: () => void;
  onCloseMenu: () => void;
}

export const SpatialProjectionPanel: React.FC<SpatialProjectionPanelProps> = ({
  projectionMode,
  onSelectProjectionMode,
  worldMap,
  spatialConfig,
  onPatchSpatialConfig,
  onResetSpatialConfig,
  weightroom,
  worldCtx,
  invert,
  onSpatialAction,
  onExportAsciiHtml,
  onCloseMenu,
}) => {
  const handleDownloadTxtFrame = () => {
    const phys = createInitialSpatialPhysics();
    const cfg: SpatialLabConfig = { ...spatialConfig, invert, viewMode: 'glyph' };
    for (let i = 0; i < 18; i++) {
      stepSpatialPhysics(
        phys,
        cfg,
        { steer: 0, vertical: 0, throttle: true, brake: false, lift: false, action: false, dive: false },
        worldCtx,
      );
    }
    const frame = synthesizeQuantizedGlyphFrame(phys, cfg, 64, 24, worldCtx, null);
    const text = exportGlyphArtifactText(frame, cfg);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(`spatial-glyph-${worldMap}-${cfg.synthMode}.txt`, blob);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 min-h-[420px]">
      {/* Col 1: Viewport Projection & 60Hz Solvers */}
      <section className="sylva-arch-plane bg-[#0a0c10]/92 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#10141b]">
          <span className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase">
            05E · PROJECTION &amp; SOLVERS
          </span>
          <span className="font-mono text-[9px] text-[#8ee6a8] uppercase">{projectionMode}</span>
        </div>
        <div className="p-3.5 flex flex-col gap-3 flex-1 overflow-y-auto sylva-scroll">
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ['webgl', '3D WebGL'],
                ['oklab', '16-Ink'],
                ['glyph2d', '2D 1B'],
              ] as [ViewportProjectionMode, string][]
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onSelectProjectionMode(id);
                  if (id === 'oklab') onPatchSpatialConfig({ viewMode: 'oklab' });
                  if (id === 'glyph2d') onPatchSpatialConfig({ viewMode: 'glyph' });
                }}
                className={`py-2 border font-mono text-[9.5px] font-bold uppercase cursor-pointer ${
                  projectionMode === id
                    ? 'bg-white text-[#050608] border-white'
                    : 'border-white/25 hover:border-white/70'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="pt-2 border-t border-white/15 flex flex-col gap-1">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-white/55">
              Fixed-Step 60Hz Solver
            </span>
            {(
              [
                ['world-room', `Active Room · ${worldMap}`],
                ['road', 'The Road · BARS Spline'],
                ['ride', 'Ride 24 · Frenet Lean'],
                ['rigid2d', '2D Rigid-Body · Seismic'],
                ['hand', 'Procedural Hand · SDF'],
                ['lumen', 'Lumen Field · Orb / Haze'],
              ] as [SpatialSolverId, string][]
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onPatchSpatialConfig({ solver: id });
                  if (projectionMode === 'webgl') onSelectProjectionMode('glyph2d');
                }}
                className={`px-2.5 py-1.5 border text-left font-mono text-[9.5px] uppercase cursor-pointer ${
                  spatialConfig.solver === id
                    ? 'bg-white text-[#050608] border-white font-bold'
                    : 'border-white/20 hover:border-white/65'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {spatialConfig.solver === 'rigid2d' && (
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  ['spawn-box', '+Slab'],
                  ['spawn-disc', '+Orb'],
                  ['quake', 'Quake'],
                  ['reset', 'Reset'],
                ] as ['spawn-box' | 'spawn-disc' | 'quake' | 'reset', string][]
              ).map(([act, lbl]) => (
                <button
                  key={act}
                  type="button"
                  onClick={() => onSpatialAction(act)}
                  className="py-1.5 border border-white/30 hover:bg-white hover:text-[#050608] font-mono text-[8.5px] font-bold uppercase cursor-pointer"
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onCloseMenu}
            className="mt-auto py-2 border border-[#8ee6a8] text-[#8ee6a8] hover:bg-[#8ee6a8] hover:text-[#050608] font-mono text-[9.5px] font-bold uppercase cursor-pointer"
          >
            View Live Full-Bleed Canvas
          </button>
        </div>
      </section>

      {/* Col 2: Predetermined 2D Glyph Synthesis & Cell Bit-Depth */}
      <section className="sylva-arch-plane bg-[#0a0c10]/92 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#10141b]">
          <span className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase">
            05F · 1-BYTE GLYPH GRAMMAR
          </span>
          <span className="font-mono text-[9px] text-white/60 uppercase">
            {spatialConfig.bitsPerCell}B
          </span>
        </div>
        <div className="p-3.5 flex flex-col gap-3 flex-1 overflow-y-auto sylva-scroll">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-white/55">
              Synthesis Modes (5)
            </span>
            {(
              [
                ['grammar', 'Grammar 1B (4-Material)'],
                ['braille', 'Braille 2×4 Sub-Cell'],
                ['contour', 'Vector Contour Edges'],
                ['kinetic', 'Kinetic Velocity Shear'],
                ['certainty', 'Epistemic Certainty Field'],
              ] as [GlyphSynthMode, string][]
            ).map(([id, lbl]) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  onPatchSpatialConfig({ synthMode: id, viewMode: 'glyph' });
                  onSelectProjectionMode('glyph2d');
                }}
                className={`px-2.5 py-1.5 border text-left font-mono text-[9.5px] uppercase cursor-pointer ${
                  spatialConfig.synthMode === id
                    ? 'bg-white text-[#050608] border-white font-bold'
                    : 'border-white/20 hover:border-white/65'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="pt-2 border-t border-white/15 flex flex-col gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-white/55">
              Weightroom Bit Precision
            </span>
            <div className="grid grid-cols-4 gap-1 tabular-nums">
              {([2, 4, 6, 8] as CellBitDepth[]).map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => onPatchSpatialConfig({ bitsPerCell: b })}
                  className={`py-1.5 border font-mono text-[9.5px] font-bold cursor-pointer ${
                    spatialConfig.bitsPerCell === b
                      ? 'bg-white text-[#050608] border-white'
                      : 'border-white/25 hover:border-white/70'
                  }`}
                >
                  {b}-bit
                </button>
              ))}
            </div>
          </div>

          <div className="mt-auto pt-2 border-t border-white/15 grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={handleDownloadTxtFrame}
              className="py-2 border border-white/30 hover:bg-white hover:text-[#050608] font-mono text-[9.5px] font-bold uppercase cursor-pointer"
            >
              Export 64×24 Glyph Frame (.TXT)
            </button>
            <button
              type="button"
              onClick={onExportAsciiHtml}
              className="py-2 bg-white text-[#050608] hover:bg-[#f3c978] font-mono text-[9.5px] font-bold uppercase cursor-pointer"
            >
              Export Playable &lt;15 KB 1B HTML
            </button>
          </div>
        </div>
      </section>

      {/* Col 3: 16-Ink Oklab Palettes, Dither Kernels & Integer Resolution */}
      <section className="sylva-arch-plane bg-[#0a0c10]/92 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#10141b]">
          <span className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase">
            05G · 16-INK OKLAB DITHER
          </span>
          <span className="font-mono text-[9px] text-white/60 uppercase">
            {spatialConfig.resolutionTier}P
          </span>
        </div>
        <div className="p-3.5 flex flex-col gap-3 flex-1 overflow-y-auto sylva-scroll">
          <div className="flex flex-col gap-1">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-white/55">
              16-Ink Presets (6)
            </span>
            <div className="grid grid-cols-2 gap-1">
              {(Object.keys(OKLAB_INK_PRESETS) as OklabInkPresetId[]).map((preset) => {
                const swatches = OKLAB_INK_PRESETS[preset];
                const active = spatialConfig.inkPreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => onPatchSpatialConfig({ inkPreset: preset })}
                    className={`px-2 py-1.5 border font-mono text-[9px] uppercase flex items-center justify-between gap-1 cursor-pointer ${
                      active
                        ? 'bg-white text-[#050608] border-white font-bold'
                        : 'border-white/20 hover:border-white/70'
                    }`}
                  >
                    <span>{preset}</span>
                    <span className="flex gap-0.5">
                      {[6, 10, 12, 15].map((si) => (
                        <span
                          key={si}
                          className="w-1.5 h-1.5 inline-block border border-black/25"
                          style={{ backgroundColor: swatches[si] }}
                        />
                      ))}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-2 border-t border-white/15 flex flex-col gap-1">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-white/55">
              Dither Kernel
            </span>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  ['blue', 'Blue Noise 64²'],
                  ['ordered', 'Ordered 8×8'],
                  ['grain', 'Temporal Grain'],
                  ['none', 'Hard Quant'],
                ] as [DitherKernelId, string][]
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => onPatchSpatialConfig({ ditherKernel: k })}
                  className={`py-1.5 px-1.5 border font-mono text-[8.5px] uppercase cursor-pointer ${
                    spatialConfig.ditherKernel === k
                      ? 'bg-white text-[#050608] border-white font-bold'
                      : 'border-white/20 hover:border-white/65'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-white/15 flex flex-col gap-1">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-white/55">
              Integer Resolution Tier
            </span>
            <div className="grid grid-cols-5 gap-1 tabular-nums">
              {([96, 144, 240, 360, 480] as ResolutionTier[]).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => {
                    onPatchSpatialConfig({ resolutionTier: tier, viewMode: 'oklab' });
                    onSelectProjectionMode('oklab');
                  }}
                  className={`py-1.5 border font-mono text-[8.5px] font-bold cursor-pointer ${
                    spatialConfig.resolutionTier === tier
                      ? 'bg-white text-[#050608] border-white'
                      : 'border-white/20 hover:border-white/65'
                  }`}
                >
                  {tier}p
                </button>
              ))}
            </div>
          </div>

          <div className="pt-2 border-t border-white/15 flex flex-col gap-2">
            {[
              { label: 'Calm Pair Penalty', key: 'calmPenalty', min: 0, max: 1.5, step: 0.05, val: spatialConfig.calmPenalty },
              { label: 'Gravity (m/s²)', key: 'gravity', min: 3, max: 20, step: 0.5, val: spatialConfig.gravity },
              { label: 'Top Speed', key: 'vmax', min: 10, max: 60, step: 2, val: spatialConfig.vmax },
              { label: 'Frenet Lean Assist', key: 'leanAssist', min: 0, max: 1, step: 0.05, val: spatialConfig.leanAssist },
            ].map((sl) => (
              <label key={sl.key} className="flex flex-col gap-0.5">
                <div className="flex justify-between font-mono text-[8.5px] uppercase text-white/65 tabular-nums">
                  <span>{sl.label}</span>
                  <span className="text-white">{sl.val.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={sl.min}
                  max={sl.max}
                  step={sl.step}
                  value={sl.val}
                  onChange={(e) =>
                    onPatchSpatialConfig({ [sl.key]: Number(e.target.value) } as Partial<SpatialLabConfig>)
                  }
                  className="w-full h-1 accent-white cursor-pointer"
                />
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Col 4: Weightroom Quantization Telemetry & Liftability */}
      <section className="sylva-arch-plane bg-[#0a0c10]/92 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#10141b]">
          <span className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase">
            05H · WEIGHTROOM HUD
          </span>
          <span className="font-mono text-[9px] text-[#f3c978] tabular-nums">
            {weightroom ? `${weightroom.packed1ByteRaw} B` : '1536 B'}
          </span>
        </div>
        <div className="p-3.5 flex flex-col gap-3 flex-1 overflow-y-auto sylva-scroll font-mono text-[9.5px]">
          <div className="p-2.5 border border-white/15 bg-[#050608] flex flex-col gap-1.5 tabular-nums">
            <div className="flex justify-between">
              <span className="text-white/55">1B Raw / Delta</span>
              <span className="text-[#f3c978] font-bold">
                {weightroom ? `${weightroom.packed1ByteRaw} B · Δ ${weightroom.deltaBytes} B` : '1536 B · Δ 0 B'}
              </span>
            </div>
            <div className="flex justify-between text-[9px] text-white/75">
              <span>{weightroom ? `${weightroom.minuteStreamKB} KB/min` : '340.0 KB/min'}</span>
              <span>Err {weightroom ? `${weightroom.meanQuantErrorPct.toFixed(2)}%` : '0.72%'}</span>
            </div>

            {weightroom && (
              <>
                <div className="grid grid-cols-4 gap-1 text-[8px] pt-1 border-t border-white/10 text-white/65">
                  <span>Void {weightroom.materialCounts.void}</span>
                  <span>Solid {weightroom.materialCounts.solid}</span>
                  <span>Fluid {weightroom.materialCounts.fluid}</span>
                  <span>Air {weightroom.materialCounts.air}</span>
                </div>
                <svg viewBox="0 0 240 44" className="w-full h-11 block mt-1">
                  {weightroom.sampleOriginals.map((orig, i) => {
                    const q = weightroom.sampleQuantized[i] ?? orig;
                    const x = i * 10 + 1;
                    const hOrig = Math.max(2, orig * 38);
                    const hQ = Math.max(2, q * 38);
                    return (
                      <g key={i}>
                        <rect x={x} y={42 - hOrig} width={4} height={hOrig} fill="#ffffff" opacity={0.28} />
                        <rect x={x + 4} y={42 - hQ} width={4} height={hQ} fill="#f3c978" />
                      </g>
                    );
                  })}
                </svg>
              </>
            )}

            <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[8.5px]">
              <span className="text-white/55">Sample #1</span>
              <div className="flex gap-0.5">
                {(weightroom?.sample0Bits ?? '10110000').split('').map((bit, i) => (
                  <span
                    key={i}
                    className={`w-3.5 h-3.5 inline-flex items-center justify-center border text-[8px] ${
                      bit === '1'
                        ? 'bg-white text-[#050608] border-white font-bold'
                        : 'border-white/25 text-white/55'
                    }`}
                  >
                    {bit}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {weightroom && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[9px] uppercase tracking-[0.1em] text-white/55">
                Hardware Liftability
              </span>
              {weightroom.hardwareFit.map((hw) => (
                <div key={hw.name} className="flex flex-col gap-0.5 text-[8.5px] tabular-nums">
                  <div className="flex justify-between">
                    <span>{hw.name}</span>
                    <span className={hw.fits ? 'text-[#8ee6a8]' : 'text-[#f26a56]'}>
                      {hw.fits ? '✓ Lifts' : '✕ Over'} ({hw.usedKB.toFixed(1)}/{hw.budgetKB} KB)
                    </span>
                  </div>
                  <div className="w-full h-1 bg-white/10 overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.max(3, Math.min(100, hw.pct))}%`,
                        backgroundColor: hw.fits ? '#8ee6a8' : '#f26a56',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={onResetSpatialConfig}
            className="mt-auto py-2 border border-white/30 hover:bg-white hover:text-[#050608] font-mono text-[9.5px] font-bold uppercase cursor-pointer"
          >
            Reset Codec Defaults
          </button>
        </div>
      </section>
    </div>
  );
};

// ============================================================================
// 3. CORTEX PSYCHOPHYSICS TRIAL BENCH PANEL ([05 STYLE])
// ============================================================================

export interface CortexTrialBenchPanelProps {
  paperSkyStyle: PaperSkyVisualStyle;
  visualFilter: VisualFilterSettings;
  physicsProfile: PhysicsProfileId;
  worldMap: WorldMapId;
  uiTemplate: CuratedUiTemplateId;
  spatialConfig: SpatialLabConfig;
  weightroom: WeightroomTelemetry | null;
  onApplyStimulus: (snap: TrialStimulusSnapshot) => void;
  onOpenMonograph: () => void;
}

export const CortexTrialBenchPanel: React.FC<CortexTrialBenchPanelProps> = ({
  paperSkyStyle,
  visualFilter,
  physicsProfile,
  worldMap,
  uiTemplate,
  spatialConfig,
  weightroom,
  onApplyStimulus,
  onOpenMonograph,
}) => {
  const [washoutRemaining, setWashoutRemaining] = useState(0);
  const [controlA, setControlA] = useState<TrialStimulusSnapshot | null>(null);
  const [variantB, setVariantB] = useState<TrialStimulusSnapshot | null>(null);
  const [activeSlot, setActiveSlot] = useState<'single' | 'A-control' | 'B-variant'>('single');
  const [useCase, setUseCase] = useState('Threshold Arrival');
  const [scores, setScores] = useState<PsychophysicsScores>(DEFAULT_SCORES);
  const [artifacts, setArtifacts] = useState<OpticalArtifactFlag[]>(['zero-strain']);
  const [classification, setClassification] = useState<TrialClassification>('sweet-spot');
  const [trialNote, setTrialNote] = useState('');
  const [savedTrials, setSavedTrials] = useState<PsychophysicsTrial[]>(() => loadPsychophysicsTrials());
  const [loggedBanner, setLoggedBanner] = useState<string | null>(null);
  const [detAudit, setDetAudit] = useState<{
    ok: boolean;
    digestA: string;
    digestB: string;
    digestFresh: string;
  } | null>(null);

  const dwellStartRef = useRef<number>(Date.now());
  const [dwellSeconds, setDwellSeconds] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setDwellSeconds(Number(((Date.now() - dwellStartRef.current) / 1000).toFixed(1)));
    }, 250);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (washoutRemaining <= 0) return;
    const id = window.setTimeout(() => {
      setWashoutRemaining((prev) => Math.max(0, Number((prev - 0.1).toFixed(1))));
    }, 100);
    return () => window.clearTimeout(id);
  }, [washoutRemaining]);

  const captureCurrentSnapshot = useCallback((): TrialStimulusSnapshot => ({
    paperSkyStyle,
    palette: visualFilter.palette,
    filterStyle: visualFilter.style,
    glyphSet: visualFilter.glyphSet,
    density: visualFilter.density,
    exposure: visualFilter.exposure,
    contrast: visualFilter.contrast,
    gamma: visualFilter.gamma,
    detail: visualFilter.detail,
    glow: visualFilter.glow,
    glowThreshold: visualFilter.glowThreshold,
    underImage: visualFilter.underImage,
    invert: visualFilter.invert,
    motion: visualFilter.motion,
    physicsProfile,
    worldMap,
    uiTemplate,
    quantizationMeta: {
      solver: spatialConfig.solver,
      viewMode: spatialConfig.viewMode,
      synthMode: spatialConfig.synthMode,
      bitsPerCell: spatialConfig.bitsPerCell,
      inkPreset: spatialConfig.inkPreset,
      ditherKernel: spatialConfig.ditherKernel,
      calmPenalty: spatialConfig.calmPenalty,
      resolutionTier: spatialConfig.resolutionTier,
      certaintyLens: spatialConfig.certaintyLens,
      frameBytes: weightroom?.frameBytes ?? 1536,
      meanQuantErrorPct: weightroom?.meanQuantErrorPct ?? 0.72,
    },
  }), [paperSkyStyle, physicsProfile, spatialConfig, uiTemplate, visualFilter, weightroom, worldMap]);

  const handleToggleArtifact = (flag: OpticalArtifactFlag) => {
    setArtifacts((prev) => {
      if (flag === 'zero-strain') return ['zero-strain'];
      const withoutZero = prev.filter((x) => x !== 'zero-strain');
      return withoutZero.includes(flag)
        ? withoutZero.filter((x) => x !== flag)
        : [...withoutZero, flag];
    });
  };

  const handleLogTrial = () => {
    const updated = appendPsychophysicsTrial({
      useCase,
      abRole: activeSlot,
      dwellSeconds: Math.max(0.5, dwellSeconds),
      stimulus: captureCurrentSnapshot(),
      scores: { ...scores },
      artifacts: artifacts.length ? artifacts : ['zero-strain'],
      classification,
      note: trialNote.trim(),
    });
    setSavedTrials(updated);
    setTrialNote('');
    setLoggedBanner(`Logged ${updated[0].id} · Synced to Audit Monograph`);
    window.setTimeout(() => setLoggedBanner(null), 2800);
  };

  const comfortMean = computeCorticalComfort(scores);
  const resonanceMean = computeResonanceDistinction(scores);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 min-h-[420px]">
      {washoutRemaining > 0 && (
        <div className="fixed inset-0 z-[130] flex flex-col items-center justify-center gap-4 bg-[#96948f] text-[#181818]">
          <div className="text-3xl font-light leading-none">+</div>
          <div className="font-mono text-[11px] uppercase tracking-[0.22em] tabular-nums">
            Chromatic Adaptation Washout · {washoutRemaining.toFixed(1)}s
          </div>
          <p className="text-xs opacity-75 max-w-sm text-center">
            Hold gaze softly on the fixation cross to clear V4 chromatic afterimages before comparing the next stimulus.
          </p>
        </div>
      )}

      {/* Col 1: Controlled A/B, Washout & Bit-Exact Determinism */}
      <section className="sylva-arch-plane bg-[#0a0c10]/92 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#10141b]">
          <span className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase">
            CORTEX PROTOCOL · A/B
          </span>
          <span className="font-mono text-[9px] text-white/60 tabular-nums">
            DWELL {dwellSeconds.toFixed(1)}s
          </span>
        </div>
        <div className="p-3.5 flex flex-col gap-3 flex-1 overflow-y-auto sylva-scroll font-mono text-[9.5px]">
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setWashoutRemaining(3.0);
                dwellStartRef.current = Date.now() + 3000;
              }}
              className="py-2 border border-[#f2b552] text-[#f2b552] hover:bg-[#f2b552] hover:text-[#050608] font-bold uppercase cursor-pointer"
            >
              3s Washout
            </button>
            <button
              type="button"
              onClick={() => {
                setControlA(captureCurrentSnapshot());
                setActiveSlot('A-control');
              }}
              className={`py-2 border font-bold uppercase cursor-pointer ${
                activeSlot === 'A-control'
                  ? 'bg-white text-[#050608] border-white'
                  : 'border-white/30 hover:border-white'
              }`}
            >
              Set A {controlA ? '✓' : ''}
            </button>
            <button
              type="button"
              onClick={() => {
                setVariantB(captureCurrentSnapshot());
                setActiveSlot('B-variant');
              }}
              className={`py-2 border font-bold uppercase cursor-pointer ${
                activeSlot === 'B-variant'
                  ? 'bg-white text-[#050608] border-white'
                  : 'border-white/30 hover:border-white'
              }`}
            >
              Set B {variantB ? '✓' : ''}
            </button>
          </div>

          {controlA && variantB && (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onApplyStimulus(controlA);
                  setActiveSlot('A-control');
                }}
                className="py-1.5 border border-white/30 hover:bg-white hover:text-[#050608] uppercase cursor-pointer"
              >
                Flip → A ({controlA.paperSkyStyle})
              </button>
              <button
                type="button"
                onClick={() => {
                  onApplyStimulus(variantB);
                  setActiveSlot('B-variant');
                }}
                className="py-1.5 border border-white/30 hover:bg-white hover:text-[#050608] uppercase cursor-pointer"
              >
                Flip → B ({variantB.paperSkyStyle})
              </button>
            </div>
          )}

          {/* Bit-Exact Determinism Verification */}
          <div className="p-2.5 border border-white/15 bg-[#050608] flex flex-col gap-1.5">
            <div className="flex items-center justify-between uppercase">
              <span className="text-white/60">Stimulus Determinism</span>
              <button
                type="button"
                onClick={() => setDetAudit(runLumenDeterminismAudit(13.7))}
                className="px-2 py-0.5 border border-white/40 hover:bg-white hover:text-[#050608] text-[8.5px] font-bold cursor-pointer"
              >
                Verify Bit-Exact
              </button>
            </div>
            {detAudit && (
              <div
                className={`flex items-center justify-between text-[9px] tabular-nums ${
                  detAudit.ok ? 'text-[#8ee6a8]' : 'text-[#f26a56]'
                }`}
              >
                <span>{detAudit.ok ? '✓ Bit-Exact Parity' : '✕ Frame Drift'}</span>
                <span>
                  {detAudit.digestA} · {detAudit.digestFresh}
                </span>
              </div>
            )}
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-[9px] uppercase text-white/55">Evaluated Use Case</span>
            <select
              value={useCase}
              onChange={(e) => setUseCase(e.target.value)}
              className="px-2.5 py-1.5 border border-white/25 bg-[#050608] text-white outline-none focus:border-white"
            >
              <option value="Threshold Arrival">Threshold Arrival (Landing)</option>
              <option value="Style & Palette Tuning">Style &amp; Palette Tuning</option>
              <option value="Contemplative Aperture">Contemplative Aperture</option>
              <option value="Room Exploration">Room Exploration &amp; Physics</option>
              <option value="ASCII / Optical Reading">ASCII / Optical Text Reading</option>
            </select>
          </label>

          <button
            type="button"
            onClick={onOpenMonograph}
            className="mt-auto py-2 border border-white/30 hover:bg-white hover:text-[#050608] font-bold uppercase cursor-pointer"
          >
            Open Audit Monograph Workbench ({savedTrials.length})
          </button>
        </div>
      </section>

      {/* Col 2: 5-Axis Cortical & Limbic Scoring */}
      <section className="sylva-arch-plane bg-[#0a0c10]/92 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#10141b]">
          <span className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase">
            5-AXIS CORTICAL LOGGING
          </span>
          <span className="font-mono text-[9px] text-[#8ee6a8] tabular-nums">
            C {comfortMean} · R {resonanceMean}
          </span>
        </div>
        <div className="p-3.5 flex flex-col gap-2.5 flex-1 overflow-y-auto sylva-scroll font-mono text-[9px]">
          {[
            { key: 'v1Comfort', label: 'V1 Edge Comfort (1 Strain → 7 Clear)' },
            { key: 'v4Stability', label: 'V4 Chromatic Calm (1 Glare → 7 Calm)' },
            { key: 'dorsalCoherence', label: 'Dorsal Depth Flow (1 Flat → 7 Grounded)' },
            { key: 'limbicResonance', label: 'Limbic Resonance (1 Stress → 7 Awe)' },
            { key: 'distinction', label: 'Functional Distinction (1 Redundant → 7 Essential)' },
          ].map((axis) => {
            const val = scores[axis.key as keyof PsychophysicsScores];
            return (
              <div key={axis.key} className="flex flex-col gap-1">
                <div className="flex justify-between text-white/65 tabular-nums">
                  <span>{axis.label}</span>
                  <span className="text-white font-bold">{val} / 7</span>
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setScores((prev) => ({ ...prev, [axis.key]: n }))}
                      className={`py-1 border tabular-nums cursor-pointer ${
                        val === n
                          ? 'bg-white text-[#050608] border-white font-bold'
                          : 'border-white/20 hover:border-white/65'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}

          <div className="pt-2 border-t border-white/15 flex flex-col gap-1">
            <span className="text-white/55 uppercase">Observed Optical Artifacts</span>
            <div className="flex flex-wrap gap-1">
              {OPTICAL_ARTIFACT_OPTIONS.map((opt) => {
                const on = artifacts.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleToggleArtifact(opt.id)}
                    className={`px-2 py-0.5 border text-[8.5px] cursor-pointer ${
                      on
                        ? 'bg-white text-[#050608] border-white font-bold'
                        : 'border-white/20 hover:border-white/65'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Col 3: Verdict, Save & Reload Archive */}
      <section className="sylva-arch-plane bg-[#0a0c10]/92 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#10141b]">
          <span className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase">
            VERDICT &amp; SAVED TRIALS
          </span>
          <span className="font-mono text-[9px] text-white/60 tabular-nums">
            {savedTrials.length} LOGGED
          </span>
        </div>
        <div className="p-3.5 flex flex-col gap-2.5 flex-1 overflow-y-auto sylva-scroll font-mono text-[9.5px]">
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['sweet-spot', 'Golden Sweet Spot'],
                ['needs-tuning', 'Needs Tuning'],
                ['redundant', 'Redundant'],
                ['fatiguing', 'Fatiguing'],
              ] as [TrialClassification, string][]
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setClassification(k)}
                className={`py-1.5 border text-[8.5px] font-bold uppercase cursor-pointer ${
                  classification === k
                    ? 'bg-white text-[#050608] border-white'
                    : 'border-white/20 hover:border-white/65'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={trialNote}
            onChange={(e) => setTrialNote(e.target.value)}
            placeholder="Field note (calm horizon, crisp edge contrast)..."
            className="w-full px-2.5 py-1.5 border border-white/25 bg-[#050608] text-white text-[10.5px] font-sans outline-none focus:border-white"
          />

          <button
            type="button"
            onClick={handleLogTrial}
            className="w-full py-2.5 bg-white text-[#050608] hover:bg-[#8ee6a8] font-bold uppercase tracking-[0.12em] cursor-pointer"
          >
            Log Empirical Trial ({dwellSeconds.toFixed(1)}s)
          </button>

          {loggedBanner && (
            <div className="text-[9px] text-[#8ee6a8] text-center">{loggedBanner}</div>
          )}

          <div className="pt-2 border-t border-white/15 flex flex-col gap-1.5 flex-1 min-h-0">
            <span className="text-[8.5px] uppercase text-white/55">Reload Saved Trials</span>
            {savedTrials.length === 0 ? (
              <div className="text-[9.5px] text-white/45 font-sans">
                No trials recorded yet. Log a trial to build your empirical sweet-spot archive.
              </div>
            ) : (
              <div className="flex flex-col gap-1 overflow-y-auto max-h-48 sylva-scroll">
                {savedTrials.slice(0, 10).map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => onApplyStimulus(tr.stimulus)}
                    className="text-left px-2 py-1.5 border border-white/20 hover:border-white cursor-pointer"
                  >
                    <div className="flex justify-between font-bold text-[9px]">
                      <span>
                        {tr.id} · {tr.stimulus.paperSkyStyle} / {tr.stimulus.filterStyle}
                      </span>
                      <span className="text-[#f3c978] uppercase">{tr.classification}</span>
                    </div>
                    <div className="text-[8px] text-white/60 tabular-nums">
                      Comfort {computeCorticalComfort(tr.scores)} · Res/Dist{' '}
                      {computeResonanceDistinction(tr.scores)} · {tr.dwellSeconds}s
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

// ============================================================================
// 4. HAND KIT FOUNDRY PANEL ([07 STUDIO & MONOGRAPH])
// ============================================================================

export interface HandKitFoundryPanelProps {
  tactileHandMode: 'off' | HandStyleId;
  onChangeTactileHandMode: (mode: 'off' | HandStyleId) => void;
}

export const HandKitFoundryPanel: React.FC<HandKitFoundryPanelProps> = ({
  tactileHandMode,
  onChangeTactileHandMode,
}) => {
  const [cfg, setCfg] = useState<HandKitConfig>(DEFAULT_HAND_KIT_CONFIG);
  const [previewGesture, setPreviewGesture] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (!previewGesture) {
      drawHandAsset(canvas, 360, cfg.pose, cfg.pose, 0, cfg.ang, cfg, HAND_BACKDROPS[cfg.bg]);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const dur = gestureDuration(cfg.gBack);
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const t = ((now - start) / 1000) % dur;
      const b = gestureBlendAt(t, cfg.gFps, cfg.gBack);
      drawHandAsset(canvas, 360, cfg.gA, cfg.gB, b, cfg.ang, cfg, HAND_BACKDROPS[cfg.bg]);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [cfg, previewGesture]);

  const patch = (p: Partial<HandKitConfig>) => setCfg((prev) => ({ ...prev, ...p }));

  const handleSaveSinglePng = async () => {
    if (busy) return;
    setBusy(true);
    setProgress(0.2);
    setStatus(`Rendering ${cfg.px}×${cfg.px} PNG...`);
    try {
      await new Promise((r) => window.setTimeout(r, 10));
      const c = document.createElement('canvas');
      drawHandAsset(c, cfg.px, cfg.pose, cfg.pose, 0, cfg.ang, cfg, HAND_BACKDROPS[cfg.bg]);
      const bytes = await canvasToPngBytes(c);
      const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'image/png' });
      const fname = `hand-${cfg.pose}-${cfg.ang}deg-${cfg.style}-${cfg.px}.png`;
      triggerBlobDownload(fname, blob);
      setProgress(1);
      setStatus(`Saved ${fname}`);
    } finally {
      setBusy(false);
    }
  };

  const handleExport40PosePack = async () => {
    if (busy) return;
    setBusy(true);
    setProgress(0);
    setStatus('Building 40-pose sprite pack...');
    try {
      const cellSize = 512;
      const angles = [0, 45, 90, 135, 180, 225, 270, 315];
      const total = HAND_POSE_NAMES.length * angles.length;
      const entries: ZipEntry[] = [];
      const frameCanvas = document.createElement('canvas');
      const sheet = document.createElement('canvas');
      sheet.width = angles.length * 160;
      sheet.height = HAND_POSE_NAMES.length * 160;
      const sg = sheet.getContext('2d')!;
      sg.clearRect(0, 0, sheet.width, sheet.height);

      let done = 0;
      for (let r = 0; r < HAND_POSE_NAMES.length; r++) {
        const pose = HAND_POSE_NAMES[r];
        for (let c = 0; c < angles.length; c++) {
          const ang = angles[c];
          drawHandAsset(frameCanvas, cellSize, pose, pose, 0, ang, cfg, HAND_BACKDROPS[cfg.bg]);
          sg.drawImage(frameCanvas, c * 160, r * 160, 160, 160);
          const pngBytes = await canvasToPngBytes(frameCanvas);
          entries.push({
            name: `hands/hand-${pose}-${String(ang).padStart(3, '0')}deg.png`,
            data: pngBytes,
          });
          done++;
          setProgress(done / (total + 2));
          setStatus(`Packed ${done}/${total} poses (${pose} ${ang}°)`);
          await new Promise((res) => window.setTimeout(res, 0));
        }
      }
      entries.push({ name: 'contact-sheet.png', data: await canvasToPngBytes(sheet) });
      const manifest = {
        id: `hand-kit-${cfg.style}-${cfg.skin}`,
        category: 'character',
        file: 'contact-sheet.png',
        frameWidth: 160,
        frameHeight: 160,
        cols: angles.length,
        rows: HAND_POSE_NAMES.length,
        pivot: [0.5, 0.5],
        materialClass: 1,
        glyphFallback: '✋',
        certainty: 'documented',
        poses: HAND_POSE_NAMES,
        angles,
        style: cfg.style,
        skin: cfg.skin,
        sleeve: cfg.sleeve,
        backdrop: cfg.bg,
      };
      entries.push({
        name: 'asset.json',
        data: new TextEncoder().encode(JSON.stringify(manifest, null, 2)),
      });
      const blob = packStoredZip(entries);
      const fname = `hand-kit-40pack-${cfg.style}-${cfg.skin}.zip`;
      triggerBlobDownload(fname, blob);
      setProgress(1);
      setStatus(`Downloaded ${fname} (40 PNGs + contact-sheet.png + asset.json)`);
    } finally {
      setBusy(false);
    }
  };

  const handleExportGesture = async (forcePngZip: boolean) => {
    if (busy) return;
    setBusy(true);
    setProgress(0);
    setStatus('Rendering gesture sequence...');
    try {
      const dur = gestureDuration(cfg.gBack);
      const totalFrames = Math.max(8, Math.round(dur * cfg.gFps));
      const size = 640;
      const baseName = `hand-gesture-${cfg.gA}-to-${cfg.gB}-${cfg.style}`;

      if (forcePngZip) {
        const c = document.createElement('canvas');
        const entries: ZipEntry[] = [];
        for (let f = 0; f < totalFrames; f++) {
          const b = gestureBlendAt(f / cfg.gFps, cfg.gFps, cfg.gBack);
          drawHandAsset(c, size, cfg.gA, cfg.gB, b, cfg.ang, cfg, null);
          entries.push({
            name: `frame-${String(f).padStart(4, '0')}.png`,
            data: await canvasToPngBytes(c),
          });
          setProgress((f + 1) / totalFrames);
          setStatus(`Packing alpha PNG ${f + 1}/${totalFrames}`);
          await new Promise((r) => window.setTimeout(r, 0));
        }
        triggerBlobDownload(`${baseName}-alpha.zip`, packStoredZip(entries));
        setStatus(`Saved ${baseName}-alpha.zip (${totalFrames} transparent PNGs)`);
      } else {
        const bgHex = HAND_BACKDROPS[cfg.bg] ?? '#00b140';
        const res = await exportDeterministicMp4OrZip({
          width: size,
          height: size,
          fps: cfg.gFps,
          totalFrames,
          filenameBase: baseName,
          drawFrame: (_idx, tSec, canvas) => {
            const b = gestureBlendAt(tSec, cfg.gFps, cfg.gBack);
            drawHandAsset(canvas, size, cfg.gA, cfg.gB, b, cfg.ang, cfg, bgHex);
          },
          onProgress: (p, lbl) => {
            setProgress(p);
            setStatus(lbl);
          },
        });
        setStatus(`Saved ${res.filename} (${Math.round(res.bytes / 1024)} KB)`);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-4 min-h-[420px]">
      <section className="sylva-arch-plane bg-[#0a0c10]/92 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#10141b]">
          <span className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase">
            07D · SDF PREVIEW
          </span>
          <span className="font-mono text-[9px] text-[#f3c978] uppercase">
            {cfg.pose} · {cfg.ang}°
          </span>
        </div>
        <div className="p-3.5 flex flex-col gap-3 flex-1">
          <div
            className="aspect-square w-full border border-white/20 relative overflow-hidden flex items-center justify-center"
            style={{
              backgroundImage:
                cfg.bg === 'clear'
                  ? 'linear-gradient(45deg, rgba(255,255,255,0.08) 25%, transparent 25%), linear-gradient(-45deg, rgba(255,255,255,0.08) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(255,255,255,0.08) 75%), linear-gradient(-45deg, transparent 75%, rgba(255,255,255,0.08) 75%)'
                  : undefined,
              backgroundSize: '18px 18px',
              backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0',
            }}
          >
            <canvas ref={canvasRef} width={360} height={360} className="w-full h-full block" />
          </div>

          <div className="border border-white/15 p-2.5 flex flex-col gap-1.5">
            <span className="font-mono text-[9px] uppercase tracking-[0.1em] text-white/60">
              Live Tactile Hand on Viewport
            </span>
            <div className="grid grid-cols-4 gap-1">
              {(['off', 'clean', 'opendoc', 'dots'] as ('off' | HandStyleId)[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeTactileHandMode(m)}
                  className={`py-1.5 border font-mono text-[9px] font-bold uppercase cursor-pointer ${
                    tactileHandMode === m
                      ? 'bg-white text-[#050608] border-white'
                      : 'border-white/25 hover:border-white/70'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="sylva-arch-plane bg-[#0a0c10]/92 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#10141b]">
          <span className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase">
            07E · HAND KIT FOUNDRY (40-POSE SPRITE PACK &amp; GESTURE VIDEO)
          </span>
          <span className="font-mono text-[9px] text-white/60 uppercase">{cfg.style}</span>
        </div>
        <div className="p-4 flex flex-col gap-3 flex-1 overflow-y-auto sylva-scroll font-mono text-[9.5px]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-[9px] uppercase text-white/55">Pose (5)</span>
              <div className="grid grid-cols-5 gap-1">
                {HAND_POSE_NAMES.map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => {
                      setPreviewGesture(false);
                      patch({ pose: p });
                    }}
                    className={`py-1.5 border text-[9px] font-bold uppercase cursor-pointer ${
                      !previewGesture && cfg.pose === p
                        ? 'bg-white text-[#050608] border-white'
                        : 'border-white/25 hover:border-white/70'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[9px] uppercase text-white/55">Surface Finish</span>
              <div className="grid grid-cols-3 gap-1">
                {(['clean', 'opendoc', 'dots'] as HandStyleId[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => patch({ style: st })}
                    className={`py-1.5 border text-[9px] font-bold uppercase cursor-pointer ${
                      cfg.style === st
                        ? 'bg-white text-[#050608] border-white'
                        : 'border-white/25 hover:border-white/70'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between text-[9px] uppercase text-white/55 tabular-nums">
              <span>Arm Direction</span>
              <span className="text-white">{cfg.ang}°</span>
            </div>
            <div className="grid grid-cols-8 gap-1">
              {COMPASS_ANGLES.map(([deg, lbl]) => (
                <button
                  key={deg}
                  type="button"
                  onClick={() => patch({ ang: deg })}
                  className={`py-1 border text-[9px] cursor-pointer ${
                    cfg.ang === deg
                      ? 'bg-white text-[#050608] border-white font-bold'
                      : 'border-white/20 hover:border-white/70'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
            <input
              type="range"
              min={0}
              max={359}
              value={cfg.ang}
              onChange={(e) => patch({ ang: Number(e.target.value) })}
              className="w-full h-1 accent-white cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="flex flex-col gap-1">
              <span className="text-[9px] uppercase text-white/55">Skin</span>
              <div className="grid grid-cols-4 gap-1">
                {(Object.keys(HAND_SKINS) as HandSkinId[]).map((sk) => (
                  <button
                    key={sk}
                    type="button"
                    onClick={() => patch({ skin: sk })}
                    className={`py-1.5 border text-[8.5px] uppercase flex items-center justify-center gap-1 cursor-pointer ${
                      cfg.skin === sk
                        ? 'bg-white text-[#050608] border-white font-bold'
                        : 'border-white/20 hover:border-white/70'
                    }`}
                  >
                    <span
                      className="w-2 h-2 inline-block border border-black/30"
                      style={{ backgroundColor: HAND_SKINS[sk][0] }}
                    />
                    <span>{sk.slice(0, 1)}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[9px] uppercase text-white/55">Sleeve</span>
              <div className="grid grid-cols-5 gap-1">
                {(['none', ...(Object.keys(HAND_SLEEVES) as Exclude<HandSleeveId, 'none'>[])] as HandSleeveId[]).map((sl) => (
                  <button
                    key={sl}
                    type="button"
                    onClick={() => patch({ sleeve: sl })}
                    className={`py-1.5 border text-[8.5px] uppercase cursor-pointer ${
                      cfg.sleeve === sl
                        ? 'bg-white text-[#050608] border-white font-bold'
                        : 'border-white/20 hover:border-white/70'
                    }`}
                  >
                    {sl === 'none' ? '∅' : sl.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[9px] uppercase text-white/55">Backdrop</span>
              <div className="grid grid-cols-5 gap-1">
                {(['clear', 'green', 'table', 'white', 'black'] as HandBackdropId[]).map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => patch({ bg })}
                    className={`py-1.5 border text-[8px] uppercase cursor-pointer ${
                      cfg.bg === bg
                        ? 'bg-white text-[#050608] border-white font-bold'
                        : 'border-white/20 hover:border-white/70'
                    }`}
                  >
                    {bg === 'green' ? 'FCP' : bg.slice(0, 3)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 items-center pt-2 border-t border-white/15">
            <div className="grid grid-cols-3 gap-1">
              {([1024, 2048, 4096] as (1024 | 2048 | 4096)[]).map((px) => (
                <button
                  key={px}
                  type="button"
                  onClick={() => patch({ px })}
                  className={`py-1.5 border text-[8.5px] tabular-nums cursor-pointer ${
                    cfg.px === px
                      ? 'bg-white text-[#050608] border-white font-bold'
                      : 'border-white/20 hover:border-white/70'
                  }`}
                >
                  {px}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => patch({ shadow: !cfg.shadow })}
              className={`py-1.5 border text-[9px] font-bold uppercase cursor-pointer ${
                cfg.shadow
                  ? 'bg-white text-[#050608] border-white'
                  : 'border-white/25 hover:border-white/70'
              }`}
            >
              Shadow: {cfg.shadow ? 'On' : 'Off'}
            </button>
            <div className="flex items-center gap-1.5 text-[9px] tabular-nums">
              <span className="text-white/55">Dot</span>
              <input
                type="range"
                min={3}
                max={14}
                value={cfg.dot}
                onChange={(e) => patch({ dot: Number(e.target.value) })}
                className="flex-1 h-1 accent-white cursor-pointer"
              />
              <span>{cfg.dot}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSaveSinglePng()}
              className="py-2.5 bg-white text-[#050608] hover:bg-[#f3c978] font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save {cfg.px}px PNG</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleExport40PosePack()}
              className="py-2.5 border border-white/35 hover:bg-white hover:text-[#050608] font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>40-Pose .ZIP + Sheet</span>
            </button>
          </div>

          <div className="pt-2 border-t border-white/15 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="text-[9px] uppercase text-white/55">
                Gesture Loop ({cfg.gA} → {cfg.gB})
              </span>
              <div className="flex items-center gap-1">
                <select
                  value={cfg.gA}
                  onChange={(e) => patch({ gA: e.target.value as HandPoseId })}
                  className="px-1.5 py-0.5 border border-white/25 bg-[#050608] text-white text-[9px] uppercase"
                >
                  {HAND_POSE_NAMES.map((p) => (
                    <option key={p} value={p}>
                      A: {p}
                    </option>
                  ))}
                </select>
                <select
                  value={cfg.gB}
                  onChange={(e) => patch({ gB: e.target.value as HandPoseId })}
                  className="px-1.5 py-0.5 border border-white/25 bg-[#050608] text-white text-[9px] uppercase"
                >
                  {HAND_POSE_NAMES.map((p) => (
                    <option key={p} value={p}>
                      B: {p}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setPreviewGesture((v) => !v)}
                  className={`px-2 py-0.5 border text-[9px] font-bold uppercase flex items-center gap-1 cursor-pointer ${
                    previewGesture
                      ? 'bg-white text-[#050608] border-white'
                      : 'border-white/30 hover:border-white'
                  }`}
                >
                  {previewGesture ? <Square className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
                  <span>{previewGesture ? 'Stop' : 'Preview'}</span>
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExportGesture(false)}
                className="py-2 border border-white/30 hover:bg-white hover:text-[#050608] uppercase flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Film className="w-3.5 h-3.5" />
                <span>Gesture MP4</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExportGesture(true)}
                className="py-2 border border-white/30 hover:bg-white hover:text-[#050608] uppercase flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>Alpha PNG Seq .ZIP</span>
              </button>
            </div>
          </div>

          {(busy || status) && (
            <div className="mt-auto pt-2 border-t border-white/15 flex items-center justify-between gap-2 text-[9px] text-white/75 tabular-nums">
              <span className="truncate">{status}</span>
              {busy && (
                <div className="w-32 h-1.5 border border-white/30 shrink-0 overflow-hidden">
                  <div className="h-full bg-white" style={{ width: `${Math.round(progress * 100)}%` }} />
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

// ============================================================================
// 5. DETERMINISTIC WORLD CAPTURE PANEL ([07 STUDIO & MONOGRAPH])
// ============================================================================

export interface DeterministicCapturePanelProps {
  spatialConfig: SpatialLabConfig;
  worldCtx: WorldRoom2DContext;
  invert: boolean;
}

export const DeterministicCapturePanel: React.FC<DeterministicCapturePanelProps> = ({
  spatialConfig,
  worldCtx,
  invert,
}) => {
  const [captureTarget, setCaptureTarget] = useState<'glyph2d' | 'oklab'>('glyph2d');
  const [captureDuration, setCaptureDuration] = useState<number>(8);
  const [captureFps, setCaptureFps] = useState<24 | 30>(30);
  const [captureRes, setCaptureRes] = useState<'960x540' | '1280x720'>('960x540');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');

  const handleExport = async () => {
    if (busy) return;
    setBusy(true);
    setProgress(0);
    setStatus('Preparing deterministic capture...');
    try {
      const [width, height] = captureRes === '1280x720' ? [1280, 720] : [960, 540];
      const totalFrames = Math.round(captureDuration * captureFps);
      const phys = createInitialSpatialPhysics();
      const cfgSnap: SpatialLabConfig = {
        ...spatialConfig,
        viewMode: captureTarget === 'oklab' ? 'oklab' : 'glyph',
        invert,
      };
      const ditherer = new OklabInkDitherer();
      const thresholdTable = buildThresholdTable(cfgSnap.ditherKernel);
      const scratchOklab = document.createElement('canvas');
      const scratchCtx = scratchOklab.getContext('2d')!;
      let prevPacked: Uint8Array | null = null;
      const inks = OKLAB_INK_PRESETS[cfgSnap.inkPreset] ?? OKLAB_INK_PRESETS.Paper;
      const bgHex = invert ? inks[15] : inks[0];

      const res = await exportDeterministicMp4OrZip({
        width,
        height,
        fps: captureFps,
        totalFrames,
        filenameBase: `${captureTarget}-${cfgSnap.solver}-${worldCtx.worldMap}`,
        drawFrame: (_idx, _tSec, canvas) => {
          const subSteps = Math.max(1, Math.round(60 / captureFps));
          for (let s = 0; s < subSteps; s++) {
            stepSpatialPhysics(
              phys,
              cfgSnap,
              { steer: 0, throttle: true, brake: false, lift: false, action: false },
              worldCtx,
            );
          }
          const ctx = canvas.getContext('2d')!;
          if (captureTarget === 'glyph2d') {
            const frame = synthesizeQuantizedGlyphFrame(phys, cfgSnap, 64, 24, worldCtx, prevPacked);
            prevPacked = frame.packedBytes;
            ctx.fillStyle = bgHex;
            ctx.fillRect(0, 0, width, height);
            const cellW = width / 64;
            const cellH = height / 24;
            const fontSize = Math.max(10, Math.floor(Math.min(cellH * 0.88, cellW * 1.45)));
            ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            for (let r = 0; r < 24; r++) {
              const rowStr = frame.lines[r] || '';
              const cy = (r + 0.5) * cellH;
              for (let c = 0; c < 64; c++) {
                const ch = rowStr[c];
                if (!ch || ch === ' ') continue;
                ctx.fillStyle = frame.colors[r * 64 + c] || inks[15];
                ctx.fillText(ch, (c + 0.5) * cellW, cy);
              }
            }
          } else {
            renderOklabSpatialCanvas(scratchCtx, phys, cfgSnap, ditherer, thresholdTable, worldCtx);
            ctx.imageSmoothingEnabled = false;
            ctx.drawImage(scratchOklab, 0, 0, width, height);
          }
        },
        onProgress: (p, lbl) => {
          setProgress(p);
          setStatus(lbl);
        },
      });
      setStatus(`Exported ${res.filename} (${Math.round(res.bytes / 1024)} KB · ${res.format.toUpperCase()})`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="sylva-arch-plane bg-[#0a0c10]/92 flex flex-col min-h-[380px]">
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/15 bg-[#10141b]">
        <span className="font-mono text-[10px] font-bold tracking-[0.14em] uppercase">
          07F · DETERMINISTIC FRAME-STEPPED MP4 / PNG-ZIP CAPTURE
        </span>
        <span className="font-mono text-[9px] text-[#8ee6a8] uppercase">
          {spatialConfig.solver} · {worldCtx.worldMap}
        </span>
      </div>

      <div className="p-5 flex flex-col gap-4 flex-1 font-mono text-[10px]">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              ['glyph2d', '2D Spatial-Glyph 1B', `Solver: ${spatialConfig.solver} · Mode: ${spatialConfig.synthMode}`],
              ['oklab', '16-Ink Oklab Dither', `Palette: ${spatialConfig.inkPreset} · Tier: ${spatialConfig.resolutionTier}p`],
            ] as ['glyph2d' | 'oklab', string, string][]
          ).map(([id, title, sub]) => (
            <button
              key={id}
              type="button"
              onClick={() => setCaptureTarget(id)}
              className={`p-3.5 border text-left cursor-pointer flex flex-col gap-1 ${
                captureTarget === id
                  ? 'bg-white text-[#050608] border-white'
                  : 'border-white/25 hover:border-white/75'
              }`}
            >
              <span className="font-bold uppercase tracking-[0.1em]">{title}</span>
              <span className={`text-[9px] ${captureTarget === id ? 'text-[#050608]/75' : 'text-white/60'}`}>
                {sub}
              </span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-white/15">
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between uppercase text-[9px] text-white/60 tabular-nums">
              <span>Duration</span>
              <span className="text-white">{captureDuration}s ({captureDuration * captureFps} frames)</span>
            </div>
            <input
              type="range"
              min={3}
              max={30}
              step={1}
              value={captureDuration}
              onChange={(e) => setCaptureDuration(Number(e.target.value))}
              className="w-full h-1 accent-white cursor-pointer"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="uppercase text-[9px] text-white/60">Frame Rate</span>
            <div className="grid grid-cols-2 gap-1.5">
              {([24, 30] as (24 | 30)[]).map((fps) => (
                <button
                  key={fps}
                  type="button"
                  onClick={() => setCaptureFps(fps)}
                  className={`py-1.5 border tabular-nums cursor-pointer ${
                    captureFps === fps
                      ? 'bg-white text-[#050608] border-white font-bold'
                      : 'border-white/25 hover:border-white/70'
                  }`}
                >
                  {fps} fps
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="uppercase text-[9px] text-white/60">Resolution</span>
            <div className="grid grid-cols-2 gap-1.5">
              {(['960x540', '1280x720'] as ('960x540' | '1280x720')[]).map((res) => (
                <button
                  key={res}
                  type="button"
                  onClick={() => setCaptureRes(res)}
                  className={`py-1.5 border tabular-nums cursor-pointer ${
                    captureRes === res
                      ? 'bg-white text-[#050608] border-white font-bold'
                      : 'border-white/25 hover:border-white/70'
                  }`}
                >
                  {res}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleExport()}
          className="mt-2 w-full py-3 bg-white text-[#050608] hover:bg-[#8ee6a8] font-bold uppercase tracking-[0.14em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
        >
          <Film className="w-4 h-4" />
          <span>Render Deterministic H.264 MP4 (Auto PNG .ZIP Fallback)</span>
        </button>

        {(busy || status) && (
          <div className="mt-auto pt-3 border-t border-white/15 flex items-center justify-between gap-3 text-[9.5px] text-white/80 tabular-nums">
            <span>{status}</span>
            {busy && (
              <div className="w-44 h-1.5 border border-white/30 overflow-hidden">
                <div className="h-full bg-white" style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

// ============================================================================
// 6. INLINE AUDIT MONOGRAPH READER PANEL ([07 STUDIO & MONOGRAPH])
// ============================================================================

export interface AuditMonographPanelProps {
  initialHash?: string;
  onJumpToCortexBench: () => void;
}

export const AuditMonographPanel: React.FC<AuditMonographPanelProps> = ({
  initialHash = '',
  onJumpToCortexBench,
}) => {
  const [chapterHash, setChapterHash] = useState(initialHash);

  useEffect(() => {
    setChapterHash(initialHash);
  }, [initialHash]);

  return (
    <section className="sylva-arch-plane bg-[#0a0c10]/95 flex flex-col h-[calc(100vh-190px)] min-h-[460px]">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-white/15 bg-[#10141b] font-mono text-[9.5px] uppercase">
        <div className="flex items-center gap-2 flex-wrap">
          <BookOpen className="w-3.5 h-3.5 text-[#f3c978]" />
          <span className="font-bold tracking-[0.12em]">
            ARCHITECTURAL &amp; PSYCHOPHYSICS MONOGRAPH (18 CH.)
          </span>
          <div className="flex items-center gap-1 ml-1">
            {(
              [
                ['', 'Overview'],
                ['#ch12', 'Ch.12 Workbench'],
                ['#ch18', 'Ch.18 Foundry Archive'],
              ] as [string, string][]
            ).map(([h, lbl]) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setChapterHash(h)}
                className={`px-2 py-0.5 border text-[8.5px] cursor-pointer ${
                  chapterHash === h
                    ? 'bg-white text-[#050608] border-white font-bold'
                    : 'border-white/25 hover:border-white/70'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onJumpToCortexBench}
            className="px-2 py-1 border border-[#8ee6a8] text-[#8ee6a8] hover:bg-[#8ee6a8] hover:text-[#050608] font-bold cursor-pointer"
          >
            Cortex Trial Bench
          </button>
          <a
            href="/asset-generation-rubric.md"
            download="asset-generation-rubric.md"
            className="px-2 py-1 border border-white/30 hover:bg-white hover:text-[#050608]"
          >
            Rubric .MD
          </a>
          <a
            href="/audit-review.html"
            download="architectural-psychophysics-monograph.html"
            className="px-2 py-1 border border-white/30 hover:bg-white hover:text-[#050608]"
          >
            Download .HTML
          </a>
        </div>
      </div>

      <iframe
        key={chapterHash}
        src={`/audit-review.html${chapterHash}`}
        title="Architectural & Psychophysics Monograph"
        className="w-full flex-1 border-0 bg-[#f7f4ee]"
      />
    </section>
  );
};

// Re-export icons for convenience
export { Hand, Sparkles };
