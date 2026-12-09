import { isValidEmail } from "./auth-core";

export const DRAFT_EXPIRY_MS = 30 * 24 * 60 * 60 * 1000;

export const REQUIRED_DOCUMENTS = [
  { kind: "business-registration", label: "Business registration certificate" },
  { kind: "insurance-license", label: "Insurance business license" },
  { kind: "tax-certificate", label: "Tax registration certificate" },
  { kind: "authorization-letter", label: "Representative authorization letter" },
] as const;

export type InsurerDocumentKind = (typeof REQUIRED_DOCUMENTS)[number]["kind"];

export type InsurerApplicationStatus =
  | "Draft"
  | "Submitted"
  | "Withdrawn"
  | "Expired";

export interface InsurerApplicationDocument {
  kind: InsurerDocumentKind;
  fileName: string;
}

export interface InsurerApplicationDetails {
  legalName: string;
  registrationNumber: string;
  taxIdentificationNumber: string;
  officialEmail: string;
  phone: string;
  registeredAddress: string;
  representativeTitle: string;
  documents: InsurerApplicationDocument[];
}

export interface InsurerApplication extends InsurerApplicationDetails {
  id: string;
  applicantAccountId: string;
  status: InsurerApplicationStatus;
  referenceNumber: string | null;
  createdAt: string;
  updatedAt: string;
  submittedAt: string | null;
  withdrawnAt: string | null;
  expiresAt: string | null;
}

export interface InsurerApplicantGate {
  id: string;
  emailVerified: boolean;
}

export type ApplicationActionResult =
  | {
      ok: true;
      application: InsurerApplication;
      applications: InsurerApplication[];
    }
  | { ok: false; error: string; applications: InsurerApplication[] };

const OPEN_STATUSES: ReadonlySet<InsurerApplicationStatus> = new Set([
  "Draft",
  "Submitted",
]);

function failure(
  applications: InsurerApplication[],
  error: string
): ApplicationActionResult {
  return { ok: false, error, applications };
}

function blankDetails(): InsurerApplicationDetails {
  return {
    legalName: "",
    registrationNumber: "",
    taxIdentificationNumber: "",
    officialEmail: "",
    phone: "",
    registeredAddress: "",
    representativeTitle: "",
    documents: [],
  };
}

function addExpiry(now: string): string {
  return new Date(Date.parse(now) + DRAFT_EXPIRY_MS).toISOString();
}

export function expireDraftApplications(
  applications: InsurerApplication[],
  now: string
): InsurerApplication[] {
  const nowMs = Date.parse(now);
  return applications.map((application) => {
    if (application.status !== "Draft" || !application.expiresAt) return application;
    if (Date.parse(application.expiresAt) > nowMs) return application;
    return { ...application, status: "Expired", updatedAt: new Date(nowMs).toISOString() };
  });
}

function registrationKey(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function emailKey(value: string): string {
  return value.trim().toLowerCase();
}

function duplicateError(
  applications: InsurerApplication[],
  applicationId: string,
  details: InsurerApplicationDetails
): string | null {
  const registration = registrationKey(details.registrationNumber);
  const tax = registrationKey(details.taxIdentificationNumber);
  const email = emailKey(details.officialEmail);
  for (const existing of applications) {
    if (existing.id === applicationId || !OPEN_STATUSES.has(existing.status)) continue;
    if (registration && registrationKey(existing.registrationNumber) === registration) {
      return "An open application already uses this company registration number.";
    }
    if (tax && registrationKey(existing.taxIdentificationNumber) === tax) {
      return "An open application already uses this tax identification number.";
    }
    if (email && emailKey(existing.officialEmail) === email) {
      return "An open application already uses this official company email.";
    }
  }
  return null;
}

function ownedDraft(
  applications: InsurerApplication[],
  applicant: InsurerApplicantGate,
  applicationId: string
): { ok: true; application: InsurerApplication } | { ok: false; error: string } {
  const application = applications.find((entry) => entry.id === applicationId);
  if (!application || application.applicantAccountId !== applicant.id) {
    return { ok: false, error: "No insurer application was found." };
  }
  if (application.status === "Expired") {
    return { ok: false, error: "This draft has expired. Start a new application." };
  }
  if (application.status !== "Draft") {
    return { ok: false, error: "Only a draft application can be changed." };
  }
  return { ok: true, application };
}

function missingSubmitField(details: InsurerApplicationDetails): string | null {
  if (!details.legalName.trim()) return "Enter the company legal name.";
  if (!registrationKey(details.registrationNumber)) {
    return "Enter the company registration number.";
  }
  if (!registrationKey(details.taxIdentificationNumber)) {
    return "Enter the tax identification number.";
  }
  if (!isValidEmail(details.officialEmail)) return "Enter a valid official company email.";
  if (!/\d/.test(details.phone) || details.phone.trim().length < 7) {
    return "Enter the company phone number.";
  }
  if (!details.registeredAddress.trim()) return "Enter the registered company address.";
  if (!details.representativeTitle.trim()) return "Enter the representative's job title.";
  for (const required of REQUIRED_DOCUMENTS) {
    const uploaded = details.documents.find(
      (document) => document.kind === required.kind && document.fileName.trim()
    );
    if (!uploaded) return `Upload the ${required.label.toLowerCase()} before submitting.`;
  }
  return null;
}

function nextReference(applications: InsurerApplication[], now: string): string {
  const year = now.slice(0, 4);
  const prefix = `IAR-${year}-`;
  let max = 0;
  for (const application of applications) {
    if (!application.referenceNumber?.startsWith(prefix)) continue;
    const sequence = Number(application.referenceNumber.slice(prefix.length));
    if (Number.isInteger(sequence) && sequence > max) max = sequence;
  }
  return `${prefix}${String(max + 1).padStart(6, "0")}`;
}

export function createDraftApplication(input: {
  applicant: InsurerApplicantGate;
  applications: InsurerApplication[];
  now: string;
  id: string;
  initialDetails?: Partial<InsurerApplicationDetails>;
}): ApplicationActionResult {
  const applications = expireDraftApplications(input.applications, input.now);
  if (!input.applicant.emailVerified) {
    return failure(
      applications,
      "Verify the official company email before starting the insurance company application."
    );
  }
  const open = applications.some(
    (application) =>
      application.applicantAccountId === input.applicant.id &&
      OPEN_STATUSES.has(application.status)
  );
  if (open) {
    return failure(applications, "This insurance company already has an open application.");
  }
  const application: InsurerApplication = {
    ...blankDetails(),
    ...input.initialDetails,
    documents: input.initialDetails?.documents ?? [],
    id: input.id,
    applicantAccountId: input.applicant.id,
    status: "Draft",
    referenceNumber: null,
    createdAt: input.now,
    updatedAt: input.now,
    submittedAt: null,
    withdrawnAt: null,
    expiresAt: addExpiry(input.now),
  };
  return { ok: true, application, applications: [application, ...applications] };
}

export function saveDraftApplication(input: {
  applicant: InsurerApplicantGate;
  applications: InsurerApplication[];
  applicationId: string;
  details: InsurerApplicationDetails;
  now: string;
}): ApplicationActionResult {
  const applications = expireDraftApplications(input.applications, input.now);
  const owned = ownedDraft(applications, input.applicant, input.applicationId);
  if (!owned.ok) return failure(applications, owned.error);
  const duplicate = duplicateError(applications, input.applicationId, input.details);
  if (duplicate) return failure(applications, duplicate);
  const application: InsurerApplication = {
    ...owned.application,
    ...input.details,
    officialEmail: input.details.officialEmail.trim().toLowerCase(),
    updatedAt: input.now,
    expiresAt: addExpiry(input.now),
  };
  return {
    ok: true,
    application,
    applications: applications.map((entry) =>
      entry.id === application.id ? application : entry
    ),
  };
}

export function submitInsurerApplication(input: {
  applicant: InsurerApplicantGate;
  applications: InsurerApplication[];
  applicationId: string;
  now: string;
}): ApplicationActionResult {
  const applications = expireDraftApplications(input.applications, input.now);
  const owned = ownedDraft(applications, input.applicant, input.applicationId);
  if (!owned.ok) return failure(applications, owned.error);
  const missing = missingSubmitField(owned.application);
  if (missing) return failure(applications, missing);
  const duplicate = duplicateError(applications, input.applicationId, owned.application);
  if (duplicate) return failure(applications, duplicate);
  const application: InsurerApplication = {
    ...owned.application,
    status: "Submitted",
    referenceNumber: nextReference(applications, input.now),
    submittedAt: input.now,
    updatedAt: input.now,
    expiresAt: null,
  };
  return {
    ok: true,
    application,
    applications: applications.map((entry) =>
      entry.id === application.id ? application : entry
    ),
  };
}

export function withdrawInsurerApplication(input: {
  applicant: InsurerApplicantGate;
  applications: InsurerApplication[];
  applicationId: string;
  now: string;
}): ApplicationActionResult {
  const applications = expireDraftApplications(input.applications, input.now);
  const application = applications.find((entry) => entry.id === input.applicationId);
  if (!application || application.applicantAccountId !== input.applicant.id) {
    return failure(applications, "No insurer application was found.");
  }
  if (!OPEN_STATUSES.has(application.status)) {
    return failure(
      applications,
      "Only a draft or submitted application can be withdrawn."
    );
  }
  const withdrawn: InsurerApplication = {
    ...application,
    status: "Withdrawn",
    withdrawnAt: input.now,
    updatedAt: input.now,
    expiresAt: null,
  };
  return {
    ok: true,
    application: withdrawn,
    applications: applications.map((entry) =>
      entry.id === withdrawn.id ? withdrawn : entry
    ),
  };
}

export function applicationsForApplicant(
  applications: InsurerApplication[],
  applicantId: string
): InsurerApplication[] {
  return applications
    .filter((application) => application.applicantAccountId === applicantId)
    .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}
