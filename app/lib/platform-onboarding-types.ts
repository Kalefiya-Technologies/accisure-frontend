import type { UserRole } from "./auth-types";

export type InsurerApplicationStatus =
  | "Submitted"
  | "Under Review"
  | "Additional Documents Requested"
  | "Approved"
  | "Rejected";

export type ApplicationDocumentType =
  | "Company Registration"
  | "Tax Registration Certificate"
  | "Insurance Authorization"
  | "Insurance Licence"
  | "Authorized Representative ID"
  | "Additional Document";

export const REQUIRED_APPLICATION_DOCUMENTS: ReadonlyArray<{
  docType: Exclude<ApplicationDocumentType, "Additional Document" | "Authorized Representative ID">;
  label: string;
}> = [
  { docType: "Company Registration", label: "Commercial registration certificate" },
  { docType: "Tax Registration Certificate", label: "TIN certificate" },
  { docType: "Insurance Licence", label: "NBE insurance business licence" },
  {
    docType: "Insurance Authorization",
    label: "Authorization evidence for the representative",
  },
];

export function applicationDocumentLabel(docType: string): string {
  const required = REQUIRED_APPLICATION_DOCUMENTS.find((item) => item.docType === docType);
  if (required) return required.label;
  if (docType === "Authorized Representative ID") {
    return "Authorized representative ID";
  }
  return docType;
}

export type DocumentVerificationStatus =
  | "Pending Review"
  | "Verified"
  | "Rejected"
  | "Requires Re-upload";

export interface ApplicationDocument {
  id: string;
  applicationId: string;
  docType: ApplicationDocumentType;
  version: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  uploadedByRole: "Applicant" | "System Administrator";
  uploadedAt: string;
  note?: string;
  /** Demo-only data URL so reviewers can preview/download without object storage. */
  previewDataUrl?: string;
  verificationStatus: DocumentVerificationStatus;
  reviewerFeedback?: string;
  verifiedByName?: string;
  verifiedAt?: string;
}

export type LicenceVerificationMode = "Manual Document Review";

export type LicenceVerificationMethod =
  | "Manual Document Inspection"
  | "Manual Regulator Public Register Cross-Check"
  | "Manual Official Written Confirmation";

export type LicenceVerificationResult =
  | "Verified"
  | "Invalid / Mismatch"
  | "Expired"
  | "Inconclusive";

export interface LicenceVerificationRecord {
  id: string;
  applicationId: string;
  verificationMode: LicenceVerificationMode;
  verificationMethod: LicenceVerificationMethod;
  verificationDate: string; // YYYY-MM-DD
  result: LicenceVerificationResult;
  notes: string;
  verifiedByAccountId: string;
  verifiedByName: string;
  verifiedAt: string;
}

export type ApplicationReviewAction =
  | "Submitted"
  | "Review Started"
  | "Additional Documents Requested"
  | "Additional Documents Uploaded"
  | "Licence Verification Recorded"
  | "Document Verification Updated"
  | "Approved"
  | "Rejected";

export interface ApplicationReviewEntry {
  id: string;
  applicationId: string;
  action: ApplicationReviewAction;
  note: string;
  requestedDocTypes?: ApplicationDocumentType[];
  actorId: string;
  actorName: string;
  occurredAt: string;
}

export interface InsurerApplication {
  id: string;
  companyName: string;
  registrationNumber: string;
  tinNumber: string;
  headOfficeAddress: string;
  region: string;
  city: string;
  contactPersonName: string;
  contactPosition?: string;
  contactEmail: string;
  contactPhone: string;
  licenceNumber: string;
  issuingAuthority: string;
  authorizedClasses: string[];
  licenceIssueDate: string;
  licenceExpiryDate: string;
  status: InsurerApplicationStatus;
  requestedDocTypes?: ApplicationDocumentType[];
  lastAdminRequestNote?: string;
  decisionReason?: string;
  decidedByAccountId?: string;
  decidedByName?: string;
  decidedAt?: string;
  approvedInsurerId?: string;
  submittedAt: string;
  updatedAt: string;
  preferredPlanCode?: string;
  expectedEmployees?: number;
  expectedBranches?: number;
  requiredModules?: string[];
  additionalRequirements?: string;
}

export type InvitationStatus =
  | "Pending"
  | "Resent"
  | "Accepted"
  | "Expired"
  | "Revoked";

export type InvitationEventType =
  | "Created"
  | "Resent"
  | "Accepted"
  | "Expired"
  | "Revoked";

export interface Invitation {
  id: string;
  insurerId: string;
  insurerName: string;
  applicationId?: string;
  recipientName: string;
  email: string;
  phone: string;
  role: UserRole;
  tokenHash: string;
  /** Demo-only preview token so testers can copy the invite link without an email server. */
  demoToken?: string;
  status: InvitationStatus;
  resendCount: number;
  expiresAt: string;
  createdByAccountId: string;
  createdByName: string;
  createdAt: string;
  lastResentAt?: string;
  acceptedAt?: string;
  acceptedUserId?: string;
  expiredAt?: string;
  revokedAt?: string;
  revokeReason?: string;
}

export interface InvitationEvent {
  id: string;
  invitationId: string;
  eventType: InvitationEventType;
  actorId: string;
  actorName: string;
  note: string;
  expiresAt: string;
  tokenHashSnapshot: string;
  occurredAt: string;
}

export interface PlatformOnboardingState {
  version: 1;
  applications: InsurerApplication[];
  documents: ApplicationDocument[];
  licenceVerifications: LicenceVerificationRecord[];
  reviewHistory: ApplicationReviewEntry[];
  invitations: Invitation[];
  invitationEvents: InvitationEvent[];
}

export interface PlatformActor {
  accountId: string;
  name: string;
  permissions: string[];
}

export type PlatformActionResult<T = unknown> =
  | { ok: true; data: T; info?: string }
  | { ok: false; error: string };
