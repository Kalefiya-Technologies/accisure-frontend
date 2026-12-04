Status: Complete — customer detail shell, canonical tabs, overview, personal read view, documents, and activity implemented.
Commit: d25dfc0 Add customer detail shell with overview, documents, and activity.
Header: name/ID, verification, account, and effective-policy insured badges; newer-storage compatibility warning included.
Overview: related counts, recent customer activity, and permission-gated Edit customer CTA.
Documents: customer-filtered metadata, demo-storage disclaimer, and empty state.
Activity: customer-filtered append-only feed in newest-first order with empty state.
Verification: `npm run build` passed; customer detail routes compiled.
Verification: `npm test` passed 152/152; targeted ESLint, IDE diagnostics, and `git diff --check` passed.
Scope: no portal linking, verification decisions, vehicle CRUD, or policy CRUD added.
Note: existing untracked `test-results/` was left untouched.

Important Finding 8 fix: `CustomerDetailShell` now gives `unsupported_newer_version` precedence over hydration and missing-customer states.
Compatibility UI: only the newer-version warning and a Retry button are rendered; Retry calls `retryHydrate`.
Regression coverage: added a focused component test proving the 404 state is suppressed and Retry invokes hydration.
