---
name: reframe
description: Expands domain vocabulary, relevant RFCs, and formal invariants before writing code on complex edge, cryptography, attribution, or billing subsystems. Invoke with /reframe before implementation.
---

# Reframe — Domain Vocabulary Expansion

Do NOT edit code yet when invoked:
1. List 8 to 12 exact expert engineering terms from distributed systems, edge security, HTTP bot verification, probabilistic attribution, or billing state machines that govern the task (one-sentence definition each).
2. Name the exact primary standards/RFCs to inspect (e.g., RFC 9421 HTTP Message Signatures, Web Bot Auth `Signature-Agent`, RFC 1918/4193 CIDR exclusions, IANA robots/RSL specs, Postgres RLS).
3. Rewrite the user's specification using those precise terms without expanding MVP scope.
4. Call out any illegal states that should be made unrepresentable in TypeScript or Postgres constraints.
