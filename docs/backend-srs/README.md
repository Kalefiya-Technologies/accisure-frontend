# AcciSure Backend SRS — Checklist Pack

**Purpose:** All necessary backend work that is **not implemented yet**.  
**Rule:** Documentation / requirements only — no app code in these folders.  
**Master SRS:** [`../SRS-BACKEND.md`](../SRS-BACKEND.md)  
**Web start → finish (all phases):** [`WEB-BACKEND-START-TO-FINISH.md`](WEB-BACKEND-START-TO-FINISH.md)  
**Database schema (all tables):** [`DATABASE.md`](DATABASE.md)

## Folder map

| Folder | Topic |
| --- | --- |
| [`01-foundation`](01-foundation/CHECKLIST.md) | Multi-tenancy, RBAC, audit, files, API standards |
| [`02-auth`](02-auth/CHECKLIST.md) | Login, sessions, OTP, 2FA, password, invitations |
| [`03-tenant-platform`](03-tenant-platform/CHECKLIST.md) | Apply, approve, activate, suspend, platform modules |
| [`04-crm`](04-crm/CHECKLIST.md) | Customers, vehicles, policies, premiums, premium rules |
| [`05-accidents-claims`](05-accidents-claims/CHECKLIST.md) | Accidents + claims workflow |
| [`06-assessments-investigations`](06-assessments-investigations/CHECKLIST.md) | Damage assessments + fraud investigations |
| [`07-garages-repairs`](07-garages-repairs/CHECKLIST.md) | Garages, repair queue, quotes |
| [`08-finance`](08-finance/CHECKLIST.md) | Settlements + payments |
| [`09-recovery-police`](09-recovery-police/CHECKLIST.md) | Recovery, tenders, police |
| [`10-dashboard-audit`](10-dashboard-audit/CHECKLIST.md) | Dashboard, reports, analytics, notifications, audit |
| [`11-integrations`](11-integrations/CHECKLIST.md) | Email, SMS, storage, payouts, AI |

## Status legend

- `[ ]` Not done (backend missing)
- `[x]` Done (only mark when real backend ships)

## Today

Frontend uses `localStorage` stores. Everything below is still **backend TODO**.
