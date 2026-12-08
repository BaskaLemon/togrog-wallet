import { z } from 'zod';

export const registerSchema = z.object({
  email: z.email().max(254).transform((v) => v.toLowerCase()),
  fullName: z.string().trim().min(2).max(80),
  // Mongolian mobile numbers: 8 digits.
  phone: z.string().regex(/^\d{8}$/, 'Phone must be 8 digits').optional(),
  password: z.string().min(10, 'Password must be at least 10 characters').max(128),
});
export type RegisterBody = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.email().transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(128),
});
export type LoginBody = z.infer<typeof loginSchema>;

export const refreshSchema = z.object({ refreshToken: z.string().min(1).max(512) });
export type RefreshBody = z.infer<typeof refreshSchema>;
