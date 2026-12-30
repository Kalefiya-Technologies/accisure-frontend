import { labels, type CodeOf } from "@/app/lib/api-labels";
import type * as core from "@/app/lib/insurance-ops-core";
import type {
  ActivityEvent,
  Claim,
  ClaimAttachment,
  ClaimCoverageSnapshot,
  ClaimCurrency,
  ClaimDecision,
  ClaimStatus,
  PolicyStatus,
  ProductType,
} from "@/app/lib/insurance-ops-types";

export type { Claim };
import { nestFetch, nestFetchBlob } from "@/app/lib/nest-fetch";

const CRM = "/api/v1/company";

const CLAIM_STATUS = labels({
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under Review",
  ASSIGNED: "Assigned",
  ASSESSMENT_PENDING: "Assessment Pending",
  INVESTIGATION_PENDING: "Investigation Pending",
  ADDITIONAL_INFO_REQUIRED: "Additional Information Required",
  APPROVED: "Approved",
  PARTIALLY_APPROVED: "Partially Approved",
  REJECTED: "Rejected",
  SETTLEMENT_PENDING: "Settlement Pending",
  SETTLED: "Settled",
  CLOSED: "Closed",
} as const satisfies Record<string, ClaimStatus>);

const CLAIM_ACTION = labels({
  REGISTERED: "registered",
  EVALUATION_UNDER_REVIEW: "evaluation_under_review",
  EVALUATION_ASSESSMENT_REQUESTED: "evaluation_assessment_requested",
  EVALUATION_INVESTIGATION_REFERRED: "evaluation_investigation_referred",
  EVALUATION_INFORMATION_REQUESTED: "evaluation_information_requested",
  REVIEW_ACCEPTED: "review_accepted",
  REVIEW_INFORMATION_REQUESTED: "review_information_requested",
  REVIEW_ASSESSMENT_REQUESTED: "review_assessment_requested",
  REVIEW_INVESTIGATION_REFERRED: "review_investigation_referred",
  ASSIGNMENT_ASSIGNED: "assignment_assigned",
  ASSIGNMENT_REASSIGNED: "assignment_reassigned",
  ASSIGNMENT_CLEARED: "assignment_cleared",
  DECISION_APPROVED: "decision_approved",
  DECISION_PARTIALLY_APPROVED: "decision_partially_approved",
  DECISION_REJECTED: "decision_rejected",
  DECISION_SETTLEMENT_PENDING: "decision_settlement_pending",
  DECISION_CLOSED: "decision_closed",
  APPEAL_SUBMITTED: "appeal_submitted",
} as const);

const REJECT_REASON = labels({
  COVERAGE_EXCLUSION: "Coverage exclusion",
  POLICY_NOT_EFFECTIVE: "Policy not effective on accident date",
  INSUFFICIENT_EVIDENCE: "Insufficient evidence",
  FRAUD_AFTER_INVESTIGATION: "Fraud concern after investigation",
  DUPLICATE_CLAIM: "Duplicate claim",
  CUSTOMER_WITHDRAWN: "Customer withdrawn",
  OTHER: "Other",
} as const);

const DOCUMENT_CATEGORY = labels({
  SCENE_PHOTO: "Accident scene photographs",
  DAMAGE_PHOTO: "Damage photographs",
  POLICE_REPORT: "Police reports",
  SUPPORTING_EVIDENCE: "Supporting evidence",
  OTHER: "Other supporting documents",
} as const);

const PRODUCT_TYPE = labels({
  COMPREHENSIVE: "Comprehensive",
  THIRD_PARTY: "Third-party",
} as const satisfies Record<string, ProductType>);

const POLICY_STATUS = labels({
  DRAFT: "Draft",
  PENDING: "Pending",
  ACTIVE: "Active",
  EXPIRED: "Expired",
  CANCELLED: "Cancelled",
} as const satisfies Record<string, PolicyStatus>);

export type ClaimDocumentCategoryLabel = ReturnType<typeof DOCUMENT_CATEGORY.label>;

export const CLAIM_ATTACHMENT_CATEGORIES: readonly ClaimDocumentCategoryLabel[] = [
  "Accident scene photographs",
  "Damage photographs",
  "Police reports",
  "Supporting evidence",
  "Other supporting documents",
];

export function isClaimAttachmentCategory(
  value: string
): value is ClaimDocumentCategoryLabel {
  return (CLAIM_ATTACHMENT_CATEGORIES as readonly string[]).includes(value);
}

export type NestClaimAttachment = {
  id: string;
  claimId: string;
  category: CodeOf<typeof DOCUMENT_CATEGORY>;
  fileName: string;
  contentType: string;
  sizeBytes: number;
  sha256: string;
  uploadedById: string;
  createdAt: string;
  downloadPath: string;
};

export type NestClaimDecision = {
  id: string;
  action: CodeOf<typeof CLAIM_ACTION>;
  fromStatus: CodeOf<typeof CLAIM_STATUS> | null;
  toStatus: CodeOf<typeof CLAIM_STATUS>;
  note: string;
  reasonCode: CodeOf<typeof REJECT_REASON> | null;
  approvedAmount: number | null;
  currency: ClaimCurrency | null;
  previousOfficerId: string | null;
  nextOfficerId: string | null;
  actorId: string;
  actorName: string;
  createdAt: string;
};

export type NestCoverageSnapshot = {
  policyNumber: string;
  productType: CodeOf<typeof PRODUCT_TYPE>;
  coverageDetails: string;
  sumInsured: number;
  deductible: number;
  currency: ClaimCurrency;
  startDate: string;
  endDate: string;
  policyStatus: CodeOf<typeof POLICY_STATUS>;
  insurerName: string;
  vehicleRegistration: string;
  vehicleMake: string;
  vehicleModel: string;
  vehicleYear: number;
  capturedAt: string;
};

export type NestClaim = {
  id: string;
  referenceNumber: string;
  accidentId: string;
  policyId: string;
  vehicleId: string;
  customerId: string;
  accidentDate: string;
  submittedAt: string;
  description: string;
  damageType: string;
  requestedCompensation: number | null;
  currency: ClaimCurrency;
  status: CodeOf<typeof CLAIM_STATUS>;
  appealCount: number;
  accidentReference: string;
  customerName: string;
  assignedOfficer: { id: string; name: string } | null;
  coverageSnapshot: NestCoverageSnapshot;
  decisions: NestClaimDecision[];
  attachments: NestClaimAttachment[];
  createdById: string;
  updatedById: string;
  createdAt: string;
  updatedAt: string;
};

export type ClaimAssignee = { id: string; name: string; roles: string[] };

function optional<T>(value: T | null | undefined): T | undefined {
  return value ?? undefined;
}

export function mapClaimAttachment(row: NestClaimAttachment): ClaimAttachment {
  return {
    id: row.id,
    fileName: row.fileName,
    fileType: row.contentType,
    sizeBytes: row.sizeBytes,
    category: DOCUMENT_CATEGORY.label(row.category),
    storageRef: row.downloadPath,
    uploadedBy: row.uploadedById,
    uploadedAt: row.createdAt,
  };
}

function mapDecision(row: NestClaimDecision): ClaimDecision {
  return {
    id: row.id,
    action: CLAIM_ACTION.label(row.action),
    fromStatus: row.fromStatus ? CLAIM_STATUS.label(row.fromStatus) : null,
    toStatus: CLAIM_STATUS.label(row.toStatus),
    note: row.note,
    actorAccountId: row.actorId,
    actorName: row.actorName,
    createdAt: row.createdAt,
    reasonCode: row.reasonCode ? REJECT_REASON.label(row.reasonCode) : undefined,
    approvedAmount: optional(row.approvedAmount),
    currency: optional(row.currency),
    previousOfficerAccountId: optional(row.previousOfficerId),
    nextOfficerAccountId: optional(row.nextOfficerId),
  };
}

function mapSnapshot(row: NestCoverageSnapshot): ClaimCoverageSnapshot {
  return {
    policyNumber: row.policyNumber,
    productType: PRODUCT_TYPE.label(row.productType),
    coverageDetails: row.coverageDetails,
    sumInsured: row.sumInsured,
    deductible: row.deductible,
    startDate: row.startDate,
    endDate: row.endDate,
    insurerName: row.insurerName,
    currency: row.currency,
    policyStatus: POLICY_STATUS.label(row.policyStatus),
    vehicleRegistration: row.vehicleRegistration,
    vehicleMake: row.vehicleMake,
    vehicleModel: row.vehicleModel,
    vehicleYear: row.vehicleYear,
    capturedAt: row.capturedAt,
  };
}

export function mapClaim(row: NestClaim): Claim {
  return {
    id: row.id,
    referenceNumber: row.referenceNumber,
    accidentId: row.accidentId,
    customerId: row.customerId,
    vehicleId: row.vehicleId,
    policyId: row.policyId,
    accidentDate: row.accidentDate,
    submittedAt: row.submittedAt,
    description: row.description,
    damageType: row.damageType,
    requestedCompensation: optional(row.requestedCompensation),
    currency: row.currency,
    coverageSnapshot: mapSnapshot(row.coverageSnapshot),
    attachments: row.attachments.map(mapClaimAttachment),
    assignedOfficerAccountId: optional(row.assignedOfficer?.id),
    assignedOfficerName: optional(row.assignedOfficer?.name),
    accidentReference: row.accidentReference,
    customerName: row.customerName,
    status: CLAIM_STATUS.label(row.status),
    decisions: row.decisions.map(mapDecision),
    appealCount: row.appealCount,
    createdBy: row.createdById,
    updatedBy: row.updatedById,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function send<T>(method: "POST", path: string, body: unknown) {
  return nestFetch<T>(`${CRM}${path}`, { method, body: JSON.stringify(body) });
}

type ClaimInput = Parameters<typeof core.createClaim>[2];

export async function createClaim(input: ClaimInput): Promise<Claim> {
  const saved = await send<NestClaim>("POST", "/claims", {
    accidentId: input.accidentId,
    policyId: input.policyId,
    vehicleId: input.vehicleId,
    submittedAt: input.submittedAt,
    description: input.description.trim(),
    damageType: input.damageType.trim(),
    requestedCompensation: input.requestedCompensation,
  });
  return mapClaim(saved);
}

export async function recordClaimEvaluation(
  claimId: string,
  action: Parameters<typeof core.recordClaimEvaluation>[3],
  note: string,
  expectedUpdatedAt: string
): Promise<Claim> {
  const saved = await send<NestClaim>("POST", `/claims/${claimId}/evaluate`, {
    action,
    note: note.trim(),
    expectedUpdatedAt,
  });
  return mapClaim(saved);
}

export async function recordClaimReview(
  claimId: string,
  action: Parameters<typeof core.recordClaimReview>[3],
  note: string,
  expectedUpdatedAt: string
): Promise<Claim> {
  const saved = await send<NestClaim>("POST", `/claims/${claimId}/review`, {
    action,
    note: note.trim(),
    expectedUpdatedAt,
  });
  return mapClaim(saved);
}

export async function assignClaimOfficer(
  claimId: string,
  officerId: string | null,
  note: string,
  expectedUpdatedAt: string
): Promise<Claim> {
  const saved = await send<NestClaim>("POST", `/claims/${claimId}/assign`, {
    officerId,
    note: note.trim(),
    expectedUpdatedAt,
  });
  return mapClaim(saved);
}

export async function recordClaimDecision(
  claimId: string,
  input: {
    action: core.ClaimDecisionAction;
    note: string;
    expectedUpdatedAt: string;
    approvedAmount?: number;
    reasonCode?: string;
  }
): Promise<Claim> {
  const saved = await send<NestClaim>("POST", `/claims/${claimId}/decide`, {
    action: input.action,
    note: input.note.trim(),
    expectedUpdatedAt: input.expectedUpdatedAt,
    approvedAmount: input.approvedAmount,
    reasonCode: input.reasonCode
      ? REJECT_REASON.code(input.reasonCode as ReturnType<typeof REJECT_REASON.label>)
      : undefined,
  });
  return mapClaim(saved);
}

export async function appealRejectedClaim(
  claimId: string,
  note: string,
  expectedUpdatedAt: string
): Promise<Claim> {
  const saved = await send<NestClaim>("POST", `/claims/${claimId}/appeal`, {
    note: note.trim(),
    expectedUpdatedAt,
  });
  return mapClaim(saved);
}

export async function uploadClaimAttachment(
  claimId: string,
  input: { file: Blob; fileName: string; category: ClaimDocumentCategoryLabel }
): Promise<ClaimAttachment> {
  const form = new FormData();
  form.append("file", input.file, input.fileName);
  form.append("category", DOCUMENT_CATEGORY.code(input.category));
  const saved = await nestFetch<NestClaimAttachment>(
    `${CRM}/claims/${claimId}/attachments`,
    { method: "POST", body: form }
  );
  return mapClaimAttachment(saved);
}

export async function downloadClaimAttachment(downloadPath: string): Promise<Blob> {
  if (!downloadPath.startsWith(`${CRM}/claim-attachments/`)) {
    throw new Error("This file is not stored on the server.");
  }
  return nestFetchBlob(downloadPath);
}

export async function listClaims(): Promise<Claim[]> {
  const rows = await nestFetch<NestClaim[]>(`${CRM}/claims?take=200`);
  return rows.map(mapClaim);
}

export async function fetchClaim(claimId: string): Promise<Claim> {
  return mapClaim(await nestFetch<NestClaim>(`${CRM}/claims/${claimId}`));
}

export function listClaimAssignees() {
  return nestFetch<ClaimAssignee[]>(`${CRM}/claims/assignees`);
}

export function fetchClaimHistory(claimId: string) {
  return nestFetch<ActivityEvent[]>(`${CRM}/claims/${claimId}/history`);
}
