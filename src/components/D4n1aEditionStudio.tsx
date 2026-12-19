// D4N1A Edition — Call-First Paper Sky Architecture Studio
// Visual System: Cobalt Blue Garamond (#183A8A on #FAF9F5 / #FFFFFF negative space, 1px hairline rules).
// Zero pill badges, zero backdrop-blur over WebGL, zero pulsating status dots; collapses to Pure Sky (H).

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  D4N1A_ASSET_LIBRARIES,
  D4N1A_CARD_INKS,
  D4N1A_LOADOUT_CATALOG,
  D4N1A_LOADOUT_CATEGORIES,
  D4N1A_RING_PATTERNS,
  D4N1A_SPRITE_RESIDENTS,
  D4N1A_TOWERS,
  DEFAULT_D4N1A_DROP_IN_ASSETS,
  DEFAULT_D4N1A_RESIDENTS,
  DEFAULT_D4N1A_VISUALS,
  D4n1aAssetLibraryPack,
  D4n1aAvatarMode,
  D4n1aCallGovernorState,
  D4n1aCardScale,
  D4n1aChain,
  D4n1aDropInAsset,
  D4n1aFpsPolicy,
  D4n1aLoadoutCategory,
  D4n1aPlacedResident,
  D4n1aQuantBits,
  D4n1aSpriteResidentId,
  D4n1aVisualNodeKey,
  D4n1aVisualNodes,
  buildLayeredRoomHash,
  buildResidentSpriteCanvas,
  computeDropInWeightroomMetrics,
  createClosedLoopGovernorMemory,
  generateReadableCallRoomCode,
  randomizeD4n1aVisuals,
  rollSingleD4n1aNode,
  stepClosedLoopCallGovernor,
} from '../engine/d4n1a/d4n1aTypes';
import {
  D4n1aLiveCallEngine,
  type D4n1aLiveCallSnapshot,
  type D4n1aSyncedVisualPatch,
} from '../engine/d4n1a/d4n1aLiveCallEngine';
import {
  D4n1aPatchResult,
  buildD4n1aClaudeIntegrationGuide,
  buildD4n1aReceiptHtml,
  buildD4n1aSharePreviewUrl,
  patchOnaroomWithD4n1aLayer,
} from '../engine/d4n1a/d4n1aExporters';
import { ONAROOM_MOODS, ONAROOM_STYLES } from '../engine/onaroomPaperSkyLobby';
import { PlaceableId, VIRGINIA_ITEMS, isInstrumentId } from '../data/virginiaTrees';
import {
  D4n1aCameraFocus,
  D4n1aExplorerTelemetry,
  D4n1aSkyCanvas,
} from './D4n1aSkyCanvas';
import { D4n1aChainDock } from './D4n1aChainDock';
import { D4n1aPreCallCheck, type D4n1aPreCallResult } from './D4n1aPreCallCheck';
import { D4n1aAudioPauseView } from './D4n1aAudioPauseView';

export interface D4n1aEditionStudioProps {
  open: boolean;
  onClose: () => void;
  exitLabel?: string;
}

type LeftDrawerTab = null | 'nodes' | 'clearing' | 'call' | 'layer';

const GARAMOND_STYLE = { fontFamily: '"EB Garamond", Georgia, serif' };

const PeerVideoFeed: React.FC<{ stream: MediaStream; label: string; muted?: boolean }> = ({
  stream,
  label,
  muted = false,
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
    <div className="border border-[#183A8A]/22 bg-[#FAF9F5]">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={muted}
        className="w-full aspect-video object-cover bg-[#10296A]/10 block"
      />
      <div className="px-2 py-1 text-[12px] text-[#183A8A] border-t border-[#183A8A]/14" style={GARAMOND_STYLE}>
        {label}
      </div>
    </div>
  );
};

/** Synthesizes gentle felt-hammer Upright Piano, Concert Harp, or Marimba tones via Web Audio */
function playClearingInstrumentChord(assetId: PlaceableId): void {
  if (typeof window === 'undefined') return;
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return;
  const ctx = new AudioCtx();
  const now = ctx.currentTime;

  const chord =
    assetId === 'concert-harp'
      ? [293.66, 369.99, 440.0, 587.33, 739.99]
      : assetId === 'marimba'
        ? [261.63, 329.63, 392.0, 523.25]
        : assetId === 'standing-cello'
          ? [130.81, 196.0, 261.63]
          : assetId === 'singing-bowl'
            ? [432.0, 864.0, 1296.0]
            : assetId === 'modular-synth'
              ? [174.61, 220.0, 261.63, 329.63]
              : [220.0, 277.18, 329.63, 440.0];

  chord.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type =
      assetId === 'marimba' || assetId === 'singing-bowl'
        ? 'sine'
        : assetId === 'standing-cello' || assetId === 'modular-synth'
          ? 'sawtooth'
          : 'triangle';
    osc.frequency.setValueAtTime(freq, now + idx * 0.055);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(
      assetId === 'standing-cello' || assetId === 'modular-synth' ? 920 : assetId === 'upright-piano' ? 1450 : 2100,
      now + idx * 0.055,
    );

    const t0 = now + idx * 0.055;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(assetId === 'marimba' ? 0.14 : 0.1, t0 + 0.016);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + (assetId === 'concert-harp' ? 1.85 : 1.35));

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 2.0);
  });

  window.setTimeout(() => {
    void ctx.close().catch(() => {});
  }, 2400);
}

function downloadTextFile(filename: string, content: string, mimeType = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function downloadHtmlFile(filename: string, content: string): void {
  downloadTextFile(filename, content, 'text/html;charset=utf-8');
}

function parseInitialVisualsFromHash(): D4n1aVisualNodes {
  if (typeof window === 'undefined') return DEFAULT_D4N1A_VISUALS;
  const raw = (window.location.hash || '').slice(1).toLowerCase();
  const parts = raw.split('~d4n1a-');
  if (!parts[1]) return DEFAULT_D4N1A_VISUALS;
  const segs = parts[1].split('-');
  const code = segs[0] || 'phm';
  const towerMap: Record<string, D4n1aVisualNodes['towerId']> = {
    p: 'perimeter',
    s: 'spire',
    r: 'rotunda',
    z: 'ziggurat',
    c: 'cloister',
    m: 'moebius',
    k: 'crown',
  };
  const ringMap: Record<string, D4n1aVisualNodes['ringPattern']> = {
    h: 'halo',
    d: 'double',
    s: 'spiral',
    t: 'staggered',
  };
  const scaleMap: Record<string, D4n1aCardScale> = {
    s: 'S',
    m: 'M',
    l: 'L',
  };
  return {
    ...DEFAULT_D4N1A_VISUALS,
    towerId: towerMap[code[0]] ?? DEFAULT_D4N1A_VISUALS.towerId,
    ringPattern: ringMap[code[1]] ?? DEFAULT_D4N1A_VISUALS.ringPattern,
    cardScale: scaleMap[code[2]] ?? DEFAULT_D4N1A_VISUALS.cardScale,
    styleIndex: Math.max(0, Math.min(ONAROOM_STYLES.length - 1, parseInt(segs[1] ?? '1', 10) || 1)),
    paletteIndex: Math.max(0, Math.min(ONAROOM_MOODS.length - 1, parseInt(segs[2] ?? '0', 10) || 0)),
    seed: parseInt(segs[3] ?? '4102', 10) || 4102,
  };
}

function parseInitialRoomCodeFromHash(): string {
  if (typeof window === 'undefined') return 'sky-d4n1';
  const raw = (window.location.hash || '').slice(1).toLowerCase();
  if (!raw || raw === 'workspace') return 'sky-d4n1';
  const parts = raw.split('~d4n1a-');
  const clean = (parts[0] || '').replace(/[^a-z0-9-]/g, '').slice(0, 24);
  return clean || 'sky-d4n1';
}

function hasIncomingCallLinkHash(): boolean {
  if (typeof window === 'undefined') return false;
  const raw = (window.location.hash || '').slice(1).toLowerCase();
  if (!raw || raw === 'workspace') return false;
  return raw.includes('~d4n1a-') || raw.length >= 4;
}

const INITIAL_CALL_SNAPSHOT: D4n1aLiveCallSnapshot = {
  status: 'idle',
  roomCode: null,
  displayName: 'Guest',
  micActive: false,
  camActive: false,
  screenActive: false,
  localAudioLevel: 0,
  localCamStream: null,
  localScreenStream: null,
  peers: [],
  stats: {
    audioJitterMs: 0,
    packetLossPct: 0,
    rttMs: 0,
    activeRelays: 0,
    connectedPeers: 0,
  },
  errorNotice: null,
};

export const D4n1aEditionStudio: React.FC<D4n1aEditionStudioProps> = ({
  open,
  onClose,
  exitLabel = 'Exit',
}) => {
  const [roomCode, setRoomCode] = useState<string>(parseInitialRoomCodeFromHash);
  const [visuals, setVisuals] = useState<D4n1aVisualNodes>(parseInitialVisualsFromHash);
  const [drawerTab, setDrawerTab] = useState<LeftDrawerTab>(null);
  const [pureSky, setPureSky] = useState(false);

  // Instant pre-call mic check gate: auto-opens when a guest arrives via a shared call link
  const [preCallOpen, setPreCallOpen] = useState<boolean>(hasIncomingCallLinkHash);

  // Live serverless WebRTC call engine (Trystero multi-relay + public STUN)
  const callEngineRef = useRef<D4n1aLiveCallEngine | null>(null);
  const [callSnapshot, setCallSnapshot] = useState<D4n1aLiveCallSnapshot>(INITIAL_CALL_SNAPSHOT);
  const isRemoteSyncRef = useRef(false);

  // Drop-In Clearing starts with JUST ONE Pink Flowering Cherry tree + Sprite Residents
  const [dropInAssets, setDropInAssets] = useState<D4n1aDropInAsset[]>(DEFAULT_D4N1A_DROP_IN_ASSETS);
  const [residents, setResidents] = useState<D4n1aPlacedResident[]>(DEFAULT_D4N1A_RESIDENTS);
  const [loadoutCategory, setLoadoutCategory] = useState<D4n1aLoadoutCategory | 'residents'>('trees');
  const [activeLibraryId, setActiveLibraryId] = useState<string>('single-blossom');
  const [customLibraries, setCustomLibraries] = useState<D4n1aAssetLibraryPack[]>([]);
  const [quantBits, setQuantBits] = useState<D4n1aQuantBits>(6);

  // Avatar Mode: Articulated Paper Sky Protagonist (default) or minimalist Orb
  const [avatarMode, setAvatarMode] = useState<D4n1aAvatarMode>('protagonist');
  const [cardsFlipped, setCardsFlipped] = useState(false);

  // Persistent Anchored Chains + active Chain Dock
  const [chains, setChains] = useState<D4n1aChain[]>([]);
  const [activeChainId, setActiveChainId] = useState<string | null>(null);
  const [sessionNotes, setSessionNotes] = useState('');

  // Explorer & Camera focus state
  const [cameraFocus, setCameraFocus] = useState<D4n1aCameraFocus>('tower');
  const [jumpSignal, setJumpSignal] = useState(0);
  const [resetExplorerSignal, setResetExplorerSignal] = useState(0);
  const [explorer, setExplorer] = useState<D4n1aExplorerTelemetry>({
    x: 0,
    y: 0,
    z: 11.5,
    radius: 11.5,
    yaw: 0,
    inFloatingField: false,
    jumpSteps: 0,
    trailPoints: [],
    physicsState: 'Meadow',
    jumpsRemaining: 3,
    isGliding: false,
    onGround: true,
  });

  // Closed-Loop Variable FPS & Call Clarity Governor state
  const [fpsPolicy, setFpsPolicy] = useState<D4n1aFpsPolicy>('auto');
  const [simulatedPeers, setSimulatedPeers] = useState(1);
  const [projectorActive, setProjectorActive] = useState(false);
  const [lastFrameMs, setLastFrameMs] = useState(11);
  const [tabHidden, setTabHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false,
  );
  const [govTick, setGovTick] = useState(0);
  const govMemoryRef = useRef(createClosedLoopGovernorMemory());

  // Toast notice & ONAROOM patcher status
  const [notice, setNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const [patching, setPatching] = useState(false);
  const [lastPatchResult, setLastPatchResult] = useState<D4n1aPatchResult | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const flashNotice = useCallback((msg: string) => {
    setNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setNotice(null), 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  // Initialize serverless Trystero live call engine once & subscribe to state + visual sync
  useEffect(() => {
    const engine = new D4n1aLiveCallEngine();
    callEngineRef.current = engine;
    const unsubSnap = engine.subscribe((snap) => {
      setCallSnapshot(snap);
    });
    const unsubVis = engine.onRemoteVisualSync((patch: D4n1aSyncedVisualPatch) => {
      isRemoteSyncRef.current = true;
      setVisuals((prev) => ({
        ...prev,
        styleIndex: Math.max(0, Math.min(ONAROOM_STYLES.length - 1, patch.styleIndex)),
        paletteIndex: Math.max(0, Math.min(ONAROOM_MOODS.length - 1, patch.paletteIndex)),
        towerId: patch.towerId,
        ringPattern: patch.ringPattern,
        cardScale: patch.cardScale,
        seed: patch.seed,
      }));
      setCardsFlipped(patch.cardsFlipped);
      window.setTimeout(() => {
        isRemoteSyncRef.current = false;
      }, 60);
    });
    return () => {
      unsubSnap();
      unsubVis();
      void engine.leaveCall();
      callEngineRef.current = null;
    };
  }, []);

  // Sync local visual mutations to live call peers
  useEffect(() => {
    if (callSnapshot.status !== 'live' || isRemoteSyncRef.current) return;
    callEngineRef.current?.broadcastVisualState(visuals, cardsFlipped);
  }, [
    callSnapshot.status,
    visuals.styleIndex,
    visuals.paletteIndex,
    visuals.towerId,
    visuals.ringPattern,
    visuals.cardScale,
    visuals.seed,
    cardsFlipped,
  ]);

  // Sync local spatial explorer position to live call peers (5.5 Hz throttled inside engine)
  useEffect(() => {
    if (callSnapshot.status !== 'live') return;
    callEngineRef.current?.broadcastPose(explorer.x, explorer.y, explorer.z, explorer.yaw);
  }, [callSnapshot.status, explorer.x, explorer.y, explorer.z, explorer.yaw]);

  // Track tab visibility so background tabs immediately pause WebGL to protect audio
  useEffect(() => {
    const onVis = () => setTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Periodic governor heartbeat while live so slow-up 6s recovery hysteresis advances cleanly
  useEffect(() => {
    if (callSnapshot.status !== 'live' && fpsPolicy !== 'auto') return;
    const id = window.setInterval(() => setGovTick((n) => n + 1), 1500);
    return () => window.clearInterval(id);
  }, [callSnapshot.status, fpsPolicy]);

  // Compute closed-loop Call Priority Governor budgets from real WebRTC stats + frame time
  const governor: D4n1aCallGovernorState = useMemo(() => {
    const isLive = callSnapshot.status === 'live';
    const livePeersCount = isLive ? callSnapshot.peers.length : 0;
    const totalPeers = isLive ? Math.max(1, livePeersCount + 1) : simulatedPeers;
    const anyVideoActive = projectorActive || callSnapshot.screenActive || callSnapshot.camActive;
    const evalRes = stepClosedLoopCallGovernor(govMemoryRef.current, {
      policy: fpsPolicy,
      totalPeers,
      livePeersCount,
      projectorActive: anyVideoActive,
      voiceSafe: visuals.voiceSafe,
      lastFrameMs,
      audioJitterMs: callSnapshot.stats.audioJitterMs,
      packetLossPct: callSnapshot.stats.packetLossPct,
      rttMs: callSnapshot.stats.rttMs,
      tabHidden,
      nowMs: performance.now(),
    });
    return {
      policy: fpsPolicy,
      simulatedPeers,
      livePeersCount,
      projectorActive: anyVideoActive,
      micActive: isLive ? callSnapshot.micActive : true,
      lastFrameMs,
      audioJitterMs: callSnapshot.stats.audioJitterMs,
      packetLossPct: callSnapshot.stats.packetLossPct,
      rttMs: callSnapshot.stats.rttMs,
      tabHidden,
      ...evalRes,
    };
  }, [
    fpsPolicy,
    simulatedPeers,
    projectorActive,
    visuals.voiceSafe,
    lastFrameMs,
    tabHidden,
    callSnapshot.status,
    callSnapshot.peers.length,
    callSnapshot.screenActive,
    callSnapshot.camActive,
    callSnapshot.micActive,
    callSnapshot.stats.audioJitterMs,
    callSnapshot.stats.packetLossPct,
    callSnapshot.stats.rttMs,
    govTick,
  ]);

  // Push Opus voice priority + adaptive video bitrate/fps ceilings into live RTCPeerConnections
  useEffect(() => {
    if (callSnapshot.status !== 'live') return;
    callEngineRef.current?.applySenderCaps(
      governor.videoMaxKbps,
      governor.videoMaxFps,
      governor.audioKbps,
    );
  }, [callSnapshot.status, governor.videoMaxKbps, governor.videoMaxFps, governor.audioKbps, callSnapshot.peers.length]);

  const shareHash = useMemo(() => buildLayeredRoomHash(roomCode, visuals), [roomCode, visuals]);
  const shareUrl = useMemo(() => buildD4n1aSharePreviewUrl(roomCode, visuals), [roomCode, visuals]);
  const weightroom = useMemo(
    () => computeDropInWeightroomMetrics(dropInAssets, chains, quantBits, residents.length),
    [dropInAssets, chains, quantBits, residents.length],
  );
  const allLibraries = useMemo(
    () => [...D4N1A_ASSET_LIBRARIES, ...customLibraries],
    [customLibraries],
  );
  const residentPreviews = useMemo(() => {
    const map: Record<string, string> = {};
    if (typeof document === 'undefined') return map;
    for (const r of D4N1A_SPRITE_RESIDENTS) {
      map[r.id] = buildResidentSpriteCanvas(r.id, 0).toDataURL();
    }
    return map;
  }, []);

  // Keyboard shortcuts while D4N1A Studio is open (Space/WASD/F/Shift handled directly by SkyCanvas physics)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code === 'KeyH') {
        e.preventDefault();
        setPureSky((v) => !v);
      } else if (e.code === 'KeyR' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setVisuals((prev) => randomizeD4n1aVisuals(prev));
      } else if (e.code === 'Escape') {
        e.preventDefault();
        if (activeChainId) {
          setActiveChainId(null);
        } else if (drawerTab) {
          setDrawerTab(null);
        } else if (pureSky) {
          setPureSky(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, activeChainId, drawerTab, pureSky, onClose]);

  const activeChain = useMemo(
    () => chains.find((c) => c.id === activeChainId) ?? null,
    [chains, activeChainId],
  );

  // Anchor a persistent Chain once explorer has jumped 3+ cards beyond the ring
  const handleAnchorChain = useCallback(() => {
    if (explorer.jumpSteps < 3 || explorer.trailPoints.length < 3) {
      flashNotice('Jump at least 3 floating cards past the ring to anchor a persistent Chain.');
      return;
    }
    const idx = chains.length + 1;
    const angle = Math.atan2(explorer.x, -explorer.z);
    const normalizedAngle = angle < 0 ? angle + Math.PI * 2 : angle;
    const newChain: D4n1aChain = {
      id: `chain-${Date.now().toString(36)}`,
      label: `Chain ${idx} · Sky Sheet`,
      anchorAngle: normalizedAngle,
      jumpSteps: explorer.jumpSteps,
      pathPoints: explorer.trailPoints.slice(),
      activeTool: 'image-sheet',
      notes: '',
      images: [],
      youtubeUrl: '',
      youtubeId: '',
      archiveItem: null,
      pins: [],
      pinLinks: [],
      boardSnapshots: {},
      createdAt: Date.now(),
    };
    setChains((prev) => [...prev, newChain]);
    setActiveChainId(newChain.id);
    setCameraFocus({ chainId: newChain.id });
    setResetExplorerSignal((n) => n + 1);
    flashNotice(`Anchored ${newChain.label} (${newChain.jumpSteps} cards outward).`);
  }, [explorer, chains.length, flashNotice]);

  const handleUpdateChain = useCallback(
    (patch: Partial<D4n1aChain>) => {
      if (!activeChainId) return;
      setChains((prev) => prev.map((c) => (c.id === activeChainId ? { ...c, ...patch } : c)));
    },
    [activeChainId],
  );

  const handleDeleteChain = useCallback((chainId: string) => {
    setChains((prev) => prev.filter((c) => c.id !== chainId));
    setActiveChainId((cur) => (cur === chainId ? null : cur));
    setCameraFocus('tower');
  }, []);

  const handleAddClearingAsset = useCallback(
    (assetId: PlaceableId) => {
      const count = dropInAssets.length;
      const angle = count === 0 ? 0 : (count * 1.18) % (Math.PI * 2);
      const radius = count === 0 ? 0 : 4.2 + (count % 3) * 2.2;
      const placed: D4n1aDropInAsset = {
        uid: `drop-${Date.now().toString(36)}-${count}`,
        assetId,
        x: Math.round(Math.cos(angle) * radius * 10) / 10,
        z: Math.round(Math.sin(angle) * radius * 10) / 10,
        rotation: angle,
        scale: 1.0,
      };
      setDropInAssets((prev) => [...prev, placed]);
      setCameraFocus('clearing');
      const itemMeta = VIRGINIA_ITEMS.find((v) => v.id === assetId);
      if (isInstrumentId(assetId)) {
        playClearingInstrumentChord(assetId);
        flashNotice(`Placed ${itemMeta?.commonName ?? assetId} in the clearing — sounding acoustic voice.`);
      } else {
        flashNotice(`Placed ${itemMeta?.commonName ?? assetId} in the Drop-In Clearing.`);
      }
    },
    [dropInAssets.length, flashNotice],
  );

  const handleApplyLibraryPack = useCallback(
    (pack: D4n1aAssetLibraryPack, mode: 'replace' | 'append') => {
      const nextItems: D4n1aDropInAsset[] = pack.items.map((it, idx) => ({
        uid: `lib-${pack.id}-${Date.now().toString(36)}-${idx}`,
        assetId: it.assetId,
        x: it.x,
        z: it.z,
        rotation: it.rotation,
        scale: it.scale,
      }));
      setDropInAssets((prev) => (mode === 'replace' ? nextItems : [...prev, ...nextItems]));
      setActiveLibraryId(pack.id);
      setCameraFocus('clearing');
      flashNotice(`${mode === 'replace' ? 'Loaded' : 'Appended'} library "${pack.name}" (${nextItems.length} items).`);
    },
    [flashNotice],
  );

  const handleImportLibraryJson = useCallback(
    async (file: File | null) => {
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as {
          name?: string;
          tagline?: string;
          items?: { assetId: PlaceableId; x?: number; z?: number; rotation?: number; scale?: number }[];
        };
        const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
        const validIds = new Set(VIRGINIA_ITEMS.map((v) => v.id));
        const items = rawItems
          .filter((it) => it && typeof it.assetId === 'string' && validIds.has(it.assetId))
          .slice(0, 32)
          .map((it, idx) => ({
            assetId: it.assetId,
            x: typeof it.x === 'number' ? Math.max(-15, Math.min(15, it.x)) : Math.cos(idx * 1.2) * 5,
            z: typeof it.z === 'number' ? Math.max(-15, Math.min(15, it.z)) : Math.sin(idx * 1.2) * 5,
            rotation: typeof it.rotation === 'number' ? it.rotation : 0,
            scale: typeof it.scale === 'number' ? Math.max(0.5, Math.min(1.6, it.scale)) : 1,
          }));
        if (items.length === 0) {
          flashNotice('Library JSON contained no recognized VIRGINIA_ITEMS asset IDs.');
          return;
        }
        const pack: D4n1aAssetLibraryPack = {
          id: `custom-${Date.now().toString(36)}`,
          name: (parsed.name || file.name.replace(/\.json$/i, '')).slice(0, 32),
          tagline: (parsed.tagline || 'Imported custom Drop-In Asset Library pack.').slice(0, 88),
          categoryLabel: `${items.length} items · Custom`,
          items,
        };
        setCustomLibraries((prev) => [pack, ...prev]);
        handleApplyLibraryPack(pack, 'replace');
      } catch {
        flashNotice('Could not parse asset library JSON file.');
      }
    },
    [flashNotice, handleApplyLibraryPack],
  );

  const handleExportLoadoutJson = useCallback(() => {
    const payload = {
      schema: 'd4n1a-dropin-library-v1',
      name: `D4N1A ${roomCode} Loadout`,
      tagline: `${dropInAssets.length} clearing items · ${weightroom.packedManifestBytes} B quantized manifest`,
      bitsPerCoord: quantBits,
      items: dropInAssets.map(({ assetId, x, z, rotation, scale }) => ({ assetId, x, z, rotation, scale })),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `d4n1a-library-${roomCode || 'sky'}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
    flashNotice(`Exported Drop-In Asset Library (${dropInAssets.length} items · JSON).`);
  }, [roomCode, dropInAssets, weightroom.packedManifestBytes, quantBits, flashNotice]);

  const handleRemoveOneAssetOfKind = useCallback((assetId: PlaceableId) => {
    setDropInAssets((prev) => {
      const idx = [...prev].reverse().findIndex((a) => a.assetId === assetId);
      if (idx === -1) return prev;
      const targetIndex = prev.length - 1 - idx;
      return prev.filter((_, i) => i !== targetIndex);
    });
  }, []);

  const handleClickDropInAsset = useCallback(
    (asset: D4n1aDropInAsset) => {
      const itemMeta = VIRGINIA_ITEMS.find((v) => v.id === asset.assetId);
      if (isInstrumentId(asset.assetId)) {
        playClearingInstrumentChord(asset.assetId);
        flashNotice(`${itemMeta?.commonName ?? asset.assetId} sounded in the clearing.`);
      } else {
        flashNotice(`${itemMeta?.commonName ?? asset.assetId} · Drop-In Clearing anchor.`);
      }
    },
    [flashNotice],
  );

  const handleInviteResident = useCallback(
    (residentId: D4n1aSpriteResidentId) => {
      const spec = D4N1A_SPRITE_RESIDENTS.find((r) => r.id === residentId);
      const nextItem: D4n1aPlacedResident = {
        uid: `res-${residentId}-${Date.now().toString(36)}`,
        residentId,
        seed: Math.floor(10 + Math.random() * 980),
      };
      setResidents((prev) => [...prev, nextItem]);
      setCameraFocus('clearing');
      flashNotice(`Invited ${spec?.name ?? residentId} (${spec?.role ?? 'Resident'}) into the meadow (+2△ · 10 B).`);
    },
    [flashNotice],
  );

  const handleDismissResident = useCallback((residentId: D4n1aSpriteResidentId) => {
    setResidents((prev) => {
      const revIdx = [...prev].reverse().findIndex((r) => r.residentId === residentId);
      if (revIdx === -1) return prev;
      const target = prev.length - 1 - revIdx;
      return prev.filter((_, i) => i !== target);
    });
  }, []);

  const handleClickResident = useCallback(
    (residentId: D4n1aSpriteResidentId) => {
      const spec = D4N1A_SPRITE_RESIDENTS.find((r) => r.id === residentId);
      if (spec) {
        flashNotice(`${spec.name} · ${spec.role} — ${spec.bio}`);
      }
    },
    [flashNotice],
  );

  const handleExportReceipt = useCallback(() => {
    const html = buildD4n1aReceiptHtml({
      roomCode,
      shareHash,
      visuals,
      governor,
      chains,
      dropInAssets,
      sessionNotes,
    });
    const safeRoom = roomCode.replace(/[^a-z0-9-]/gi, '') || 'sky-d4n1';
    downloadHtmlFile(`d4n1a-receipt-${safeRoom}.html`, html);
    flashNotice(`Downloaded printable Architectural Receipt (d4n1a-receipt-${safeRoom}.html).`);
  }, [roomCode, shareHash, visuals, governor, chains, dropInAssets, sessionNotes, flashNotice]);

  const handleExportPatchedOnaroom = useCallback(async () => {
    setPatching(true);
    try {
      const res = await fetch('./assets/aistudio/index2_79012050.html');
      if (!res.ok) throw new Error(`Base ONAROOM file returned HTTP ${res.status}`);
      const baseHtml = await res.text();
      const result = patchOnaroomWithD4n1aLayer(baseHtml, visuals);
      setLastPatchResult(result);
      const safeRoom = roomCode.replace(/[^a-z0-9-]/gi, '') || 'sky-d4n1';
      downloadHtmlFile(`onaroom-d4n1a-layer-${safeRoom}.html`, result.html);
      flashNotice(
        `Exported patched ONAROOM D4N1A Layer (${result.hooksMatched}/${result.hooksTotal} hooks · +${Math.round(result.injectedBytes / 1024)} KB).`,
      );
    } catch (err) {
      flashNotice(err instanceof Error ? err.message : 'Could not patch ONAROOM HTML.');
    } finally {
      setPatching(false);
    }
  }, [visuals, roomCode, flashNotice]);

  const handleExportClaudeGuide = useCallback(() => {
    const markdown = buildD4n1aClaudeIntegrationGuide({
      roomCode,
      shareHash,
      visuals,
      governor,
      chains,
      dropInAssets,
      sessionNotes,
      residentsCount: residents.length,
    });
    downloadTextFile('D4N1A-ONAROOM-CLAUDE-INTEGRATION.md', markdown, 'text/markdown;charset=utf-8');
    flashNotice('Downloaded D4N1A-ONAROOM-CLAUDE-INTEGRATION.md (optimized for Claude + samtreetv/ONAROOM).');
  }, [roomCode, shareHash, visuals, governor, chains, dropInAssets, sessionNotes, residents.length, flashNotice]);

  const handleCopyShareLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      flashNotice(`Copied call link (${shareHash}).`);
      window.setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      flashNotice(`Call hash: ${shareHash}`);
    }
  }, [shareUrl, shareHash, flashNotice]);

  const handleNewCallLink = useCallback(async () => {
    const freshRoom = generateReadableCallRoomCode();
    setRoomCode(freshRoom);
    const freshHash = buildLayeredRoomHash(freshRoom, visuals);
    const freshUrl = buildD4n1aSharePreviewUrl(freshRoom, visuals);
    try {
      window.history.replaceState(null, '', freshHash);
    } catch {
      // ignore iframe history restrictions
    }
    try {
      await navigator.clipboard.writeText(freshUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
      flashNotice(`New call link copied (#${freshRoom}) — ready to join or share.`);
    } catch {
      flashNotice(`Created call room #${freshRoom}.`);
    }
    if (callSnapshot.status === 'idle') {
      setPreCallOpen(true);
    } else {
      await callEngineRef.current?.joinCall({
        roomCode: freshRoom,
        displayName: callSnapshot.displayName,
        startMuted: !callSnapshot.micActive,
        initialVisuals: { visuals, cardsFlipped },
      });
    }
  }, [visuals, cardsFlipped, callSnapshot.status, callSnapshot.displayName, callSnapshot.micActive, flashNotice]);

  const handleJoinFromPreCall = useCallback(
    async (result: D4n1aPreCallResult) => {
      setPreCallOpen(false);
      const nextHash = buildLayeredRoomHash(roomCode, visuals);
      try {
        window.history.replaceState(null, '', nextHash);
      } catch {
        // ignore
      }
      await callEngineRef.current?.joinCall({
        roomCode,
        displayName: result.displayName,
        initialAudioStream: result.audioStream,
        startMuted: result.startMuted,
        deviceId: result.deviceId,
        initialVisuals: { visuals, cardsFlipped },
      });
      flashNotice(
        result.audioStream
          ? `Connected to live room #${roomCode} (${result.startMuted ? 'muted' : 'mic live'}).`
          : `Connected to live room #${roomCode} in Listen-Only mode.`,
      );
    },
    [roomCode, visuals, cardsFlipped, flashNotice],
  );

  const handleLeaveCall = useCallback(async () => {
    await callEngineRef.current?.leaveCall();
    flashNotice('Left live call — 3D space remains active locally.');
  }, [flashNotice]);

  const handleResume3D = useCallback(() => {
    govMemoryRef.current.tierIndex = 1;
    govMemoryRef.current.severeSinceMs = 0;
    govMemoryRef.current.healthySinceMs = performance.now();
    if (fpsPolicy === 'paused') {
      setFpsPolicy('auto');
    } else {
      setGovTick((n) => n + 1);
    }
  }, [fpsPolicy]);

  const toggleNodeLock = (key: D4n1aVisualNodeKey) => {
    setVisuals((prev) => ({
      ...prev,
      locks: {
        ...prev.locks,
        [key]: !prev.locks[key],
      },
    }));
  };

  if (!open) return null;

  const currentStyle = ONAROOM_STYLES[visuals.styleIndex] ?? ONAROOM_STYLES[0];
  const currentMood = ONAROOM_MOODS[visuals.paletteIndex] ?? ONAROOM_MOODS[0];
  const currentTower = D4N1A_TOWERS.find((t) => t.id === visuals.towerId) ?? D4N1A_TOWERS[0];
  const currentRing = D4N1A_RING_PATTERNS.find((r) => r.id === visuals.ringPattern) ?? D4N1A_RING_PATTERNS[0];
  const currentInk = D4N1A_CARD_INKS[visuals.cardInkIndex] ?? D4N1A_CARD_INKS[0];

  const toggleDrawer = (tab: Exclude<LeftDrawerTab, null>) => {
    setDrawerTab((cur) => (cur === tab ? null : tab));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="D4N1A Edition — Call-First Paper Sky Architecture"
      className="fixed inset-0 z-[92] bg-[#FAF9F5] text-[#183A8A] overflow-hidden select-none"
    >
      {/* ── INSTANT PRE-CALL MIC CHECK GATE (Mounts before WebGL when opening a call link) ── */}
      {preCallOpen ? (
        <D4n1aPreCallCheck
          roomCode={roomCode}
          formationLabel={currentTower.label}
          styleLabel={currentStyle.label}
          shareUrl={shareUrl}
          onJoin={(res) => void handleJoinFromPreCall(res)}
          onBrowseOnly={() => setPreCallOpen(false)}
        />
      ) : (
        <>
          {/* ── FULL-BLEED 3D SKY ARCHITECTURE VIEWPORT (100% OPEN CENTER) ── */}
          <D4n1aSkyCanvas
            visuals={visuals}
            governor={governor}
            chains={chains}
            activeChainId={activeChainId}
            dropInAssets={dropInAssets}
            avatarMode={avatarMode}
            residents={residents}
            cardsFlipped={cardsFlipped}
            livePeers={callSnapshot.peers}
            cameraFocus={cameraFocus}
            jumpSignal={jumpSignal}
            resetExplorerSignal={resetExplorerSignal}
            onExplorerChange={setExplorer}
            onSelectChain={(id) => {
              setActiveChainId(id);
              setCameraFocus({ chainId: id });
            }}
            onClickDropInAsset={handleClickDropInAsset}
            onClickResident={handleClickResident}
            onStartWalking={() => setCameraFocus('explorer')}
            onFrameTimeSample={setLastFrameMs}
          />

          {/* ── AUDIO-ONLY FOCUS OVERLAY WHEN CLOSED-LOOP GOVERNOR PAUSES 3D (0 FPS) ── */}
          {governor.renderPaused && (
            <D4n1aAudioPauseView
              roomCode={roomCode}
              governor={governor}
              callSnapshot={callSnapshot}
              onToggleMic={() => void callEngineRef.current?.toggleMic()}
              onCopyInvite={() => void handleCopyShareLink()}
              onResume3D={handleResume3D}
              onLeaveCall={() => void handleLeaveCall()}
            />
          )}
        </>
      )}

      {/* ── PURE SKY MINIMAL RESTORE TRIGGER ── */}
      {pureSky && (
        <button
          type="button"
          onClick={() => setPureSky(false)}
          className="fixed top-4 right-4 z-40 px-3.5 py-1.5 bg-[#FAF9F5] border border-[#183A8A]/30 text-[#183A8A] text-[14px] hover:bg-[#183A8A] hover:text-[#FAF9F5] transition-colors cursor-pointer"
          style={GARAMOND_STYLE}
        >
          Show D4N1A Menu (H)
        </button>
      )}

      {/* ── QUIET TOP NOTICE (Single hairline text bar, no toast blobs) ── */}
      {notice && !pureSky && (
        <div
          className="fixed top-[54px] left-1/2 -translate-x-1/2 z-40 px-4 py-1.5 bg-[#FFFFFF] border border-[#183A8A]/28 text-[#183A8A] text-[14px] pointer-events-none"
          style={GARAMOND_STYLE}
        >
          {notice}
        </div>
      )}

      {!pureSky && (
        <>
          {/* ── TOP MAIN MENU STRIP (Cobalt Blue Garamond · Negative Space Hairline) ── */}
          <header className="fixed top-0 inset-x-0 z-30 h-[48px] bg-[#FAF9F5] border-b border-[#183A8A]/20 px-4 flex items-center justify-between gap-3 overflow-x-auto">
            {/* Brand + Room */}
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-[20px] font-semibold tracking-[0.06em] text-[#183A8A]" style={GARAMOND_STYLE}>
                D4N1A
              </span>
              <span className="h-4 w-px bg-[#183A8A]/20" />
              <span className="text-[13.5px] italic text-[#4A63A3]" style={GARAMOND_STYLE}>
                #{roomCode}
              </span>
            </div>

            {/* Instant Lobby Visual Mode Toggles */}
            <nav aria-label="Lobby visual modes" className="flex items-center gap-3 shrink-0">
              {ONAROOM_STYLES.map((st, idx) => {
                const active = !visuals.voiceSafe && visuals.styleIndex === idx;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setVisuals((prev) => ({ ...prev, styleIndex: idx, voiceSafe: false }))}
                    className={`py-1 text-[14.5px] whitespace-nowrap border-b transition-colors cursor-pointer ${
                      active
                        ? 'border-[#183A8A] text-[#183A8A] font-semibold'
                        : 'border-transparent text-[#4A63A3] hover:text-[#183A8A]'
                    }`}
                    style={GARAMOND_STYLE}
                  >
                    {st.shortLabel}
                  </button>
                );
              })}
            </nav>

            <span className="h-4 w-px bg-[#183A8A]/20 shrink-0" />

            {/* Unified 36-Card Morphing Formation Toggles + S/M/L Card Scale */}
            <nav aria-label="Unified card formations" className="flex items-center gap-1.5 shrink-0">
              {D4N1A_TOWERS.map((tw) => {
                const active = visuals.towerId === tw.id;
                return (
                  <button
                    key={tw.id}
                    type="button"
                    onClick={() => {
                      setVisuals((prev) => ({ ...prev, towerId: tw.id }));
                      setCameraFocus('tower');
                    }}
                    title={tw.tagline}
                    className={`px-1.5 py-0.5 text-[13px] whitespace-nowrap border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                        : 'border-transparent text-[#4A63A3] hover:border-[#183A8A]/30 hover:text-[#183A8A]'
                    }`}
                    style={GARAMOND_STYLE}
                  >
                    {tw.shortLabel}
                  </button>
                );
              })}
              <span className="h-3.5 w-px bg-[#183A8A]/20 mx-0.5 shrink-0" />
              <div className="flex items-center border border-[#183A8A]/25" title="Scale unified & catch cards (S / M / L)">
                {(['S', 'M', 'L'] as D4n1aCardScale[]).map((sc) => {
                  const active = visuals.cardScale === sc;
                  return (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setVisuals((prev) => ({ ...prev, cardScale: sc }))}
                      className={`px-1.5 py-0.5 font-mono text-[10.5px] transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#183A8A] text-[#FAF9F5]'
                          : 'bg-[#FAF9F5] text-[#4A63A3] hover:text-[#183A8A]'
                      }`}
                    >
                      {sc}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => setCardsFlipped((f) => !f)}
                title={
                  cardsFlipped
                    ? 'Showing Monet Giverny gallery inward — click to flip XD/XP back inward'
                    : 'XD/XP faces inside, Monet Giverny palette outside — click to flip cards 180°'
                }
                className={`px-2 py-0.5 text-[12.5px] whitespace-nowrap border transition-colors cursor-pointer ${
                  cardsFlipped
                    ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                    : 'border-[#183A8A]/25 text-[#4A63A3] hover:border-[#183A8A] hover:text-[#183A8A]'
                }`}
                style={GARAMOND_STYLE}
              >
                Flip
              </button>
            </nav>

            <span className="h-4 w-px bg-[#183A8A]/20 shrink-0" />

            {/* Right Controls: Call Link, Join/In Call, Randomize, Drawers, Pure Sky, Exit */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleNewCallLink()}
                title="Generate a fresh GitHub call room link and copy it to your clipboard"
                className="px-2.5 py-0.5 border border-[#183A8A] text-[13.5px] text-[#183A8A] hover:bg-[#183A8A] hover:text-[#FAF9F5] transition-colors cursor-pointer whitespace-nowrap"
                style={GARAMOND_STYLE}
              >
                New Call Link
              </button>
              <button
                type="button"
                onClick={() => {
                  if (callSnapshot.status === 'idle') {
                    setPreCallOpen(true);
                  } else {
                    toggleDrawer('call');
                  }
                }}
                title={
                  callSnapshot.status === 'live'
                    ? `Live call in #${roomCode} (${callSnapshot.peers.length + 1} in room) — open call controls`
                    : 'Run mic check and join live peer-to-peer call'
                }
                className={`px-2.5 py-0.5 text-[13.5px] transition-colors cursor-pointer whitespace-nowrap ${
                  callSnapshot.status === 'live'
                    ? 'bg-[#183A8A] text-[#FAF9F5] hover:bg-[#10296A]'
                    : 'bg-[#183A8A] text-[#FAF9F5] hover:bg-[#10296A]'
                }`}
                style={GARAMOND_STYLE}
              >
                {callSnapshot.status === 'live'
                  ? `In Call (${callSnapshot.peers.length + 1})`
                  : callSnapshot.status === 'connecting'
                    ? 'Connecting…'
                    : 'Join Call'}
              </button>
              <button
                type="button"
                onClick={() => setVisuals((prev) => randomizeD4n1aVisuals(prev))}
                title="Randomize all unlocked visual output nodes (R)"
                className="px-2 py-0.5 border border-[#183A8A]/35 text-[13.5px] text-[#183A8A] hover:border-[#183A8A] transition-colors cursor-pointer"
                style={GARAMOND_STYLE}
              >
                Randomize
              </button>
              {(
                [
                  ['nodes', 'Nodes'],
                  ['clearing', 'Loadout'],
                  ['call', governor.renderPaused ? 'Call · 0fps' : visuals.voiceSafe ? 'Call · Safe' : 'Call'],
                  ['layer', 'Receipt & Layer'],
                ] as [Exclude<LeftDrawerTab, null>, string][]
              ).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => toggleDrawer(tab)}
                  className={`py-0.5 text-[14px] whitespace-nowrap border-b transition-colors cursor-pointer ${
                    drawerTab === tab
                      ? 'border-[#183A8A] text-[#183A8A] font-semibold'
                      : 'border-transparent text-[#4A63A3] hover:text-[#183A8A]'
                  }`}
                  style={GARAMOND_STYLE}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPureSky(true)}
                title="Hide all menus for pure sky view (H)"
                className="text-[13.5px] text-[#4A63A3] hover:text-[#183A8A] cursor-pointer whitespace-nowrap"
                style={GARAMOND_STYLE}
              >
                Pure Sky
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-2.5 py-0.5 border border-[#183A8A]/30 text-[13.5px] text-[#183A8A] hover:bg-[#183A8A] hover:text-[#FAF9F5] transition-colors cursor-pointer whitespace-nowrap"
                style={GARAMOND_STYLE}
              >
                {exitLabel}
              </button>
            </div>
          </header>

          {/* ── LEFT NEGATIVE-SPACE DRAWER (On-Demand, Never Blocks Center Viewport) ── */}
          {drawerTab && (
            <aside className="fixed top-[56px] left-4 bottom-[66px] z-30 w-[min(368px,calc(100vw-32px))] bg-[#FAF9F5] border border-[#183A8A]/25 text-[#183A8A] flex flex-col">
              <div className="px-5 py-3 border-b border-[#183A8A]/16 bg-[#FFFFFF] flex items-center justify-between">
                <h2 className="text-[19px] font-medium" style={GARAMOND_STYLE}>
                  {drawerTab === 'nodes'
                    ? '8-Node Visual Randomizer'
                    : drawerTab === 'clearing'
                      ? 'Drop-In Loadout & Weightroom'
                      : drawerTab === 'call'
                        ? 'Call Priority Governor'
                        : 'Architectural Receipt & ONAROOM Layer'}
                </h2>
                <button
                  type="button"
                  onClick={() => setDrawerTab(null)}
                  className="text-[13px] text-[#4A63A3] hover:text-[#183A8A] cursor-pointer"
                  style={GARAMOND_STYLE}
                >
                  Close
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto px-5 py-4 flex flex-col gap-4">
                {/* ── TAB 1: 7-NODE VISUAL RANDOMIZER ── */}
                {drawerTab === 'nodes' && (
                  <>
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#183A8A]/14">
                      <div>
                        <div className="text-[14px] text-[#4A63A3]" style={GARAMOND_STYLE}>
                          Deterministic Seed · #{visuals.seed}
                        </div>
                        <div className="text-[12.5px] text-[#4A63A3]" style={GARAMOND_STYLE}>
                          Lock any node to preserve it while randomizing the rest.
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setVisuals((prev) => randomizeD4n1aVisuals(prev))}
                        className="px-3.5 py-1.5 bg-[#183A8A] text-[#FAF9F5] text-[14px] cursor-pointer hover:bg-[#10296A]"
                        style={GARAMOND_STYLE}
                      >
                        Roll All Nodes
                      </button>
                    </div>

                    <div className="flex flex-col divide-y divide-[#183A8A]/12 border border-[#183A8A]/18 bg-[#FFFFFF]">
                      {(
                        [
                          { key: 'styleIndex', label: '1. Visual Engine', value: currentStyle.label },
                          { key: 'paletteIndex', label: '2. Sky & Paper Mood', value: currentMood.label },
                          { key: 'towerId', label: '3. Card Formation (Unified 36)', value: currentTower.label },
                          { key: 'ringPattern', label: '4. Perimeter Cadence', value: currentRing.label },
                          { key: 'cardScale', label: '5. Card Scale (S / M / L)', value: visuals.cardScale === 'S' ? 'Small (0.72×)' : visuals.cardScale === 'L' ? 'Large (1.42×)' : 'Medium (1.0×)' },
                          { key: 'grain', label: '6. Stipple / Grain', value: `${Math.round(visuals.grain * 100)}%` },
                          { key: 'wave', label: '7. Card Buoyancy Wave', value: `${Math.round(visuals.wave * 100)}%` },
                          { key: 'cardInkIndex', label: '8. Card Ink Accent', value: currentInk.label },
                        ] as { key: D4n1aVisualNodeKey; label: string; value: string }[]
                      ).map((row) => {
                        const locked = Boolean(visuals.locks[row.key]);
                        return (
                          <div key={row.key} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[12px] uppercase tracking-[0.08em] text-[#4A63A3]" style={GARAMOND_STYLE}>
                                {row.label}
                              </div>
                              <div className="text-[15.5px] text-[#183A8A] truncate" style={GARAMOND_STYLE}>
                                {row.value}
                              </div>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setVisuals((prev) => rollSingleD4n1aNode(prev, row.key))}
                                className="px-2 py-0.5 border border-[#183A8A]/25 text-[12.5px] hover:bg-[#183A8A]/8 cursor-pointer"
                                style={GARAMOND_STYLE}
                              >
                                Roll
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleNodeLock(row.key)}
                                className={`px-2 py-0.5 border text-[12.5px] cursor-pointer ${
                                  locked
                                    ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                                    : 'border-[#183A8A]/25 text-[#4A63A3]'
                                }`}
                                style={GARAMOND_STYLE}
                              >
                                {locked ? 'Locked' : 'Lock'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Direct Sliders for Grain & Wave + Mood / Ring selectors */}
                    <div className="flex flex-col gap-3 pt-1">
                      <label className="flex flex-col gap-1">
                        <div className="flex justify-between text-[13.5px]" style={GARAMOND_STYLE}>
                          <span>Grain / Stipple Intensity</span>
                          <span className="font-mono text-[11px]">{Math.round(visuals.grain * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.02}
                          value={visuals.grain}
                          onChange={(e) => setVisuals((p) => ({ ...p, grain: parseFloat(e.target.value) }))}
                          className="accent-[#183A8A]"
                        />
                      </label>
                      <label className="flex flex-col gap-1">
                        <div className="flex justify-between text-[13.5px]" style={GARAMOND_STYLE}>
                          <span>Sky Card Wave</span>
                          <span className="font-mono text-[11px]">{Math.round(visuals.wave * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.02}
                          value={visuals.wave}
                          onChange={(e) => setVisuals((p) => ({ ...p, wave: parseFloat(e.target.value) }))}
                          className="accent-[#183A8A]"
                        />
                      </label>
                      <div>
                        <div className="text-[12.5px] uppercase tracking-[0.08em] text-[#4A63A3] mb-1.5" style={GARAMOND_STYLE}>
                          Card Scale (Unified Deck &amp; Catch-Cards)
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(
                            [
                              ['S', 'Small · 0.72×'],
                              ['M', 'Medium · 1.0×'],
                              ['L', 'Large · 1.42×'],
                            ] as [D4n1aCardScale, string][]
                          ).map(([sc, lbl]) => (
                            <button
                              key={sc}
                              type="button"
                              onClick={() => setVisuals((p) => ({ ...p, cardScale: sc }))}
                              className={`px-2 py-1.5 border text-[13px] text-center cursor-pointer ${
                                visuals.cardScale === sc
                                  ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                                  : 'border-[#183A8A]/22 bg-[#FFFFFF] text-[#183A8A]'
                              }`}
                              style={GARAMOND_STYLE}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="text-[12.5px] uppercase tracking-[0.08em] text-[#4A63A3] mb-1.5" style={GARAMOND_STYLE}>
                          Perimeter Halo Cadence
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {D4N1A_RING_PATTERNS.map((rp) => (
                            <button
                              key={rp.id}
                              type="button"
                              onClick={() => setVisuals((p) => ({ ...p, ringPattern: rp.id, towerId: 'perimeter' }))}
                              className={`px-2.5 py-1.5 border text-[13.5px] text-left cursor-pointer ${
                                visuals.ringPattern === rp.id
                                  ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                                  : 'border-[#183A8A]/22 bg-[#FFFFFF] text-[#183A8A]'
                              }`}
                              style={GARAMOND_STYLE}
                            >
                              {rp.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {/* ── TAB 2: DROP-IN LOADOUT, ASSET LIBRARIES & WEIGHTROOM METRICS ── */}
                {drawerTab === 'clearing' && (
                  <>
                    {/* Weightroom-Inspired Spatial Liftability Telemetry */}
                    <div className="p-3.5 bg-[#FFFFFF] border border-[#183A8A]/22 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] uppercase tracking-[0.1em] text-[#4A63A3]" style={GARAMOND_STYLE}>
                          Weightroom Spatial Budget
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-[#183A8A]">
                          {weightroom.packedManifestBytes} B · Δ {weightroom.deltaBytes} B
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-[12px] border-y border-[#183A8A]/12 py-2 font-mono tabular-nums">
                        <div>
                          <div className="text-[10px] text-[#4A63A3]">STREAM</div>
                          <div className="text-[#183A8A]">{weightroom.minuteStreamKB} KB/m</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#4A63A3]">GEOMETRY</div>
                          <div className="text-[#183A8A]">{weightroom.estimatedTris.toLocaleString()} △</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#4A63A3]">QUANT ERR</div>
                          <div className="text-[#183A8A]">{weightroom.meanQuantErrorPct}%</div>
                        </div>
                      </div>

                      {/* Quantized Bit-Depth Selector + Sample Bit-Word */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          {([4, 6, 8] as D4n1aQuantBits[]).map((b) => (
                            <button
                              key={b}
                              type="button"
                              onClick={() => setQuantBits(b)}
                              className={`px-2 py-0.5 border font-mono text-[10.5px] cursor-pointer ${
                                quantBits === b
                                  ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                                  : 'border-[#183A8A]/22 text-[#4A63A3]'
                              }`}
                            >
                              {b}-bit
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center gap-0.5 font-mono text-[10px]" title="Quantized sample coordinate word">
                          {weightroom.sampleBitWord.split('').map((bit, i) => (
                            <span
                              key={i}
                              className={`w-4 h-4 flex items-center justify-center border ${
                                bit === '1'
                                  ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                                  : 'border-[#183A8A]/20 text-[#4A63A3]'
                              }`}
                            >
                              {bit}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Category Distribution Line (Zero Pills) */}
                      <div className="flex items-center justify-between text-[12px] text-[#4A63A3]" style={GARAMOND_STYLE}>
                        <span>
                          Trees {weightroom.categoryCounts.trees} · Flora {weightroom.categoryCounts.flora} · Sound{' '}
                          {weightroom.categoryCounts.sound} · Build {weightroom.categoryCounts.build} · Residents{' '}
                          {residents.length}
                        </span>
                      </div>

                      {/* Hardware Liftability Envelopes ("Who can lift this loadout?") */}
                      <div className="flex flex-col gap-1.5 pt-1 border-t border-[#183A8A]/12">
                        <div className="text-[11px] uppercase tracking-[0.08em] text-[#4A63A3]" style={GARAMOND_STYLE}>
                          Hardware Liftability Envelopes
                        </div>
                        {weightroom.hardwareFit.map((hw) => (
                          <div key={hw.name} className="flex flex-col gap-0.5">
                            <div className="flex items-center justify-between text-[11.5px]">
                              <span className="text-[#183A8A]" style={GARAMOND_STYLE}>
                                {hw.name}
                              </span>
                              <span className="font-mono text-[10px] tabular-nums text-[#4A63A3]">
                                {hw.fits ? 'Lifts' : 'Heavy'} · {hw.capLabel}
                              </span>
                            </div>
                            <div className="h-[3px] w-full bg-[#183A8A]/12">
                              <div
                                className={`h-full ${hw.fits ? 'bg-[#183A8A]' : 'bg-[#C93B2B]'}`}
                                style={{ width: `${Math.max(4, Math.min(100, hw.pct))}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Loadable Asset Libraries (Presets + JSON Import/Export) */}
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] uppercase tracking-[0.1em] text-[#4A63A3]" style={GARAMOND_STYLE}>
                          Asset Libraries
                        </span>
                        <div className="flex items-center gap-2.5 text-[12.5px]" style={GARAMOND_STYLE}>
                          <label className="underline cursor-pointer text-[#183A8A]">
                            Load JSON
                            <input
                              type="file"
                              accept=".json,application/json"
                              className="hidden"
                              onChange={(e) => {
                                void handleImportLibraryJson(e.target.files?.[0] ?? null);
                                e.target.value = '';
                              }}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={handleExportLoadoutJson}
                            className="underline cursor-pointer text-[#4A63A3] hover:text-[#183A8A]"
                          >
                            Save JSON
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-col divide-y divide-[#183A8A]/14 border border-[#183A8A]/18 bg-[#FFFFFF]">
                        {allLibraries.map((pack) => {
                          const isCur = activeLibraryId === pack.id;
                          return (
                            <div key={pack.id} className="p-3 flex flex-col gap-1.5">
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-[15.5px] font-medium text-[#183A8A]" style={GARAMOND_STYLE}>
                                  {pack.name}
                                </span>
                                <span className="font-mono text-[10px] text-[#4A63A3] shrink-0">
                                  {pack.categoryLabel}
                                </span>
                              </div>
                              <p className="text-[13px] leading-snug text-[#4A63A3]" style={GARAMOND_STYLE}>
                                {pack.tagline}
                              </p>
                              <div className="flex items-center gap-2 pt-0.5">
                                <button
                                  type="button"
                                  onClick={() => handleApplyLibraryPack(pack, 'replace')}
                                  className={`px-2.5 py-0.5 border text-[13px] cursor-pointer transition-colors ${
                                    isCur
                                      ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                                      : 'border-[#183A8A] text-[#183A8A] hover:bg-[#183A8A] hover:text-[#FAF9F5]'
                                  }`}
                                  style={GARAMOND_STYLE}
                                >
                                  Load Pack
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleApplyLibraryPack(pack, 'append')}
                                  className="px-2.5 py-0.5 border border-[#183A8A]/25 text-[13px] text-[#4A63A3] hover:text-[#183A8A] cursor-pointer"
                                  style={GARAMOND_STYLE}
                                >
                                  + Append
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Categorized Individual Drop-In Catalog + Sprite Residents */}
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between border-b border-[#183A8A]/16 gap-2">
                        <div className="flex items-center gap-3 overflow-x-auto">
                          {D4N1A_LOADOUT_CATEGORIES.map((cat) => {
                            const active = loadoutCategory === cat.id;
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => setLoadoutCategory(cat.id)}
                                className={`pb-1.5 text-[14px] whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                                  active
                                    ? 'border-[#183A8A] text-[#183A8A] font-semibold'
                                    : 'border-transparent text-[#4A63A3] hover:text-[#183A8A]'
                                }`}
                                style={GARAMOND_STYLE}
                              >
                                {cat.label}
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            onClick={() => setLoadoutCategory('residents')}
                            className={`pb-1.5 text-[14px] whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                              loadoutCategory === 'residents'
                                ? 'border-[#183A8A] text-[#183A8A] font-semibold'
                                : 'border-transparent text-[#4A63A3] hover:text-[#183A8A]'
                            }`}
                            style={GARAMOND_STYLE}
                          >
                            Residents ({residents.length})
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setDropInAssets(DEFAULT_D4N1A_DROP_IN_ASSETS);
                            setActiveLibraryId('single-blossom');
                            flashNotice('Reset clearing to the single pink blossom tree.');
                          }}
                          className="pb-1.5 text-[12px] text-[#4A63A3] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                          style={GARAMOND_STYLE}
                        >
                          Reset 1 Tree
                        </button>
                      </div>

                      {loadoutCategory === 'residents' ? (
                        <div className="flex flex-col gap-2">
                          <div className="p-2.5 bg-[#FFFFFF] border border-[#183A8A]/18 text-[12.5px] leading-snug text-[#4A63A3]" style={GARAMOND_STYLE}>
                            Pixel-art Sprite Residents cost <span className="font-mono text-[10.5px] text-[#183A8A]">2△ · 10 B</span> each — the meadow easily hosts 40–100+ local sprites while keeping live WebRTC voice calls clean for 4–6 human peers.
                          </div>
                          <div className="flex flex-col divide-y divide-[#183A8A]/14 border border-[#183A8A]/18 bg-[#FFFFFF]">
                            {D4N1A_SPRITE_RESIDENTS.map((res) => {
                              const count = residents.filter((r) => r.residentId === res.id).length;
                              return (
                                <div key={res.id} className="p-3 flex items-start gap-3">
                                  {residentPreviews[res.id] && (
                                    <img
                                      src={residentPreviews[res.id]}
                                      alt={res.name}
                                      className="w-11 h-11 shrink-0 border border-[#183A8A]/18 bg-[#FAF9F5] p-0.5"
                                      style={{ imageRendering: 'pixelated' }}
                                    />
                                  )}
                                  <div className="flex-1 min-w-0 flex flex-col gap-1">
                                    <div className="flex items-baseline justify-between gap-2">
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="text-[15.5px] font-medium text-[#183A8A] truncate" style={GARAMOND_STYLE}>
                                          {res.name}
                                        </span>
                                        <span className="text-[12px] italic text-[#4A63A3] truncate" style={GARAMOND_STYLE}>
                                          {res.role}
                                        </span>
                                      </div>
                                      <span className="font-mono text-[10px] tabular-nums text-[#4A63A3] shrink-0">
                                        2△ · {count > 0 ? `${count} home` : 'away'}
                                      </span>
                                    </div>
                                    <p className="text-[12.5px] leading-snug text-[#4A63A3]" style={GARAMOND_STYLE}>
                                      {res.bio}
                                    </p>
                                    <div className="flex items-center gap-2 pt-0.5">
                                      <button
                                        type="button"
                                        onClick={() => handleInviteResident(res.id)}
                                        className="px-2.5 py-0.5 border border-[#183A8A] text-[13px] text-[#183A8A] hover:bg-[#183A8A] hover:text-[#FAF9F5] transition-colors cursor-pointer"
                                        style={GARAMOND_STYLE}
                                      >
                                        + Invite Home
                                      </button>
                                      {count > 0 && (
                                        <button
                                          type="button"
                                          onClick={() => handleDismissResident(res.id)}
                                          className="px-2 py-0.5 border border-[#183A8A]/22 text-[12.5px] text-[#7A4A4A] hover:underline cursor-pointer"
                                          style={GARAMOND_STYLE}
                                        >
                                          Dismiss 1
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col divide-y divide-[#183A8A]/14 border border-[#183A8A]/18 bg-[#FFFFFF]">
                          {D4N1A_LOADOUT_CATALOG.filter((e) => e.category === loadoutCategory).map((entry) => {
                            const itemMeta = VIRGINIA_ITEMS.find((v) => v.id === entry.id);
                            const placedCount = dropInAssets.filter((a) => a.assetId === entry.id).length;
                            const isInst = isInstrumentId(entry.id);
                            return (
                              <div key={entry.id} className="p-3 flex flex-col gap-1">
                                <div className="flex items-baseline justify-between gap-2">
                                  <span className="text-[15.5px] font-medium text-[#183A8A]" style={GARAMOND_STYLE}>
                                    {itemMeta?.commonName ?? entry.id}
                                  </span>
                                  <span className="font-mono text-[10px] tabular-nums text-[#4A63A3] shrink-0">
                                    {entry.triCost}△ · {placedCount > 0 ? `${placedCount} in room` : 'ready'}
                                  </span>
                                </div>
                                <p className="text-[13px] leading-snug text-[#4A63A3]" style={GARAMOND_STYLE}>
                                  {entry.howItWorks}
                                </p>
                                <div className="flex items-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => handleAddClearingAsset(entry.id)}
                                    className="px-2.5 py-0.5 border border-[#183A8A] text-[13px] text-[#183A8A] hover:bg-[#183A8A] hover:text-[#FAF9F5] transition-colors cursor-pointer"
                                    style={GARAMOND_STYLE}
                                  >
                                    + Drop In
                                  </button>
                                  {placedCount > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveOneAssetOfKind(entry.id)}
                                      className="px-2 py-0.5 border border-[#183A8A]/22 text-[12.5px] text-[#7A4A4A] hover:underline cursor-pointer"
                                      style={GARAMOND_STYLE}
                                    >
                                      Remove 1
                                    </button>
                                  )}
                                  {isInst && (
                                    <button
                                      type="button"
                                      onClick={() => playClearingInstrumentChord(entry.id)}
                                      className="px-2 py-0.5 border border-[#183A8A]/22 text-[12.5px] text-[#4A63A3] hover:text-[#183A8A] cursor-pointer"
                                      style={GARAMOND_STYLE}
                                    >
                                      Sound
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* ── TAB 3: LIVE SERVERLESS CALL & CLOSED-LOOP FPS GOVERNOR ── */}
                {drawerTab === 'call' && (
                  <>
                    {/* Live Call Room & Shareable GitHub Link */}
                    <div className="p-4 bg-[#FFFFFF] border border-[#183A8A]/25 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] uppercase tracking-[0.1em] text-[#4A63A3]" style={GARAMOND_STYLE}>
                          Serverless WebRTC Room
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-[#183A8A]">
                          {callSnapshot.status === 'live'
                            ? `${callSnapshot.peers.length + 1} in room · ${callSnapshot.stats.activeRelays} relays`
                            : 'Offline Preview'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[18px] font-medium text-[#183A8A]" style={GARAMOND_STYLE}>
                          #{roomCode}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleNewCallLink()}
                          className="px-2.5 py-1 border border-[#183A8A] text-[13px] text-[#183A8A] hover:bg-[#183A8A] hover:text-[#FAF9F5] transition-colors cursor-pointer"
                          style={GARAMOND_STYLE}
                        >
                          New Call Link
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyShareLink()}
                          className="px-2.5 py-1.5 border border-[#183A8A]/35 text-[13.5px] text-[#183A8A] hover:border-[#183A8A] transition-colors cursor-pointer"
                          style={GARAMOND_STYLE}
                        >
                          {copiedLink ? 'Call Link Copied' : 'Copy Call Link'}
                        </button>
                        {callSnapshot.status === 'idle' ? (
                          <button
                            type="button"
                            onClick={() => setPreCallOpen(true)}
                            className="px-2.5 py-1.5 bg-[#183A8A] text-[#FAF9F5] text-[13.5px] hover:bg-[#10296A] transition-colors cursor-pointer"
                            style={GARAMOND_STYLE}
                          >
                            Mic Check &amp; Join
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleLeaveCall()}
                            className="px-2.5 py-1.5 border border-[#9E2B2B] text-[#9E2B2B] text-[13.5px] hover:bg-[#9E2B2B] hover:text-[#FAF9F5] transition-colors cursor-pointer"
                            style={GARAMOND_STYLE}
                          >
                            Leave Call
                          </button>
                        )}
                      </div>

                      {callSnapshot.errorNotice && (
                        <div className="text-[13px] text-[#9E2B2B] pt-1" style={GARAMOND_STYLE}>
                          {callSnapshot.errorNotice}
                        </div>
                      )}

                      {/* Live Media Controls */}
                      {callSnapshot.status === 'live' && (
                        <div className="pt-2.5 border-t border-[#183A8A]/14 flex flex-col gap-2">
                          <div className="grid grid-cols-3 gap-1.5">
                            <button
                              type="button"
                              onClick={() => void callEngineRef.current?.toggleMic()}
                              className={`py-1.5 border text-[13px] cursor-pointer transition-colors ${
                                callSnapshot.micActive
                                  ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                                  : 'border-[#9E2B2B] bg-[#FFFFFF] text-[#9E2B2B]'
                              }`}
                              style={GARAMOND_STYLE}
                            >
                              {callSnapshot.micActive ? 'Mic Live' : 'Mic Muted'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void callEngineRef.current?.toggleCam()}
                              className={`py-1.5 border text-[13px] cursor-pointer transition-colors ${
                                callSnapshot.camActive
                                  ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                                  : 'border-[#183A8A]/30 bg-[#FFFFFF] text-[#183A8A]'
                              }`}
                              style={GARAMOND_STYLE}
                            >
                              {callSnapshot.camActive ? 'Cam On' : 'Cam Off'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void callEngineRef.current?.toggleScreen()}
                              className={`py-1.5 border text-[13px] cursor-pointer transition-colors ${
                                callSnapshot.screenActive
                                  ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                                  : 'border-[#183A8A]/30 bg-[#FFFFFF] text-[#183A8A]'
                              }`}
                              style={GARAMOND_STYLE}
                            >
                              {callSnapshot.screenActive ? 'Sharing' : 'Screen'}
                            </button>
                          </div>
                          {/* Static Local Mic RMS Meter */}
                          <div className="flex items-center gap-2">
                            <span className="text-[12px] text-[#4A63A3] shrink-0" style={GARAMOND_STYLE}>
                              Mic Level
                            </span>
                            <div className="flex-1 h-1.5 bg-[#FAF9F5] border border-[#183A8A]/20 overflow-hidden">
                              <div
                                className="h-full bg-[#183A8A] origin-left transition-transform duration-100"
                                style={{
                                  transform: `scaleX(${Math.min(
                                    1,
                                    Math.max(0.02, callSnapshot.micActive ? callSnapshot.localAudioLevel : 0),
                                  )})`,
                                }}
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Closed-Loop Clarity Telemetry */}
                    <div className="p-4 bg-[#FFFFFF] border border-[#183A8A]/22 flex flex-col gap-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] uppercase tracking-[0.1em] text-[#4A63A3]" style={GARAMOND_STYLE}>
                          Closed-Loop Clarity Governor
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-[#183A8A]">
                          {governor.renderPaused ? '0 fps (Paused)' : `${governor.targetFps} fps`} · {governor.audioKbps}k Opus
                        </span>
                      </div>
                      <div className="text-[16px] font-medium text-[#183A8A]" style={GARAMOND_STYLE}>
                        {governor.statusLabel}
                      </div>
                      <p className="text-[13px] leading-snug text-[#4A63A3]" style={GARAMOND_STYLE}>
                        {governor.clarityReason}
                      </p>
                      <div className="grid grid-cols-3 gap-1.5 pt-1 text-[12px] text-[#4A63A3]">
                        <div className="p-2 bg-[#FAF9F5] border border-[#183A8A]/14">
                          <div style={GARAMOND_STYLE}>Jitter</div>
                          <div className="font-mono text-[12px] tabular-nums text-[#183A8A]">
                            {governor.audioJitterMs.toFixed(1)} ms
                          </div>
                        </div>
                        <div className="p-2 bg-[#FAF9F5] border border-[#183A8A]/14">
                          <div style={GARAMOND_STYLE}>Loss</div>
                          <div className="font-mono text-[12px] tabular-nums text-[#183A8A]">
                            {governor.packetLossPct.toFixed(1)}%
                          </div>
                        </div>
                        <div className="p-2 bg-[#FAF9F5] border border-[#183A8A]/14">
                          <div style={GARAMOND_STYLE}>RTT</div>
                          <div className="font-mono text-[12px] tabular-nums text-[#183A8A]">
                            {governor.rttMs > 0 ? `${Math.round(governor.rttMs)} ms` : '—'}
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-[12px] text-[#4A63A3]">
                        <div className="p-2 bg-[#FAF9F5] border border-[#183A8A]/14">
                          <div style={GARAMOND_STYLE}>Pixel Scale Ceiling</div>
                          <div className="font-mono text-[12px] tabular-nums text-[#183A8A]">
                            {Math.round(governor.pixelScaleCap * 100)}% · {lastFrameMs} ms/f
                          </div>
                        </div>
                        <div className="p-2 bg-[#FAF9F5] border border-[#183A8A]/14">
                          <div style={GARAMOND_STYLE}>Video Sender Cap</div>
                          <div className="font-mono text-[12px] tabular-nums text-[#183A8A]">
                            {governor.videoMaxKbps} kbps / {governor.videoMaxFps} fps
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 7-Tier Adaptive FPS Policy (Including True 0-FPS Audio Pause) */}
                    <div className="flex flex-col gap-2">
                      <div className="text-[12.5px] uppercase tracking-[0.08em] text-[#4A63A3]" style={GARAMOND_STYLE}>
                        Variable FPS Ceiling (Down to 0-FPS Pause)
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {(
                          [
                            ['auto', 'Auto'],
                            ['60', '60'],
                            ['30', '30'],
                            ['20', '20'],
                            ['12', '12'],
                            ['6', '6'],
                            ['paused', 'Pause 3D'],
                          ] as [D4n1aFpsPolicy, string][]
                        ).map(([pol, lbl]) => (
                          <button
                            key={pol}
                            type="button"
                            onClick={() => {
                              setFpsPolicy(pol);
                              if (pol !== 'paused') {
                                govMemoryRef.current.severeSinceMs = 0;
                              }
                            }}
                            className={`py-1.5 border text-[13px] cursor-pointer ${
                              pol === 'paused' ? 'col-span-2' : ''
                            } ${
                              fpsPolicy === pol
                                ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                                : 'border-[#183A8A]/22 bg-[#FFFFFF] text-[#183A8A]'
                            }`}
                            style={GARAMOND_STYLE}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Voice-Safe Floor */}
                    <div className="flex flex-col gap-2">
                      <div className="text-[12.5px] uppercase tracking-[0.08em] text-[#4A63A3]" style={GARAMOND_STYLE}>
                        Voice-Safe Floor (Strip Shaders Immediately)
                      </div>
                      <button
                        type="button"
                        onClick={() => setVisuals((prev) => ({ ...prev, voiceSafe: !prev.voiceSafe }))}
                        className={`w-full px-3.5 py-2 border text-left text-[14.5px] cursor-pointer transition-colors ${
                          visuals.voiceSafe
                            ? 'border-[#183A8A] bg-[#183A8A] text-[#FAF9F5]'
                            : 'border-[#183A8A]/30 bg-[#FFFFFF] text-[#183A8A] hover:border-[#183A8A]'
                        }`}
                        style={GARAMOND_STYLE}
                      >
                        {visuals.voiceSafe
                          ? 'Voice-Safe Floor Active — Flat Matte (12 fps)'
                          : 'Enable Voice-Safe Floor (Flat Matte Shaders)'}
                      </button>
                    </div>

                    {/* Live Participants Roster + Active Remote Video Tiles */}
                    {callSnapshot.status === 'live' ? (
                      <div className="flex flex-col gap-2 pt-2 border-t border-[#183A8A]/14">
                        <div className="text-[12.5px] uppercase tracking-[0.08em] text-[#4A63A3]" style={GARAMOND_STYLE}>
                          Participants ({callSnapshot.peers.length + 1})
                        </div>
                        <div className="border border-[#183A8A]/18 bg-[#FFFFFF] divide-y divide-[#183A8A]/12">
                          <div className="px-3 py-2 flex items-center justify-between text-[14px]" style={GARAMOND_STYLE}>
                            <span>{callSnapshot.displayName} (You)</span>
                            <span className="font-mono text-[10.5px] text-[#4A63A3]">
                              {callSnapshot.micActive ? 'Live' : 'Muted'}
                            </span>
                          </div>
                          {callSnapshot.peers.map((peer) => (
                            <div key={peer.id} className="px-3 py-2 flex items-center justify-between gap-2 text-[14px]" style={GARAMOND_STYLE}>
                              <span className="truncate">{peer.name}</span>
                              <div className="flex items-center gap-2 shrink-0">
                                <div className="w-12 h-1.5 bg-[#FAF9F5] border border-[#183A8A]/16 overflow-hidden">
                                  <div
                                    className="h-full bg-[#183A8A] origin-left transition-transform duration-100"
                                    style={{ transform: `scaleX(${Math.min(1, Math.max(0.04, peer.audioLevel))})` }}
                                  />
                                </div>
                                <span className="font-mono text-[10.5px] text-[#4A63A3]">
                                  {peer.muted ? 'Muted' : peer.speaking ? 'Speaking' : 'Quiet'}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Render any live camera / screen share feeds */}
                        {callSnapshot.localCamStream && (
                          <PeerVideoFeed stream={callSnapshot.localCamStream} label={`${callSnapshot.displayName} · Camera`} muted />
                        )}
                        {callSnapshot.localScreenStream && (
                          <PeerVideoFeed stream={callSnapshot.localScreenStream} label={`${callSnapshot.displayName} · Screen`} muted />
                        )}
                        {callSnapshot.peers.map((peer) => (
                          <React.Fragment key={`vid-${peer.id}`}>
                            {peer.camStream && <PeerVideoFeed stream={peer.camStream} label={`${peer.name} · Camera`} />}
                            {peer.screenStream && <PeerVideoFeed stream={peer.screenStream} label={`${peer.name} · Screen`} />}
                          </React.Fragment>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2 pt-2 border-t border-[#183A8A]/14">
                        <div className="flex justify-between text-[14px]" style={GARAMOND_STYLE}>
                          <span>Offline Peer Load Preview</span>
                          <span className="font-mono text-[11px] tabular-nums">{simulatedPeers} peers</span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={4}
                          step={1}
                          value={simulatedPeers}
                          onChange={(e) => setSimulatedPeers(parseInt(e.target.value, 10))}
                          className="accent-[#183A8A]"
                        />
                      </div>
                    )}
                  </>
                )}

                {/* ── TAB 4: ARCHITECTURAL RECEIPT & ONAROOM LAYER EXPORT ── */}
                {drawerTab === 'layer' && (
                  <>
                    {/* Shareable Layered Room Link */}
                    <div className="p-4 bg-[#FFFFFF] border border-[#183A8A]/20 flex flex-col gap-2.5">
                      <div className="text-[12px] uppercase tracking-[0.1em] text-[#4A63A3]" style={GARAMOND_STYLE}>
                        1. Layered ONAROOM Room Link
                      </div>
                      <label className="flex flex-col gap-1">
                        <span className="text-[13px] text-[#4A63A3]" style={GARAMOND_STYLE}>
                          Parent ONAROOM Code
                        </span>
                        <input
                          type="text"
                          value={roomCode}
                          onChange={(e) => setRoomCode(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 18))}
                          className="px-2.5 py-1.5 border border-[#183A8A]/25 bg-[#FAF9F5] text-[15px] text-[#183A8A] focus:outline-none focus:border-[#183A8A]"
                          style={GARAMOND_STYLE}
                        />
                      </label>
                      <div className="p-2 bg-[#FAF9F5] border border-[#183A8A]/16 font-mono text-[10.5px] break-all text-[#183A8A]">
                        {shareHash}
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyShareLink()}
                        className="px-3 py-1.5 border border-[#183A8A] text-[14px] text-[#183A8A] hover:bg-[#183A8A] hover:text-[#FAF9F5] transition-colors cursor-pointer"
                        style={GARAMOND_STYLE}
                      >
                        {copiedLink ? 'Copied Shareable Layer Link' : 'Copy Shareable Layered Link'}
                      </button>
                    </div>

                    {/* Printable HTML Architectural Receipt */}
                    <div className="p-4 bg-[#FFFFFF] border border-[#183A8A]/20 flex flex-col gap-2.5">
                      <div className="text-[12px] uppercase tracking-[0.1em] text-[#4A63A3]" style={GARAMOND_STYLE}>
                        2. Printable Architectural Receipt (.html)
                      </div>
                      <p className="text-[13.5px] leading-snug text-[#4A63A3]" style={GARAMOND_STYLE}>
                        Exports a top-down SVG architectural blueprint of the tower, ring, drop-in clearing ({dropInAssets.length} items), and {chains.length} anchored Chains plus a compressed media &amp; embed reference sheet.
                      </p>
                      <textarea
                        value={sessionNotes}
                        onChange={(e) => setSessionNotes(e.target.value)}
                        rows={2}
                        placeholder="Optional session summary printed at top of the Receipt…"
                        className="px-2.5 py-1.5 border border-[#183A8A]/22 bg-[#FAF9F5] text-[14px] text-[#183A8A] focus:outline-none focus:border-[#183A8A]"
                        style={GARAMOND_STYLE}
                      />
                      <button
                        type="button"
                        onClick={handleExportReceipt}
                        className="px-3.5 py-2 bg-[#183A8A] text-[#FAF9F5] text-[14.5px] cursor-pointer hover:bg-[#10296A] transition-colors"
                        style={GARAMOND_STYLE}
                      >
                        Download Printable Receipt (.html)
                      </button>
                    </div>

                    {/* Patched ONAROOM Single-File HTML Export */}
                    <div className="p-4 bg-[#FFFFFF] border border-[#183A8A]/20 flex flex-col gap-2.5">
                      <div className="text-[12px] uppercase tracking-[0.1em] text-[#4A63A3]" style={GARAMOND_STYLE}>
                        3. Patched ONAROOM Layer Plugin (.html)
                      </div>
                      <p className="text-[13.5px] leading-snug text-[#4A63A3]" style={GARAMOND_STYLE}>
                        Injects the D4N1A Sky Layer, layered <code>#room~d4n1a-...</code> parser, Trystero <code>d4n1a</code> sync channel, and Call Priority Governor directly into your uploaded ONAROOM <code>index2.html</code>.
                      </p>
                      <button
                        type="button"
                        disabled={patching}
                        onClick={() => void handleExportPatchedOnaroom()}
                        className="px-3.5 py-2 border border-[#183A8A] text-[#183A8A] hover:bg-[#183A8A] hover:text-[#FAF9F5] text-[14.5px] transition-colors cursor-pointer disabled:opacity-50"
                        style={GARAMOND_STYLE}
                      >
                        {patching ? 'Patching ONAROOM HTML…' : 'Download Patched ONAROOM Layer (.html)'}
                      </button>
                      {lastPatchResult && (
                        <div className="font-mono text-[10.5px] text-[#4A63A3]">
                          Verified {lastPatchResult.hooksMatched}/{lastPatchResult.hooksTotal} hooks · +
                          {Math.round(lastPatchResult.injectedBytes / 1024)} KB injected
                        </div>
                      )}
                    </div>

                    {/* Claude-Optimized Integration Guide for github.com/samtreetv/ONAROOM */}
                    <div className="p-4 bg-[#FFFFFF] border border-[#183A8A]/35 flex flex-col gap-2.5">
                      <div className="text-[12px] uppercase tracking-[0.1em] text-[#183A8A] font-semibold" style={GARAMOND_STYLE}>
                        4. Claude Integration Guide for ONAROOM (.md)
                      </div>
                      <p className="text-[13.5px] leading-snug text-[#4A63A3]" style={GARAMOND_STYLE}>
                        Self-contained handoff package formatted for Claude &amp; Claude Code to merge D4N1A (Monet outside / XD-XP inside cards, 7 morphing formations, Call Priority Governor, Trystero sync, and 15 exact hooks with refactor fallbacks) into <code>github.com/samtreetv/ONAROOM</code>.
                      </p>
                      <button
                        type="button"
                        onClick={handleExportClaudeGuide}
                        className="px-3.5 py-2 bg-[#183A8A] text-[#FAF9F5] text-[14.5px] cursor-pointer hover:bg-[#10296A] transition-colors"
                        style={GARAMOND_STYLE}
                      >
                        Download D4N1A-ONAROOM-CLAUDE-INTEGRATION.md
                      </button>
                    </div>
                  </>
                )}
              </div>
            </aside>
          )}

          {/* ── ACTIVE CHAIN DOCK (Right-hand 8-Mode Workbench) ── */}
          {activeChain && (
            <D4n1aChainDock
              chain={activeChain}
              governor={governor}
              onUpdateChain={handleUpdateChain}
              onProjectorStateChange={setProjectorActive}
              onDeleteChain={handleDeleteChain}
              onClose={() => setActiveChainId(null)}
            />
          )}

          {/* ── BOTTOM SPATIAL NAVIGATION, AVATAR TOGGLE & CHAIN ANCHOR BAR ── */}
          <footer className="fixed bottom-0 inset-x-0 z-30 h-[54px] bg-[#FAF9F5] border-t border-[#183A8A]/20 px-4 flex items-center justify-between gap-3 overflow-x-auto">
            {/* Left: Avatar Toggle + Leap Outward & Anchor Chain */}
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center border border-[#183A8A]/28" title="Toggle between articulated Paper Sky Protagonist and minimalist Orb">
                {(
                  [
                    ['protagonist', 'Protagonist'],
                    ['orb', 'Orb'],
                  ] as [D4n1aAvatarMode, string][]
                ).map(([mode, lbl]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setAvatarMode(mode)}
                    className={`px-2 py-1 text-[13px] transition-colors cursor-pointer ${
                      avatarMode === mode
                        ? 'bg-[#183A8A] text-[#FAF9F5]'
                        : 'bg-[#FAF9F5] text-[#4A63A3] hover:text-[#183A8A]'
                    }`}
                    style={GARAMOND_STYLE}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setCameraFocus('explorer');
                  setJumpSignal((n) => n + 1);
                }}
                className="px-3 py-1 bg-[#183A8A] text-[#FAF9F5] text-[14px] hover:bg-[#10296A] transition-colors cursor-pointer"
                style={GARAMOND_STYLE}
              >
                Jump Outward
              </button>
              <button
                type="button"
                onClick={handleAnchorChain}
                disabled={explorer.jumpSteps < 3}
                title="Land on 3+ Angelic Catch-Cards beyond the meadow rim to anchor a permanent Chain Dock"
                className={`px-3 py-1 border text-[14px] transition-colors ${
                  explorer.jumpSteps >= 3
                    ? 'border-[#183A8A] bg-[#FFFFFF] text-[#183A8A] hover:bg-[#183A8A] hover:text-[#FAF9F5] cursor-pointer'
                    : 'border-[#183A8A]/22 text-[#4A63A3]/60 cursor-not-allowed'
                }`}
                style={GARAMOND_STYLE}
              >
                {explorer.jumpSteps >= 3
                  ? `Anchor Chain (${explorer.jumpSteps} cards)`
                  : `Jump ${Math.max(0, 3 - explorer.jumpSteps)} more to Chain`}
              </button>
            </div>

            {/* Center: Anchored Chains List OR Paper Sky Physics Controls Legend */}
            <div className="flex items-center gap-3 min-w-0 overflow-x-auto">
              {chains.length === 0 ? (
                <span className="text-[13.5px] italic text-[#4A63A3] whitespace-nowrap" style={GARAMOND_STYLE}>
                  WASD Move · Space×3 Jump / Hold Glide · F Dash · Shift Dive
                </span>
              ) : (
                chains.map((ch) => {
                  const selected = ch.id === activeChainId;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setActiveChainId(ch.id);
                        setCameraFocus({ chainId: ch.id });
                      }}
                      className={`py-1 text-[14px] whitespace-nowrap border-b transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#183A8A] text-[#183A8A] font-semibold'
                          : 'border-transparent text-[#4A63A3] hover:text-[#183A8A]'
                      }`}
                      style={GARAMOND_STYLE}
                    >
                      {ch.label}
                    </button>
                  );
                })
              )}
            </div>

            {/* Right: Physics State + Camera Focus Shortcuts + Call Budget */}
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="font-mono text-[10.5px] text-[#183A8A] whitespace-nowrap">
                {explorer.physicsState}
              </span>
              <span className="h-4 w-px bg-[#183A8A]/20" />
              <button
                type="button"
                onClick={() => setCameraFocus('tower')}
                className={`text-[13.5px] cursor-pointer ${
                  cameraFocus === 'tower' ? 'text-[#183A8A] underline' : 'text-[#4A63A3] hover:text-[#183A8A]'
                }`}
                style={GARAMOND_STYLE}
              >
                Formation
              </button>
              <button
                type="button"
                onClick={() => setCameraFocus('explorer')}
                className={`text-[13.5px] cursor-pointer ${
                  cameraFocus === 'explorer' ? 'text-[#183A8A] underline' : 'text-[#4A63A3] hover:text-[#183A8A]'
                }`}
                style={GARAMOND_STYLE}
              >
                Follow
              </button>
              <button
                type="button"
                onClick={() => setCameraFocus('clearing')}
                className={`text-[13.5px] cursor-pointer ${
                  cameraFocus === 'clearing' ? 'text-[#183A8A] underline' : 'text-[#4A63A3] hover:text-[#183A8A]'
                }`}
                style={GARAMOND_STYLE}
              >
                Clearing ({dropInAssets.length})
              </button>
              <span className="h-4 w-px bg-[#183A8A]/20" />
              <span className="font-mono text-[10.5px] tabular-nums text-[#4A63A3] whitespace-nowrap">
                {governor.renderPaused ? '0 fps (Paused)' : `${governor.targetFps} fps`} · {governor.audioKbps}k Opus
              </span>
            </div>
          </footer>
        </>
      )}
    </div>
  );
};
