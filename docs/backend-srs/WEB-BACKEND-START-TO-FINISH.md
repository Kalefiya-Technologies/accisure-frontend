# AcciSure Web Backend — Start to Finish (all items)

**Scope:** Everything the **web** needs from a real backend (company + platform).  
**Not in this list:** Customer mobile app screens (see `docs/mobile-srs/`).  
**Status:** All items below are **missing** until a real backend ships.  
**Master SRS:** `docs/SRS-BACKEND.md`

Use: `[ ]` not done · `[x]` done

---

## Phase 0 — Platform foundation (start here)

- [ ] Backend service project (API server)
- [ ] Database — full schema: [`DATABASE.md`](DATABASE.md)
- [ ] Config / secrets (not in frontend)
- [ ] HTTPS JSON API standards + error model
- [ ] Multi-tenant model (`insurerId`)
- [ ] Roles + permissions catalog (match web)
- [ ] Object storage for files
- [ ] Append-only audit log base
- [ ] Health check endpoint

---

## Phase 1 — Auth (web login works for real)

### Company portal (`/login`)
- [ ] Company staff sign in
- [ ] Session / JWT + refresh
- [ ] Logout
- [ ] Remember / lockout (server-side)
- [ ] Forgot / reset password
- [ ] Email OTP (verify / login / recovery)
- [ ] Optional TOTP 2FA
- [ ] Profile: me / change password

### Platform portal (`/platform/login`)
- [ ] Platform Administrator sign in (separate entry)
- [ ] Platform session cannot open company claim data by default

### Accounts
- [ ] Create/update users (hashed passwords)
- [ ] Status: Active / Pending / Suspended
- [ ] Roles[] + optional `insurerId`
- [ ] Invitations create / accept
- [ ] Suspended company blocks company users

---

## Phase 2 — Platform / tenant lifecycle (web platform admin)

- [ ] Public apply to join (company details, docs, contact) — no password
- [ ] Application reference number
- [ ] Application status lookup
- [ ] Platform list/filter applications
- [ ] Request more info / reject / approve
- [ ] Licence verification records
- [ ] On approve: create company workspace
- [ ] Activation invite → Company Administrator
- [ ] Suspend company (keep history)
- [ ] Reactivate company
- [ ] Companies directory
- [ ] Onboarding queue
- [ ] Subscriptions / plans
- [ ] Platform users
- [ ] Platform settings
- [ ] Integrations registry
- [ ] Support tickets
- [ ] Platform analytics
- [ ] Compliance: issues, notices, corrective actions, audit, reports
- [ ] Email: application status + activation invite

---

## Phase 3 — Company CRM (web workspace)

### Customers
- [ ] Create / edit / verify / status
- [ ] Customer documents upload
- [ ] Link portal (Vehicle Owner) account by email rules
- [ ] Scoped to company `insurerId`

### Vehicles
- [ ] Create / edit / verify / status
- [ ] Transfer (company rules)

### Policies
- [ ] Draft → submit → activate / cancel
- [ ] Coverage snapshot rules / overlap checks

### Premiums
- [ ] Create premium / schedule
- [ ] Record payment / waive / cancel
- [ ] Premium rules: Draft → Pending Approval → Active / Expired / Superseded

### Activity
- [ ] Company activity feed

---

## Phase 4 — Accidents (web)

- [ ] Create / edit accident
- [ ] Location text + optional latitude / longitude
- [ ] Optional later: OpenStreetMap pin from stored lat/lng (not Google Maps / Mapbox)
- [ ] Attachments (object storage)
- [ ] Status: Submitted → Under Review → Additional Information Required → Reviewed → Closed
- [ ] Multi-party vehicles + cross-insurer masking
- [ ] List / search / detail APIs

---

## Phase 5 — Claims (web)

- [ ] Create claim only from eligible Reviewed accident + policy/vehicle
- [ ] Immutable coverage snapshot
- [ ] Statuses: Submitted, Under Review, Assigned, Assessment Pending, Investigation Pending, Additional Information Required, Approved, Partially Approved, Rejected, Settlement Pending, Settled, Closed
- [ ] Evaluate
- [ ] Assign
- [ ] Review
- [ ] Approve / reject / partial approve
- [ ] Appeal (once)
- [ ] Append-only decision log
- [ ] Claim documents
- [ ] Claim history / timeline
- [ ] Ownership rules for Vehicle Owner reads (API-ready for mobile later)

---

## Phase 6 — Damage assessments (web + AI assist)

- [ ] Assessment create / list / detail
- [ ] Fields: damage types, severity, confidence, suggested parts, explanation
- [ ] Assessor decision: Pending / Accepted / Edited / Rejected
- [ ] Assessor notes
- [ ] Evidence review Accept / Reject / Clarification
- [ ] Optional NVIDIA job fills suggestions (surveyor still decides)
- [ ] Never auto-approve, auto-reject or auto-settle a claim from AI

---

## Phase 7 — Fraud investigations (web + AI advisory)

- [ ] Flag claim → assign investigator
- [ ] Investigation status machine
- [ ] Report + outcome (Open / Cleared / Confirmed risk / Escalated)
- [ ] NVIDIA risk indicators advisory only (no auto fraud declaration)

---

## Phase 8 — Garages & repairs (web)

- [ ] Garage network: Pending / Approved / Deactivated
- [ ] Link Garage Manager
- [ ] Repair: Requested → Tender Open → Under Evaluation → Awarded → In Progress → Completed
- [ ] Garage quotations
- [ ] Insurer award
- [ ] Progress / complete
- [ ] Garage portal APIs (web garage portal)

---

## Phase 9 — Finance (web)

- [ ] Settlements: Draft → Submitted → Approved/Returned → Processing → Paid / Failed / Reversed
- [ ] Maker-checker: `settlement:approve` vs `payment:process`
- [ ] Amount immutable after approval
- [ ] Retry failed payment without duplicate
- [ ] Premium finance views
- [ ] Optional payout rail integration

---

## Phase 10 — Recovery, tenders, police (web)

- [ ] Recovery cases lifecycle
- [ ] Salvage tenders
- [ ] Police investigations + findings + official report
- [ ] Explicit permit before insurer visibility

---

## Phase 11 — Dashboard, notifications, audit (web finish)

- [ ] Server dashboard nav for session roles
- [ ] KPIs / queues from real DB
- [ ] Quick-action authorize from session
- [ ] Operational reports
- [ ] Management analytics
- [ ] Durable in-app notifications
- [ ] Audit query for authorized roles
- [ ] Replace localStorage as source of truth for web

---

## Phase 12 — Integrations (finish hard dependencies)

- [ ] Email: OTP, invites, password reset, application status
- [ ] Object storage: all documents/photos
- [ ] Optional SMS
- [ ] Optional payment rail
- [ ] Optional AI assessment + fraud risk services
- [ ] Optional map tile/geocode service (if web shows accident pin)

---

## Done when (web backend finished)

1. Company and platform login work without browser auth stores  
2. Two companies cannot see each other’s data  
3. Apply → approve → activate company works with email invite  
4. Customers → policies → accidents → claims persist in DB  
5. Assessment / investigation / repair / settlement workflows persist  
6. Documents upload/download via storage  
7. Dashboard KPIs from server  
8. Audit trail for critical actions  
9. Web no longer depends on `localStorage` domain stores for production  

---

## Folder checklists (detail)

| Phase | Folder |
| --- | --- |
| 0–1, 12 | `01-foundation`, `02-auth`, `11-integrations` |
| 2 | `03-tenant-platform` |
| 3 | `04-crm` |
| 4–5 | `05-accidents-claims` |
| 6–7 | `06-assessments-investigations` |
| 8 | `07-garages-repairs` |
| 9 | `08-finance` |
| 10 | `09-recovery-police` |
| 11 | `10-dashboard-audit` |

---

*This is the full web backend path from start to finish. Mobile is separate (`docs/mobile-srs/`).*
