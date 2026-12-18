import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { SOCKET_EVENTS } from '@/config/constants';
import { getRTCConfiguration } from '@/config/webrtc';
import { measureConnectionQuality } from '@/utils/media';
import { useAuthStore } from '@/store/useAuthStore';
import { useMeetingStore } from '@/store/useMeetingStore';
import { useSocket } from '@/hooks/useSocket';
import { useMediaDevices } from '@/hooks/useMediaDevices';

/**
 * Small-room WebRTC mesh hook.
 * Maintains one independent RTCPeerConnection per remote participant.
 */
export function useMeshMeeting(meetingCode) {
  const currentUser = useAuthStore((s) => s.user);
  const myId = String(currentUser?._id || currentUser?.id || '');
  const { socket, emit } = useSocket();
  const meetingStore = useMeetingStore();

  const {
    localStream,
    screenStream,
    devices,
    startLocalStream,
    stopLocalStream,
    startScreenShare,
    stopScreenShare,
    toggleAudio,
    toggleVideo,
    switchCamera: switchDeviceCamera,
  } = useMediaDevices();

  // Map<peerUserId, RTCPeerConnection>
  const peerConnectionsRef = useRef(new Map());
  // Map<peerUserId, RTCIceCandidateInit[]>
  const iceQueuesRef = useRef(new Map());
  // Map<peerUserId, MediaStream>
  const remoteStreamsRef = useRef(new Map());
  const localStreamRef = useRef(null);
  const screenStreamRef = useRef(null);
  const hasJoinedRoomRef = useRef(false);

  const [remoteStreams, setRemoteStreams] = useState({});

  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  useEffect(() => {
    screenStreamRef.current = screenStream;
  }, [screenStream]);

  const syncRemoteStreamsState = useCallback(() => {
    const obj = {};
    remoteStreamsRef.current.forEach((stream, id) => {
      obj[id] = stream;
    });
    setRemoteStreams(obj);
  }, []);

  const closePeerConnection = useCallback(
    (peerId) => {
      const id = String(peerId);
      const pc = peerConnectionsRef.current.get(id);
      if (pc) {
        pc.onicecandidate = null;
        pc.ontrack = null;
        pc.onconnectionstatechange = null;
        try {
          pc.close();
        } catch {
          // Ignore already-closed peer connection
        }
        peerConnectionsRef.current.delete(id);
      }
      iceQueuesRef.current.delete(id);
      remoteStreamsRef.current.delete(id);
      syncRemoteStreamsState();
    },
    [syncRemoteStreamsState]
  );

  const cleanupAllPeers = useCallback(() => {
    Array.from(peerConnectionsRef.current.keys()).forEach((peerId) => {
      closePeerConnection(peerId);
    });
    stopScreenShare();
    stopLocalStream();
    hasJoinedRoomRef.current = false;
  }, [closePeerConnection, stopLocalStream, stopScreenShare]);

  const getOrCreatePeerConnection = useCallback(
    (peerId) => {
      const id = String(peerId);
      const existing = peerConnectionsRef.current.get(id);
      if (existing) return existing;

      const pc = new RTCPeerConnection(getRTCConfiguration());
      const inboundStream = new MediaStream();
      remoteStreamsRef.current.set(id, inboundStream);

      const activeVideoTrack =
        screenStreamRef.current?.getVideoTracks?.()[0] ||
        localStreamRef.current?.getVideoTracks?.()[0];
      const activeAudioTrack = localStreamRef.current?.getAudioTracks?.()[0];

      if (activeAudioTrack) {
        pc.addTrack(activeAudioTrack, localStreamRef.current);
      }
      if (activeVideoTrack) {
        const streamSource = screenStreamRef.current?.getVideoTracks?.()[0]
          ? screenStreamRef.current
          : localStreamRef.current;
        pc.addTrack(activeVideoTrack, streamSource);
      }

      pc.ontrack = (event) => {
        const targetStream = remoteStreamsRef.current.get(id) || new MediaStream();
        if (event.streams && event.streams[0]) {
          event.streams[0].getTracks().forEach((track) => {
            if (!targetStream.getTracks().some((t) => t.id === track.id)) {
              targetStream.addTrack(track);
            }
          });
        } else if (event.track) {
          if (!targetStream.getTracks().some((t) => t.id === event.track.id)) {
            targetStream.addTrack(event.track);
          }
        }
        remoteStreamsRef.current.set(id, new MediaStream(targetStream.getTracks()));
        syncRemoteStreamsState();
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          emit(SOCKET_EVENTS.MEETING_ICE_CANDIDATE, {
            meetingCode,
            targetUserId: id,
            candidate: event.candidate,
          });
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') {
          useMeetingStore.getState().updateParticipantMedia(id, { connectionQuality: 'poor' });
        }
      };

      peerConnectionsRef.current.set(id, pc);
      return pc;
    },
    [emit, meetingCode, syncRemoteStreamsState]
  );

  const flushPeerIceQueue = useCallback(async (peerId) => {
    const id = String(peerId);
    const pc = peerConnectionsRef.current.get(id);
    if (!pc || !pc.remoteDescription) return;
    const queue = iceQueuesRef.current.get(id) || [];
    iceQueuesRef.current.set(id, []);
    for (const candidate of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale candidate
      }
    }
  }, []);

  const createOfferForPeer = useCallback(
    async (peerId) => {
      const id = String(peerId);
      if (!id || id === myId) return;
      const pc = getOrCreatePeerConnection(id);
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      await pc.setLocalDescription(offer);
      emit(SOCKET_EVENTS.MEETING_OFFER, {
        meetingCode,
        targetUserId: id,
        offer: pc.localDescription,
      });
    },
    [emit, getOrCreatePeerConnection, meetingCode, myId]
  );

  const joinRoomMedia = useCallback(
    async ({ audio = true, video = true, audioDeviceId, videoDeviceId } = {}) => {
      useMeetingStore.getState().setIsJoining(true);
      try {
        const stream = await startLocalStream({ audio, video, audioDeviceId, videoDeviceId });
        if (!audio) toggleAudio(true);
        if (!video) toggleVideo(true);

        useMeetingStore.getState().setLocalMediaFlags({
          isAudioMuted: !audio,
          isVideoOff: !video,
        });

        emit(SOCKET_EVENTS.MEETING_JOIN, {
          meetingCode,
          user: {
            _id: myId,
            fullName: currentUser?.fullName,
            username: currentUser?.username,
            avatar: currentUser?.avatar,
          },
          audioMuted: !audio,
          videoOff: !video,
        });

        hasJoinedRoomRef.current = true;
        useMeetingStore.getState().setIsJoining(false);
        return stream;
      } catch (err) {
        useMeetingStore.getState().setMeetingError(err.message || 'Unable to access media devices.');
        throw err;
      }
    },
    [currentUser, emit, meetingCode, myId, startLocalStream, toggleAudio, toggleVideo]
  );

  const leaveRoom = useCallback(() => {
    if (hasJoinedRoomRef.current) {
      emit(SOCKET_EVENTS.MEETING_LEAVE, { meetingCode });
    }
    cleanupAllPeers();
    useMeetingStore.getState().resetMeeting();
  }, [cleanupAllPeers, emit, meetingCode]);

  // Socket signaling for mesh meeting
  useEffect(() => {
    if (!socket || !meetingCode) return undefined;

    const onParticipantsList = async ({ participants = [] }) => {
      const store = useMeetingStore.getState();
      const others = participants.filter(
        (p) => String(p.userId || p._id || p.user?._id) !== myId
      );
      store.setParticipants(others);

      for (const participant of others) {
        const peerId = String(participant.userId || participant._id || participant.user?._id);
        try {
          await createOfferForPeer(peerId);
        } catch {
          // Ignore single peer handshake failure
        }
      }
    };

    const onUserJoined = ({ participant }) => {
      if (!participant) return;
      const peerId = String(participant.userId || participant._id || participant.user?._id);
      if (!peerId || peerId === myId) return;
      useMeetingStore.getState().upsertParticipant(participant);
      toast(`${participant.user?.fullName || participant.fullName || 'Someone'} joined`, {
        icon: '🦊',
      });
    };

    const onUserLeft = ({ userId, fullName }) => {
      if (!userId) return;
      closePeerConnection(userId);
      useMeetingStore.getState().removeParticipant(userId);
      if (fullName) {
        toast(`${fullName} left the meeting`, { icon: '👋' });
      }
    };

    const onOffer = async ({ fromUserId, offer, sender }) => {
      const peerId = String(fromUserId);
      if (!peerId || peerId === myId || !offer) return;
      if (sender) {
        useMeetingStore.getState().upsertParticipant({ userId: peerId, user: sender });
      }
      const pc = getOrCreatePeerConnection(peerId);
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      await flushPeerIceQueue(peerId);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      emit(SOCKET_EVENTS.MEETING_ANSWER, {
        meetingCode,
        targetUserId: peerId,
        answer: pc.localDescription,
      });
    };

    const onAnswer = async ({ fromUserId, answer }) => {
      const peerId = String(fromUserId);
      const pc = peerConnectionsRef.current.get(peerId);
      if (!pc || !answer) return;
      if (pc.signalingState === 'have-local-offer') {
        await pc.setRemoteDescription(new RTCSessionDescription(answer));
        await flushPeerIceQueue(peerId);
      }
    };

    const onIceCandidate = async ({ fromUserId, candidate }) => {
      const peerId = String(fromUserId);
      if (!peerId || !candidate) return;
      const pc = peerConnectionsRef.current.get(peerId);
      if (!pc || !pc.remoteDescription) {
        const current = iceQueuesRef.current.get(peerId) || [];
        iceQueuesRef.current.set(peerId, [...current, candidate]);
        return;
      }
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale ICE candidate
      }
    };

    const onMediaState = ({ userId, audioMuted, videoOff, screenSharing }) => {
      if (!userId) return;
      useMeetingStore.getState().updateParticipantMedia(userId, {
        ...(typeof audioMuted === 'boolean' ? { audioMuted } : {}),
        ...(typeof videoOff === 'boolean' ? { videoOff } : {}),
        ...(typeof screenSharing === 'boolean' ? { screenSharing } : {}),
      });
    };

    const onRaiseHand = ({ userId, handRaised }) => {
      if (!userId) return;
      useMeetingStore.getState().updateParticipantMedia(userId, { handRaised });
    };

    const onReaction = ({ userId, name, emoji }) => {
      if (!emoji) return;
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      useMeetingStore.getState().addReaction({ id, userId, name, emoji });
      setTimeout(() => {
        useMeetingStore.getState().clearExpiredReaction(id);
      }, 3500);
    };

    const onChatMessage = (message) => {
      if (!message) return;
      useMeetingStore.getState().addMeetingChatMessage(message);
    };

    const onHostMuteAll = () => {
      toggleAudio(true);
      useMeetingStore.getState().setLocalMediaFlags({ isAudioMuted: true });
      emit(SOCKET_EVENTS.MEETING_MEDIA_STATE, {
        meetingCode,
        audioMuted: true,
      });
      toast('The host muted all participants.', { icon: '🔇' });
    };

    const onHostMuteUser = ({ targetUserId }) => {
      if (String(targetUserId) === myId) {
        toggleAudio(true);
        useMeetingStore.getState().setLocalMediaFlags({ isAudioMuted: true });
        emit(SOCKET_EVENTS.MEETING_MEDIA_STATE, {
          meetingCode,
          audioMuted: true,
        });
        toast('The host muted your microphone.', { icon: '🔇' });
      }
    };

    const onHostRemoved = ({ targetUserId }) => {
      if (String(targetUserId) === myId) {
        toast.error('You were removed from the meeting by the host.');
        leaveRoom();
      }
    };

    const onMeetingEnded = () => {
      toast('The host ended the meeting.', { icon: '🛑' });
      leaveRoom();
    };

    socket.on(SOCKET_EVENTS.MEETING_PARTICIPANTS, onParticipantsList);
    socket.on(SOCKET_EVENTS.MEETING_USER_JOINED, onUserJoined);
    socket.on(SOCKET_EVENTS.MEETING_USER_LEFT, onUserLeft);
    socket.on(SOCKET_EVENTS.MEETING_OFFER, onOffer);
    socket.on(SOCKET_EVENTS.MEETING_ANSWER, onAnswer);
    socket.on(SOCKET_EVENTS.MEETING_ICE_CANDIDATE, onIceCandidate);
    socket.on(SOCKET_EVENTS.MEETING_MEDIA_STATE, onMediaState);
    socket.on(SOCKET_EVENTS.MEETING_RAISE_HAND, onRaiseHand);
    socket.on(SOCKET_EVENTS.MEETING_REACTION, onReaction);
    socket.on(SOCKET_EVENTS.MEETING_CHAT_MESSAGE, onChatMessage);
    socket.on(SOCKET_EVENTS.MEETING_HOST_MUTE_ALL, onHostMuteAll);
    socket.on(SOCKET_EVENTS.MEETING_HOST_MUTE_USER, onHostMuteUser);
    socket.on(SOCKET_EVENTS.MEETING_HOST_REMOVE_USER, onHostRemoved);
    socket.on(SOCKET_EVENTS.MEETING_ENDED, onMeetingEnded);

    return () => {
      socket.off(SOCKET_EVENTS.MEETING_PARTICIPANTS, onParticipantsList);
      socket.off(SOCKET_EVENTS.MEETING_USER_JOINED, onUserJoined);
      socket.off(SOCKET_EVENTS.MEETING_USER_LEFT, onUserLeft);
      socket.off(SOCKET_EVENTS.MEETING_OFFER, onOffer);
      socket.off(SOCKET_EVENTS.MEETING_ANSWER, onAnswer);
      socket.off(SOCKET_EVENTS.MEETING_ICE_CANDIDATE, onIceCandidate);
      socket.off(SOCKET_EVENTS.MEETING_MEDIA_STATE, onMediaState);
      socket.off(SOCKET_EVENTS.MEETING_RAISE_HAND, onRaiseHand);
      socket.off(SOCKET_EVENTS.MEETING_REACTION, onReaction);
      socket.off(SOCKET_EVENTS.MEETING_CHAT_MESSAGE, onChatMessage);
      socket.off(SOCKET_EVENTS.MEETING_HOST_MUTE_ALL, onHostMuteAll);
      socket.off(SOCKET_EVENTS.MEETING_HOST_MUTE_USER, onHostMuteUser);
      socket.off(SOCKET_EVENTS.MEETING_HOST_REMOVE_USER, onHostRemoved);
      socket.off(SOCKET_EVENTS.MEETING_ENDED, onMeetingEnded);
    };
  }, [
    socket,
    meetingCode,
    myId,
    emit,
    createOfferForPeer,
    getOrCreatePeerConnection,
    flushPeerIceQueue,
    closePeerConnection,
    toggleAudio,
    leaveRoom,
  ]);

  // Periodically measure connection quality across each remote peer
  useEffect(() => {
    const interval = setInterval(async () => {
      const entries = Array.from(peerConnectionsRef.current.entries());
      for (const [peerId, pc] of entries) {
        if (pc.connectionState === 'connected') {
          const quality = await measureConnectionQuality(pc);
          useMeetingStore.getState().updateParticipantMedia(peerId, { connectionQuality: quality });
        }
      }
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const replaceVideoTrackAcrossPeers = useCallback(async (newTrack) => {
    if (!newTrack) return;
    const promises = Array.from(peerConnectionsRef.current.values()).map(async (pc) => {
      const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
      if (sender) {
        await sender.replaceTrack(newTrack);
      }
    });
    await Promise.allSettled(promises);
  }, []);

  const handleToggleAudio = useCallback(() => {
    const state = useMeetingStore.getState();
    const nextMuted = toggleAudio(!state.isAudioMuted);
    state.setLocalMediaFlags({ isAudioMuted: nextMuted });
    emit(SOCKET_EVENTS.MEETING_MEDIA_STATE, {
      meetingCode,
      audioMuted: nextMuted,
      videoOff: state.isVideoOff,
      screenSharing: state.isScreenSharing,
    });
  }, [emit, meetingCode, toggleAudio]);

  const handleToggleVideo = useCallback(() => {
    const state = useMeetingStore.getState();
    const nextOff = toggleVideo(!state.isVideoOff);
    state.setLocalMediaFlags({ isVideoOff: nextOff });
    emit(SOCKET_EVENTS.MEETING_MEDIA_STATE, {
      meetingCode,
      audioMuted: state.isAudioMuted,
      videoOff: nextOff,
      screenSharing: state.isScreenSharing,
    });
  }, [emit, meetingCode, toggleVideo]);

  const restoreCameraAfterScreenShare = useCallback(async () => {
    stopScreenShare();
    const cameraTrack = localStreamRef.current?.getVideoTracks?.()[0];
    if (cameraTrack) {
      await replaceVideoTrackAcrossPeers(cameraTrack);
    }
    const state = useMeetingStore.getState();
    state.setLocalMediaFlags({ isScreenSharing: false });
    emit(SOCKET_EVENTS.MEETING_MEDIA_STATE, {
      meetingCode,
      audioMuted: state.isAudioMuted,
      videoOff: state.isVideoOff,
      screenSharing: false,
    });
  }, [emit, meetingCode, replaceVideoTrackAcrossPeers, stopScreenShare]);

  const handleToggleScreenShare = useCallback(async () => {
    const state = useMeetingStore.getState();
    if (state.isScreenSharing) {
      await restoreCameraAfterScreenShare();
      return;
    }

    try {
      const stream = await startScreenShare();
      const screenTrack = stream.getVideoTracks()[0];
      if (screenTrack) {
        await replaceVideoTrackAcrossPeers(screenTrack);
        screenTrack.onended = () => {
          restoreCameraAfterScreenShare();
        };
        state.setLocalMediaFlags({ isScreenSharing: true });
        emit(SOCKET_EVENTS.MEETING_MEDIA_STATE, {
          meetingCode,
          audioMuted: state.isAudioMuted,
          videoOff: state.isVideoOff,
          screenSharing: true,
        });
      }
    } catch (err) {
      toast.error(err.message || 'Screen sharing failed.');
    }
  }, [emit, meetingCode, replaceVideoTrackAcrossPeers, restoreCameraAfterScreenShare, startScreenShare]);

  const handleSwitchCamera = useCallback(async () => {
    try {
      const newTrack = await switchDeviceCamera();
      if (newTrack && !useMeetingStore.getState().isScreenSharing) {
        await replaceVideoTrackAcrossPeers(newTrack);
      }
      toast.success('Camera switched');
    } catch (err) {
      toast.error(err.message || 'Unable to switch camera.');
    }
  }, [replaceVideoTrackAcrossPeers, switchDeviceCamera]);

  const toggleRaiseHand = useCallback(() => {
    const state = useMeetingStore.getState();
    const nextRaised = !state.isHandRaised;
    state.setLocalMediaFlags({ isHandRaised: nextRaised });
    emit(SOCKET_EVENTS.MEETING_RAISE_HAND, {
      meetingCode,
      handRaised: nextRaised,
    });
  }, [emit, meetingCode]);

  const sendReaction = useCallback(
    (emoji) => {
      emit(SOCKET_EVENTS.MEETING_REACTION, {
        meetingCode,
        emoji,
      });
    },
    [emit, meetingCode]
  );

  const sendMeetingChat = useCallback(
    (text) => {
      if (!text?.trim()) return;
      emit(SOCKET_EVENTS.MEETING_CHAT_SEND, {
        meetingCode,
        content: text.trim(),
      });
    },
    [emit, meetingCode]
  );

  const hostMuteAll = useCallback(() => {
    emit(SOCKET_EVENTS.MEETING_HOST_MUTE_ALL, { meetingCode });
    toast.success('Muted all participants');
  }, [emit, meetingCode]);

  const hostMuteUser = useCallback(
    (targetUserId) => {
      emit(SOCKET_EVENTS.MEETING_HOST_MUTE_USER, { meetingCode, targetUserId });
    },
    [emit, meetingCode]
  );

  const hostRemoveUser = useCallback(
    (targetUserId) => {
      emit(SOCKET_EVENTS.MEETING_HOST_REMOVE_USER, { meetingCode, targetUserId });
    },
    [emit, meetingCode]
  );

  useEffect(() => {
    return () => {
      cleanupAllPeers();
    };
  }, [cleanupAllPeers]);

  return {
    ...meetingStore,
    localStream,
    screenStream,
    remoteStreams,
    devices,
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
  };
}

export default useMeshMeeting;
