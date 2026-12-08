import { z } from 'zod';

// A client-generated key (e.g. a UUID) per payment attempt. Retrying with the same key
// returns the original result instead of moving money twice.
const idempotencyKey = z.string().trim().min(8).max(100);

export const topUpSchema = z.object({
  amount: z.number().int().positive(),
  idempotencyKey,
});
export type TopUpBody = z.infer<typeof topUpSchema>;

export const transferSchema = z
  .object({
    toEmail: z.email().transform((v) => v.toLowerCase()).optional(),
    toPhone: z.string().regex(/^\d{8}$/).optional(),
    amount: z.number().int().positive().max(1_000_000_000),
    note: z.string().trim().max(140).optional(),
    // Only needed at or above STEP_UP_THRESHOLD. Never stored or logged.
    password: z.string().min(1).max(128).optional(),
    idempotencyKey,
  })
  .refine((b) => Boolean(b.toEmail) !== Boolean(b.toPhone), {
    message: 'Give exactly one of toEmail or toPhone',
    path: ['toEmail'],
  });
export type TransferBody = z.infer<typeof transferSchema>;

export const historyQuerySchema = z.object({
  cursor: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type HistoryQuery = z.infer<typeof historyQuerySchema>;

export const recipientQuerySchema = z
  .object({
    email: z.email().transform((v) => v.toLowerCase()).optional(),
    phone: z.string().regex(/^\d{8}$/).optional(),
  })
  .refine((q) => Boolean(q.email) !== Boolean(q.phone), { message: 'Give exactly one of email or phone' });
export type RecipientQuery = z.infer<typeof recipientQuerySchema>;
