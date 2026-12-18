# AcciSure Web Backend — Database Schema

**Purpose:** Full relational model the web backend must persist.  
**Status:** Requirements only — no migrations / ORM code here.  
**Recommended engine:** PostgreSQL  
**Source of truth:** Frontend domain types + `docs/SRS-BACKEND.md`  
**Start → finish checklist:** [`WEB-BACKEND-START-TO-FINISH.md`](WEB-BACKEND-START-TO-FINISH.md)

---

## 1. Conventions

| Rule | Detail |
| --- | --- |
| IDs | UUID primary keys (`id`) unless noted |
| Business refs | Human IDs kept separate (`reference_number`, `policy_number`, …) |
| Tenancy | Operational rows carry `insurer_id` (FK → `companies`) except platform-owned |
| Timestamps | `created_at`, `updated_at` timestamptz; audit/history use `occurred_at` |
| Soft retention | Suspend / close; do not hard-delete claim/policy/payment history |
| Money | `numeric(18,2)` + `currency` (`ETB` / `USD` / `EUR`) |
| Files | Binary in object storage; DB stores metadata + `storage_key` |
| Enums | Use DB enums or check constraints matching frontend status unions |
| Indexes | Always index FKs used in list/filter; unique business refs per tenant where noted |

### Standard columns (most tables)

```
id              uuid PK
insurer_id      uuid NULL FK → companies   -- NULL only for platform-owned
created_at      timestamptz NOT NULL
updated_at      timestamptz NOT NULL
created_by      uuid NULL FK → users
updated_by      uuid NULL FK → users
```

---

## 2. Entity map (by phase)

```
Platform / Auth
  companies, users, user_roles, sessions, otp_challenges,
  invitations, invitation_events, password_reset_tokens

Onboarding
  insurer_applications, application_documents,
  licence_verifications, application_review_entries

CRM
  customers, customer_documents, customer_verification_history,
  vehicles, policies, premiums, payment_transactions, premium_rules

Claims chain
  accidents (+ parties, involved_vehicles, attachments)
  claims (+ coverage_snapshot cols, decisions, attachments)
  ai_assessments, evidence_reviews
  fraud_cases
  garages, repair_jobs, garage_quotes
  settlements
  recovery_cases

Shared
  documents (generic optional), activity_events,
  notifications, audit_events
```

---

## 3. Platform & companies

### `companies`

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK | = `insurer_id` elsewhere |
| legal_name | text | |
| trade_name | text NULL | |
| registration_number | text | unique |
| tin_number | text NULL | |
| head_office_address | text | |
| region / city | text | |
| website | text NULL | |
| year_established | int NULL | |
| country | text | default Ethiopia |
| status | text | `Active` / `Suspended` / `Pending Activation` |
| application_id | uuid NULL | FK → insurer_applications |
| activated_at | timestamptz NULL | |
| suspended_at | timestamptz NULL | |
| created_at / updated_at | timestamptz | |

### `subscriptions` / `plans` (platform)

| Table | Purpose |
| --- | --- |
| `plans` | Plan catalog (name, limits, price) |
| `subscriptions` | company ↔ plan, status, period |

### `platform_settings`, `integrations_registry`, `support_tickets`

Platform admin config, registered integrations, support queue (fields per SRS Phase 2).

---

## 4. Identity & access

### `users`

| Column | Type | Notes |
| --- | --- | --- |
| id | uuid PK | |
| first_name / middle_name / last_name | text | |
| email | citext | unique |
| phone | text | +251 style |
| password_hash | text | never plaintext |
| status | text | `Active` / `Pending` / `Suspended` |
| email_verified | bool | |
| phone_verified | bool | |
| totp_enabled | bool | |
| totp_secret_encrypted | text NULL | |
| insurer_id | uuid NULL | company staff; NULL for platform |
| company_legal_name | text NULL | applicant draft |
| locked_until | timestamptz NULL | lockout |
| failed_login_count | int | |
| created_at / updated_at | timestamptz | |

### `user_roles`

| Column | Type | Notes |
| --- | --- | --- |
| user_id | uuid FK | |
| role | text | matches `UserRole` |
| PK | (user_id, role) | |

### `user_custom_permissions` (optional)

| user_id | permission | — matches `Permission` union |

### `sessions` (or refresh tokens)

| Column | Notes |
| --- | --- |
| id, user_id, portal (`company` / `platform`), token_hash, expires_at, revoked_at, ip, user_agent |

### `otp_challenges`

| Column | Notes |
| --- | --- |
| id, identifier, purpose (`verification`/`login`/`recovery`), code_hash, expires_at, resend_available_at, resend_count, max_resends, attempts, max_attempts, status |

### `password_reset_tokens`

| id, user_id, token_hash, expires_at, used_at |

### `invitations`

| Column | Notes |
| --- | --- |
| id, insurer_id, application_id NULL, recipient_name, email, phone, role |
| token_hash, status (`Pending`/`Resent`/`Accepted`/`Expired`/`Revoked`) |
| resend_count, expires_at, created_by, accepted_user_id, revoke_reason, … |

### `invitation_events`

Append-only: Created / Resent / Accepted / Expired / Revoked.

---

## 5. Tenant onboarding

### `insurer_applications`

Fields: company_name, registration_number, tin_number, address, region, city, contact_*, licence_*, authorized_classes[], status (`Submitted` → … → `Approved`/`Rejected`), decision_*, approved_insurer_id, submitted_at, updated_at.  
**Unique open application** per registration_number (business rule).

### `application_documents`

doc_type, version, file_name, mime_type, size_bytes, sha256, storage_key, verification_status, reviewer_feedback, uploaded_by_role, …

### `licence_verifications`

verification_mode/method, verification_date, result, notes, verified_by, verified_at.

### `application_review_entries`

Append-only review timeline (Submitted, Review Started, Additional Documents Requested, Approved, Rejected, …).

---

## 6. CRM

### `customers`

| Column | Notes |
| --- | --- |
| insurer_id | required |
| first_name, middle_name, last_name | |
| date_of_birth, gender | optional |
| email, phone, alternative_phone | |
| address, region, city | |
| identification_type / number | National ID / Passport / … |
| verification_status | Unverified → Verified / … |
| account_status | Active / Inactive / Suspended |
| linked_account_id | FK → users (Vehicle Owner) NULL |

**Unique (insurer_id, identification_type, identification_number)** where business requires.

### `customer_documents`

customer_id, optional vehicle_id/policy_id, file meta + storage_key, purpose.

### `customer_verification_history`

decision (`Approve`/`Reject`/`Request more info`), note, staff_*, created_at.

### `vehicles` (ownership records)

| Column | Notes |
| --- | --- |
| insurer_id, customer_id | |
| registration_number, vin NULL | physical identity |
| make, model, year, color, vehicle_type | |
| ownership_start_date / end_date | |
| verification_status, status | Active / Inactive / Disposed |

Indexes for normalized plate/VIN overlap checks (app layer or generated columns).

### `policies`

| Column | Notes |
| --- | --- |
| insurer_id (= insurance_company_id) | |
| policy_number | unique per insurer |
| customer_id, vehicle_id | |
| product_type | Comprehensive / Third-party |
| coverage_details, sum_insured, deductible | |
| start_date, end_date, status | Draft → Active / Expired / Cancelled |

### `premiums` (invoices / installments)

policy_id, customer_id, due_date, amount, currency, period_label, status, paid_date, invoice_number (unique per insurer).

### `payment_transactions`

premium_id, amount, currency, payment_reference, paid_date, recorded_by.

### `premium_rules`

insurer_id, name, product/coverage/vehicle categories, version, effective dates, rates, deductible, loadings, min/max, status (`Draft` → `Active` / `Expired` / `Superseded`), approved_by/at.

---

## 7. Accidents

### `accidents`

| Column | Notes |
| --- | --- |
| insurer_id | reporting company scope |
| reference_number | unique per insurer |
| accident_date, accident_time | |
| location, region, city, road_description | |
| latitude, longitude | optional |
| accident_type, description | |
| weather/road_conditions | optional |
| reporting_customer_id | |
| police_report_ref | optional |
| another_party_involved | bool |
| reporter_type / relationship | optional |
| status | Submitted → … → Reviewed / Closed |

### `accident_persons`

accident_id, kind (`driver`/`other_party`/`witness`), name, phone, license_number, notes.

### `accident_involved_vehicles`

accident_id, vehicle_id NULL, registration_number, owner_customer_id NULL, notes, details_withheld.

### `accident_attachments`

file meta + storage_key, category, uploaded_by/at.

---

## 8. Claims

### `claims`

| Column | Notes |
| --- | --- |
| insurer_id | |
| reference_number | e.g. CLM-YYYY-NNN |
| accident_id, customer_id, vehicle_id, policy_id | |
| accident_date, submitted_at | |
| description, damage_type | |
| requested_compensation, currency | optional |
| **Coverage snapshot (immutable)** | policy_number, product_type, start/end, sum_insured, deductible, coverage_details, insurer_name |
| assigned_officer_account_id | NULL |
| status | Submitted → … → Settled / Closed |
| appeal_count | int default 0 |

Coverage snapshot columns live **on the claim row** (or JSONB `coverage_snapshot`); never updated after create.

### `claim_decisions` (append-only)

action, from_status, to_status, note, actor_*, reason_code, approved_amount, currency, previous/next officer, created_at.

### `claim_attachments`

Same pattern as accident attachments.

---

## 9. Assessments & fraud

### `ai_assessments`

claim_id, accident_id, suggested_parts, damage_types, severity, confidence, explanation, assessor_decision (`Pending`/`Accepted`/`Edited`/`Rejected`), assessor_notes.  
AI suggestions never auto-approve claims.

### `evidence_reviews`

accident_id, attachment_id, decision (`Accepted`/`Rejected`/`Clarification requested`), note, reused_photo, actor_id.

### `fraud_cases`

claim_id, reasons, notes, risk_indicators (advisory), findings, investigation_status, assigned_investigator_id, assigned_by/at, report_submitted_at, outcome (`Open`/`Cleared`/`Confirmed risk`/`Escalated`).

---

## 10. Garages & repairs

### `garages`

name, city, region, phone, service_categories, status (`Pending`/`Approved`/`Deactivated`), manager_account_id NULL.  
May be network-wide or insurer-scoped — if company network, set `insurer_id`.

### `repair_jobs`

insurer_id, claim_id, assessment_id, vehicle/owner denorm labels, damage_summary, garage_id, awarded_quote_id, awarded_by/at, estimate_amount, tender_published_*, status (`Requested` → `Completed`), progress_notes, completion_report, final_invoice, supporting_evidence.

### `garage_quotes`

repair_id, garage_id, repair_cost, spare_parts, labor_cost, estimated_completion_time, repair_approach, submitted_at/by.

---

## 11. Finance & recovery

### `settlements`

insurer_id, claim_id, kind (`Repair-based`/`Cash in lieu`), amount (immutable after Approved), breakdown, prepared_by, approved_by, payee, status (`Draft` → `Paid`/`Failed`/`Reversed`), payment_method, payment_reference, payment_processed_at, payment_authorized_by, last_payment_attempt_at.  
Idempotency key recommended on payment process.

### `recovery_cases`

insurer_id, claim_id, third_party, amount_to_recover, amount_received, correspondence, status (`Open` → `Closed`/`Written off`).

### Salvage tenders / police (Phase 10)

| Table | Purpose |
| --- | --- |
| `salvage_tenders` | Tender lifecycle linked to claim/recovery |
| `police_investigations` | Police case + findings |
| `police_reports` | Official report metadata + storage_key |
| `police_share_permits` | Explicit permit before insurer visibility |

---

## 12. Activity, notifications, audit, files

### `activity_events`

entity_type (`customer`/`vehicle`/`policy`/`premium`/`payment`/`accident`/`claim`/…), entity_id, customer_id NULL, insurer_id, action, summary, actor_*, meta JSONB, created_at.

### `notifications`

user_id, insurer_id NULL, type, title, body, link_path, read_at, created_at.

### `audit_events` (append-only)

actor_user_id, actor_name, portal, insurer_id NULL, action, resource_type, resource_id, ip, user_agent, before/after JSONB optional, occurred_at.  
**No UPDATE/DELETE** in app code.

### `stored_files` (optional central catalog)

storage_key, bucket, mime_type, size_bytes, sha256, uploaded_by, purpose, owner_type/id, created_at.

---

## 13. Suggested create order (migrations)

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

## 14. Critical uniqueness & indexes

| Constraint | Why |
| --- | --- |
| `users.email` unique | Login |
| `companies.registration_number` unique | Tenant identity |
| `(insurer_id, policy_number)` unique | Policies |
| `(insurer_id, invoice_number)` unique | Premiums |
| `(insurer_id, reference_number)` unique on accidents/claims | Ops refs |
| Index `(insurer_id, status)` on claims, accidents, premiums | Queues |
| Index `claim_id` on assessments, fraud, repairs, settlements | Detail pages |
| Index `audit_events (insurer_id, occurred_at)` | Auditor queries |

---

## 15. Multi-tenant rule (must enforce in DB + API)

- Company staff queries **always** filter `insurer_id = session.insurer_id`.
- Platform admin tables are separate; platform sessions must not SELECT company operational rows by default.
- Suspended `companies.status` blocks company API writes/reads for staff (history retained).

---

## 16. Done when

- [ ] All tables above exist with FKs and enums matching frontend statuses  
- [ ] Every operational table is tenant-scoped correctly  
- [ ] Claim coverage snapshot immutable  
- [ ] Settlement amount immutable after approval  
- [ ] Audit/decision tables append-only  
- [ ] Files referenced by storage_key only  
- [ ] Web can replace localStorage domain stores with these tables  

---

*Align field names with frontend types under `app/lib/*-types.ts` and `staff-workflow-core.ts` when implementing ORM models.*
