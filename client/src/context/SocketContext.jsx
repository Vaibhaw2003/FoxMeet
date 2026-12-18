import { createContext, useContext, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import socketService from '@/services/socketService';
import { SOCKET_EVENTS, STORAGE_KEYS } from '@/config/constants';
import { storage } from '@/utils/storage';
import { useAuthStore } from '@/store/useAuthStore';
import { useChatStore } from '@/store/useChatStore';
import { useNotificationStore } from '@/store/useNotificationStore';

const SocketContext = createContext({
  socket: null,
  isConnected: false,
});

export function SocketProvider({ children }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const currentUser = useAuthStore((s) => s.user);
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      socketService.disconnect();
      setSocket(null);
      setIsConnected(false);
      return undefined;
    }

    const token = storage.getToken();
    if (!token) return undefined;

    const instance = socketService.connect(token);
    setSocket(instance);

    if (!instance) return undefined;

    const handleConnect = () => setIsConnected(true);
    const handleDisconnect = () => setIsConnected(false);

    const handlePresenceList = (users) => {
      useChatStore.getState().setOnlineUsers(users);
    };

    const handleUserOnline = ({ userId }) => {
      if (userId) useChatStore.getState().setUserOnline(userId);
    };

    const handleUserOffline = ({ userId }) => {
      if (userId) useChatStore.getState().setUserOffline(userId);
    };

    const handleNewMessage = (payload) => {
      const message = payload?.message || payload;
      const conversationId = message?.conversationId || message?.conversation;
      if (!conversationId) return;

      useChatStore.getState().appendMessage(conversationId, message);

      const senderId = String(message?.sender?._id || message?.sender || '');
      const meId = String(currentUser?._id || currentUser?.id || '');
      if (senderId && senderId !== meId) {
        instance.emit(SOCKET_EVENTS.MESSAGE_DELIVERED, {
          messageId: message._id,
          conversationId,
        });
      }
    };

    const handleUpdatedMessage = (payload) => {
      const message = payload?.message || payload;
      const conversationId = message?.conversationId || message?.conversation;
      if (!conversationId || !message?._id) return;
      useChatStore.getState().updateMessageInStore(conversationId, message._id, message);
    };

    const handleDeletedMessage = ({ messageId, conversationId, forEveryone = true }) => {
      if (!conversationId || !messageId) return;
      useChatStore.getState().removeMessageFromStore(conversationId, messageId, forEveryone);
    };

    const handleReactedMessage = ({ messageId, conversationId, reactions }) => {
      if (!conversationId || !messageId) return;
      useChatStore.getState().updateMessageInStore(conversationId, messageId, { reactions });
    };

    const handleMessageStatus = ({ conversationId, messageIds, messageId, status }) => {
      if (!conversationId) return;
      useChatStore
        .getState()
        .updateMessageStatus(conversationId, messageIds || messageId, status);
    };

    const handleTypingUpdate = ({ conversationId, user, isTyping }) => {
      if (!conversationId || !user) return;
      const meId = String(currentUser?._id || currentUser?.id || '');
      const typingId = String(user?._id || user?.id || user);
      if (typingId === meId) return;
      useChatStore.getState().setTypingUser(conversationId, user, isTyping);
    };

    const handleNewNotification = (notification) => {
      if (!notification) return;
      useNotificationStore.getState().addNotification(notification);
      if (notification.title || notification.message) {
        toast(notification.title || notification.message, {
          icon: '🦊',
          style: {
            background: '#1E293B',
            color: '#F8FAFC',
            border: '1px solid #2A374C',
          },
        });
      }
    };

    instance.on(SOCKET_EVENTS.CONNECT, handleConnect);
    instance.on(SOCKET_EVENTS.DISCONNECT, handleDisconnect);
    instance.on(SOCKET_EVENTS.PRESENCE_LIST, handlePresenceList);
    instance.on(SOCKET_EVENTS.USER_ONLINE, handleUserOnline);
    instance.on(SOCKET_EVENTS.USER_OFFLINE, handleUserOffline);
    instance.on(SOCKET_EVENTS.MESSAGE_NEW, handleNewMessage);
    instance.on(SOCKET_EVENTS.MESSAGE_UPDATED, handleUpdatedMessage);
    instance.on(SOCKET_EVENTS.MESSAGE_DELETED, handleDeletedMessage);
    instance.on(SOCKET_EVENTS.MESSAGE_REACTED, handleReactedMessage);
    instance.on(SOCKET_EVENTS.MESSAGE_STATUS, handleMessageStatus);
    instance.on(SOCKET_EVENTS.TYPING_UPDATE, handleTypingUpdate);
    instance.on(SOCKET_EVENTS.NOTIFICATION_NEW, handleNewNotification);

    if (instance.connected) {
      setIsConnected(true);
    }

    return () => {
      instance.off(SOCKET_EVENTS.CONNECT, handleConnect);
      instance.off(SOCKET_EVENTS.DISCONNECT, handleDisconnect);
      instance.off(SOCKET_EVENTS.PRESENCE_LIST, handlePresenceList);
      instance.off(SOCKET_EVENTS.USER_ONLINE, handleUserOnline);
      instance.off(SOCKET_EVENTS.USER_OFFLINE, handleUserOffline);
      instance.off(SOCKET_EVENTS.MESSAGE_NEW, handleNewMessage);
      instance.off(SOCKET_EVENTS.MESSAGE_UPDATED, handleUpdatedMessage);
      instance.off(SOCKET_EVENTS.MESSAGE_DELETED, handleDeletedMessage);
      instance.off(SOCKET_EVENTS.MESSAGE_REACTED, handleReactedMessage);
      instance.off(SOCKET_EVENTS.MESSAGE_STATUS, handleMessageStatus);
      instance.off(SOCKET_EVENTS.TYPING_UPDATE, handleTypingUpdate);
      instance.off(SOCKET_EVENTS.NOTIFICATION_NEW, handleNewNotification);
    };
  }, [isAuthenticated, currentUser?._id, currentUser?.id]);

  // Keep socket auth synchronized if token refreshes
  useEffect(() => {
    const handleStorageChange = (event) => {
      if (event.key === STORAGE_KEYS.ACCESS_TOKEN && !event.newValue) {
        socketService.disconnect();
        setSocket(null);
        setIsConnected(false);
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>{children}</SocketContext.Provider>
  );
}

export function useSocketContext() {
  return useContext(SocketContext);
}
