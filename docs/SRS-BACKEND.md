# AcciSure — Backend Software Requirements Specification (SRS)

| Field | Value |
| --- | --- |
| Document | Backend SRS |
| Product | AcciSure Multi-Insurer Motor Insurance Platform |
| Status | Draft — requirements only (no implementation in this document) |
| Scope | Server-side APIs, persistence, identity, integrations |
| Source of truth | Frontend domain cores, nav/permissions, and existing design specs under `docs/superpowers/specs/` |
| Out of scope | UI redesign, frontend feature work, NestJS code delivery |

---

## 1. Purpose

Today AcciSure runs as a **frontend-only** Next.js app. Auth, tenants, claims, and operational data live in **browser `localStorage`** and mock Next.js API stubs. This SRS defines the **necessary backend** that must exist for AcciSure to operate as a real multi-company platform.

This document does **not** authorize or describe code changes. It specifies what the backend must provide.

---

## 2. Current state (baseline)

| Area | Today |
| --- | --- |
| Backend service | None (no NestJS / DB / Redis / workers in repo) |
| Persistence | Browser `localStorage` domain stores |
| Auth | Client-side accounts, plaintext demo passwords, client OTP |
| Files | Data URLs / metadata — not object storage |
| Email / SMS / payouts | Not real |
| Tenant isolation | Enforced only in browser helpers |
| Mock BFF | `POST /api/dashboard`, `/api/operations`, `/api/actions/authorize`, `/api/notifications` with optional `BACKEND_API_URL` proxy hooks |

---

## 3. Goals and non-goals

### Goals

1. Replace all critical localStorage domain stores with durable server data.
2. Enforce **platform vs company** portals, roles, permissions, and `insurerId` scoping on the server.
3. Support the real workflows already modeled in the UI (apply → approve → activate; claim lifecycle; assessments; repairs; settlements).
4. Provide secure sessions, hashed credentials, OTP/2FA, audit logs, and document storage.
5. Expose stable HTTP APIs the frontend can adopt without inventing new business rules.

### Non-goals

- Changing homepage/login UI.
- Replacing business rules already defined in frontend cores (backend must mirror them).
- Building customer mobile app in this SRS (note only: customers use mobile; company staff use web).

---

## 4. Actors and portals

| Actor | Portal | Notes |
| --- | --- | --- |
| Platform Administrator | `/platform/*` via `/platform/login` | Oversees companies; no company operational claim data |
| Company staff roles | Company workspace via `/login` | Scoped to one `insurerId` |
| Garage Manager | Garage portal | Scoped to assigned garage(s) |
| Traffic Police | Police portal | Investigations; sharing with insurers is permissioned |
| Vehicle Owner | Mobile (future API consumers) | Not primary web workspace |
| Applicant / contact person | Public apply + status + activation | Becomes Company Administrator after approval |

### Company workspace roles (must be supported)

Insurance Officer, Underwriter, Surveyor, Claims Fraud Investigator, Settlement Approver, Garage Manager, Payment Administrator, Recovery Officer, Tender Officer, Customer Service, Auditor, Management, Traffic Police, Company Administrator (activation invite role).

### Platform roles

Platform Administrator (System Administrator maps to Platform Administrator).

---

## 5. Cross-cutting requirements

### BE-FND-001 Multi-tenancy

- Every operational record belongs to at most one insurance company (`insurerId`), except platform-owned records.
- Platform actors cannot read another company’s operational data unless an explicit share rule exists (e.g. police-permitted disclosure).
- Suspended company: staff cannot access protected company APIs; historical data is retained.

### BE-FND-002 Authorization

- Server validates session identity, roles, and `resource:action` permissions on every protected endpoint.
- Client-supplied permission lists must never be trusted as authority.
- Permission catalog must match frontend `Permission` union (customer/vehicle/policy/premium/accident/claim/assessment/investigation/garage/repair/payment/settlement/recovery/tender/platform/police/…).

### BE-FND-003 Audit

- Append-only audit events for auth, tenant lifecycle, claim decisions, settlement approvals, payment processing, user/role changes, and document access where required.
- Audit is queryable by authorized Auditor / Platform Admin / company Management as per permission.

### BE-FND-004 Documents

- Binary uploads go to object storage; APIs return metadata + authorized download URLs.
- Replace data-URL persistence used by the frontend today.

### BE-FND-005 Notifications

- Durable in-app notifications; optional email/SMS channels for OTP, invites, application status, lockouts.

### BE-FND-006 API style

- Versioned HTTPS JSON APIs.
- Idempotent where money or status transitions can be retried (payments, settlement process).
- Consistent error model: validation, unauthorized, forbidden, not found, conflict (illegal transition).

### BE-FND-007 Compatibility

- Prefer preserving shapes expected by existing BFF stubs (`/api/dashboard`, `/api/operations`, `/api/actions/authorize`, `/api/notifications`) or provide a clear migration mapping.

---

## 6. Identity and access (Auth)

### BE-AUTH-001 Accounts

- Create/update users with email, phone (+251), hashed password, status (`Active` | `Pending` | `Suspended`), roles[], optional `insurerId`, custom permissions.
- Platform Administrator cannot be mixed with insurer workspace roles.

### BE-AUTH-002 Sessions

- Secure login for company portal and platform portal separately.
- Server session or JWT + refresh; logout; session invalidation on password change / suspend.

### BE-AUTH-003 Verification and OTP

- Email verification OTP; login OTP / recovery OTP with expiry, attempt limits, resend limits.
- Optional TOTP 2FA setup/enable/disable.

### BE-AUTH-004 Lockout

- After repeated failed logins, temporary lock with countdown; unlock after window or admin unlock.
- Lockout state stored server-side (not only in browser).

### BE-AUTH-005 Password lifecycle

- Forgot password, reset with token, change password while authenticated.
- Passwords never stored or logged in plaintext.

### BE-AUTH-006 Invitations

- Create invitation with role + company; email link; accept sets password and activates account.
- Used for company activation (Company Administrator) and staff invites.

### BE-AUTH-007 Profile

- `GET/PATCH /users/me`, password change, 2FA management.

---

## 7. Platform / tenant lifecycle

Aligned with `docs/superpowers/specs/2026-12-09-tenant-lifecycle-design.md`.

### BE-TEN-001 Public application

- Submit insurer application (company details, address, required documents, contact person).
- No password at apply time; status starts as Submitted (UI may label Pending Review).
- Return reference id (e.g. `APP-ETH-2026-NNN` pattern).

### BE-TEN-002 Application review

- Platform Admin list/filter applications; request more info; reject; approve.
- Licence verification records.

### BE-TEN-003 Company workspace creation

- On approve: create company workspace, subscription/billing baseline, activation invitation to contact email.
- Contact becomes Company Administrator after activation.

### BE-TEN-004 Suspend / reactivate

- Suspend company without deleting policies, claims, or history.
- Reactivate restores staff access subject to account status.

### BE-TEN-005 Platform modules

- Companies directory, onboarding queue, subscriptions, plans, platform users, settings, integrations registry, support tickets, analytics aggregates, compliance (issues, notices, corrective actions, audit logs, reports).

---

## 8. Company CRM — customers, vehicles, policies, premiums

### BE-CRM-001 Customers

- CRUD-ish lifecycle: register, edit, verify, manage status, attach documents, optional portal link.
- All operations scoped to caller’s `insurerId`.

### BE-CRM-002 Vehicles

- Create, edit, verify, status changes, transfer between customers within company rules.

### BE-CRM-003 Policies

- Draft → submit → activate / cancel; coverage details; overlap and eligibility rules enforced server-side.

### BE-CRM-004 Premiums

- Create premium schedule/invoice; record payment; waive; cancel — with permissions.
- Premium rules lifecycle: Draft → Pending Approval → Active / Expired / Superseded (Underwriter / Management approval).

### BE-CRM-005 Activity

- Company-scoped activity feed for operational events.

---

## 9. Accidents

### BE-ACC-001 Accident reports

- Create/edit accident reports (staff and permitted channels); attachments; status machine (Submitted → Under Review → Additional Information Required → Reviewed → Closed).
- Multi-party vehicles with insurer masking for cross-company parties.

---

## 10. Claims (ACC-MOD-13)

### BE-CLM-001 Claim creation rules

- Claim only from eligible Reviewed accident + eligible policy/vehicle for the company.
- Immutable coverage snapshot at create time.

### BE-CLM-002 Status workflow

Support at least:

- Draft, Submitted, Under Review, Assigned, Assessment Pending, Investigation Pending, Additional Information Required, Approved, Partially Approved, Rejected, Settlement Pending, Settled, Closed.

### BE-CLM-003 Decision log

- Append-only decisions with actor, from/to status, note, timestamp.
- Evaluation, assignment, review, approve/reject, appeal (once) as separate authorized actions.

### BE-CLM-004 Documents and history

- Claim documents in object storage; history/timeline API for authorized viewers.

---

## 11. Damage assessments

### BE-ASM-001 Assessment records

Fields include: claim/accident refs, damage types, severity, confidence, suggested parts, explanation, assessor decision (`Pending` | `Accepted` | `Edited` | `Rejected`), assessor notes.

### BE-ASM-002 Surveyor workflow

- Surveyor reviews suggestion (staff-entered now; optional NVIDIA job later) and records decision; does not alone settle the claim.
- Evidence review Accept / Reject / Clarification.

---

## 12. Fraud investigations

### BE-INV-001 Cases

- Flag claim → assign investigator → statuses → report → outcome (Open / Cleared / Confirmed risk / Escalated).
- NVIDIA risk indicators advisory only if integrated later; never auto-declare fraud.

---

## 13. Garages and repairs

### BE-GAR-001 Garages

- Pending / Approved / Deactivated garage network for a company.

### BE-REP-001 Repair requests

- Requested → Tender Open → Under Evaluation → Awarded → In Progress → Completed.
- Garage quotations; insurer award; garage portal views for assigned manager.

---

## 14. Finance — settlements and payments

### BE-FIN-001 Settlements

- Draft → Submitted → Approved/Returned → Processing → Paid / Failed / Reversed.
- Maker-checker: `settlement:approve` vs `payment:process`.
- Amount immutable after approval; failed payment retry without duplicate payout.

### BE-FIN-002 Premiums finance views

- Company premium collection views consistent with CRM premium APIs.

---

## 15. Recovery and salvage

### BE-REC-001 Recovery cases

- Open → Notice → Partial → Collected / Written off / Closed.

### BE-TND-001 Salvage tenders

- Create/manage tenders visible to authorized Tender Officers / related roles.

---

## 16. Traffic police

### BE-POL-001 Investigations

- Police investigation lifecycle, findings, official report.
- Explicit permit before insurer visibility; no automatic legal fault assignment to claim.

---

## 17. Dashboard, reports, analytics

### BE-DASH-001 Dashboard

- Server-built navigation, KPIs, queues, and quick actions from real session roles/permissions and company data — not client-posted permission authority.

### BE-RPT-001 Reports and analytics

- Operational report catalog and management analytics from persisted data.

### BE-ACT-001 Authorize action

- Quick-action authorization based on server session permissions.

---

## 18. Integrations (required capability, phased)

| Integration | Requirement |
| --- | --- |
| Email | OTP, invites, application status, password reset |
| SMS (optional phase) | OTP / critical alerts |
| Object storage | Documents and claim/accident attachments |
| Payment rail (phase) | Settlement payouts with idempotent processing |
| AI assessment (optional) | NVIDIA API produces suggestion fields; surveyor decision remains authoritative; never auto-settles |
| AI fraud indicators (optional) | NVIDIA API fills advisory `riskIndicators` only; never auto-declares fraud |
| Maps (client) | OpenStreetMap only for accident / tip pins; store text + optional lat/lng. No Google Maps, no Mapbox. |

---

## 19. Suggested service modules (logical)

1. Identity & Access  
2. Platform / Tenant Lifecycle  
3. Insurance Operations (customers, vehicles, policies, premiums, accidents, claims)  
4. Staff Workflow (assessments, investigations, garages, repairs, settlements, recovery)  
5. Police  
6. Notifications & Audit  
7. Files  
8. Dashboard / Reporting  

Exact NestJS packaging is an implementation choice; this SRS does not prescribe folder structure.

---

## 20. Data retention and security

- Passwords hashed (e.g. Argon2/bcrypt).  
- Secrets not in frontend bundles.  
- TLS in transit; encryption at rest for sensitive documents where required by deployment policy.  
- PII access limited by role and tenant.  
- Soft-delete / suspend preferred over hard-delete for regulated insurance records unless policy says otherwise.

---

## 21. Acceptance criteria (backend ready)

Backend is acceptable when:

1. Company and platform login work without localStorage auth stores.  
2. Two companies cannot see each other’s customers, policies, or claims.  
3. Claim status transitions and decision logs persist and survive browser clear.  
4. Suspended company users are denied protected APIs.  
5. Documents upload/download via authorized URLs.  
6. Settlement approval and payment processing enforce maker-checker on the server.  
7. Audit trail exists for critical actions.  
8. Dashboard KPIs come from server data for the authenticated principal.

---

## 22. Traceability to existing frontend specs

| Frontend design / module | Backend SRS sections |
| --- | --- |
| Modules 1–3 (foundation/auth/dashboard) | §5, §6, §17 |
| Modules 6–9 (CRM) | §8, §9 |
| Module 13 (claims) | §10 |
| Tenant lifecycle | §7 |
| Underwriter / premium rules | §8 (BE-CRM-004) |
| Staff workflow UI (assessments, investigations, repairs, finance) | §11–§14 |
| Police / tenders UI | §15–§16 |

---

## 23. Explicitly not implemented yet (summary checklist)

- [ ] Real auth service + sessions  
- [ ] Database persistence for all domains  
- [ ] Server RBAC + tenant scoping  
- [ ] Object storage for documents  
- [ ] Email/SMS delivery  
- [ ] Claim/assessment/investigation/repair/settlement APIs  
- [ ] Platform application → approve → invite → activate APIs  
- [ ] Durable notifications + audit  
- [ ] Payment rail integration  
- [ ] Server dashboard aggregation  

---

*End of Backend SRS draft. No application code is required or authorized by this document alone.*
