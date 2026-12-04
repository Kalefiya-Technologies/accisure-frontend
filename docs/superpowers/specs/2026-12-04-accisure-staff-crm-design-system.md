# AcciSure Staff CRM Design System & Modules 6–9 Visual Redesign

**Date:** 2026-12-04  
**Status:** **APPROVED AND FROZEN** (design-only; implementation not authorized)  
**Approved:** §1 Design system · §2 IA/change catalog · §3 CRM screens · Dashboard KPI definitions · Responsive/shared patterns  
**Preserved:** Modules 6–9 Rev3b business rules  
**Not authorized:** New backend domains/routes · Dashboard/CRM page workflow UX beyond Phase 1 chrome  
**Phase 1 authorized (2026-12-04):** Design tokens → reusable UI kit → staff AppShell only  
**Approach:** Design-system kit + CRM layout patterns (Approach 2)  
**Depends on:** Modules 6–9 Rev3b (`2026-12-03-accisure-modules-6-9-design.md`)  
**Plan:** `docs/superpowers/plans/2026-12-04-accisure-staff-crm-phase-1.md`

### Freeze notice

Design content (§1–§3) remains the frozen baseline. **Phase 1 implementation is authorized** for tokens, shared UI kit restyle, and staff AppShell/BrandLogo only. Do not change InsuranceOps mutations, routes, permissions, or CRM page workflows until later phases are explicitly authorized.

## Goal

Establish a production-oriented AcciSure visual and interaction language for the **staff operations CRM**, then apply it to the dashboard and Customers / Vehicles / Policies / Premiums surfaces already delivered in Modules 6–9 — without changing Rev3b business rules, routes, storage architecture, or inventing new domains.

## Non-goals

- New backend domains, APIs, or InsuranceOps entity types
- Changes to Rev3b validations, mutations, permissions, or `accisure.insuranceOps.v2` schema
- Hardcoded dashboard metrics or decorative charts without derived data
- Dual / competing design systems (marketing and staff stay related)
- Customer self-service portal, claims CRUD, or public marketing rebuild in this phase
- Source-code implementation until explicitly authorized

## Relationship to prior specs

| Spec | Relationship |
| --- | --- |
| Modules 6–9 Rev3b | **Preserved** — functional source of truth for workflows and rules |
| 2026-12-03 UI redesign (navy/blue) | **Superseded for staff CRM tokens** by Abyssal Midnight palette below; public marketing may later align, not fork |

---

## §1 Master design system (approved)

### Color

| Name | Hex | Role |
| --- | --- | --- |
| Abyssal Midnight | `#041322` | Sidebar/chrome, primary text, strong emphasis |
| Heritage Navy | `#00385C` | Headings, nav active fill, **primary buttons** |
| Sovereign Gold | `#E8B954` | Selective brand emphasis only (e.g. “Sure” accent, rare highlights) — **not** large button fills |
| Glacier Cyan | `#56C8E8` | Links emphasis, focus companion, informational / pending cues |
| Emerald Mint | `#2BB588` | Healthy success states (Verified, Paid, healthy Active where appropriate) |
| Crisp Porcelain | `#FAFBFD` | App canvas |
| White | `#FFFFFF` | Panels, tables, dialogs, inputs |
| Border | `#E2E8F0` | Dividers, table rules, input borders |

**Semantic status (color + readable text always):**

| Meaning | Color family | Examples |
| --- | --- | --- |
| Healthy / success | Emerald Mint | Verified, Paid, currently effective coverage |
| Warning | Amber (derived from gold family, e.g. `#D97706`) | Due, Overdue, Pending review (urgency), More info requested |
| Error / blocked | Red | Rejected, Suspended, mutation errors |
| Informational / pending | Glacier Cyan family | Pending (vehicle), Draft, informational banners |

Primary buttons: Heritage Navy fill, **white text**, clear hover / focus / disabled.  
Do not rely on color alone — every status shows readable text (and preferably a badge with text).

### Typography

| Use | Face |
| --- | --- |
| Staff CRM UI / body | Manrope |
| IDs, policy numbers, plates, invoice refs | IBM Plex Mono |
| Marketing / auth display | Instrument Serif (**outside** staff CRM) |

### Density & spacing

- 4px base grid; page padding 24px desktop / 16px mobile  
- Compact tables (~40–44px rows) with readable spacing  
- Touch targets ≥40px on tablet  
- Cards only for interactive containers (filters, forms, dialogs)

### Shell

- Sidebar: Abyssal Midnight; active item Heritage Navy + Glacier Cyan left rail  
- Top bar: White / Porcelain, thin border; breadcrumbs + page actions  
- Brand: AcciSure with Sovereign Gold on “Sure” only  

### Components

Reusable kit (not per-page one-offs): Button, inputs, selects, StatusBadge, AlertBanner, ConfirmDialog, DataTable, PageHeader, EmptyState, PageLoader, Toast, filter bar, record header.

### One system

Public marketing and staff CRM share the same token set; marketing may use display serif and fuller photography — not a second palette.

---

## §2 Information architecture & change catalog (approved + refinements)

### Routes

**Keep all existing Modules 6–9 routes.** No new paths unless separately approved.

### Shared record header

| Zone | Content |
| --- | --- |
| Left | Title + mono secondary ID |
| Badges | Readable status text + semantic color |
| Right | Actions: **Primary → Secondary → Overflow** |
| Meta | Related-record links, dates, counts |

All actions retain existing permission checks and confirmation behavior.

### Cross-module navigation

Customer ↔ Vehicle ↔ Policy ↔ Premium deep links in tables, headers, and related panels. Destinations already exist.

### Dashboard (`/dashboard`)

**Layout:** Greeting + date filter → KPI strip → work queue + activity → quick actions.

#### KPI definitions (precise)

| KPI | Definition |
| --- | --- |
| Customers | Total customer records in InsuranceOps |
| Pending verification | Customers with `verificationStatus === "Pending review"` |
| More info requested | Shown **separately** if any customers have `More info requested` |
| Active ownerships | Ownership records active as of **today** (`isActiveOwnership`) |
| Effective policies | Policies for which `isPolicyEffective(policy, today)` is true |
| Premiums due | Count where `derivePremiumStatus` === `Due` |
| Premiums overdue | Count where `derivePremiumStatus` === `Overdue` (separate from Due) |
| Open claim references | Count of `claimRefs` only if length > 0; **omit KPI** if none / unavailable — do **not** invent a claims data source |

#### Date filter

- Filters **activity** and other genuinely date-based summaries only.  
- Does **not** silently change snapshot KPIs (customers, pending verification, active ownerships, effective-today policies, due/overdue premiums).

#### Work queues (real actionable rows only)

| Queue type | Destination | Notes |
| --- | --- | --- |
| Customer verification | Existing customer verification screen | Real pending customers |
| Premium collection | Existing premium detail | Real Due/Overdue invoices |
| Vehicle verification | Only if current implementation supports workflow + destination | Else omit from queue |
| Claim references | Display-only unless an existing claims destination exists | Never invent actions |

No fake queue rows.

### Visual-only vs workflow UX

**Visual-only:** tokens, type, shell chrome, kit restyle, denser tables, filter chrome, empty/loading cosmetics, mono IDs, badge styling.

**Workflow UX (approved for later implementation):**

1. Dashboard content becomes InsuranceOps-derived KPIs / queues / activity (same route).  
2. Stronger cross-module link targets in tables/headers.  
3. Standardized record header action order.  
4. Ops-oriented empty/filter copy.  
5. Optional sticky table headers.

**Not approved:** new domains/routes; Rev3b rule changes; hardcoded metrics.

### Responsive

| Breakpoint | Behavior |
| --- | --- |
| Desktop ≥1200 | Full columns; sidebar expanded |
| Tablet 768–1199 | Collapsible sidebar; may hide **secondary** columns only; **must retain record identifier + primary action** |
| Touch | ≥40px targets |

### Shared states

| State | Behavior |
| --- | --- |
| Loading | PageLoader / table skeleton |
| Empty | Explain + next useful action |
| Error | AlertBanner: what failed + next step (not “no payments” copy) |
| Success | Toast and/or inline success banner |
| Forbidden | Existing RoleGuard / hidden CTAs |

---

## §3 Screen specifications (CRM modules)

### Distinction: policy **Status** vs **Effective coverage**

| Concept | Source | UI label examples |
| --- | --- | --- |
| Stored / derived **policy status** | `status` / `derivePolicyStatus` | Active, Draft, Pending, Expired, Cancelled |
| **Effective coverage** | `isPolicyEffective(policy, asOfDate)` | Effective today / Not effective today |

A policy may show **Status: Active** and **Coverage: Not effective today** when the date window has not started or has ended (before hydrate normalization or when start is in the future). **Never merge these into one badge.**

---

### Customers

**List `/customers`**

- Filters: search, verification (incl. More info), account status, region, city  
- Dense table: mono ID, name, phone, email, verification badge, account badge, counts, actions  
- Actions (permission-aware): View; Edit (`customer:edit`); Verify (`customer:verify`); overflow  
- Empty: “No customers match…” + Register Customer (if permitted) — not an error state  

**Record `/customers/[id]` (+ tabs)**

- Header: name, mono ID, verification + account + insured/effective summary badges  
- Actions: Edit (primary); verification/status secondary; overflow (portal unlink, etc.)  
- Tabs unchanged: Overview, Personal, Verification, Vehicles, Policies, Accidents, Claims, Documents, Activity  
- Overview includes portal-link section and related vehicles / policies / premiums links  
- Loading / error / success via shared patterns  

---

### Vehicles

**List `/vehicles`**

- Filters: search, verification, vehicle status  
- Columns: mono ID, registration (mono), make/model, owner link, verification, status, policies count, actions  
- Identifier + View/Edit remain visible on tablet  

**Record `/vehicles/[id]` and customer vehicle routes**

- Ownership details: plate, VIN (or Not provided), dates, status, verification  
- Ownership history: prior ownership end date / inactive prior record when applicable (from store; no invented history)  
- Owner link → customer  
- Linked policies table with policy links  
- Transfer: secondary/primary per permissions; when Active policies exist, show **blocking banner** (cancel policies first) and disable continue — existing Rev3b rule, not a new rule  
- Vehicle verification control remains `vehicle:verify`-gated where applicable  

---

### Policies

**List `/policies`**

- Filters: search, status, product  
- Columns: policy number (mono), customer link, vehicle/plate link, product, window, **Status**, **Coverage (effective)**, sum insured, actions  
- Status and Coverage are separate columns/badges  

**Record `/policies/[id]`**

- Header shows both Status and Effective coverage  
- Activation UI only when existing status/permission rules allow; schedule fields unchanged; ConfirmDialog where already used  
- Cancel: `policy:cancel` + ConfirmDialog (not `policy:edit`)  
- Linked invoices → `/premiums/[id]`  
- Example state to design for: **Active + Not effective today** (future start or ended window)  

---

### Premiums

**List `/premiums`**

- Columns: invoice (mono), policy link, customer link, due date, amount, amount paid, balance, period, status, actions  
- Status Due vs Overdue distinct  

**Record `/premiums/[id]`**

- Header: invoice #, amount, amount paid, balance remaining, status text  
- Transactions table  
- **Empty transactions:** calm empty state (“No payments recorded yet”) + invite to Record payment — **must not** look like a payment failure / error banner  
- Payment form: record payment (`premium:record-payment`); waive/cancel with confirms  
- Error state reserved for failed mutations / overpay rejection messaging  

---

## Implementation boundaries (when authorized later)

1. Keep `InsuranceOpsProvider` and `accisure.insuranceOps.v2`.  
2. Derive dashboard analytics from InsuranceOps only.  
3. Preserve routes, permissions, validations, mutations unless a specific change is approved.  
4. No hardcoded KPIs; omit claim KPI if no refs.  
5. Reusable components over per-page styling.  
6. Add/update tests for changed interactions when implementing.  
7. Delivery sequence: design system → dashboard → Customers → Vehicles → Policies → Premiums.

## Mockup coverage checklist

Interactive mockups accompanying this review must demonstrate:

- [x] Customers list filters, dense table, permission-aware actions  
- [x] Customers empty state (not error)  
- [x] Customer record tabs, portal section, related vehicles/policies/premiums  
- [x] Vehicles ownership details, owner links, linked policies, verification, transfer + Active-policy restriction banner  
- [x] Policies Status vs Effective coverage distinguished (including Active + not effective)  
- [x] Policy activation/cancel affordances with permission/confirm notes  
- [x] Linked invoices from policy  
- [x] Premiums amount / paid / balance / transactions / payment form  
- [x] Empty transactions ≠ payment failure  
- [x] Loading, error, empty, success samples  
- [x] Readable status text, semantic colors, mono IDs, tablet column priority  

## Implementation authorization

**Phase 1 authorized and landed** (tokens, UI kit, AppShell).

**Phase 2 authorized** (dashboard InsuranceOps KPIs/queues/activity → Customers → Vehicles → Policies → Premiums layout passes). Spec remains frozen for design rules; implementation must not invent domains, change Rev3b rules, or hardcode metrics.

Until further authorization beyond Phase 2, make no out-of-sequence or out-of-scope source changes.
