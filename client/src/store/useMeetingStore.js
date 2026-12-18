import { create } from 'zustand';

export const useMeetingStore = create((set) => ({
  activeMeeting: null,
  participants: [], // { userId, user, socketId, audioMuted, videoOff, screenSharing, handRaised, connectionQuality }
  chatMessages: [],
  reactions: [], // { id, userId, name, emoji, createdAt }
  isAudioMuted: false,
  isVideoOff: false,
  isScreenSharing: false,
  isHandRaised: false,
  activeSidebarTab: null, // null | 'participants' | 'chat'
  pinnedParticipantId: null,
  isJoining: false,
  error: null,

  setActiveMeeting: (meeting) => set({ activeMeeting: meeting, error: null }),
  setIsJoining: (isJoining) => set({ isJoining }),
  setMeetingError: (error) => set({ error, isJoining: false }),
  setParticipants: (participants) => set({ participants }),

  upsertParticipant: (participant) =>
    set((state) => {
      const id = String(participant.userId || participant._id || participant.socketId);
      const exists = state.participants.some(
        (p) => String(p.userId || p._id || p.socketId) === id
      );
      return {
        participants: exists
          ? state.participants.map((p) =>
              String(p.userId || p._id || p.socketId) === id ? { ...p, ...participant } : p
            )
          : [...state.participants, { ...participant, userId: id }],
      };
    }),

  removeParticipant: (userId) =>
    set((state) => ({
      participants: state.participants.filter(
        (p) => String(p.userId || p._id || p.socketId) !== String(userId)
      ),
      pinnedParticipantId:
        state.pinnedParticipantId === String(userId) ? null : state.pinnedParticipantId,
    })),

  updateParticipantMedia: (userId, updates) =>
    set((state) => ({
      participants: state.participants.map((p) =>
        String(p.userId || p._id || p.socketId) === String(userId) ? { ...p, ...updates } : p
      ),
    })),

  setLocalMediaFlags: (updates) => set((state) => ({ ...state, ...updates })),
  setActiveSidebarTab: (tab) =>
    set((state) => ({ activeSidebarTab: state.activeSidebarTab === tab ? null : tab })),
  setPinnedParticipantId: (participantId) =>
    set((state) => ({
      pinnedParticipantId: state.pinnedParticipantId === participantId ? null : participantId,
    })),

  addMeetingChatMessage: (message) =>
    set((state) => ({
      chatMessages: [...state.chatMessages, message],
    })),

  addReaction: (reaction) =>
    set((state) => ({
      reactions: [...state.reactions.slice(-15), reaction],
    })),

  clearExpiredReaction: (id) =>
    set((state) => ({
      reactions: state.reactions.filter((r) => r.id !== id),
    })),

  resetMeeting: () =>
    set({
      activeMeeting: null,
      participants: [],
      chatMessages: [],
      reactions: [],
      isAudioMuted: false,
      isVideoOff: false,
      isScreenSharing: false,
      isHandRaised: false,
      activeSidebarTab: null,
      pinnedParticipantId: null,
      isJoining: false,
      error: null,
    }),
}));
