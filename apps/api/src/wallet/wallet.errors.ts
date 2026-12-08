import { ConflictException, ForbiddenException, type HttpException, UnprocessableEntityException } from '@nestjs/common';
import type { RejectReason as Reason } from './money.js';

const MESSAGES: Record<Reason, string> = {
  SAME_ACCOUNT: 'You cannot send money to yourself',
  SENDER_FROZEN: 'Your account is frozen. Contact support.',
  RECIPIENT_FROZEN: 'The recipient cannot receive money right now',
  INSUFFICIENT_FUNDS: 'Insufficient balance',
  DAILY_LIMIT: 'This transfer would exceed your daily limit',
  TOP_UP_DAILY_LIMIT: 'This top-up would exceed your daily top-up limit',
};

/** Maps a rejected transfer to an HTTP error with a stable `code` clients can switch on. */
export function transferRejected(reason: Reason): HttpException {
  const body = { message: MESSAGES[reason], code: reason };
  if (reason === 'SENDER_FROZEN') return new ForbiddenException(body);
  return new UnprocessableEntityException(body);
}

export const idempotencyMismatch = () =>
  new ConflictException({
    message: 'This idempotency key was already used for a different request',
    code: 'IDEMPOTENCY_KEY_REUSED',
  });

export class TransferRejectedError extends Error {
  constructor(readonly reason: Reason) {
    super(reason);
  }
}
