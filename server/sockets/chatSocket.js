const Conversation = require('../models/Conversation');
const Message = require('../models/Message');

async function verifyConversationMember(conversationId, userId) {
  if (!conversationId || !userId) return null;
  return Conversation.findOne({
    _id: conversationId,
    participants: userId,
  }).select('_id participants');
}

function registerChatHandlers(io, socket) {
  const userId = String(socket.user._id);

  socket.on('chat:join', async ({ conversationId } = {}, ack) => {
    try {
      const conv = await verifyConversationMember(conversationId, userId);
      if (!conv) {
        ack?.({ ok: false, error: 'Unauthorized or missing conversation.' });
        return;
      }
      socket.join(`conversation:${conversationId}`);
      ack?.({ ok: true });
    } catch (err) {
      ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('chat:leave', ({ conversationId } = {}) => {
    if (conversationId) {
      socket.leave(`conversation:${conversationId}`);
    }
  });

  socket.on('message:send', async (payload = {}, ack) => {
    try {
      const { conversationId, message, content, attachments = [], replyTo = null } = payload;
      const conv = await verifyConversationMember(conversationId, userId);
      if (!conv) {
        ack?.({ ok: false, error: 'Unauthorized conversation access.' });
        return;
      }

      // If client already saved via REST and emitted message object, broadcast only
      if (message?._id) {
        socket.to(`conversation:${conversationId}`).emit('message:new', { message });
        ack?.({ ok: true, message });
        return;
      }

      if (!content?.trim() && (!attachments || attachments.length === 0)) {
        ack?.({ ok: false, error: 'Message content or attachment required.' });
        return;
      }

      const created = await Message.create({
        conversationId,
        sender: socket.user._id,
        content: content?.trim() || '',
        attachments,
        replyTo,
        readBy: [socket.user._id],
      });

      conv.lastMessage = created._id;
      await conv.save();

      const populated = await Message.findById(created._id).populate(
        'sender',
        'name username avatar'
      );

      io.to(`conversation:${conversationId}`).emit('message:new', { message: populated });
      ack?.({ ok: true, message: populated });
    } catch (err) {
      ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('message:edit', async ({ conversationId, messageId, content } = {}, ack) => {
    try {
      const conv = await verifyConversationMember(conversationId, userId);
      if (!conv) return ack?.({ ok: false, error: 'Forbidden' });
      socket.to(`conversation:${conversationId}`).emit('message:updated', {
        conversationId,
        _id: messageId,
        content,
        isEdited: true,
      });
      return ack?.({ ok: true });
    } catch (err) {
      return ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('message:delete', async ({ conversationId, messageId } = {}, ack) => {
    try {
      const conv = await verifyConversationMember(conversationId, userId);
      if (!conv) return ack?.({ ok: false, error: 'Forbidden' });
      socket.to(`conversation:${conversationId}`).emit('message:deleted', {
        conversationId,
        messageId,
        forEveryone: true,
      });
      return ack?.({ ok: true });
    } catch (err) {
      return ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('message:react', async ({ conversationId, messageId } = {}, ack) => {
    try {
      const conv = await verifyConversationMember(conversationId, userId);
      if (!conv) return ack?.({ ok: false, error: 'Forbidden' });
      const msg = await Message.findById(messageId).select('reactions');
      if (msg) {
        io.to(`conversation:${conversationId}`).emit('message:reacted', {
          conversationId,
          messageId,
          reactions: msg.reactions,
        });
      }
      return ack?.({ ok: true });
    } catch (err) {
      return ack?.({ ok: false, error: err.message });
    }
  });

  socket.on('message:delivered', async ({ conversationId, messageId } = {}) => {
    if (!conversationId || !messageId) return;
    const conv = await verifyConversationMember(conversationId, userId);
    if (!conv) return;

    await Message.updateOne(
      { _id: messageId, sender: { $ne: socket.user._id } },
      { $addToSet: { deliveredTo: socket.user._id } }
    );

    io.to(`conversation:${conversationId}`).emit('message:status', {
      conversationId,
      messageId,
      status: 'delivered',
    });
  });

  socket.on('message:read', async ({ conversationId } = {}) => {
    if (!conversationId) return;
    const conv = await verifyConversationMember(conversationId, userId);
    if (!conv) return;

    const unread = await Message.find({
      conversationId,
      sender: { $ne: socket.user._id },
      readBy: { $ne: socket.user._id },
    }).select('_id');

    if (unread.length === 0) return;

    const messageIds = unread.map((m) => String(m._id));
    await Message.updateMany(
      { _id: { $in: messageIds } },
      { $addToSet: { readBy: socket.user._id, deliveredTo: socket.user._id } }
    );

    io.to(`conversation:${conversationId}`).emit('message:status', {
      conversationId,
      messageIds,
      status: 'read',
    });
  });

  socket.on('typing:start', async ({ conversationId } = {}) => {
    if (!conversationId) return;
    const conv = await verifyConversationMember(conversationId, userId);
    if (!conv) return;
    socket.to(`conversation:${conversationId}`).emit('typing:update', {
      conversationId,
      user: {
        _id: socket.user._id,
        name: socket.user.name,
        username: socket.user.username,
      },
      isTyping: true,
    });
  });

  socket.on('typing:stop', async ({ conversationId } = {}) => {
    if (!conversationId) return;
    const conv = await verifyConversationMember(conversationId, userId);
    if (!conv) return;
    socket.to(`conversation:${conversationId}`).emit('typing:update', {
      conversationId,
      user: {
        _id: socket.user._id,
        name: socket.user.name,
        username: socket.user.username,
      },
      isTyping: false,
    });
  });
}

module.exports = registerChatHandlers;
