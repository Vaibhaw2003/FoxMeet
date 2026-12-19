const Meeting = require('../models/Meeting');
const presenceStore = require('./presenceStore');

async function verifyMeetingAccess(meetingCode, userId) {
  if (!meetingCode) return null;
  const meeting = await Meeting.findOne({ meetingId: meetingCode });
  if (!meeting || !meeting.isActive || meeting.status === 'ended') return null;
  if (meeting.removedUsers.some((id) => String(id) === String(userId))) return null;
  return meeting;
}

function registerMeetingHandlers(io, socket) {
  const myId = String(socket.user._id);

  socket.on('meeting:create', async ({ title, type = 'instant' } = {}, ack) => {
    try {
      const code = `fox-${Math.random().toString(36).slice(2, 6)}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      const meeting = await Meeting.create({
        meetingId: code,
        host: socket.user._id,
        title: title || 'FoxMeet Room',
        type,
        participants: [{ user: socket.user._id, role: 'host' }],
      });
      ack?.({ ok: true, meeting });
    } catch (err) {
      ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('meeting:join', async ({ meetingCode, audioMuted = false, videoOff = false } = {}, ack) => {
    try {
      const meeting = await verifyMeetingAccess(meetingCode, myId);
      if (!meeting) {
        return ack?.({ ok: false, error: 'Meeting is unavailable or access denied.' });
      }

      const roomName = `meeting:${meetingCode}`;
      socket.join(roomName);

      const participant = {
        userId: myId,
        socketId: socket.id,
        audioMuted: Boolean(audioMuted),
        videoOff: Boolean(videoOff),
        screenSharing: false,
        handRaised: false,
        user: {
          _id: socket.user._id,
          name: socket.user.name,
          fullName: socket.user.name,
          username: socket.user.username,
          avatar: socket.user.avatar,
        },
      };

      const existingParticipants = presenceStore
        .getMeetingParticipants(meetingCode)
        .filter((p) => p.userId !== myId);

      presenceStore.addMeetingParticipant(meetingCode, participant);

      // Send existing peers to the joining user so they initiate mesh offers
      socket.emit('meeting:participants', {
        meetingCode,
        participants: existingParticipants,
      });

      // Notify existing peers (supporting both event aliases)
      socket.to(roomName).emit('meeting:user-joined', { meetingCode, participant });
      socket.to(roomName).emit('meeting:participant-joined', { meetingCode, participant });

      return ack?.({ ok: true, participants: existingParticipants });
    } catch (err) {
      return ack?.({ ok: false, error: err.message });
    }
  });

  const handleLeave = (meetingCode) => {
    if (!meetingCode) return;
    const roomName = `meeting:${meetingCode}`;
    const removed = presenceStore.removeMeetingParticipant(meetingCode, myId);
    socket.leave(roomName);

    if (removed) {
      socket.to(roomName).emit('meeting:user-left', {
        meetingCode,
        userId: myId,
        fullName: socket.user.name,
      });
      socket.to(roomName).emit('meeting:participant-left', {
        meetingCode,
        userId: myId,
        fullName: socket.user.name,
      });
    }
  };

  socket.on('meeting:leave', ({ meetingCode } = {}, ack) => {
    handleLeave(meetingCode);
    ack?.({ ok: true });
  });

  // Mesh WebRTC signaling inside meeting room
  const relayOffer = ({ meetingCode, targetUserId, offer } = {}) => {
    if (!meetingCode || !targetUserId || !offer) return;
    const payload = {
      meetingCode,
      fromUserId: myId,
      offer,
      sender: {
        _id: socket.user._id,
        name: socket.user.name,
        fullName: socket.user.name,
        username: socket.user.username,
        avatar: socket.user.avatar,
      },
    };
    io.to(`user:${String(targetUserId)}`).emit('meeting:offer', payload);
    io.to(`user:${String(targetUserId)}`).emit('webrtc:offer', payload);
  };

  const relayAnswer = ({ meetingCode, targetUserId, answer } = {}) => {
    if (!meetingCode || !targetUserId || !answer) return;
    const payload = { meetingCode, fromUserId: myId, answer };
    io.to(`user:${String(targetUserId)}`).emit('meeting:answer', payload);
    io.to(`user:${String(targetUserId)}`).emit('webrtc:answer', payload);
  };

  const relayIce = ({ meetingCode, targetUserId, candidate } = {}) => {
    if (!meetingCode || !targetUserId || !candidate) return;
    const payload = { meetingCode, fromUserId: myId, candidate };
    io.to(`user:${String(targetUserId)}`).emit('meeting:ice-candidate', payload);
    io.to(`user:${String(targetUserId)}`).emit('webrtc:ice-candidate', payload);
  };

  socket.on('meeting:offer', relayOffer);
  socket.on('webrtc:offer', (p) => {
    if (p?.meetingCode) relayOffer(p);
  });

  socket.on('meeting:answer', relayAnswer);
  socket.on('webrtc:answer', (p) => {
    if (p?.meetingCode) relayAnswer(p);
  });

  socket.on('meeting:ice-candidate', relayIce);
  socket.on('webrtc:ice-candidate', (p) => {
    if (p?.meetingCode) relayIce(p);
  });

  socket.on('meeting:media-state', ({ meetingCode, audioMuted, videoOff, screenSharing } = {}) => {
    if (!meetingCode) return;
    presenceStore.updateMeetingParticipant(meetingCode, myId, {
      ...(typeof audioMuted === 'boolean' ? { audioMuted } : {}),
      ...(typeof videoOff === 'boolean' ? { videoOff } : {}),
      ...(typeof screenSharing === 'boolean' ? { screenSharing } : {}),
    });
    socket.to(`meeting:${meetingCode}`).emit('meeting:media-state', {
      meetingCode,
      userId: myId,
      audioMuted,
      videoOff,
      screenSharing,
    });
  });

  socket.on('meeting:screen-share-start', ({ meetingCode } = {}) => {
    if (!meetingCode) return;
    presenceStore.updateMeetingParticipant(meetingCode, myId, { screenSharing: true });
    socket.to(`meeting:${meetingCode}`).emit('meeting:media-state', {
      meetingCode,
      userId: myId,
      screenSharing: true,
    });
    socket.to(`meeting:${meetingCode}`).emit('meeting:screen-share-start', {
      meetingCode,
      userId: myId,
    });
  });

  socket.on('meeting:screen-share-stop', ({ meetingCode } = {}) => {
    if (!meetingCode) return;
    presenceStore.updateMeetingParticipant(meetingCode, myId, { screenSharing: false });
    socket.to(`meeting:${meetingCode}`).emit('meeting:media-state', {
      meetingCode,
      userId: myId,
      screenSharing: false,
    });
    socket.to(`meeting:${meetingCode}`).emit('meeting:screen-share-stop', {
      meetingCode,
      userId: myId,
    });
  });

  socket.on('meeting:raise-hand', ({ meetingCode, handRaised } = {}) => {
    if (!meetingCode) return;
    presenceStore.updateMeetingParticipant(meetingCode, myId, { handRaised: Boolean(handRaised) });
    io.to(`meeting:${meetingCode}`).emit('meeting:raise-hand', {
      meetingCode,
      userId: myId,
      handRaised: Boolean(handRaised),
    });
  });

  socket.on('meeting:reaction', ({ meetingCode, emoji } = {}) => {
    if (!meetingCode || !emoji) return;
    io.to(`meeting:${meetingCode}`).emit('meeting:reaction', {
      meetingCode,
      userId: myId,
      name: socket.user.name,
      emoji,
    });
  });

  socket.on('meeting:chat-send', ({ meetingCode, content } = {}) => {
    if (!meetingCode || !content?.trim()) return;
    io.to(`meeting:${meetingCode}`).emit('meeting:chat-message', {
      _id: `${Date.now()}_${myId}`,
      meetingCode,
      content: content.trim(),
      createdAt: new Date().toISOString(),
      senderId: myId,
      senderName: socket.user.name,
      sender: {
        _id: socket.user._id,
        name: socket.user.name,
        fullName: socket.user.name,
        avatar: socket.user.avatar,
      },
    });
  });

  // Host moderation controls
  socket.on('meeting:host-mute-all', async ({ meetingCode } = {}, ack) => {
    const meeting = await Meeting.findOne({ meetingId: meetingCode });
    if (!meeting || String(meeting.host) !== myId) {
      return ack?.({ ok: false, error: 'Host authorization required.' });
    }
    socket.to(`meeting:${meetingCode}`).emit('meeting:host-mute-all', { meetingCode });
    return ack?.({ ok: true });
  });

  socket.on('meeting:host-mute-user', async ({ meetingCode, targetUserId } = {}, ack) => {
    const meeting = await Meeting.findOne({ meetingId: meetingCode });
    if (!meeting || String(meeting.host) !== myId) {
      return ack?.({ ok: false, error: 'Host authorization required.' });
    }
    io.to(`meeting:${meetingCode}`).emit('meeting:host-mute-user', {
      meetingCode,
      targetUserId,
    });
    return ack?.({ ok: true });
  });

  socket.on('meeting:host-remove-user', async ({ meetingCode, targetUserId } = {}, ack) => {
    const meeting = await Meeting.findOne({ meetingId: meetingCode });
    if (!meeting || String(meeting.host) !== myId) {
      return ack?.({ ok: false, error: 'Host authorization required.' });
    }
    if (!meeting.removedUsers.some((id) => String(id) === String(targetUserId))) {
      meeting.removedUsers.push(targetUserId);
      await meeting.save();
    }
    presenceStore.removeMeetingParticipant(meetingCode, targetUserId);
    io.to(`meeting:${meetingCode}`).emit('meeting:host-remove-user', {
      meetingCode,
      targetUserId,
    });
    io.to(`meeting:${meetingCode}`).emit('meeting:user-left', {
      meetingCode,
      userId: String(targetUserId),
    });
    return ack?.({ ok: true });
  });
}

function cleanupSocketMeetings(io, socket) {
  const joined = presenceStore.findMeetingsForSocket(socket.id);
  for (const { meetingCode, userId } of joined) {
    presenceStore.removeMeetingParticipant(meetingCode, userId);
    io.to(`meeting:${meetingCode}`).emit('meeting:user-left', {
      meetingCode,
      userId,
      fullName: socket.user?.name,
    });
    io.to(`meeting:${meetingCode}`).emit('meeting:participant-left', {
      meetingCode,
      userId,
      fullName: socket.user?.name,
    });
  }
}

module.exports = {
  registerMeetingHandlers,
  cleanupSocketMeetings,
};
