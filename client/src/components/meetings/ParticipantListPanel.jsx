import { Crown, Hand, Mic, MicOff, UserMinus, VideoOff, VolumeX } from 'lucide-react';
import Avatar from '@/components/common/Avatar';
import Button from '@/components/common/Button';

export function ParticipantListPanel({
  currentUser,
  participants,
  hostId,
  isHost,
  localFlags,
  onMuteAll,
  onMuteUser,
  onRemoveUser,
}) {
  const myId = String(currentUser?._id || currentUser?.id || '');

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#2A374C]">
        <h3 className="text-sm font-bold text-[#F8FAFC]">
          Participants ({participants.length + 1})
        </h3>
        {isHost && participants.length > 0 && (
          <Button size="sm" variant="secondary" onClick={onMuteAll}>
            <VolumeX className="h-3.5 w-3.5 text-[#F97316]" />
            Mute All
          </Button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-[#2A374C]/50 px-4">
        {/* Local user */}
        <div className="flex items-center justify-between gap-3 py-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar
              src={currentUser?.avatar}
              name={currentUser?.fullName || currentUser?.username}
              size="sm"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#F8FAFC]">
                {currentUser?.fullName || currentUser?.username} (You)
              </p>
              {isHost && (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#F97316]">
                  <Crown className="h-3 w-3" /> Host
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-[#94A3B8]">
            {localFlags.isHandRaised && <Hand className="h-4 w-4 text-[#F59E0B]" />}
            {localFlags.isVideoOff && <VideoOff className="h-4 w-4 text-[#EF4444]" />}
            {localFlags.isAudioMuted ? (
              <MicOff className="h-4 w-4 text-[#EF4444]" />
            ) : (
              <Mic className="h-4 w-4 text-[#22C55E]" />
            )}
          </div>
        </div>

        {/* Remote participants */}
        {participants.map((p) => {
          const pid = String(p.userId || p._id || p.user?._id);
          const pUser = p.user || p;
          const pName = pUser.fullName || pUser.username || 'Participant';
          const pIsHost = hostId && pid === String(hostId);

          return (
            <div key={pid} className="flex items-center justify-between gap-3 py-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Avatar src={pUser.avatar} name={pName} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#F8FAFC]">{pName}</p>
                  {pIsHost && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#F97316]">
                      <Crown className="h-3 w-3" /> Host
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {p.handRaised && <Hand className="h-4 w-4 text-[#F59E0B]" />}
                {p.audioMuted ? (
                  <MicOff className="h-4 w-4 text-[#EF4444]" />
                ) : (
                  <Mic className="h-4 w-4 text-[#22C55E]" />
                )}

                {isHost && pid !== myId && (
                  <>
                    <button
                      type="button"
                      onClick={() => onMuteUser(pid)}
                      title="Mute participant"
                      className="rounded-lg p-1 text-[#94A3B8] hover:bg-[#1E293B] hover:text-[#F97316]"
                    >
                      <VolumeX className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveUser(pid)}
                      title="Remove from meeting"
                      className="rounded-lg p-1 text-[#94A3B8] hover:bg-[#EF4444]/15 hover:text-[#EF4444]"
                    >
                      <UserMinus className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default ParticipantListPanel;
