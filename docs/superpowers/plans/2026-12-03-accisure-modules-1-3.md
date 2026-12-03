# AcciSure Modules 1–3 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Clean-slate rewrite of Application Foundation, Authentication, and role-specific Dashboard (ACC-MOD-01–03) in `accisure-frontend` with client/mock auth, while keeping existing claims/repairs/admin/marketing page bodies working under the new AppShell and auth guards.

**Architecture:** Layered strangler — (1) neutral UI kit + AppShell + permission-filtered nav, (2) AuthContext + auth pages + RoleGuard, (3) role-specific dashboard. Auth/permission pure logic is extracted for unit tests. Existing feature pages remount under the new shell without rewriting their business UI.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS 4, lucide-react, Vitest (new) for auth/permission unit tests, existing Next.js mock routes under `app/api/*`.

## Global Constraints

- Frontend only + client/mock auth (localStorage); no real backend
- Neutral operational UI first — no premium visual redesign in this slice
- Preserve AuthContext public method names used by existing pages (`login`, `registerCustomer`, `verifyEmail`, `requestPasswordReset`, `resetPassword`, `changePassword`, `logout`, `hasPermission`, admin helpers)
- Preserve `AppShell` prop surface: `breadcrumbs?`, `navigationGroupsOverride?`, `notificationsOverride?`, `children`
- Keep claims/repairs/admin/marketing page content; wire shell/auth only
- Do not implement Modules 4–21 CRUD features
- Spec: `docs/superpowers/specs/2026-12-03-accisure-modules-1-3-design.md`
- After each task: `npm run lint` and `npm run build` must pass (or note exact failures fixed before commit)

## File map

| Responsibility | Path |
| --- | --- |
| Auth pure helpers | `app/lib/auth-core.ts` (create) |
| Auth store/context | `app/context/AuthContext.tsx` |
| Role guard | `app/components/auth/RoleGuard.tsx` |
| Auth shell | `app/components/auth/AuthPageShell.tsx` |
| App shell | `app/components/layout/AppShell.tsx` |
| UI kit | `app/components/ui/*` |
| Auth pages | `app/login`, `register`, `verify-email`, `forgot-password`, `reset-password`, `account-pending`, `403` |
| Profile / change password | `app/profile/page.tsx` |
| Dashboard | `app/dashboard/page.tsx` (+ optional `app/components/dashboard/*` splits) |
| Dashboard types/API | `app/lib/dashboard-types.ts`, `app/api/dashboard/route.ts`, `app/lib/api-client.ts` |
| Auth unit tests | `app/lib/auth-core.test.ts` |
| Vitest config | `vitest.config.ts`, `package.json` scripts |

---

### Task 1: Add Vitest + extract `auth-core`

**Files:**
- Create: `vitest.config.ts`
- Create: `app/lib/auth-core.ts`
- Create: `app/lib/auth-core.test.ts`
- Modify: `package.json`
- Modify: `app/context/AuthContext.tsx` (re-export from auth-core; keep behavior)

**Interfaces:**
- Consumes: existing `Permission`, `UserRole`, `UserAccount` shapes from AuthContext (move types into `auth-core` or keep types in AuthContext and import permissions maps into auth-core — prefer moving pure types + `ROLE_PERMISSIONS`, `normalizePermission`, `resolveEffectivePermissions`, email validation helpers into `auth-core`)
- Produces:
  - `normalizePermission(permission: Permission): Permission`
  - `resolveEffectivePermissions(account: Pick<UserAccount, "role" | "roles" | "customPermissions">): Permission[]`
  - `isValidEmail(email: string): boolean`
  - `canAccessProtectedApp(account: Pick<UserAccount, "status" | "emailVerified">): { ok: boolean; redirectTo?: string; error?: string }`

- [ ] **Step 1: Install Vitest and add config**

```bash
cd D:\AcciSure\accisure-frontend
npm install -D vitest
```

`vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    include: ["app/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
```

Add script to `package.json`: `"test": "vitest run"`.

- [ ] **Step 2: Write failing tests for auth-core**

`app/lib/auth-core.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import {
  canAccessProtectedApp,
  isValidEmail,
  normalizePermission,
  resolveEffectivePermissions,
} from "./auth-core";

describe("normalizePermission", () => {
  it("maps legacy aliases", () => {
    expect(normalizePermission("view:dashboard")).toBe("dashboard:view");
    expect(normalizePermission("manage:users")).toBe("user:manage");
  });
});

describe("resolveEffectivePermissions", () => {
  it("merges role permissions without duplicates", () => {
    const perms = resolveEffectivePermissions({
      role: "Garage Manager",
      roles: ["Garage Manager"],
      customPermissions: ["report:view"],
    });
    expect(perms).toContain("repair:manage");
    expect(perms).toContain("report:view");
    expect(new Set(perms).size).toBe(perms.length);
  });

  it("does not grant admin perms to Vehicle Owner", () => {
    const perms = resolveEffectivePermissions({
      role: "Vehicle Owner",
      roles: ["Vehicle Owner"],
    });
    expect(perms).not.toContain("user:manage");
    expect(perms).not.toContain("role:manage");
  });
});

describe("isValidEmail", () => {
  it("accepts valid and rejects invalid", () => {
    expect(isValidEmail("a@b.co")).toBe(true);
    expect(isValidEmail("bad")).toBe(false);
    expect(isValidEmail("")).toBe(false);
  });
});

describe("canAccessProtectedApp", () => {
  it("blocks suspended", () => {
    const r = canAccessProtectedApp({
      status: "Suspended",
      emailVerified: true,
    });
    expect(r.ok).toBe(false);
    expect(r.redirectTo).toBe("/login");
  });

  it("sends unverified to verify-email", () => {
    const r = canAccessProtectedApp({
      status: "Pending",
      emailVerified: false,
    });
    expect(r.ok).toBe(false);
    expect(r.redirectTo).toBe("/verify-email");
  });

  it("sends pending verified to account-pending", () => {
    const r = canAccessProtectedApp({
      status: "Pending",
      emailVerified: true,
    });
    expect(r.ok).toBe(false);
    expect(r.redirectTo).toBe("/account-pending");
  });

  it("allows active verified", () => {
    expect(
      canAccessProtectedApp({ status: "Active", emailVerified: true }).ok
    ).toBe(true);
  });
});
```

- [ ] **Step 3: Run tests — expect FAIL (module missing)**

Run: `npm test`  
Expected: FAIL resolving `./auth-core` or missing exports.

- [ ] **Step 4: Implement `app/lib/auth-core.ts`**

Move/define permission aliases, `ROLE_PERMISSIONS`, `normalizePermission`, `resolveEffectivePermissions`, plus:

```ts
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function canAccessProtectedApp(account: {
  status: "Active" | "Pending" | "Suspended";
  emailVerified: boolean;
}): { ok: boolean; redirectTo?: string; error?: string } {
  if (account.status === "Suspended") {
    return {
      ok: false,
      redirectTo: "/login",
      error:
        "This account has been suspended and cannot access the application.",
    };
  }
  if (!account.emailVerified) {
    return { ok: false, redirectTo: "/verify-email" };
  }
  if (account.status === "Pending") {
    return { ok: false, redirectTo: "/account-pending" };
  }
  return { ok: true };
}
```

Keep `Permission` / `UserRole` / `UserAccount` type exports coherent: either define in `auth-core` and re-export from `AuthContext`, or import types into `auth-core` from a thin `app/lib/auth-types.ts`. Prefer `auth-types.ts` + `auth-core.ts` if `AuthContext.tsx` stays large.

- [ ] **Step 5: Run tests — expect PASS**

Run: `npm test`  
Expected: all auth-core tests PASS.

- [ ] **Step 6: Point AuthContext at auth-core**

Replace local copies of `normalizePermission` / `resolveEffectivePermissions` / `ROLE_PERMISSIONS` with imports/re-exports from `auth-core` (or `auth-types` + `auth-core`). Do not change login/register behavior yet.

- [ ] **Step 7: Commit**

```bash
git add package.json package-lock.json vitest.config.ts app/lib/auth-core.ts app/lib/auth-core.test.ts app/lib/auth-types.ts app/context/AuthContext.tsx
git commit -m "Extract auth-core helpers and add Vitest coverage."
```

---

### Task 2: Rewrite AuthContext (clean-slate, same public API)

**Files:**
- Modify: `app/context/AuthContext.tsx`
- Modify: `app/lib/auth-core.test.ts` (add register/login rule tests if pure helpers added)
- Test: `npm test`, then smoke via `npm run build`

**Interfaces:**
- Consumes: `auth-core` helpers; localStorage key `accisure_auth_store_v2` (keep key to avoid wiping demo users mid-dev, or bump to `v3` only if seed shape changes — document choice in commit)
- Produces (unchanged public surface):

```ts
interface AuthContextValue {
  accounts: UserAccount[];
  currentUser: UserAccount | null;
  effectivePermissions: Permission[];
  pendingEmail: string | null;
  rememberedEmail: string | null;
  isHydrated: boolean;
  hasPermission: (permission: Permission) => boolean;
  login: (email: string, password: string, rememberMe?: boolean) => AuthActionResult;
  registerCustomer: (payload: RegistrationPayload) => AuthActionResult;
  createAccountByAdmin: (payload: AdminCreateAccountPayload) => AuthActionResult;
  updateAccountAccess: (
    accountId: string,
    roles: UserRole[],
    customPermissions: Permission[]
  ) => AuthActionResult;
  verifyEmail: (email: string, code: string) => AuthActionResult;
  resendVerification: (email: string) => AuthActionResult;
  requestPasswordReset: (email: string) => AuthActionResult;
  resetPassword: (email: string, code: string, newPassword: string) => AuthActionResult;
  changePassword: (currentPassword: string, newPassword: string) => AuthActionResult;
  updateAccountStatus: (accountId: string, status: AccountStatus) => AuthActionResult;
  logout: () => void;
}
```

- [ ] **Step 1: Rewrite store + seed accounts**

Keep seeded demos for: System Administrator, Insurance Officer, Damage Assessor, Fraud Investigator, Garage Manager, Payment Administrator, Vehicle Owner (and Insurance Staff if still referenced). Each seed: unique email, known password documented in README or login page helper text if already present.

Rules to enforce in implementation:
- `registerCustomer` always assigns `Vehicle Owner` only — ignore any role field if somehow passed
- Unique email (case-insensitive)
- Suspended login returns error, no session
- Unverified / Pending login sets `pendingEmail`, no session, `redirectTo` `/verify-email` or `/account-pending`
- Active verified login sets `currentUserId`
- Logout clears `currentUserId`

- [ ] **Step 2: Add pure unit tests for registration role lock**

In `auth-core.ts` (or small helper):

```ts
export function customerRegistrationRole(): "Vehicle Owner" {
  return "Vehicle Owner";
}
```

Test: `expect(customerRegistrationRole()).toBe("Vehicle Owner")`.

`registerCustomer` must call this — never accept client-supplied staff roles.

- [ ] **Step 3: Run `npm test` and `npm run build`**

Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git commit -m "Rewrite AuthContext mock store while preserving public API."
```

---

### Task 3: Rewrite RoleGuard

**Files:**
- Modify: `app/components/auth/RoleGuard.tsx`

**Interfaces:**
- Consumes: `useAuth()`, `canAccessProtectedApp` from auth-core
- Produces: same `RoleGuardProps { requiredPermission?: Permission; children }`

- [ ] **Step 1: Rewrite guard using `canAccessProtectedApp`**

Behavior:
1. Wait for `isHydrated`
2. No user → `/login`
3. Else use `canAccessProtectedApp(currentUser)` for status/verification redirects
4. If `requiredPermission` missing → `/403`
5. Show `PageLoader` while redirecting

- [ ] **Step 2: Build**

Run: `npm run build`  
Expected: PASS.

- [ ] **Step 3: Commit**

```bash
git commit -m "Rewrite RoleGuard around shared access rules."
```

---

### Task 4: Neutral UI kit rewrite

**Files:**
- Modify (all under `app/components/ui/`): `Button.tsx`, `FormControls.tsx`, `StatusBadge.tsx`, `AlertBanner.tsx`, `LoadingState.tsx`, `EmptyState.tsx`, `DataTable.tsx`, `Pagination.tsx`, `FileUpload.tsx`, `ConfirmDialog.tsx`, `PageHeader.tsx`, `ToastProvider.tsx`, `DateRangeFilter.tsx`, `DashboardChartCard.tsx`, `index.ts`

**Interfaces:**
- Consumes: existing export names from `app/components/ui/index.ts`
- Produces: same named exports; keep prop types compatible so claims/repairs pages compile

- [ ] **Step 1: Inventory exports**

Confirm `index.ts` still exports every symbol listed in the design kit (ActionButton intents Save/Cancel/Edit/Delete/View/Submit/Approve/Reject, SearchInput, DatePicker, SelectDropdown, StatusBadge, DataTable, Pagination, FileUpload, ConfirmDialog, AlertBanner, Toast, loaders, EmptyState, PageHeader).

- [ ] **Step 2: Rewrite components for neutral ops UI**

Guidelines:
- Clear borders, simple focus rings, consistent spacing
- No decorative purple glow / heavy glass
- Forms: labeled fields, inline `error` string support
- `PasswordInput`: show/hide toggle
- `ConfirmDialog`: intent variants for delete vs approve
- `DataTable` + `Pagination`: horizontal scroll wrapper on small screens
- Keep TypeScript props backward compatible

- [ ] **Step 3: Build**

Run: `npm run build`  
Expected: PASS (fix any call-site type breaks).

- [ ] **Step 4: Commit**

```bash
git commit -m "Rewrite shared UI kit for neutral operational foundation."
```

---

### Task 5: Rewrite AppShell + AuthPageShell

**Files:**
- Modify: `app/components/layout/AppShell.tsx`
- Modify: `app/components/auth/AuthPageShell.tsx`
- Modify: `app/components/layout/BrandLogo.tsx` (only if needed for shell)

**Interfaces:**
- Consumes: `useAuth`, `useNotifications`, `fetchAuthorizedDashboard` (for nav groups), UI kit ConfirmDialog/ActionButton/StatusBadge/Toast
- Produces:

```ts
export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface AppShellProps {
  breadcrumbs?: BreadcrumbItem[];
  navigationGroupsOverride?: NavigationGroupConfig[];
  notificationsOverride?: DashboardNotification[];
  children: React.ReactNode;
}
```

- [ ] **Step 1: Rewrite AppShell structure**

Must include:
1. Sidebar — collapsible desktop, drawer mobile; render `navigationGroups` filtered client-side as defense-in-depth (API already filters)
2. Top bar — notifications bell + profile menu (Profile → `/profile`, Change password → `/profile`, Logout with ConfirmDialog)
3. Breadcrumbs from props
4. Main content children
5. Light footer
6. Notification panel: list, mark read, link when `href` present

Keep fetching nav via existing dashboard API when override not provided (same as today).

- [ ] **Step 2: Rewrite AuthPageShell**

Neutral split/centered layout for auth routes; brand visible; form slot as `children`. No need for premium photography polish — keep existing images optional/subtle.

- [ ] **Step 3: Build + quick route compile check**

Run: `npm run build`  
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git commit -m "Rewrite AppShell and AuthPageShell for ACC-MOD-01."
```

---

### Task 6: Rewrite auth pages (ACC-MOD-02)

**Files:**
- Modify: `app/login/page.tsx`
- Modify: `app/register/page.tsx`
- Modify: `app/verify-email/page.tsx`
- Modify: `app/forgot-password/page.tsx`
- Modify: `app/reset-password/page.tsx`
- Modify: `app/account-pending/page.tsx`
- Modify: `app/403/page.tsx`
- Modify: `app/profile/page.tsx` (change password UI)

**Interfaces:**
- Consumes: AuthContext methods + UI kit form controls + AuthPageShell
- Produces: routes matching design table exactly

- [ ] **Step 1: Login page**

Fields: email, password, remember me, show/hide password.  
Buttons: Sign In, links to Forgot Password + Create Account.  
Validate with `isValidEmail`; show `AlertBanner` on failure; honor `result.redirectTo`.

- [ ] **Step 2: Register page**

Customer fields only — **no role selector**.  
Confirm password + terms checkbox required.  
Call `registerCustomer` only.

- [ ] **Step 3: Verify / forgot / reset / pending / 403**

- Verify: email + code; resend support  
- Forgot: email → show mock recovery info / redirect with code handling as current UX pattern  
- Reset: email + code + new password  
- Pending: explain waiting for activation; logout  
- 403: Access denied + link home/dashboard  

- [ ] **Step 4: Profile change password**

Use `changePassword(current, next)`; success toast; errors inline.

- [ ] **Step 5: Build**

Run: `npm run build`  
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git commit -m "Rewrite authentication pages for ACC-MOD-02."
```

---

### Task 7: Align dashboard API nav groups + role widgets (ACC-MOD-03)

**Files:**
- Modify: `app/api/dashboard/route.ts`
- Modify: `app/lib/dashboard-types.ts` (only if new fields needed — prefer none)
- Modify: `app/lib/api-client.ts` (keep `fetchAuthorizedDashboard` signature)

**Interfaces:**
- Consumes: POST body `{ userId, fullName, roles, permissions, from, to, timezone }`
- Produces: `DashboardConfigResponse` with permission-filtered `navigationGroups`, `summaryCards`, `charts`, `pendingTasks`, `recentActivities`, `recentClaims`, `quickActions`, `notifications`

- [ ] **Step 1: Ensure nav groups match ACC-MOD-03 §3.5 labels**

Groups: Main Dashboard, Customer Operations, Insurance Operations, Accident Operations, Claim Operations, Assessment, Investigation, Garage Network, Repair Operations, Finance, Communication, Reporting, Administration.

Items point at existing routes where available (`/dashboard`, `/claims`, `/claims/new`, `/repairs`, `/admin/users`, `/operations/...`, `/profile`, etc.). Do not create Module 4–21 CRUD pages.

- [ ] **Step 2: Ensure widgets are role-meaningful**

Filter all widget arrays by `permissions` set. Admin-heavy cards only for `user:manage` / `audit:view`; claim cards for claim perms; garage/repair for repair perms; payment for payment perms; owner sees own-claim oriented cards.

- [ ] **Step 3: Build**

Run: `npm run build`  
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git commit -m "Align dashboard API navigation and role widgets with ACC-MOD-03."
```

---

### Task 8: Rewrite dashboard page

**Files:**
- Modify: `app/dashboard/page.tsx`
- Create (optional, preferred if page stays huge):  
  - `app/components/dashboard/SummaryCards.tsx`  
  - `app/components/dashboard/PendingTasksPanel.tsx`  
  - `app/components/dashboard/RecentActivityPanel.tsx`  
  - `app/components/dashboard/RecentClaimsPanel.tsx`  
  - `app/components/dashboard/QuickActionsPanel.tsx`

**Interfaces:**
- Consumes: `RoleGuard`, `AppShell`, `fetchAuthorizedDashboard`, `DateRangeFilter`, UI kit
- Produces: role-specific dashboard UX satisfying ACC-DASH-FR-001–007

- [ ] **Step 1: Rewrite page composition**

Structure:
1. `RoleGuard` with `dashboard:view`
2. `AppShell` breadcrumbs `[{ label: "Dashboard" }]`
3. `PageHeader` with title + Refresh action
4. `DateRangeFilter` → refetch with `from`/`to`
5. Summary cards grid
6. Charts row (`DashboardChartCard`)
7. Pending tasks + recent activity
8. Recent claims table (`DataTable` + `Pagination` if long)
9. Quick actions
10. Empty/loading/error states via kit

- [ ] **Step 2: Refresh + date filter**

Changing date range or clicking Refresh must re-call `fetchAuthorizedDashboard` and replace widget state.

- [ ] **Step 3: Build**

Run: `npm run build`  
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git commit -m "Rewrite role-specific dashboard for ACC-MOD-03."
```

---

### Task 9: Wire existing feature pages + smoke acceptance

**Files:**
- Modify only if needed for AppShell/Auth import breaks:  
  `app/claims/page.tsx`, `app/claims/new/page.tsx`, `app/repairs/page.tsx`, `app/admin/users/page.tsx`, `app/operations/**`, `app/profile/page.tsx`, marketing pages under `app/page.tsx` etc. (content preserved)

- [ ] **Step 1: Grep for broken imports**

```bash
rg "from \"@/app/components/ui\"|from \"@/app/context/AuthContext\"|AppShell|RoleGuard" app --glob "*.tsx"
```

Fix any renamed exports.

- [ ] **Step 2: Manual acceptance checklist (dev server)**

Run: `npm run dev`

Verify:
- [ ] Login / logout  
- [ ] Register has no role picker; creates Vehicle Owner  
- [ ] Suspended seed (if present) cannot enter app  
- [ ] Unauthorized nav hidden; `/admin/users` as non-admin → `/403`  
- [ ] Each major role dashboard loads distinct widgets  
- [ ] Claims / repairs / admin / marketing still render  
- [ ] Mobile: sidebar drawer works  

- [ ] **Step 3: Final lint + test + build**

```bash
npm test
npm run lint
npm run build
```

Expected: all PASS.

- [ ] **Step 4: Commit**

```bash
git commit -m "Wire feature pages to Modules 1-3 foundation and verify acceptance."
```

---

## Spec coverage check

| Spec area | Task |
| --- | --- |
| ACC-FND-FR-001–008 layout/kit | Tasks 4–5 |
| ACC-AUTH-FR-001–008 | Tasks 1–3, 6 |
| ACC-DASH-FR-001–007 | Tasks 7–8 |
| Existing pages preserved | Task 9 |
| Neutral UI / no Modules 4–21 | Global constraints + Tasks 7–9 |

## Execution handoff

Plan complete and saved to `docs/superpowers/plans/2026-12-03-accisure-modules-1-3.md`.

**Two execution options:**

1. **Subagent-Driven (recommended)** — fresh subagent per task, review between tasks  
2. **Inline Execution** — run tasks in this session with checkpoints  

Which approach?
