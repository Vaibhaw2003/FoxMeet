const { z } = require('zod');

const createCallSchema = z.object({
  receiverId: z.string().trim().min(1, 'receiverId is required'),
  callType: z.enum(['audio', 'video']).optional(),
  type: z.enum(['audio', 'video']).optional(),
  conversationId: z.string().trim().optional().nullable(),
});

const updateCallSchema = z.object({
  status: z
    .enum(['initiated', 'ringing', 'accepted', 'completed', 'missed', 'rejected', 'cancelled', 'failed'])
    .optional(),
  duration: z.number().min(0).optional(),
  endedAt: z.string().optional(),
});

module.exports = {
  createCallSchema,
  updateCallSchema,
};
