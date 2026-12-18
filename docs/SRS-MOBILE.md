# AcciSure — Mobile App Software Requirements Specification (SRS)

| Field | Value |
| --- | --- |
| Document | Mobile App SRS |
| Product | AcciSure customer / Vehicle Owner mobile app |
| Status | Draft — requirements only (no implementation in this document) |
| Audience | Policyholders / Vehicle Owners |
| Related | [`SRS-BACKEND.md`](SRS-BACKEND.md), [`backend-srs/`](backend-srs/) |
| Out of scope | Company staff web, platform admin, garage manager portal, police portal |

---

## 1. Purpose

AcciSure company staff use the **web** workspace. **Customers use the mobile app** (stated on company login and public product copy).

Today there is **no mobile app repository** under AcciSure. Web has a `Vehicle Owner` role, portal account linking, ownership-scoped claim view, and a demo `/guest-report` flow. This SRS defines the **necessary mobile product** and what it must consume from the backend.

This document does **not** authorize code changes.

---

## 2. Current state (baseline)

| Area | Today |
| --- | --- |
| Mobile app (iOS/Android) | Not present |
| Customer web portal UX | Not dedicated; owner can hit staff-shaped shell if logged in |
| Vehicle Owner role | Exists (mostly view permissions) |
| Staff ↔ owner link | CRM can link customer to Vehicle Owner account by email |
| Guest accident tip | `/guest-report` demo only (not durable domain write) |
| Backend APIs for mobile | Not implemented (see Backend SRS) |

---

## 3. Goals and non-goals

### Goals

1. Let a Vehicle Owner register, sign in, and manage their insurance relationship on mobile.
2. Support roadside accident intake with photos and optional police documents.
3. Let owners track claims, repairs, and settlement status for **their** records only.
4. Use the same backend multi-tenant security model (ownership + company scoping).
5. Support guest/bystander tip reporting without a full account (optional path).

### Non-goals

- Company staff CRM, underwriting, assessor decision, fraud case management.
- Platform Administrator features.
- Garage Manager tender/quote actions.
- Traffic Police investigation workflows.
- Building NestJS in this document (mobile depends on Backend SRS).

---

## 4. Actors

| Actor | Access |
| --- | --- |
| Vehicle Owner (registered) | Full owner mobile features for linked customer records |
| Guest / bystander | Limited accident tip report (phone OTP), no claim management |
| Company staff | Not in mobile app (web only) |

**Rule:** Registration creates a customer account only. Being insured requires a company-issued active policy (company web creates/activates policies).

---

## 5. Cross-cutting requirements

### MOB-FND-001 Platforms

- Native or cross-platform app for iOS and Android.
- Usable on common phone screen sizes; offline-tolerant where intake drafts/media queues are needed.

### MOB-FND-002 Security

- Authenticated API calls with secure token storage.
- Biometric unlock optional after first login.
- No staff/platform credentials or multi-company admin in the app.

### MOB-FND-003 Ownership

- Owner sees only records for the customer linked to their account (`linkedAccountId` / equivalent).
- Missing or foreign ids return not-found; no leakage of other customers’ data.

### MOB-FND-004 Localization / phone

- Ethiopian phone canonical format `+251[79]XXXXXXXX` where phone is used.
- Date/time and currency display suitable for company policies (ETB and others if issued).

### MOB-FND-005 API dependency

- Mobile is an API consumer of the Backend SRS.
- App must not invent local “fake company” data as source of truth.

---

## 6. Auth and identity

### MOB-AUTH-001 Register

- Public register as Vehicle Owner (no role picker).
- Email verification OTP before full access.

### MOB-AUTH-002 Sign in

- Email + password (and/or phone if product chooses phone login).
- Login OTP / recovery OTP as required by backend auth rules.
- Lockout messaging when account locked or company suspended (if linked company status blocks access).

### MOB-AUTH-003 Profile security

- Change password; optional biometric; session logout.

### MOB-AUTH-004 Account linking

- After staff verifies CRM customer and links portal account, mobile must load that customer’s policies/claims.
- Unlinked owner: clear empty states (“Your insurer has not linked your profile yet”).

---

## 7. Profile

### MOB-PRF-001 Profile view/edit

- Name, email, phone; read-only fields where insurer owns KYC.
- Upload/update personal ID docs if allowed by company process.

### MOB-PRF-002 Empty / pending states

- Pending verification, suspended, or unlinked messaging in plain language.

---

## 8. Policies and vehicles

### MOB-POL-001 Policy list/detail

- List owner’s policies (active and relevant history).
- Show product type, period, vehicle, status, key coverage summary.
- Download/view policy documents when available.

### MOB-VEH-001 Vehicles

- List vehicles on owner’s policies / linked customer vehicles.
- Show plate, make/model, status (read-oriented).

**Note:** Creating/activating policies remains company web (Underwriter / Officer). Mobile is primarily **read** unless a later phase adds owner-requested endorsement flows.

---

## 9. Accidents / intake

### MOB-ACC-001 Authenticated accident report

- Create accident report linked to owner’s vehicle/policy context where required.
- Capture time, location (OpenStreetMap picker + GPS; not Google Maps / Mapbox), description, damage photos, optional police documentation.
- Draft/resume if interrupted.
- Upload media to backend object storage (not local-only forever).

### MOB-ACC-002 Guest report

- Phone OTP verification.
- Minimal tip: location (optional OpenStreetMap / GPS), optional plate, description, optional photos.
- Returns a reference number; does not grant claim access without account + ownership rules.

### MOB-ACC-003 Status

- Owner can view status of their accident reports (Submitted → … → Reviewed/Closed as applicable).

---

## 10. Claims

### MOB-CLM-001 Visibility

- List/detail claims for linked customer only.
- Timeline of statuses (Submitted through Settled/Closed and evaluation branches as shown by backend).

### MOB-CLM-002 Create (product decision to implement)

- Owner may create a claim only when backend allows (eligible Reviewed accident + eligible policy/vehicle).
- If phase-1 keeps claim filing as company-staff-only, mobile must show “Contact your insurer / wait for claim creation” instead — **document the chosen phase in delivery plan**.

### MOB-CLM-003 Owner actions

- Upload supporting documents when Additional Information Required.
- One-time appeal on rejected claim when backend allows.
- Read-only overview, documents, history for owners without staff permissions.

---

## 11. Documents

### MOB-DOC-001

- Upload/download claim, accident, and personal documents via authorized APIs.
- Show type, date, status; queue uploads when offline then sync.

---

## 12. Notifications

### MOB-NTF-001

- Push + in-app notifications for claim status changes, info requests, repair milestones, settlement updates, OTP where applicable.
- Mark read; deep link into the related screen.

---

## 13. Repairs and settlement (owner visibility)

### MOB-REP-001

- Read-only repair status for owner’s claim (Requested → … → Completed).
- Appointment / garage name visibility if company shares it.

### MOB-SET-001

- Settlement / payout status and receipts when available.
- No maker-checker payment controls in mobile (company finance web only).

---

## 14. Support

### MOB-SUP-001

- Contact insurer / platform help links, FAQ, Terms, Privacy.
- In-app way to respond to “additional information required”.

---

## 15. Boundaries (must not include)

- [ ] Platform login / platform admin
- [ ] Company staff claim evaluation / assessor decision tools
- [ ] Fraud investigation case management
- [ ] Garage tender bidding
- [ ] Multi-company switching as Platform Admin

---

## 16. Acceptance criteria (mobile ready)

1. Owner can register, verify, and sign in on mobile.  
2. Owner sees only their linked customer’s policies/claims.  
3. Accident intake with photos persists via backend.  
4. Claim status timeline updates from server data.  
5. Guest report returns a reference without exposing other people’s data.  
6. Push/in-app notification reaches the owner for a status change.  
7. No staff/platform features available in the app.

---

## 17. Traceability

| Source | Mobile relevance |
| --- | --- |
| Company login copy | “Customers use the mobile app.” |
| Modules 1–3 design | Vehicle Owner registration; customer view of claims/policies/repairs |
| Module 13 claims design | Ownership-scoped claim view; appeal |
| Modules 6–9 CRM | Portal account linking by staff |
| Backend SRS | APIs mobile must call |
| `/guest-report` | Guest tip prototype to replace with real APIs |
| Public how-it-works / services | Intake → track → repair → settlement journey |

---

*End of Mobile SRS draft. No application code is required or authorized by this document alone.*
