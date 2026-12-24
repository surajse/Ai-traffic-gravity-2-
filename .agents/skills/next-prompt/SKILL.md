---
name: next-prompt
description: Inspects live git state, TASK_BOARD.md, STATE.md, and test results to generate the single highest-leverage next copy-paste prompt using Lauren Tan prompt engineering techniques and Antigravity 2.0 slash commands. Use whenever the user asks "Provide me the next prompt—what should I do now?" or invokes /next-prompt.
---

# Next-Prompt Autopilot Engine

When triggered, NEVER guess the project status from chat memory. Execute these 4 steps empirically:

1. **Inspect Ground Truth:**
   - Run `git status --short` and `git log -n 5 --oneline` (if git is initialized).
   - Read `STATE.md`, `TASK_BOARD.md`, and the tail of `DECISION_LOG.md`.
   - Check if any unit tests, lints, or OSS boundary checks are currently failing.

2. **Select the Single Highest-Leverage Next Vertical Slice:**
   - If tests/lints/boundaries are broken → next prompt MUST fix root causes first.
   - If a sensitive module (Auth, Polar webhooks, Public Audit SSRF, RLS) was just completed → next prompt MUST trigger `/hostile-review` on a separate model family.
   - Otherwise → pick the next uncompleted MVP task in dependency order from `TASK_BOARD.md`.

3. **Output Format (Strict):**
   - **Current Ground-Truth Status:** 2–3 crisp bullets (last verified commit/state, passing checks, current Week/Phase).
   - **Recommended Antigravity 2.0 Settings:**
     - Session action: `Continue here` | `Run /compact first` | `Run /fork for parallel track`
     - Model & Effort: e.g., `Gemini Helium (/effort medium)` or `Gemini Neon` / `Hostile Judge model`
     - Leading Slash Command: e.g., `/plan`, `/grill-me`, `/goal`, `/browser`, `/verify`, `/sharpen`
   - **Your Exact Next Copy-Paste Prompt:** One complete fenced code block containing a ready-to-paste prompt with explicit scope, Lauren Tan's empirical proof floor, and one-way-door boundaries.
   - **What This Unlocks Next:** 1–2 lines previewing the milestone immediately after.
