// Vercel deploys dist/ as the function root without this app's package.json,
// so Node would read the compiled ESM as CommonJS. Mark dist/ as ESM itself.
import { writeFileSync } from 'node:fs';

writeFileSync(new URL('../dist/package.json', import.meta.url), '{ "type": "module" }\n');
