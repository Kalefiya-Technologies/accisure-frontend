# AcciSure Modules 6–9 Design

**Date:** 2026-12-03  
**Status:** Ready for user review  
**Scope:** ACC-MOD-06 Customer Management, ACC-MOD-07 Vehicle Management, ACC-MOD-08 Insurance Policy Management, ACC-MOD-09 Premium Management  
**Stack:** Frontend only (`accisure-frontend`) with client/mock domain store (same pattern as Modules 1–3 auth)  
**Approach:** Customer-centric Insurance Operations slice — full CRM for customers; working Vehicles/Policies/Premiums list/detail with create/edit primarily started from the customer

## Goal

Deliver staff-facing Customer, Vehicle, Policy, and Premium management on top of the Modules 1–3 AppShell, auth, and UI kit, using a single client-persisted domain store so authorized staff can register and manage customers, link optional portal accounts, verify identity documents, attach vehicles, issue policies, and track premiums — without a real backend.

## Non-goals

- Modules 4–5 (Users, Roles & Permissions admin rebuild) and Modules 10–21 feature depth
- Real backend, object storage, payment gateway, email, or insurer integrations
- Shared/joint vehicle ownership workflows (explicitly out of scope; one active owner per vehicle)
- Auto-creating portal logins from CRM registration
- Auto-creating vehicles or policies from customer registration
- Premium marketing / visual redesign (neutral operational UI)
- Full Accident/Claim CRUD (customer tabs show related/placeholder data by `customerId` only)

## Locked decisions

| Decision | Choice |
| --- | --- |
| Module slice | 6–9 together |
| Spec source | Module 6 from product spec; 7–9 drafted from domain + user-approved field lists |
| Stack | Frontend + `InsuranceOpsProvider` (context + localStorage) |
| Depth | Customer-centric: rich customer tabs; Vehicles/Policies/Premiums have list/detail; create/edit mainly from customer |
| Portal vs CRM | Separate. Staff creates CRM only. Portal stays `/register`. Staff may link an existing Vehicle Owner login after verification |
| Verification (customer) | Staff review of profile + documents → Approve / Reject / Request more info |
| Data approach | Domain store (not mock API-only) |
| Calculated fields | Derive policy expiry and list counts from source records; do not persist duplicate aggregates |
| Ownership model | One active owner per vehicle; no shared-ownership process in this slice |
| UI kit | Reuse Modules 1–3 components; no duplicate kit |
| Nav targets | `/customers`, `/vehicles`, `/policies`, `/premiums`; other `/operations/*` remain placeholders |

---

## §1 Architecture and routes

### Provider tree

```
Providers (Auth, Notifications, Toast, InsuranceOps)
├── Public / Auth routes (unchanged)
└── Protected routes → RoleGuard → AppShell → module pages
```

`InsuranceOpsProvider` is the **single source of truth** for customers, vehicles, policies, premiums, documents, verification history, and activity events. Portal accounts remain in `AuthContext` / auth store. CRM may store `linkedAccountId` only after a verified link.

### Hard business rules (cross-module)

1. Creating a customer does **not** create a vehicle, policy, premium, or portal login.
2. Creating a vehicle does **not** create a policy or premium.
3. A customer is **not insured** until an **Active** policy exists for them (portal Active ≠ insured).
4. A policy must reference an existing customer and an existing vehicle **owned by that customer**.
5. Failed or incomplete policy activation must **not** create premium records.
6. Customers, vehicles, and policies associated with historical claims (or disposed/expired/cancelled history) are **preserved** — no hard delete when history exists.
7. Policy expiration status is **derived** from start/end dates (and cancellation) via store logic, not a manually stale duplicate field alone.
8. List counts (# vehicles, # policies, # claims, etc.) are **computed** at read time from related collections.

### Route map

#### Customers (ACC-MOD-06)

| Page | Route |
| --- | --- |
| Customer List | `/customers` |
| Register Customer | `/customers/new` |
| Customer Details (default Overview) | `/customers/[id]` |
| Edit Customer | `/customers/[id]/edit` |
| Customer Verification | `/customers/[id]/verification` |
| Customer Vehicles | `/customers/[id]/vehicles` |
| New vehicle for customer | `/customers/[id]/vehicles/new` |
| Edit vehicle for customer | `/customers/[id]/vehicles/[vehicleId]/edit` |
| Customer Policies | `/customers/[id]/policies` |
| New policy for customer | `/customers/[id]/policies/new` |
| Customer Accidents | `/customers/[id]/accidents` |
| Customer Claims | `/customers/[id]/claims` |
| Customer Documents | `/customers/[id]/documents` |
| Customer Activity | `/customers/[id]/activity` |

Customer detail **tabs** (Overview, Personal Information, Verification, Vehicles, Policies, Accidents, Claims, Documents, Activity) share one customer header and stay consistent across nested routes. Nested paths above are the canonical deep links; the default `/customers/[id]` shows Overview.

#### Vehicles (ACC-MOD-07)

| Page | Route |
| --- | --- |
| Vehicle List | `/vehicles` |
| Vehicle Details | `/vehicles/[id]` |

Create/edit primarily from the customer Vehicles tab routes above. Standalone `/vehicles/new` is optional and, if present, must still require selecting a customer first.

#### Policies (ACC-MOD-08)

| Page | Route |
| --- | --- |
| Policy List | `/policies` |
| Policy Details | `/policies/[id]` |

Create/edit primarily from the customer Policies tab (vehicle must belong to that customer).

#### Premiums (ACC-MOD-09)

| Page | Route |
| --- | --- |
| Premium List | `/premiums` |
| Premium Details | `/premiums/[id]` |

Create/schedule primarily from policy detail (and surfaced on customer policy views). Recording payment updates premium status; it does not change vehicle ownership.

### Navigation

Update dashboard/nav config so Customer Operations / Insurance Operations items point to:

| Navigation item | Route |
| --- | --- |
| Customers | `/customers` |
| Vehicles | `/vehicles` |
| Policies | `/policies` |
| Premiums | `/premiums` |

Keep remaining operations modules as `/operations/[section]` placeholders until their phases.

### Permissions

Extend `Permission` in `auth-types` / `ROLE_PERMISSIONS` as needed. Check at **navigation**, **route (`RoleGuard`)**, **UI actions**, and **store actions**.

| Permission | Purpose |
| --- | --- |
| `customer:view` | List/detail/tabs (exists) |
| `customer:create` | Register customer |
| `customer:edit` | Update profile, documents metadata, portal link/unlink |
| `customer:verify` | Approve / Reject / Request more info |
| `customer:manage-status` | Change account status |
| `vehicle:view` | List/detail |
| `vehicle:create` | Register vehicle for a customer |
| `vehicle:edit` | Update vehicle; change vehicle/verification status |
| `policy:view` | List/detail (exists) |
| `policy:create` | Create draft/pending policy |
| `policy:edit` | Update draft/pending policy fields |
| `policy:activate` | Activate policy when conditions satisfied (may create premium schedule) |
| `premium:view` | List/detail |
| `premium:create` | Create premium/invoice rows when allowed |
| `premium:edit` | Update premium; record payment / waive / cancel |

**Role mapping (this slice):**

| Role | Permissions granted for 6–9 |
| --- | --- |
| Insurance Staff | `customer:view/create/edit/verify`, `vehicle:view/create/edit`, `policy:view/create/edit`, `premium:view` |
| Insurance Officer | All Insurance Staff grants + `customer:manage-status`, `policy:activate`, `premium:create/edit` |
| Payment Administrator | `customer:view`, `policy:view`, `premium:view/edit` |
| System Administrator | Union of all customer/vehicle/policy/premium permissions above (demo administration) |
| Vehicle Owner | No CRM staff routes; portal permissions unchanged; this slice does not build owner-facing CRM |

Custom `customPermissions` on an account may add individual grants; store actions still require the specific permission.

Unauthorized direct URL or store invocation → deny (`/403` or `{ ok: false, error }`). No reliance on hiding buttons alone.

---

## §2 Customer Management (ACC-MOD-06)

### Purpose

Manage vehicle owners and their customer profiles for staff operations.

### Functional requirements

| ID | Requirement | Coverage |
| --- | --- | --- |
| ACC-CMP-FR-001 | Display customers | `/customers` list |
| ACC-CMP-FR-002 | Authorized staff register customers | `/customers/new` |
| ACC-CMP-FR-003 | Customer profile updates | `/customers/[id]/edit` |
| ACC-CMP-FR-004 | Customer verification | Verification tab + history |
| ACC-CMP-FR-005 | Display customer vehicles | Vehicles tab |
| ACC-CMP-FR-006 | Display customer policies | Policies tab |
| ACC-CMP-FR-007 | Display customer accident history | Accidents tab (placeholder/related) |
| ACC-CMP-FR-008 | Display customer claim history | Claims tab (placeholder/related) |
| ACC-CMP-FR-009 | Customer status management | Account status actions |
| ACC-CMP-FR-010 | Display customer documents | Documents tab |
| ACC-CMP-FR-011 | Search and filtering | List filters |
| ACC-CMP-FR-012 | Customer activity history | Activity tab |

### Registration fields

| Field | Required on create | Notes |
| --- | --- | --- |
| First name | Yes | |
| Middle name | No | |
| Last name | Yes | |
| Date of birth | No | May be required later for verification completeness |
| Gender | No | Shown; not required unless process tightens |
| Email | Yes | Used for duplicate checks and portal link matching |
| Phone number | Yes | Duplicate check |
| Alternative phone | No | |
| Address | Yes | |
| Region | Yes | |
| City | Yes | |
| Customer identification type | Yes | e.g. National ID, Passport, Driver license |
| Identification number | Yes when ID type selected | Duplicate check |
| Customer documents | No on create | Uploadable during register or later |

**Customer ID:** system-generated, immutable. Staff never enter it.

### List columns

Customer ID, Customer name, Phone, Email, Verification status, Number of vehicles, Number of policies, Number of claims, Account status, Actions (View / Edit / Verify as permitted).

**Filters / search:** free text across name, phone, email, customer ID, identification number; filters for verification status, account status, region, city.

### Details tabs

1. **Overview** — counts (derived), verification/account badges, recent activity  
2. **Personal Information** — profile read view; Edit; optional portal link/unlink  
3. **Verification** — profile snapshot + documents; Approve / Reject / Request more info + note; history list  
4. **Vehicles** — table + register vehicle CTA  
5. **Policies** — table + create policy CTA  
6. **Accidents** — related/placeholder by `customerId`; empty state if none  
7. **Claims** — related/placeholder by `customerId`; empty state if none  
8. **Documents** — all customer document metadata; demo storage disclaimer  
9. **Activity** — append-only activity feed for this customer  

### Verification status × Account status

| Verification status | Account status |
| --- | --- |
| Unverified | Active |
| Pending review | Active |
| Verified | Active |
| Rejected | Active or Suspended |
| More info requested | Active |

Account statuses used in CRM: `Active` | `Inactive` | `Suspended`.

Verification workflow statuses: `Unverified` | `Pending review` | `Verified` | `Rejected` | `More info requested`.

Submitting for review (staff or after docs uploaded) moves `Unverified` / `More info requested` → `Pending review`. Decisions:

- **Approve** → `Verified`; record history  
- **Reject** → `Rejected`; optional prompt to Suspend account; record history  
- **Request more info** → `More info requested`; record history  

Every decision stores: staff member id/name, date/time, decision, note.

### Duplicate prevention

On create/update, check existing customers by **identification number**, **phone**, and **email** (normalized). If matches exist:

1. Block silent create.  
2. Show possible-duplicate warning with links to existing records.  
3. Staff may proceed only via explicit **Create anyway** confirmation (audited in activity).  

### Portal account linking

- Staff looks up an existing Vehicle Owner account (by email or account id).  
- Before save, verify the account **belongs to this customer** (email match to customer email, or explicit confirmed match of identity fields).  
- Do **not** expose unrelated portal account listings or PII.  
- Link stores `linkedAccountId` on the customer.  
- Unlink clears `linkedAccountId` only; CRM customer and portal account both remain.  
- CRM register never creates a portal login.

### Documents

Store metadata separately from demo bytes:

- `id`, `customerId`, optional `vehicleId` / `policyId`, `fileName`, `fileType`, `sizeBytes`, `purpose`, `storageRef`, `uploadedBy`, `uploadedAt`  
- Browser-local / mock blob storage is **demo only** — UI must indicate not production-secure.

### Status management & deletion

- Status changes use `ConfirmDialog`.  
- If the customer has any historical claims (or claim placeholder records), **hard delete is forbidden**; only status changes allowed.  
- Prefer soft retention always for seeded historical demos.

---

## §3 Vehicles, Policies, and Premiums (ACC-MOD-07–09)

### Module 7 — Vehicles

#### Fields

| Field | Purpose |
| --- | --- |
| Vehicle ID | Auto, immutable |
| Registration number | License plate |
| Make | e.g. Toyota |
| Model | e.g. Corolla |
| Year | Manufacturing year |
| Color | Vehicle color |
| VIN/chassis number | Unique vehicle identification |
| Vehicle type | Private, commercial, motorcycle, etc. |
| Ownership start date | When customer acquired ownership |
| Ownership end date | When ownership ended, if applicable |
| Verification status | `Pending` / `Verified` / `Rejected` |
| Vehicle status | `Active` / `Inactive` / `Disposed` |
| Customer ID | Linked customer |

**Ownership verification** and **vehicle status** are separate. A vehicle may be registered while verification is still `Pending`.

#### Rules

- A customer may own multiple vehicles.  
- Registering a vehicle does not create a policy.  
- Disposed vehicles retain historical policies and claims.  
- Duplicate VIN or plate conflicts are checked and flagged.  
- **Never** permit two **Active** ownership records for the same vehicle (same VIN/plate identity) under the one-owner rule. Changing owner requires ending prior ownership (`ownershipEndDate` + status) before a new active link.  
- Shared ownership is out of scope.

#### List columns (standalone `/vehicles`)

Vehicle ID, registration number, make/model, year, owner (customer name), verification status, vehicle status, # policies (derived), actions.

### Module 8 — Policies

#### Fields

| Field | Purpose |
| --- | --- |
| Policy ID | Internal automatic ID |
| Policy number | Unique insurance reference, system-generated and immutable after create |
| Customer ID | Insured customer |
| Vehicle ID | Insured vehicle |
| Insurance company ID | Issuing insurer (seeded mock insurers) |
| Product type | Comprehensive or third-party (extensible) |
| Coverage details | What the policy covers (text/structured mock) |
| Sum insured | Maximum insured value |
| Deductible | Customer contribution |
| Start date | Commencement |
| End date | Expiration |
| Status | `Draft` / `Pending` / `Active` / `Expired` / `Cancelled` |

#### Rules

1. Policy must reference existing customer and vehicle.  
2. Vehicle must be associated with that customer (active ownership unless viewing historical policy on prior ownership — new policies require current customer–vehicle link).  
3. Policy must not become `Active` before required approval/activation conditions are satisfied (`policy:activate`). Activation conditions in this mock: customer exists; vehicle exists and belongs to customer; required fields present; start/end valid; activator authorized.  
4. Expiration: store logic derives `Expired` when `endDate` is before the client’s current local date and stored status is `Active` (normalize on read and on hydrate). Cancelled stays `Cancelled`.  
5. Preserve expired and cancelled policies for historical claim verification.  
6. One vehicle may have multiple policies over time; **overlapping Active policies for the same vehicle + same product type** are blocked (insurer control rule for this slice).  
7. Successful activation may create the initial premium schedule (Module 9); **failed activation creates none**.

#### List columns

Policy number, customer, vehicle (plate), product type, start/end, status, sum insured, actions.

### Module 9 — Premiums

#### Fields

| Field | Purpose |
| --- | --- |
| Premium ID | Auto |
| Policy ID | Related policy |
| Customer ID | Customer responsible for payment |
| Due date | Payment deadline |
| Amount | Amount payable |
| Currency | e.g. `ETB` |
| Period label | Annual, monthly, installment |
| Status | `Due` / `Paid` / `Overdue` / `Waived` / `Cancelled` |
| Paid date | When payment confirmed |
| Payment reference | Transaction reference |
| Invoice number | Unique invoice reference (auto) |

#### Rules

- Premiums belong to a policy; customer id is denormalized for query convenience but must match policy.customerId.  
- Overdue may be derived when `dueDate < today` and status is `Due`.  
- Recording payment does not alter vehicle ownership or invent policies.  
- Waive/cancel require confirm dialog and permission.  
- No premiums auto-created on draft/pending policy create — only on successful activation (or explicit `premium:create` on an Active policy if staff adds installments).

#### List columns

Invoice number, policy number, customer, due date, amount + currency, period, status, actions.

---

## §4 UI patterns, data flow, errors, and testing

### UI patterns

- Reuse Modules 1–3 kit: `AppShell`, `PageHeader`, `DataTable`, `Pagination`, form controls, `FileUpload`, `StatusBadge`, `AlertBanner`, `ConfirmDialog`, `EmptyState`, `LoadingState` / loaders, toasts.  
- Do not create duplicate design-system components.  
- Customer tabs consistent across nested routes; shared customer header.  
- Confirmation dialogs for important status changes (account suspend, verification decisions, policy activate/cancel, premium waive, delete attempts).  
- Clear empty states when no vehicles, policies, claims, accidents, or documents.  
- Show loading, success, and error states.

### Data flow

1. Seed demo data on first hydrate.  
2. Persist store snapshot to `localStorage`.  
3. Pages subscribe via `useInsuranceOps()`.  
4. All mutations go through store actions that enforce permissions + business rules.  
5. Derived reads: counts, expiry, overdue — computed in selectors/helpers.

### Errors and permissions

- Inline field validation for forms.  
- Rule violations → `AlertBanner` / toast with actionable message (e.g. duplicate list).  
- Unauthorized route → `/403`.  
- Unauthorized store action → `{ ok: false, error: "..." }` without mutating state.

### Testing (minimum)

Store/unit:

- Immutable auto IDs for customer/vehicle/policy/premium  
- Customer duplicate warning + explicit create-anyway path  
- Verification history records staff, date, decision, note  
- Portal link requires belonging check; unlink preserves both sides  
- No cascade create (customer ↛ vehicle/policy; vehicle ↛ policy; failed activation ↛ premiums)  
- One active owner per vehicle  
- Overlapping active same-product policies blocked  
- Policy expiry derivation  
- Customer with historical claims cannot be hard-deleted  
- Failed policy activation does not create premium records  

UI/light:

- List columns render  
- Tab routes keep customer header  
- Permission-gated CTAs and `RoleGuard` on routes  

---

## §5 Locked business rules checklist

- [ ] Customer registration ≠ vehicle, policy, premium, or portal account  
- [ ] Customer ≠ insured until Active policy  
- [ ] Customer ID / Vehicle ID / Policy ID / Premium ID / Invoice number auto + immutable (policy number system-assigned unique)  
- [ ] Duplicate customer: warn on email/phone/ID number; explicit confirm to proceed  
- [ ] Verification history for every Approve / Reject / Request more info  
- [ ] Portal link verified before save; no exposure of other customers’ accounts; unlink independent  
- [ ] Document metadata ≠ secure production storage  
- [ ] Vehicle verification status ≠ vehicle status  
- [ ] Disposed vehicle keeps historical policies/claims  
- [ ] No two active owners for same vehicle  
- [ ] Policy requires customer + vehicle ownership match  
- [ ] Activation gated; failure creates no premiums  
- [ ] Expired/cancelled policies preserved  
- [ ] Overlapping Active policies same vehicle + product blocked  
- [ ] Counts and expiry/overdue derived, not duplicated as source of truth  
- [ ] Permissions enforced in nav, routes, UI, and store  
- [ ] Claims history blocks hard delete of customer  

---

## §6 Store structure, TypeScript types, and CRUD actions

### Suggested files

| File | Responsibility |
| --- | --- |
| `app/lib/insurance-ops-types.ts` | Types, status unions, action results |
| `app/lib/insurance-ops-core.ts` | Pure helpers: IDs, duplicates, expiry, ownership checks, permission-gated reducers |
| `app/lib/insurance-ops-seed.ts` | Demo seed data |
| `app/context/InsuranceOpsContext.tsx` | Provider, hydration, localStorage, hooks |
| `app/lib/insurance-ops-*.test.ts` | Unit tests |

Wire `InsuranceOpsProvider` in `app/components/Providers.tsx` beside Auth.

### Core types (canonical)

```ts
export type CustomerVerificationStatus =
  | "Unverified"
  | "Pending review"
  | "Verified"
  | "Rejected"
  | "More info requested";

export type CustomerAccountStatus = "Active" | "Inactive" | "Suspended";

export type IdType = "National ID" | "Passport" | "Driver License" | "Other";

export type VehicleVerificationStatus = "Pending" | "Verified" | "Rejected";
export type VehicleStatus = "Active" | "Inactive" | "Disposed";
export type VehicleType = "Private" | "Commercial" | "Motorcycle" | "Other";

export type PolicyStatus = "Draft" | "Pending" | "Active" | "Expired" | "Cancelled";
export type ProductType = "Comprehensive" | "Third-party";

export type PremiumStatus = "Due" | "Paid" | "Overdue" | "Waived" | "Cancelled";

export interface CustomerDocument {
  id: string;
  customerId: string;
  vehicleId?: string;
  policyId?: string;
  fileName: string;
  fileType: string;
  sizeBytes: number;
  purpose: string;
  storageRef: string; // demo ref only
  uploadedBy: string;
  uploadedAt: string;
}

export interface VerificationHistoryEntry {
  id: string;
  customerId: string;
  decision: "Approve" | "Reject" | "Request more info";
  note: string;
  staffAccountId: string;
  staffName: string;
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  entityType: "customer" | "vehicle" | "policy" | "premium";
  entityId: string;
  customerId?: string;
  action: string;
  summary: string;
  actorAccountId: string;
  actorName: string;
  createdAt: string;
  meta?: Record<string, string>;
}

export interface Customer {
  id: string; // immutable
  firstName: string;
  middleName?: string;
  lastName: string;
  dateOfBirth?: string;
  gender?: string;
  email: string;
  phone: string;
  alternativePhone?: string;
  address: string;
  region: string;
  city: string;
  identificationType: IdType;
  identificationNumber: string;
  verificationStatus: CustomerVerificationStatus;
  accountStatus: CustomerAccountStatus;
  linkedAccountId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Vehicle {
  id: string;
  customerId: string;
  registrationNumber: string;
  make: string;
  model: string;
  year: number;
  color: string;
  vin: string;
  vehicleType: VehicleType;
  ownershipStartDate: string;
  ownershipEndDate?: string;
  verificationStatus: VehicleVerificationStatus;
  status: VehicleStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Policy {
  id: string;
  policyNumber: string;
  customerId: string;
  vehicleId: string;
  insuranceCompanyId: string;
  productType: ProductType;
  coverageDetails: string;
  sumInsured: number;
  deductible: number;
  startDate: string;
  endDate: string;
  status: PolicyStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Premium {
  id: string;
  policyId: string;
  customerId: string;
  dueDate: string;
  amount: number;
  currency: string; // e.g. "ETB"
  periodLabel: string;
  status: PremiumStatus;
  paidDate?: string;
  paymentReference?: string;
  invoiceNumber: string;
  createdAt: string;
  updatedAt: string;
}

export interface InsuranceCompany {
  id: string;
  name: string;
}

export interface InsuranceOpsState {
  customers: Customer[];
  vehicles: Vehicle[];
  policies: Policy[];
  premiums: Premium[];
  documents: CustomerDocument[];
  verificationHistory: VerificationHistoryEntry[];
  activityEvents: ActivityEvent[];
  insuranceCompanies: InsuranceCompany[];
  /** Optional placeholder relations until Modules 10+ */
  accidentRefs: { id: string; customerId: string; summary: string; date: string; status: string }[];
  claimRefs: { id: string; customerId: string; summary: string; date: string; status: string }[];
}

export type OpsActionResult =
  | { ok: true; id?: string; warnings?: string[] }
  | { ok: false; error: string; duplicates?: Customer[] };
```

### Selectors (derived)

- `getCustomerVehicleCount(customerId)`  
- `getCustomerPolicyCount(customerId)`  
- `getCustomerClaimCount(customerId)`  
- `listCustomerActivity(customerId)`  
- `derivePolicyStatus(policy, today)` → may return `Expired` when dates require  
- `derivePremiumStatus(premium, today)` → may return `Overdue`  
- `findCustomerDuplicates({ email, phone, identificationNumber, excludeId? })`  
- `assertVehicleOwner(customerId, vehicleId)`  
- `hasActiveOwnerConflict(vin | registrationNumber, excludeVehicleId?)`

### CRUD / domain actions

All actions accept `actor: { accountId, name, permissions }` (from auth) and return `OpsActionResult`.

**Customers**

| Action | Permission | Behavior |
| --- | --- | --- |
| `listCustomers(filters)` | `customer:view` | Filtered list + derived counts |
| `getCustomer(id)` | `customer:view` | Detail aggregate |
| `createCustomer(payload, { acknowledgeDuplicates? })` | `customer:create` | Auto ID; if duplicates and flag false/omitted → `{ ok:false, duplicates }`; if flag true → create + activity noting acknowledgement |
| `updateCustomer(id, payload, { acknowledgeDuplicates? })` | `customer:edit` | No ID change; same duplicate gate excluding self |
| `setCustomerAccountStatus(id, status)` | `customer:manage-status` | Confirm at UI; activity |
| `submitCustomerForReview(id)` | `customer:edit` or `customer:verify` | → Pending review |
| `decideCustomerVerification(id, decision, note)` | `customer:verify` | History + status; activity |
| `linkPortalAccount(customerId, accountId)` | `customer:edit` | Belonging check |
| `unlinkPortalAccount(customerId)` | `customer:edit` | Clears link only |
| `addCustomerDocument(...)` | `customer:edit` | Metadata + demo ref |
| `deleteCustomer(id)` | `customer:manage-status` | **Fails** if claimRefs/history exist |

**Vehicles**

| Action | Permission | Behavior |
| --- | --- | --- |
| `listVehicles(filters)` | `vehicle:view` | |
| `getVehicle(id)` | `vehicle:view` | |
| `createVehicle(payload)` | `vehicle:create` | Requires customer; VIN/plate checks; one active owner |
| `updateVehicle(id, payload)` | `vehicle:edit` | |
| `setVehicleStatus` / `setVehicleVerificationStatus` | `vehicle:edit` | Separate fields |

**Policies**

| Action | Permission | Behavior |
| --- | --- | --- |
| `listPolicies` / `getPolicy` | `policy:view` | Derived expiry on read/sync |
| `createPolicy(payload)` | `policy:create` | Draft/Pending only; ownership checks; no premiums |
| `updatePolicy(id, payload)` | `policy:edit` | Not for terminal historical edits beyond allowed fields |
| `activatePolicy(id)` | `policy:activate` | Conditions; on success set Active + create premium schedule; on failure no premiums |
| `cancelPolicy(id)` | `policy:activate` or `policy:edit` | → Cancelled; preserve record |

**Premiums**

| Action | Permission | Behavior |
| --- | --- | --- |
| `listPremiums` / `getPremium` | `premium:view` | Derived overdue |
| `createPremium(payload)` | `premium:create` | Policy must be Active (or allow explicit admin correction) |
| `recordPremiumPayment(id, { paidDate, paymentReference })` | `premium:edit` | → Paid |
| `waivePremium` / `cancelPremium` | `premium:edit` | Confirm at UI |

### localStorage

- Key e.g. `accisure.insuranceOps.v1`  
- Versioned snapshot; migrate or reset safely if shape changes  
- Seed once when empty; do not overwrite user mutations on refresh  

---

## §7 Implementation sequence and acceptance criteria

### Sequence

1. **Types + core helpers + seed + tests** — pure logic first (IDs, duplicates, ownership, activation/premium gate, delete guard, expiry).  
2. **InsuranceOpsProvider** — hydrate/persist; wire into `Providers`.  
3. **Permissions** — extend `Permission` + `ROLE_PERMISSIONS`; update nav hrefs to `/customers|vehicles|policies|premiums`.  
4. **Customer list + register + edit** — FR-001–003, 011; duplicate UX.  
5. **Customer detail shell + tabs** — Overview, Personal, Documents, Activity; empty states.  
6. **Verification** — decisions + history (FR-004).  
7. **Portal link/unlink** — belonging checks.  
8. **Account status management** — FR-009; no hard delete with claims.  
9. **Vehicles** — customer tab create/edit + `/vehicles` list/detail (FR-005).  
10. **Policies** — customer tab create + activate + `/policies` list/detail (FR-006).  
11. **Premiums** — created on activation; list/detail; record payment (Module 9).  
12. **Accidents/Claims tabs** — read-only refs + empty states (FR-007–008).  
13. **Smoke acceptance** — permissions, nav, persistence across refresh.

### Acceptance criteria

- All Module 6 routes in §1 render under AppShell with breadcrumbs and permission gates.  
- Staff can register a customer with auto Customer ID and required fields; no vehicle/policy/portal created.  
- Duplicate email/phone/ID number surfaces warning; create requires explicit acknowledgement.  
- Verification Approve/Reject/Request more info writes history (staff, date, decision, note).  
- Portal link refuses accounts that fail belonging check; unlink keeps both records.  
- Documents show metadata and demo-storage disclaimer.  
- Vehicle create from customer works; verification status independent of vehicle status; disposed vehicles remain listed for history; second active owner for same VIN/plate rejected.  
- Policy create requires customer+vehicle match; activation success can create premiums; activation failure does not; overlapping Active same product on same vehicle rejected; expired/cancelled preserved.  
- Premium list shows currency, invoice number, payment fields; payment recording works.  
- Customer with claim history cannot be hard-deleted.  
- Counts and expiry/overdue are derived from records.  
- Nav items Customers/Vehicles/Policies/Premiums hit the new routes; other operations stubs remain.  
- Unit tests listed in §4 pass; app builds.

### Risks

| Risk | Mitigation |
| --- | --- |
| Store file grows large | Split `*-core` / seed / context; keep pages thin |
| Permission gaps on System Administrator | Explicitly grant ops perms in ROLE_PERMISSIONS for admin demo |
| Confusion with `/operations/customers` | Redirect old ops customer/policy URLs to new routes or leave stub copy pointing to new modules |
| Module 7–9 product spec arrives later | Field lists locked here; diff carefully when official MOD-07–09 text arrives |
| localStorage quota with demo files | Store metadata + small refs only; do not persist large raw files |

### Follow-on (parked)

- Official Module 7–9 spec reconciliation  
- Modules 10+ accidents/claims depth replacing placeholder refs  
- Real document storage and payments  
- Shared ownership, multi-insurer edge cases beyond mock companies  

---

## Success criteria

- ACC-CMP-FR-001–012 satisfied in the frontend mock  
- Customer-centric Vehicles/Policies/Premiums usable per locked rules in §§1–4 and user adjustments  
- No agreed business rule silently weakened  
- Developer can implement from this document without guessing IDs, statuses, permissions, or cascade behavior  
