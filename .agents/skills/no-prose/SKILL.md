---
name: no-prose
description: Audits AGENTS.md, skills, rules, and redundant comments to replace enforceable prose with deterministic lints/tests and prune bloated text. Invoke with /no-prose monthly.
---

# No-Prose Audit

Inspect all agent-facing Markdown (`AGENTS.md`, `.agents/skills/*/SKILL.md`, `.agents/rules/*.md`) and classify every line into:
1. **Restates code/types** → Delete immediately.
2. **Mechanically enforceable** → Convert to TypeScript, Zod, ESLint, or a test, prove it catches a synthetic violation, then delete the prose.
3. **Irreducible judgment call** → Keep as a single tight bullet.

Keep `AGENTS.md` strictly under 60 lines. Record any pruning summary in `DECISION_LOG.md`.
