# AcciSure Modules 6–9 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement staff-facing Customer, Vehicle, Policy, and Premium management (ACC-MOD-06–09) in `accisure-frontend` with a client-persisted `InsuranceOpsProvider`, matching the approved Rev3b design without redesigning business rules.

**Architecture:** Single `InsuranceOpsProvider` (context + localStorage v2) holds CRM entities and enforces rules in pure `insurance-ops-core` helpers. Pages reuse Modules 1–3 AppShell, RoleGuard, and UI kit. Create/edit for vehicles/policies/premiums is customer-centric; standalone list/detail routes are read-focused with deep links. Portal logins stay in `AuthContext`; CRM may link after belonging checks.

**Tech Stack:** Next.js 16 App Router, React 19, Tailwind CSS 4, Vitest, existing UI kit under `app/components/ui/*`, AuthContext / RoleGuard.

## Global Constraints

- Spec of record: `docs/superpowers/specs/2026-12-03-accisure-modules-6-9-design.md` (Rev3b) — do not invent or weaken locked rules
- Frontend only + client/mock domain store; no real backend
- Neutral operational UI; reuse Modules 1–3 kit only (no duplicate design-system components)
- Customer registration ≠ vehicle, policy, premium, payment, or portal account
- Coverage = `isPolicyEffective` (Active ∧ start≤today ∧ end≥today), not portal Active
- Transfer blocked while source ownership has any `Active` policy; coverage does not transfer
- Policy overlap uses physical identity (plate / non-blank VIN) across ownership records
- `isActiveOwnership`: status Active, start inclusive, end exclusive
- Invoice ≠ `PaymentTransaction`; multi-pay; no overpay; Paid/Waived/Cancelled balance = 0
- `activatePolicy` requires Verified customer + Verified vehicle + schedule; failure creates no invoices
- `policy:cancel` required to cancel (not `policy:edit`); `createPremium` only on Active policies
- Newer localStorage schema: preserve, block mutations/persists, show newer-app message
- Client permission checks are demo-only
- After each task: `npm test` (affected files) and `npm run lint` / `npm run build` must pass before commit

## File map

| Responsibility | Path |
| --- | --- |
| Domain types | `app/lib/insurance-ops-types.ts` (create) |
| Pure business logic | `app/lib/insurance-ops-core.ts` (create) |
| Seed data | `app/lib/insurance-ops-seed.ts` (create) |
| Core unit tests | `app/lib/insurance-ops-core.test.ts` (create) |
| Context / persistence | `app/context/InsuranceOpsContext.tsx` (create) |
| Context tests (hydrate) | `app/context/InsuranceOpsContext.test.ts` (create) |
| Providers wiring | `app/components/Providers.tsx` (modify) |
| Permissions | `app/lib/auth-types.ts`, `app/lib/auth-core.ts` (+ tests) |
| Nav hrefs | `app/api/dashboard/route.ts` (modify) |
| Customer layout shell | `app/components/customers/CustomerDetailShell.tsx` (create) |
| Customer pages | `app/customers/**` (create) |
| Vehicle pages | `app/vehicles/**` (create) |
| Policy pages | `app/policies/**` (create) |
| Premium pages | `app/premiums/**` (create) |

Locked implementation sequence (from spec §7) maps to tasks below — do not reorder subsystems.

---

### Task 1: Domain types

**Files:**
- Create: `app/lib/insurance-ops-types.ts`

**Interfaces:**
- Consumes: none
- Produces: all types from spec §6 (`Customer`, `Vehicle`, `Policy`, `Premium`, `PaymentTransaction`, `PremiumScheduleInput`, `InsuranceOpsState`, `OpsActionResult`, status unions, etc.)

- [ ] **Step 1: Create types file**

Copy the canonical TypeScript block from spec §6 into `app/lib/insurance-ops-types.ts` exactly (including `vin?: string`, `paymentTransactions`, `version: 2`, `PremiumScheduleInput`, `PaymentTransaction`, `OpsActionResult`).

Add:

```ts
export type StorageStatus =
  | "ready"
  | "empty_seeded"
  | "migrated_from_v1"
  | "corrupt_reseeded"
  | "unsupported_newer_version";

export interface OpsActor {
  accountId: string;
  name: string;
  permissions: string[];
}
```

- [ ] **Step 2: Commit**

```bash
git add app/lib/insurance-ops-types.ts
git commit -m "Add InsuranceOps domain types for Modules 6-9."
```

---

### Task 2: Pure helpers — IDs, dates, duplicates, ownership

**Files:**
- Create: `app/lib/insurance-ops-core.ts`
- Create: `app/lib/insurance-ops-core.test.ts`

**Interfaces:**
- Consumes: types from Task 1
- Produces:
  - `normalizeEmail(email: string): string`
  - `normalizePhone(phone: string): string`
  - `normalizePlate(plate: string): string`
  - `normalizeVin(vin: string | undefined): string | undefined`
  - `todayDateOnly(): string` // local YYYY-MM-DD
  - `addCalendarMonths(date: string, months: number): string`
  - `createId(prefix: string): string`
  - `findCustomerDuplicates(customers, fields, excludeId?): Customer[]`
  - `isActiveOwnership(vehicle: Vehicle, asOfDate: string): boolean`
  - `hasActiveOwnerConflict(vehicles, identity, excludeVehicleId?): boolean`
  - `physicalIdentityKey(vehicle: Pick<Vehicle, "registrationNumber" | "vin">): string`

- [ ] **Step 1: Write failing tests**

```ts
import { describe, expect, it } from "vitest";
import {
  addCalendarMonths,
  findCustomerDuplicates,
  hasActiveOwnerConflict,
  isActiveOwnership,
  normalizeVin,
} from "./insurance-ops-core";
import type { Customer, Vehicle } from "./insurance-ops-types";

describe("isActiveOwnership", () => {
  const base: Vehicle = {
    id: "v1",
    customerId: "c1",
    registrationNumber: "AA-1",
    make: "Toyota",
    model: "Corolla",
    year: 2020,
    color: "White",
    vehicleType: "Private",
    ownershipStartDate: "2026-01-01",
    verificationStatus: "Verified",
    status: "Active",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };

  it("treats start inclusive and end exclusive", () => {
    expect(isActiveOwnership(base, "2026-01-01")).toBe(true);
    expect(
      isActiveOwnership(
        { ...base, ownershipEndDate: "2026-10-15" },
        "2026-10-14"
      )
    ).toBe(true);
    expect(
      isActiveOwnership(
        { ...base, ownershipEndDate: "2026-10-15" },
        "2026-10-15"
      )
    ).toBe(false);
  });

  it("requires status Active", () => {
    expect(
      isActiveOwnership({ ...base, status: "Inactive" }, "2026-06-01")
    ).toBe(false);
  });

  it("rejects ownership that has not started", () => {
    expect(
      isActiveOwnership(
        { ...base, ownershipStartDate: "2027-01-01" },
        "2026-12-01"
      )
    ).toBe(false);
  });
});

describe("findCustomerDuplicates", () => {
  it("matches normalized email phone and id number", () => {
    const customers: Customer[] = [
      {
        id: "c1",
        firstName: "A",
        lastName: "B",
        email: "a@example.com",
        phone: "0911000000",
        address: "x",
        region: "y",
        city: "z",
        identificationType: "National ID",
        identificationNumber: "ID-1",
        verificationStatus: "Unverified",
        accountStatus: "Active",
        createdAt: "",
        updatedAt: "",
      },
    ];
    expect(
      findCustomerDuplicates(customers, {
        email: " A@Example.com ",
        phone: "0911000000",
        identificationNumber: "ID-1",
      })
    ).toHaveLength(1);
  });
});

describe("hasActiveOwnerConflict", () => {
  it("ignores blank VINs for VIN matching but flags plate conflicts", () => {
    const vehicles: Vehicle[] = [
      {
        id: "v1",
        customerId: "c1",
        registrationNumber: "AA-1",
        make: "T",
        model: "C",
        year: 2020,
        color: "W",
        vehicleType: "Private",
        ownershipStartDate: "2026-01-01",
        verificationStatus: "Verified",
        status: "Active",
        createdAt: "",
        updatedAt: "",
      },
    ];
    expect(
      hasActiveOwnerConflict(vehicles, { registrationNumber: "aa-1" })
    ).toBe(true);
    expect(normalizeVin(undefined)).toBeUndefined();
    expect(normalizeVin("  ")).toBeUndefined();
  });
});

describe("addCalendarMonths", () => {
  it("steps date-only months", () => {
    expect(addCalendarMonths("2026-01-31", 1)).toBe("2026-02-28");
  });
});
```

- [ ] **Step 2: Run tests — expect FAIL**

```bash
npm test -- app/lib/insurance-ops-core.test.ts
```

Expected: FAIL (module/exports missing).

- [ ] **Step 3: Implement helpers in `insurance-ops-core.ts`**

Implement the functions so the tests pass. `isActiveOwnership` must match the Rev3b helper exactly. `hasActiveOwnerConflict` only considers vehicles where `isActiveOwnership(v, todayDateOnly())` is true (or accept `asOfDate` param — prefer `asOfDate` argument defaulting to today).

- [ ] **Step 4: Run tests — expect PASS**

```bash
npm test -- app/lib/insurance-ops-core.test.ts
```

- [ ] **Step 5: Commit**

```bash
git add app/lib/insurance-ops-core.ts app/lib/insurance-ops-core.test.ts
git commit -m "Add InsuranceOps ownership and duplicate helpers with tests."
```

---

### Task 3: Pure helpers — policy effectiveness, overlap, schedule, payments, delete guards

**Files:**
- Modify: `app/lib/insurance-ops-core.ts`
- Modify: `app/lib/insurance-ops-core.test.ts`

**Interfaces:**
- Consumes: Task 2 helpers + types
- Produces:
  - `isPolicyEffective(policy: Policy, today: string): boolean`
  - `derivePolicyStatus(policy: Policy, today: string): PolicyStatus`
  - `hasOverlappingActivePolicy(policies, vehicles, candidate, excludePolicyId?): boolean`
  - `splitPremiumSchedule(schedule: PremiumScheduleInput): { amount: number; dueDate: string }[]`
  - `getPremiumAmountPaid(premiumId, transactions): number`
  - `getPremiumBalanceRemaining(premium, transactions): number`
  - `derivePremiumStatus(premium, transactions, today): PremiumStatus`
  - `customerHasBlockingRelations(state, customerId): boolean`
  - `sourceHasActivePolicies(policies, vehicleId): boolean`
  - `actorHasPermission(actor: OpsActor, permission: string): boolean`

- [ ] **Step 1: Write failing tests**

```ts
describe("isPolicyEffective", () => {
  it("requires Active and date window", () => {
    const p = {
      id: "p1",
      policyNumber: "POL-1",
      customerId: "c1",
      vehicleId: "v1",
      insuranceCompanyId: "ic1",
      productType: "Comprehensive" as const,
      coverageDetails: "x",
      sumInsured: 100000,
      deductible: 1000,
      startDate: "2026-11-01",
      endDate: "2027-10-31",
      status: "Active" as const,
      createdAt: "",
      updatedAt: "",
    };
    expect(isPolicyEffective(p, "2026-10-31")).toBe(false); // future start
    expect(isPolicyEffective(p, "2026-11-01")).toBe(true);
    expect(isPolicyEffective({ ...p, status: "Cancelled" }, "2026-12-01")).toBe(
      false
    );
  });
});

describe("hasOverlappingActivePolicy", () => {
  it("detects overlap across different ownership vehicleIds same plate", () => {
    // V001 and V002 same plate AA-1; two Active Comprehensive overlapping dates → true
  });
});

describe("splitPremiumSchedule", () => {
  it("sums to totalPremium with remainder on first installments", () => {
    const parts = splitPremiumSchedule({
      totalPremium: 1000,
      currency: "ETB",
      installmentCount: 3,
      firstDueDate: "2026-01-15",
      periodLabel: "Monthly",
    });
    expect(parts).toHaveLength(3);
    expect(parts.reduce((s, x) => s + x.amount, 0)).toBe(1000);
    // 1000.00 → 100000 minor; base 33333; rem 1 → 333.34, 333.33, 333.33
    expect(parts[0].dueDate).toBe("2026-01-15");
    expect(parts[1].dueDate).toBe("2026-02-15");
  });
});

describe("getPremiumBalanceRemaining", () => {
  it("returns 0 for Waived even with partial payments", () => {
    const premium = {
      id: "pr1",
      policyId: "p1",
      customerId: "c1",
      dueDate: "2026-01-01",
      amount: 1000,
      currency: "ETB",
      periodLabel: "Annual",
      status: "Waived" as const,
      invoiceNumber: "INV-1",
      createdAt: "",
      updatedAt: "",
    };
    const txs = [
      {
        id: "t1",
        premiumId: "pr1",
        amount: 400,
        currency: "ETB",
        paymentReference: "R1",
        paidDate: "2026-01-02",
        recordedBy: "u1",
        createdAt: "",
      },
    ];
    expect(getPremiumAmountPaid("pr1", txs)).toBe(400);
    expect(getPremiumBalanceRemaining(premium, txs)).toBe(0);
  });
});

describe("sourceHasActivePolicies", () => {
  it("is true when ownership has Active policy", () => {
    expect(sourceHasActivePolicies([{ vehicleId: "v1", status: "Active" } as Policy], "v1")).toBe(
      true
    );
  });
});
```

Fill the overlap test with two `Vehicle` rows sharing `registrationNumber: "AA-1"` and two Active policies with overlapping dates on different `vehicleId`s.

- [ ] **Step 2: Run — expect FAIL**

```bash
npm test -- app/lib/insurance-ops-core.test.ts
```

- [ ] **Step 3: Implement**

Rounding: convert `totalPremium` to minor units (×100, Math.round), `base = floor(total/n)`, `remainder = total % n`, first `remainder` installments get `base+1`, convert back `/100`. Due dates via `addCalendarMonths`.

Balance: Paid/Waived/Cancelled → 0; else `amount - paid`.

Overlap: resolve each policy’s vehicle; compare physical identity keys + productType + Active status + date overlap.

- [ ] **Step 4: Run — expect PASS**

- [ ] **Step 5: Commit**

```bash
git add app/lib/insurance-ops-core.ts app/lib/insurance-ops-core.test.ts
git commit -m "Add policy overlap, schedule split, and payment balance helpers."
```

---

### Task 4: Domain mutations (permission-gated reducers)

**Files:**
- Modify: `app/lib/insurance-ops-core.ts`
- Modify: `app/lib/insurance-ops-core.test.ts`

**Interfaces:**
- Consumes: helpers from Tasks 2–3
- Produces: pure functions `(state, actor, ...args) => { state: InsuranceOpsState; result: OpsActionResult }` for:
  - `createCustomer`, `updateCustomer`, `setCustomerAccountStatus`, `decideCustomerVerification`, `submitCustomerForReview`, `linkPortalAccount`, `unlinkPortalAccount`, `addCustomerDocument`, `deleteCustomer`
  - `createVehicle`, `updateVehicle`, `setVehicleStatus`, `setVehicleVerificationStatus`, `transferVehicle`
  - `createPolicy`, `updatePolicy`, `activatePolicy`, `cancelPolicy`
  - `createPremium`, `recordPremiumPayment`, `waivePremium`, `cancelPremium`
  - `normalizePoliciesOnRead(state, today): InsuranceOpsState` (Active→Expired when endDate < today)

Each mutation appends `ActivityEvent` with `customerId` when applicable. `createCustomer` with duplicates and without `acknowledgeDuplicates` returns `{ ok:false, duplicates }`; with acknowledge, activity `meta.reviewedDuplicateIds` is a comma-separated id list.

`transferVehicle`: if `sourceHasActivePolicies` → fail; else end prior (`ownershipEndDate=transferDate`, `Inactive`) + create new ownership (Pending verification, Active, start=transferDate).

`activatePolicy(state, actor, policyId, schedule)`: all Rev3 gates; on success set Active + append invoices from `splitPremiumSchedule`; on failure return prior state unchanged.

`linkPortalAccount(state, actor, customerId, portalAccount: { id: string; email: string; role: string })`: require Vehicle Owner role + email match (normalized) to customer email.

- [ ] **Step 1: Write failing tests** covering:
  - createCustomer no cascade
  - duplicate acknowledge stores reviewed ids
  - transfer blocked with Active policy
  - transfer succeeds after cancel; historical policy stays on old vehicleId
  - activate fails if customer/vehicle unverified; no premiums
  - activate success invoices sum to totalPremium
  - overlapping Active same plate blocked across ownership ids
  - recordPremiumPayment partial / full / overpay
  - cancelPolicy denied without `policy:cancel`
  - deleteCustomer blocked with related records
  - createPremium rejected when policy not Active

- [ ] **Step 2: Run — FAIL**

- [ ] **Step 3: Implement reducers**

- [ ] **Step 4: Run — PASS**

- [ ] **Step 5: Commit**

```bash
git add app/lib/insurance-ops-core.ts app/lib/insurance-ops-core.test.ts
git commit -m "Add permission-gated InsuranceOps mutation reducers."
```

---

### Task 5: Seed data + InsuranceOpsProvider + Providers

**Files:**
- Create: `app/lib/insurance-ops-seed.ts`
- Create: `app/context/InsuranceOpsContext.tsx`
- Create: `app/context/InsuranceOpsContext.test.ts`
- Modify: `app/components/Providers.tsx`

**Interfaces:**
- Consumes: seed + reducers + types
- Produces:
  - `STORAGE_KEY = "accisure.insuranceOps.v2"`
  - `BACKUP_KEY = "accisure.insuranceOps.backup"`
  - `useInsuranceOps(): { state, storageStatus, isHydrated, actor actions... }`
  - Hydration matrix from spec §4 / Rev3b

- [ ] **Step 1: Write failing hydration tests** (node + vitest; mock `localStorage`)

```ts
describe("hydrateInsuranceOps", () => {
  it("seeds when empty", () => { /* storageStatus ready/empty_seeded */ });
  it("migrates v1 to v2", () => { /* adds paymentTransactions */ });
  it("preserves newer version and sets unsupported_newer_version", () => {
    // localStorage has { version: 3, ... }
    // result.storageStatus === "unsupported_newer_version"
    // persist must not write
  });
  it("backs up corrupt JSON and reseeds", () => {});
});
```

Export pure `hydrateInsuranceOps(raw: string | null): { state, storageStatus, persistAllowed: boolean }` for testability; context calls it on mount.

- [ ] **Step 2: Run — FAIL**

- [ ] **Step 3: Implement seed (1–2 demo customers, vehicles, companies, one claimRef), hydrate, context**

`Providers.tsx`:

```tsx
<AuthProvider>
  <InsuranceOpsProvider>
    <ToastProvider>
      <NotificationProvider>{children}</NotificationProvider>
    </ToastProvider>
  </InsuranceOpsProvider>
</AuthProvider>
```

Context methods wrap reducers; if `storageStatus === "unsupported_newer_version"` or `!persistAllowed`, every mutation returns `{ ok: false, error: "Stored data requires a newer application version." }` and skips `localStorage.setItem`.

Expose `retryHydrate()` for the UI retry control.

- [ ] **Step 4: Run tests — PASS**

- [ ] **Step 5: Commit**

```bash
git add app/lib/insurance-ops-seed.ts app/context/InsuranceOpsContext.tsx app/context/InsuranceOpsContext.test.ts app/components/Providers.tsx
git commit -m "Add InsuranceOpsProvider with v2 hydration and newer-version lock."
```

---

### Task 6: Permissions + navigation hrefs

**Files:**
- Modify: `app/lib/auth-types.ts`
- Modify: `app/lib/auth-core.ts`
- Modify: `app/lib/auth-core.test.ts` (or new assertions)
- Modify: `app/api/dashboard/route.ts`

**Interfaces:**
- Consumes: existing `Permission` / `ROLE_PERMISSIONS`
- Produces: extended permissions per spec §1 role mapping

- [ ] **Step 1: Write failing permission tests** for Insurance Staff / Officer / Payment Admin / System Administrator grants listed in the spec.

- [ ] **Step 2: Extend `Permission` union and `ROLE_PERMISSIONS`**

Add: `customer:create|edit|verify|manage-status`, `vehicle:view|create|edit|verify`, `policy:create|edit|activate|cancel`, `premium:view|create|record-payment|waive|cancel` (keep existing `customer:view`, `policy:view`).

Map roles exactly as spec table (Staff vs Officer vs Payment Admin vs System Administrator union).

- [ ] **Step 3: Update nav hrefs in `app/api/dashboard/route.ts`**

- `nav-customers` → `/customers` (`customer:view`)
- Add vehicles item → `/vehicles` (`vehicle:view`) if missing; else update
- `nav-policies` → `/policies`
- Add premiums → `/premiums` (`premium:view`) under Insurance/Finance group as appropriate
- Leave other `/operations/*` stubs unchanged

- [ ] **Step 4: Run auth + ops tests — PASS**

- [ ] **Step 5: Commit**

```bash
git add app/lib/auth-types.ts app/lib/auth-core.ts app/lib/auth-core.test.ts app/api/dashboard/route.ts
git commit -m "Extend ops permissions and point nav to Modules 6-9 routes."
```

---

### Task 7: Customer list, register, edit

**Files:**
- Create: `app/customers/page.tsx`
- Create: `app/customers/new/page.tsx`
- Create: `app/customers/[id]/edit/page.tsx`
- Create: `app/customers/_components/CustomerForm.tsx` (optional shared form)

**Interfaces:**
- Consumes: `useInsuranceOps`, `useAuth`, UI kit, `RoleGuard`, `AppShell`
- Produces: working FR-001–003, FR-011

- [ ] **Step 1: List page**

`RoleGuard` `customer:view`. `AppShell` breadcrumbs Customers. `PageHeader` + Search/filters + `DataTable` columns from spec. Counts via selectors. Actions View/Edit/Verify gated by permissions.

- [ ] **Step 2: Register page**

`RoleGuard` `customer:create`. Form fields from spec. On submit call `createCustomer`. If `duplicates` returned, show `AlertBanner` with links + ConfirmDialog “Create anyway” passing `acknowledgeDuplicates: true` and `reviewedDuplicateIds`. Success → toast → `/customers/[id]`. Assert no vehicle/policy created.

- [ ] **Step 3: Edit page**

`RoleGuard` `customer:edit`. Same duplicate gate excluding self. Customer ID read-only.

- [ ] **Step 4: Manual smoke + `npm run build`**

- [ ] **Step 5: Commit**

```bash
git add app/customers
git commit -m "Add customer list, register, and edit pages."
```

---

### Task 8: Customer detail shell + Overview / Personal / Documents / Activity

**Files:**
- Create: `app/components/customers/CustomerDetailShell.tsx`
- Create: `app/customers/[id]/page.tsx`
- Create: `app/customers/[id]/documents/page.tsx`
- Create: `app/customers/[id]/activity/page.tsx`
- Create: `app/components/customers/CustomerTabs.tsx`

**Interfaces:**
- Consumes: customer record + derived counts
- Produces: shared header + tab nav for all nested customer routes

- [ ] **Step 1: `CustomerDetailShell`**

Props: `customerId`, `children`. Loads customer; 404 empty state if missing. Header: name, id, verification badge, account status, insured badge via any `isPolicyEffective`. Tabs link to all §1 customer routes. Show storage compatibility banner if `unsupported_newer_version`.

- [ ] **Step 2: Overview tab at `/customers/[id]`** — counts, recent activity.

- [ ] **Step 3: Personal Information** — read view on Overview subsection or same page section; Edit button → edit route. (Portal link UI comes in Task 10.)

- [ ] **Step 4: Documents + Activity pages** with empty states; documents show demo-storage disclaimer.

- [ ] **Step 5: Commit**

```bash
git add app/customers app/components/customers
git commit -m "Add customer detail shell with overview, documents, and activity."
```

---

### Task 9: Verification workflow

**Files:**
- Create: `app/customers/[id]/verification/page.tsx`

**Interfaces:**
- Consumes: `submitCustomerForReview`, `decideCustomerVerification`, `verificationHistory`

- [ ] **Step 1: Build verification UI**

Profile snapshot + documents. Actions Approve / Reject / Request more info with required note + ConfirmDialog. Reject optionally prompts Suspend via `setCustomerAccountStatus`. List history (staff, date, decision, note).

- [ ] **Step 2: Gate CTAs with `customer:verify`**

- [ ] **Step 3: Commit**

```bash
git add app/customers/[id]/verification
git commit -m "Add customer verification decisions and history UI."
```

---

### Task 10: Portal link / unlink

**Files:**
- Modify: Personal Information section / `app/customers/[id]/page.tsx` or dedicated component `CustomerPortalLink.tsx`

**Interfaces:**
- Consumes: Auth accounts lookup (read-only from AuthContext demo accounts API if exposed; otherwise lookup by email via a narrow `findPortalAccountByEmail` helper on auth that returns only `{ id, email, role }` on exact match — never list all users to CRM UI)

- [ ] **Step 1: If AuthContext lacks a safe lookup, add `findVehicleOwnerByEmail(email): { id, email } | null` that returns only Vehicle Owner matches — no bulk listing.**

- [ ] **Step 2: Link UI** — enter email; preview match only if belonging check passes; save `linkPortalAccount`. Unlink clears link only.

- [ ] **Step 3: Commit**

```bash
git add app/context/AuthContext.tsx app/lib/auth-core.ts app/components/customers
git commit -m "Add verified portal account link and unlink on customer profile."
```

---

### Task 11: Account status management

**Files:**
- Modify: customer detail header actions

- [ ] **Step 1: Status change menu** (`customer:manage-status`) with ConfirmDialog for Active/Inactive/Suspended.

- [ ] **Step 2: Ensure hard delete is not exposed in UI** (or if admin-only debug exists, wire `deleteCustomer` and show error when relations exist). Prefer status-only UX per spec.

- [ ] **Step 3: Commit**

```bash
git add app/components/customers app/customers
git commit -m "Add customer account status management actions."
```

---

### Task 12: Vehicles — customer tab + list/detail + transfer

**Files:**
- Create: `app/customers/[id]/vehicles/page.tsx`
- Create: `app/customers/[id]/vehicles/new/page.tsx`
- Create: `app/customers/[id]/vehicles/[vehicleId]/edit/page.tsx`
- Create: `app/customers/[id]/vehicles/[vehicleId]/transfer/page.tsx`
- Create: `app/vehicles/page.tsx`
- Create: `app/vehicles/[id]/page.tsx`

**Interfaces:**
- Consumes: vehicle mutations; `vehicle:view|create|edit|verify`

- [ ] **Step 1: Customer vehicles table + empty state + Register CTA**

- [ ] **Step 2: Create/edit forms** (VIN optional). Verification status control requires `vehicle:verify`.

- [ ] **Step 3: Transfer page** — select target customer; on Active policy error show banner instructing cancel first; on success redirect to new ownership under new customer.

- [ ] **Step 4: `/vehicles` list + detail**

- [ ] **Step 5: Commit**

```bash
git add app/customers app/vehicles
git commit -m "Add vehicle list, detail, and customer-centric create/transfer flows."
```

---

### Task 13: Policies — create, edit, activate with schedule, cancel

**Files:**
- Create: `app/customers/[id]/policies/page.tsx`
- Create: `app/customers/[id]/policies/new/page.tsx`
- Create: `app/customers/[id]/policies/[policyId]/edit/page.tsx`
- Create: `app/policies/page.tsx`
- Create: `app/policies/[id]/page.tsx`
- Create: `app/policies/[id]/edit/page.tsx`

**Interfaces:**
- Consumes: `createPolicy`, `updatePolicy`, `activatePolicy`, `cancelPolicy`, `isPolicyEffective`

- [ ] **Step 1: Customer policies table + create form** (vehicle select limited to active ownership for customer; Draft/Pending only; no premiums on create)

- [ ] **Step 2: Edit Draft/Pending** via customer and `/policies/[id]/edit`

- [ ] **Step 3: Activate UI on policy detail** — schedule fields (`totalPremium`, `currency`, `installmentCount`, `firstDueDate`, `periodLabel`); call `activatePolicy`; show errors for unverified customer/vehicle/overlap

- [ ] **Step 4: Cancel** gated by `policy:cancel` + ConfirmDialog

- [ ] **Step 5: List/detail show derived expiry and effective coverage badge**

- [ ] **Step 6: Commit**

```bash
git add app/customers app/policies
git commit -m "Add policy CRUD, activation schedule, and cancellation UI."
```

---

### Task 14: Premiums — invoices, payments, waive/cancel

**Files:**
- Create: `app/premiums/page.tsx`
- Create: `app/premiums/[id]/page.tsx`
- Modify: policy detail to link invoices

**Interfaces:**
- Consumes: `recordPremiumPayment`, `waivePremium`, `cancelPremium`, balance helpers

- [ ] **Step 1: Premium list** with amount paid + balance columns

- [ ] **Step 2: Detail** — invoice header, transactions table, record-payment form (`premium:record-payment`), waive/cancel confirms

- [ ] **Step 3: Verify partial/full/overpay UX matches core errors**

- [ ] **Step 4: Commit**

```bash
git add app/premiums app/policies
git commit -m "Add premium invoice list/detail and payment reconciliation UI."
```

---

### Task 15: Accidents / Claims placeholder tabs + smoke acceptance

**Files:**
- Create: `app/customers/[id]/accidents/page.tsx`
- Create: `app/customers/[id]/claims/page.tsx`
- Modify: ops stub copy optionally pointing to new modules (`app/operations/[section]/...` description only — optional)

- [ ] **Step 1: Read-only tables from `accidentRefs` / `claimRefs` + EmptyState**

- [ ] **Step 2: Acceptance checklist smoke** (manual or light tests):
  - Routes render under AppShell with RoleGuard
  - Register customer → no vehicle/policy/portal
  - Duplicate acknowledge path
  - Verification history
  - Transfer blocked with Active policy
  - Activate schedule sums; failure creates no invoices
  - Partial payment + waive balance 0
  - Newer storage lock (set localStorage version 3 in devtools → mutations fail)
  - Nav hits `/customers|/vehicles|/policies|/premiums`

- [ ] **Step 3: `npm test && npm run lint && npm run build`**

- [ ] **Step 4: Commit**

```bash
git add app/customers
git commit -m "Add customer accident/claim placeholder tabs and finish Modules 6-9 smoke acceptance."
```

---

## Spec coverage checklist (self-review)

| Spec area | Task(s) |
| --- | --- |
| Types / store shape | 1, 5 |
| Ownership dates / transfer / Active policy gate | 2, 4, 12 |
| Physical-identity overlap | 3, 4, 13 |
| Schedule + payments + balances | 3, 4, 14 |
| Verification + portal link + duplicates | 4, 7, 9, 10 |
| Deletion / status | 4, 11 |
| Permissions + nav | 6 |
| Customer pages / tabs | 7–11, 15 |
| Vehicles / policies / premiums UI | 12–14 |
| Newer storage compatibility | 5 |
| Accidents/Claims placeholders | 15 |

No TBD/placeholder steps. Architecture and §7 sequence preserved.
