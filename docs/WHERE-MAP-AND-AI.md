# Where Map and AI are used in AcciSure

Docs only. No code changes required by this file.

Today: location is **text + optional lat/lng**; assessment and fraud AI fields are **entered by staff** (or shown in the homepage demo). There is no live map SDK and no live AI job.

When those are added: maps use **OpenStreetMap** only; AI uses the **NVIDIA API** only. NVIDIA never auto-settles, auto-approves, auto-rejects or auto-pays a claim.

---

## 1. Map / location (GPS)

AcciSure does **not** currently embed a live map SDK in the web app. Do **not** use Google Maps or Mapbox.

| Where | Who | What |
| --- | --- | --- |
| **Accident report (company web)** | Company staff | Required location text; optional latitude / longitude |
| **Accident detail** | Company staff | Shows Location + GPS if present |
| **Accident list search** | Company staff | Search includes location text |
| **Guest report** `/guest-report` | Guest / bystander | Location text (demo tip) |
| **Mobile accident intake** (SRS — not built) | Customer | Time, location, photos (OpenStreetMap picker recommended) |
| **Mobile guest tip** (SRS — not built) | Guest | Location (+ optional plate/photos); optional OpenStreetMap / GPS |

### Intended map use (product)

| Surface | Map use |
| --- | --- |
| **Customer mobile — accident intake** | Primary: pick/pin accident location on OpenStreetMap + GPS |
| **Customer mobile — guest tip** | Optional OpenStreetMap / GPS for tip location |
| **Company web — accident detail** | Optional: show pin on OpenStreetMap from stored lat/lng |
| **Police / claims review** | Optional: view accident location on OpenStreetMap |

**Not for:** platform admin, finance, policy creation, garage tenders (unless a later phase needs site maps).

---

## 2. AI use

AI is **assistive only**. Humans make the final insurance decisions.

### A) Damage assessment AI (main AI use)

| Where | Who | What |
| --- | --- | --- |
| **Damage Assessments** `/operations/assessments` | Surveyor | Review suggestion fields |
| **AI assessment record** | Staff now; NVIDIA job later | `damageTypes`, `severity`, `confidence`, `suggestedParts`, `explanation` |
| **Assessor decision** | Surveyor | `Pending` / `Accepted` / `Edited` / `Rejected` + notes |
| **Homepage demo** | Public | Explains surveyor path (no live model) |

**Rule:** NVIDIA (when added) suggests damage. Surveyor records the decision. Claim approval stays with company officers. ASM v1 still lets staff type the suggestion; a live NVIDIA job is a later integration.

### B) Fraud investigation AI (advisory only)

| Where | Who | What |
| --- | --- | --- |
| **Fraud Investigations** `/operations/investigations` | Investigator / officer | `riskIndicators` (NVIDIA risk signals when added) |
| **Investigation detail** | Investigator | Shown as support only |

**Rule:** NVIDIA risk indicators **do not** declare fraud and **do not** auto-decide the claim.

### C) Where AI is NOT used

- Company / platform login
- Policy activation / underwriting decision (human)
- Settlement approve / payment process (human maker-checker)
- Platform application approve/reject (human)
- Customer mobile as an AI decision engine (mobile may only show status after humans / AI suggestion flow)

---

## 3. Chosen providers

| Need | Provider | Rule |
| --- | --- | --- |
| Map / GPS pin | **OpenStreetMap** (OSM / OpenMap tiles) | Store location text + optional lat/lng. Render OSM on the client. No Google Maps, no Mapbox. |
| Damage suggestion | **NVIDIA API** | Fills suggestion fields only. Surveyor Accept / Edit / Reject is required. |
| Fraud risk signals | **NVIDIA API** | Advisory `riskIndicators` only. Investigator decides. |

Never auto-settles or auto-approves a claim.

---

## 4. Quick picture

```
MAP / GPS  (OpenStreetMap — not Google Maps, not Mapbox)
  Customer mobile  →  accident / guest tip location (main)
  Company web      →  store & show location + lat/lng
  Optional later   →  OSM pin on accident detail

AI  (NVIDIA API — assistive only)
  Damage Assessments → suggestion fields → Surveyor decision
  Fraud Investigations → risk indicators → human investigation
  Never auto-settles or auto-approves a claim
```

---

## 5. Related checklists

- Implementation roadmap / production readiness: `docs/IMPLEMENTATION-ROADMAP.md`
- Product gap list: `docs/MISSING.md`
- Backend AI / files: `docs/backend-srs/06-assessments-investigations/`, `docs/backend-srs/11-integrations/`
- Mobile location intake: `docs/mobile-srs/05-accidents/`
- Assessments design (staff-entered suggestions in v1): `accisure-backend/docs/superpowers/specs/2026-12-15-assessments-asm-design.md`
- Investigations design: `accisure-backend/docs/superpowers/specs/2026-12-15-investigations-inv-design.md`
- Full backend SRS: `docs/SRS-BACKEND.md`
- Full mobile SRS: `docs/SRS-MOBILE.md`
