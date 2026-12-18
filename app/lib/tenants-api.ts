import type {
  ApplicationDocument,
  ApplicationReviewEntry,
  InsurerApplication,
  InsurerApplicationStatus,
  LicenceVerificationRecord,
  PlatformOnboardingState,
} from "@/app/lib/platform-onboarding-types";
import type { SubmitApplicationInput } from "@/app/lib/platform-onboarding-core";
import { isBackendAuthConfigured, backendAuthBaseUrl } from "@/app/lib/backend-auth";
import { loadBackendTokens } from "@/app/lib/backend-session";
import type { PlatformCompanyWorkspace } from "@/app/lib/platform-workspace";

export type NestTenantError = {
  code: string;
  message: string;
  status: number;
};

const UI_STATUS: Record<string, InsurerApplicationStatus> = {
  SUBMITTED: "Submitted",
  Submitted: "Submitted",
  UNDER_REVIEW: "Under Review",
  "Under Review": "Under Review",
  MORE_INFO_REQUESTED: "Additional Documents Requested",
  "Additional Documents Requested": "Additional Documents Requested",
  APPROVED: "Approved",
  Approved: "Approved",
  REJECTED: "Rejected",
  Rejected: "Rejected",
};

function apiBase(): string {
  return backendAuthBaseUrl();
}

async function parseJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function asError(status: number, body: unknown, fallback: string): NestTenantError {
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  return {
    code: typeof record.code === "string" ? record.code : "HTTP_ERROR",
    message:
      typeof record.message === "string"
        ? record.message
        : Array.isArray(record.message)
          ? record.message.join(", ")
          : fallback,
    status,
  };
}

function authHeaders(): HeadersInit {
  const tokens = loadBackendTokens();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (tokens?.accessToken) {
    headers.Authorization = `Bearer ${tokens.accessToken}`;
  }
  return headers;
}

export function isNestTenantError(error: unknown): error is NestTenantError {
  return Boolean(
    error &&
      typeof error === "object" &&
      typeof (error as NestTenantError).message === "string" &&
      typeof (error as NestTenantError).status === "number"
  );
}

export function tenantErrorMessage(error: unknown, fallback: string): string {
  if (isNestTenantError(error)) return error.message;
  if (error instanceof Error) return error.message;
  return fallback;
}

export type NestApplication = {
  id?: string;
  uuid?: string;
  reference?: string;
  companyName?: string;
  tradeName?: string | null;
  registrationNumber?: string;
  tinNumber?: string;
  headOfficeAddress?: string;
  region?: string;
  city?: string;
  contactPersonName?: string;
  contactEmail?: string;
  contactPhone?: string;
  licenceNumber?: string;
  issuingAuthority?: string;
  authorizedClasses?: string[];
  licenceIssueDate?: string;
  licenceExpiryDate?: string;
  status?: string;
  uiStatus?: string;
  requestedDocTypes?: string[];
  lastAdminRequestNote?: string | null;
  decisionReason?: string | null;
  approvedInsurerId?: string | null;
  documents?: unknown;
  reviewHistory?: unknown;
  licenceChecks?: Array<{
    result?: string;
    method?: string;
    notes?: string;
    verifiedAt?: string;
  }>;
  submittedAt?: string;
  updatedAt?: string;
};

export type MappedApplicationBundle = {
  application: InsurerApplication;
  documents: ApplicationDocument[];
  licenceVerifications: LicenceVerificationRecord[];
  reviewHistory: ApplicationReviewEntry[];
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : {};
}

export function mapNestApplication(raw: NestApplication): MappedApplicationBundle {
  const reference = raw.reference || raw.id || "";
  const status =
    UI_STATUS[raw.uiStatus ?? ""] ??
    UI_STATUS[raw.status ?? ""] ??
    "Submitted";
  const application: InsurerApplication = {
    id: reference,
    companyName: raw.companyName ?? "",
    registrationNumber: raw.registrationNumber ?? "",
    tinNumber: raw.tinNumber ?? "",
    headOfficeAddress: raw.headOfficeAddress ?? "",
    region: raw.region ?? "",
    city: raw.city ?? "",
    contactPersonName: raw.contactPersonName ?? "",
    contactEmail: raw.contactEmail ?? "",
    contactPhone: raw.contactPhone ?? "",
    licenceNumber: raw.licenceNumber ?? "",
    issuingAuthority: raw.issuingAuthority ?? "",
    authorizedClasses: raw.authorizedClasses ?? [],
    licenceIssueDate: raw.licenceIssueDate ?? "",
    licenceExpiryDate: raw.licenceExpiryDate ?? "",
    status,
    requestedDocTypes: (raw.requestedDocTypes ?? []) as InsurerApplication["requestedDocTypes"],
    lastAdminRequestNote: raw.lastAdminRequestNote ?? undefined,
    decisionReason: raw.decisionReason ?? undefined,
    approvedInsurerId: raw.approvedInsurerId ?? undefined,
    submittedAt: raw.submittedAt ?? new Date().toISOString(),
    updatedAt: raw.updatedAt ?? new Date().toISOString(),
  };

  const rawDocs = Array.isArray(raw.documents) ? raw.documents : [];
  const documents: ApplicationDocument[] = rawDocs.map((item, index) => {
    const doc = asRecord(item);
    return {
      id: String(doc.id ?? `${reference}-doc-${index}`),
      applicationId: reference,
      docType: (doc.docType as ApplicationDocument["docType"]) ?? "Additional Document",
      version: typeof doc.version === "number" ? doc.version : 1,
      fileName: String(doc.fileName ?? "document"),
      mimeType: String(doc.mimeType ?? "application/pdf"),
      sizeBytes: typeof doc.sizeBytes === "number" ? doc.sizeBytes : 0,
      sha256: String(doc.sha256 ?? ""),
      uploadedByRole: "Applicant",
      uploadedAt: String(doc.uploadedAt ?? application.submittedAt),
      verificationStatus: "Pending Review",
    };
  });

  const rawHistory = Array.isArray(raw.reviewHistory) ? raw.reviewHistory : [];
  const reviewHistory: ApplicationReviewEntry[] = rawHistory.map((item, index) => {
    const entry = asRecord(item);
    return {
      id: String(entry.id ?? `${reference}-hist-${index}`),
      applicationId: reference,
      action: (entry.action as ApplicationReviewEntry["action"]) ?? "Submitted",
      note: String(entry.note ?? ""),
      requestedDocTypes: Array.isArray(entry.requestedDocTypes)
        ? (entry.requestedDocTypes as ApplicationReviewEntry["requestedDocTypes"])
        : undefined,
      actorId: String(entry.actorId ?? "system"),
      actorName: String(entry.actorName ?? "Platform"),
      occurredAt: String(entry.occurredAt ?? application.updatedAt),
    };
  });

  const licenceVerifications: LicenceVerificationRecord[] = (raw.licenceChecks ?? []).map(
    (check, index) => {
      const resultMap: Record<string, LicenceVerificationRecord["result"]> = {
        VERIFIED: "Verified",
        Verified: "Verified",
        INVALID: "Invalid / Mismatch",
        "Invalid / Mismatch": "Invalid / Mismatch",
        EXPIRED: "Expired",
        Expired: "Expired",
        INCONCLUSIVE: "Inconclusive",
        Inconclusive: "Inconclusive",
      };
      return {
        id: `${reference}-lic-${index}`,
        applicationId: reference,
        verificationMode: "Manual Document Review",
        verificationMethod:
          (check.method as LicenceVerificationRecord["verificationMethod"]) ??
          "Manual Document Inspection",
        verificationDate: (check.verifiedAt ?? "").slice(0, 10),
        result: resultMap[check.result ?? ""] ?? "Inconclusive",
        notes: check.notes ?? "",
        verifiedByAccountId: "platform",
        verifiedByName: "Platform administrator",
        verifiedAt: check.verifiedAt ?? application.updatedAt,
      };
    }
  );

  return { application, documents, licenceVerifications, reviewHistory };
}

export function mergeApplicationBundles(
  previous: PlatformOnboardingState,
  bundles: MappedApplicationBundle[]
): PlatformOnboardingState {
  return {
    ...previous,
    applications: bundles.map((bundle) => bundle.application),
    documents: bundles.flatMap((bundle) => bundle.documents),
    licenceVerifications: bundles.flatMap((bundle) => bundle.licenceVerifications),
    reviewHistory: bundles.flatMap((bundle) => bundle.reviewHistory),
  };
}

async function request<T>(
  path: string,
  init: RequestInit,
  fallback: string
): Promise<T> {
  if (!isBackendAuthConfigured()) {
    throw { code: "CONFIG", message: "Backend API URL is not configured.", status: 0 } satisfies NestTenantError;
  }
  const response = await fetch(`${apiBase()}${path}`, {
    ...init,
    cache: "no-store",
  });
  const body = await parseJson(response);
  if (!response.ok) {
    throw asError(response.status, body, fallback);
  }
  return body as T;
}

export const PENDING_APPLICATION_REFERENCE_KEY =
  "accisure.pendingApplicationReference";

export async function nestRegisterCompany(input: {
  companyLegalName: string;
  contactEmail: string;
  contactPhone: string;
  contactPersonName: string;
  contactPosition?: string;
}): Promise<MappedApplicationBundle> {
  const raw = await request<NestApplication>(
    "/api/v1/applications/register",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
    "Unable to register the insurance company."
  );
  return mapNestApplication(raw);
}

export async function nestConfirmApplicationOtp(
  email: string,
  otpCode: string
): Promise<{ ok: true; reference: string | null }> {
  return request<{ ok: true; reference: string | null }>(
    "/api/v1/applications/verify-otp",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, otpCode }),
    },
    "Unable to verify the email code."
  );
}

export async function nestResendApplicationOtp(
  email: string
): Promise<{ ok: true }> {
  return request<{ ok: true }>(
    "/api/v1/applications/resend-otp",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    },
    "Unable to resend the email code."
  );
}

export async function nestSubmitApplication(
  input: SubmitApplicationInput
): Promise<MappedApplicationBundle> {
  const raw = await request<NestApplication>(
    "/api/v1/applications",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        companyLegalName: input.companyName,
        registrationNumber: input.registrationNumber,
        tinNumber: input.tinNumber,
        licenceNumber: input.licenceNumber,
        issuingAuthority: input.issuingAuthority,
        licenceIssueDate: input.licenceIssueDate,
        licenceExpiryDate: input.licenceExpiryDate,
        authorizedClasses: input.authorizedClasses,
        region: input.region,
        city: input.city,
        headOfficeAddress: input.headOfficeAddress,
        contactPersonName: input.contactPersonName,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone,
        documents: input.documents.map((doc) => ({
          docType: doc.docType,
          fileName: doc.fileName,
          mimeType: doc.mimeType,
          sizeBytes: doc.sizeBytes || 1,
        })),
      }),
    },
    "Unable to submit insurer application."
  );
  return mapNestApplication(raw);
}

export async function nestApplicationStatus(
  reference: string,
  email: string
): Promise<MappedApplicationBundle> {
  const params = new URLSearchParams({ reference, email });
  const raw = await request<NestApplication>(
    `/api/v1/applications/status?${params.toString()}`,
    { method: "GET" },
    "No application matches that reference and official email."
  );
  return mapNestApplication(raw);
}

export async function nestUploadAdditionalDocuments(
  reference: string,
  email: string,
  docs: SubmitApplicationInput["documents"],
  note: string
): Promise<MappedApplicationBundle> {
  const raw = await request<NestApplication>(
    `/api/v1/applications/${encodeURIComponent(reference)}/documents`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        note,
        documents: docs.map((doc) => ({
          docType: doc.docType,
          fileName: doc.fileName,
          mimeType: doc.mimeType,
          sizeBytes: doc.sizeBytes || 1,
        })),
      }),
    },
    "Unable to upload follow-up documents."
  );
  return mapNestApplication(raw);
}

export async function nestListApplications(status?: string): Promise<MappedApplicationBundle[]> {
  const query = status && status !== "All" ? `?status=${encodeURIComponent(status)}` : "";
  const raw = await request<NestApplication[]>(
    `/api/v1/platform/applications${query}`,
    { method: "GET", headers: authHeaders() },
    "Unable to load applications."
  );
  return (Array.isArray(raw) ? raw : []).map(mapNestApplication);
}

export async function nestGetApplication(id: string): Promise<MappedApplicationBundle> {
  const raw = await request<NestApplication>(
    `/api/v1/platform/applications/${encodeURIComponent(id)}`,
    { method: "GET", headers: authHeaders() },
    "Application not found."
  );
  return mapNestApplication(raw);
}

export async function nestStartReview(id: string): Promise<MappedApplicationBundle> {
  const raw = await request<NestApplication>(
    `/api/v1/platform/applications/${encodeURIComponent(id)}/start-review`,
    { method: "POST", headers: authHeaders(), body: "{}" },
    "Unable to start review."
  );
  return mapNestApplication(raw);
}

export async function nestRequestMoreInfo(
  id: string,
  note: string,
  requestedDocTypes: string[]
): Promise<MappedApplicationBundle> {
  const raw = await request<NestApplication>(
    `/api/v1/platform/applications/${encodeURIComponent(id)}/request-info`,
    {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ note, requestedDocTypes }),
    },
    "Unable to request additional documents."
  );
  return mapNestApplication(raw);
}

export async function nestRecordLicenceCheck(
  id: string,
  input: { method: string; result: string; notes: string }
): Promise<MappedApplicationBundle> {
  const raw = await request<NestApplication>(
    `/api/v1/platform/applications/${encodeURIComponent(id)}/licence-check`,
    {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify(input),
    },
    "Unable to record licence verification."
  );
  return mapNestApplication(raw);
}

export async function nestDecideApplication(
  id: string,
  decision: "Approved" | "Rejected",
  reason: string
): Promise<{ application?: MappedApplicationBundle; companyId?: string; reference?: string }> {
  const path = decision === "Approved" ? "approve" : "reject";
  const raw = await request<NestApplication & { companyId?: string }>(
    `/api/v1/platform/applications/${encodeURIComponent(id)}/${path}`,
    {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ reason }),
    },
    `Unable to ${decision.toLowerCase()} application.`
  );
  if (decision === "Approved") {
    return { companyId: raw.companyId, reference: raw.reference ?? id };
  }
  return { application: mapNestApplication(raw) };
}

export type NestCompany = {
  id: string;
  name: string;
  registrationNumber?: string;
  status: string;
  contactEmail?: string;
  contactPersonName?: string | null;
  applicationReference?: string | null;
  subscriptionStatus?: string;
  planCode?: string;
  administratorStatus?: string;
  createdAt: string;
  suspendedAt?: string | null;
};

export function mapNestCompany(row: NestCompany): PlatformCompanyWorkspace {
  const suspended = row.status === "SUSPENDED" || row.status === "Suspended";
  const adminStatus =
    row.administratorStatus === "Active"
      ? "Active"
      : row.administratorStatus === "Invitation Pending"
        ? "Invitation Pending"
        : "Not Invited";
  const subscription =
    row.subscriptionStatus === "TRIALING" || row.subscriptionStatus === "Trial"
      ? "Trial"
      : row.subscriptionStatus === "PAST_DUE"
        ? "Past Due"
        : "Current";
  return {
    id: row.id,
    name: row.name,
    status: suspended ? "Suspended" : "Active",
    health: suspended
      ? "Suspended"
      : adminStatus === "Active"
        ? "Active"
        : adminStatus === "Invitation Pending"
          ? "Invitation Pending"
          : "Activation Incomplete",
    subscriptionStatus: subscription,
    administratorStatus: adminStatus,
    administratorName: row.contactPersonName ?? "Company Administrator",
    branches: ["Head office"],
    branchCount: 1,
    employeeCount: 0,
    plan: row.planCode === "starter" ? "Starter" : "Professional",
    renewalDate: "",
    billingHistory: [],
    createdAt: row.createdAt,
    activatedAt: suspended ? undefined : row.createdAt,
    updatedAt: row.createdAt,
    applicationId: row.applicationReference ?? undefined,
    compliance: {
      licenseVerification: "Verified",
      documentReview: "In Review",
      regulatoryStatus: "Not Started",
    },
  };
}

export async function nestListCompanies(): Promise<PlatformCompanyWorkspace[]> {
  const raw = await request<NestCompany[]>(
    "/api/v1/platform/companies",
    { method: "GET", headers: authHeaders() },
    "Unable to load companies."
  );
  return (Array.isArray(raw) ? raw : []).map(mapNestCompany);
}

export async function nestSetCompanyStatus(
  companyId: string,
  status: "ACTIVE" | "SUSPENDED"
): Promise<void> {
  await request(
    `/api/v1/platform/companies/${encodeURIComponent(companyId)}/status`,
    {
      method: "PATCH",
      headers: authHeaders(),
      body: JSON.stringify({ status }),
    },
    "Unable to update company status."
  );
}

export async function nestActivateAccount(input: {
  inviteToken: string;
  otpCode: string;
  password: string;
}): Promise<{ ok: true }> {
  return request(
    "/api/v1/auth/activate",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
    "Unable to activate invitation."
  );
}
