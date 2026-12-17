# AcciSure Module 13 – Claim Management Design

**Date:** 2026-12-04  
**Status:** Sections 1–7 locked. Ready for implementation.  
**Module ID:** ACC-MOD-13  
**Stack:** Frontend only (`accisure-frontend`) — extend `InsuranceOps`  
**Approach:** Full CRM routes. Claims are first-class InsuranceOps records. Later modules reference `claimId`.

## Locked program order

Claims, then Garages, Fraud, Repairs, Settlements, Payments, Notifications, Reports, and Audit. This document covers Claims only.

## Architectural rules

1. Claims live on `InsuranceOps`. There is no separate claim collection.
2. Every claim references an existing accident, customer, vehicle, and policy.
3. Registration requires a Reviewed accident, an eligible policy, and that policy’s insured vehicle.
4. Claim status never overwrites accident status.
5. Decisions are append-only.
6. Fraud, garage assignment, repair, settlement, and payment records will reference `claimId`. Those records are not created in Section 1.
7. View, create, edit, evaluate, approve, and assign are separate permissions.

## Non-goals for Section 1

- Claim dashboard (`/claims`)
- Claim detail, evaluation, assignment, review, decision, documents, and history page bodies
- Fraud, garage, repair, settlement, and payment workflows
- Real backend or object storage

## Version 4 migration

- Preserve existing Version 3 customers, vehicles, policies, premiums, payments, documents, verification history, activity, insurers, and accidents.
- Remove `claimRefs`.
- Initialize `claims: []`.
- Do not convert old claim references into claim records.
- Do not reset unrelated operational records.
- Test with a populated Version 3 snapshot, not only an empty one.

## Claim entity

| Field | Rule |
| --- | --- |
| `id`, `referenceNumber` | Domain-generated. Reference format is `CLM-YYYY-NNN`. The year is the calendar year of the registration date (`submittedAt`), not the accident date. The client cannot supply the reference. |
| `accidentId` | Required existing accident. |
| `customerId` | Must match the accident’s reporting customer and the policy’s customer. |
| `vehicleId` | Must be linked on the accident and must equal the policy’s insured vehicle. |
| `policyId` | Required existing policy that passes eligibility. |
| `accidentDate` | Copied from the accident. The client cannot supply a different date. |
| `submittedAt` | Registration date entered by staff. |
| `description` | Required, at least 10 characters. |
| `damageType` | Required. Starts as the accident type and remains editable. |
| `requestedCompensation`, `currency` | Optional request. Zero is valid. A negative amount is rejected. An amount requires a currency. This is not an approved settlement amount. |
| `coverageSnapshot` | Historical coverage copied at registration from the eligible policy. Immutable claim evidence. Later policy edits do not change it. Fields: `policyNumber`, `productType`, `startDate`, `endDate`, `sumInsured`, `deductible`, `coverageDetails`, and insurer name when present. |
| `attachments` | Claim evidence metadata. Separate from accident attachments. Starts as `[]`. |
| `assignedOfficerAccountId` | Empty at registration. |
| `status` | Domain-controlled. Registration sets Submitted. |
| `decisions` | Append-only. The client cannot replace this array. |
| `createdBy`, `updatedBy`, `createdAt`, `updatedAt` | Domain-controlled. |

**Statuses:** Draft, Submitted, Under Review, Assigned, Assessment Pending, Investigation Pending, Additional Information Required, Approved, Partially Approved, Rejected, Settlement Pending, Settled, Closed.

**Open claims**, used only for the duplicate warning: Draft, Submitted, Under Review, Assigned, Assessment Pending, Investigation Pending, Additional Information Required, Approved, Partially Approved, Settlement Pending.

**Not open:** Rejected, Settled, Closed.

## First decision

Registration appends one immutable decision:

- `action`: `"registered"`
- `fromStatus`: `null`
- `toStatus`: `"Submitted"`
- `actorAccountId`
- `actorName`
- `createdAt`

Later workflows may add notes and reasons on new entries. Nothing in Section 1 edits or deletes a decision.

## Permissions

| Permission | Officer, Staff, Administrator | Vehicle Owner |
| --- | --- | --- |
| `claim:view` | Yes, every claim in InsuranceOps | Yes, only claims whose `customerId` is the customer with `linkedAccountId` equal to that user |
| `claim:create` | Yes | No |
| `claim:edit` | Yes | No |
| `claim:evaluate` | Yes | No |
| `claim:approve` | Yes | No |
| `claim:assign` | Yes | No |

`claim:review` remains granted wherever `claim:evaluate` is granted.

A Vehicle Owner with no linked customer sees no claims. List, detail, and later claim domain reads use the same ownership rule. An id outside the caller’s visible set is treated as not found and the record body is not returned. Staff operational scope in this module is all claims stored in InsuranceOps.

## Section 1 — List (`/claims/list`) — locked

- Permission `claim:view`, plus the ownership filter above.
- `/claims` stays reserved for a later dashboard. The register of claims is `/claims/list`.
- One filter card. Search is a case-insensitive partial match on claim number, customer name, customer id, plate, policy number, and accident reference.
- Status offers All plus the thirteen statuses. Reset clears every filter and returns to page 1.
- Filter and sort run before pagination. If the current page is past the last filtered page, it moves to the last available page.
- Page size 8. Default sort is submission date descending, then claim number ascending.
- Columns: claim number, customer, vehicle, policy number, accident date, assigned officer, claim status, submission date, last updated, actions.
- Customer name links to `/customers/[id]`. A missing customer shows the stored customer id.
- A fleet vehicle that still exists links to `/vehicles/[id]`. A missing fleet vehicle shows the stored plate and has no link.
- A policy that still exists links to `/policies/[id]`. A missing policy shows the stored policy id and has no link.
- Assigned officer name, or “Unassigned”.
- View and the row click open `/claims/[id]`. Customer, vehicle, and policy clicks do not.
- Missing linked records do not throw.

## Section 1 — Registration (`/claims/new`) — locked

- Permission `claim:create`. Cancel returns to `/claims/list`.
- `?accidentId=` for a Reviewed accident selects and locks that accident. An unknown or ineligible accident leaves the selector empty and explains why it cannot be used.
- The form may offer only eligible combinations. `createClaim` validates every relationship again. A filtered control is not the authorization or integrity check.

**Eligibility**

- The accident exists and is Reviewed.
- The vehicle is on that accident and equals the policy’s `vehicleId`.
- The policy customer matches the accident’s reporting customer.
- The accident date is inside the policy start and end dates, inclusive.
- Policy status is Active, or Expired when that term still covers the accident date. Draft, Pending, and Cancelled policies are ineligible.
- An accident-only plate, with no `vehicleId`, cannot be selected.

**Entry**

- Submission date defaults to the current local date, may be historical, and must be on or after the accident date. A cleared date stays empty and fails validation.
- Description and damage type are required.
- Compensation follows the entity rules above.
- Evidence is optional and is stored on the claim only.

An existing open claim for the same accident, policy, and vehicle shows those claim numbers. The warning does not reject registration.

**`createClaim`**

On failure, claims and activity stay unchanged. On success it checks `claim:create`, revalidates the relationships, copies `accidentDate` from the accident, copies `coverageSnapshot` from the eligible policy at that moment, generates one `CLM-YYYY-NNN` from the registration date’s calendar year, sets Submitted, appends the registered decision, stores attachments, and appends one activity event. It does not modify the accident, policy, or vehicle. A client cannot replace `accidentId`, `customerId`, `vehicleId`, `policyId`, `referenceNumber`, `status`, `decisions`, `coverageSnapshot`, or system timestamps. A repeated click creates one claim, one decision, and one activity event. Success toast “Claim registered” opens `/claims/[id]`.

## Section 1 tests

| Area | Expected result |
| --- | --- |
| Migration | A populated Version 3 snapshot keeps its operational records, drops `claimRefs`, and starts with `claims: []` |
| Eligibility | Reviewed accident and covering policy succeeds. Non-Reviewed accident, date outside the term, Cancelled, Draft, and Pending policies, a vehicle not on the accident, and a policy for another customer write nothing |
| Expired policy | An Expired policy whose term includes the accident date succeeds |
| Submission date | A date before the accident date is rejected. A cleared date is rejected |
| Compensation | Zero is accepted. A negative amount is rejected. An amount without currency is rejected |
| Duplicates | Open claims for the same accident, policy, and vehicle are shown, and registration still proceeds |
| Immutability | The client cannot replace accident, customer, vehicle, or policy relationships, the reference, the status, or the accident date |
| Atomicity | A failed registration changes neither claims nor activity |
| Accident | Accident status stays Reviewed |
| Double submit | One claim, one decision, and one activity event |
| Ownership | A Vehicle Owner cannot see another customer’s claim |
| List | A missing customer, vehicle, or policy does not break rendering |
| Unauthorized | A caller without `claim:create` is rejected |
| Coverage snapshot | Registration stores the policy’s number, product, term, sum insured, deductible, coverage details, and insurer name. A later policy edit leaves the claim snapshot unchanged |

## Section 2 — Details (`/claims/[id]`) — locked

- Permission `claim:view`, then ownership. Staff see every claim. A Vehicle Owner sees a claim only when its `customerId` is the customer with `linkedAccountId` equal to that user. A missing id and a claim outside the caller’s set both show “404 — Claim not found”. No claim fields render before those checks pass.
- Every tab route runs its own permission check and the same ownership check. Hiding a tab is not authorization.
- Files: `app/claims/[id]/page.tsx`, `app/components/claims/ClaimDetailShell.tsx`, `app/components/claims/ClaimTabs.tsx`, `app/claims/claim-detail-core.ts`.
- Breadcrumbs: Claims → claim number. Hydration shows “Loading claim...”.
- Header: claim number; description of damage type and accident date; status badge; assigned officer name, or the stored account id when the account is missing, or “Unassigned”.
- The active tab comes from the current route, not local component state, so refresh and direct links keep the correct tab.

| Tab | Route | Permission |
| --- | --- | --- |
| Overview | `/claims/[id]` | `claim:view` |
| Evaluation | `/claims/[id]/evaluation` | `claim:evaluate` |
| Assignment | `/claims/[id]/assignment` | `claim:assign` |
| Review | `/claims/[id]/review` | `claim:review` |
| Decision | `/claims/[id]/decision` | `claim:approve` |
| Documents | `/claims/[id]/documents` | `claim:view` |
| History | `/claims/[id]/history` | `claim:view` |

- A Vehicle Owner with only `claim:view` sees Overview, Documents, and History.
- Header actions open Evaluation, Assignment, Review, or Decision when the claim is open and the matching permission is present. Open uses the Section 1 definition. Rejected, Settled, and Closed show no status actions. Review remains available wherever `claim:review` is granted. Overview never mutates claim status.

| Panel | Content |
| --- | --- |
| Related records | Accident reference links to `/accidents/[id]` when the accident exists; otherwise the stored accident id with no link. Customer, vehicle, and policy follow the list’s missing-record rules. |
| Claim | Reference, status, registration date, damage type, description, requested compensation with currency, or “Not provided”. |
| Coverage snapshot | Displays the immutable `coverageSnapshot` stored at registration: policy number, product, term, sum insured, deductible, coverage details, and insurer name when present. This is historical evidence, not a live read of the current policy and not a replacement for `policyId`. Empty optional values show “Not provided”. |
| Documents | Attachment count and a link to the documents tab. Overview does not upload or remove evidence. |
| Decisions | The five newest decisions, timestamp descending. Equal timestamps use decision id ascending as a secondary sort. Each row shows action, from-status, to-status, actor name or stored account id, and timestamp. A null `fromStatus` shows “None”. The registration entry shows Registered, None, Submitted. “View history” opens `/claims/[id]/history`. Overview never rewrites decisions. No decisions shows an empty state. |
| Record | Created by, created at, updated by, and updated at. |

### Section 2 tests

| Test | Expected result |
| --- | --- |
| Direct Evaluation without permission | Forbidden |
| Direct Assignment without permission | Forbidden |
| Direct Review without permission | Forbidden |
| Direct Decision without permission | Forbidden |
| Vehicle Owner opens another customer’s claim | Not Found, no claim fields |
| Vehicle Owner opens their own claim | Overview renders |
| Refresh Documents or History | Correct tab remains active |
| Missing accident | Stored accident id, no broken link |
| Missing assigned officer account | Stored account id shown |
| Equal decision timestamps | Deterministic ordering |
| Overview loads | No claim, accident, policy, or vehicle mutation |
| Closed claim | No workflow actions |
| Review compatibility | Review appears when `claim:review` is granted |
| Coverage snapshot | Later policy edits leave the overview snapshot unchanged |

## Section 3 — Evaluation (`/claims/[id]/evaluation`) — locked

- Permission `claim:evaluate` on this route, plus ownership. Missing id or unauthorized claim shows “404 — Claim not found”. Hiding the tab is not authorization.
- Files: `app/claims/[id]/evaluation/page.tsx`, helpers in `app/claims/claim-evaluation-core.ts`, inside `ClaimDetailShell`.
- Evaluation gathers evidence. Approve and Reject stay on Decision. Assignment stays on Assignment. Evaluation does not rewrite the accident, live policy, coverage snapshot, fleet vehicles, assessment records, or investigation records.
- Rejected, Settled, and Closed are read-only. The page shows “This claim is closed to evaluation.” `recordClaimEvaluation` rejects those statuses and writes nothing.

| Panel | Rule |
| --- | --- |
| Policy | Immutable `coverageSnapshot`. Display-only validity: accident date inside snapshot term → “Covered on accident date”; otherwise “Outside snapshot term”. |
| Accident | Read-only linked accident. Missing accident shows stored id. |
| Damage assessment | Read existing assessment store by `accidentId`. Newest match. No match → “No verified assessment linked yet.” No create/edit. |
| Investigation | Read existing investigation store by claim number or `accidentId`. Newest match. No match → “No fraud screening case linked yet.” A flag is not proof of fraud. No create/edit. |
| Claim context | Status, assigned officer or Unassigned, requested compensation, attachment count linking to Documents. |

- Open claims may use evaluation actions only from Draft, Submitted, Under Review, Assigned, Assessment Pending, Investigation Pending, or Additional Information Required.
- Approved, Partially Approved, and Settlement Pending show “Use Decision for approval outcomes on this claim.” and no evaluation status actions.
- Required non-whitespace note. Confirm dialog. Submit disabled until `recordClaimEvaluation` returns. Optimistic concurrency via loaded `updatedAt`.

| Action | Next status | Decision `action` |
| --- | --- | --- |
| Mark under review | Under Review | `evaluation_under_review` |
| Request assessment | Assessment Pending | `evaluation_assessment_requested` |
| Refer for investigation | Investigation Pending | `evaluation_investigation_referred` |
| Request additional information | Additional Information Required | `evaluation_information_requested` |

- `recordClaimEvaluation` updates status, `updatedBy`, `updatedAt`; appends one decision (`fromStatus`, `toStatus`, note, actor, timestamp); appends one activity event; leaves accident status unchanged. Empty note, same status, illegal transition, stale `updatedAt`, unauthorized, or terminal status writes nothing.
- Success toast “Claim set to {status}” stays on Evaluation.

### Section 3 tests

Each of the four actions appends one decision with the note. Empty note, same status, unauthorized, Closed/Rejected/Settled, and stale `updatedAt` write nothing. Approved / Partially Approved / Settlement Pending show no evaluation actions. Missing assessment and investigation show empty states. Coverage snapshot is shown rather than a later-edited live policy. Direct access without `claim:evaluate` is forbidden. Evaluation does not mutate accident, policy, vehicle, assessment, or investigation stores.

## Section 4 — Assignment (`/claims/[id]/assignment`) — locked

- Permission `claim:assign` on this route, plus ownership. Missing id or unauthorized claim shows “404 — Claim not found”.
- Files: `app/claims/[id]/assignment/page.tsx`, helpers in `app/claims/claim-assignment-core.ts`, inside `ClaimDetailShell`.
- Assignment sets or clears the responsible officer only. It does not approve, reject, or edit claim facts.
- Eligible assignees: Active auth accounts with `claim:evaluate` or `claim:approve`. Suspended and Pending accounts are excluded.
- Open claims may be assigned, reassigned, or cleared. Rejected, Settled, and Closed are read-only; the domain rejects writes.
- Required non-whitespace note. Confirm dialog. Optimistic concurrency via loaded `updatedAt`.
- Assign or reassign sets `assignedOfficerAccountId`. Draft or Submitted also moves status to Assigned. Other open statuses keep their status.
- Clear assignment empties `assignedOfficerAccountId` and leaves status unchanged.
- Same assignee as current, clear when already unassigned, missing/inactive/ineligible assignee, empty note, stale `updatedAt`, unauthorized, or terminal status writes nothing.
- Decision actions: `assignment_assigned`, `assignment_reassigned`, `assignment_cleared`, with previous and next officer account ids. One activity event per successful write. Accident status unchanged.
- Success toast stays on Assignment.

### Section 4 tests

Assign from Submitted → Assigned with one decision. Reassign on Under Review keeps Under Review. Clear leaves status unchanged. Closed/Rejected/Settled reject writes. Ineligible or suspended assignee rejected. Empty note and stale `updatedAt` write nothing. Double submit one write. Unauthorized forbidden. Ownership Not Found for another customer’s claim. No mutation of accident, policy, vehicle, assessment, or investigation stores.

## Section 5 — Review (`/claims/[id]/review`) — locked

- Permission `claim:review` on this route, plus ownership. Compatibility: `claim:review` is granted wherever `claim:evaluate` is granted. Missing id or unauthorized claim shows “404 — Claim not found”. Hiding the tab is not authorization.
- Files: `app/claims/[id]/review/page.tsx`, helpers in `app/claims/claim-review-core.ts`, inside `ClaimDetailShell`.
- Review is a readiness gate. It cannot approve, partially approve, reject, settle, or close a claim.
- Terminal claims (Rejected, Settled, Closed): read-only with “This claim is closed to review.” Domain rejects writes for that reason.
- Post-approval claims (Approved, Partially Approved, Settlement Pending): read-only with “Use Decision for approval outcomes on this claim.” Domain rejects writes for that reason. These are distinct from terminal claims.
- Review actions are available from Draft, Submitted, Under Review, Assigned, Assessment Pending, Investigation Pending, and Additional Information Required, subject to same-status hiding below.

### Readiness panel

Display-only. Missing items do not by themselves block an action. The confirm dialog lists every Missing item, and the reviewer must enter a non-whitespace note. Review never creates or repairs `coverageSnapshot`.

| Check | Pass when |
| --- | --- |
| Coverage snapshot | Immutable `coverageSnapshot` exists on the claim |
| Accident link | Linked accident exists |
| Assignee | `assignedOfficerAccountId` is set |
| Damage assessment | An assessment exists for this claim’s `accidentId` |
| Investigation | If status is Investigation Pending, an investigation is linked to this claim by `claimId` or claim reference number. An investigation linked only by accident does not satisfy the check when it belongs to another claim. Otherwise the check is “Not required” |

### Review actions

Required note. Confirm dialog shows Missing readiness warnings. Optimistic concurrency via loaded `updatedAt`. Same-status actions are hidden in the UI and rejected by the domain.

| Action | Next status | Decision `action` | Hidden when already |
| --- | --- | --- | --- |
| Accept for decision pathway | Under Review | `review_accepted` | Under Review (“Already under review — use Decision when ready to approve or reject.”) |
| Return for additional information | Additional Information Required | `review_information_requested` | Additional Information Required |
| Return for assessment | Assessment Pending | `review_assessment_requested` | Assessment Pending |
| Return for investigation | Investigation Pending | `review_investigation_referred` | Investigation Pending |

- Review does not clear or replace `assignedOfficerAccountId`. Assignment owns assignee changes.
- `recordClaimReview` checks permission and ownership, validates status transition and note, compares `updatedAt`, then updates status / `updatedBy` / `updatedAt`, appends one decision, and appends one activity event. The claim update, decision, and activity share one timestamp. On failure, claim, decisions, and activity are unchanged. Accident, policy, vehicle, assessment, and investigation records are unchanged.
- Success toast “Claim set to {status}” stays on Review.

### Section 5 tests

Each allowed action appends one decision with the note. Accept from Assessment Pending → Under Review. Accept hidden when already Under Review. Return actions hidden when already on that status; direct same-status calls rejected. Missing coverage snapshot shows Missing and is not auto-created. An investigation for another claim on the same accident does not pass the check. Confirmation shows Missing warnings; a valid note permits the action. Whitespace note writes nothing and preserves the typed text after failure. Assignee unchanged after review. Decision and activity timestamps match claim `updatedAt`. Double submit one write. Stale `updatedAt` writes nothing. Terminal and post-approval statuses reject writes for their distinct reasons. Unauthorized forbidden. Ownership Not Found for another customer’s claim. No mutation of linked accident, policy, vehicle, assessment, or investigation stores.

## Section 6 — Decision (`/claims/[id]/decision`) — locked

- Permission `claim:approve` on this route, plus ownership. Missing id or unauthorized claim shows “404 — Claim not found”.
- Files: `app/claims/[id]/decision/page.tsx`, helpers in `app/claims/claim-decision-core.ts`, inside `ClaimDetailShell`.
- Decision owns approval outcomes only. Evaluation owns additional information and investigation referral. Assignment owns the assignee. Review owns readiness. Module 13 does not create settlement or payment records. Approval is not payment. Settlement Pending is not Settled. Settled is owned by Module 17. Assignee is never cleared or replaced here.
- Supported currencies for amounts: `USD`, `ETB`, `EUR`. No locale inference. Arbitrary currency strings are rejected.
- Reject reason codes: Coverage exclusion; Policy not effective on accident date; Insufficient evidence; Fraud concern after investigation; Duplicate claim; Customer withdrawn; Other. “Fraud concern after investigation” requires a completed investigation linked to this claim; a fraud flag alone does not authorize that reason.
- Partial approval allows amount zero. Partial approval requires amount, currency, and a note explaining partial scope; the confirmation dialog shows that explanation.
- Approve amount is optional. If present, amount ≥ 0 and currency required. If absent, no amount or currency is invented.
- Same-status actions are hidden and domain-rejected.

| Current status | Actions |
| --- | --- |
| Draft, Submitted, Under Review, Assigned, Assessment Pending, Investigation Pending, Additional Information Required | Approve, Partially approve, Reject |
| Approved, Partially Approved | Mark settlement pending, Close claim |
| Rejected, Settlement Pending | Close claim |
| Settled, Closed | None. Settled: “Settlement completion is managed in Settlement Management.” Closed: “This claim is closed.” |

- Mark settlement pending sets status only and shows an info banner that the claim is ready for the settlement workflow; no settlement entity is created.
- Closing from Approved or Partially Approved appends a closure decision and note. Earlier approval / partial-approval decision entries, including amount and currency, remain unchanged.
- Every decision entry stores: action, fromStatus, toStatus, note, actorAccountId, actorName, createdAt, plus action-specific fields only for that action (`reasonCode`, `approvedAmount`, `currency`). Irrelevant fields are not written onto other decision types.
- `recordClaimDecision` is one logical write with permission, ownership, transition, note, action-specific validation, and `updatedAt` check. Claim update, decision, and activity share one timestamp. Failure leaves claim, decisions, and activity unchanged. Linked accident, policy, vehicle, assessment, and investigation records are unchanged.
- Success toast “Claim set to {status}” stays on Decision.

### Section 6 tests

Approve without amount succeeds. Approve with amount and currency succeeds. Approve with amount and no currency rejected. Partial with zero succeeds. Partial without explanation rejected. Reject with invalid reason code rejected. Fraud concern without completed investigation for this claim rejected. Close Approved / Partially Approved / Rejected / Settlement Pending succeeds and leaves earlier decisions unchanged. Mark Settlement Pending creates no settlement entity. Decision contains actor, note, action-specific fields, and timestamp matching claim `updatedAt`. Concurrent submissions write one decision and one activity. Irrelevant payload fields are not stored. Unauthorized and ownership failures write nothing.

## Section 7 — Documents and History — locked

### Documents (`/claims/[id]/documents`)

- Permission `claim:view` plus ownership to view. Upload and remove require `claim:edit` plus ownership.
- Claim attachments only. Accident attachments are never listed, uploaded, or removed here.
- Closed and Settled claims are read-only for uploads and removals. Domain rejects those writes.
- Upload stores metadata on `claim.attachments` (same shape as accident attachments: fileName, fileType, sizeBytes, category, storageRef). Appends one `attachment_added` activity event. Does not rewrite decisions.
- List shows file name, category, size, uploaded by, uploaded at.
- Missing claim or unauthorized ownership → “404 — Claim not found”.

### History (`/claims/[id]/history`)

- Permission `claim:view` plus ownership. Read-only. Staff cannot edit or delete decisions or activity events.
- Shows the full append-only decision list and claim-scoped activity events, newest first, with decision id ascending as secondary sort for equal timestamps.
- Decision rows show action, fromStatus (None when null), toStatus, note, actor, action-specific fields when present, and timestamp.
- Activity rows show summary, action, actor, and timestamp.
- Empty states when either list is empty.
- Overview “View history” links here.

### Section 7 tests

Documents never show or mutate accident attachments. Upload without `claim:edit` forbidden. Upload on Closed/Settled rejected. History is read-only. Ownership Not Found hides both pages. Decisions and activity remain append-only after viewing.
