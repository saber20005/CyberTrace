# CyberTrace admin backend — initial secure boundary

## Current state

The legacy `GET /api/admin/summary` endpoint validates the Firebase ID token and confirms the administrator's current role and session with Firebase Auth. It uses the same read-only Workload Identity Federation configuration as [account metrics](admin-auth-metrics.md) for the account lookup. The legacy endpoint returns `metrics: null`.

## Calling the endpoint

The authenticated browser must request a fresh Firebase ID token and send `Authorization: Bearer <ID_TOKEN>` over HTTPS. Do not store tokens in URLs or logs. The server rejects missing, expired, incorrectly signed, wrong-project, and non-admin tokens; it never trusts client-supplied UID or role fields. No permissive CORS headers are set.

## Missing trusted data sources

CyberTrace's investigation progress and scores are currently stored locally in the browser. These values cannot support trustworthy aggregate completion counts, score averages, or audit trails. Google Analytics and Vercel traffic counts are not substitutes for authenticated investigation results.

Before displaying real metrics, implement server-side result submissions validated against canonical case IDs and scoring rules, persist append-only completion records in a protected Firestore collection, and aggregate server-side. For user counts use a privileged Firebase Admin SDK service credential on Vercel (environment secret or workload identity, never VITE_ variables). For audit records use server-generated timestamps, actor UID, action, target, and outcome; never accept arbitrary actor fields from the browser.

The current-account check rejects disabled accounts, removed roles, and sessions at or before the revocation cutoff. With missing credentials, an unavailable lookup, or outside production, the legacy endpoint returns `503`. Verify production access with a designated administrator account after reviewing the federation configuration.

## Tests

`npm test` includes negative authorization checks and an RSA-signed token fixture with injected public certificate retrieval. Run tests and Vercel preview deployment before merging. The endpoint has not been validated against live Firebase credentials in this branch.
