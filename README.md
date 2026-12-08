# Tögrög Wallet

[![CI](https://github.com/BaskaLemon/togrog-wallet/actions/workflows/ci.yml/badge.svg)](https://github.com/BaskaLemon/togrog-wallet/actions/workflows/ci.yml)

A digital wallet for Mongolian tögrög: sign up, top up, and send money to anyone by email or phone. Built solo as a full-stack portfolio project, with the parts a bank would actually care about: money that can't be spent twice, a ledger that always balances, and an audit trail.

![Web dashboard: balance card, today's limits, recent activity](docs/screenshots/web-dashboard.jpg)

![Phone app: home, confirm the recipient, password for a large transfer, receipt](docs/screenshots/mobile-send-flow.jpg)

The look ("Ink & Saffron": deep ink, warm paper, one saffron accent from the gold of the Mongolian flag) was designed first as mockups, then built into both apps. Incoming money is blue rather than green, so it reads for colour-blind users too. Screenshots are of the real apps running against the real API.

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
| API end to end | Vitest + Supertest, real Postgres | **25 transfers fired in parallel at a balance that covers 10: exactly 10 succeed, the balance ends at 0.** Ten copies of one idempotent request charge once. Opposite-direction transfers don't deadlock. Refresh-token rotation and theft detection. Account lockout, the password check on large transfers, the daily top-up cap under parallel requests. The books balance after every suite. |
| Token store contract | `@nestjs/authentication/testing` | The framework's own contract suite, including concurrency cases, run against the Postgres refresh-token store |
| Web end to end | Playwright, real API and database | Sign up → top up → pay a friend by phone → both see it; silent token refresh; admin freezes an account and the user is signed out; a large transfer asks for the password; "sign out everywhere" ends another browser's session; security headers |
| Mobile | Jest + React Native Testing Library | Concurrent requests share one token refresh; the Send screen's review → send → receipt flow; a failed send retries with the same idempotency key; the password step for large transfers |

CI runs all of it on every push, after checking that the hand-written SQL migration matches `schema.prisma` exactly.

I checked that the tests can fail, not just pass: with the row lock removed, the parallel-transfer test fails (only 6 of 25 rejected instead of 15) and the opposite-direction test times out. Removing the account lockout fails 4 tests; removing the large-transfer password check fails 2.

## Security

- Passwords hashed with scrypt; sign-in takes the same time whether or not the email exists, and gives the same message.
- 15-minute access tokens and 30-day refresh tokens that **rotate on every use**. Reusing a spent refresh token revokes the whole family, so a stolen token gets everyone signed out instead of staying valid. Refresh tokens are stored as SHA-256 hashes.
- The user and their role are reloaded from the database on every request, so freezing an account or removing an admin takes effect immediately: a frozen user's tokens get 401 at once, and signing in again is refused.
- Rate limits on sign-in and recipient lookup, keyed on the real client IP behind the web app's proxy. (The browser tests caught the first version limiting everyone at once, because all traffic came from the web server.)
- **Per-account lockout** on top of the per-IP limit: 5 wrong passwords for one email in 15 minutes locks it, however many machines the guesses come from. Unknown emails lock the same way, so a lock never reveals whether an account exists, and the lock is checked before the password, so it never reveals a right guess. The trade-off: someone who knows your email can lock you out for 15 minutes.
- **Password again for large transfers** (500,000 ₮ or more by default), so a stolen session or an unlocked phone can't empty the wallet. Wrong guesses count toward the same lockout.
- **Daily top-up cap** (3,000,000 ₮ by default), checked under the wallet's row lock so parallel top-ups can't slip past it. Top-ups are simulated, and without the cap anyone could create unlimited money.
- **Sign out everywhere** revokes every refresh token of the user, for a lost phone. Already-issued access tokens last at most 15 minutes.
- Swagger docs at `/docs` are off in production unless `ENABLE_DOCS=true`.
- The web app sends `X-Frame-Options: DENY`, a `frame-ancestors 'none'` CSP, HSTS, `nosniff`, a strict referrer policy, and no `X-Powered-By`.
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
