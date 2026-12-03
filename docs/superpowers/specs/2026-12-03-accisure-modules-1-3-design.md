# AcciSure Modules 1–3 Design

**Date:** 2026-12-03  
**Status:** Ready for user review  
**Scope:** ACC-MOD-01 Application Foundation, ACC-MOD-02 Authentication & Account Management, ACC-MOD-03 Dashboard & Application Navigation  
**Stack:** Frontend only (`accisure-frontend`) with client/mock auth  
**Approach:** Layered strangler — clean-slate rewrite of layout, auth, and dashboard; keep Next.js app, shared assets, and existing feature pages working under the new shell

## Goal

Rebuild the application foundation, authentication flows, and role-specific dashboards so they match ACC-MOD-01–03 functional requirements, while preserving existing claims/repairs/admin/marketing page content behind the new AppShell and auth guards.

## Non-goals

- Modules 4–21 feature implementation (Users, Roles, Customers, Vehicles, Policies, Claims depth, etc.)
- Real backend, sessions, email provider, or payment integrations
- Premium visual redesign / marketing brand polish (neutral operational UI first; polish later)
- Changing business logic inside existing claims, repairs, operations, or admin page bodies beyond shell/auth wiring

## Locked decisions

| Decision | Choice |
| --- | --- |
| Module slice | 1–3 only; 4–21 parked |
| Stack | Frontend + client/mock auth |
| Rewrite style | Clean-slate layout/auth/dashboard; keep Next.js + assets |
| Visual | Neutral operational UI first |
| Existing pages | Keep working; wire into new AppShell/auth |
| Delivery | Layered strangler: Foundation → Auth → Dashboard |

## Architecture

```
Providers (Auth, Notifications, Toast)
├── Public routes → PublicLayout (marketing unchanged in this slice)
├── Auth routes → AuthPageShell (login, register, verify, forgot/reset, pending, 403)
└── Protected routes → RoleGuard → AppShell → page content
                              ├── Sidebar (permission-filtered)
                              ├── Top bar + notifications + profile menu
                              ├── Breadcrumbs
                              ├── Main content
                              └── Footer (light)
```

**Data:** Auth state and seeded accounts live in client storage (localStorage). Dashboard/nav/notification payloads come from existing Next.js route handlers (`/api/dashboard`, `/api/notifications`, etc.) filtered by the caller’s permissions. No server-side session.

**Compatibility:** Claims, repairs, operations, admin, and profile pages keep their current page bodies. They remount under the rewritten `AppShell` and consume the rewritten `AuthContext` / `RoleGuard` APIs. Public marketing pages remain on `PublicLayout`.

## §1 Delivery order

1. **Foundation (ACC-MOD-01)** — AppShell, nav config, shared UI kit  
2. **Auth (ACC-MOD-02)** — AuthContext + auth pages + gates  
3. **Dashboard (ACC-MOD-03)** — Role-specific dashboard + nav groups  

Each layer leaves the app buildable and navigable; existing feature routes stay reachable.

---

## §2 Foundation (ACC-MOD-01)

### AppShell chrome

| Element | Behavior |
| --- | --- |
| Sidebar | Desktop collapsible; mobile drawer. Permission-filtered groups/items |
| Top bar | Context area, notifications bell, user profile menu |
| Breadcrumbs | Page-supplied trail under top bar |
| Main content | Single scrollable content region |
| Notifications | Dropdown/panel from bell; mark read; link to related record when present |
| Profile menu | Profile, Change password, Logout |
| Footer | Light portal footer (product name / copyright) where appropriate |

### Navigation

- Group catalog follows ACC-MOD-03 §3.5: Main Dashboard, Customer Operations, Insurance Operations, Accident Operations, Claim Operations, Assessment, Investigation, Garage Network, Repair Operations, Finance, Communication, Reporting, Administration.
- Each item declares `requiredPermission`. Items and empty groups are hidden when unauthorized.
- Direct URL access without permission → `RoleGuard` redirects to `/403`.
- Existing feature routes that already exist stay linked; future module routes may link to current placeholders/operations sections until those modules are rebuilt.

### Shared UI kit (neutral operational)

Rewrite/replace kit components for consistent behavior (visual polish deferred):

- **Buttons / actions:** Save, Cancel, Edit, Delete, View, Submit, Approve, Reject (via `ActionButton` intents + base `Button`)
- **Forms:** TextInput, PasswordInput (show/hide), SearchInput, DatePicker, SelectDropdown, CheckboxField, TextArea
- **Feedback:** StatusBadge, AlertBanner, Toast, LoadingSpinner / PageLoader / TableSkeleton, EmptyState
- **Data:** DataTable, Pagination, FileUpload
- **Overlays:** ConfirmDialog
- **Page chrome:** PageHeader (title, description, primary/secondary actions)

### Page contract

Authenticated pages must:

1. Wrap with `AppShell` (or a thin layout helper that does)
2. Pass breadcrumbs
3. Use `PageHeader` for title + actions
4. Use kit form/table/dialog primitives (no one-off chrome)

### Responsive

- Sidebar → drawer below desktop breakpoint
- Tables horizontally scroll on narrow viewports
- Forms stack to single column on small screens
- Target: usable phone → desktop

### Requirements coverage

| ID | Coverage |
| --- | --- |
| ACC-FND-FR-001 | Common AppShell layout |
| ACC-FND-FR-002 | Permission-filtered navigation |
| ACC-FND-FR-003 | Responsive layout |
| ACC-FND-FR-004 | Breadcrumbs |
| ACC-FND-FR-005 | PageHeader titles/actions |
| ACC-FND-FR-006 | Shared form controls |
| ACC-FND-FR-007 | Shared table + pagination |
| ACC-FND-FR-008 | ConfirmDialog for destructive/important actions |

---

## §3 Authentication (ACC-MOD-02)

### Routes

| Page | Route |
| --- | --- |
| Login | `/login` |
| Customer Registration | `/register` |
| Email Verification | `/verify-email` |
| Forgot Password | `/forgot-password` |
| Reset Password | `/reset-password` |
| Account Pending | `/account-pending` |
| Access Denied | `/403` |
| Change password | `/profile` (reachable from profile menu) |

### Actors (mock)

Vehicle Owner (public registration), System Administrator, Insurance Staff roles, Garage Manager — seeded demo accounts. Staff are not creatable via public register.

### Login

**Fields:** Email, Password, Remember me, Show/hide password  
**Actions:** Sign In, Forgot Password, Create Account  
**Validation:** Email required + format; password required; clear error on invalid credentials  
**Gates:** Suspended → deny with message (no protected access); Pending → `/account-pending`

### Registration (customer only)

**Fields:** First name, Middle name (optional), Last name, Email, Phone, Password, Confirm password, Terms/privacy agreement  
**Rules:** No role picker for admin/staff; always create Vehicle Owner (or equivalent customer role); unique email; does not grant staff permissions. Staff accounts are created or invited only by authorized administrators. **Registration creates a customer account only — it does not mean the customer is insured.** A customer becomes insured only after the insurer accepts the risk, creates the insurance policy, and satisfies that policy’s activation requirements (Policy Management; later module).

### Mock auth behaviors

| Capability | Mock behavior |
| --- | --- |
| Authenticate | Match email/password against seeded + registered accounts |
| Email verification | Token/query flow on `/verify-email`; unverified accounts cannot access protected pages until verified (redirect to `/verify-email`) |
| Password recovery | Forgot → mock token → `/reset-password` |
| Change password | Authenticated user updates password in client store |
| Activate / suspend | Account status field; Suspended blocked from protected routes |
| Logout | Clear session; redirect to `/login` |
| Remember me | Persist email preference |

### AuthContext responsibilities

- Current user, account status, roles, effective permissions
- `login`, `logout`, `register`, `verifyEmail`, `requestPasswordReset`, `resetPassword`, `changePassword`
- `hasPermission`, session hydration from storage
- Suspended/pending enforcement helpers used by `RoleGuard`

### RoleGuard

- Unauthenticated → `/login`
- Suspended → login denial / no protected content
- Pending → `/account-pending`
- Missing permission → `/403`

### Business rules

- Unique email
- Suspended cannot access protected pages
- Registration does not grant staff permissions
- Staff accounts must be created or invited by authorized administrators
- Registering a customer does not create insurance coverage or an active policy
- Account status (Pending/Active/Suspended) governs application access only, not insured status
- Password recovery uses verified token process (mock)
- Users only access authorized areas

### Requirements coverage

| ID | Coverage |
| --- | --- |
| ACC-AUTH-FR-001 | Login |
| ACC-AUTH-FR-002 | Customer register |
| ACC-AUTH-FR-003 | Email verification |
| ACC-AUTH-FR-004 | Password recovery |
| ACC-AUTH-FR-005 | Change password |
| ACC-AUTH-FR-006 | Activation/suspension status |
| ACC-AUTH-FR-007 | Secure logout (client session clear) |
| ACC-AUTH-FR-008 | No unauthorized role selection on register |

---

## §4 Dashboard & Navigation (ACC-MOD-03)

### Role-specific dashboards

Mock dashboard config returns widgets filtered by role/permissions:

| Role | Primary overview |
| --- | --- |
| System Administrator | Users, roles, system activity |
| Insurance Officer | Claims, pending approvals, policies |
| Damage Assessor | Assigned assessments, pending reviews |
| Fraud Investigator | Flagged cases, investigations |
| Garage Manager | Repair assignments, quotations, progress |
| Payment Administrator | Approved settlements, payment status |
| Vehicle Owner | Own claims, policies, repairs (customer view) |

### Dashboard components

- Summary statistics (permission-gated cards)
- Charts/graphs (mock series)
- Pending task list
- Recent activities
- Recent claims
- Notifications (shell + optional dashboard panel)
- Quick actions (permission-gated)
- Date filters (preset + custom range)
- Refresh reloads mock dashboard payload

### Navigation groups

Same catalog as Foundation; visibility strictly permission-based. Shortcuts on the dashboard deep-link into authorized areas only.

### Requirements coverage

| ID | Coverage |
| --- | --- |
| ACC-DASH-FR-001 | Role-specific dashboard config |
| ACC-DASH-FR-002 | Authorized operational statistics |
| ACC-DASH-FR-003 | Pending tasks |
| ACC-DASH-FR-004 | Recent activities |
| ACC-DASH-FR-005 | Navigation shortcuts / quick actions |
| ACC-DASH-FR-006 | Date-based filtering |
| ACC-DASH-FR-007 | Refresh updates displayed information |

---

## §5 Data flow & error handling

### Data flow

1. User authenticates → AuthContext persists session + permissions  
2. AppShell requests nav/notification config with `userId` + `permissions`  
3. Dashboard page requests dashboard config with same auth context + date range  
4. API routes return mock data filtered to permitted widgets/items  
5. UI hides unauthorized chrome; RoleGuard blocks unauthorized routes  

### Error handling

| Case | UX |
| --- | --- |
| Validation errors | Inline field errors |
| Invalid credentials | Form-level AlertBanner |
| Suspended account | Explicit denial message; no app access |
| Pending account | Redirect to `/account-pending` |
| Forbidden route | `/403` |
| Mock API failure | AlertBanner + retry/refresh |
| Destructive actions | ConfirmDialog before commit |
| Success | Toast or inline success banner |

### Security notes (frontend mock)

- Passwords stored only in client mock store (not production-safe; acceptable for this slice)
- No privilege escalation via register
- Permission checks in both nav rendering and RoleGuard
- Later real backend must replace client trust model

---

## §6 Testing & acceptance

### Manual acceptance (ACC-MOD-01–03)

- [ ] All authorized portal pages use consistent AppShell layout  
- [ ] Unauthorized nav items are not displayed  
- [ ] Shared kit controls behave consistently across auth + dashboard  
- [ ] Layout usable on phone and desktop  
- [ ] Login / register / verify / forgot / reset / pending / 403 flows work  
- [ ] Suspended user cannot enter protected pages  
- [ ] Customer register cannot select staff roles  
- [ ] Each seeded staff role sees an appropriate dashboard  
- [ ] Date filter + refresh update dashboard content  
- [ ] Existing claims/repairs/admin/marketing pages still open and function under new shell/auth  

### Verification commands

- `npm run lint`  
- `npm run build`  

---

## File / module map (rewrite targets)

| Area | Primary paths |
| --- | --- |
| Shell | `app/components/layout/AppShell.tsx` (+ related layout pieces) |
| UI kit | `app/components/ui/*` |
| Auth UI | `app/components/auth/*`, `app/login`, `register`, `verify-email`, `forgot-password`, `reset-password`, `account-pending`, `403` |
| Auth state | `app/context/AuthContext.tsx` |
| Guards | `app/components/auth/RoleGuard.tsx` |
| Dashboard | `app/dashboard/page.tsx`, `app/lib/dashboard-types.ts`, `app/api/dashboard/route.ts` |
| API client | `app/lib/api-client.ts` |
| Notifications | `app/context/NotificationContext.tsx`, `app/api/notifications/route.ts` |

Shared assets to retain: `public/images/*`, brand logo usage, existing feature page bodies.

## Risks

| Risk | Mitigation |
| --- | --- |
| Shell rewrite breaks feature pages | Keep AppShell props stable; adapter wrappers if needed; smoke-test claims/repairs/admin |
| AuthContext API churn | Preserve method names used by existing pages; alias permissions during transition |
| Oversized dashboard page | Split presentational widgets during rewrite; keep mock API contract clear |
| Scope creep into modules 4–21 | Stub nav only; do not build user/role/customer CRUD in this slice |

## Success criteria

- ACC-FND / ACC-AUTH / ACC-DASH functional requirements above are met in the frontend mock  
- Existing non-1–3 pages still work under new foundation/auth  
- Neutral operational UI is consistent; visual brand polish explicitly deferred  
- App builds and key flows pass manual acceptance  

## Follow-on slices (parked)

1. Modules 4–5 — Users, Roles & Permissions  
2. Modules 6–9 — Customers, Vehicles, Policies, Premiums  
3. Modules 10–14 — Accidents, Evidence, AI Assessment, Claims, Fraud  
4. Modules 15–18 — Garages, Repairs, Settlements, Payments  
5. Modules 19–21 — Notifications, Reporting, Audit  
