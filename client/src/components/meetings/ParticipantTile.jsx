import { useEffect, useRef } from 'react';
import {
  Crown,
  Hand,
  MicOff,
  MonitorUp,
  Pin,
  PinOff,
  Wifi,
} from 'lucide-react';
import Avatar from '@/components/common/Avatar';

const QUALITY_META = {
  good: { color: 'text-[#22C55E]', title: 'Good connection' },
  fair: { color: 'text-[#F59E0B]', title: 'Fair connection' },
  poor: { color: 'text-[#EF4444]', title: 'Poor connection' },
  unknown: { color: 'text-[#94A3B8]', title: 'Checking connection' },
};

export function ParticipantTile({
  stream,
  name,
  avatar,
  isLocal = false,
  isHost = false,
  audioMuted = false,
  videoOff = false,
  screenSharing = false,
  handRaised = false,
  connectionQuality = 'good',
  isPinned = false,
  onTogglePin,
}) {
  const videoRef = useRef(null);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  const hasLiveVideo =
    Boolean(stream) &&
    stream.getVideoTracks().some((t) => t.readyState === 'live') &&
    (!videoOff || screenSharing);

  const quality = QUALITY_META[connectionQuality] || QUALITY_META.unknown;

  return (
    <div
      className={`group relative overflow-hidden rounded-2xl bg-[#151F30] border transition-all ${
        handRaised
          ? 'border-[#F97316] ring-2 ring-[#F97316]/30'
          : 'border-[#2A374C] hover:border-[#3A4B66]'
      } ${isPinned ? 'h-full min-h-[320px]' : 'aspect-video min-h-[180px]'}`}
    >
      {hasLiveVideo ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted={isLocal}
          className={`h-full w-full ${
            screenSharing ? 'object-contain bg-[#0B1120]' : 'object-cover'
          } ${isLocal && !screenSharing ? '-scale-x-100' : ''}`}
        />
      ) : (
        <div className="h-full w-full flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#151F30] to-[#0B1120]">
          <Avatar src={avatar} name={name} size="xl" />
          <p className="text-xs text-[#94A3B8]">Camera is off</p>
          {/* Keep audio playback active for remote streams when video is off */}
          {!isLocal && stream && (
            <video ref={videoRef} autoPlay playsInline className="hidden" />
          )}
        </div>
      )}

      {/* Top badges */}
      <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
        <div className="flex items-center gap-1.5">
          {screenSharing && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F97316] px-2.5 py-1 text-[11px] font-semibold text-white shadow">
              <MonitorUp className="h-3 w-3" />
              Presenting
            </span>
          )}
          {handRaised && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B] px-2.5 py-1 text-[11px] font-semibold text-[#0B1120] shadow animate-bounce">
              <Hand className="h-3 w-3" />
              Hand Raised
            </span>
          )}
        </div>

        {onTogglePin && (
          <button
            type="button"
            onClick={onTogglePin}
            title={isPinned ? 'Unpin' : 'Pin to stage'}
            className="pointer-events-auto opacity-0 group-hover:opacity-100 rounded-lg bg-[#0B1120]/75 p-1.5 text-white hover:bg-[#F97316] transition"
          >
            {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      {/* Bottom info bar */}
      <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1120]/75 backdrop-blur-md px-2.5 py-1 text-xs font-medium text-[#F8FAFC] max-w-[75%]">
          {isHost && <Crown className="h-3.5 w-3.5 shrink-0 text-[#F97316]" />}
          <span className="truncate">
            {name} {isLocal ? '(You)' : ''}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <span
            title={quality.title}
            className={`rounded-lg bg-[#0B1120]/75 p-1.5 ${quality.color}`}
          >
            <Wifi className="h-3.5 w-3.5" />
          </span>
          {audioMuted && (
            <span
              title="Microphone muted"
              className="rounded-lg bg-[#EF4444]/85 p-1.5 text-white"
            >
              <MicOff className="h-3.5 w-3.5" />
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export default ParticipantTile;
