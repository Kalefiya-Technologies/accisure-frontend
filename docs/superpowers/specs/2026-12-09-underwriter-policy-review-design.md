# Underwriter policy review

**Date:** 2026-12-09
**Status:** Approved for implementation planning
**Stack:** Frontend only (`accisure-frontend`)
**Approach:** Use the existing policy list and the existing `submitPolicyForReview` action. No new page, status, or permission.

## Purpose

An Underwriter reviews insurance applications. A Draft policy is the application. Submitting it sets the stored status to Pending. The policy list, opened with `?status=Pending`, is the review queue.

Risk evaluation, premium calculation, policy activation, and renewal stay as they are today. Activation remains available on Draft and Pending policies.

## Current behavior

`submitPolicyForReview` in `app/lib/insurance-ops-core.ts` is already registered on `InsuranceOpsContext`. No screen calls it.

The action requires `policy:edit`. It updates a Draft policy in the actor's company to Pending and appends an activity event:

- action: `submitted-for-review`
- summary: `Policy application submitted for review`

It rejects any other stored status with `Only Draft policies can be submitted for review`. A policy outside the actor's company, or a missing policy, returns `Policy not found`. A missing permission returns `Missing permission: policy:edit`. The stored state is unchanged on every rejection.

`/policies` filters by display status in component state. The Status dropdown already includes Pending. The page does not read the URL.

`homePathForRoles` sends an Underwriter to `/operations/premium-rules`. Earlier specialist roles still win when they are combined with Underwriter. An Insurance Officer still lands on `/dashboard`.

The policy list is already limited to the signed-in company's records through `useScopedOpsState`.

## Submit for review

On `/policies/[id]`, the header actions show **Submit for review** when both are true:

- the signed-in user has `policy:edit`
- the policy's stored status is `Draft`

The control is a primary `Button`, placed before Edit and Cancel Policy. It calls `submitPolicyForReview` with the same actor shape the page already uses for activation: account id, full name, and effective permissions.

Success shows a toast titled `Submitted for review`, including the policy number, and leaves the user on the policy. The button disappears because the status is no longer Draft. Edit, Cancel Policy, and Activate with premium schedule stay available. Pending policies can still be edited, cancelled, and activated.

Failure shows an `AlertBanner` under the page header, titled `Unable to submit for review`, with the returned error. There is no confirmation step and no way to move a Pending policy back to Draft.

The customer policy pages do not gain this button. Staff open `/policies/[id]` to submit.

## Review queue

`policyListStatusFromQuery` in `app/policies/policy-list-core.ts` accepts `All`, `Draft`, `Pending`, `Active`, `Expired`, and `Cancelled`. Any other value, including an empty value, returns `All`.

`/policies` reads `status` from the query string through that helper on each render. Search text and product stay in component state and are not written to the URL.

Choosing a status replaces the address with `/policies` when the choice is All, and with `/policies?status=<choice>` otherwise. `router.replace` is used, so the filter does not add history entries. Reset clears the search text, the product, and the status, and replaces the address with `/policies`. Other query keys are ignored. The next status change or Reset writes a URL that contains only `status` when a status is selected.

The Status dropdown and the row filter keep using display status. For Pending, display status and stored status are the same. `derivePolicyStatus` rewrites only an Active policy whose end date is before today, and it rewrites that display status to Expired.

## Navigation and home

Insurance Operations in `app/api/dashboard/route.ts` gains one item after Active Policies:

| Field | Value |
| --- | --- |
| id | `nav-policy-review` |
| label | Applications to review |
| href | `/policies?status=Pending` |
| iconKey | `policies` |
| requiredPermission | `policy:edit` |

`policy:edit` limits the link to staff who can submit a Draft policy. Roles that can only view policies keep Active Policies and can still choose Pending in the Status dropdown.

`homePathForRoles(["Underwriter"])` returns `/policies?status=Pending`. The existing role order is unchanged: Traffic Police, Damage Assessor, Fraud Investigator, Garage Manager, Payment Administrator, Recovery Officer, Tender Officer, and Settlement Approver still win when combined with Underwriter. Insurance Officer remains `/dashboard`. Premium Rules stays in the sidebar for anyone with `premium-rule:manage`.

The logo href is the full home path, including the query. `onHome` is true only when the current pathname and query match that home path. A pure helper, `isAppHome(homeHref, pathname, search)`, performs the comparison and is covered by a unit test. `AppShell` reads the query with `useSearchParams` for this check only.

Sidebar highlighting stays path-based. Active Policies remains the active item on `/policies` and `/policies/:id`, including when the query is `status=Pending`. Applications to review does not take the active style.

The policy detail breadcrumb `Policies` continues to point at `/policies`.

## Tests

Domain tests in `app/lib/insurance-ops-core.test.ts`:

- A Draft policy and an actor with `policy:edit` become Pending and record `submitted-for-review`.
- Pending, Active, Cancelled, and Expired stored statuses return `Only Draft policies can be submitted for review` and leave the state unchanged.
- An actor without `policy:edit` receives `Missing permission: policy:edit` and the state is unchanged.
- An Underwriter whose `insurerId` differs from the policy's `insuranceCompanyId` receives `Policy not found` and the state is unchanged. The actor's roles include `Underwriter`.
- An unknown policy id returns `Policy not found`.

`app/policies/policy-list-core.test.ts` covers `policyListStatusFromQuery` for each accepted status, for `All`, and for null, empty, and unknown values.

`app/lib/auth-core.test.ts` expects `homePathForRoles(["Underwriter"])` to be `/policies?status=Pending`, expects `homePathForRoles(["Insurance Officer"])` to stay `/dashboard`, and expects a preceding specialist role combined with Underwriter to keep that specialist's home. It also covers `isAppHome`.

`app/policies/[id]/page.test.ts` covers the Draft policy screen:

- `policy:edit` shows Submit for review and the click calls `submitPolicyForReview` with the actor and policy id.
- A successful result shows the toast.
- A failed result shows the error banner.
- A Pending policy hides the button.
- A Draft policy hides the button when `policy:edit` is absent.
- The activation form remains on the Draft policy.

## Out of scope

- A per-policy risk record
- Calculating the activation premium from a premium rule
- A renewal action
- A new permission, status, or confirmation dialog
- Changing the rules inside `submitPolicyForReview`
- Search-aware sidebar highlighting
- The Platform Administrator home
