# Module 13 Claims Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver first-class InsuranceOps claims under `/claims/*` with registration, list, detail shell, documents, history, and evaluation/assignment/review/decision workflows per the Module 13 design spec.

**Architecture:** Bump InsuranceOps to version 4 with `claims[]` replacing `claimRefs`. Domain mutations in `insurance-ops-core.ts` own eligibility, ownership, status transitions, append-only decisions, and activity. Pages mirror Customers/Policies/Accidents CRM patterns with RoleGuard and claim ownership for Vehicle Owners.

**Tech Stack:** Next.js App Router, React, InsuranceOpsContext + localStorage, AuthContext, Vitest.

## Global Constraints

- Spec: `docs/superpowers/specs/2026-12-04-accisure-module-13-claims-design.md`
- Claims live only on `InsuranceOps` (version 4); no separate claim store
- Claim status never overwrites accident status
- Decisions and activity are append-only
- Currencies for amounts: `USD`, `ETB`, `EUR` only
- Module 13 creates no settlement or payment records
- Vehicle Owner `claim:view` is record-scoped to linked customer
- `claim:review` granted wherever `claim:evaluate` is granted

## File map

| Area | Files |
| --- | --- |
| Types / seed / hydrate | `app/lib/insurance-ops-types.ts`, `insurance-ops-seed.ts`, `InsuranceOpsContext.tsx` |
| Permissions | `app/lib/auth-types.ts`, `auth-core.ts` (+ tests) |
| Domain | `app/lib/insurance-ops-core.ts` (+ tests): createClaim, ownership helpers, evaluation/assignment/review/decision/attachment mutations |
| List | `app/claims/list/page.tsx`, `claim-list-core.ts` (+ tests) |
| Register | `app/claims/new/page.tsx`, `_components/ClaimForm.tsx` (+ tests) |
| Detail shell | `app/components/claims/ClaimDetailShell.tsx`, `ClaimTabs.tsx`, `app/claims/claim-detail-core.ts`, `app/claims/[id]/page.tsx` |
| Tabs | `app/claims/[id]/{evaluation,assignment,review,decision,documents,history}/page.tsx` + matching `*-core.ts` |
| Redirect / nav | Keep `/claims` as existing/dashboard stub or redirect list later; register path is `/claims/list`. Update customer claims tab to use `claims[]`. |

---

### Task 1: Claim types, permissions, seed, hydrate v4

**Files:**
- Modify: `app/lib/insurance-ops-types.ts`, `insurance-ops-seed.ts`, `InsuranceOpsContext.tsx`, `auth-types.ts`, `auth-core.ts`
- Test: `InsuranceOpsContext.test.ts`, `auth-core.test.ts`, `insurance-ops-core.test.ts` fixtures

**Interfaces:**
- Produce: `ClaimStatus`, `Claim`, `ClaimDecision`, `ClaimCoverageSnapshot`, `ClaimAttachment`, `InsuranceOpsState.version: 4`, `claims: Claim[]` (no `claimRefs`)
- Produce permissions: `claim:edit`, `claim:evaluate`, `claim:assign` (keep view/create/review/approve)

- [ ] **Step 1: Write failing migration test** for a populated v3 snapshot preserving customers/accidents and yielding `claims: []` without `claimRefs`

- [ ] **Step 2: Add claim types and bump state to version 4**

```ts
export type ClaimStatus =
  | "Draft"
  | "Submitted"
  | "Under Review"
  | "Assigned"
  | "Assessment Pending"
  | "Investigation Pending"
  | "Additional Information Required"
  | "Approved"
  | "Partially Approved"
  | "Rejected"
  | "Settlement Pending"
  | "Settled"
  | "Closed";

export type ClaimCurrency = "USD" | "ETB" | "EUR";

export interface ClaimCoverageSnapshot {
  policyNumber: string;
  productType: ProductType;
  startDate: string;
  endDate: string;
  sumInsured: number;
  deductible: number;
  coverageDetails: string;
  insurerName?: string;
}

export interface ClaimDecision {
  id: string;
  action: string;
  fromStatus: ClaimStatus | null;
  toStatus: ClaimStatus;
  note: string;
  actorAccountId: string;
  actorName: string;
  createdAt: string;
  reasonCode?: string;
  approvedAmount?: number;
  currency?: ClaimCurrency;
  previousOfficerAccountId?: string;
  nextOfficerAccountId?: string;
}

export interface ClaimAttachment {
  id: string;
  fileName: string;
  fileType: string;
  sizeBytes: number;
  category: string;
  storageRef: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface Claim {
  id: string;
  referenceNumber: string;
  accidentId: string;
  customerId: string;
  vehicleId: string;
  policyId: string;
  accidentDate: string;
  submittedAt: string;
  description: string;
  damageType: string;
  requestedCompensation?: number;
  currency?: ClaimCurrency;
  coverageSnapshot: ClaimCoverageSnapshot;
  attachments: ClaimAttachment[];
  assignedOfficerAccountId?: string;
  status: ClaimStatus;
  decisions: ClaimDecision[];
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}
```

- [ ] **Step 3: Add permissions and role grants** (`claim:edit`, `claim:evaluate`, `claim:assign` to Officer/Staff/Admin; grant `claim:review` wherever evaluate is granted; Vehicle Owner keeps view/create only as today for view, no create for staff-only create per spec — Vehicle Owner has view only for create=No)

- [ ] **Step 4: Hydrate v3→v4** — drop `claimRefs`, set `claims: []`, preserve all other arrays; reject version > 4; update empty state + seed (seed one Submitted claim only after createClaim exists — for Task 1 seed `claims: []` and set demo accident-001 to Reviewed so later registration works)

- [ ] **Step 5: Run tests and commit**

```bash
npx vitest run app/context/InsuranceOpsContext.test.ts app/lib/auth-core.test.ts
git add -A && git commit -m "feat(claims): add InsuranceOps v4 claim types and permissions"
```

---

### Task 2: Ownership helpers + createClaim

**Files:** `app/lib/insurance-ops-core.ts`, `insurance-ops-core.test.ts`

**Produces:** `isOpenClaimStatus`, `canCallerViewClaim`, `listVisibleClaims`, `createClaim`, `nextClaimReference`

- [ ] **Step 1: Failing tests** for eligibility, ownership, migration immutability, double-submit, coverage snapshot copy, open-claim duplicate detection helper

- [ ] **Step 2: Implement helpers and `createClaim`** per Section 1 (Reviewed accident, policy term, Active/Expired covering date, vehicle on accident = policy vehicle, copy accidentDate + coverageSnapshot, CLM-YYYY-NNN from submittedAt year, Submitted + registered decision + one activity, entityType `"claim"`)

- [ ] **Step 3: Update ActivityEvent entityType** to include `"claim"`

- [ ] **Step 4: Wire context `createClaim`**

- [ ] **Step 5: Run tests and commit**

```bash
npx vitest run app/lib/insurance-ops-core.test.ts
git add -A && git commit -m "feat(claims): add createClaim eligibility and ownership helpers"
```

---

### Task 3: Claim list `/claims/list`

**Files:** `app/claims/claim-list-core.ts`, `claim-list-core.test.ts`, `app/claims/list/page.tsx`

- [ ] **Step 1: List-core tests** (search, status filter, sort, missing links, ownership filter, page clamp)

- [ ] **Step 2: Implement list page** matching Policies CRM (RoleGuard `claim:view`, filters, columns from Section 13.4, Register CTA with `claim:create`)

- [ ] **Step 3: Point nav “Claims” to `/claims/list`** if current dashboard route should remain at `/claims` — keep `/claims` as existing page; add list route; update any “register claim” links from accidents to work with new entity

- [ ] **Step 4: Run tests and commit**

```bash
npx vitest run app/claims/claim-list-core.test.ts
git add -A && git commit -m "feat(claims): add claim list page"
```

---

### Task 4: Registration `/claims/new`

**Files:** `app/claims/_components/ClaimForm.tsx`, `ClaimForm.test.ts`, `app/claims/new/page.tsx`

- [ ] **Step 1: Form tests** for accidentId preselect, eligibility messaging, compensation/currency, open-claim warning, double submit guard

- [ ] **Step 2: Implement form + page** calling `createClaim`; success toast → `/claims/[id]`

- [ ] **Step 3: Update accident detail claim CTA** to `/claims/new?accidentId=` (already path); ensure Reviewed eligibility messaging

- [ ] **Step 4: Run tests and commit**

```bash
npx vitest run app/claims
git add -A && git commit -m "feat(claims): add claim registration form"
```

---

### Task 5: Detail shell, overview, documents, history

**Files:** ClaimDetailShell, ClaimTabs, claim-detail-core, `[id]/page.tsx`, documents + history pages, customer claims tab update

- [ ] **Step 1: Detail-core tests** (tabs by permission, ownership Not Found, coverage snapshot display, decisions sort)

- [ ] **Step 2: Shell + overview** (six panels, header actions for open claims)

- [ ] **Step 3: Documents** with `addClaimAttachment` / optional remove; claim attachments only

- [ ] **Step 4: History** read-only decisions + activity

- [ ] **Step 5: Customer `[id]/accidents`-style claims tab uses `claims[]`**

- [ ] **Step 6: Run tests and commit**

```bash
npx vitest run app/claims app/components/claims
git add -A && git commit -m "feat(claims): add claim detail shell, documents, and history"
```

---

### Task 6: Evaluation, Assignment, Review, Decision mutations + pages

**Files:** core mutations + four tab pages + cores

- [ ] **Step 1: Domain tests** for each transition matrix, stale updatedAt, assignee preservation, fraud-concern investigation gate, currency validation

- [ ] **Step 2: Implement `recordClaimEvaluation`, `assignClaimOfficer`, `recordClaimReview`, `recordClaimDecision`**

- [ ] **Step 3: Wire context methods**

- [ ] **Step 4: Build four workflow pages** per Sections 3–6

- [ ] **Step 5: Full vitest pass and commit**

```bash
npx vitest run app/lib/insurance-ops-core.test.ts app/claims
git add -A && git commit -m "feat(claims): add evaluation, assignment, review, and decision workflows"
```

---

## Execution

After saving this plan, implement task-by-task with TDD. Prefer inline execution in this session unless the user requests subagent-driven development.
