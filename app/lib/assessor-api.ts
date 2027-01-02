import { nestFetch, nestFetchBlob } from "@/app/lib/nest-fetch";

const PLATFORM_BASE = "/api/v1/platform/assessors";
const ASSESSOR_BASE = "/api/v1/assessor";
const COMPANY_BASE = "/api/v1/company/assessors";

export type ExternalAssessmentScope =
  | "ACCIDENT_INVESTIGATION"
  | "DAMAGE_VALUATION"
  | "TOTAL_LOSS_VERIFICATION"
  | "FRAUD_INVESTIGATION";

export type ExternalAssessmentStatus =
  | "INSTRUCTED"
  | "ACCEPTED"
  | "DECLINED"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "REPORT_SUBMITTED"
  | "CLARIFICATION_REQUESTED"
  | "COMPLETED"
  | "CANCELLED";

export type ExternalAttachmentCategory =
  | "INSPECTION_PHOTO"
  | "REPORT_PDF"
  | "ESTIMATE_SHEET"
  | "OTHER";

export type DamageSeverityValue =
  | "MINOR"
  | "MODERATE"
  | "SEVERE"
  | "TOTAL_LOSS";

export const EXTERNAL_ASSESSMENT_SCOPES: {
  value: ExternalAssessmentScope;
  label: string;
}[] = [
  { value: "ACCIDENT_INVESTIGATION", label: "Accident Investigation" },
  { value: "DAMAGE_VALUATION", label: "Damage Valuation" },
  { value: "TOTAL_LOSS_VERIFICATION", label: "Total Loss Verification" },
  { value: "FRAUD_INVESTIGATION", label: "Fraud Investigation" },
];

export const EXTERNAL_ASSESSMENT_STATUS_LABELS: Record<
  ExternalAssessmentStatus,
  string
> = {
  INSTRUCTED: "Instructed",
  ACCEPTED: "Accepted",
  DECLINED: "Declined",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "In Progress",
  REPORT_SUBMITTED: "Report Submitted",
  CLARIFICATION_REQUESTED: "Clarification Requested",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export function scopeLabel(scope: string): string {
  return (
    EXTERNAL_ASSESSMENT_SCOPES.find((item) => item.value === scope)?.label ??
    scope
  );
}

export function statusLabel(status: string): string {
  return (
    EXTERNAL_ASSESSMENT_STATUS_LABELS[status as ExternalAssessmentStatus] ??
    status
  );
}

export type AssessorOrganization = {
  id: string;
  firmName: string;
  licenseNumber: string;
  specializations: ExternalAssessmentScope[];
  region?: string | null;
  city?: string | null;
  contactEmail: string;
  contactPhone?: string | null;
  status?: "ACTIVE" | "SUSPENDED" | "INACTIVE";
  _count?: { users: number; assignments: number };
  createdAt?: string;
};

export type AssessorStaffMember = {
  id: string;
  employeeId: string | null;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  jobTitle: string;
  professionalQualification?: string | null;
  professionalLicenseNumber?: string | null;
  roles: string[];
  status: string;
  createdAt: string;
};

export type AssessorFirmApplicationStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "ADDITIONAL_INFO_REQUIRED"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED"
  | "EXPIRED";

export type AssessorApplicationDocType =
  | "BUSINESS_REGISTRATION"
  | "PROFESSIONAL_LICENSE"
  | "TIN_CERTIFICATE"
  | "REPRESENTATIVE_ID"
  | "QUALIFICATION_CERTIFICATE";

export type AssessorFirmApplication = {
  id: string;
  referenceNumber: string;
  status: AssessorFirmApplicationStatus;
  legalCompanyName: string;
  tradeName: string | null;
  businessRegNumber: string;
  tinNumber: string;
  businessType: string;
  yearEstablished: number;
  businessAddress: string;
  region: string;
  city: string;
  businessEmail: string;
  businessPhone: string;
  licenseNumber: string;
  issuingAuthority: string;
  licenseIssueDate: string;
  licenseExpiryDate: string;
  specializations: ExternalAssessmentScope[];
  repFullName: string;
  repPosition: string;
  repEmail: string;
  repPhone: string;
  repAuthorized: boolean;
  reviewNotes: string | null;
  rejectionReason: string | null;
  submittedAt: string | null;
  approvedOrgId: string | null;
  isLicenseExpired?: boolean;
  createdAt: string;
  documents: Array<{
    id: string;
    docType: AssessorApplicationDocType;
    fileName: string;
    mimeType: string;
    uploadedAt: string;
  }>;
};

export type ExternalAssessmentAttachment = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  category: ExternalAttachmentCategory;
  uploadedById: string;
  createdAt: string;
};

export type ExternalAssessmentRecord = {
  viewer: "ASSESSOR_FIRM" | "COMPANY";
  id: string;
  referenceNumber: string;
  insurerId: string;
  insurerName: string;
  assessorOrganizationId: string;
  assessorFirmName: string;
  assessorLicenseNumber: string;
  accidentId: string | null;
  claimId: string | null;
  scope: ExternalAssessmentScope;
  status: ExternalAssessmentStatus;
  instructionNotes: string;
  declineReason: string | null;
  cancelReason: string | null;
  snapshot: {
    accidentRef: string;
    claimRef: string | null;
    accidentDate: string;
    location: string;
    description: string;
    vehiclePlate: string | null;
    vehicleSummary: string | null;
    contactName: string | null;
    contactPhone: string | null;
  };
  assignedAssessorId: string | null;
  acceptedAt: string | null;
  reportVisible: boolean;
  report: {
    inspectionDate: string | null;
    findingsSummary: string | null;
    causeAnalysis: string | null;
    damageSeverity: DamageSeverityValue | null;
    estimatedLossAmount: number | null;
    recommendedAction: string | null;
    fraudIndicators: string | null;
    reportNumber: string | null;
    submittedAt: string | null;
  } | null;
  insurerReviewNote: string | null;
  reviewedAt: string | null;
  completedAt: string | null;
  attachments: ExternalAssessmentAttachment[];
  history: {
    id: string;
    action: string;
    fromStatus: string | null;
    toStatus: string | null;
    note: string | null;
    actorId: string;
    actorName: string;
    createdAt: string;
  }[];
  createdAt: string;
  updatedAt: string;
};

// ---------------------------------------------------------------------------
// Platform Admin APIs
// ---------------------------------------------------------------------------

export async function listPlatformAssessorFirms(): Promise<
  AssessorOrganization[]
> {
  const res = await nestFetch<{ items: AssessorOrganization[] }>(
    `${PLATFORM_BASE}/organizations`
  );
  return res.items;
}

export async function registerPlatformAssessorFirm(input: {
  firmName: string;
  licenseNumber: string;
  specializations: ExternalAssessmentScope[];
  region?: string;
  city?: string;
  contactEmail: string;
  contactPhone?: string;
  adminFirstName: string;
  adminLastName: string;
  adminEmail?: string;
  adminPhone: string;
}): Promise<{
  organization: AssessorOrganization;
  administrator: {
    id: string;
    loginId: string;
    temporaryPassword: string;
  };
}> {
  return nestFetch(`${PLATFORM_BASE}/organizations`, {
    method: "POST",
    body: JSON.stringify({
      firmName: input.firmName.trim(),
      licenseNumber: input.licenseNumber.trim(),
      specializations: input.specializations,
      ...(input.region?.trim() ? { region: input.region.trim() } : {}),
      ...(input.city?.trim() ? { city: input.city.trim() } : {}),
      contactEmail: input.contactEmail.trim(),
      ...(input.contactPhone?.trim()
        ? { contactPhone: input.contactPhone.trim() }
        : {}),
      adminFirstName: input.adminFirstName.trim(),
      adminLastName: input.adminLastName.trim(),
      ...(input.adminEmail?.trim() ? { adminEmail: input.adminEmail.trim() } : {}),
      adminPhone: input.adminPhone.trim(),
    }),
  });
}

export async function setPlatformAssessorFirmStatus(
  id: string,
  status: "ACTIVE" | "SUSPENDED" | "INACTIVE"
): Promise<AssessorOrganization> {
  return nestFetch<AssessorOrganization>(
    `${PLATFORM_BASE}/organizations/${id}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
}

export async function listPlatformAssessorApplications(
  status?: AssessorFirmApplicationStatus
): Promise<AssessorFirmApplication[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  const res = await nestFetch<{ items: AssessorFirmApplication[] }>(
    `${PLATFORM_BASE}/applications${qs}`
  );
  return res.items;
}

export async function fetchPlatformAssessorAppDocUrl(
  applicationId: string,
  docId: string
): Promise<string> {
  const blob = await nestFetchBlob(
    `${PLATFORM_BASE}/applications/${applicationId}/documents/${docId}/file`
  );
  return URL.createObjectURL(blob);
}

export async function reviewPlatformAssessorApplication(
  applicationId: string,
  input: {
    status: AssessorFirmApplicationStatus;
    reviewNotes?: string;
    rejectionReason?: string;
  }
): Promise<{
  application: AssessorFirmApplication;
  organization: AssessorOrganization | null;
  administrator: { loginId: string; temporaryPassword: string } | null;
}> {
  return nestFetch(`${PLATFORM_BASE}/applications/${applicationId}/review`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

// ---------------------------------------------------------------------------
// External Assessor Portal APIs (/api/v1/assessor/*)
// ---------------------------------------------------------------------------

export async function listFirmStaff(): Promise<AssessorStaffMember[]> {
  const res = await nestFetch<{ items: AssessorStaffMember[] }>(
    `${ASSESSOR_BASE}/staff`
  );
  return res.items;
}

export async function createFirmStaff(input: {
  firstName: string;
  lastName: string;
  email?: string;
  phone: string;
  jobTitle?: string;
  professionalQualification?: string;
  professionalLicenseNumber?: string;
  role?: "INDEPENDENT_ASSESSOR" | "ASSESSOR_ADMIN";
}): Promise<{ staff: AssessorStaffMember; temporaryPassword: string }> {
  return nestFetch(`${ASSESSOR_BASE}/staff`, {
    method: "POST",
    body: JSON.stringify({
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      ...(input.email?.trim() ? { email: input.email.trim() } : {}),
      phone: input.phone.trim(),
      ...(input.jobTitle?.trim() ? { jobTitle: input.jobTitle.trim() } : {}),
      ...(input.professionalQualification?.trim()
        ? { professionalQualification: input.professionalQualification.trim() }
        : {}),
      ...(input.professionalLicenseNumber?.trim()
        ? { professionalLicenseNumber: input.professionalLicenseNumber.trim() }
        : {}),
      ...(input.role ? { role: input.role } : {}),
    }),
  });
}

export async function setFirmStaffStatus(
  staffId: string,
  status: "ACTIVE" | "SUSPENDED" | "INACTIVE"
): Promise<AssessorStaffMember> {
  return nestFetch<AssessorStaffMember>(
    `${ASSESSOR_BASE}/staff/${staffId}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
}

export async function listFirmAssignments(params?: {
  status?: string;
  scope?: string;
  q?: string;
}): Promise<ExternalAssessmentRecord[]> {
  const qs = new URLSearchParams();
  qs.set("limit", "100");
  if (params?.status && params.status !== "ALL") qs.set("status", params.status);
  if (params?.scope && params.scope !== "ALL") qs.set("scope", params.scope);
  if (params?.q?.trim()) qs.set("q", params.q.trim());
  const res = await nestFetch<{ items: ExternalAssessmentRecord[] }>(
    `${ASSESSOR_BASE}/assignments?${qs.toString()}`
  );
  return res.items;
}

export async function getFirmAssignment(
  id: string
): Promise<ExternalAssessmentRecord> {
  return nestFetch<ExternalAssessmentRecord>(`${ASSESSOR_BASE}/assignments/${id}`);
}

export async function acceptFirmAssignment(
  id: string
): Promise<ExternalAssessmentRecord> {
  return nestFetch<ExternalAssessmentRecord>(
    `${ASSESSOR_BASE}/assignments/${id}/accept`,
    { method: "POST" }
  );
}

export async function declineFirmAssignment(
  id: string,
  reason: string
): Promise<ExternalAssessmentRecord> {
  return nestFetch<ExternalAssessmentRecord>(
    `${ASSESSOR_BASE}/assignments/${id}/decline`,
    { method: "POST", body: JSON.stringify({ reason: reason.trim() }) }
  );
}

export async function assignFirmAssessor(
  id: string,
  assessorId: string
): Promise<ExternalAssessmentRecord> {
  return nestFetch<ExternalAssessmentRecord>(
    `${ASSESSOR_BASE}/assignments/${id}/assign`,
    { method: "POST", body: JSON.stringify({ assessorId }) }
  );
}

export async function startFirmInspection(
  id: string
): Promise<ExternalAssessmentRecord> {
  return nestFetch<ExternalAssessmentRecord>(
    `${ASSESSOR_BASE}/assignments/${id}/start`,
    { method: "POST" }
  );
}

export type DeliverablePayload = {
  inspectionDate?: string;
  findingsSummary?: string;
  causeAnalysis?: string;
  damageSeverity?: DamageSeverityValue;
  estimatedLossAmount?: number;
  recommendedAction?: string;
  fraudIndicators?: string;
  reportNumber?: string;
};

export async function saveFirmDraft(
  id: string,
  payload: DeliverablePayload
): Promise<ExternalAssessmentRecord> {
  return nestFetch<ExternalAssessmentRecord>(
    `${ASSESSOR_BASE}/assignments/${id}/draft`,
    { method: "PUT", body: JSON.stringify(payload) }
  );
}

export async function submitFirmReport(
  id: string,
  payload: DeliverablePayload
): Promise<ExternalAssessmentRecord> {
  return nestFetch<ExternalAssessmentRecord>(
    `${ASSESSOR_BASE}/assignments/${id}/submit`,
    { method: "POST", body: JSON.stringify(payload) }
  );
}

export async function uploadFirmAttachment(
  id: string,
  file: File,
  category: ExternalAttachmentCategory
): Promise<ExternalAssessmentAttachment> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("category", category);
  return nestFetch<ExternalAssessmentAttachment>(
    `${ASSESSOR_BASE}/assignments/${id}/attachments`,
    { method: "POST", body: formData }
  );
}

export async function downloadFirmAttachmentBlob(
  assessmentId: string,
  attachmentId: string
): Promise<Blob> {
  return nestFetchBlob(
    `${ASSESSOR_BASE}/assignments/${assessmentId}/attachments/${attachmentId}/download`
  );
}

// ---------------------------------------------------------------------------
// Company Portal APIs (/api/v1/company/assessors/*)
// ---------------------------------------------------------------------------

export async function listCompanyActiveAssessorFirms(): Promise<
  AssessorOrganization[]
> {
  const res = await nestFetch<{ items: AssessorOrganization[] }>(
    `${COMPANY_BASE}/organizations`
  );
  return res.items;
}

export async function instructCompanyAssessor(input: {
  assessorOrganizationId: string;
  accidentId?: string;
  claimId?: string;
  scope: ExternalAssessmentScope;
  instructionNotes: string;
  inspectionContactName?: string;
  inspectionContactPhone?: string;
}): Promise<ExternalAssessmentRecord> {
  return nestFetch<ExternalAssessmentRecord>(`${COMPANY_BASE}/assignments`, {
    method: "POST",
    body: JSON.stringify({
      assessorOrganizationId: input.assessorOrganizationId,
      ...(input.accidentId ? { accidentId: input.accidentId } : {}),
      ...(input.claimId ? { claimId: input.claimId } : {}),
      scope: input.scope,
      instructionNotes: input.instructionNotes.trim(),
      ...(input.inspectionContactName?.trim()
        ? { inspectionContactName: input.inspectionContactName.trim() }
        : {}),
      ...(input.inspectionContactPhone?.trim()
        ? { inspectionContactPhone: input.inspectionContactPhone.trim() }
        : {}),
    }),
  });
}

export async function listCompanyAssessorAssignments(params?: {
  accidentId?: string;
  claimId?: string;
  status?: string;
  scope?: string;
  q?: string;
}): Promise<ExternalAssessmentRecord[]> {
  const qs = new URLSearchParams();
  qs.set("limit", "100");
  if (params?.accidentId) qs.set("accidentId", params.accidentId);
  if (params?.claimId) qs.set("claimId", params.claimId);
  if (params?.status && params.status !== "ALL") qs.set("status", params.status);
  if (params?.scope && params.scope !== "ALL") qs.set("scope", params.scope);
  if (params?.q?.trim()) qs.set("q", params.q.trim());
  const res = await nestFetch<{ items: ExternalAssessmentRecord[] }>(
    `${COMPANY_BASE}/assignments?${qs.toString()}`
  );
  return res.items;
}

export async function getCompanyAssessorAssignment(
  id: string
): Promise<ExternalAssessmentRecord> {
  return nestFetch<ExternalAssessmentRecord>(`${COMPANY_BASE}/assignments/${id}`);
}

export async function reviewCompanyAssessorAssignment(
  id: string,
  decision: "ACCEPT" | "REQUEST_CLARIFICATION",
  note?: string
): Promise<ExternalAssessmentRecord> {
  return nestFetch<ExternalAssessmentRecord>(
    `${COMPANY_BASE}/assignments/${id}/review`,
    {
      method: "POST",
      body: JSON.stringify({
        decision,
        ...(note?.trim() ? { note: note.trim() } : {}),
      }),
    }
  );
}

export async function cancelCompanyAssessorAssignment(
  id: string,
  reason: string
): Promise<ExternalAssessmentRecord> {
  return nestFetch<ExternalAssessmentRecord>(
    `${COMPANY_BASE}/assignments/${id}/cancel`,
    { method: "POST", body: JSON.stringify({ reason: reason.trim() }) }
  );
}

export async function downloadCompanyAssessorAttachmentBlob(
  assessmentId: string,
  attachmentId: string
): Promise<Blob> {
  return nestFetchBlob(
    `${COMPANY_BASE}/assignments/${assessmentId}/attachments/${attachmentId}/download`
  );
}
