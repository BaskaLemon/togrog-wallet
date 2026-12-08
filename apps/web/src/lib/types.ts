export type Role = 'CUSTOMER' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'FROZEN';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  status: UserStatus;
}

export interface Wallet {
  accountId: string;
  balance: number;
  currency: string;
  dailyLimit: number;
  sentToday: number;
  dailyTopUpLimit: number;
  toppedUpToday: number;
  /** Transfers at or above this need the password again. */
  stepUpThreshold: number;
}

export interface HistoryItem {
  id: string;
  transactionId: string;
  type: 'TOP_UP' | 'TRANSFER';
  direction: 'in' | 'out';
  amount: number;
  balanceAfter: number;
  counterparty: string;
  note: string | null;
  createdAt: string;
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface MoveResult {
  transactionId: string;
  amount: number;
  balance: number | null;
  replayed: boolean;
}

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
  status: UserStatus;
  createdAt: string;
  balance: number;
}

export interface AuditEntry {
  id: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  actor: { email: string; fullName: string } | null;
}
