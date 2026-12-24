---
name: hostile-review
description: Runs an adversarial security, multi-tenancy, SSRF, PII, billing webhook, and edge-performance audit on the current diff or module. Best invoked on a separate model family via /model before merging sensitive changes.
---

# Hostile Security & Edge Review

Assume the current diff contains subtle, exploitable defects. Audit strictly against these 6 vectors:
1. **SSRF & Untrusted URLs:** Public audit must enforce `https://`, block loopback (`127.0.0.0/8`, `::1`), RFC 1918, link-local/cloud metadata (`169.254.169.254`), `4s` timeout, and `512 KB` body cap.
2. **Tenant Isolation & RLS:** Every DB query/mutation must scope `org_id` and rely on Postgres RLS as defense-in-depth.
3. **Billing & Webhook Integrity:** Polar.sh HMAC verification, `UNIQUE(external_event_id)` transaction idempotency, and strict state-machine transitions.
4. **Zero-PII & Trusted IP Headers:** No raw IP persistence, no cookies, no trusting raw `X-Forwarded-For` for bot identity.
5. **Fail-Open MIT SDKs:** Every outbound fetch wrapped in `try/catch` with `500 ms` abort timeout; zero chance of crashing customer origins.
6. **License Boundary:** Zero imports from `ee/` inside `packages/` or OSS `apps/`.

Report concrete findings with exact file/line references, severity, and a failing test case per defect.
