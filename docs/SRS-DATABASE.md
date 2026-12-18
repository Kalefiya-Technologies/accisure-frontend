# AcciSure — Database Software Requirements Specification (SRS)

| Field | Value |
| --- | --- |
| Document | Database SRS |
| Product | AcciSure Multi-Insurer Motor Insurance Platform |
| Status | Draft — requirements only (no migrations / ORM code in this pack) |
| Engine | PostgreSQL (recommended) |
| Audience | Database / backend persistence team |
| Related | [`SRS-BACKEND.md`](../BACKEND-SRS/SRS-BACKEND.md), [`SRS-MOBILE.md`](../MOBILE-SRS/SRS-MOBILE.md) |
| Full table catalog | [`DATABASE.md`](DATABASE.md) |
| Out of scope | API handlers, NestJS modules, UI, mobile UI |

---

## 1. Purpose

AcciSure today stores domain data in **browser `localStorage`**. This SRS defines the **necessary relational database** that must persist all platform, company, CRM, claims-chain, finance, and audit data so web and mobile can run against a real backend.

This document does **not** authorize application code. It specifies schema, constraints, tenancy, and migration order.

---

## 2. Current state (baseline)

| Area | Today |
| --- | --- |
| Database | None in repo |
| Persistence | Frontend `localStorage` domain stores |
| Migrations / ORM | Not present |
| Multi-tenant enforcement | Browser helpers only |
| Files | Data URLs / metadata — not object storage keys in DB |

---

## 3. Goals and non-goals

### Goals

1. Provide a durable PostgreSQL model covering every domain store the frontend already models.
2. Enforce **multi-tenancy** (`insurer_id`) and platform vs company separation at the data layer.
3. Preserve immutability rules (claim coverage snapshot; settlement amount after approval; append-only audit/decisions).
4. Support uniqueness and indexes required for login, refs, queues, and auditor queries.
5. Store file **metadata + `storage_key` only** (binaries in object storage).

### Non-goals

- Designing REST/GraphQL payloads (see Backend SRS).
- Building mobile screens (see Mobile SRS).
- Shipping migration SQL or Prisma/TypeORM code in this pack.

---

## 4. Actors and data ownership

| Actor | Data access pattern |
| --- | --- |
| Platform Administrator | Platform tables (`companies`, plans, subscriptions, onboarding, support, compliance analytics aggregates) — **not** company operational claim/customer rows by default |
| Company staff | Rows where `insurer_id = session.insurer_id` |
| Garage Manager | Garage / repair / quote rows for assigned garage(s) |
| Traffic Police | Police investigation / report / share-permit tables |
| Vehicle Owner (mobile) | Own customer-linked policies, vehicles, accidents, claims, repairs, settlements |

---

## 5. Cross-cutting requirements

### DB-FND-001 Conventions

- UUID primary keys (`id`) unless noted.
- Human business refs separate (`reference_number`, `policy_number`, …).
- Operational rows carry `insurer_id` (FK → `companies`) except platform-owned.
- `created_at` / `updated_at` timestamptz; audit/history use `occurred_at`.
- Soft retention: suspend/close; do not hard-delete claim/policy/payment history.
- Money: `numeric(18,2)` + `currency` (`ETB` / `USD` / `EUR`).
- Enums or check constraints must match frontend status unions.

### DB-FND-002 Multi-tenancy

- Company staff queries always filter `insurer_id = session.insurer_id`.
- Platform sessions must not SELECT company operational rows by default.
- Suspended `companies.status` blocks company writes/reads for staff; history retained.

### DB-FND-003 Immutability & append-only

- Claim **coverage snapshot** columns (or JSONB) never updated after create.
- Settlement **amount** immutable after Approved.
- `audit_events`, `claim_decisions`, invitation/application review timelines: **append-only** (no UPDATE/DELETE in app).

### DB-FND-004 Files

- Binary in object storage; DB stores metadata + `storage_key` (+ hash, mime, size).

### DB-FND-005 Uniqueness (minimum)

| Constraint | Why |
| --- | --- |
| `users.email` unique | Login |
| `companies.registration_number` unique | Tenant identity |
| `(insurer_id, policy_number)` unique | Policies |
| `(insurer_id, invoice_number)` unique | Premiums |
| `(insurer_id, reference_number)` unique on accidents/claims | Ops refs |

---

## 6. Entity map (summary)

```
Platform / Auth
  companies, plans, subscriptions, users, user_roles, sessions,
  otp_challenges, invitations, invitation_events, password_reset_tokens,
  platform_settings, integrations_registry, support_tickets

Onboarding
  insurer_applications, application_documents,
  licence_verifications, application_review_entries

CRM
  customers, customer_documents, customer_verification_history,
  vehicles, policies, premiums, payment_transactions, premium_rules

Claims chain
  accidents (+ persons, involved_vehicles, attachments)
  claims (+ coverage snapshot, decisions, attachments)
  ai_assessments, evidence_reviews, fraud_cases
  garages, repair_jobs, garage_quotes
  settlements, recovery_cases
  salvage_tenders, police_investigations, police_reports, police_share_permits

Shared
  activity_events, notifications, audit_events, stored_files
```

**Column-level detail:** see [`DATABASE.md`](DATABASE.md).

---

## 7. Suggested migration create order

1. `companies`, `plans`  
2. `users`, `user_roles`, `sessions`, `otp_challenges`, `password_reset_tokens`  
3. Onboarding: applications → documents → licence → review → invitations  
4. CRM: customers → vehicles → policies → premiums → payments → premium_rules  
5. Accidents → parties / vehicles / attachments  
6. Claims → decisions / attachments  
7. Assessments / evidence / fraud  
8. Garages → repairs → quotes  
9. Settlements → recovery → tenders / police  
10. Activity / notifications / audit / files  

---

## 8. Phase checklists (this pack)

| Folder | Topic |
| --- | --- |
| [`01-conventions`](01-conventions/CHECKLIST.md) | IDs, money, timestamps, soft retention, enums |
| [`02-platform-auth`](02-platform-auth/CHECKLIST.md) | companies, plans, users, sessions, OTP, invitations |
| [`03-onboarding`](03-onboarding/CHECKLIST.md) | applications, docs, licence, review timeline |
| [`04-crm`](04-crm/CHECKLIST.md) | customers, vehicles, policies, premiums, payments, rules |
| [`05-accidents-claims`](05-accidents-claims/CHECKLIST.md) | accidents, claims, snapshot, decisions |
| [`06-assessments-fraud`](06-assessments-fraud/CHECKLIST.md) | AI assessments, evidence, fraud cases |
| [`07-garages-repairs`](07-garages-repairs/CHECKLIST.md) | garages, repair jobs, quotes |
| [`08-finance-recovery`](08-finance-recovery/CHECKLIST.md) | settlements, recovery, salvage, police |
| [`09-activity-audit-files`](09-activity-audit-files/CHECKLIST.md) | activity, notifications, audit, stored_files |
| [`10-indexes-tenancy`](10-indexes-tenancy/CHECKLIST.md) | uniqueness, indexes, tenant enforcement |

---

## 9. Done when

- [ ] All tables in [`DATABASE.md`](DATABASE.md) exist with FKs and status enums matching frontend
- [ ] Every operational table is tenant-scoped correctly
- [ ] Claim coverage snapshot immutable
- [ ] Settlement amount immutable after approval
- [ ] Audit/decision tables append-only
- [ ] Files referenced by `storage_key` only
- [ ] Web (and later mobile) can replace localStorage domain stores with these tables

---

*Align field names with frontend types under `app/lib/*-types.ts` and `staff-workflow-core.ts` when implementing ORM models.*
