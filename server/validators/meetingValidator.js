const { z } = require('zod');

const createMeetingSchema = z.object({
  title: z.string().trim().min(2, 'Meeting title is required').max(120),
  description: z.string().trim().max(500).optional().default(''),
  type: z.enum(['instant', 'scheduled']).optional().default('instant'),
  scheduledAt: z.string().datetime({ offset: true }).optional().or(z.string().optional()),
  password: z.string().min(4).max(64).optional().or(z.literal('')),
});

const joinMeetingSchema = z.object({
  password: z.string().optional(),
});

const updateMeetingSchema = z.object({
  title: z.string().trim().min(2).max(120).optional(),
  description: z.string().trim().max(500).optional(),
  scheduledAt: z.string().optional(),
});

module.exports = {
  createMeetingSchema,
  joinMeetingSchema,
  updateMeetingSchema,
};
