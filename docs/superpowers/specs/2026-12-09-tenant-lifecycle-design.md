# Tenant lifecycle

**Date:** 2026-12-09
**Status:** Confirmed for implementation. Branch status is `Active` or `Inactive`.
**Stack:** Frontend only (`accisure-frontend`)
**Module:** Tenant lifecycle, separate from an insurance company's operational workspace

## Purpose

An insurance company applies to join AcciSure. A Platform Administrator reviews that application. Approval creates the company and its workspace, then issues one activation link. The contact person sets a password and becomes the Company Administrator. The company then works in its own portal. The Platform Administrator can suspend and reactivate the company without deleting its policies or history.

The sign-in layout at `/login` stays. Its company-registration link is renamed **Apply to Join AcciSure**. The Platform Administrator has a separate sign-in page. Application status and account activation are their own public pages.

## Public application

`/register/insurer` is the only new-application form. The heading is **Apply to Join AcciSure**. The submit button is **Submit application**. The page does not collect a password, does not call `registerInsurerApplicant`, and does not send the person to OTP or to a company workspace.

`/insurer-apply` redirects to `/register/insurer`. `/login` and the home page point **Apply to Join AcciSure** at `/register/insurer`.

The form has five sections. The terms checkbox stays and reads that the person is authorized to apply for this company to join AcciSure and agrees to the Terms and Privacy Policy.

**Company details**

| Field | Rule |
| --- | --- |
| Company legal name | Required. Stored as `companyName`. |
| Trade name | Optional. |
| Insurance licence number | Required. Stored as `licenceNumber`. |
| Registration number | Required. Stored as `registrationNumber`. |
| Tax identification number | Required. Stored as `tinNumber`. |
| Company website | Optional. |
| Year established | Required four-digit year, from 1800 through the current calendar year. |
| Licence issue date | Required. |
| Licence expiry date | Required, on or after the issue date. |
| Issuing authority | Required. The field starts as National Bank of Ethiopia (NBE). |
| Authorized motor classes | At least one of Third-Party Motor, Comprehensive Motor, or Commercial Fleet. |

**Registered address**

| Field | Rule |
| --- | --- |
| Country | Required. The field starts as Ethiopia. |
| Region | Required. Stored as `region`. |
| City | Required. |
| Physical address | Required. Stored as `headOfficeAddress`. |

**Documents**

Each required document uses the existing file-upload control. A new submission is rejected until all four are attached:

| Upload label | Stored `docType` |
| --- | --- |
| Insurance licence certificate | `Insurance Licence` |
| Business registration certificate | `Company Registration` |
| Tax registration certificate | `Tax Registration Certificate` |
| Authorized representative ID | `Authorized Representative ID` |

`Insurance Authorization` remains a document type for applications that already have it. New submissions do not require it.

**Contact person**

This person becomes the Company Administrator after approval.

| Field | Rule |
| --- | --- |
| Full name | Required. Stored as `contactPersonName`. |
| Position | Required. |
| Official email | Required. Stored as `contactEmail`. This is the company email used for status lookup and for the activation invitation. |
| Phone | Required Ethiopian number in +251 format. Stored as `contactPhone`. |

**Submitted confirmation**

A successful submit stays on `/register/insurer` and replaces the form with:

- Heading: Application submitted successfully
- Application status: Pending Review
- Reference number: the new application id, in the existing `APP-ETH-2026-NNN` form
- A link to `/application-status`

The stored status is `Submitted`. The confirmation labels that status Pending Review. No account exists yet.

`submitInsurerApplication` stores `tradeName`, `website`, `yearEstablished`, `country`, and `representativePosition` on the application record with the fields the table already names. It requires the four documents above, and it still rejects a duplicate open application for the same registration number.

## Platform review

Review stays at `/admin/insurer-applications`. The reviewer reads the company information, verifies the four documents, records a manual licence check, requests more documents, approves, or rejects. Approval still requires a licence verification whose result is `Verified` and a written reason. Approval still creates `approvedInsurerId` and one invitation to the contact person.

The first invitation role is `Company Administrator`. Approval creates the company record, the workspace id, and that invitation. The Company Administrator account is created when the contact person activates the link. The review screen does not offer another role for that first account. Later staff invitations can still choose an insurer workspace role. An invitation already issued to `Insurance Officer` still activates that role.

Invitation records use `Pending`, `Accepted`, `Expired`, and `Revoked`. `Resent` stays an open invitation and can still be accepted until it expires. After acceptance, the status page hides the activation link.

The invitation is the activation message for this frontend. There is no mail server and no temporary password.

## Application status

`/application-status` is the status page. `/insurer-apply/status` redirects to it. Lookup fields start empty. The page asks for the reference number and the official company email. Both must match. An unknown reference and a wrong email return the same message: `No application matches that reference and official email.`

`APP-ETH-...` matches a platform application on `id` plus `contactEmail`. `IAR-...` matches an existing applicant-workspace record on `referenceNumber` plus `officialEmail`. An `IAR-...` match shows that record's own status and does not create a platform application. New applications are platform applications only.

A platform match shows the company name, reference, current status, and the latest review note when one exists.

| Status | What the page tells the company |
| --- | --- |
| Submitted | Pending Review. |
| Under Review | A Platform Administrator is reviewing the company and its licence. |
| Additional Documents Requested | The request note is shown, and the company can upload the requested documents. Upload uses the existing additional-document action and returns the application to Under Review. |
| Approved | Approval is recorded. Workspace creation and the activation link follow the invitation rules below. |
| Rejected | The written decision reason is shown. |

When the application is approved, the page selects one invitation. It considers invitations whose `applicationId` is the application id, and if none exist, invitations whose `insurerId` is `approvedInsurerId`. From those, it takes the latest by `createdAt` whose status is `Pending` or `Resent` and whose `expiresAt` is still in the future. That invitation supplies one activation link, `/activate-account?token=...`. The page shows the link and does not show the raw token as a separate value.

If no open invitation qualifies and an invitation for that application is `Accepted`, the page says activation is complete and links to `/login`. If the only invitations are expired or revoked, the page says the activation link is no longer valid and tells the company to contact a Platform Administrator.

## Account activation

`/activate-account` is the activation page. `/invite/accept` redirects to `/activate-account` and keeps the `token` query.

When the URL contains `token`, the page opens on that invitation. It shows the company name, the invited role, the official email, and the expiry. It asks for first name, last name, phone, and a password of at least 8 characters confirmed twice. It does not lead with a token field.

**Have an activation code?** reveals the token field when the page was opened without `token`.

Pending and resent invitations can be accepted. Accepted, revoked, and expired invitations explain that state and point to `/login` or to a Platform Administrator for a new link.

Acceptance creates the account through `acceptInvitedAccount` and then marks the invitation accepted. The account role is the invitation role, and `insurerId` is the company id. Success for a Company Administrator says that account is active, and the continue button goes to `/login`.

## Separate sign-in pages

`/login` is only the insurance company portal. `LoginForm` loses the `entry` prop. The page keeps its current heading, company-email field, and vehicle-owner note. The registration section label and link text are **Apply to Join AcciSure**, and the link target stays `/register/insurer`.

Company sign-in calls `logout()` and shows an error only when `result.ok && result.redirectTo === "/platform"`. A pending OTP or TOTP result is not a completed platform sign-in. The error links to `/platform/login`.

`/platform/login` is a separate form component. `app/platform/login/page.tsx` does not import `LoginForm` and does not pass an `entry` prop. The page does not render company registration or vehicle-owner copy. Its heading is `Platform Administrator`. Its description states that this entry manages insurance companies and does not open a company workspace. It collects email and password and keeps the existing lockout and suspended-account behavior.

Platform sign-in calls `logout()` and points to `/login` only when `result.ok && result.redirectTo !== "/platform"`. A result that is still an OTP or TOTP challenge follows that challenge. The public header and footer link to `/login` and do not link to `/platform/login`. The platform login layout stays `noindex`.

## Company suspension checks

`canAccessProtectedApp` stays a pure function in `auth-core.ts`. It gains an optional argument:

`canAccessProtectedApp(account, options?: { companySuspended?: boolean })`

The function does not read React context or localStorage. When `options.companySuspended` is true, it returns `ok: false`, `redirectTo: "/login?state=company-suspended"`, and the company-suspension error below. An account with `status: "Suspended"` still uses the individual-account result and `/login?state=suspended`. Company suspension is checked first when both could apply.

Callers pass the flag:

- `RoleGuard` reads tenant companies from `PlatformOnboardingContext`. A company is suspended when its id equals `currentUser.insurerId` and its status is `Suspended`.
- `AuthContext` login, OTP, and password-recovery actions read `accisure.platformOnboarding.v1` and pass the same flag. They do not import `PlatformOnboardingContext` into `auth-core.ts`.

When the flag is true, `RoleGuard` calls `logout()` and `router.replace("/login?state=company-suspended")` in that same branch. It does not also schedule a replace to plain `/login`. The login page is outside `RoleGuard`, so the query remains. `/login` shows the company message for `state=company-suspended` and the existing individual-account message for `state=suspended`.

The company message is `This insurance company is suspended. Company users cannot sign in until a Platform Administrator reactivates it.`

## Company Administrator

`Company Administrator` is the insurer workspace role for the person who activates the first invitation. It is the only role that leads the company.

Its permissions are the Insurance Officer permissions plus `company-user:manage`, `company-settings:manage`, `company-branch:manage`, `company-product:manage`, and `company-audit:view`. It does not receive `user:manage` or `role:manage`.

Responsibilities:

| Responsibility | Where it happens |
| --- | --- |
| Create employees and assign company roles | `/company/users` |
| Manage products | `/company/products` |
| Manage policies | The existing policy screens, including the branch that issues a policy |
| Manage claims | The existing claim screens |
| Manage company settings | `/company/settings` |
| Manage branches | `/company/branches` |
| Read the company audit log | `/company/audit-log` |

Home after sign-in is `/dashboard`. Premium-rule editing, garage administration, and damage assessment stay with the roles that already have those permissions. Damage Assessor remains the in-company surveyor role. This work does not add an External Surveyor role or a contracting workflow.

`AuthContext` adds `createCompanyEmployee` and `updateCompanyEmployeeAccess`. Both require `company-user:manage` on the signed-in account. They do not use `createAccountByAdmin` or the platform path in `updateAccountAccess`. A created or updated employee keeps the signed-in account's `insurerId`. The actions reject a different company id.

Assignable roles on `/company/users` are:

- Company Administrator
- Insurance Officer
- Underwriter
- Damage Assessor
- Fraud Investigator
- Settlement Approver
- Garage Manager
- Payment Administrator
- Recovery Officer
- Tender Officer
- Customer Service
- Auditor
- Management

A Company Administrator cannot assign any role outside the list above. That includes `Platform Administrator`, `System Administrator`, `Traffic Police`, `Insurer Applicant`, and `Vehicle Owner`. There is no Platform Staff role and no External Surveyor role in this work, so neither can be assigned. The page lists and edits only accounts whose `insurerId` equals the signed-in company. Employees of another company are not shown and cannot be changed. A second Company Administrator for the same company is allowed. An employee may be assigned to one branch of the same company.

`/company/users` is guarded by `company-user:manage`. `Company Administrator` is included in the role lists on `/admin/users` and `/admin/invitations` so a Platform Administrator can still issue a later company invitation. Those two pages stay platform pages.

Platform Administrator remains the only role that can provision accounts across companies and grant platform access.

## Navigation

Platform portal items in `app/api/dashboard/route.ts`:

| Label | href | Permission |
| --- | --- | --- |
| Companies | `/admin/insurers` | `user:manage` |
| Applications | `/admin/insurer-applications` | `user:manage` |
| Employees | `/admin/company-users` | `user:manage` |
| Subscriptions | `/admin/subscriptions` | `user:manage` |
| Audit Logs | `/admin/audit` | `user:manage` |
| Reports | `/admin/reports` | `user:manage` |

`/admin/company-users` is a read-only list of accounts that have an `insurerId`, showing name, company, role, and account status. It does not create employees or change roles. Company role changes stay on `/company/users`.

Company portal items:

| Label | href | Permission |
| --- | --- | --- |
| Employees | `/company/users` | `company-user:manage` |
| Products | `/company/products` | `company-product:manage` |
| Branches | `/company/branches` | `company-branch:manage` |
| Settings | `/company/settings` | `company-settings:manage` |
| Audit Log | `/company/audit-log` | `company-audit:view` |

On `/platform`, the Insurance companies card links to `/admin/insurers`. Its detail says the Platform Administrator reviews approved companies and can suspend or reactivate a company workspace.

## Products, branches, and settings

Products, branches, company settings, and subscriptions are stored in platform onboarding state, keyed by company id. `productId` and `issuingBranchId` on a policy, and `branchId` on an employee account, store only the id. Hydration fills missing product, branch, settings, and subscription lists without discarding existing applications or companies. A company that has no settings yet receives the defaults below. A company that has no subscription yet receives the Standard subscription.

A product belongs to one company:

| Field | Rule |
| --- | --- |
| `id` | Generated. |
| `companyId` | The signed-in company. |
| `name` | Required. |
| `productType` | `Comprehensive` or `Third-party`. |
| `status` | `Active` at creation. The Company Administrator can set `Retired`. |

`/company/products` lists and creates products for the signed-in company. A policy may store `productId`. Existing policies without a product stay valid. Retired products cannot be selected for a new policy.

A branch belongs to one company:

| Field | Rule |
| --- | --- |
| `id` | Generated. |
| `companyId` | The signed-in company. |
| `name` | Required. |
| `code` | Required, unique within the company. |
| `address` | Required. |
| `status` | `Active` at creation. Marking a branch inactive sets `Inactive` and does not delete the branch. |

`/company/branches` creates, edits, and marks branches inactive. An employee stores an optional `branchId` for a branch of the same company. A policy stores an optional `issuingBranchId`. The policy form offers `Active` branches of the company. An `Inactive` branch cannot be selected for a new policy. Existing policies, employees, and claims keep the branch they were already linked to.

`/company/settings` has three sections and is limited to the signed-in company.

Company information shows the legal name, licence number, and registration number from the approved application as read-only. The Company Administrator can edit the trade name, contact email, contact phone, and logo file name. The logo uses the existing file-upload control and stores the file name only. The section links to `/company/branches`.

Security stores a password minimum length, default 8, and a flag for whether a number is required, default off. It also stores whether MFA is optional or required for company staff. Required MFA uses the existing TOTP enrollment. New employee passwords and activation passwords for that company follow the stored policy.

Notifications stores three preferences: email notifications, claim alerts, and policy alerts. Saving them records the choice. This frontend does not send email.

## Audit, subscriptions, and reports

`/company/audit-log` shows events for the signed-in company. It includes employee created, employee role changed, product created, branch created, branch marked inactive, settings updated, policy activated, claim approved, and settlement processed. Events from another company are omitted. The page records the actor, time, and a short summary.

`/admin/audit` shows platform lifecycle events only: application submitted, review started, documents requested, approved, rejected, invitation created, invitation accepted, company suspended, company reactivated, and subscription updated. It does not list policyholders, policies, or claims.

Approval also creates one subscription for the new company: plan name `Standard`, status `Active`, and a renewal date one year after approval. `/admin/subscriptions` lists those records. A Platform Administrator can set the status to `Active`, `Past due`, or `Cancelled` and can change the renewal date. `Past due` does not suspend the company by itself. Suspension with the reason `Subscription issue` remains a separate action. The page does not collect payment.

`/admin/reports` shows counts of companies by status, applications by status, and open invitations. It does not open a company's policyholders, claims, or payments.

## Dashboard quick actions

When the signed-in user has `company-user:manage`, `/dashboard` shows four cards:

| Card | Opens |
| --- | --- |
| Create Product | `/company/products` |
| Register Employee | `/company/users` |
| Review Claims | `/claims` |
| Issue Policy | `/policies` |

A card is shown only when the user also has the permission for its destination. The cards are actions, not a second navigation.

## Company record and stored data

Approval creates a tenant company in platform onboarding state. `PlatformOnboardingState` includes `companies`.

| Field | Rule |
| --- | --- |
| `id` | The application's `approvedInsurerId`. |
| `name` | The application's company name. |
| `applicationId` | The approved application id. |
| `status` | `Active` at creation. |
| `suspensionReason` | Empty while Active. |
| `suspensionNote` | Empty while Active. |
| `suspendedAt`, `suspendedByAccountId` | Empty while Active. |
| `reactivatedAt` | Empty until a later reactivation. |

`InsuranceCompany` in insurance operations stays `{ id, name }`. `syncInsuranceCompanies` continues to add or rename that directory entry. Company status lives only on the tenant company. Policies, claims, customers, and history stay on the insurance-operations records they already use.

Hydration of `accisure.platformOnboarding.v1` keeps version 1. When `companies` is missing, hydration adds it without discarding applications, documents, verifications, review history, or invitations. It adds an `Active` company for every approved application that has `approvedInsurerId`, and it does not overwrite a company that is already `Suspended`.

The seed includes:

- `insurer-ethiosafe-demo`, EthioSafe Comprehensive S.C., application `APP-ETH-2026-003`, status `Active`
- `insurer-demo-001`, Harbor Mutual, status `Active`, for the seeded demo staff company

`/admin/insurers` lists tenant companies for an actor with `user:manage`. Each row shows the company name, id, and status. The page opens one company and offers Suspend and Reactivate.

Suspension requires one reason:

- Subscription issue
- Regulatory issue
- Security issue
- Administrative decision

An optional note can be stored with the reason. The company status becomes `Suspended`. The action records the actor and time. It does not change account statuses, delete policies, or hide historical records from storage.

A company user is an account whose `insurerId` equals that company id. While the company is `Suspended`, sign-in, OTP, and password recovery fail for that user, and an existing session loses protected access as specified above. Platform Administrator accounts have no company `insurerId` and can still sign in. Suspension does not give the Platform Administrator access to the company's policyholders, claims, or payments.

Reactivation sets the company back to `Active`, records `reactivatedAt`, and clears the suspension reason, note, actor, and suspended time. Company users can sign in again. Their stored work is unchanged.

Suspend and reactivate require `user:manage`. A Company Administrator cannot suspend the company.

## Pages in this work

| Page | Route | This work |
| --- | --- | --- |
| Insurance company login | `/login` | Keep the layout. Rename the application link. |
| Apply to Join AcciSure | `/register/insurer` | Replace instant registration with the application form and submitted confirmation. |
| Application status | `/application-status` | New. |
| Activate invitation | `/activate-account` | Move the current acceptance form here. |
| Platform login | `/platform/login` | Separate form. |
| Platform home | `/platform` | Link approved companies to `/admin/insurers`. |
| Company applications | `/admin/insurer-applications` | Keep. First invitation role becomes Company Administrator. |
| Companies | `/admin/insurers` | New. Suspend and reactivate. |
| Platform employees | `/admin/company-users` | Read-only list across companies. |
| Subscriptions | `/admin/subscriptions` | Plan status only. No payment capture. |
| Platform audit | `/admin/audit` | Lifecycle events only. |
| Platform reports | `/admin/reports` | Counts only. |
| Employees | `/company/users` | Create and assign company roles. |
| Products | `/company/products` | Company products. |
| Branches | `/company/branches` | Create, edit, and mark inactive. |
| Settings | `/company/settings` | Company information, security, and notification preferences. |
| Company audit log | `/company/audit-log` | Company-scoped events. |
| Company dashboard | `/dashboard` | Add the four quick actions for a Company Administrator. |

Home, About, Contact, and Forgot Password stay as they are. Existing policy, claim, customer, vehicle, and repair screens stay in place and gain the optional product and branch fields.

## Tests

- `/register/insurer` renders **Apply to Join AcciSure**, requires the four documents, and does not render a password field.
- A valid submit creates a `Submitted` platform application and does not create a user account.
- `/login` renders the company heading and **Apply to Join AcciSure**, and it does not render the Platform Administrator heading.
- `/platform/login` renders its own form. A completed sign-in with `result.ok && result.redirectTo !== "/platform"` is signed out. An OTP or TOTP challenge is not signed out as a foreign portal.
- Company sign-in signs out only when `result.ok && result.redirectTo === "/platform"`.
- Status lookup matches `APP-ETH-...` plus official email, matches `IAR-...` plus official email, and returns one message for both kinds of miss.
- An approved application with a later expired invitation and a newer pending invitation shows the newer activation link.
- An approved application whose invitation is accepted shows the company sign-in link and hides the activation link.
- Approval creates an `Active` tenant company and an invitation whose role is `Company Administrator`.
- Hydration of a version 1 store without `companies` adds `Active` records for approved applications and for `insurer-demo-001`.
- Accepting the invitation creates an account with that role and the company `insurerId`.
- `createCompanyEmployee` creates an employee in the same company and rejects `Traffic Police` and `Platform Administrator`. `updateCompanyEmployeeAccess` rejects an account from another company.
- A Company Administrator can create a product, create a branch, mark that branch `Inactive`, and save settings for the signed-in company only. Marking a branch inactive does not delete it.
- A new policy can select an `Active` branch and an active product, and cannot select an `Inactive` branch or a retired product. Policies, employees, and claims already linked to that branch keep the link.
- `/company/audit-log` includes an employee-created event and omits another company's events.
- `/admin/subscriptions` can mark a subscription `Past due` without suspending the company.
- `/dashboard` shows the four quick actions for a Company Administrator and hides Register Employee when `company-user:manage` is absent.
- `canAccessProtectedApp(account, { companySuspended: true })` returns the company-suspended redirect while the account status stays `Active`.
- `/login?state=company-suspended` shows the company message, and `/login?state=suspended` shows the individual-account message.
- Reactivation clears the suspension fields and allows the same company user to sign in.

## Out of scope

- A visual redesign of the `/login` form
- Temporary passwords, an outbound mail service, and payment capture
- An External Surveyor role or a contracting workflow
- A Platform Staff role
- Opening a company's claims or payments from the Platform Administrator account
- The underwriter Pending-policy queue
- Changing the `APP-ETH-2026-NNN` reference format
