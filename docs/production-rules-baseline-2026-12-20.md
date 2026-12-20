# CyberTrace Firestore production baseline — 2026-12-20

Scope: read-only authorized Firebase Console inspection of project `cybertrace-48ab0`, database `(default)`. No data documents, tokens, credentials, IAM changes, rules publication or App Check enforcement changes.

- The starred rules version displayed Nov 19, 2026, 1:53 AM. The full editor text was copied and normalized using LF, trailing whitespace removal and one final newline. The [dated fixture](../tests/fixtures/cybertrace-production-observed-2026-12-20.rules) matches its SHA-256 `23c70dc79b103da9bc6a099f35de88c6f17fdc3d068b17809f6970882e5f4c37`. Console source evidence is dated; the Rules API release/ruleset ID is not available from this observation.
- The observed rules allow owner-only basic progress with an envelope, no list/delete, and default-deny other documents. They do not allow the reference-only `socSessions`, `socArchives`, `notebooks` or `pendingAttempts` paths. These staged sync clients cannot rely on production permissions. This is not evidence that any user attempted a write or that a cross-account leak occurred.
- The [candidate reference](../security/firestore.cybertrace-progress.rules) has stricter known-case and schema limits plus the four separately bounded owner-only paths. Current repository reference SHA-256: `f20b0b571d69197a7688df420ebcebc97446c94f6dac4e5073c77e3a1156fcc9`. It is still reference-only. Existing owner progress may include older IDs/counts or values outside candidate limits.
- App Check Console: web app registered; Firestore and Authentication both Unenforced and no request metrics shown. Registration does not establish token acceptance. Do not enforce based on the registration alone.

## Safe release sequence (not executed)

1. Obtain a repeatable scoped read-only Rules Viewer attestation and active ruleset ID; re-export if the live source changed. Keep this dated fixture unmodified.
2. Run the emulator for both the dated snapshot and the strict reference suite. Confirm A/A, A/B, guest, list/delete, staged paths, privileged denial and revision boundaries.
3. Validate candidate compatibility with synthetic representative legacy progress (unknown/retired IDs, bounds, larger historical progress). Confirm a supported safe normalization/migration or a narrower additive candidate; no truncation, loss, or blind replacement of stored progress. Keep staged sync flags off pending acceptance.
4. With disposable staging accounts, exercise both devices, account switch, offline/retry, preservation of local drafts, conflict recovery and staged sync. Prove server-owned certificate/XP evidence remains independent from self-reported training.
5. Verify App Check provider initialization and valid token metrics on the actual app before any selective enforcement. Keep Auth/Firestore enforcement unchanged until reviewed. Verify IAM and billing separately.
6. Owner approval is required for the live rules publication, with exact candidate hash, fresh ruleset ID, approved staging results, backup and rollback procedure. Re-read the production rules after publication and repeat ordinary authorized smoke tests; no live access probing using real user records.

The dated fixture is intentionally under tests, with no deployable root Firebase configuration. No live rules publication is authorized by this document. Track remaining release evidence in issue #91.

## Historical compatibility gate (emulator only)

`tests/cybertrace-rules-compatibility.emulator.mjs` writes three synthetic records through the exact dated observed rules, then changes the local emulator rules to the strict reference and exercises the actual `mergeCloudProgress` client boundary. The examples isolate a retired/unknown but syntactically valid ID, a historical attempt count above the reference cap, and XP above its cap. A rejected write is not a data loss event, but can stop later cloud sync. This is a synthetic compatibility test, not proof real users have these records.

The test compares a **review-only additive candidate**, constructed from the reference with the dated progress match copied verbatim. It retains the existing basic progress envelope (including existing limits), owner isolation, and the reference's separately bounded staged matches; no stricter historical progress migration is assumed. The candidate is constructed only inside the local emulator test, is not an approved deployable rules file, and no staged flags are activated. The original snapshot and stricter reference are unchanged. Any live proposal needs a fresh active ruleset export, evidence from authorized disposable staging users, approved migration/rollback and App Check verification. Do not publish from this test.
