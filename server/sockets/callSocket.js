const mongoose = require('mongoose');
const Call = require('../models/Call');
const User = require('../models/User');
const presenceStore = require('./presenceStore');
const { createNotification } = require('../services/notificationService');

const RING_TIMEOUT_MS = 45000;

async function markCallEndedInDb(callId, status, duration = 0) {
  if (!callId || !mongoose.Types.ObjectId.isValid(callId)) return;
  const updates = {
    status,
    endedAt: new Date(),
  };
  if (typeof duration === 'number' && duration > 0) {
    updates.duration = duration;
  }
  await Call.findByIdAndUpdate(callId, updates).catch(() => {});
}

function clearCallTimer(callId) {
  const active = presenceStore.activeCalls.get(String(callId));
  if (active?.timeoutId) {
    clearTimeout(active.timeoutId);
  }
  presenceStore.activeCalls.delete(String(callId));
}

function registerCallHandlers(io, socket) {
  const myId = String(socket.user._id);

  socket.on('call:initiate', async (payload = {}, ack) => {
    try {
      const { callId: providedCallId, targetUserId, callType = 'video', conversationId, offer } = payload;
      const peerId = String(targetUserId || '');

      if (!peerId || peerId === myId) {
        return ack?.({ ok: false, error: 'Invalid call recipient.' });
      }

      const targetUser = await User.findById(peerId).select('blockedUsers isSuspended settings');
      if (!targetUser || targetUser.isSuspended) {
        return ack?.({ ok: false, error: 'Recipient not found.' });
      }

      if (targetUser.blockedUsers.some((id) => String(id) === myId)) {
        return ack?.({ ok: false, error: 'You cannot call this user.' });
      }

      if (presenceStore.isUserInActiveCall(peerId)) {
        socket.emit('call:busy', { callId: providedCallId, targetUserId: peerId });
        return ack?.({ ok: false, error: 'User is busy on another call.' });
      }

      let dbCallId = providedCallId;
      if (!dbCallId || !mongoose.Types.ObjectId.isValid(dbCallId)) {
        const created = await Call.create({
          caller: socket.user._id,
          receiver: peerId,
          participants: [socket.user._id, peerId],
          callType,
          status: 'ringing',
          conversationId: conversationId || null,
          startedAt: new Date(),
        });
        dbCallId = String(created._id);
      } else {
        await Call.findByIdAndUpdate(dbCallId, { status: 'ringing' }).catch(() => {});
      }

      // Ring timeout -> mark missed if unanswered
      const timeoutId = setTimeout(async () => {
        const active = presenceStore.activeCalls.get(dbCallId);
        if (!active || active.status !== 'ringing') return;

        presenceStore.activeCalls.delete(dbCallId);
        await markCallEndedInDb(dbCallId, 'missed', 0);

        io.to(`user:${myId}`).emit('call:missed', { callId: dbCallId, targetUserId: peerId });
        io.to(`user:${peerId}`).emit('call:missed', { callId: dbCallId, callerId: myId });
        io.to(`user:${myId}`).emit('call:rejected', {
          callId: dbCallId,
          reason: 'No answer',
        });
        io.to(`user:${peerId}`).emit('call:cancelled', { callId: dbCallId });

        await createNotification({
          userId: peerId,
          type: 'call_missed',
          title: 'Missed Call',
          message: `You missed a ${callType} call from ${socket.user.name}.`,
          data: { callId: dbCallId, callerId: myId },
        });
      }, RING_TIMEOUT_MS);

      presenceStore.activeCalls.set(dbCallId, {
        callId: dbCallId,
        callerId: myId,
        receiverId: peerId,
        status: 'ringing',
        timeoutId,
      });

      socket.emit('call:ringing', { callId: dbCallId });

      io.to(`user:${peerId}`).emit('call:incoming', {
        callId: dbCallId,
        callType,
        conversationId,
        offer: offer || null,
        caller: {
          _id: socket.user._id,
          name: socket.user.name,
          fullName: socket.user.name,
          username: socket.user.username,
          avatar: socket.user.avatar,
        },
      });

      await createNotification({
        userId: peerId,
        type: 'call_incoming',
        title: `Incoming ${callType} call`,
        message: `${socket.user.name} is calling you on FoxMeet.`,
        data: { callId: dbCallId, callerId: myId },
      });

      return ack?.({ ok: true, callId: dbCallId });
    } catch (err) {
      return ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('call:accept', async ({ callId, targetUserId } = {}, ack) => {
    const id = String(callId || '');
    const active = presenceStore.activeCalls.get(id);
    if (active) {
      if (active.timeoutId) clearTimeout(active.timeoutId);
      active.status = 'accepted';
    }

    if (id && mongoose.Types.ObjectId.isValid(id)) {
      await Call.findByIdAndUpdate(id, {
        status: 'accepted',
        answeredAt: new Date(),
      }).catch(() => {});
    }

    const peerId = String(targetUserId || active?.callerId || '');
    if (peerId) {
      io.to(`user:${peerId}`).emit('call:accepted', { callId: id, acceptedBy: myId });
    }
    ack?.({ ok: true });
  });

  socket.on('call:reject', async ({ callId, targetUserId, reason } = {}, ack) => {
    const id = String(callId || '');
    const active = presenceStore.activeCalls.get(id);
    clearCallTimer(id);
    await markCallEndedInDb(id, 'rejected', 0);

    const peerId = String(targetUserId || active?.callerId || '');
    if (peerId) {
      io.to(`user:${peerId}`).emit('call:rejected', {
        callId: id,
        reason: reason || 'Call declined',
      });
    }
    ack?.({ ok: true });
  });

  socket.on('call:cancel', async ({ callId, targetUserId } = {}, ack) => {
    const id = String(callId || '');
    const active = presenceStore.activeCalls.get(id);
    clearCallTimer(id);
    await markCallEndedInDb(id, 'cancelled', 0);

    const peerId = String(targetUserId || active?.receiverId || '');
    if (peerId) {
      io.to(`user:${peerId}`).emit('call:cancelled', { callId: id });
      io.to(`user:${peerId}`).emit('call:missed', { callId: id, callerId: myId });
    }
    ack?.({ ok: true });
  });

  socket.on('call:end', async ({ callId, targetUserId, duration = 0 } = {}, ack) => {
    const id = String(callId || '');
    const active = presenceStore.activeCalls.get(id);
    clearCallTimer(id);
    await markCallEndedInDb(id, 'completed', duration);

    const peerId = String(
      targetUserId || (active?.callerId === myId ? active?.receiverId : active?.callerId) || ''
    );
    if (peerId) {
      io.to(`user:${peerId}`).emit('call:ended', { callId: id, endedBy: myId });
    }
    ack?.({ ok: true });
  });

  // WebRTC 1:1 SDP & ICE signaling (supports both webrtc:* and call:* event names)
  const forwardOffer = ({ callId, targetUserId, offer } = {}, ack) => {
    if (!targetUserId || !offer) return ack?.({ ok: false, error: 'Missing offer or recipient.' });
    io.to(`user:${String(targetUserId)}`).emit('call:offer', {
      callId,
      fromUserId: myId,
      offer,
    });
    io.to(`user:${String(targetUserId)}`).emit('webrtc:offer', {
      callId,
      fromUserId: myId,
      offer,
    });
    return ack?.({ ok: true });
  };

  const forwardAnswer = ({ callId, targetUserId, answer } = {}, ack) => {
    if (!targetUserId || !answer) return ack?.({ ok: false, error: 'Missing answer or recipient.' });
    io.to(`user:${String(targetUserId)}`).emit('call:answer', {
      callId,
      fromUserId: myId,
      answer,
    });
    io.to(`user:${String(targetUserId)}`).emit('webrtc:answer', {
      callId,
      fromUserId: myId,
      answer,
    });
    return ack?.({ ok: true });
  };

  const forwardIceCandidate = ({ callId, targetUserId, candidate } = {}, ack) => {
    if (!targetUserId || !candidate) return ack?.({ ok: false, error: 'Missing ICE candidate.' });
    io.to(`user:${String(targetUserId)}`).emit('call:ice-candidate', {
      callId,
      fromUserId: myId,
      candidate,
    });
    io.to(`user:${String(targetUserId)}`).emit('webrtc:ice-candidate', {
      callId,
      fromUserId: myId,
      candidate,
    });
    return ack?.({ ok: true });
  };

  socket.on('call:offer', forwardOffer);
  socket.on('webrtc:offer', (payload, ack) => {
    if (!payload?.meetingCode) forwardOffer(payload, ack);
  });

  socket.on('call:answer', forwardAnswer);
  socket.on('webrtc:answer', (payload, ack) => {
    if (!payload?.meetingCode) forwardAnswer(payload, ack);
  });

  socket.on('call:ice-candidate', forwardIceCandidate);
  socket.on('webrtc:ice-candidate', (payload, ack) => {
    if (!payload?.meetingCode) forwardIceCandidate(payload, ack);
  });

  socket.on('call:toggle-media', ({ callId, targetUserId, audioMuted, videoOff } = {}) => {
    if (!targetUserId) return;
    io.to(`user:${String(targetUserId)}`).emit('call:media-state', {
      callId,
      userId: myId,
      audioMuted,
      videoOff,
    });
  });
}

async function cleanupAbandonedCallsForUser(io, userId) {
  const activeList = presenceStore.getUserActiveCalls(userId);
  for (const call of activeList) {
    clearCallTimer(call.callId);
    const nextStatus = call.status === 'accepted' ? 'completed' : 'missed';
    await markCallEndedInDb(call.callId, nextStatus, 0);
    const peerId = call.callerId === String(userId) ? call.receiverId : call.callerId;
    io.to(`user:${peerId}`).emit('call:ended', {
      callId: call.callId,
      reason: 'Peer disconnected',
    });
  }
}

module.exports = {
  registerCallHandlers,
  cleanupAbandonedCallsForUser,
};
