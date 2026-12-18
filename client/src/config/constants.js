export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'foxmeet_access_token',
  REFRESH_TOKEN: 'foxmeet_refresh_token',
  USER: 'foxmeet_user',
  THEME: 'foxmeet_theme',
  PREFERENCES: 'foxmeet_preferences',
};

export const SOCKET_EVENTS = {
  // Connection & Presence
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',
  CONNECT_ERROR: 'connect_error',
  USER_ONLINE: 'user:online',
  USER_OFFLINE: 'user:offline',
  PRESENCE_LIST: 'presence:list',
  PRESENCE_UPDATE: 'presence:update',

  // Chat & Messaging
  CHAT_JOIN: 'chat:join',
  CHAT_LEAVE: 'chat:leave',
  MESSAGE_SEND: 'message:send',
  MESSAGE_NEW: 'message:new',
  MESSAGE_EDIT: 'message:edit',
  MESSAGE_UPDATED: 'message:updated',
  MESSAGE_DELETE: 'message:delete',
  MESSAGE_DELETED: 'message:deleted',
  MESSAGE_REACT: 'message:react',
  MESSAGE_REACTED: 'message:reacted',
  MESSAGE_DELIVERED: 'message:delivered',
  MESSAGE_READ: 'message:read',
  MESSAGE_STATUS: 'message:status',
  TYPING_START: 'typing:start',
  TYPING_STOP: 'typing:stop',
  TYPING_UPDATE: 'typing:update',

  // 1:1 WebRTC Call Signaling
  CALL_INITIATE: 'call:initiate',
  CALL_INCOMING: 'call:incoming',
  CALL_RINGING: 'call:ringing',
  CALL_ACCEPT: 'call:accept',
  CALL_ACCEPTED: 'call:accepted',
  CALL_REJECT: 'call:reject',
  CALL_REJECTED: 'call:rejected',
  CALL_CANCEL: 'call:cancel',
  CALL_CANCELLED: 'call:cancelled',
  CALL_END: 'call:end',
  CALL_ENDED: 'call:ended',
  CALL_BUSY: 'call:busy',
  CALL_OFFER: 'call:offer',
  CALL_ANSWER: 'call:answer',
  CALL_ICE_CANDIDATE: 'call:ice-candidate',
  CALL_TOGGLE_MEDIA: 'call:toggle-media',
  CALL_MEDIA_STATE: 'call:media-state',

  // Group Mesh Meeting Signaling
  MEETING_JOIN: 'meeting:join',
  MEETING_LEAVE: 'meeting:leave',
  MEETING_PARTICIPANTS: 'meeting:participants',
  MEETING_USER_JOINED: 'meeting:user-joined',
  MEETING_USER_LEFT: 'meeting:user-left',
  MEETING_OFFER: 'meeting:offer',
  MEETING_ANSWER: 'meeting:answer',
  MEETING_ICE_CANDIDATE: 'meeting:ice-candidate',
  MEETING_MEDIA_STATE: 'meeting:media-state',
  MEETING_SCREEN_SHARE: 'meeting:screen-share',
  MEETING_RAISE_HAND: 'meeting:raise-hand',
  MEETING_REACTION: 'meeting:reaction',
  MEETING_CHAT_SEND: 'meeting:chat-send',
  MEETING_CHAT_MESSAGE: 'meeting:chat-message',
  MEETING_HOST_MUTE_ALL: 'meeting:host-mute-all',
  MEETING_HOST_MUTE_USER: 'meeting:host-mute-user',
  MEETING_HOST_REMOVE_USER: 'meeting:host-remove-user',
  MEETING_ENDED: 'meeting:ended',

  // Notifications
  NOTIFICATION_NEW: 'notification:new',
};

export const QUICK_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

export const EMOJI_GROUPS = [
  {
    label: 'Smileys',
    emojis: ['😀', '😄', '😁', '😂', '🤣', '😊', '😍', '🥰', '😎', '🤔', '😴', '🥳', '🤯', '😭', '😤', '🙌'],
  },
  {
    label: 'Gestures',
    emojis: ['👍', '👎', '👏', '🙏', '🤝', '✌️', '🤞', '💪', '👋', '🫡', '🫶', '✋'],
  },
  {
    label: 'Symbols',
    emojis: ['🦊', '🔥', '✨', '🎉', '❤️', '🧡', '💯', '⚡', '🚀', '✅', '❌', '📌'],
  },
];

export const MEETING_REACTIONS = ['👏', '🔥', '❤️', '😂', '🎉', '👍'];

export const CALL_STATUS = {
  IDLE: 'idle',
  OUTGOING: 'outgoing',
  INCOMING: 'incoming',
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  RECONNECTING: 'reconnecting',
  ENDED: 'ended',
};
