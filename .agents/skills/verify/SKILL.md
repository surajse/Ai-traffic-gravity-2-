---
name: verify
description: Runs empirical verification across unit/property tests, OSS boundary checks, TypeScript/ESLint, Wrangler CPU budgets, and live /browser UI inspection. Invoke with /verify before claiming any milestone is complete.
---

# Verify — Prove It Works

Never claim completion from a build log alone. Execute the relevant checks and paste concise empirical output:
1. `node scripts/check-oss-boundaries.mjs` (must exit 0 with zero OSS → `/ee` violations).
2. Unit & property tests: `npx --yes tsx --test lib/*.test.ts` (and `pnpm test` once Turborepo workspace packages are populated).
3. Typecheck & lint: `npm run lint` and `npm run build` (plus `wrangler dev` CPU timing check when touching `apps/ingest-worker`).
4. Browser proof (for UI changes): inspect `http://localhost:3000` with `playwright-cli` / `/browser`, verify zero console errors, interactive journeys, and crisp white minimalist rendering.
5. Update `STATE.md`, `TASK_BOARD.md`, and `DECISION_LOG.md` with the verified results.
