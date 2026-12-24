---
name: correct
description: Converts repeated agent or human mistakes into deterministic TypeScript types, Zod schemas, ESLint rules, or automated tests instead of adding more markdown prose. Invoke with /correct.
---

# Correct — Inverse Pyramid of Trust Hardening

Whenever a mistake occurs twice:
1. Do NOT add another sentence to `AGENTS.md` as the primary fix.
2. Climb the Inverse Pyramid of Trust to the highest deterministic layer:
   - Layer 1: Type system / Zod schema / Postgres constraint
   - Layer 2: ESLint rule / `scripts/check-oss-boundaries.mjs` AST check with an error message naming the exact fix
   - Layer 3: Unit or `fast-check` property-based test
   - Layer 4: Keep prose minimal (only irreducible judgment calls).
3. Prove the new check fails on a synthetic violation before removing the synthetic test case.
4. Log the rule upgrade in `DECISION_LOG.md`.
