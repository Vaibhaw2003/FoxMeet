import { create } from 'zustand';
import { conversationService } from '@/services/conversationService';
import { messageService } from '@/services/messageService';
import { getApiErrorMessage } from '@/utils/errorHandler';

const normalizeList = (payload, keys = ['items', 'conversations', 'messages']) => {
  if (Array.isArray(payload)) return payload;
  for (const key of keys) {
    if (Array.isArray(payload?.[key])) return payload[key];
  }
  return [];
};

export const useChatStore = create((set, get) => ({
  conversations: [],
  activeConversationId: null,
  messagesByConversation: {},
  typingUsers: {},
  onlineUsers: [],
  replyingTo: null,
  editingMessage: null,
  loadingConversations: false,
  loadingMessages: false,
  conversationsError: null,
  messagesError: null,

  setActiveConversationId: (conversationId) =>
    set({
      activeConversationId: conversationId,
      replyingTo: null,
      editingMessage: null,
    }),

  setReplyingTo: (message) => set({ replyingTo: message, editingMessage: null }),
  setEditingMessage: (message) => set({ editingMessage: message, replyingTo: null }),
  clearComposerMode: () => set({ replyingTo: null, editingMessage: null }),

  setOnlineUsers: (userIds) =>
    set({ onlineUsers: Array.isArray(userIds) ? userIds.map(String) : [] }),

  setUserOnline: (userId) =>
    set((state) => {
      const id = String(userId);
      if (state.onlineUsers.includes(id)) return state;
      return { onlineUsers: [...state.onlineUsers, id] };
    }),

  setUserOffline: (userId) =>
    set((state) => {
      const id = String(userId);
      return { onlineUsers: state.onlineUsers.filter((u) => u !== id) };
    }),

  setTypingUser: (conversationId, user, isTyping) =>
    set((state) => {
      const cid = String(conversationId);
      const current = state.typingUsers[cid] || [];
      const userId = String(user?._id || user?.id || user);

      const next = isTyping
        ? current.some((u) => String(u._id || u.id || u) === userId)
          ? current
          : [...current, user]
        : current.filter((u) => String(u._id || u.id || u) !== userId);

      return {
        typingUsers: {
          ...state.typingUsers,
          [cid]: next,
        },
      };
    }),

  fetchConversations: async () => {
    set({ loadingConversations: true, conversationsError: null });
    try {
      const data = await conversationService.getConversations();
      const list = normalizeList(data, ['conversations', 'items']);
      set({ conversations: list, loadingConversations: false });
      return list;
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to load conversations.');
      set({ loadingConversations: false, conversationsError: msg });
      return [];
    }
  },

  upsertConversation: (conversation) =>
    set((state) => {
      if (!conversation?._id) return state;
      const exists = state.conversations.some((c) => c._id === conversation._id);
      const updated = exists
        ? state.conversations.map((c) => (c._id === conversation._id ? { ...c, ...conversation } : c))
        : [conversation, ...state.conversations];
      return { conversations: updated };
    }),

  fetchMessages: async (conversationId, params = {}) => {
    if (!conversationId) return [];
    set({ loadingMessages: true, messagesError: null });
    try {
      const data = await messageService.getMessages(conversationId, params);
      const list = normalizeList(data, ['messages', 'items']);
      set((state) => ({
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: list,
        },
        loadingMessages: false,
      }));
      return list;
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to load messages.');
      set({ loadingMessages: false, messagesError: msg });
      return [];
    }
  },

  appendMessage: (conversationId, message) =>
    set((state) => {
      if (!conversationId || !message) return state;
      const existing = state.messagesByConversation[conversationId] || [];
      const alreadyExists = existing.some(
        (m) => (m._id && m._id === message._id) || (m.tempId && message.tempId && m.tempId === message.tempId)
      );

      const nextMessages = alreadyExists
        ? existing.map((m) =>
            (m._id && m._id === message._id) || (m.tempId && message.tempId && m.tempId === message.tempId)
              ? { ...m, ...message }
              : m
          )
        : [...existing, message];

      const nextConversations = state.conversations
        .map((c) => {
          if (c._id !== conversationId) return c;
          const isActive = state.activeConversationId === conversationId;
          return {
            ...c,
            lastMessage: message,
            updatedAt: message.createdAt || new Date().toISOString(),
            unreadCount: isActive ? 0 : (c.unreadCount || 0) + 1,
          };
        })
        .sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0));

      return {
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: nextMessages,
        },
        conversations: nextConversations,
      };
    }),

  updateMessageInStore: (conversationId, messageId, updates) =>
    set((state) => {
      const list = state.messagesByConversation[conversationId] || [];
      return {
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: list.map((m) => (m._id === messageId ? { ...m, ...updates } : m)),
        },
      };
    }),

  removeMessageFromStore: (conversationId, messageId, softDeleted = false) =>
    set((state) => {
      const list = state.messagesByConversation[conversationId] || [];
      const next = softDeleted
        ? list.map((m) =>
            m._id === messageId
              ? { ...m, isDeleted: true, content: 'This message was deleted', attachments: [] }
              : m
          )
        : list.filter((m) => m._id !== messageId);

      return {
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: next,
        },
      };
    }),

  updateMessageStatus: (conversationId, messageIds, status) =>
    set((state) => {
      const ids = Array.isArray(messageIds) ? messageIds : [messageIds];
      const list = state.messagesByConversation[conversationId] || [];
      return {
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: list.map((m) => (ids.includes(m._id) ? { ...m, status } : m)),
        },
      };
    }),

  markConversationReadLocally: (conversationId) =>
    set((state) => ({
      conversations: state.conversations.map((c) =>
        c._id === conversationId ? { ...c, unreadCount: 0 } : c
      ),
    })),

  resetChatState: () =>
    set({
      conversations: [],
      activeConversationId: null,
      messagesByConversation: {},
      typingUsers: {},
      onlineUsers: [],
      replyingTo: null,
      editingMessage: null,
    }),
}));
