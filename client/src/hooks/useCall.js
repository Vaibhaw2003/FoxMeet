import { createContext, useCallback, useContext, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import { CALL_STATUS, SOCKET_EVENTS } from '@/config/constants';
import { useAuthStore } from '@/store/useAuthStore';
import { useCallStore } from '@/store/useCallStore';
import { useSocket } from '@/hooks/useSocket';
import { useMediaDevices } from '@/hooks/useMediaDevices';
import { useWebRTC } from '@/hooks/useWebRTC';
import { callService } from '@/services/callService';

const CallContext = createContext(null);

export function useCallManager() {
  const currentUser = useAuthStore((s) => s.user);
  const { socket, emit } = useSocket();
  const callState = useCallStore();
  const timerRef = useRef(null);
  const localStreamRef = useRef(null);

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

  useEffect(() => {
    localStreamRef.current = localStream;
  }, [localStream]);

  const handleIceCandidate = useCallback(
    (candidate) => {
      const state = useCallStore.getState();
      const targetUserId = state.peerUser?._id || state.peerUser?.id;
      if (!targetUserId) return;
      emit(SOCKET_EVENTS.CALL_ICE_CANDIDATE, {
        callId: state.callId,
        targetUserId,
        candidate,
      });
    },
    [emit]
  );

  const handleConnectionStateChange = useCallback((connectionState) => {
    useCallStore.getState().setConnectionState(connectionState);
    if (connectionState === 'connected') {
      const state = useCallStore.getState();
      if (state.status !== CALL_STATUS.CONNECTED) {
        state.setCallStatus(CALL_STATUS.CONNECTED);
        state.setStartedAt(Date.now());
      }
    } else if (connectionState === 'disconnected' || connectionState === 'failed') {
      useCallStore.getState().setCallStatus(CALL_STATUS.RECONNECTING);
    }
  }, []);

  const {
    remoteStream,
    connectionState,
    connectionQuality,
    createPeerConnection,
    createOffer,
    createAnswer,
    setRemoteAnswer,
    addIceCandidate,
    replaceTrack,
    closePeerConnection,
  } = useWebRTC({
    onIceCandidate: handleIceCandidate,
    onConnectionStateChange: handleConnectionStateChange,
  });

  useEffect(() => {
    useCallStore.getState().setConnectionQuality(connectionQuality);
  }, [connectionQuality]);

  const cleanupCallResources = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    closePeerConnection();
    stopScreenShare();
    stopLocalStream();
    useCallStore.getState().resetCall();
  }, [closePeerConnection, stopLocalStream, stopScreenShare]);

  // Call duration timer
  useEffect(() => {
    if (callState.status === CALL_STATUS.CONNECTED) {
      const start = callState.startedAt || Date.now();
      timerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - start) / 1000);
        useCallStore.getState().setDurationSeconds(elapsed);
      }, 1000);
      return () => {
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
      };
    }
    return undefined;
  }, [callState.status, callState.startedAt]);

  // Socket signaling listeners for 1:1 calls
  useEffect(() => {
    if (!socket) return undefined;

    const onIncomingCall = ({ callId, caller, callType, conversationId, offer }) => {
      const current = useCallStore.getState();
      if (current.status !== CALL_STATUS.IDLE) {
        emit(SOCKET_EVENTS.CALL_BUSY, {
          callId,
          targetUserId: caller?._id || caller?.id,
        });
        return;
      }

      useCallStore.getState().setIncomingCall({
        callId,
        peerUser: caller,
        callType: callType || 'video',
        conversationId,
        offer,
      });
    };

    const onCallRinging = ({ callId }) => {
      if (callId) {
        useCallStore.getState().setCallId(callId);
      }
    };

    const onCallAccepted = async ({ callId }) => {
      const state = useCallStore.getState();
      if (state.status !== CALL_STATUS.OUTGOING) return;
      if (callId) state.setCallId(callId);
      state.setCallStatus(CALL_STATUS.CONNECTING);

      try {
        const stream = localStreamRef.current;
        createPeerConnection(stream);
        const offer = await createOffer();
        emit(SOCKET_EVENTS.CALL_OFFER, {
          callId: callId || state.callId,
          targetUserId: state.peerUser?._id || state.peerUser?.id,
          offer,
        });
      } catch (err) {
        toast.error(err.message || 'Failed to establish call connection.');
        cleanupCallResources();
      }
    };

    const onCallOffer = async ({ callId, offer }) => {
      const state = useCallStore.getState();
      if (!offer) return;
      try {
        if (!localStreamRef.current) {
          await startLocalStream({
            audio: true,
            video: state.callType === 'video',
          });
        }
        createPeerConnection(localStreamRef.current);
        const answer = await createAnswer(offer);
        emit(SOCKET_EVENTS.CALL_ANSWER, {
          callId: callId || state.callId,
          targetUserId: state.peerUser?._id || state.peerUser?.id,
          answer,
        });
      } catch (err) {
        toast.error(err.message || 'Failed to answer call offer.');
        cleanupCallResources();
      }
    };

    const onCallAnswer = async ({ answer }) => {
      if (!answer) return;
      try {
        await setRemoteAnswer(answer);
      } catch {
        toast.error('Failed to finalize call handshake.');
      }
    };

    const onIceCandidate = async ({ candidate }) => {
      if (!candidate) return;
      await addIceCandidate(candidate);
    };

    const onCallRejected = ({ reason }) => {
      toast(reason || 'Call was declined.', { icon: '📵' });
      cleanupCallResources();
    };

    const onCallCancelled = () => {
      toast('Caller cancelled the call.', { icon: '📵' });
      cleanupCallResources();
    };

    const onCallBusy = () => {
      toast('User is currently on another call.', { icon: '📞' });
      cleanupCallResources();
    };

    const onCallEnded = () => {
      toast('Call ended.', { icon: '📞' });
      cleanupCallResources();
    };

    const onRemoteMediaState = ({ audioMuted, videoOff }) => {
      useCallStore.getState().setRemoteMediaState({
        ...(typeof audioMuted === 'boolean' ? { audioMuted } : {}),
        ...(typeof videoOff === 'boolean' ? { videoOff } : {}),
      });
    };

    socket.on(SOCKET_EVENTS.CALL_INCOMING, onIncomingCall);
    socket.on(SOCKET_EVENTS.CALL_RINGING, onCallRinging);
    socket.on(SOCKET_EVENTS.CALL_ACCEPTED, onCallAccepted);
    socket.on(SOCKET_EVENTS.CALL_OFFER, onCallOffer);
    socket.on(SOCKET_EVENTS.CALL_ANSWER, onCallAnswer);
    socket.on(SOCKET_EVENTS.CALL_ICE_CANDIDATE, onIceCandidate);
    socket.on(SOCKET_EVENTS.CALL_REJECTED, onCallRejected);
    socket.on(SOCKET_EVENTS.CALL_CANCELLED, onCallCancelled);
    socket.on(SOCKET_EVENTS.CALL_BUSY, onCallBusy);
    socket.on(SOCKET_EVENTS.CALL_ENDED, onCallEnded);
    socket.on(SOCKET_EVENTS.CALL_MEDIA_STATE, onRemoteMediaState);

    return () => {
      socket.off(SOCKET_EVENTS.CALL_INCOMING, onIncomingCall);
      socket.off(SOCKET_EVENTS.CALL_RINGING, onCallRinging);
      socket.off(SOCKET_EVENTS.CALL_ACCEPTED, onCallAccepted);
      socket.off(SOCKET_EVENTS.CALL_OFFER, onCallOffer);
      socket.off(SOCKET_EVENTS.CALL_ANSWER, onCallAnswer);
      socket.off(SOCKET_EVENTS.CALL_ICE_CANDIDATE, onIceCandidate);
      socket.off(SOCKET_EVENTS.CALL_REJECTED, onCallRejected);
      socket.off(SOCKET_EVENTS.CALL_CANCELLED, onCallCancelled);
      socket.off(SOCKET_EVENTS.CALL_BUSY, onCallBusy);
      socket.off(SOCKET_EVENTS.CALL_ENDED, onCallEnded);
      socket.off(SOCKET_EVENTS.CALL_MEDIA_STATE, onRemoteMediaState);
    };
  }, [
    socket,
    emit,
    createPeerConnection,
    createOffer,
    createAnswer,
    setRemoteAnswer,
    addIceCandidate,
    startLocalStream,
    cleanupCallResources,
  ]);

  const initiateCall = useCallback(
    async (peerUser, callType = 'video', conversationId = null) => {
      const targetId = peerUser?._id || peerUser?.id;
      if (!targetId) {
        toast.error('Invalid recipient for call.');
        return;
      }

      if (useCallStore.getState().status !== CALL_STATUS.IDLE) {
        toast.error('You are already in an active call.');
        return;
      }

      try {
        await startLocalStream({
          audio: true,
          video: callType === 'video',
        });

        let callId = `call_${Date.now()}`;
        try {
          const log = await callService.createCallLog({
            receiverId: targetId,
            type: callType,
            conversationId,
          });
          if (log?._id || log?.id) {
            callId = log._id || log.id;
          }
        } catch {
          // Allow socket signaling to proceed if REST call log creation is handled server-side via socket
        }

        useCallStore.getState().setOutgoingCall({
          callId,
          peerUser,
          callType,
          conversationId,
        });

        emit(SOCKET_EVENTS.CALL_INITIATE, {
          callId,
          targetUserId: targetId,
          callType,
          conversationId,
          caller: {
            _id: currentUser?._id || currentUser?.id,
            fullName: currentUser?.fullName,
            username: currentUser?.username,
            avatar: currentUser?.avatar,
          },
        });
      } catch (err) {
        toast.error(err.message || 'Unable to start call.');
        cleanupCallResources();
      }
    },
    [currentUser, emit, startLocalStream, cleanupCallResources]
  );

  const acceptCall = useCallback(async () => {
    const state = useCallStore.getState();
    if (state.status !== CALL_STATUS.INCOMING) return;

    state.setCallStatus(CALL_STATUS.CONNECTING);
    try {
      const stream = await startLocalStream({
        audio: true,
        video: state.callType === 'video',
      });

      emit(SOCKET_EVENTS.CALL_ACCEPT, {
        callId: state.callId,
        targetUserId: state.peerUser?._id || state.peerUser?.id,
      });

      // If offer was bundled in CALL_INCOMING, respond immediately
      if (state.pendingOffer) {
        createPeerConnection(stream);
        const answer = await createAnswer(state.pendingOffer);
        emit(SOCKET_EVENTS.CALL_ANSWER, {
          callId: state.callId,
          targetUserId: state.peerUser?._id || state.peerUser?.id,
          answer,
        });
      }
    } catch (err) {
      toast.error(err.message || 'Failed to accept call.');
      emit(SOCKET_EVENTS.CALL_REJECT, {
        callId: state.callId,
        targetUserId: state.peerUser?._id || state.peerUser?.id,
        reason: 'Device access failed',
      });
      cleanupCallResources();
    }
  }, [emit, startLocalStream, createPeerConnection, createAnswer, cleanupCallResources]);

  const rejectCall = useCallback(() => {
    const state = useCallStore.getState();
    if (state.status !== CALL_STATUS.INCOMING) return;
    emit(SOCKET_EVENTS.CALL_REJECT, {
      callId: state.callId,
      targetUserId: state.peerUser?._id || state.peerUser?.id,
    });
    cleanupCallResources();
  }, [emit, cleanupCallResources]);

  const endCall = useCallback(async () => {
    const state = useCallStore.getState();
    const targetUserId = state.peerUser?._id || state.peerUser?.id;

    if (state.status === CALL_STATUS.OUTGOING) {
      emit(SOCKET_EVENTS.CALL_CANCEL, { callId: state.callId, targetUserId });
    } else if (state.status !== CALL_STATUS.IDLE) {
      emit(SOCKET_EVENTS.CALL_END, {
        callId: state.callId,
        targetUserId,
        duration: state.durationSeconds,
      });
    }

    if (state.callId && !String(state.callId).startsWith('call_')) {
      callService
        .updateCallLog(state.callId, {
          status: state.status === CALL_STATUS.CONNECTED ? 'completed' : 'missed',
          duration: state.durationSeconds,
        })
        .catch(() => {});
    }

    cleanupCallResources();
  }, [emit, cleanupCallResources]);

  const toggleMute = useCallback(() => {
    const state = useCallStore.getState();
    const nextMuted = toggleAudio(!state.isAudioMuted);
    state.setAudioMuted(nextMuted);
    emit(SOCKET_EVENTS.CALL_TOGGLE_MEDIA, {
      callId: state.callId,
      targetUserId: state.peerUser?._id || state.peerUser?.id,
      audioMuted: nextMuted,
      videoOff: state.isVideoOff,
    });
  }, [emit, toggleAudio]);

  const toggleCamera = useCallback(() => {
    const state = useCallStore.getState();
    const nextOff = toggleVideo(!state.isVideoOff);
    state.setVideoOff(nextOff);
    emit(SOCKET_EVENTS.CALL_TOGGLE_MEDIA, {
      callId: state.callId,
      targetUserId: state.peerUser?._id || state.peerUser?.id,
      audioMuted: state.isAudioMuted,
      videoOff: nextOff,
    });
  }, [emit, toggleVideo]);

  const restoreCameraTrack = useCallback(async () => {
    stopScreenShare();
    const cameraTrack = localStreamRef.current?.getVideoTracks?.()[0];
    if (cameraTrack) {
      await replaceTrack('video', cameraTrack);
    }
    useCallStore.getState().setScreenSharing(false);
  }, [replaceTrack, stopScreenShare]);

  const toggleScreenShare = useCallback(async () => {
    const state = useCallStore.getState();
    if (state.isScreenSharing) {
      await restoreCameraTrack();
      return;
    }

    try {
      const stream = await startScreenShare();
      const screenTrack = stream.getVideoTracks()[0];
      if (screenTrack) {
        await replaceTrack('video', screenTrack);
        screenTrack.onended = () => {
          restoreCameraTrack();
        };
        state.setScreenSharing(true);
      }
    } catch (err) {
      toast.error(err.message || 'Could not start screen sharing.');
    }
  }, [replaceTrack, restoreCameraTrack, startScreenShare]);

  const switchCamera = useCallback(async () => {
    try {
      const newTrack = await switchDeviceCamera();
      if (newTrack) {
        await replaceTrack('video', newTrack);
        toast.success('Camera switched');
      }
    } catch (err) {
      toast.error(err.message || 'Unable to switch camera.');
    }
  }, [replaceTrack, switchDeviceCamera]);

  useEffect(() => {
    return () => {
      cleanupCallResources();
    };
  }, [cleanupCallResources]);

  return {
    ...callState,
    localStream,
    remoteStream,
    screenStream,
    devices,
    connectionState,
    initiateCall,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera,
    toggleScreenShare,
    switchCamera,
  };
}

export function CallProvider({ children }) {
  const callApi = useCallManager();
  return <CallContext.Provider value={callApi}>{children}</CallContext.Provider>;
}

export function useCall() {
  const ctx = useContext(CallContext);
  if (!ctx) {
    throw new Error('useCall must be used within a CallProvider');
  }
  return ctx;
}

export default useCall;
