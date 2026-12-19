// D4n1aLiveCallEngine — Serverless Multi-Relay WebRTC Call & Sync Engine for GitHub Pages
// Uses Trystero over redundant public Nostr relays + multi-provider public STUN servers.
// Polls live RTCPeerConnection.getStats() to drive D4N1A's closed-loop variable FPS governor
// and enforces Opus 32 kbps audio priority + dynamic RTCRtpSender video bitrate/fps caps.

import { defaultRelayUrls, getRelaySockets, joinRoom, type Room } from 'trystero';
import type {
  D4n1aCardScale,
  D4n1aRingPattern,
  D4n1aTowerId,
  D4n1aVisualNodes,
  D4n1aWebRtcClarityStats,
} from './d4n1aTypes';

export interface D4n1aLivePeer {
  id: string;
  name: string;
  colorHex: string;
  muted: boolean;
  speaking: boolean;
  audioLevel: number;
  hasCam: boolean;
  hasScreen: boolean;
  camStream: MediaStream | null;
  screenStream: MediaStream | null;
  x: number;
  y: number;
  z: number;
  yaw: number;
  seatAngle: number;
}

export interface D4n1aSyncedVisualPatch {
  styleIndex: number;
  paletteIndex: number;
  towerId: D4n1aTowerId;
  ringPattern: D4n1aRingPattern;
  cardScale: D4n1aCardScale;
  seed: number;
  cardsFlipped: boolean;
  version: number;
}

export interface D4n1aLiveCallSnapshot {
  status: 'idle' | 'connecting' | 'live';
  roomCode: string | null;
  displayName: string;
  micActive: boolean;
  camActive: boolean;
  screenActive: boolean;
  localAudioLevel: number;
  localCamStream: MediaStream | null;
  localScreenStream: MediaStream | null;
  peers: D4n1aLivePeer[];
  stats: D4n1aWebRtcClarityStats;
  errorNotice: string | null;
}

interface PeerRuntime {
  peer: D4n1aLivePeer;
  audioEl: HTMLAudioElement | null;
  analyser: AnalyserNode | null;
  sourceNode: MediaStreamAudioSourceNode | null;
  dataArr: Uint8Array<ArrayBuffer> | null;
  prevLost: number;
  prevRecv: number;
}

const D4N1A_APP_ID = 'd4n1a-onaroom-sky-v2';
const PEER_COLORS = ['#29579A', '#B85060', '#2C7568', '#5A4D8F', '#A4742A', '#3B6F9C'];

const PUBLIC_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
];

export class D4n1aLiveCallEngine {
  private room: Room | null = null;
  private status: 'idle' | 'connecting' | 'live' = 'idle';
  private roomCode: string | null = null;
  private displayName = 'Guest';
  private myColorHex = PEER_COLORS[0];

  private micActive = false;
  private camActive = false;
  private screenActive = false;
  private localAudioLevel = 0;

  private localAudioStream: MediaStream | null = null;
  private localCamStream: MediaStream | null = null;
  private localScreenStream: MediaStream | null = null;

  private audioCtx: AudioContext | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private localSource: MediaStreamAudioSourceNode | null = null;
  private localDataArr: Uint8Array<ArrayBuffer> | null = null;

  private peers = new Map<string, PeerRuntime>();
  private stats: D4n1aWebRtcClarityStats = {
    audioJitterMs: 0,
    packetLossPct: 0,
    rttMs: 0,
    activeRelays: 0,
    connectedPeers: 0,
  };
  private errorNotice: string | null = null;

  private latestSyncVersion = 0;
  private lastVisualPatch: D4n1aSyncedVisualPatch | null = null;
  private lastCaps = { videoMaxKbps: 580, videoMaxFps: 15, audioKbps: 32 };

  private sendProfile:
    | ((
        data: { name: string; colorHex: string; muted: boolean; hasCam: boolean; hasScreen: boolean },
        options?: { target?: string },
      ) => Promise<void>)
    | null = null;
  private sendPose:
    | ((data: { x: number; y: number; z: number; yaw: number }) => Promise<void>)
    | null = null;
  private sendVisualSync:
    | ((data: D4n1aSyncedVisualPatch, options?: { target?: string }) => Promise<void>)
    | null = null;

  private statsTimer: number | null = null;
  private levelTimer: number | null = null;
  private lastPoseSentAt = 0;

  private listeners = new Set<(snap: D4n1aLiveCallSnapshot) => void>();
  private remoteVisualListeners = new Set<(patch: D4n1aSyncedVisualPatch) => void>();

  public subscribe(fn: (snap: D4n1aLiveCallSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.getSnapshot());
    return () => {
      this.listeners.delete(fn);
    };
  }

  public onRemoteVisualSync(fn: (patch: D4n1aSyncedVisualPatch) => void): () => void {
    this.remoteVisualListeners.add(fn);
    return () => {
      this.remoteVisualListeners.delete(fn);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  public getSnapshot(): D4n1aLiveCallSnapshot {
    return {
      status: this.status,
      roomCode: this.roomCode,
      displayName: this.displayName,
      micActive: this.micActive,
      camActive: this.camActive,
      screenActive: this.screenActive,
      localAudioLevel: this.localAudioLevel,
      localCamStream: this.localCamStream,
      localScreenStream: this.localScreenStream,
      peers: Array.from(this.peers.values()).map((r) => ({ ...r.peer })),
      stats: { ...this.stats },
      errorNotice: this.errorNotice,
    };
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.audioCtx = new Ctx();
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  private attachLocalAudioAnalyser(stream: MediaStream | null): void {
    try {
      this.localSource?.disconnect();
    } catch {
      // ignore
    }
    this.localSource = null;
    this.localAnalyser = null;
    this.localDataArr = null;
    this.localAudioLevel = 0;

    if (!stream || stream.getAudioTracks().length === 0) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    try {
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.65;
      src.connect(analyser);
      this.localSource = src;
      this.localAnalyser = analyser;
      this.localDataArr = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    } catch {
      // ignore analyser errors
    }
  }

  public async joinCall(options: {
    roomCode: string;
    displayName: string;
    initialAudioStream?: MediaStream | null;
    startMuted?: boolean;
    deviceId?: string;
    initialVisuals?: { visuals: D4n1aVisualNodes; cardsFlipped: boolean };
  }): Promise<void> {
    const cleanRoom =
      options.roomCode
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '')
        .slice(0, 24) || 'sky-d4n1';

    if (this.room) {
      await this.leaveCall();
    }

    this.displayName = options.displayName.trim().slice(0, 24) || 'Guest';
    this.myColorHex = PEER_COLORS[Math.floor(Math.random() * PEER_COLORS.length)];
    this.roomCode = cleanRoom;
    this.status = 'connecting';
    this.errorNotice = null;
    this.emit();

    if (options.initialVisuals) {
      const { visuals, cardsFlipped } = options.initialVisuals;
      this.lastVisualPatch = {
        styleIndex: visuals.styleIndex,
        paletteIndex: visuals.paletteIndex,
        towerId: visuals.towerId,
        ringPattern: visuals.ringPattern,
        cardScale: visuals.cardScale,
        seed: visuals.seed,
        cardsFlipped,
        version: Math.max(1, this.latestSyncVersion),
      };
    }

    // Reuse pre-check audio stream directly if provided (no duplicate permission prompt!)
    if (options.initialAudioStream && options.initialAudioStream.getAudioTracks().length > 0) {
      this.localAudioStream = options.initialAudioStream;
      this.micActive = !options.startMuted;
      this.localAudioStream.getAudioTracks().forEach((t) => {
        t.enabled = this.micActive;
      });
      this.attachLocalAudioAnalyser(this.localAudioStream);
    } else if (!options.startMuted) {
      await this.acquireMic(options.deviceId);
    }

    try {
      const room = joinRoom(
        {
          appId: D4N1A_APP_ID,
          relayConfig: {
            urls: defaultRelayUrls,
            redundancy: 4,
          },
          rtcConfig: {
            iceServers: PUBLIC_ICE_SERVERS,
          },
        },
        cleanRoom,
      );

      this.room = room;
      this.status = 'live';

      const profileAct = room.makeAction<{
        name: string;
        colorHex: string;
        muted: boolean;
        hasCam: boolean;
        hasScreen: boolean;
      }>('d4prof');

      const poseAct = room.makeAction<{ x: number; y: number; z: number; yaw: number }>('d4pose');
      const syncAct = room.makeAction<D4n1aSyncedVisualPatch>('d4sync');

      this.sendProfile = profileAct.send;
      this.sendPose = poseAct.send;
      this.sendVisualSync = syncAct.send;

      room.onPeerJoin(({ peerId }) => {
        this.ensurePeer(peerId);
        this.broadcastProfile(peerId);
        if (this.lastVisualPatch && this.latestSyncVersion > 0) {
          void syncAct.send(this.lastVisualPatch, { target: peerId }).catch(() => {});
        }
        if (this.localAudioStream) {
          void room.addStream(this.localAudioStream, { target: peerId, metadata: { kind: 'audio' } }).catch(() => {});
        }
        if (this.localCamStream) {
          void room.addStream(this.localCamStream, { target: peerId, metadata: { kind: 'cam' } }).catch(() => {});
        }
        if (this.localScreenStream) {
          void room.addStream(this.localScreenStream, { target: peerId, metadata: { kind: 'screen' } }).catch(() => {});
        }
        window.setTimeout(() => {
          this.applySenderCaps(this.lastCaps.videoMaxKbps, this.lastCaps.videoMaxFps, this.lastCaps.audioKbps);
        }, 900);
        this.stats.connectedPeers = this.peers.size;
        this.emit();
      });

      room.onPeerLeave(({ peerId }) => {
        this.removePeer(peerId);
        this.stats.connectedPeers = this.peers.size;
        this.emit();
      });

      room.onPeerStream((stream, { peerId, metadata }) => {
        const runtime = this.ensurePeer(peerId);
        const kind =
          metadata && typeof metadata === 'object' && 'kind' in metadata
            ? String((metadata as { kind?: unknown }).kind)
            : stream.getVideoTracks().length > 0
              ? 'cam'
              : 'audio';

        if (kind === 'audio' || (stream.getAudioTracks().length > 0 && stream.getVideoTracks().length === 0)) {
          this.attachRemoteAudio(runtime, stream);
        } else if (kind === 'screen') {
          runtime.peer.hasScreen = true;
          runtime.peer.screenStream = stream;
        } else {
          runtime.peer.hasCam = true;
          runtime.peer.camStream = stream;
        }
        this.emit();
      });

      room.onError((err) => {
        if (err.code === 'relay-failed') {
          this.errorNotice = 'Signaling relay interrupted — retrying backup relays.';
          this.emit();
        }
      });

      profileAct.onMessage((data, { peerId }) => {
        const rt = this.ensurePeer(peerId);
        rt.peer.name = (data.name || 'Guest').slice(0, 24);
        rt.peer.colorHex = data.colorHex || rt.peer.colorHex;
        rt.peer.muted = Boolean(data.muted);
        rt.peer.hasCam = Boolean(data.hasCam);
        rt.peer.hasScreen = Boolean(data.hasScreen);
        if (!rt.peer.hasCam) rt.peer.camStream = null;
        if (!rt.peer.hasScreen) rt.peer.screenStream = null;
        this.emit();
      });

      poseAct.onMessage((data, { peerId }) => {
        const rt = this.ensurePeer(peerId);
        rt.peer.x = Number.isFinite(data.x) ? data.x : rt.peer.x;
        rt.peer.y = Number.isFinite(data.y) ? data.y : rt.peer.y;
        rt.peer.z = Number.isFinite(data.z) ? data.z : rt.peer.z;
        rt.peer.yaw = Number.isFinite(data.yaw) ? data.yaw : rt.peer.yaw;
      });

      syncAct.onMessage((patch) => {
        if (!patch || typeof patch !== 'object') return;
        if (patch.version <= this.latestSyncVersion) return;
        this.latestSyncVersion = patch.version;
        this.lastVisualPatch = patch;
        this.remoteVisualListeners.forEach((fn) => fn(patch));
      });

      this.startMonitors();
      this.emit();
    } catch (err) {
      this.errorNotice =
        err instanceof Error ? err.message : 'Unable to connect to serverless WebRTC relays.';
      this.status = 'idle';
      this.emit();
    }
  }

  public async leaveCall(): Promise<void> {
    this.stopMonitors();
    if (this.room) {
      try {
        await this.room.leave();
      } catch {
        // ignore
      }
      this.room = null;
    }
    this.sendProfile = null;
    this.sendPose = null;
    this.sendVisualSync = null;

    Array.from(this.peers.keys()).forEach((id) => this.removePeer(id));
    this.peers.clear();

    this.stopMic();
    this.stopCam();
    this.stopScreen();

    this.status = 'idle';
    this.roomCode = null;
    this.stats = {
      audioJitterMs: 0,
      packetLossPct: 0,
      rttMs: 0,
      activeRelays: 0,
      connectedPeers: 0,
    };
    this.emit();
  }

  private ensurePeer(peerId: string): PeerRuntime {
    const existing = this.peers.get(peerId);
    if (existing) return existing;
    const idx = this.peers.size;
    const angle = (idx * 2.39996) % (Math.PI * 2);
    const runtime: PeerRuntime = {
      peer: {
        id: peerId,
        name: `Peer ${idx + 1}`,
        colorHex: PEER_COLORS[(idx + 1) % PEER_COLORS.length],
        muted: false,
        speaking: false,
        audioLevel: 0,
        hasCam: false,
        hasScreen: false,
        camStream: null,
        screenStream: null,
        x: Math.sin(angle) * 12.2,
        y: 0,
        z: Math.cos(angle) * 12.2,
        yaw: angle + Math.PI,
        seatAngle: angle,
      },
      audioEl: null,
      analyser: null,
      sourceNode: null,
      dataArr: null,
      prevLost: 0,
      prevRecv: 0,
    };
    this.peers.set(peerId, runtime);
    return runtime;
  }

  private attachRemoteAudio(rt: PeerRuntime, stream: MediaStream): void {
    if (rt.audioEl) {
      rt.audioEl.srcObject = null;
    }
    const el = new Audio();
    el.autoplay = true;
    el.srcObject = stream;
    void el.play().catch(() => {});
    rt.audioEl = el;

    const ctx = this.ensureAudioContext();
    if (ctx) {
      try {
        rt.sourceNode?.disconnect();
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.65;
        src.connect(analyser);
        rt.sourceNode = src;
        rt.analyser = analyser;
        rt.dataArr = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
      } catch {
        // ignore
      }
    }
  }

  private removePeer(peerId: string): void {
    const rt = this.peers.get(peerId);
    if (!rt) return;
    if (rt.audioEl) {
      rt.audioEl.pause();
      rt.audioEl.srcObject = null;
    }
    try {
      rt.sourceNode?.disconnect();
    } catch {
      // ignore
    }
    this.peers.delete(peerId);
  }

  private broadcastProfile(targetPeer?: string): void {
    if (!this.sendProfile) return;
    void this.sendProfile(
      {
        name: this.displayName,
        colorHex: this.myColorHex,
        muted: !this.micActive,
        hasCam: this.camActive,
        hasScreen: this.screenActive,
      },
      targetPeer ? { target: targetPeer } : undefined,
    ).catch(() => {});
  }

  public broadcastVisualState(visuals: D4n1aVisualNodes, cardsFlipped: boolean): void {
    this.latestSyncVersion += 1;
    const patch: D4n1aSyncedVisualPatch = {
      styleIndex: visuals.styleIndex,
      paletteIndex: visuals.paletteIndex,
      towerId: visuals.towerId,
      ringPattern: visuals.ringPattern,
      cardScale: visuals.cardScale,
      seed: visuals.seed,
      cardsFlipped,
      version: this.latestSyncVersion,
    };
    this.lastVisualPatch = patch;
    if (!this.sendVisualSync) return;
    void this.sendVisualSync(patch).catch(() => {});
  }

  public broadcastPose(x: number, y: number, z: number, yaw: number): void {
    if (!this.sendPose || this.peers.size === 0) return;
    const now = performance.now();
    if (now - this.lastPoseSentAt < 180) return; // ~5.5 Hz lightweight pose updates
    this.lastPoseSentAt = now;
    void this.sendPose({
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      z: Math.round(z * 10) / 10,
      yaw: Math.round(yaw * 100) / 100,
    }).catch(() => {});
  }

  private async acquireMic(deviceId?: string): Promise<boolean> {
    try {
      const audioConstraints: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
        ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
      };
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: audioConstraints,
        video: false,
      });
      this.localAudioStream = stream;
      this.micActive = true;
      this.attachLocalAudioAnalyser(stream);
      if (this.room) {
        void this.room.addStream(stream, { metadata: { kind: 'audio' } }).catch(() => {});
        window.setTimeout(() => {
          this.applySenderCaps(this.lastCaps.videoMaxKbps, this.lastCaps.videoMaxFps, this.lastCaps.audioKbps);
        }, 400);
      }
      this.broadcastProfile();
      this.emit();
      return true;
    } catch {
      this.errorNotice = 'Microphone access unavailable — joined in Listen-Only mode.';
      this.micActive = false;
      this.emit();
      return false;
    }
  }

  public async toggleMic(): Promise<boolean> {
    if (this.localAudioStream && this.localAudioStream.getAudioTracks().length > 0) {
      this.micActive = !this.micActive;
      this.localAudioStream.getAudioTracks().forEach((t) => {
        t.enabled = this.micActive;
      });
      this.broadcastProfile();
      this.emit();
      return this.micActive;
    }
    return this.acquireMic();
  }

  public stopMic(): void {
    if (this.localAudioStream) {
      if (this.room) {
        try {
          this.room.removeStream(this.localAudioStream);
        } catch {
          // ignore
        }
      }
      this.localAudioStream.getTracks().forEach((t) => t.stop());
      this.localAudioStream = null;
    }
    this.attachLocalAudioAnalyser(null);
    this.micActive = false;
    this.broadcastProfile();
    this.emit();
  }

  public async toggleCam(): Promise<boolean> {
    if (this.camActive) {
      this.stopCam();
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 480, max: 640 },
          height: { ideal: 360, max: 480 },
          frameRate: { ideal: this.lastCaps.videoMaxFps, max: 20 },
        },
        audio: false,
      });
      this.localCamStream = stream;
      this.camActive = true;
      stream.getVideoTracks().forEach((t) => {
        t.onended = () => this.stopCam();
      });
      if (this.room) {
        void this.room.addStream(stream, { metadata: { kind: 'cam' } }).catch(() => {});
        window.setTimeout(() => {
          this.applySenderCaps(this.lastCaps.videoMaxKbps, this.lastCaps.videoMaxFps, this.lastCaps.audioKbps);
        }, 500);
      }
      this.broadcastProfile();
      this.emit();
      return true;
    } catch {
      this.errorNotice = 'Camera permission denied or unavailable.';
      this.camActive = false;
      this.emit();
      return false;
    }
  }

  public stopCam(): void {
    if (this.localCamStream) {
      if (this.room) {
        try {
          this.room.removeStream(this.localCamStream);
        } catch {
          // ignore
        }
      }
      this.localCamStream.getTracks().forEach((t) => t.stop());
      this.localCamStream = null;
    }
    this.camActive = false;
    this.broadcastProfile();
    this.emit();
  }

  public async toggleScreen(): Promise<boolean> {
    if (this.screenActive) {
      this.stopScreen();
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: { ideal: Math.min(15, this.lastCaps.videoMaxFps), max: 15 } },
        audio: false,
      });
      this.localScreenStream = stream;
      this.screenActive = true;
      stream.getVideoTracks().forEach((t) => {
        t.onended = () => this.stopScreen();
      });
      if (this.room) {
        void this.room.addStream(stream, { metadata: { kind: 'screen' } }).catch(() => {});
        window.setTimeout(() => {
          this.applySenderCaps(this.lastCaps.videoMaxKbps, this.lastCaps.videoMaxFps, this.lastCaps.audioKbps);
        }, 500);
      }
      this.broadcastProfile();
      this.emit();
      return true;
    } catch {
      this.errorNotice = 'Screen sharing cancelled or unavailable.';
      this.screenActive = false;
      this.emit();
      return false;
    }
  }

  public stopScreen(): void {
    if (this.localScreenStream) {
      if (this.room) {
        try {
          this.room.removeStream(this.localScreenStream);
        } catch {
          // ignore
        }
      }
      this.localScreenStream.getTracks().forEach((t) => t.stop());
      this.localScreenStream = null;
    }
    this.screenActive = false;
    this.broadcastProfile();
    this.emit();
  }

  /** Applies Opus voice priority and adaptive video bitrate/fps ceilings across all RTCPeerConnections */
  public applySenderCaps(videoMaxKbps: number, videoMaxFps: number, audioKbps: number): void {
    this.lastCaps = { videoMaxKbps, videoMaxFps, audioKbps };
    if (!this.room) return;
    const peerMap = this.room.getPeers();
    for (const peerInfo of Object.values(peerMap)) {
      const pc = peerInfo.connection;
      if (!pc || typeof pc.getSenders !== 'function') continue;
      for (const sender of pc.getSenders()) {
        if (!sender.track) continue;
        try {
          const params = sender.getParameters();
          if (!params.encodings || params.encodings.length === 0) {
            params.encodings = [{}];
          }
          if (sender.track.kind === 'audio') {
            params.encodings[0].maxBitrate = Math.max(20000, audioKbps * 1000);
            if ('priority' in params.encodings[0]) {
              (params.encodings[0] as RTCRtpEncodingParameters & { priority?: string }).priority = 'high';
            }
          } else if (sender.track.kind === 'video') {
            params.encodings[0].maxBitrate = Math.max(120000, videoMaxKbps * 1000);
            params.encodings[0].maxFramerate = Math.max(5, videoMaxFps);
          }
          void sender.setParameters(params).catch(() => {});
        } catch {
          // Browser may reject encoding mutations while renegotiating
        }
      }
    }
  }

  private startMonitors(): void {
    this.stopMonitors();
    // 1.5s WebRTC stats poller -> drives closed-loop variable FPS governor
    this.statsTimer = window.setInterval(() => {
      void this.pollWebRtcStats();
    }, 1500);

    // 160ms lightweight audio level poller -> drives speaking indicators
    this.levelTimer = window.setInterval(() => {
      this.pollAudioLevels();
    }, 160);
  }

  private stopMonitors(): void {
    if (this.statsTimer !== null) {
      window.clearInterval(this.statsTimer);
      this.statsTimer = null;
    }
    if (this.levelTimer !== null) {
      window.clearInterval(this.levelTimer);
      this.levelTimer = null;
    }
  }

  private readAnalyserLevel(analyser: AnalyserNode | null, buf: Uint8Array<ArrayBuffer> | null): number {
    if (!analyser || !buf) return 0;
    analyser.getByteTimeDomainData(buf);
    let sumSq = 0;
    for (let i = 0; i < buf.length; i++) {
      const norm = (buf[i] - 128) / 128;
      sumSq += norm * norm;
    }
    return Math.min(1, Math.sqrt(sumSq / buf.length) * 3.4);
  }

  private pollAudioLevels(): void {
    let changed = false;
    const nextLocal = this.micActive
      ? this.readAnalyserLevel(this.localAnalyser, this.localDataArr)
      : 0;
    if (Math.abs(nextLocal - this.localAudioLevel) > 0.04) {
      this.localAudioLevel = nextLocal;
      changed = true;
    }
    for (const rt of this.peers.values()) {
      const lvl = rt.peer.muted ? 0 : this.readAnalyserLevel(rt.analyser, rt.dataArr);
      const speaking = lvl > 0.08;
      if (speaking !== rt.peer.speaking || Math.abs(lvl - rt.peer.audioLevel) > 0.08) {
        rt.peer.audioLevel = lvl;
        rt.peer.speaking = speaking;
        changed = true;
      }
    }
    if (changed) this.emit();
  }

  private async pollWebRtcStats(): Promise<void> {
    if (!this.room) return;
    let activeRelays = 0;
    try {
      const sockets = getRelaySockets();
      activeRelays = Object.values(sockets).filter((ws) => ws && ws.readyState === WebSocket.OPEN).length;
    } catch {
      activeRelays = 0;
    }

    const peerMap = this.room.getPeers();
    let maxJitterMs = 0;
    let maxLossPct = 0;
    let maxRttMs = 0;

    for (const [peerId, peerInfo] of Object.entries(peerMap)) {
      const pc = peerInfo.connection;
      if (!pc || typeof pc.getStats !== 'function') continue;
      try {
        const report = await pc.getStats();
        const rt = this.peers.get(peerId);
        report.forEach((stat) => {
          if (stat.type === 'inbound-rtp' && (stat as { kind?: string }).kind === 'audio') {
            const jitterSec = Number((stat as { jitter?: number }).jitter || 0);
            if (Number.isFinite(jitterSec)) {
              maxJitterMs = Math.max(maxJitterMs, jitterSec * 1000);
            }
            const lost = Number((stat as { packetsLost?: number }).packetsLost || 0);
            const recv = Number((stat as { packetsReceived?: number }).packetsReceived || 0);
            if (rt) {
              const dLost = Math.max(0, lost - rt.prevLost);
              const dRecv = Math.max(0, recv - rt.prevRecv);
              rt.prevLost = lost;
              rt.prevRecv = recv;
              if (dLost + dRecv > 5) {
                maxLossPct = Math.max(maxLossPct, (dLost / (dLost + dRecv)) * 100);
              }
            }
          } else if (
            stat.type === 'candidate-pair' &&
            (stat as { state?: string }).state === 'succeeded'
          ) {
            const rttSec = Number((stat as { currentRoundTripTime?: number }).currentRoundTripTime || 0);
            if (Number.isFinite(rttSec) && rttSec > 0) {
              maxRttMs = Math.max(maxRttMs, rttSec * 1000);
            }
          }
        });
      } catch {
        // ignore transient stats failures
      }
    }

    this.stats = {
      audioJitterMs: Math.round(maxJitterMs * 10) / 10,
      packetLossPct: Math.round(maxLossPct * 10) / 10,
      rttMs: Math.round(maxRttMs),
      activeRelays,
      connectedPeers: this.peers.size,
    };
    this.emit();
  }

  public dispose(): void {
    void this.leaveCall();
    this.listeners.clear();
    this.remoteVisualListeners.clear();
    if (this.audioCtx) {
      void this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
  }
}
