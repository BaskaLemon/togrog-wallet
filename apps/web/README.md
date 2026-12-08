# Tögrög Wallet web

Next.js 16 (App Router, Cache Components) + TypeScript + Tailwind CSS 4.

- **Backend-for-frontend:** only the Next.js server talks to the API. Tokens live in httpOnly cookies, so browser JavaScript can't read them.
- **Silent refresh:** `src/proxy.ts` swaps an expired access token for a new one before the page renders.
- **Fresh money data:** balances and history are never cached; they stream in behind `<Suspense>` while the page shell shows instantly.
- **Safe retries:** each payment form carries one idempotency key, so a double click charges once.

```bash
bun install
API_URL=http://localhost:4000 bun run dev -- -p 3001
bun run test:e2e      # builds needed first: the API (apps/api) and this app
```
