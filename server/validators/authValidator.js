const { z } = require('zod');

const passwordRule = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[0-9]/, 'Password must include at least one number');

const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    fullName: z.string().trim().min(2).max(80).optional(),
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(24, 'Username cannot exceed 24 characters')
      .regex(/^[a-zA-Z0-9_]+$/, 'Username may only contain letters, numbers, and underscores'),
    email: z.string().trim().email('Valid email is required').toLowerCase(),
    password: passwordRule,
    confirmPassword: z.string().optional(),
  })
  .refine((data) => Boolean(data.name || data.fullName), {
    message: 'Name is required',
    path: ['name'],
  })
  .refine((data) => !data.confirmPassword || data.confirmPassword === data.password, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const verifyOtpSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase().optional(),
  otp: z.string().trim().min(4).max(12).optional(),
  token: z.string().trim().min(4).max(128).optional(),
}).refine((data) => Boolean(data.otp || data.token), {
  message: 'Verification OTP or token is required',
});

const resendOtpSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
});

const resetPasswordSchema = z
  .object({
    token: z.string().trim().optional(),
    otp: z.string().trim().optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    password: passwordRule,
    confirmPassword: z.string().optional(),
  })
  .refine((data) => !data.confirmPassword || data.confirmPassword === data.password, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordRule,
    confirmNewPassword: z.string().optional(),
  })
  .refine((data) => !data.confirmNewPassword || data.confirmNewPassword === data.newPassword, {
    message: 'New passwords do not match',
    path: ['confirmNewPassword'],
  });

module.exports = {
  registerSchema,
  loginSchema,
  verifyOtpSchema,
  resendOtpSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
};
