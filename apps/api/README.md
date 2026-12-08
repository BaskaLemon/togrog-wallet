# Tögrög Wallet API

NestJS 12 + Prisma 7 + PostgreSQL. See the [root README](../../README.md) for how money moves and why.

| Route | Who | What |
| --- | --- | --- |
| `POST /auth/register`, `/auth/login` | anyone (rate-limited) | Create an account and wallet / sign in; returns access + refresh tokens |
| `POST /auth/refresh`, `/auth/logout` | anyone with a refresh token | Rotate / revoke |
| `GET /me` | signed in | The current user |
| `GET /wallet` | signed in | Balance, daily limit, sent today |
| `GET /wallet/recipient?email=` or `?phone=` | signed in | Masked name of who you're about to pay |
| `POST /wallet/top-ups` | signed in | Simulated card top-up, idempotent |
| `POST /wallet/transfers` | signed in | Send by email or phone, idempotent |
| `GET /wallet/transactions?cursor=` | signed in | Your ledger, newest first |
| `GET /admin/users`, `PATCH /admin/users/:id/status`, `GET /admin/audit-logs` | admins | Back office |
| `GET /health` | anyone | Database health |

Interactive docs: run the API and open `/docs`.

```bash
cp .env.example .env
bun install && bunx prisma generate && bunx prisma migrate deploy
bun run start:dev        # http://localhost:4000
bun run test             # unit
bun run test:e2e         # end to end, needs TEST_DATABASE_URL (migrated)
```
