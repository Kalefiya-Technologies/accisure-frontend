# AcciSure Modules 6–9 Design

**Date:** 2026-12-03  
**Status:** Ready for user review (revision 3b)  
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
- Overpayments (rejected in this slice)
- Hard deletion of operational customers/vehicles that have related history (status-managed retention)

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
| Calculated fields | Derive policy expiry, coverage effectiveness, list counts, premium balances/overdue from source records |
| Ownership model | One active owner per vehicle; transfer = end prior ownership record + create new ownership record; **block transfer while prior ownership has any `Active` policy** (coverage does not transfer) |
| Policy overlap identity | Overlap uses **physical vehicle identity** (normalized plate and/or non-blank VIN) across ownership records, not only `vehicleId` |
| Active ownership | Date-aware interval: `status === "Active"`, start inclusive, end exclusive (`asOfDate < ownershipEndDate` if set); transfer also sets prior status to `Inactive` |
| Invoice balance | Due/Overdue = amount − payments; Paid/Waived/Cancelled = 0 (payments history retained) |
| Storage newer version | Valid future schema versions are preserved; enter read-only compatibility error state; **no** seed and **no** v2 persist over newer data |
| Premium model | Invoice (`Premium`) ≠ payment (`PaymentTransaction`); multiple transactions per invoice; no overpayment |
| Schedule generation | Explicit schedule config passed into successful `activatePolicy` only |
| Deletion | Prefer account/vehicle status; hard delete only when no related records |
| Activation verification | Customer must be `Verified`; vehicle ownership verification must be `Verified` |
| Insured rule | Effective coverage uses status **and** date window (`isPolicyEffective`) |
| Cancellation | Dedicated `policy:cancel` (not `policy:edit`) |
| UI kit | Reuse Modules 1–3 components; no duplicate kit |
| Nav targets | `/customers`, `/vehicles`, `/policies`, `/premiums`; other `/operations/*` remain placeholders |
| Authz reality | Client permission checks are demo-only; production would enforce on a backend |

---

## §1 Architecture and routes

### Provider tree

```
Providers (Auth, Notifications, Toast, InsuranceOps)
├── Public / Auth routes (unchanged)
└── Protected routes → RoleGuard → AppShell → module pages
```

`InsuranceOpsProvider` is the **single source of truth** for customers, vehicles, policies, premiums, payment transactions, documents, verification history, and activity events. Portal accounts remain in `AuthContext` / auth store. CRM may store `linkedAccountId` only after a verified link.

### Hard business rules (cross-module)

1. Creating a customer does **not** create a vehicle, policy, premium, payment, or portal login.
2. Creating a vehicle does **not** create a policy, premium, or payment.
3. A customer is **insured / covered** only when at least one policy is **effective** for the evaluation date (see `isPolicyEffective`). Portal Active ≠ insured.
4. A policy must reference an existing customer and an existing vehicle **owned by that customer** for the policy’s effective period (new policies require a current active ownership link).
5. Failed or incomplete policy activation must **not** create premium invoices or payment transactions.
6. Customers, vehicles, and policies associated with historical claims, accidents, premiums, or disposed/expired/cancelled history are **preserved** — no hard delete when related records exist.
7. Policy expiration and overdue premium status are **derived**; invoice paid status is derived from payment transaction totals vs invoice amount.
8. List counts (# vehicles, # policies, # claims, etc.) are **computed** at read time from related collections.
9. Dates used for coverage, due dates, and expiry are treated as **date-only** (`YYYY-MM-DD`) compared in local calendar terms to avoid timezone flip errors.
10. Client-side permission checks gate the demo UI and store; they are not a substitute for server authorization in production.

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
| Transfer vehicle ownership | `/customers/[id]/vehicles/[vehicleId]/transfer` |
| Customer Policies | `/customers/[id]/policies` |
| New policy for customer | `/customers/[id]/policies/new` |
| Edit policy for customer | `/customers/[id]/policies/[policyId]/edit` |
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

Create/edit/transfer primarily from the customer Vehicles tab. Standalone `/vehicles/new` is optional and, if present, must still require selecting a customer first.

#### Policies (ACC-MOD-08)

| Page | Route |
| --- | --- |
| Policy List | `/policies` |
| Policy Details | `/policies/[id]` |
| Edit Policy | `/policies/[id]/edit` (Draft/Pending only) |

Create/edit primarily from the customer Policies tab (vehicle must belong to that customer). Policy detail also links to edit when status is Draft/Pending and the actor has `policy:edit`.

#### Premiums (ACC-MOD-09)

| Page | Route |
| --- | --- |
| Premium List | `/premiums` |
| Premium Details | `/premiums/[id]` (invoice + payment transactions) |

Premium invoices are created only by successful policy activation (schedule) or by explicit `premium:create` on an **Active** policy. Recording a payment adds a `PaymentTransaction`; it does not change vehicle ownership.

### Navigation

| Navigation item | Route |
| --- | --- |
| Customers | `/customers` |
| Vehicles | `/vehicles` |
| Policies | `/policies` |
| Premiums | `/premiums` |

Keep remaining operations modules as `/operations/[section]` placeholders until their phases.

### Permissions

Extend `Permission` in `auth-types` / `ROLE_PERMISSIONS`. Check at **navigation**, **route (`RoleGuard`)**, **UI actions**, and **store actions**.

| Permission | Purpose |
| --- | --- |
| `customer:view` | List/detail/tabs (exists) |
| `customer:create` | Register customer |
| `customer:edit` | Update profile, documents metadata, portal link/unlink |
| `customer:verify` | Approve / Reject / Request more info |
| `customer:manage-status` | Change account status (Active/Inactive/Suspended) |
| `vehicle:view` | List/detail |
| `vehicle:create` | Register vehicle / create new ownership record |
| `vehicle:edit` | Update vehicle attributes; set vehicle status (Active/Inactive/Disposed); transfer ownership (end + create) |
| `vehicle:verify` | Set vehicle ownership verification status |
| `policy:view` | List/detail (exists) |
| `policy:create` | Create draft/pending policy |
| `policy:edit` | Update Draft/Pending policy fields only |
| `policy:activate` | Activate policy + create premium schedule when successful |
| `policy:cancel` | Cancel Draft, Pending, or Active policies |
| `premium:view` | List/detail invoices and their transactions |
| `premium:create` | Create additional invoice rows on an Active policy only |
| `premium:record-payment` | Record payment transactions against an invoice |
| `premium:waive` | Waive an invoice |
| `premium:cancel` | Cancel an invoice |

**Role mapping (this slice):**

| Role | Permissions granted for 6–9 |
| --- | --- |
| Insurance Staff | `customer:view/create/edit/verify`, `vehicle:view/create/edit`, `policy:view/create/edit`, `premium:view` |
| Insurance Officer | All Insurance Staff grants + `customer:manage-status`, `vehicle:verify`, `policy:activate`, `policy:cancel`, `premium:create`, `premium:record-payment`, `premium:waive`, `premium:cancel` |
| Payment Administrator | `customer:view`, `policy:view`, `premium:view`, `premium:record-payment` |
| System Administrator | Union of all customer/vehicle/policy/premium permissions in the table above |
| Vehicle Owner | No CRM staff routes; portal permissions unchanged |

Custom `customPermissions` may add individual grants; store actions still require the specific permission.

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
| Email | Yes | Duplicate checks and portal link matching |
| Phone number | Yes | Duplicate check |
| Alternative phone | No | |
| Address | Yes | |
| Region | Yes | |
| City | Yes | |
| Customer identification type | Yes | National ID, Passport, Driver License, Other |
| Identification number | Yes when ID type selected | Duplicate check |
| Customer documents | No on create | Uploadable during register or later |

**Customer ID:** system-generated, immutable. Staff never enter it.

### List columns

Customer ID, Customer name, Phone, Email, Verification status, Number of vehicles, Number of policies, Number of claims, Account status, Actions (View / Edit / Verify as permitted).

**Filters / search:** free text across name, phone, email, customer ID, identification number; filters for verification status, account status, region, city.

### Details tabs

1. **Overview** — derived counts, badges, recent activity  
2. **Personal Information** — profile; Edit; portal link/unlink  
3. **Verification** — snapshot + documents; Approve / Reject / Request more info + note; history  
4. **Vehicles** — table + register / transfer CTAs  
5. **Policies** — table + create / edit CTAs  
6. **Accidents** — `accidentRefs` by `customerId`; empty state  
7. **Claims** — `claimRefs` by `customerId`; empty state  
8. **Documents** — metadata + demo-storage disclaimer  
9. **Activity** — append-only feed for this customer **including** related vehicle/policy/premium/payment events that set `customerId`

### Verification status × Account status

Verification and account status are independent dimensions. Any verification status may coexist with any account status; the matrix below is the **default operational guidance**, not a hard combinatorial lock:

| Verification status | Typical account status |
| --- | --- |
| Unverified | Active |
| Pending review | Active |
| Verified | Active |
| Rejected | Active or Suspended |
| More info requested | Active |

Staff may set `Inactive` or `Suspended` at any verification status via `customer:manage-status` (e.g. Suspended + Verified for compliance holds). UI should not imply Suspended is only valid with Rejected.

Account statuses: `Active` | `Inactive` | `Suspended`.  
Verification statuses: `Unverified` | `Pending review` | `Verified` | `Rejected` | `More info requested`.

Submitting for review moves `Unverified` / `More info requested` → `Pending review`. Decisions:

- **Approve** → `Verified`; history entry  
- **Reject** → `Rejected`; optional prompt to Suspend; history entry  
- **Request more info** → `More info requested`; history entry  

Every decision stores: staff member id/name, date/time, decision, note.

### Duplicate prevention

On create/update, check existing customers by **identification number**, **phone**, and **email** (normalized). If matches exist:

1. Block silent create/update.  
2. Return `{ ok: false, error, duplicates }` and show warning with links.  
3. Staff may proceed only with `acknowledgeDuplicates: true`.  
4. Activity must record acknowledgement and the **duplicate customer IDs reviewed** (not only a boolean).

### Portal account linking

- Lookup existing Vehicle Owner by email or account id.  
- Before save, verify belonging (email match to customer email, or explicit confirmed identity match).  
- Do not expose unrelated portal accounts/PII.  
- Link stores `linkedAccountId`; unlink clears it only.  
- CRM register never creates a portal login.

### Documents

Metadata: `id`, `customerId`, optional `vehicleId` / `policyId`, `fileName`, `fileType`, `sizeBytes`, `purpose`, `storageRef`, `uploadedBy`, `uploadedAt`.  
Demo local/blob storage only — UI must state not production-secure.

### Status management & deletion

**Primary lifecycle control:** `setCustomerAccountStatus` (`Active` / `Inactive` / `Suspended`) with `ConfirmDialog`.

**Hard delete policy:** Prefer never hard-deleting operational customers. If `deleteCustomer` exists for empty mistakes only, it **must reject** when any of the following exist for that customer:

- `accidentRefs`, `claimRefs`  
- vehicles (any ownership records)  
- policies  
- premiums or payment transactions  
- documents  
- verification history  
- activity events beyond the create event itself (implementation may treat any related collection as blocking)

Otherwise use status changes. Seeded historical demos are always retained via status, never deleted.

---

## §3 Vehicles, Policies, and Premiums (ACC-MOD-07–09)

### Module 7 — Vehicles

#### Fields

| Field | Purpose |
| --- | --- |
| Vehicle ID | Auto, immutable (identifies this **ownership record**) |
| Registration number | License plate |
| Make / Model / Year / Color | Descriptive |
| VIN/chassis number | Optional unique vehicle identification (`vin?: string`) |
| Vehicle type | Private, commercial, motorcycle, etc. |
| Ownership start date | When this customer acquired ownership |
| Ownership end date | When this ownership ended (transfer/sale/disposal) |
| Verification status | `Pending` / `Verified` / `Rejected` (ownership verification) |
| Vehicle status | `Active` / `Inactive` / `Disposed` |
| Customer ID | Owner for this ownership record |

**Model note:** In this frontend mock, each `Vehicle` row is an **ownership record** for a physical vehicle identity (plate and/or VIN). Transfer creates a **new** ownership record rather than mutating historical `customerId` on the old row.

Ownership verification ≠ vehicle status. A vehicle may be `Active` while verification is `Pending`.

#### VIN rules

- `vin` is **optional**.  
- Duplicate checks: if VIN is present and non-blank (after trim/normalize), it participates in identity conflict checks.  
- Missing/blank VIN must **not** collide with other blank VINs; plate-based active-ownership rules still apply when plate is present.

#### Ownership transfer workflow

Transfer is **not** the same as disposal. **Changing ownership does not transfer insurance coverage.**

**Active-policy gate (locked — Rev3 item 1):**  
`transferVehicle` is **blocked** while the source ownership record has any policy with stored status `Active` (including Active policies with a future `startDate`). Staff must resolve those policies first — typically `cancelPolicy` (requires `policy:cancel`) or wait until the store has normalized them to `Expired`. Transfer must **not** auto-cancel policies, auto-end coverage dates, or move policies to the new owner.

After a successful transfer:

1. End previous ownership: set `ownershipEndDate` to the transfer date, set prior record status to `Inactive` (sold/transferred) — **not** `Disposed` unless the vehicle is actually written off/scrapped.  
2. Prior record must no longer count as active ownership (see date-aware rule below).  
3. Create a **new** ownership record for the new customer with new Vehicle ID, same plate/VIN/make/model/etc., `ownershipStartDate` = transfer date, verification reset to `Pending`, status `Active`.  
4. Same physical identity (normalized plate and/or non-blank VIN) cannot have two active ownership records.  
5. Historical policies and claims remain on the **previous** ownership/`customerId`; transfer must **not** reassign or delete them.  
6. New policies after transfer attach only to the new ownership record + new customer, and remain subject to physical-identity overlap checks (below).

`Disposed` means the physical vehicle is retired (scrap/total loss), not merely sold. Disposed records retain historical policies/claims.

#### Date-aware ownership (locked — Rev3 item 3 / Rev3b helper fix)

Ownership is a half-open date interval: **start inclusive, end exclusive**.

```ts
function isActiveOwnership(
  vehicle: Vehicle,
  asOfDate: string
): boolean {
  return (
    vehicle.status === "Active" &&
    vehicle.ownershipStartDate <= asOfDate &&
    (
      !vehicle.ownershipEndDate ||
      asOfDate < vehicle.ownershipEndDate
    )
  );
}
```

**Transfer-date convention:** `ownershipEndDate` is the **first day the prior owner no longer owns** the vehicle. On transfer date `T`: prior record gets `ownershipEndDate === T` **and** `status = "Inactive"`; new ownership is active from `T` inclusive (`ownershipStartDate === T`, status `Active`).

**Scope of the helper:** Because transfer sets the prior record to `Inactive`, `isActiveOwnership` evaluates **current** Active ownership for issuance/activation checks. It does **not** independently reconstruct historical ownership after a completed transfer (historical policies remain linked to the prior ownership record for history display). Policy activation and new-policy issuance must call `isActiveOwnership(vehicle, activationDate)` (or today).

#### Vehicle deletion

There is **no** `deleteVehicle` in this slice. Vehicles are retained and managed through status (`Active` / `Inactive` / `Disposed`) and ownership end dates only.

#### List columns (`/vehicles`)

Vehicle ID, registration number, make/model, year, owner, verification status, vehicle status, # policies (derived for that ownership id), actions.

### Module 8 — Policies

#### Fields

| Field | Purpose |
| --- | --- |
| Policy ID | Internal automatic ID |
| Policy number | Unique insurance reference, system-generated, immutable after create |
| Customer ID | Insured customer |
| Vehicle ID | Insured **ownership record** id |
| Insurance company ID | Issuing insurer (seeded) |
| Product type | Comprehensive or third-party |
| Coverage details | Text/structured mock |
| Sum insured | Maximum insured value (**not** the premium amount) |
| Deductible | Customer contribution |
| Start date | Commencement (`YYYY-MM-DD`) |
| End date | Expiration (`YYYY-MM-DD`) |
| Status | `Draft` / `Pending` / `Active` / `Expired` / `Cancelled` |

#### Activation verification requirements (locked)

To activate, **all** of the following must hold:

1. Actor has `policy:activate`  
2. Policy is `Draft` or `Pending`  
3. Customer exists and `verificationStatus === "Verified"`  
4. Vehicle ownership record exists, `customerId` matches policy, ownership is active, and `verificationStatus === "Verified"`  
5. Required policy fields present; `startDate <= endDate`  
6. No overlapping **Active** policy for the same **physical vehicle identity** + `productType` whose date ranges overlap (Rev3 item 2 — see below)  
7. Explicit **premium schedule** argument is valid (see Module 9)  
8. Linked ownership passes `isActiveOwnership(vehicle, activationDate)` (Rev3 item 3)

If any check fails → activation fails; **no** premium invoices or payment transactions are created.

#### Policy overlap across ownership records (locked — Rev3 item 2)

Overlap detection must **not** rely only on `vehicleId` (ownership-record id), because transfer assigns a new id to the same physical vehicle.

**Identity key:** normalized registration number, and/or normalized non-blank VIN, matching the ownership-conflict rules. Blank VINs do not match other blank VINs; plate match still applies when plates are present.

**Rule:** Reject creating/activating an `Active` policy when another policy already has status `Active`, shares the same physical identity + `productType`, and date ranges overlap (`startDate`/`endDate`), regardless of which ownership `vehicleId` each policy points at.

Together with the transfer active-policy gate, a completed transfer should leave no `Active` policy on the prior ownership; the new owner may then obtain coverage without silent double insurance. The physical-identity check remains mandatory so activation cannot bypass that intent.

#### Effective coverage (insured eligibility)

```ts
isPolicyEffective(policy, today: string): boolean {
  return (
    policy.status === "Active" &&
    policy.startDate <= today &&
    policy.endDate >= today
  );
}
```

- A customer is covered on `today` iff at least one policy returns true for `isPolicyEffective`.  
- `Active` with a **future** `startDate` is not yet covering.  
- Expiry: on hydrate/read, if stored status is `Active` and `endDate < today`, normalize to `Expired` (Cancelled never auto-expires).  
- New policies require current active ownership. Historical policies may remain linked to ended ownership records; ownership-date check for **new** issuance: ownership must be active at activation time. For display of historical cover, policies stay on the ownership record that was insured.

#### Cancellation

- Requires `policy:cancel` (Insurance Officer / System Administrator by default).  
- `policy:edit` must **not** cancel.  
- Allowed on `Draft`, `Pending`, or `Active` → `Cancelled`.  
- Preserve the record. Do not delete premiums; open Due/Overdue invoices may be cancelled separately via `premium:cancel` if product requires (activation cancellation does not auto-wipe paid history).

#### List columns

Policy number, customer, vehicle (plate), product type, start/end, status, sum insured, actions.

### Module 9 — Premiums

#### Invoice vs payment (locked)

- **`Premium`** = invoice / installment owed.  
- **`PaymentTransaction`** = one successful receipt against an invoice.  
- One invoice may have **many** payment transactions.  
- **No overpayments** in this slice: reject amount > remaining balance.

#### Premium (invoice) fields

| Field | Purpose |
| --- | --- |
| Premium ID | Auto |
| Policy ID | Related policy |
| Customer ID | Must match policy.customerId |
| Due date | `YYYY-MM-DD` |
| Amount | Amount payable (invoice total) |
| Currency | e.g. `ETB` |
| Period label | Annual, monthly, installment label |
| Status | Stored workflow status; display may derive Overdue/Paid |
| Invoice number | Unique, system-generated, immutable |
| Paid date | Optional convenience: set when fully paid (from last completing transaction); source of truth remains transactions |

Do **not** treat `paymentReference` on the invoice as the only payment record — references live on transactions.

#### PaymentTransaction fields

| Field | Purpose |
| --- | --- |
| Payment transaction ID | Auto |
| Premium ID | Invoice |
| Amount | Amount received in this transaction |
| Currency | Must match invoice currency |
| Payment reference | Transaction reference |
| Paid date | `YYYY-MM-DD` |
| Recorded by | Staff account id |
| Created at | Timestamp |

#### Schedule generation on activation

`activatePolicy` **requires** an explicit schedule (never invent premium from `sumInsured`):

```ts
activatePolicy(policyId, schedule: {
  totalPremium: number;      // > 0
  currency: string;          // e.g. "ETB"
  installmentCount: number;  // integer >= 1
  firstDueDate: string;      // YYYY-MM-DD
  periodLabel: string;       // e.g. "Monthly", "Annual", "Installment"
})
```

**Distribution / rounding (locked):**

1. Convert `totalPremium` to integer minor units (e.g. cents) using two-decimal currency.  
2. `base = floor(minorTotal / installmentCount)`; `remainder = minorTotal % installmentCount`.  
3. Create `installmentCount` invoices: first `remainder` installments get `base + 1` minor units; the rest get `base`.  
4. Due dates: installment `i` (0-based) due on `addCalendarMonths(firstDueDate, i)` (date-only).  
5. Each invoice: status `Due`, unique invoice number, same currency, periodLabel as provided (UI may show “Installment i+1 of n”).  
6. Schedule is written **only after** all activation checks pass and policy status is set to `Active` in the same successful transaction. On any failure, roll back — premium collection unchanged.

#### Payment recording & reconciliation

```ts
recordPremiumPayment(premiumId, {
  amount: number;
  paidDate: string;
  paymentReference: string;
})
```

Requires `premium:record-payment`.

1. Invoice must exist and not be `Waived` or `Cancelled`.  
2. `amount > 0`.  
3. Compute remaining via `getPremiumBalanceRemaining` (below).  
4. If `amount > remaining` → reject (no overpayment).  
5. Append `PaymentTransaction`.  
6. If still not fully paid → invoice remains `Due` (or display `Overdue` if `dueDate < today`).  
7. If payments equal invoice amount → mark invoice `Paid` and set convenience `paidDate` to this transaction’s `paidDate`.  

#### Invoice balance by status (locked — Rev3 item 4)

`getPremiumAmountPaid(invoice, transactions)` = sum of payment transaction amounts for that invoice (always retained historically).

`getPremiumBalanceRemaining(invoice, transactions)`:

| Invoice status | Balance remaining |
| --- | --- |
| Due | `amount − amountPaid` |
| Overdue | `amount − amountPaid` (Overdue is a derived display of Due) |
| Paid | `0` |
| Waived | `0` |
| Cancelled | `0` |

Partial payments **are allowed** before waive or cancel. Example: invoice 1000, paid 400, then waive → status `Waived`, `amountPaid` stays 400, **balance remaining = 0**. Payment history rows are never deleted by waive/cancel.

`derivePremiumStatus` still derives Overdue for unpaid Due invoices past `dueDate`; once Waived/Cancelled/Paid, those terminal statuses win.

#### Other premium rules

- `createPremium` only when policy `status === "Active"` (after derivation). **No** undefined admin bypass.  
- Waive requires `premium:waive`; cancel invoice requires `premium:cancel`; both use confirm dialogs; neither deletes payment history. **Locked:** waive/cancel allowed only when the invoice is not fully `Paid`.  
- Recording payment does not alter vehicle ownership or invent policies.

#### List columns

Invoice number, policy number, customer, due date, amount + currency, amount paid (derived), balance (derived), period, status, actions.

---

## §4 UI patterns, data flow, errors, and testing

### UI patterns

- Reuse Modules 1–3 kit only.  
- Shared customer header + consistent tabs.  
- Confirm dialogs for status, verification, activate, cancel, waive, transfer, delete attempts.  
- Empty / loading / success / error states.  
- Premium detail shows invoice header + transactions table + record-payment form when permitted.

### Data flow

1. Persist versioned snapshot under `accisure.insuranceOps.v2` (state `version: 2`).  
2. **Hydration matrix (locked — Rev3 item 5):**

| Storage situation | Required behavior |
| --- | --- |
| Empty storage | Seed demo data |
| Corrupt or unreadable JSON | Back up raw value under a backup key, reseed demo, toast that local data was reset |
| Supported older snapshot (`version: 1`) | Migrate to v2 (`paymentTransactions: []`, optional `vin`, etc.), then use migrated data |
| Current supported snapshot (`version: 2`) | Load as-is; never clobber valid mutations on refresh |
| Valid **newer** snapshot (e.g. `version: 3`) | See **newer-storage compatibility state** below |

**Newer-storage compatibility state (locked — Rev3b):** when a valid newer schema version is detected:

1. **Preserve** the newer snapshot in place — do not seed demo data.  
2. Enter an explicit store compatibility/error state (e.g. `storageStatus: "unsupported_newer_version"`).  
3. **Disable all InsuranceOps mutations** while incompatible storage is present; every mutating action returns `{ ok: false, error: "..." }` with no state change.  
4. **Do not persist** any v2/demo state over the newer snapshot (no writes to the ops storage key while in this state).  
5. Display a clear message that a newer application version is required to use this data.  
6. Allow the user to **retry load** after updating the application (re-run hydration); until then, CRM ops UI remains read-blocked.

3. When storage is compatible, mutations only via store actions (permissions + rules).  
4. Derived reads for counts, effectiveness, expiry, balances, overdue (unavailable or empty while in newer-storage compatibility state).

### Errors and permissions

- Inline validation; rule violations via banner/toast.  
- Unauthorized route → `/403`; unauthorized store action → `{ ok: false, error }` with no mutation.  
- Document in UI/README: frontend checks are demo-only.

### Testing (minimum)

Store/unit:

- Immutable auto IDs; policy/invoice numbers unique  
- Duplicate customer warning; acknowledge records reviewed duplicate IDs  
- Verification history fields  
- Portal link belonging check; unlink preserves both sides  
- No cascade creates; failed activation leaves premiums/payments unchanged  
- Premium schedule generation amounts sum to `totalPremium`; due dates month-stepped  
- Partial payment, full payment, overpayment rejection  
- One active owner; transfer ends prior + creates new; historical policies stay on prior ownership  
- Transfer blocked while source ownership has any `Active` policy  
- Policy overlap uses physical identity across ownership records  
- `isActiveOwnership` uses start inclusive / end exclusive and requires `status === "Active"`  
- Newer storage enters read-only compatibility state; mutations and persists are blocked  
- VIN optional; blank VINs do not false-conflict; non-blank VIN conflicts detected  
- Customer hard-delete rejected when any related records exist  
- `isPolicyEffective` future-start / in-window / expired  
- Activation requires verified customer + verified vehicle  
- `cancelPolicy` denied for `policy:edit`-only actors; allowed with `policy:cancel`  
- `createPremium` rejected for non-Active policies  
- Balance remaining is 0 for Paid/Waived/Cancelled even with partial prior payments  
- Newer storage version is preserved and not overwritten by seed  

UI/light:

- List columns; customer header across tabs; permission-gated CTAs; RoleGuard on routes  

---

## §5 Locked business rules checklist

- [ ] Customer registration ≠ vehicle, policy, premium, payment, or portal account  
- [ ] Coverage = `isPolicyEffective`, not merely Active status  
- [ ] IDs and policy/invoice numbers auto + immutable  
- [ ] Duplicate customer warn + acknowledge with reviewed duplicate IDs  
- [ ] Verification history for every decision  
- [ ] Portal link verified; unlink independent  
- [ ] Document metadata demo-only  
- [ ] Vehicle verification ≠ vehicle status; `vehicle:verify` separate from edit  
- [ ] Transfer ≠ dispose; end prior ownership + new record; no dual active owners  
- [ ] Transfer blocked while prior ownership has Active policies; coverage does not transfer  
- [ ] Active policy overlap checked by physical identity across ownership records  
- [ ] Ownership active when status Active, start ≤ asOfDate, and (no end date or asOfDate < end date); end date exclusive  
- [ ] Newer storage: preserve, block mutations/persists, show newer-app message, allow retry after update  
- [ ] VIN optional; blank VIN excluded from VIN uniqueness  
- [ ] No vehicle hard delete; status/ownership dates only  
- [ ] Customer hard delete rejected if any related records; prefer status  
- [ ] Activation requires verified customer + verified vehicle + schedule  
- [ ] Failed activation creates no invoices/payments  
- [ ] Invoice ≠ payment transaction; multi-pay; no overpay; Paid only when balanced  
- [ ] Balance remaining 0 for Paid/Waived/Cancelled; amount paid retained separately  
- [ ] `policy:cancel` required to cancel; not `policy:edit`  
- [ ] `createPremium` only on Active policies (no admin exception)  
- [ ] Expired/cancelled policies preserved  
- [ ] Overlapping Active same physical vehicle identity + product blocked (across ownership ids)  
- [ ] Derived counts, expiry, overdue, balances  
- [ ] Permissions in nav, routes, UI, and store (demo-level)  
- [ ] Customer activity includes related vehicle/policy/premium/payment events  
- [ ] Empty→seed; corrupt→backup+reseed; v1→migrate; v2→load; newer→preserve + newer-app message  

---

## §6 Store structure, TypeScript types, and CRUD actions

### Suggested files

| File | Responsibility |
| --- | --- |
| `app/lib/insurance-ops-types.ts` | Types, status unions, action results |
| `app/lib/insurance-ops-core.ts` | Pure helpers: IDs, duplicates, dates, ownership, activation, schedule, payments, permissions |
| `app/lib/insurance-ops-seed.ts` | Demo seed data |
| `app/context/InsuranceOpsContext.tsx` | Provider, hydration/migration, localStorage, hooks |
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
  storageRef: string;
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
  entityType: "customer" | "vehicle" | "policy" | "premium" | "payment";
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
  id: string;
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

/** Ownership record for a physical vehicle identity (plate and/or VIN). */
export interface Vehicle {
  id: string;
  customerId: string;
  registrationNumber: string;
  make: string;
  model: string;
  year: number;
  color: string;
  vin?: string;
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

export interface PremiumScheduleInput {
  totalPremium: number;
  currency: string;
  installmentCount: number;
  firstDueDate: string;
  periodLabel: string;
}

/** Invoice / installment. */
export interface Premium {
  id: string;
  policyId: string;
  customerId: string;
  dueDate: string;
  amount: number;
  currency: string;
  periodLabel: string;
  status: PremiumStatus;
  paidDate?: string;
  invoiceNumber: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentTransaction {
  id: string;
  premiumId: string;
  amount: number;
  currency: string;
  paymentReference: string;
  paidDate: string;
  recordedBy: string;
  createdAt: string;
}

export interface InsuranceCompany {
  id: string;
  name: string;
}

export interface InsuranceOpsState {
  version: 2;
  customers: Customer[];
  vehicles: Vehicle[];
  policies: Policy[];
  premiums: Premium[];
  paymentTransactions: PaymentTransaction[];
  documents: CustomerDocument[];
  verificationHistory: VerificationHistoryEntry[];
  activityEvents: ActivityEvent[];
  insuranceCompanies: InsuranceCompany[];
  accidentRefs: { id: string; customerId: string; summary: string; date: string; status: string }[];
  claimRefs: { id: string; customerId: string; summary: string; date: string; status: string }[];
}

export type OpsActionResult =
  | { ok: true; id?: string; ids?: string[]; warnings?: string[] }
  | {
      ok: false;
      error: string;
      duplicates?: Customer[];
      reviewedDuplicateIds?: string[];
    };
```

### Selectors (derived)

- Counts: vehicles/policies/claims for customer  
- `listCustomerActivity(customerId)` — all events with that `customerId`  
- `isPolicyEffective(policy, today)`  
- `derivePolicyStatus(policy, today)`  
- `getPremiumAmountPaid` / `getPremiumBalanceRemaining` / `derivePremiumStatus`  
- `findCustomerDuplicates(...)`  
- `assertActiveVehicleOwner(customerId, vehicleId, asOfDate)`  
- `hasActiveOwnerConflict({ vin?, registrationNumber }, excludeVehicleId?)`  
- `isActiveOwnership(vehicle, asOfDate)` → Active + start ≤ asOfDate + (no end \| asOfDate < end)  
- `storageStatus` / compatibility flag for unsupported newer versions; mutations no-op with error  
- `hasOverlappingActivePolicy({ physicalIdentity, productType, startDate, endDate, excludePolicyId? })` — across ownership records  
- `getPremiumBalanceRemaining` respects Paid/Waived/Cancelled → 0

### CRUD / domain actions

All actions accept `actor: { accountId, name, permissions }` and return `OpsActionResult`.

**Customers**

| Action | Permission | Behavior |
| --- | --- | --- |
| `listCustomers` / `getCustomer` | `customer:view` | Derived counts |
| `createCustomer(payload, { acknowledgeDuplicates?, reviewedDuplicateIds? })` | `customer:create` | Duplicate gate; on acknowledge, activity stores reviewed IDs |
| `updateCustomer(...)` | `customer:edit` | Same duplicate gate excluding self |
| `setCustomerAccountStatus` | `customer:manage-status` | Status only |
| `submitCustomerForReview` | `customer:edit` or `customer:verify` | → Pending review |
| `decideCustomerVerification` | `customer:verify` | History + status |
| `linkPortalAccount` / `unlinkPortalAccount` | `customer:edit` | Belonging check / clear link |
| `addCustomerDocument` | `customer:edit` | Metadata + demo ref |
| `deleteCustomer` | `customer:manage-status` | Fails if **any** related records exist |

**Vehicles**

| Action | Permission | Behavior |
| --- | --- | --- |
| `listVehicles` / `getVehicle` | `vehicle:view` | |
| `createVehicle` | `vehicle:create` | Ownership checks; VIN/plate rules |
| `updateVehicle` | `vehicle:edit` | Attributes / dates; not verify unless also permitted |
| `setVehicleStatus` | `vehicle:edit` | Active/Inactive/Disposed |
| `setVehicleVerificationStatus` | `vehicle:verify` | Pending/Verified/Rejected |
| `transferVehicle(vehicleId, { toCustomerId, transferDate })` | `vehicle:edit` (+ `vehicle:create` implied) | **Fails** if source has any `Active` policy; else end prior (`ownershipEndDate = transferDate`, Inactive) + new ownership; no policy reassignment/coverage transfer |

**Policies**

| Action | Permission | Behavior |
| --- | --- | --- |
| `listPolicies` / `getPolicy` | `policy:view` | Derive expiry / expose `isPolicyEffective` |
| `createPolicy` | `policy:create` | Draft/Pending; ownership; **no** premiums |
| `updatePolicy` | `policy:edit` | Draft/Pending only |
| `activatePolicy(id, schedule)` | `policy:activate` | Full checks including date-aware ownership + physical-identity overlap + schedule; success → Active + invoices; failure → no invoices |
| `cancelPolicy` | `policy:cancel` | → Cancelled; preserve |

**Premiums / payments**

| Action | Permission | Behavior |
| --- | --- | --- |
| `listPremiums` / `getPremium` | `premium:view` | Include derived paid/balance + transactions |
| `createPremium` | `premium:create` | Active policy only |
| `recordPremiumPayment` | `premium:record-payment` | Append transaction; reconcile; reject overpay |
| `waivePremium` | `premium:waive` | Not when fully Paid |
| `cancelPremium` | `premium:cancel` | Not when fully Paid |

### localStorage

- Key: `accisure.insuranceOps.v2` (payload includes `version: 2`)  
- Follow the hydration matrix in §4 (empty / corrupt / v1 migrate / v2 load / newer compatibility state)  
- Never overwrite a valid newer schema version with seed, migration, or later mutation-triggered persistence  

---

## §7 Implementation sequence and acceptance criteria

### Sequence

1. Types + core helpers + seed + tests (IDs, duplicates, ownership/transfer, schedule math, payments, effectiveness, delete guards, permissions).  
2. `InsuranceOpsProvider` + v1→v2 migration + Providers wiring.  
3. Extend `Permission` + `ROLE_PERMISSIONS`; update nav hrefs.  
4. Customer list/register/edit + duplicate UX with reviewed IDs.  
5. Customer detail shell + tabs (Overview, Personal, Documents, Activity).  
6. Verification + history.  
7. Portal link/unlink.  
8. Account status; hard-delete guard.  
9. Vehicles + transfer + verify permission; `/vehicles` list/detail.  
10. Policies + edit routes + activate with schedule + cancel permission; `/policies`.  
11. Premiums + payment transactions UI; record payment / waive / cancel.  
12. Accidents/Claims placeholder tabs.  
13. Smoke: permissions, nav, persistence, migration.

### Acceptance criteria

- Module 6–9 routes render under AppShell with breadcrumbs and gates.  
- Customer register: auto ID; no vehicle/policy/premium/portal side effects.  
- Duplicates warn; create-anyway records reviewed duplicate IDs in activity.  
- Verification decisions write full history.  
- Portal link belonging enforced; unlink independent.  
- Documents: metadata + demo disclaimer.  
- Vehicle: optional VIN; transfer workflow; transfer blocked if Active policies exist; no dual active owners; no deleteVehicle; historical policies stay on prior ownership; coverage does not transfer.  
- Activation requires verified customer + verified vehicle + date-aware ownership + schedule; physical-identity overlap blocked; failure creates no invoices/payments; success invoices sum to `totalPremium`.  
- `isPolicyEffective` drives “insured” displays.  
- Cancel requires `policy:cancel`.  
- Partial/full/overpay payment behaviors correct; Paid only when balanced; Waived/Cancelled balance = 0 with payments retained.  
- Newer localStorage schema versions preserved; mutations/persists disabled until a newer app loads successfully.  
- `createPremium` only on Active policies.  
- Customer hard delete blocked when related records exist.  
- Nav targets new routes; other ops stubs remain.  
- Tests in §4 pass; app builds.

### Risks

| Risk | Mitigation |
| --- | --- |
| Store complexity | Keep pure core separate; thin pages |
| Admin missing ops perms | Explicit ROLE_PERMISSIONS union |
| Old `/operations/*` confusion | Stub copy or redirects to new routes |
| Official 7–9 specs later | Diff field lists carefully |
| localStorage corruption | Backup key + toast + reseed |
| Timezone bugs | Date-only string compares |

### Follow-on (parked)

- Official Module 7–9 spec reconciliation  
- Modules 10+ accidents/claims depth  
- Real document storage and payment gateway  
- Overpayments, shared ownership, multi-currency FX  

---

## Success criteria

- ACC-CMP-FR-001–012 satisfied in the frontend mock  
- Customer-centric Vehicles/Policies/Premiums usable per locked rules including revision-2 payment, schedule, transfer, deletion, eligibility, and permission fixes  
- No agreed business rule left to developer guesswork for the items raised in the review  
- Developer can implement from this document without inventing premium amounts, payment models, or cancellation authority  

## Revision history

| Rev | Notes |
| --- | --- |
| 1 | Initial design from brainstorming §§1–4 |
| 2 | Payment transactions; activation schedule; ownership transfer; deletion policy; `isPolicyEffective` + verification gates; `policy:cancel`; remove createPremium admin exception; optional improvements adopted (vehicle:verify, premium permission split, activity feed, date-only, hydration, duplicate reviewed IDs) |
| 3 | Block transfer while Active policies exist; physical-identity policy overlap; date-aware `isActiveOwnership` + transfer-date convention; invoice balance 0 for Waived/Cancelled/Paid; hydration preserves newer schema versions |
| 3b | Fix `isActiveOwnership` end-date exclusivity; newer-storage compatibility state blocks mutations and persistence |
