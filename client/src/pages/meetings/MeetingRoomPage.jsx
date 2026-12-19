import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Copy,
  Hand,
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  MonitorOff,
  MonitorUp,
  PhoneOff,
  RefreshCw,
  Smile,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import ENV from '@/config/env';
import { MEETING_REACTIONS } from '@/config/constants';
import { meetingService } from '@/services/meetingService';
import { useAuthStore } from '@/store/useAuthStore';
import { useMeshMeeting } from '@/hooks/useMeshMeeting';
import { useFullscreen } from '@/hooks/useFullscreen';
import { getApiErrorMessage } from '@/utils/errorHandler';
import Button from '@/components/common/Button';
import FoxLogo from '@/components/common/FoxLogo';
import { ErrorBanner, Spinner } from '@/components/common/Feedback';
import ParticipantTile from '@/components/meetings/ParticipantTile';
import ParticipantListPanel from '@/components/meetings/ParticipantListPanel';
import MeetingChatPanel from '@/components/meetings/MeetingChatPanel';

export function MeetingRoomPage() {
  const { meetingCode } = useParams();
  const navigate = useNavigate();
  const currentUser = useAuthStore((s) => s.user);
  const myId = String(currentUser?._id || currentUser?.id || '');

  const roomRef = useRef(null);
  const lobbyVideoRef = useRef(null);
  const { isFullscreen, toggleFullscreen } = useFullscreen(roomRef);

  const [meetingInfo, setMeetingInfo] = useState(null);
  const [loadingRoom, setLoadingRoom] = useState(true);
  const [roomError, setRoomError] = useState('');
  const [joined, setJoined] = useState(false);
  const [lobbyAudioOn, setLobbyAudioOn] = useState(true);
  const [lobbyVideoOn, setLobbyVideoOn] = useState(true);
  const [showReactions, setShowReactions] = useState(false);

  const {
    participants,
    chatMessages,
    reactions,
    isAudioMuted,
    isVideoOff,
    isScreenSharing,
    isHandRaised,
    activeSidebarTab,
    pinnedParticipantId,
    isJoining,
    localStream,
    screenStream,
    remoteStreams,
    devices,
    setActiveMeeting,
    setActiveSidebarTab,
    setPinnedParticipantId,
    joinRoomMedia,
    leaveRoom,
    handleToggleAudio,
    handleToggleVideo,
    handleToggleScreenShare,
    handleSwitchCamera,
    toggleRaiseHand,
    sendReaction,
    sendMeetingChat,
    hostMuteAll,
    hostMuteUser,
    hostRemoveUser,
  } = useMeshMeeting(meetingCode);

  const loadMeeting = useCallback(async () => {
    setLoadingRoom(true);
    setRoomError('');
    try {
      const data = await meetingService.getMeetingByCode(meetingCode);
      const meeting = data?.meeting || data;
      setMeetingInfo(meeting);
      setActiveMeeting(meeting);
    } catch (err) {
      setRoomError(getApiErrorMessage(err, 'Meeting room not found or has ended.'));
    } finally {
      setLoadingRoom(false);
    }
  }, [meetingCode, setActiveMeeting]);

  useEffect(() => {
    loadMeeting();
  }, [loadMeeting]);

  // Show local camera preview in lobby before joining
  useEffect(() => {
    let previewStream = null;
    if (joined || !lobbyVideoOn) {
      if (lobbyVideoRef.current) lobbyVideoRef.current.srcObject = null;
      return undefined;
    }
    navigator.mediaDevices
      ?.getUserMedia({ video: true, audio: false })
      .then((stream) => {
        previewStream = stream;
        if (lobbyVideoRef.current) {
          lobbyVideoRef.current.srcObject = stream;
        }
      })
      .catch(() => {});

    return () => {
      previewStream?.getTracks().forEach((t) => t.stop());
    };
  }, [joined, lobbyVideoOn]);

  const handleJoinNow = async () => {
    try {
      await meetingService.joinMeeting(meetingCode).catch(() => {});
      await joinRoomMedia({ audio: lobbyAudioOn, video: lobbyVideoOn });
      setJoined(true);
    } catch (err) {
      toast.error(err.message || 'Unable to join meeting.');
    }
  };

  const handleLeave = async () => {
    await meetingService.leaveMeeting(meetingCode).catch(() => {});
    leaveRoom();
    navigate('/meetings');
  };

  const handleEndForAll = async () => {
    try {
      await meetingService.endMeeting(meetingCode);
    } catch {
      // Ignore error if backend handles end via socket
    }
    leaveRoom();
    toast.success('Meeting ended');
    navigate('/meetings');
  };

  const copyInviteLink = async () => {
    const url = `${ENV.APP_URL}/meetings/${meetingCode}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Invite URL copied to clipboard!');
    } catch {
      toast.error('Failed to copy invite URL.');
    }
  };

  if (loadingRoom) {
    return (
      <div className="min-h-screen bg-[#0B1120] flex items-center justify-center">
        <Spinner size="lg" label="Loading meeting room..." />
      </div>
    );
  }

  if (roomError) {
    return (
      <div className="min-h-screen bg-[#0B1120] flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full space-y-4">
          <ErrorBanner message={roomError} onRetry={loadMeeting} />
          <Button variant="secondary" onClick={() => navigate('/meetings')} className="w-full">
            Back to Meetings
          </Button>
        </div>
      </div>
    );
  }

  const hostId = String(meetingInfo?.host?._id || meetingInfo?.host || '');
  const isHost = Boolean(hostId && hostId === myId);

  // Pre-join Lobby
  if (!joined) {
    return (
      <div className="min-h-screen bg-[#0B1120] text-[#F8FAFC] flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-4xl grid gap-6 lg:grid-cols-5 items-center">
          <div className="lg:col-span-3 space-y-4">
            <div className="relative aspect-video overflow-hidden rounded-3xl bg-[#151F30] border border-[#2A374C] shadow-fox-card flex items-center justify-center">
              {lobbyVideoOn ? (
                <video
                  ref={lobbyVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="h-full w-full object-cover -scale-x-100"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-[#94A3B8]">
                  <VideoOff className="h-10 w-10 text-[#F97316]" />
                  <p className="text-sm">Camera is off</p>
                </div>
              )}

              <div className="absolute bottom-4 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setLobbyAudioOn((p) => !p)}
                  className={`flex h-12 w-12 items-center justify-center rounded-full border transition ${
                    lobbyAudioOn
                      ? 'bg-[#151F30]/90 border-[#2A374C] text-white hover:bg-[#1E293B]'
                      : 'bg-[#EF4444] border-[#EF4444] text-white'
                  }`}
                >
                  {lobbyAudioOn ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
                </button>
                <button
                  type="button"
                  onClick={() => setLobbyVideoOn((p) => !p)}
                  className={`flex h-12 w-12 items-center justify-center rounded-full border transition ${
                    lobbyVideoOn
                      ? 'bg-[#151F30]/90 border-[#2A374C] text-white hover:bg-[#1E293B]'
                      : 'bg-[#EF4444] border-[#EF4444] text-white'
                  }`}
                >
                  {lobbyVideoOn ? <Video className="h-5 w-5" /> : <VideoOff className="h-5 w-5" />}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 fox-card p-6 space-y-5">
            <FoxLogo size={34} showText />
            <div>
              <h1 className="text-xl font-bold text-[#F8FAFC]">
                {meetingInfo?.title || 'FoxMeet Conference'}
              </h1>
              <p className="mt-1 text-xs font-mono text-[#FB923C]">Room: {meetingCode}</p>
              {meetingInfo?.description && (
                <p className="mt-2 text-xs text-[#94A3B8]">{meetingInfo.description}</p>
              )}
            </div>

            {participants.length + 1 >= ENV.MAX_MESH_PARTICIPANTS && (
              <p className="rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 px-3 py-2 text-xs text-[#F59E0B]">
                Mesh room has {participants.length + 1} participants; video quality may adjust for
                bandwidth.
              </p>
            )}

            <div className="space-y-2.5">
              <Button onClick={handleJoinNow} loading={isJoining} className="w-full py-3">
                Join Meeting Now
              </Button>
              <Button variant="secondary" onClick={copyInviteLink} className="w-full">
                <Copy className="h-4 w-4" />
                Copy Invitation URL
              </Button>
              <Button
                variant="ghost"
                onClick={() => navigate('/meetings')}
                className="w-full"
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Active Group Meeting Grid
  const allTiles = [
    {
      id: 'local',
      isLocal: true,
      stream: isScreenSharing && screenStream ? screenStream : localStream,
      name: currentUser?.fullName || currentUser?.username || 'You',
      avatar: currentUser?.avatar,
      isHost,
      audioMuted: isAudioMuted,
      videoOff: isVideoOff,
      screenSharing: isScreenSharing,
      handRaised: isHandRaised,
      connectionQuality: 'good',
    },
    ...participants.map((p) => {
      const pid = String(p.userId || p._id || p.user?._id);
      const pUser = p.user || p;
      return {
        id: pid,
        isLocal: false,
        stream: remoteStreams[pid] || null,
        name: pUser.fullName || pUser.username || 'Participant',
        avatar: pUser.avatar,
        isHost: Boolean(hostId && pid === hostId),
        audioMuted: Boolean(p.audioMuted),
        videoOff: Boolean(p.videoOff),
        screenSharing: Boolean(p.screenSharing),
        handRaised: Boolean(p.handRaised),
        connectionQuality: p.connectionQuality || 'good',
      };
    }),
  ];

  const pinnedTile = allTiles.find((t) => t.id === pinnedParticipantId);
  const gridTiles = pinnedTile ? allTiles.filter((t) => t.id !== pinnedTile.id) : allTiles;

  const gridColsClass =
    gridTiles.length <= 1
      ? 'grid-cols-1 max-w-4xl mx-auto'
      : gridTiles.length === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : gridTiles.length <= 4
      ? 'grid-cols-1 sm:grid-cols-2'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <div
      ref={roomRef}
      className="flex h-screen w-full flex-col bg-[#0B1120] text-[#F8FAFC] overflow-hidden"
    >
      {/* Top Meeting Bar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[#2A374C] bg-[#151F30]/90 px-4">
        <div className="flex items-center gap-3 min-w-0">
          <FoxLogo size={28} showText={false} />
          <div className="min-w-0">
            <h1 className="truncate text-sm font-bold text-[#F8FAFC]">
              {meetingInfo?.title || 'FoxMeet Room'}
            </h1>
            <p className="text-[11px] font-mono text-[#94A3B8]">{meetingCode}</p>
          </div>
          {isScreenSharing && (
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#F97316]/20 border border-[#F97316]/40 px-2.5 py-0.5 text-xs font-semibold text-[#FB923C]">
              <MonitorUp className="h-3.5 w-3.5" />
              You are sharing your screen
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={copyInviteLink}>
            <Copy className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Invite Link</span>
          </Button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Toggle fullscreen"
            className="rounded-xl bg-[#1E293B] border border-[#2A374C] p-2 text-[#F8FAFC] hover:bg-[#273549]"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Main Stage + Optional Right Sidebar */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        <div className="relative flex-1 overflow-y-auto p-4">
          {/* Floating Reactions Overlay */}
          {reactions.length > 0 && (
            <div className="pointer-events-none fixed bottom-24 left-6 z-30 flex flex-col gap-2">
              {reactions.map((r) => (
                <div
                  key={r.id}
                  className="inline-flex items-center gap-2 rounded-full bg-[#151F30]/90 border border-[#2A374C] px-3 py-1.5 text-sm shadow-lg animate-slide-up"
                >
                  <span className="text-lg">{r.emoji}</span>
                  <span className="text-xs font-medium text-[#F8FAFC]">{r.name || 'Someone'}</span>
                </div>
              ))}
            </div>
          )}

          {pinnedTile ? (
            <div className="flex h-full flex-col lg:flex-row gap-4">
              <div className="flex-1 min-h-[320px]">
                <ParticipantTile
                  {...pinnedTile}
                  isPinned
                  onTogglePin={() => setPinnedParticipantId(pinnedTile.id)}
                />
              </div>
              {gridTiles.length > 0 && (
                <div className="flex lg:flex-col gap-3 lg:w-64 overflow-x-auto lg:overflow-y-auto shrink-0">
                  {gridTiles.map((tile) => (
                    <div key={tile.id} className="w-56 lg:w-full shrink-0">
                      <ParticipantTile
                        {...tile}
                        isPinned={false}
                        onTogglePin={() => setPinnedParticipantId(tile.id)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className={`grid gap-4 h-full content-center ${gridColsClass}`}>
              {gridTiles.map((tile) => (
                <ParticipantTile
                  key={tile.id}
                  {...tile}
                  isPinned={false}
                  onTogglePin={() => setPinnedParticipantId(tile.id)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Right Drawer: Participants or Chat */}
        {activeSidebarTab && (
          <aside className="w-full sm:w-80 lg:w-96 shrink-0 border-l border-[#2A374C] bg-[#151F30] flex flex-col">
            <div className="flex items-center justify-between px-4 py-2 border-b border-[#2A374C]">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveSidebarTab('participants')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    activeSidebarTab === 'participants'
                      ? 'bg-[#F97316] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  People ({allTiles.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSidebarTab('chat')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    activeSidebarTab === 'chat'
                      ? 'bg-[#F97316] text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  Chat
                </button>
              </div>
              <button
                type="button"
                onClick={() => setActiveSidebarTab(activeSidebarTab)}
                className="rounded-lg p-1 text-[#94A3B8] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 min-h-0">
              {activeSidebarTab === 'participants' ? (
                <ParticipantListPanel
                  currentUser={currentUser}
                  participants={participants}
                  hostId={hostId}
                  isHost={isHost}
                  localFlags={{ isAudioMuted, isVideoOff, isHandRaised }}
                  onMuteAll={hostMuteAll}
                  onMuteUser={hostMuteUser}
                  onRemoveUser={hostRemoveUser}
                />
              ) : (
                <MeetingChatPanel
                  messages={chatMessages}
                  currentUserId={myId}
                  onSendMessage={sendMeetingChat}
                />
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Bottom Meeting Controls */}
      <footer className="relative flex flex-wrap items-center justify-between gap-3 border-t border-[#2A374C] bg-[#151F30] px-4 py-3">
        <div className="hidden md:flex items-center gap-2 text-xs text-[#94A3B8]">
          <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
          <span>{allTiles.length} in meeting</span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 mx-auto">
          <button
            type="button"
            onClick={handleToggleAudio}
            title={isAudioMuted ? 'Unmute' : 'Mute'}
            className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
              isAudioMuted
                ? 'bg-[#EF4444]/20 border-[#EF4444] text-[#EF4444]'
                : 'bg-[#1E293B] border-[#2A374C] text-[#F8FAFC] hover:bg-[#273549]'
            }`}
          >
            {isAudioMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={handleToggleVideo}
            title={isVideoOff ? 'Turn camera on' : 'Turn camera off'}
            className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
              isVideoOff
                ? 'bg-[#EF4444]/20 border-[#EF4444] text-[#EF4444]'
                : 'bg-[#1E293B] border-[#2A374C] text-[#F8FAFC] hover:bg-[#273549]'
            }`}
          >
            {isVideoOff ? <VideoOff className="h-5 w-5" /> : <Video className="h-5 w-5" />}
          </button>

          <button
            type="button"
            onClick={handleToggleScreenShare}
            title={isScreenSharing ? 'Stop sharing screen' : 'Share screen'}
            className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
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
              onClick={handleSwitchCamera}
              title="Switch camera"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1E293B] border border-[#2A374C] text-[#F8FAFC] hover:bg-[#273549]"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={toggleRaiseHand}
            title={isHandRaised ? 'Lower hand' : 'Raise hand'}
            className={`flex h-11 w-11 items-center justify-center rounded-full border transition ${
              isHandRaised
                ? 'bg-[#F59E0B] border-[#F59E0B] text-[#0B1120]'
                : 'bg-[#1E293B] border-[#2A374C] text-[#F8FAFC] hover:bg-[#273549]'
            }`}
          >
            <Hand className="h-5 w-5" />
          </button>

          {/* Reactions */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowReactions((p) => !p)}
              title="Send reaction"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1E293B] border border-[#2A374C] text-[#F8FAFC] hover:bg-[#273549]"
            >
              <Smile className="h-5 w-5" />
            </button>
            {showReactions && (
              <>
                <div className="fixed inset-0 z-20" onClick={() => setShowReactions(false)} />
                <div className="absolute bottom-14 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 rounded-full bg-[#1E293B] border border-[#2A374C] px-3 py-2 shadow-fox-card">
                  {MEETING_REACTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        sendReaction(emoji);
                        setShowReactions(false);
                      }}
                      className="text-xl hover:scale-125 transition-transform"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={handleLeave}
            title="Leave meeting"
            className="flex h-11 items-center gap-2 rounded-full bg-[#EF4444] px-5 text-sm font-semibold text-white hover:bg-[#DC2626] transition"
          >
            <PhoneOff className="h-4 w-4" />
            <span className="hidden sm:inline">Leave</span>
          </button>

          {isHost && (
            <Button size="sm" variant="danger" onClick={handleEndForAll} className="rounded-full">
              End All
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSidebarTab('participants')}
            className={`relative flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
              activeSidebarTab === 'participants'
                ? 'bg-[#F97316] border-[#F97316] text-white'
                : 'bg-[#1E293B] border-[#2A374C] text-[#F8FAFC] hover:bg-[#273549]'
            }`}
          >
            <Users className="h-4 w-4" />
            <span>{allTiles.length}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSidebarTab('chat')}
            className={`relative flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
              activeSidebarTab === 'chat'
                ? 'bg-[#F97316] border-[#F97316] text-white'
                : 'bg-[#1E293B] border-[#2A374C] text-[#F8FAFC] hover:bg-[#273549]'
            }`}
          >
            <MessageSquare className="h-4 w-4" />
            {chatMessages.length > 0 && <span>{chatMessages.length}</span>}
          </button>
        </div>
      </footer>
    </div>
  );
}

export default MeetingRoomPage;
