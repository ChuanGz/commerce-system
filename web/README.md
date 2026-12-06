# Storefront (web)

Angular guest storefront. API base URL is in `src/app/core/api.config.ts` (`http://127.0.0.1:5080`).

- `npm ci`, then `npm start` serves `http://127.0.0.1:4200` (start the API first, or use `node scripts/start.mjs` from the repo root).
- `npm run lint`, `npm run build`, `npm test` (Vitest unit test).
- `npm run e2e:install` once, then `npm run e2e` runs the single Playwright smoke test against the running API and web app. The root `node scripts/verify.mjs` does all of this end to end.

No operator UI or operator credentials belong in this app.
