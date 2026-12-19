const { z } = require('zod');

const createDirectSchema = z.object({
  participantId: z.string().trim().min(1, 'participantId is required'),
});

const createGroupSchema = z
  .object({
    groupName: z.string().trim().min(2).max(100).optional(),
    name: z.string().trim().min(2).max(100).optional(),
    participantIds: z.array(z.string().trim().min(1)).min(1, 'Select at least 1 participant'),
  })
  .refine((data) => Boolean(data.groupName || data.name), {
    message: 'Group name is required',
    path: ['groupName'],
  });

const updateGroupSchema = z.object({
  groupName: z.string().trim().min(2).max(100).optional(),
  name: z.string().trim().min(2).max(100).optional(),
  groupAvatar: z.string().trim().optional(),
});

const addParticipantsSchema = z.object({
  participantIds: z.array(z.string().trim().min(1)).min(1),
});

const sendMessageSchema = z
  .object({
    content: z.string().trim().max(5000).optional().default(''),
    messageType: z.enum(['text', 'image', 'document', 'system']).optional(),
    attachments: z
      .array(
        z.object({
          url: z.string().min(1),
          name: z.string().optional(),
          size: z.number().optional(),
          mimeType: z.string().optional(),
          type: z.enum(['image', 'document', 'audio', 'video']).optional(),
          publicId: z.string().optional(),
        })
      )
      .optional()
      .default([]),
    replyTo: z.string().trim().optional().nullable(),
  })
  .refine((data) => Boolean(data.content?.trim() || (data.attachments && data.attachments.length > 0)), {
    message: 'Message content or attachment is required',
  });

const editMessageSchema = z.object({
  content: z.string().trim().min(1, 'Edited message cannot be empty').max(5000),
});

const reactMessageSchema = z.object({
  emoji: z.string().trim().min(1).max(16),
});

module.exports = {
  createDirectSchema,
  createGroupSchema,
  updateGroupSchema,
  addParticipantsSchema,
  sendMessageSchema,
  editMessageSchema,
  reactMessageSchema,
};
