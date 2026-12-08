export interface User {
  id: string;
  email: string;
  fullName: string;
  role: 'CUSTOMER' | 'ADMIN';
  status: 'ACTIVE' | 'FROZEN';
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse extends Tokens {
  user: User;
  expiresIn: number;
}

export interface Wallet {
  accountId: string;
  balance: number;
  currency: string;
  dailyLimit: number;
  sentToday: number;
  dailyTopUpLimit: number;
  toppedUpToday: number;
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
