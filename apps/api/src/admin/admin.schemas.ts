import { z } from 'zod';

export const userListQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type UserListQuery = z.infer<typeof userListQuerySchema>;

export const userStatusSchema = z.object({
  status: z.enum(['ACTIVE', 'FROZEN']),
  reason: z.string().trim().min(3).max(200),
});
export type UserStatusBody = z.infer<typeof userStatusSchema>;

export const idParamSchema = z.uuid();

export const auditQuerySchema = z.object({
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  action: z.string().max(60).optional(),
});
export type AuditQuery = z.infer<typeof auditQuerySchema>;
