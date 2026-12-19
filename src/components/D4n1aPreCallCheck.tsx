// D4n1aPreCallCheck — Instant Archival Pre-Call Mic Check Gate
// Mounts as lightweight DOM-only UI before WebGL starts when opening a GitHub call link,
// verifies microphone input with a live RMS bar, and hands the approved MediaStream
// straight to D4n1aLiveCallEngine without triggering a second browser permission prompt.

import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface D4n1aPreCallResult {
  displayName: string;
  audioStream: MediaStream | null;
  startMuted: boolean;
  deviceId: string;
}

export interface D4n1aPreCallCheckProps {
  roomCode: string;
  formationLabel: string;
  styleLabel: string;
  shareUrl: string;
  initialName?: string;
  onJoin: (result: D4n1aPreCallResult) => void;
  onBrowseOnly: () => void;
}

const GARAMOND_STYLE = { fontFamily: '"EB Garamond", Georgia, serif' };

export const D4n1aPreCallCheck: React.FC<D4n1aPreCallCheckProps> = ({
  roomCode,
  formationLabel,
  styleLabel,
  shareUrl,
  initialName,
  onJoin,
  onBrowseOnly,
}) => {
  const [displayName, setDisplayName] = useState<string>(() => {
    if (initialName) return initialName;
    try {
      return window.localStorage.getItem('d4n1a_call_name') || 'Guest';
    } catch {
      return 'Guest';
    }
  });
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [startMuted, setStartMuted] = useState<boolean>(false);
  const [micStatus, setMicStatus] = useState<'idle' | 'testing' | 'ready' | 'denied'>('idle');
  const [micError, setMicError] = useState<string | null>(null);
  const [level, setLevel] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);

  const streamRef = useRef<MediaStream | null>(null);
  const handedOffRef = useRef<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);

  const stopPreviewAudio = useCallback((keepStream = false) => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (!keepStream && streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setLevel(0);
  }, []);

  const startMicCheck = useCallback(
    async (deviceId?: string) => {
      stopPreviewAudio(false);
      setMicStatus('testing');
      setMicError(null);
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
        setMicStatus('denied');
        setMicError('Microphone API unavailable in this browser context. You can still join Listen-Only.');
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
            channelCount: 1,
            ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
          },
          video: false,
        });
        streamRef.current = stream;
        setMicStatus('ready');

        try {
          const all = await navigator.mediaDevices.enumerateDevices();
          const inputs = all.filter((d) => d.kind === 'audioinput');
          setDevices(inputs);
          if (!deviceId && inputs.length > 0) {
            const activeTrack = stream.getAudioTracks()[0];
            const activeId = activeTrack?.getSettings?.().deviceId || inputs[0].deviceId;
            setSelectedDeviceId(activeId);
          }
        } catch {
          // ignore enumeration failures
        }

        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctx) {
          const ctx = new Ctx();
          audioCtxRef.current = ctx;
          const src = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 256;
          analyser.smoothingTimeConstant = 0.65;
          src.connect(analyser);
          const buf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

          const pump = () => {
            analyser.getByteTimeDomainData(buf);
            let sumSq = 0;
            for (let i = 0; i < buf.length; i++) {
              const n = (buf[i] - 128) / 128;
              sumSq += n * n;
            }
            const rms = Math.min(1, Math.sqrt(sumSq / buf.length) * 3.6);
            setLevel(rms);
            rafRef.current = requestAnimationFrame(pump);
          };
          rafRef.current = requestAnimationFrame(pump);
        }
      } catch {
        setMicStatus('denied');
        setMicError('Microphone permission was declined or no input device was detected. Join Listen-Only or retry.');
      }
    },
    [stopPreviewAudio],
  );

  // Trigger lightweight mic check on open (cleanly released on unmount if cancelled)
  useEffect(() => {
    void startMicCheck();
    return () => {
      stopPreviewAudio(handedOffRef.current);
    };
  }, [startMicCheck, stopPreviewAudio]);

  const handleJoin = (forceMuted = false) => {
    const cleanName = displayName.trim().slice(0, 24) || 'Guest';
    try {
      window.localStorage.setItem('d4n1a_call_name', cleanName);
    } catch {
      // ignore
    }
    const effectiveMuted = forceMuted || startMuted || micStatus !== 'ready';
    handedOffRef.current = Boolean(streamRef.current);
    stopPreviewAudio(true);
    onJoin({
      displayName: cleanName,
      audioStream: streamRef.current,
      startMuted: effectiveMuted,
      deviceId: selectedDeviceId,
    });
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#FAF9F5] text-[#183A8A] flex items-center justify-center p-5 overflow-y-auto">
      <div className="w-full max-w-[520px] bg-[#FFFFFF] border border-[#183A8A]/25 p-7 flex flex-col gap-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#183A8A]/16">
          <div>
            <div
              className="text-[26px] font-medium tracking-[0.04em] leading-tight text-[#183A8A]"
              style={GARAMOND_STYLE}
            >
              D4N1A Call Check
            </div>
            <div className="text-[14.5px] text-[#4A63A3] mt-1" style={GARAMOND_STYLE}>
              Room <span className="font-mono text-[12px] text-[#183A8A]">#{roomCode}</span> · {formationLabel} · {styleLabel}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleCopyInvite()}
            className="px-3 py-1 border border-[#183A8A]/30 text-[13.5px] text-[#183A8A] hover:bg-[#183A8A] hover:text-[#FAF9F5] transition-colors cursor-pointer shrink-0"
            style={GARAMOND_STYLE}
          >
            {copied ? 'Copied Link' : 'Copy Invite'}
          </button>
        </div>

        {/* Display Name */}
        <label className="flex flex-col gap-1.5">
          <span className="text-[14px] text-[#4A63A3]" style={GARAMOND_STYLE}>
            Display Name
          </span>
          <input
            type="text"
            value={displayName}
            maxLength={24}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your name in the clearing"
            className="px-3 py-2 border border-[#183A8A]/28 bg-[#FAF9F5] text-[16px] text-[#183A8A] focus:outline-none focus:border-[#183A8A]"
            style={GARAMOND_STYLE}
          />
        </label>

        {/* Microphone Check & Live RMS Level */}
        <div className="p-4 bg-[#FAF9F5] border border-[#183A8A]/18 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[14.5px] font-medium text-[#183A8A]" style={GARAMOND_STYLE}>
              Microphone Check
            </span>
            <span className="font-mono text-[11px] tabular-nums text-[#4A63A3]">
              {micStatus === 'ready'
                ? startMuted
                  ? 'Ready · Joining Muted'
                  : 'Opus 32 kbps · Live Input'
                : micStatus === 'testing'
                  ? 'Requesting microphone…'
                  : 'Listen-Only Fallback'}
            </span>
          </div>

          {/* Horizontal RMS Level Bar (compositor scaleX only) */}
          <div className="h-2 w-full bg-[#FFFFFF] border border-[#183A8A]/20 overflow-hidden">
            <div
              className="h-full w-full origin-left bg-[#183A8A] transition-transform duration-75"
              style={{ transform: `scaleX(${startMuted ? 0 : Math.max(0.02, level)})` }}
            />
          </div>

          {devices.length > 0 && (
            <label className="flex flex-col gap-1">
              <span className="text-[12.5px] text-[#4A63A3]" style={GARAMOND_STYLE}>
                Input Device
              </span>
              <select
                value={selectedDeviceId}
                onChange={(e) => {
                  setSelectedDeviceId(e.target.value);
                  void startMicCheck(e.target.value);
                }}
                className="px-2.5 py-1.5 border border-[#183A8A]/25 bg-[#FFFFFF] text-[14px] text-[#183A8A] focus:outline-none focus:border-[#183A8A]"
                style={GARAMOND_STYLE}
              >
                {devices.map((d, idx) => (
                  <option key={d.deviceId || idx} value={d.deviceId}>
                    {d.label || `Microphone ${idx + 1}`}
                  </option>
                ))}
              </select>
            </label>
          )}

          {micError && (
            <p className="text-[13.5px] text-[#9E2B2B] leading-snug" style={GARAMOND_STYLE}>
              {micError}
            </p>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => setStartMuted((m) => !m)}
              disabled={micStatus !== 'ready'}
              className={`px-3 py-1 border text-[13.5px] transition-colors cursor-pointer disabled:opacity-50 ${
                startMuted
                  ? 'border-[#9E2B2B] text-[#9E2B2B] bg-[#FFFFFF]'
                  : 'border-[#183A8A]/35 text-[#183A8A] bg-[#FFFFFF] hover:border-[#183A8A]'
              }`}
              style={GARAMOND_STYLE}
            >
              {startMuted ? 'Mic Muted on Entry' : 'Mic On for Entry'}
            </button>

            {micStatus === 'denied' && (
              <button
                type="button"
                onClick={() => void startMicCheck()}
                className="px-3 py-1 border border-[#183A8A] text-[13.5px] text-[#183A8A] hover:bg-[#183A8A] hover:text-[#FAF9F5] transition-colors cursor-pointer"
                style={GARAMOND_STYLE}
              >
                Retry Mic
              </button>
            )}
          </div>
        </div>

        {/* Variable FPS Assurance Note */}
        <p className="text-[13.5px] text-[#4A63A3] leading-snug" style={GARAMOND_STYLE}>
          Serverless WebRTC connects over redundant public Nostr relays and STUN. If CPU or network load rises during the call, D4N1A automatically scales 3D rendering down to 6 fps—or pauses WebGL entirely—to keep voice crisp.
        </p>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#183A8A]/16">
          <button
            type="button"
            onClick={() => {
              stopPreviewAudio(false);
              onBrowseOnly();
            }}
            className="text-[14px] text-[#4A63A3] hover:text-[#183A8A] underline underline-offset-4 cursor-pointer"
            style={GARAMOND_STYLE}
          >
            Enter 3D Space Offline
          </button>

          <div className="flex items-center gap-2.5">
            {micStatus === 'ready' && !startMuted && (
              <button
                type="button"
                onClick={() => handleJoin(true)}
                className="px-3.5 py-2 border border-[#183A8A]/35 text-[14.5px] text-[#183A8A] hover:border-[#183A8A] cursor-pointer"
                style={GARAMOND_STYLE}
              >
                Join Muted
              </button>
            )}
            <button
              type="button"
              onClick={() => handleJoin(false)}
              className="px-5 py-2 bg-[#183A8A] text-[#FAF9F5] text-[15.5px] hover:bg-[#10296A] transition-colors cursor-pointer"
              style={GARAMOND_STYLE}
            >
              {micStatus === 'ready' ? 'Join Call' : 'Join Listen-Only'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
