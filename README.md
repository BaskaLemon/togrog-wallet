# Tögrög Wallet

[![CI](https://github.com/BaskaLemon/togrog-wallet/actions/workflows/ci.yml/badge.svg)](https://github.com/BaskaLemon/togrog-wallet/actions/workflows/ci.yml)

A digital wallet for Mongolian tögrög: sign up, top up, and send money to anyone by email or phone. Built solo as a full-stack portfolio project, with the parts a bank would actually care about: money that can't be spent twice, a ledger that always balances, and an audit trail.

| App | Stack | What it is |
| --- | --- | --- |
| [`apps/api`](apps/api) | NestJS 12, Prisma 7, PostgreSQL | REST API: accounts, transfers, ledger, admin, audit log. Swagger docs at `/docs`. |
| [`apps/web`](apps/web) | Next.js 16, TypeScript, Tailwind CSS | Web app. The Next.js server holds the session; the browser never sees a token. |
| [`apps/mobile`](apps/mobile) | React Native (Expo SDK 58), TypeScript, Tailwind via Uniwind | Android/iOS app on the same API. Tokens in the device keychain. |

## How money moves

Every top-up and transfer runs in one database transaction:

1. **Lock both accounts** with `SELECT … FOR UPDATE`, always in the same order, so two people paying each other at the same moment can't deadlock.
2. **Check the idempotency key** under the lock. A retried request (double tap, dropped connection) returns the original result instead of paying twice.
3. **Check the rules on the locked rows:** balance, frozen accounts, and a daily limit counted in Ulaanbaatar time.
4. **Write a double-entry ledger:** one debit and one credit per transaction, each recording the balance after it.
5. **Write an audit log entry** in the same transaction.

The database is the last line of defence: `CHECK` constraints refuse a negative customer balance, a zero or negative amount, and a transfer to the same account, even if application code has a bug.

## Tests

| Suite | Tool | Highlights |
| --- | --- | --- |
| API unit | Vitest | Transfer rules, Ulaanbaatar day boundaries, config validation, admin policy |
| API end to end | Vitest + Supertest, real Postgres | **25 transfers fired in parallel at a balance that covers 10: exactly 10 succeed, the balance ends at 0.** Ten copies of one idempotent request charge once. Opposite-direction transfers don't deadlock. Refresh-token rotation and theft detection. The books balance after every suite. |
| Token store contract | `@nestjs/authentication/testing` | The framework's own contract suite, including concurrency cases, run against the Postgres refresh-token store |
| Web end to end | Playwright, real API and database | Sign up → top up → pay a friend by phone → both see it; silent token refresh; admin freezes an account and the user is signed out |
| Mobile | Jest + React Native Testing Library | Concurrent requests share one token refresh; the Send screen's review → send → receipt flow; a failed send retries with the same idempotency key |

CI runs all of it on every push, after checking that the hand-written SQL migration matches `schema.prisma` exactly.

I checked that the tests can fail, not just pass: with the row lock removed, the parallel-transfer test fails (only 6 of 25 rejected instead of 15) and the opposite-direction test times out.

## Security

- Passwords hashed with scrypt; sign-in takes the same time whether or not the email exists, and gives the same message.
- 15-minute access tokens and 30-day refresh tokens that **rotate on every use**. Reusing a spent refresh token revokes the whole family, so a stolen token gets everyone signed out instead of staying valid. Refresh tokens are stored as SHA-256 hashes.
- The user and their role are reloaded from the database on every request, so freezing an account or removing an admin takes effect immediately.
- Rate limits on sign-in and recipient lookup, keyed on the real client IP behind the web app's proxy. (The browser tests caught the first version limiting everyone at once, because all traffic came from the web server.)
- Web: tokens live in httpOnly cookies set by the Next.js server, and the proxy refreshes an expiring session before the page renders.
- Every request body, query and route parameter is validated with Zod.

## Run it locally

Needs Node 22, [Bun](https://bun.sh) and PostgreSQL 16 (or Docker).

```bash
# API: Postgres + API in Docker, docs at http://localhost:4000/docs
docker compose up --build

# or without Docker
cd apps/api
cp .env.example .env              # set DATABASE_URL and JWT_SECRET
bun install && bunx prisma generate && bunx prisma migrate deploy
bun run seed                      # admin@togrog.mn / bat@togrog.mn / saraa@togrog.mn, password demo-password-123
bun run start:dev

# Web app on http://localhost:3001
cd apps/web
bun install
API_URL=http://localhost:4000 bun run dev -- -p 3001
```

## Project decisions

- **Idempotency in the database, not middleware.** A unique `(user, idempotency_key)` index inside the money transaction is a stronger guarantee than a response cache: the key and the transfer commit or roll back together.
- **Whole tögrög as `BIGINT`.** MNT has no minor unit in practice; integers avoid floating-point errors, and amounts are checked against JavaScript's safe-integer range before they leave the API.
- **Top-ups are simulated** from a clearing account that goes negative by exactly the amount of money in the system. A real version would credit the wallet from a payment provider's webhook.
