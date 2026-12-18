# AcciSure Mobile SRS — Checklist Pack

**Purpose:** All necessary **customer / Vehicle Owner mobile app** work that is **not implemented yet**.  
**Rule:** Documentation / requirements only — no app code in these folders.  
**Master SRS:** [`../SRS-MOBILE.md`](../SRS-MOBILE.md)  
**Depends on:** [`../SRS-BACKEND.md`](../SRS-BACKEND.md) and [`../backend-srs/`](../backend-srs/)

## Folder map

| Folder | Topic |
| --- | --- |
| [`01-foundation`](01-foundation/CHECKLIST.md) | Platforms, security, ownership, localization |
| [`02-auth`](02-auth/CHECKLIST.md) | Register, login, OTP, biometrics, linking |
| [`03-profile`](03-profile/CHECKLIST.md) | Profile, KYC docs, pending states |
| [`04-policies-vehicles`](04-policies-vehicles/CHECKLIST.md) | Policies + vehicles (owner view) |
| [`05-accidents`](05-accidents/CHECKLIST.md) | Authenticated + guest accident intake |
| [`06-claims`](06-claims/CHECKLIST.md) | Claim list/detail, docs, appeal |
| [`07-documents`](07-documents/CHECKLIST.md) | Upload/download, offline queue |
| [`08-notifications`](08-notifications/CHECKLIST.md) | Push + in-app |
| [`09-repairs-settlement`](09-repairs-settlement/CHECKLIST.md) | Repair/settlement visibility |
| [`10-support`](10-support/CHECKLIST.md) | Help, FAQ, terms |
| [`11-api-backend-deps`](11-api-backend-deps/CHECKLIST.md) | Backend APIs mobile needs |

## Status legend

- `[ ]` Not done
- `[x]` Done (only when real mobile + APIs ship)

## Today

No mobile app repo. Web says customers use mobile; owner role + guest-report demo only.
