import { useEffect, useRef } from 'react';
import {
  Maximize2,
  Minimize2,
  Mic,
  MicOff,
  MonitorUp,
  MonitorOff,
  Phone,
  PhoneOff,
  RefreshCw,
  Video,
  VideoOff,
  Wifi,
} from 'lucide-react';
import { CALL_STATUS } from '@/config/constants';
import { useCall } from '@/hooks/useCall';
import { useFullscreen } from '@/hooks/useFullscreen';
import { formatDuration } from '@/utils/formatters';
import Avatar from '@/components/common/Avatar';

const QUALITY_STYLES = {
  good: { label: 'HD', color: 'text-[#22C55E]' },
  fair: { label: 'Fair', color: 'text-[#F59E0B]' },
  poor: { label: 'Weak', color: 'text-[#EF4444]' },
  unknown: { label: 'Connecting', color: 'text-[#94A3B8]' },
};

export function CallOverlay() {
  const {
    status,
    callType,
    peerUser,
    localStream,
    remoteStream,
    screenStream,
    isAudioMuted,
    isVideoOff,
    isScreenSharing,
    remoteMediaState,
    durationSeconds,
    connectionQuality,
    devices,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera,
    toggleScreenShare,
    switchCamera,
  } = useCall();

  const containerRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen(containerRef);

  useEffect(() => {
    const activeLocal = isScreenSharing && screenStream ? screenStream : localStream;
    if (localVideoRef.current && activeLocal) {
      localVideoRef.current.srcObject = activeLocal;
    }
  }, [localStream, screenStream, isScreenSharing, status]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, status]);

  if (status === CALL_STATUS.IDLE) return null;

  const peerName = peerUser?.fullName || peerUser?.username || 'FoxMeet User';
  const qualityInfo = QUALITY_STYLES[connectionQuality] || QUALITY_STYLES.unknown;

  // Incoming Call Screen
  if (status === CALL_STATUS.INCOMING) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1120]/90 backdrop-blur-lg p-4 animate-fade-in">
        <div className="w-full max-w-sm rounded-3xl bg-[#151F30] border border-[#2A374C] p-8 text-center shadow-fox-card">
          <div className="relative mx-auto mb-5 w-fit">
            <div className="absolute -inset-3 rounded-full bg-[#F97316]/25 animate-ping" />
            <Avatar src={peerUser?.avatar} name={peerName} size="2xl" />
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F97316]/15 px-3 py-1 text-xs font-semibold text-[#FB923C] mb-3">
            {callType === 'video' ? <Video className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
            Incoming {callType === 'video' ? 'Video' : 'Voice'} Call
          </span>
          <h2 className="text-2xl font-bold text-[#F8FAFC]">{peerName}</h2>
          {peerUser?.username && <p className="text-sm text-[#94A3B8]">@{peerUser.username}</p>}

          <div className="mt-8 flex items-center justify-center gap-6">
            <button
              type="button"
              onClick={rejectCall}
              aria-label="Decline call"
              className="flex h-16 w-16 items-center justify-center rounded-full bg-[#EF4444] text-white shadow-lg transition hover:bg-[#DC2626] active:scale-95"
            >
              <PhoneOff className="h-7 w-7" />
            </button>
            <button
              type="button"
              onClick={acceptCall}
              aria-label="Accept call"
              className="flex h-16 w-16 items-center justify-center rounded-full bg-[#22C55E] text-white shadow-lg transition hover:bg-[#16A34A] active:scale-95 animate-bounce"
            >
              {callType === 'video' ? <Video className="h-7 w-7" /> : <Phone className="h-7 w-7" />}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Outgoing / Connecting / Connected Call Screen
  const isVideoCall = callType === 'video';
  const showRemoteVideo =
    isVideoCall &&
    status === CALL_STATUS.CONNECTED &&
    remoteStream &&
    remoteStream.getVideoTracks().length > 0 &&
    !remoteMediaState.videoOff;

  return (
    <div
      ref={containerRef}
      className="fixed inset-0 z-50 flex flex-col bg-[#0B1120] text-[#F8FAFC] animate-fade-in"
    >
      {/* Hidden audio element ensures remote audio always plays even when remote video is off */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Top status bar */}
      <div className="flex items-center justify-between px-4 sm:px-6 py-4 bg-[#0B1120]/80 backdrop-blur-md border-b border-[#2A374C]/60 z-10">
        <div className="flex items-center gap-3">
          <Avatar src={peerUser?.avatar} name={peerName} size="sm" />
          <div>
            <p className="text-sm font-bold text-[#F8FAFC]">{peerName}</p>
            <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
              {status === CALL_STATUS.OUTGOING && <span>Calling...</span>}
              {status === CALL_STATUS.CONNECTING && <span>Connecting WebRTC...</span>}
              {status === CALL_STATUS.RECONNECTING && (
                <span className="text-[#F59E0B]">Reconnecting...</span>
              )}
              {status === CALL_STATUS.CONNECTED && (
                <span className="font-mono text-[#22C55E]">{formatDuration(durationSeconds)}</span>
              )}
              <span className={`inline-flex items-center gap-1 ${qualityInfo.color}`}>
                <Wifi className="h-3 w-3" />
                {qualityInfo.label}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {remoteMediaState.audioMuted && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#1E293B] border border-[#2A374C] px-3 py-1 text-xs text-[#94A3B8]">
              <MicOff className="h-3.5 w-3.5 text-[#EF4444]" />
              Muted
            </span>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Toggle fullscreen"
            className="rounded-xl bg-[#1E293B] border border-[#2A374C] p-2.5 text-[#F8FAFC] hover:bg-[#273549] transition"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Main video stage */}
      <div className="relative flex-1 flex items-center justify-center overflow-hidden bg-[#0B1120] p-4">
        {showRemoteVideo ? (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="h-full w-full max-w-6xl rounded-2xl object-cover bg-[#151F30] border border-[#2A374C]"
          />
        ) : (
          <div className="flex flex-col items-center justify-center gap-4 text-center">
            <div className="relative">
              {status !== CALL_STATUS.CONNECTED && (
                <div className="absolute -inset-4 rounded-full bg-[#F97316]/20 animate-ping" />
              )}
              <Avatar src={peerUser?.avatar} name={peerName} size="2xl" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-[#F8FAFC]">{peerName}</h3>
              <p className="text-sm text-[#94A3B8] mt-1">
                {status === CALL_STATUS.OUTGOING && 'Ringing...'}
                {status === CALL_STATUS.CONNECTING && 'Establishing encrypted peer-to-peer connection...'}
                {status === CALL_STATUS.RECONNECTING && 'Reconnecting peer stream...'}
                {status === CALL_STATUS.CONNECTED &&
                  (isVideoCall ? 'Camera turned off' : 'Voice call active')}
              </p>
            </div>
          </div>
        )}

        {/* Picture-in-picture local preview */}
        {isVideoCall && (
          <div className="absolute bottom-6 right-6 w-36 sm:w-52 aspect-video rounded-2xl overflow-hidden bg-[#151F30] border-2 border-[#2A374C] shadow-fox-card">
            {localStream && (!isVideoOff || isScreenSharing) ? (
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className={`h-full w-full object-cover ${!isScreenSharing ? '-scale-x-100' : ''}`}
              />
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center gap-1 text-xs text-[#94A3B8]">
                <VideoOff className="h-5 w-5 text-[#F97316]" />
                <span>Camera Off</span>
              </div>
            )}
            {isScreenSharing && (
              <span className="absolute top-2 left-2 rounded-md bg-[#F97316] px-2 py-0.5 text-[10px] font-bold text-white">
                Sharing Screen
              </span>
            )}
          </div>
        )}
      </div>

      {/* Bottom call controls */}
      <div className="flex items-center justify-center gap-3 sm:gap-4 px-4 py-5 bg-[#151F30]/95 border-t border-[#2A374C]">
        <button
          type="button"
          onClick={toggleMute}
          title={isAudioMuted ? 'Unmute microphone' : 'Mute microphone'}
          className={`flex h-12 w-12 items-center justify-center rounded-full border transition ${
            isAudioMuted
              ? 'bg-[#EF4444]/20 border-[#EF4444] text-[#EF4444]'
              : 'bg-[#1E293B] border-[#2A374C] text-[#F8FAFC] hover:bg-[#273549]'
          }`}
        >
          {isAudioMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        {isVideoCall && (
          <>
            <button
              type="button"
              onClick={toggleCamera}
              title={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition ${
                isVideoOff
                  ? 'bg-[#EF4444]/20 border-[#EF4444] text-[#EF4444]'
                  : 'bg-[#1E293B] border-[#2A374C] text-[#F8FAFC] hover:bg-[#273549]'
              }`}
            >
              {isVideoOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
            </button>

            <button
              type="button"
              onClick={toggleScreenShare}
              title={isScreenSharing ? 'Stop sharing screen' : 'Share screen'}
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition ${
                isScreenSharing
                  ? 'bg-[#F97316] border-[#F97316] text-white'
                  : 'bg-[#1E293B] border-[#2A374C] text-[#F8FAFC] hover:bg-[#273549]'
              }`}
            >
              {isScreenSharing ? (
                <MonitorOff className="h-5 w-5" />
              ) : (
                <MonitorUp className="h-5 w-5" />
              )}
            </button>

            {devices.videoInputs.length > 1 && (
              <button
                type="button"
                onClick={switchCamera}
                title="Switch camera"
                className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1E293B] border border-[#2A374C] text-[#F8FAFC] hover:bg-[#273549] transition"
              >
                <RefreshCw className="h-5 w-5" />
              </button>
            )}
          </>
        )}

        <button
          type="button"
          onClick={endCall}
          title="End call"
          className="flex h-12 px-6 items-center justify-center gap-2 rounded-full bg-[#EF4444] text-white font-semibold shadow-lg transition hover:bg-[#DC2626] active:scale-95"
        >
          <PhoneOff className="h-5 w-5" />
          <span className="hidden sm:inline">End Call</span>
        </button>
      </div>
    </div>
  );
}

export default CallOverlay;
