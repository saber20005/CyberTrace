# Repository agent guidance

Follow [SB Engineering Standard constitution](.specify/memory/constitution.md), existing security/release documentation and the existing PR template.

For substantial changes: specify outcomes and acceptance criteria, clarify uncertainties, plan changes and tests, split into tasks, analyze consistency, implement narrowly, verify evidence, then request review. For small fixes, use a concise issue or PR with equivalent checks. Do not bypass existing gates.

- Preserve existing React/Vite routes, account switching, progress, BLACKBOX receipts and local-storage compatibility.
- Distinguish browser-local/self-reported results from server-verified evidence. Never treat matching email or UID across Firebase projects as verified identity.
- Run npm run check:structure, npm run lint, npm test, npm run build and relevant Firestore/browser checks. Consult docs/production-security-checklist.md.

Use the [Spec Kit adoption guide](docs/engineering/spec-kit.md) for official CLI bootstrap. If Spec Kit commands are unavailable, use the documented manual workflow and say so; do not claim that tools or tests ran. Keep generated agent instructions consistent with this file. Never run unreviewed external extensions, expose secrets or modify production settings merely to satisfy a specification.
