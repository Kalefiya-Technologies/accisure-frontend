# Task 5 Report: AppShell and AuthPageShell

## Status
Completed the ACC-MOD-01 shell rewrite. The application shell now provides collapsible desktop navigation, a mobile drawer, a notification panel, separate profile and password links, confirmed logout, breadcrumbs, a main content area, and a light footer. The auth shell centers the existing form slot beneath the brand and honors both width variants.

The `AppShellProps` interface is unchanged. Navigation still loads from the dashboard API when no override is supplied; both sources are filtered against effective permissions and empty groups are removed. The notification panel supports individual and bulk mark-read and displays authorized related-record links. No auth page bodies or dashboard page code changed.

## Verification
- `npm test` passed: 58 tests across 5 files, including three new shell regression tests.
- `npm run lint` passed without diagnostics.
- `npm run build` passed: TypeScript, route compilation, and 37 static pages generated.
- Local production browser smoke: signed in as the seeded Vehicle Owner, collapsed desktop navigation, opened the drawer at 390 px, navigated to `/claims/new`, and confirmed API-loaded navigation on `/claims`. Generated a browser-local demo notification, marked it read, checked the unread count, and followed its related-record link. Verified both menu links target `/profile` and confirmed logout returned to `/login`.

## Notes
- Notification read state uses the existing provider. For entries supplied only by the override, the shell also tracks reads while mounted; this task did not add server-side persistence.
- The pre-existing Vitest config loader warning and untracked `test-results/` directory were left unchanged.

## Commit
`Rewrite AppShell and AuthPageShell for ACC-MOD-01.`

## Important finding follow-up
- AppShell keeps the last successful dashboard navigation during and after a failed same-account refresh. Current permissions still filter both the desktop sidebar and mobile drawer, and changing accounts resets the cached groups.
- The new regression test reproduced the blank navigation before the fix and now covers pending and failed refreshes, permission revocation, and account switching.
- Verification: `npm test` passed (59 tests), `npm run lint` passed, and `npm run build` passed (37 static pages).
