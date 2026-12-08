import 'server-only';

/** Where the NestJS API lives. Only the Next.js server talks to it; the browser never does. */
export const API_URL = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
