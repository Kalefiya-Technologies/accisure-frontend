# Tenant Lifecycle Domain Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the Company Administrator role, tenant company records, and the pure rules for suspension, invitations, products, and branches.

**Architecture:** Keep `canAccessProtectedApp` pure and pass company suspension in from callers. Store companies, subscriptions, products, branches, and settings on the platform-onboarding state. Approval creates an Active company, a Standard subscription, and a Company Administrator invitation. Marking a branch inactive keeps the record.

**Tech Stack:** Next.js frontend, TypeScript, Vitest, existing `auth-core` and `platform-onboarding-core` modules.

## Global Constraints

- Application references stay `APP-ETH-2026-NNN`.
- The first approval invitation role is `Company Administrator`.
- Account creation waits until `/activate-account`. This plan does not build that page.
- Branch status is `Active` or `Inactive`. Inactive branches are not deleted.
- A `Past due` subscription does not suspend the company.
- There is no Platform Staff role and no External Surveyor role.
- Company suspension is separate from account status `Suspended`.
- `canAccessProtectedApp` does not read React context or localStorage.
- This plan does not collect payment, send mail, or open policyholder and claim files from the platform role.
- Company users cannot be assigned `Platform Administrator`, `System Administrator`, `Traffic Police`, `Insurer Applicant`, or `Vehicle Owner`.

This plan is the domain slice. The public application, separate sign-in pages, company screens, and platform screens are later plans. They consume the interfaces produced here.

---

### Task 1: Company Administrator role

**Files:**
- Modify: `app/lib/auth-types.ts`
- Modify: `app/lib/auth-core.ts`
- Test: `app/lib/auth-core.test.ts`

**Interfaces:**
- Consumes: existing `ROLE_PERMISSIONS["Insurance Officer"]` and `isInsurerWorkspaceRole`
- Produces: role `"Company Administrator"`; permissions `company-user:manage`, `company-settings:manage`, `company-branch:manage`, `company-product:manage`, `company-audit:view`; `homePathForRoles(["Company Administrator"])` returns `"/dashboard"`

- [ ] **Step 1: Write the failing test**

Add this test to `describe("homePathForRoles")` in `app/lib/auth-core.test.ts`, and add a new `describe` after it:

```ts
it("sends a company administrator to the company dashboard", () => {
  expect(homePathForRoles(["Company Administrator"])).toBe("/dashboard");
});
```

```ts
describe("Company Administrator permissions", () => {
  it("includes company management and the insurance officer portal", () => {
    const permissions = resolveEffectivePermissions({
      role: "Company Administrator",
      roles: ["Company Administrator"],
    });
    expect(permissions).toEqual(
      expect.arrayContaining([
        "policy:view",
        "claim:view",
        "company-user:manage",
        "company-settings:manage",
        "company-branch:manage",
        "company-product:manage",
        "company-audit:view",
      ])
    );
    expect(permissions).not.toContain("user:manage");
    expect(permissions).not.toContain("role:manage");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run app/lib/auth-core.test.ts`
Expected: FAIL because `Company Administrator` is not a `UserRole`.

- [ ] **Step 3: Write the minimal implementation**

In `app/lib/auth-types.ts`, add `"Company Administrator"` to `UserRole` after `"Insurance Officer"`.

Add these members to the `Permission` union:

```ts
| "company-user:manage"
| "company-settings:manage"
| "company-branch:manage"
| "company-product:manage"
| "company-audit:view"
```

In `app/lib/auth-core.ts`, add `"Company Administrator"` to `INSURER_WORKSPACE_ROLES`.

Add this entry to `ROLE_PERMISSIONS` immediately after `"Insurance Officer"`:

```ts
"Company Administrator": [
  "dashboard:view",
  "customer:view",
  "customer:create",
  "customer:edit",
  "customer:verify",
  "customer:manage-status",
  "vehicle:view",
  "vehicle:create",
  "vehicle:edit",
  "vehicle:verify",
  "policy:view",
  "policy:create",
  "policy:edit",
  "policy:activate",
  "policy:cancel",
  "premium:view",
  "premium:create",
  "premium:record-payment",
  "premium:waive",
  "premium:cancel",
  "accident:view",
  "accident:create",
  "accident:edit",
  "accident:review",
  "police:view",
  "police:refer",
  "claim:view",
  "claim:create",
  "claim:edit",
  "claim:evaluate",
  "claim:review",
  "claim:approve",
  "claim:assign",
  "repair:manage",
  "notification:view",
  "report:view",
  "profile:password",
  "company-user:manage",
  "company-settings:manage",
  "company-branch:manage",
  "company-product:manage",
  "company-audit:view",
],
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run app/lib/auth-core.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app/lib/auth-types.ts app/lib/auth-core.ts app/lib/auth-core.test.ts
git commit -m "feat: add the company administrator role"
```

---

### Task 2: Roles a company may assign

**Files:**
- Modify: `app/lib/auth-core.ts`
- Test: `app/lib/auth-core.test.ts`

**Interfaces:**
- Consumes: `UserRole`
- Produces: `export function companyAssignableRoles(): UserRole[]`

- [ ] **Step 1: Write the failing test**

```ts
describe("companyAssignableRoles", () => {
  it("returns only staff roles for the signed-in company", () => {
    expect(companyAssignableRoles()).toEqual([
      "Company Administrator",
      "Insurance Officer",
      "Underwriter",
      "Damage Assessor",
      "Fraud Investigator",
      "Settlement Approver",
      "Garage Manager",
      "Payment Administrator",
      "Recovery Officer",
      "Tender Officer",
      "Customer Service",
      "Auditor",
      "Management",
    ]);
    expect(companyAssignableRoles()).not.toContain("Traffic Police");
    expect(companyAssignableRoles()).not.toContain("Platform Administrator");
    expect(companyAssignableRoles()).not.toContain("Vehicle Owner");
  });
});
```

Import `companyAssignableRoles` from `./auth-core` in the test file.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run app/lib/auth-core.test.ts`
Expected: FAIL with `companyAssignableRoles` is not exported.

- [ ] **Step 3: Write the minimal implementation**

Add this export after `isInsurerWorkspaceRole` in `app/lib/auth-core.ts`:

```ts
const COMPANY_ASSIGNABLE_ROLES: UserRole[] = [
  "Company Administrator",
  "Insurance Officer",
  "Underwriter",
  "Damage Assessor",
  "Fraud Investigator",
  "Settlement Approver",
  "Garage Manager",
  "Payment Administrator",
  "Recovery Officer",
  "Tender Officer",
  "Customer Service",
  "Auditor",
  "Management",
];

export function companyAssignableRoles(): UserRole[] {
  return [...COMPANY_ASSIGNABLE_ROLES];
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run app/lib/auth-core.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app/lib/auth-core.ts app/lib/auth-core.test.ts
git commit -m "feat: limit roles a company administrator can assign"
```

---

### Task 3: Pure company-suspension check

**Files:**
- Modify: `app/lib/auth-core.ts`
- Test: `app/lib/auth-core.test.ts`

**Interfaces:**
- Consumes: `canAccessProtectedApp(account)`
- Produces: `canAccessProtectedApp(account, options?: { companySuspended?: boolean })`

- [ ] **Step 1: Write the failing test**

```ts
describe("canAccessProtectedApp company suspension", () => {
  const account = {
    status: "Active" as const,
    emailVerified: true,
    phoneVerified: true,
  };

  it("blocks a company user while the company is suspended and leaves the account active", () => {
    const access = canAccessProtectedApp(account, { companySuspended: true });
    expect(access.ok).toBe(false);
    expect(access.redirectTo).toBe("/login?state=company-suspended");
    expect(access.error).toBe(
      "This insurance company is suspended. Company users cannot sign in until a Platform Administrator reactivates it."
    );
    expect(account.status).toBe("Active");
  });

  it("keeps an individually suspended account on the account-suspension result", () => {
    const access = canAccessProtectedApp(
      { ...account, status: "Suspended" },
      { companySuspended: false }
    );
    expect(access.ok).toBe(false);
    expect(access.redirectTo).toBe("/login");
  });
});
```

Import `canAccessProtectedApp` in the test file.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run app/lib/auth-core.test.ts`
Expected: FAIL because the second argument is ignored and `access.ok` is true.

- [ ] **Step 3: Write the minimal implementation**

Change the function in `app/lib/auth-core.ts` to:

```ts
export function canAccessProtectedApp(
  account: {
    status: "Active" | "Pending" | "Suspended";
    emailVerified: boolean;
    phoneVerified?: boolean;
  },
  options?: { companySuspended?: boolean }
): { ok: boolean; redirectTo?: string; error?: string } {
  if (options?.companySuspended) {
    return {
      ok: false,
      redirectTo: "/login?state=company-suspended",
      error:
        "This insurance company is suspended. Company users cannot sign in until a Platform Administrator reactivates it.",
    };
  }
  if (account.status === "Suspended") {
    return {
      ok: false,
      redirectTo: "/login",
      error:
        "This account has been suspended and cannot access the application.",
    };
  }
  if (!account.emailVerified && !account.phoneVerified) {
    return { ok: false, redirectTo: "/verify-otp" };
  }
  if (account.status === "Pending") {
    return { ok: false, redirectTo: "/account-pending" };
  }
  return { ok: true };
}
```

Do not import a React context into this file.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run app/lib/auth-core.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app/lib/auth-core.ts app/lib/auth-core.test.ts
git commit -m "feat: separate company suspension from account suspension"
```

---

### Task 4: Tenant records and inactive branches

**Files:**
- Modify: `app/lib/platform-onboarding-types.ts`
- Modify: `app/lib/platform-onboarding-core.ts`
- Test: `app/lib/platform-onboarding-core.test.ts`

**Interfaces:**
- Consumes: `PlatformOnboardingState`
- Produces:
  - `BranchStatus = "Active" | "Inactive"`
  - `TenantCompany`, `CompanyBranch`, `CompanyProduct`, `CompanySettings`, `CompanySubscription`
  - `export function activeBranches(branches: CompanyBranch[], companyId: string): CompanyBranch[]`
  - `export function markBranchInactive(branches: CompanyBranch[], branchId: string): CompanyBranch[]`
  - `export function normalizePlatformOnboarding(state: PlatformOnboardingState): PlatformOnboardingState`

- [ ] **Step 1: Write the failing test**

```ts
describe("tenant company records", () => {
  it("marks a branch inactive without deleting it", () => {
    const branches = [
      {
        id: "branch-1",
        companyId: "insurer-demo-001",
        name: "Head office",
        code: "HO",
        address: "Addis Ababa",
        status: "Active" as const,
      },
    ];
    const next = markBranchInactive(branches, "branch-1");
    expect(next).toHaveLength(1);
    expect(next[0].status).toBe("Inactive");
    expect(activeBranches(next, "insurer-demo-001")).toEqual([]);
  });

  it("adds active companies when stored onboarding data has no companies array", () => {
    const seed = createPlatformOnboardingSeed();
    const legacy = { ...seed } as PlatformOnboardingState;
    delete (legacy as { companies?: unknown }).companies;
    const normalized = normalizePlatformOnboarding(legacy);
    expect(normalized.companies.map((company) => company.id).sort()).toEqual(
      ["insurer-demo-001", "insurer-ethiosafe-demo"].sort()
    );
    expect(
      normalized.companies.every((company) => company.status === "Active")
    ).toBe(true);
  });
});
```

Import `activeBranches`, `markBranchInactive`, and `normalizePlatformOnboarding`.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run app/lib/platform-onboarding-core.test.ts`
Expected: FAIL because those exports do not exist.

- [ ] **Step 3: Write the minimal implementation**

Add the types to `app/lib/platform-onboarding-types.ts` and add `companies`, `branches`, `products`, `settings`, and `subscriptions` arrays to `PlatformOnboardingState`.

```ts
export type BranchStatus = "Active" | "Inactive";
export type CompanyLifecycleStatus = "Active" | "Suspended";
export type SubscriptionStatus = "Active" | "Past due" | "Cancelled";
export type CompanySuspensionReason =
  | "Subscription issue"
  | "Regulatory issue"
  | "Security issue"
  | "Administrative decision";

export interface TenantCompany {
  id: string;
  name: string;
  applicationId?: string;
  status: CompanyLifecycleStatus;
  suspensionReason?: CompanySuspensionReason;
  suspensionNote?: string;
  suspendedAt?: string;
  suspendedByAccountId?: string;
  reactivatedAt?: string;
}

export interface CompanyBranch {
  id: string;
  companyId: string;
  name: string;
  code: string;
  address: string;
  status: BranchStatus;
}

export interface CompanyProduct {
  id: string;
  companyId: string;
  name: string;
  productType: "Comprehensive" | "Third-party";
  status: "Active" | "Retired";
}

export interface CompanySettings {
  companyId: string;
  tradeName?: string;
  contactEmail: string;
  contactPhone: string;
  logoFileName?: string;
  passwordMinLength: number;
  passwordRequiresNumber: boolean;
  mfa: "optional" | "required";
  emailNotifications: boolean;
  claimAlerts: boolean;
  policyAlerts: boolean;
}

export interface CompanySubscription {
  id: string;
  companyId: string;
  planName: "Standard";
  status: SubscriptionStatus;
  renewalDate: string;
}
```

Initialize those arrays as `[]` in `createPlatformOnboardingSeed`, then push the two Active companies:

```ts
{
  id: "insurer-ethiosafe-demo",
  name: "EthioSafe Comprehensive S.C.",
  applicationId: "APP-ETH-2026-003",
  status: "Active",
}
{
  id: "insurer-demo-001",
  name: "Harbor Mutual",
  status: "Active",
}
```

Add the functions to `app/lib/platform-onboarding-core.ts`:

```ts
export function activeBranches(
  branches: CompanyBranch[],
  companyId: string
): CompanyBranch[] {
  return branches.filter(
    (branch) => branch.companyId === companyId && branch.status === "Active"
  );
}

export function markBranchInactive(
  branches: CompanyBranch[],
  branchId: string
): CompanyBranch[] {
  return branches.map((branch) =>
    branch.id === branchId ? { ...branch, status: "Inactive" } : branch
  );
}

export function normalizePlatformOnboarding(
  state: PlatformOnboardingState
): PlatformOnboardingState {
  const companies = Array.isArray(state.companies) ? [...state.companies] : [];
  const known = new Set(companies.map((company) => company.id));
  for (const application of state.applications) {
    if (application.status !== "Approved" || !application.approvedInsurerId) continue;
    if (known.has(application.approvedInsurerId)) continue;
    companies.push({
      id: application.approvedInsurerId,
      name: application.companyName,
      applicationId: application.id,
      status: "Active",
    });
    known.add(application.approvedInsurerId);
  }
  if (!known.has("insurer-demo-001")) {
    companies.push({
      id: "insurer-demo-001",
      name: "Harbor Mutual",
      status: "Active",
    });
  }
  return {
    ...state,
    companies,
    branches: Array.isArray(state.branches) ? state.branches : [],
    products: Array.isArray(state.products) ? state.products : [],
    settings: Array.isArray(state.settings) ? state.settings : [],
    subscriptions: Array.isArray(state.subscriptions) ? state.subscriptions : [],
  };
}
```

Call `normalizePlatformOnboarding` from `readStore` in `app/context/PlatformOnboardingContext.tsx` before caching parsed state. Do not replace an existing company whose status is already `Suspended`. The loop above skips ids already present, which preserves that status.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run app/lib/platform-onboarding-core.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app/lib/platform-onboarding-types.ts app/lib/platform-onboarding-core.ts app/lib/platform-onboarding-core.test.ts app/lib/platform-onboarding-seed.ts app/context/PlatformOnboardingContext.tsx
git commit -m "feat: store tenant companies and inactive branches"
```

---

### Task 5: Approval creates the company and the first administrator invitation

**Files:**
- Modify: `app/lib/platform-onboarding-core.ts`
- Test: `app/lib/platform-onboarding-core.test.ts`

**Interfaces:**
- Consumes: `decideInsurerApplication`, `TenantCompany`, `CompanySubscription`
- Produces: approval with an Active tenant company, a Standard subscription, and an invitation whose `role` is `"Company Administrator"`

- [ ] **Step 1: Write the failing test**

Use the existing admin actor and an application that already has a `Verified` licence check. The seed application `APP-ETH-2026-001` is the open review fixture. Follow the existing approve test in this file for the verification setup, then assert:

```ts
it("creates an active company, a standard subscription, and a company administrator invitation", () => {
  const seed = createPlatformOnboardingSeed();
  const verified = recordLicenceVerification(
    seed,
    adminActor,
    "APP-ETH-2026-001",
    {
      verificationMethod: "Manual Document Inspection",
      verificationDate: "2026-12-08",
      result: "Verified",
      notes: "Licence and registration match.",
    },
    "2026-12-08T10:00:00.000Z"
  );
  expect(verified.ok).toBe(true);
  if (!verified.ok) return;
  const decided = decideInsurerApplication(
    verified.data,
    adminActor,
    "APP-ETH-2026-001",
    "Approved",
    "Registration and licence verified.",
    "2026-12-08T12:00:00.000Z"
  );
  expect(decided.ok).toBe(true);
  if (!decided.ok) return;
  const invitation = decided.data.invitation;
  expect(invitation?.role).toBe("Company Administrator");
  const company = decided.data.state.companies.find(
    (entry) => entry.id === decided.data.application.approvedInsurerId
  );
  expect(company?.status).toBe("Active");
  expect(
    decided.data.state.subscriptions.some(
      (entry) =>
        entry.companyId === company?.id &&
        entry.planName === "Standard" &&
        entry.status === "Active"
    )
  ).toBe(true);
});
```

`recordLicenceVerification` returns the next state as `data`. Pass that state into `decideInsurerApplication`. Do not change the verification rules.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run app/lib/platform-onboarding-core.test.ts`
Expected: FAIL because the invitation role is `Insurance Officer` or `companies` has no new record.

- [ ] **Step 3: Write the minimal implementation**

In `decideInsurerApplication`, change the default of `initialInviteRole` from `"Insurance Officer"` to `"Company Administrator"`.

After the invitation is created for an approval, append:

```ts
const company: TenantCompany = {
  id: approvedInsurerId,
  name: app.companyName,
  applicationId: app.id,
  status: "Active",
};
const renewal = new Date(nowIso);
renewal.setUTCFullYear(renewal.getUTCFullYear() + 1);
const subscription: CompanySubscription = {
  id: nextSeqId("SUB", nextState.subscriptions.map((entry) => entry.id)),
  companyId: approvedInsurerId,
  planName: "Standard",
  status: "Active",
  renewalDate: renewal.toISOString().slice(0, 10),
};
nextState = {
  ...nextState,
  companies: [...nextState.companies, company],
  subscriptions: [...nextState.subscriptions, subscription],
};
```

If `companies` or `subscriptions` can be missing on an old object, run `normalizePlatformOnboarding` at the start of `decideInsurerApplication`.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run app/lib/platform-onboarding-core.test.ts`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add app/lib/platform-onboarding-core.ts app/lib/platform-onboarding-core.test.ts
git commit -m "feat: approve a company with its administrator invitation"
```

---

## Self-review

- Spec coverage in this plan: Company Administrator permissions, assignable roles, pure suspension check, tenant company hydration, branch `Active`/`Inactive` without deletion, approval side effects.
- Later plans own the pages: `/register/insurer`, `/application-status`, `/activate-account`, `/platform/login`, `/company/users`, `/company/branches`, `/company/products`, `/company/settings`, `/company/audit-log`, `/admin/insurers`, `/admin/subscriptions`, `/admin/audit`, `/admin/reports`, `/admin/company-users`, and dashboard quick actions.
- Placeholder scan: tasks name the functions and the assertions. Task 5 tells the implementer to match the existing `recordLicenceVerification` argument order rather than inventing a second verifier.
- Type names used above match `TenantCompany`, `CompanyBranch`, `CompanyProduct`, `CompanySettings`, `CompanySubscription`, `activeBranches`, `markBranchInactive`, `normalizePlatformOnboarding`, `companyAssignableRoles`, and `canAccessProtectedApp`.
