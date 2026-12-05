# AcciSure Staff CRM Phase 2 — Dashboard + CRM Layout Passes

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Spec: `docs/superpowers/specs/2026-12-04-accisure-staff-crm-design-system.md` (APPROVED). Preserve Modules 6–9 Rev3b behavior.

**Goal:** Replace the staff dashboard mock/zeroed KPIs with InsuranceOps-derived snapshot metrics, work queues, and activity; then apply the approved CRM visual/layout pass to Customers → Vehicles → Policies → Premiums without changing routes, permissions, or mutations.

**Architecture:** Pure `dashboard-ops-core` derives KPIs/queues/activity from `InsuranceOpsState`. Dashboard page consumes `useInsuranceOps` for CRM widgets; date range filters activity only. CRM list/detail pages get denser chrome, mono IDs, dual Status/Coverage badges, and standardized headers using the Phase 1 kit.

**Tech Stack:** Next.js 16, React 19, Vitest, existing InsuranceOps + `*-list-core` helpers.

## Global Constraints

- No Rev3b / InsuranceOps mutation / route / permission changes
- No hardcoded KPIs; omit claim-refs KPI and invent no claims domain
- Date filter must not change snapshot KPIs
- Status vs Effective coverage remain separate badges/columns
- Delivery order: dashboard → Customers → Vehicles → Policies → Premiums

---

### Task 1: Dashboard derivation core (TDD)

**Files:**
- Create: `app/lib/dashboard-ops-core.ts`
- Create: `app/lib/dashboard-ops-core.test.ts`

- [x] Write failing tests for snapshot KPIs from seed/fixtures
- [x] Assert date-range input does not change snapshot KPI counts
- [x] Assert claimRefs KPI omitted when empty; included when length > 0
- [x] Assert work-queue rows: pending verification → customer verification href; Due/Overdue → `/premiums/[id]`; no fake rows; omit vehicle-verification queue (no dedicated workflow destination)
- [x] Assert activity filtered by optional from/to date only
- [x] Implement `deriveStaffDashboard(state, { today, activityFrom?, activityTo? })`
- [x] Commit: `Add InsuranceOps-derived staff dashboard analytics core.`

---

### Task 2: Wire `/dashboard` to InsuranceOps

**Files:**
- Modify: `app/dashboard/page.tsx`
- Possibly thin presentational helpers under `app/dashboard/` if needed

- [x] Layout: greeting + DateRangeFilter → KPI strip → work queues + activity → quick actions
- [x] Snapshot KPIs from `deriveStaffDashboard` + `useInsuranceOps` + `useTodayDateOnly`
- [x] Keep RoleGuard/AppShell; retain useful permission-gated quick actions from API or local constants (no fake metrics)
- [x] Remove/hide decorative empty charts and zeroed legacy summary cards that conflict with “no hardcoded metrics”
- [x] Activity list driven by filtered `activityEvents`; empty copy calm
- [x] Smoke: tests for page not required if core covered; run full suite + build
- [x] Commit: `Wire staff dashboard to InsuranceOps KPIs and work queues.`

---

### Task 3: Customers layout pass

**Files:** `app/customers/page.tsx`, detail/header shells under `app/customers/`

- [x] Dense list: mono ID, badges, permission-aware actions, empty copy
- [x] Record header: title + mono ID; verification/account/insured badges; Primary→Secondary→Overflow
- [x] No filter/mutation behavior changes
- [x] Commit: `Apply staff CRM layout pass to Customers.`

---

### Task 4: Vehicles layout pass

**Files:** `app/vehicles/page.tsx`, `app/vehicles/[id]/page.tsx`, related customer vehicle pages as needed

- [x] List columns per spec; owner links; keep tablet identifier + primary action
- [x] Detail: ownership, history from store, transfer blocking banner unchanged
- [x] Commit: `Apply staff CRM layout pass to Vehicles.`

---

### Task 5: Policies layout pass

**Files:** `app/policies/page.tsx`, `app/policies/[id]/page.tsx`

- [x] Separate Status and Coverage (effective) columns/badges
- [x] Header dual badges; activation/cancel confirms/permissions unchanged
- [x] Commit: `Apply staff CRM layout pass to Policies.`

---

### Task 6: Premiums layout pass

**Files:** `app/premiums/page.tsx`, `app/premiums/[id]/page.tsx`

- [x] Due vs Overdue distinct; mono invoice IDs; related links
- [x] Empty transactions calm empty state (not error)
- [x] Commit: `Apply staff CRM layout pass to Premiums.`

---

### Task 7: Verify

- [x] `npm test` + `npm run build`
- [ ] Manual smoke: login → dashboard KPIs match seed → open queue links → CRM lists

---

## Out of Phase 2

New domains/routes; claims workflow invention; marketing site redesign; Rev3b rule changes.
