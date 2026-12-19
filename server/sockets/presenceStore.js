/**
 * Tracks live socket connections per user, active 1:1 calls, and active mesh meeting rooms.
 */
class PresenceStore {
  constructor() {
    // Map<userId, Set<socketId>>
    this.userSockets = new Map();
    // Map<callId, { callId, callerId, receiverId, status, timeoutId }>
    this.activeCalls = new Map();
    // Map<meetingCode, Map<userId, { userId, user, socketId, audioMuted, videoOff, screenSharing, handRaised }>>
    this.meetingRooms = new Map();
  }

  addUserSocket(userId, socketId) {
    const id = String(userId);
    if (!this.userSockets.has(id)) {
      this.userSockets.set(id, new Set());
    }
    const set = this.userSockets.get(id);
    const wasOffline = set.size === 0;
    set.add(socketId);
    return wasOffline;
  }

  removeUserSocket(userId, socketId) {
    const id = String(userId);
    const set = this.userSockets.get(id);
    if (!set) return false;
    set.delete(socketId);
    if (set.size === 0) {
      this.userSockets.delete(id);
      return true; // Now completely offline
    }
    return false;
  }

  isUserOnline(userId) {
    const set = this.userSockets.get(String(userId));
    return Boolean(set && set.size > 0);
  }

  getOnlineUserIds() {
    return Array.from(this.userSockets.keys());
  }

  isUserInActiveCall(userId) {
    const id = String(userId);
    for (const call of this.activeCalls.values()) {
      if (call.callerId === id || call.receiverId === id) {
        return true;
      }
    }
    return false;
  }

  getUserActiveCalls(userId) {
    const id = String(userId);
    const result = [];
    for (const call of this.activeCalls.values()) {
      if (call.callerId === id || call.receiverId === id) {
        result.push(call);
      }
    }
    return result;
  }

  addMeetingParticipant(meetingCode, participant) {
    if (!this.meetingRooms.has(meetingCode)) {
      this.meetingRooms.set(meetingCode, new Map());
    }
    const room = this.meetingRooms.get(meetingCode);
    room.set(String(participant.userId), participant);
    return Array.from(room.values());
  }

  updateMeetingParticipant(meetingCode, userId, updates) {
    const room = this.meetingRooms.get(meetingCode);
    if (!room) return null;
    const current = room.get(String(userId));
    if (!current) return null;
    const next = { ...current, ...updates };
    room.set(String(userId), next);
    return next;
  }

  removeMeetingParticipant(meetingCode, userId) {
    const room = this.meetingRooms.get(meetingCode);
    if (!room) return false;
    const existed = room.delete(String(userId));
    if (room.size === 0) {
      this.meetingRooms.delete(meetingCode);
    }
    return existed;
  }

  getMeetingParticipants(meetingCode) {
    const room = this.meetingRooms.get(meetingCode);
    return room ? Array.from(room.values()) : [];
  }

  findMeetingsForSocket(socketId) {
    const joined = [];
    for (const [meetingCode, room] of this.meetingRooms.entries()) {
      for (const [userId, participant] of room.entries()) {
        if (participant.socketId === socketId) {
          joined.push({ meetingCode, userId, participant });
        }
      }
    }
    return joined;
  }
}

module.exports = new PresenceStore();
