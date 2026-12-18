import { create } from 'zustand';
import { CALL_STATUS } from '@/config/constants';

const initialState = {
  status: CALL_STATUS.IDLE,
  callId: null,
  callType: 'video', // 'audio' | 'video'
  direction: null, // 'incoming' | 'outgoing'
  peerUser: null,
  conversationId: null,
  pendingOffer: null,
  isAudioMuted: false,
  isVideoOff: false,
  isScreenSharing: false,
  remoteMediaState: {
    audioMuted: false,
    videoOff: false,
  },
  startedAt: null,
  durationSeconds: 0,
  connectionState: 'new',
  connectionQuality: 'unknown',
  error: null,
};

export const useCallStore = create((set) => ({
  ...initialState,

  setOutgoingCall: ({ callId, peerUser, callType = 'video', conversationId = null }) =>
    set({
      ...initialState,
      status: CALL_STATUS.OUTGOING,
      direction: 'outgoing',
      callId,
      peerUser,
      callType,
      conversationId,
      isVideoOff: callType === 'audio',
    }),

  setIncomingCall: ({ callId, peerUser, callType = 'video', conversationId = null, offer = null }) =>
    set({
      ...initialState,
      status: CALL_STATUS.INCOMING,
      direction: 'incoming',
      callId,
      peerUser,
      callType,
      conversationId,
      pendingOffer: offer,
      isVideoOff: callType === 'audio',
    }),

  setCallStatus: (status) => set({ status }),
  setCallId: (callId) => set({ callId }),
  setStartedAt: (startedAt) => set({ startedAt }),
  setDurationSeconds: (durationSeconds) => set({ durationSeconds }),
  setConnectionState: (connectionState) => set({ connectionState }),
  setConnectionQuality: (connectionQuality) => set({ connectionQuality }),
  setAudioMuted: (isAudioMuted) => set({ isAudioMuted }),
  setVideoOff: (isVideoOff) => set({ isVideoOff }),
  setScreenSharing: (isScreenSharing) => set({ isScreenSharing }),
  setRemoteMediaState: (remoteMediaState) =>
    set((state) => ({
      remoteMediaState: { ...state.remoteMediaState, ...remoteMediaState },
    })),
  setCallError: (error) => set({ error }),

  resetCall: () => set({ ...initialState }),
}));
