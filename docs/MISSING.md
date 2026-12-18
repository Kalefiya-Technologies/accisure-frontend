# AcciSure — What is really missing

**Have today:** company/platform **web frontend** (demo data in browser `localStorage`).  
**Do not have:** real **backend** service, real **database**, real **mobile app**.

---

## A. Missing products

| Missing | Status |
| --- | --- |
| Backend API (Nest/DB) | Missing — no backend repo |
| Database | Missing |
| Customer mobile app (iOS/Android) | Missing — no mobile repo |
| Real email / SMS | Missing (OTP is demo) |
| Real file storage | Missing (data URLs / local only) |
| Real payment payout rail | Missing |
| Live map SDK | Missing (location text + optional lat/lng only). When added: **OpenStreetMap** only — not Google Maps, not Mapbox. |
| Real AI model service | Missing (AI fields are manual/demo suggestions). When added: **NVIDIA API** only; never auto-settles or auto-approves. |

---

## B. Missing backend (must build)

1. Real auth + sessions (replace localStorage passwords)  
2. Multi-company tenancy + RBAC on server  
3. Platform apply → approve → invite → activate → suspend  
4. Customers, vehicles, policies, premiums APIs  
5. Accidents + claims APIs (decision log)  
6. Damage assessments + fraud investigations APIs  
7. Garages + repairs + quotes APIs  
8. Settlements + payments (maker-checker) APIs  
9. Recovery, tenders, police APIs  
10. Dashboard KPIs from real data  
11. Notifications + audit log (durable)  
12. Object storage for documents/photos  
13. Email (OTP, invites, resets)  
14. Optional: SMS, payout rail, NVIDIA AI job (suggestions / risk indicators only)  

Full checks: `docs/backend-srs/`

---

## C. Missing mobile (customers only)

1. Mobile app itself  
2. Owner register / login / OTP on phone  
3. Profile + linked customer  
4. View own policies & vehicles  
5. Accident report with photos + **OpenStreetMap / GPS**  
6. Guest tip report  
7. Track own claims / docs / appeal  
8. Repair & settlement status (read-only)  
9. Push notifications  
10. Depends on backend APIs above  

Full checks: `docs/mobile-srs/`

---

## D. Map & AI — what is missing vs what exists

| Topic | Exists now | Still missing |
| --- | --- | --- |
| **Map** | Location text + optional GPS numbers on web accidents | OpenStreetMap picker on **mobile intake**; optional OSM pin on web detail. Never Google Maps / Mapbox. |
| **AI damage** | Assessment fields + surveyor Accept/Edit/Reject UI | NVIDIA job that fills suggestions. Surveyor still decides. Never auto-settles. |
| **AI fraud** | Risk-indicator field (advisory) | NVIDIA risk signals. Investigator still decides. Never auto-declares fraud. |

---

## E. Not missing (already in web frontend)

- Company login / platform login pages  
- Company workspace modules UI  
- Claim status workflow UI  
- Damage assessment / fraud / repairs / finance **screens** (local data)  
- Public homepage  

Those UIs still need the **backend** to become real.

---

*See also: `docs/IMPLEMENTATION-ROADMAP.md`, `docs/SRS-BACKEND.md`, `docs/SRS-MOBILE.md`, `docs/WHERE-MAP-AND-AI.md`*
