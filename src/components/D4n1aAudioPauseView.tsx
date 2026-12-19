// D4n1aAudioPauseView — Zero-GPU Archival Audio-Only Focus Surface
// Displayed whenever the closed-loop clarity governor pauses WebGL (0 fps) under heavy load
// or when the user manually activates Audio Focus, freeing ~95% of render CPU for Opus voice.

import React from 'react';
import type { D4n1aCallGovernorState } from '../engine/d4n1a/d4n1aTypes';
import type { D4n1aLiveCallSnapshot } from '../engine/d4n1a/d4n1aLiveCallEngine';

export interface D4n1aAudioPauseViewProps {
  roomCode: string;
  governor: D4n1aCallGovernorState;
  callSnapshot: D4n1aLiveCallSnapshot;
  onToggleMic: () => void;
  onCopyInvite: () => void;
  onResume3D: () => void;
  onLeaveCall: () => void;
}

const GARAMOND_STYLE = { fontFamily: '"EB Garamond", Georgia, serif' };

export const D4n1aAudioPauseView: React.FC<D4n1aAudioPauseViewProps> = ({
  roomCode,
  governor,
  callSnapshot,
  onToggleMic,
  onCopyInvite,
  onResume3D,
  onLeaveCall,
}) => {
  return (
    <div className="fixed inset-x-0 top-[48px] bottom-[54px] z-20 bg-[#FAF9F5] text-[#183A8A] flex items-center justify-center p-6 overflow-y-auto">
      <div className="w-full max-w-[640px] bg-[#FFFFFF] border border-[#183A8A]/25 p-7 flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-[#183A8A]/16">
          <div>
            <div className="text-[24px] font-medium text-[#183A8A]" style={GARAMOND_STYLE}>
              Audio-Only Focus · 3D Paused (0 fps)
            </div>
            <div className="text-[14.5px] text-[#4A63A3] mt-0.5" style={GARAMOND_STYLE}>
              {governor.clarityReason}
            </div>
          </div>
          <button
            type="button"
            onClick={onResume3D}
            className="px-4 py-1.5 bg-[#183A8A] text-[#FAF9F5] text-[14.5px] hover:bg-[#10296A] transition-colors cursor-pointer shrink-0"
            style={GARAMOND_STYLE}
          >
            Resume 3D Sky
          </button>
        </div>

        {/* Real Tabular Telemetry */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="p-3 bg-[#FAF9F5] border border-[#183A8A]/15">
            <div className="text-[12px] text-[#4A63A3]" style={GARAMOND_STYLE}>Voice Priority</div>
            <div className="font-mono text-[13px] tabular-nums text-[#183A8A] mt-0.5">
              Opus {governor.audioKbps} kbps
            </div>
          </div>
          <div className="p-3 bg-[#FAF9F5] border border-[#183A8A]/15">
            <div className="text-[12px] text-[#4A63A3]" style={GARAMOND_STYLE}>Audio Jitter</div>
            <div className="font-mono text-[13px] tabular-nums text-[#183A8A] mt-0.5">
              {governor.audioJitterMs.toFixed(1)} ms
            </div>
          </div>
          <div className="p-3 bg-[#FAF9F5] border border-[#183A8A]/15">
            <div className="text-[12px] text-[#4A63A3]" style={GARAMOND_STYLE}>Packet Loss</div>
            <div className="font-mono text-[13px] tabular-nums text-[#183A8A] mt-0.5">
              {governor.packetLossPct.toFixed(1)}%
            </div>
          </div>
          <div className="p-3 bg-[#FAF9F5] border border-[#183A8A]/15">
            <div className="text-[12px] text-[#4A63A3]" style={GARAMOND_STYLE}>Round-Trip</div>
            <div className="font-mono text-[13px] tabular-nums text-[#183A8A] mt-0.5">
              {governor.rttMs > 0 ? `${governor.rttMs} ms` : 'Local'}
            </div>
          </div>
        </div>

        {/* Participant Roster */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-[14px] text-[#4A63A3]" style={GARAMOND_STYLE}>
            <span>Room #{roomCode} Participants</span>
            <span className="font-mono text-[11px] tabular-nums">
              {callSnapshot.peers.length + 1} present · {callSnapshot.stats.activeRelays} relays
            </span>
          </div>

          <div className="divide-y divide-[#183A8A]/14 border border-[#183A8A]/18 bg-[#FAF9F5]">
            {/* Local User */}
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-[15.5px] font-medium text-[#183A8A] truncate" style={GARAMOND_STYLE}>
                  {callSnapshot.displayName} (You)
                </span>
                <span className="font-mono text-[10.5px] text-[#4A63A3]">
                  {callSnapshot.micActive ? 'Mic Live' : 'Muted'}
                </span>
              </div>
              <div className="w-24 h-1.5 bg-[#FFFFFF] border border-[#183A8A]/20 overflow-hidden shrink-0">
                <div
                  className="h-full w-full origin-left bg-[#183A8A] transition-transform duration-75"
                  style={{ transform: `scaleX(${callSnapshot.micActive ? Math.max(0.03, callSnapshot.localAudioLevel) : 0})` }}
                />
              </div>
            </div>

            {/* Remote Peers */}
            {callSnapshot.peers.length === 0 ? (
              <div className="px-3.5 py-3 text-[14px] italic text-[#4A63A3]" style={GARAMOND_STYLE}>
                {callSnapshot.status === 'live'
                  ? 'Waiting for others to open your call link…'
                  : 'Call channel is idle — share a link or join the room to connect peers.'}
              </div>
            ) : (
              callSnapshot.peers.map((peer) => (
                <div key={peer.id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-[15.5px] text-[#183A8A] truncate" style={GARAMOND_STYLE}>
                      {peer.name}
                    </span>
                    <span className="font-mono text-[10.5px] text-[#4A63A3]">
                      {peer.muted ? 'Muted' : peer.speaking ? 'Speaking' : 'Listening'}
                    </span>
                  </div>
                  <div className="w-24 h-1.5 bg-[#FFFFFF] border border-[#183A8A]/20 overflow-hidden shrink-0">
                    <div
                      className="h-full w-full origin-left bg-[#183A8A] transition-transform duration-75"
                      style={{ transform: `scaleX(${peer.muted ? 0 : Math.max(0.03, peer.audioLevel)})` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Direct Call Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#183A8A]/16">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleMic}
              className={`px-3.5 py-1.5 border text-[14px] cursor-pointer transition-colors ${
                callSnapshot.micActive
                  ? 'border-[#183A8A] bg-[#FFFFFF] text-[#183A8A] hover:bg-[#183A8A] hover:text-[#FAF9F5]'
                  : 'border-[#9E2B2B] bg-[#FFFFFF] text-[#9E2B2B]'
              }`}
              style={GARAMOND_STYLE}
            >
              {callSnapshot.micActive ? 'Mute Mic' : 'Unmute Mic'}
            </button>
            <button
              type="button"
              onClick={onCopyInvite}
              className="px-3.5 py-1.5 border border-[#183A8A]/35 text-[14px] text-[#183A8A] hover:border-[#183A8A] cursor-pointer"
              style={GARAMOND_STYLE}
            >
              Copy Call Link
            </button>
          </div>

          {callSnapshot.status === 'live' && (
            <button
              type="button"
              onClick={onLeaveCall}
              className="px-3.5 py-1.5 border border-[#9E2B2B] text-[14px] text-[#9E2B2B] hover:bg-[#9E2B2B] hover:text-[#FAF9F5] transition-colors cursor-pointer"
              style={GARAMOND_STYLE}
            >
              Leave Call
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
