---
name: sharpen
description: Challenges timid patches or band-aids with first-principles redesigns targeting hard performance, security, and correctness budgets. Invoke with /sharpen.
---

# Sharpen — First-Principles Architecture Upgrade

When invoked on a module or design:
1. Identify every band-aid, redundant abstraction, or implicit assumption.
2. Push the design to meet hard quantitative ceilings:
   - `ingest-worker`: `<1.5 ms` p99 CPU time, `<128 MB` RAM, zero raw IPs persisted.
   - MIT SDKs: `<150` lines, fail-open, `500 ms` abort timeout.
   - Billing & attribution: illegal state transitions and duplicate webhook credits unrepresentable via Zod + Postgres `UNIQUE` / `CHECK` constraints.
3. Propose the smallest root-cause change that eliminates the entire defect class, then confirm the plan before rewriting unrelated files.
