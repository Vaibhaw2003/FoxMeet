const { z } = require('zod');

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  fullName: z.string().trim().min(2).max(80).optional(),
  username: z
    .string()
    .trim()
    .min(3)
    .max(24)
    .regex(/^[a-zA-Z0-9_]+$/)
    .optional(),
  bio: z.string().trim().max(280).optional(),
  statusText: z.string().trim().max(100).optional(),
});

const updateSettingsSchema = z.object({
  notifications: z
    .object({
      messageSounds: z.boolean().optional(),
      desktopNotifications: z.boolean().optional(),
      callRingtone: z.boolean().optional(),
      emailDigest: z.boolean().optional(),
    })
    .optional(),
  privacy: z
    .object({
      showOnlineStatus: z.boolean().optional(),
      readReceipts: z.boolean().optional(),
      whoCanCall: z.enum(['everyone', 'contacts', 'nobody']).optional(),
    })
    .optional(),
  theme: z.enum(['dark', 'midnight', 'oled']).optional(),
});

const reportUserSchema = z.object({
  reason: z.string().trim().min(3, 'Please provide a reason').max(500),
  details: z.string().trim().max(1000).optional(),
});

const addContactSchema = z.object({
  userId: z.string().trim().min(1, 'Target userId is required'),
});

const respondContactSchema = z.object({
  action: z.enum(['accept', 'reject']),
});

module.exports = {
  updateProfileSchema,
  updateSettingsSchema,
  reportUserSchema,
  addContactSchema,
  respondContactSchema,
};
