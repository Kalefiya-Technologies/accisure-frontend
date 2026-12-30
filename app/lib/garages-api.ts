import { labels } from "@/app/lib/api-labels";
import { nestApiUrl } from "@/app/lib/backend-auth";
import { nestFetch, nestFetchBlob } from "@/app/lib/nest-fetch";
import type {
  Garage,
  GarageQuote,
  GarageStatus,
  RepairJob,
  RepairStatus,
} from "@/app/lib/staff-workflow-core";

export const GARAGE_SERVICE_CATEGORIES = [
  "Mechanical repair",
  "Accident and body repair",
  "Vehicle painting",
  "Electrical and electronic repair",
  "Engine repair",
  "Transmission repair",
  "Suspension and steering repair",
  "Vehicle inspection",
  "Spare-parts supply",
] as const;

export type NestGarageStatus = "PENDING" | "APPROVED" | "SUSPENDED";
export type NestGarageSupplierStatus = "ACTIVE" | "SUSPENDED" | "DEACTIVATED";
export type NestGarageVerificationStatus = "UNVERIFIED" | "VERIFIED" | "REJECTED";
export type NestGarageDocumentVerificationStatus =
  | "NOT_SUBMITTED"
  | "PENDING"
  | "VERIFYING"
  | "VERIFIED"
  | "NEEDS_CORRECTION"
  | "REJECTED"
  | "EXPIRED";
export type NestGaragePartnershipStatus =
  | "NOT_APPLIED"
  | "PENDING"
  | "UNDER_REVIEW"
  | "NEEDS_CORRECTION"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED"
  | "EXPIRED";
export type NestRepairJobStatus = "QUOTE" | "SELECTION" | "REPAIR" | "REVIEW" | "COMPLETED";
export type NestRepairTenderInvitationStatus =
  | "INVITED"
  | "VIEWED"
  | "JOINED"
  | "ACCEPTED"
  | "DECLINED"
  | "QUOTED"
  | "EXPIRED"
  | "WITHDRAWN";
export type NestGarageQuotationStatus = "DRAFT" | "SUBMITTED" | "WITHDRAWN";
export type NestWorkOrderStatus =
  | "ISSUED"
  | "ACCEPTED"
  | "DECLINED"
  | "AWAITING_VEHICLE"
  | "REPAIR_IN_PROGRESS"
  | "AWAITING_ADDITIONAL_AUTHORIZATION"
  | "REPAIR_COMPLETED"
  | "COMPLETION_UNDER_REVIEW"
  | "CLOSED"
  | "CANCELLED";
export type NestGarageInvoiceStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "NEEDS_CORRECTION"
  | "REJECTED"
  | "APPROVED"
  | "PAYMENT_PROCESSING"
  | "PAID"
  | "ON_HOLD";
export type NestSupplierReviewDecision =
  | "UNDER_REVIEW"
  | "REQUEST_CORRECTION"
  | "APPROVE"
  | "REJECT"
  | "SUSPEND"
  | "REACTIVATE";
export type NestInvoiceReviewAction =
  | "START_REVIEW"
  | "REQUEST_CORRECTION"
  | "REJECT"
  | "APPROVE"
  | "HOLD"
  | "MARK_PROCESSING"
  | "MARK_PAID";
export type NestSupplierDocType =
  | "TRADE_LICENCE"
  | "TIN_CERTIFICATE"
  | "COMMERCIAL_REGISTRATION"
  | "PARTNERSHIP_AGREEMENT"
  | "INVOICE_SUPPORT"
  | "OTHER";

export type NestGarageOcrStatus =
  | "NOT_RUN"
  | "COMPLETED"
  | "UNSUPPORTED_FORMAT"
  | "UNAVAILABLE"
  | "FAILED";
export type NestGarageDocumentValidationStatus =
  | "NOT_RUN"
  | "MATCH"
  | "MISMATCH"
  | "MISSING"
  | "EXPIRED"
  | "UNCERTAIN";
export type NestGarageOfficialVerificationStatus =
  | "NOT_CONFIGURED"
  | "MANUAL_REVIEW_REQUIRED"
  | "VERIFIED"
  | "REJECTED"
  | "UNAVAILABLE";

export type NestDocumentValidationFinding = {
  field: string;
  submitted: string | null;
  extracted: string | null;
  result: "MATCH" | "MISMATCH" | "MISSING" | "EXPIRED";
  message: string;
};

export type NestSupplierDocument = {
  id?: string;
  index: number;
  docType: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  expiryDate?: string | null;
  verificationStatus?: NestGarageDocumentVerificationStatus;
  verificationSource?: string;
  verificationResult?: string;
  verificationNote?: string;
  verifiedAt?: string | null;
  ocrStatus?: NestGarageOcrStatus;
  ocrProvider?: string;
  ocrExtractedData?: {
    documentType?: string | null;
    legalBusinessName?: string | null;
    tinNumber?: string | null;
    commercialRegistrationNumber?: string | null;
    licenceNumber?: string | null;
    expiryDate?: string | null;
    rawTextSummary?: string;
    confidence?: string | null;
  } | null;
  ocrError?: string;
  ocrRunAt?: string | null;
  validationStatus?: NestGarageDocumentValidationStatus;
  validationFindings?: NestDocumentValidationFinding[];
  validatedAt?: string | null;
  officialVerificationStatus?: NestGarageOfficialVerificationStatus;
  officialVerificationSource?: string;
  officialVerificationResult?: string;
  officialVerificationCheckedAt?: string | null;
  verificationHistory?: Array<{
    action?: string;
    at?: string;
    verificationStatus?: string;
    verificationResult?: string;
    readingStatus?: string;
    matchingStatus?: string;
    officialStatus?: string;
    confidence?: string | null;
    error?: string | null;
    note?: string;
  }>;
  version?: number;
  active?: boolean;
};

export type NestGaragePartnership = {
  garageId: string;
  insurerId: string;
  insurerName: string;
  applicationReference?: string | null;
  status: NestGarageStatus;
  partnershipStatus?: NestGaragePartnershipStatus;
  verificationStatus: NestGarageVerificationStatus;
  verificationNote: string;
  decisionReason?: string;
  requestedDocTypes?: string[];
  approvedServiceCategories?: string;
  partnershipAgreementNote?: string;
  accreditationValidUntil?: string | null;
  appliedAt?: string | null;
  reviewedAt?: string | null;
  updatedAt: string;
};

export type NestGarageSupplier = {
  id: string;
  businessName: string;
  licenceNumber: string;
  licenceExpiryDate: string | null;
  commercialRegistrationNumber?: string;
  tinNumber: string;
  address: string;
  woreda?: string;
  city: string;
  region: string;
  serviceCategories: string;
  contactPersonName: string;
  contactEmail: string;
  phone: string;
  notificationPreferences?: { inApp: boolean; email: boolean; sms: boolean };
  status: NestGarageSupplierStatus;
  documents: NestSupplierDocument[];
  partnerships: NestGaragePartnership[];
  createdAt: string;
  updatedAt: string;
};

export type NestGaragePartnershipDocument = {
  id: string;
  docType: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
};

export type NestGarageSupplierForCompany = {
  id: string;
  businessName: string;
  licenceNumber: string;
  licenceExpiryDate: string | null;
  commercialRegistrationNumber?: string;
  tinNumber: string;
  address: string;
  woreda?: string;
  city: string;
  region: string;
  serviceCategories: string;
  contactPersonName: string;
  contactEmail: string;
  phone: string;
  status: NestGarageSupplierStatus;
  documents: NestSupplierDocument[];
  partnershipDocuments?: NestGaragePartnershipDocument[];
  partnership: NestGarage | null;
  createdAt: string;
  updatedAt: string;
};

export type NestGarage = {
  id: string;
  insurerId: string;
  garageSupplierId?: string | null;
  applicationReference?: string | null;
  name: string;
  city: string;
  region: string;
  phone: string;
  serviceCategories: string;
  status: NestGarageStatus;
  partnershipStatus?: NestGaragePartnershipStatus;
  verificationStatus: NestGarageVerificationStatus;
  verificationNote: string;
  decisionReason?: string;
  requestedDocTypes?: string[];
  approvedServiceCategories?: string;
  partnershipAgreementNote?: string;
  accreditationValidUntil?: string | null;
  appliedAt?: string | null;
  reviewedAt?: string | null;
  managerEmail: string | null;
  managerUserId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NestInsurerPartnershipOption = {
  insurerId: string;
  legalName: string;
  tradeName: string;
  city: string;
  region: string;
  garageId: string | null;
  applicationReference: string | null;
  partnershipStatus: NestGaragePartnershipStatus;
  status: NestGarageStatus | null;
  verificationStatus: NestGarageVerificationStatus | null;
  decisionReason: string;
  requestedDocTypes: string[];
  approvedServiceCategories: string;
  partnershipAgreementNote: string;
  accreditationValidUntil: string | null;
  appliedAt: string | null;
  reviewedAt: string | null;
  documents: NestGaragePartnershipDocument[];
  history: Array<{ action?: string; status?: string; note?: string; at?: string }>;
};

export type NestQuote = {
  id: string;
  repairId: string;
  garageId: string;
  garageName: string;
  repairCost: string;
  spareParts: string;
  laborCost: string;
  paintingCost?: string;
  otherCosts?: string;
  taxAmount?: string;
  totalAmount?: string;
  estimatedCompletionTime: string;
  validityPeriod?: string;
  repairApproach: string;
  status?: NestGarageQuotationStatus;
  version?: number;
  versionHistory?: Array<Record<string, unknown>>;
  withdrawnAt?: string | null;
  submittedAt: string;
};

export type NestRepairProgressUpdate = {
  id: string;
  status: NestWorkOrderStatus | null;
  notes: string;
  evidenceName: string | null;
  createdAt: string;
};

export type NestAdditionalRepairRequest = {
  id: string;
  description: string;
  additionalCost: string;
  estimatedExtraDays: number | null;
  evidenceNotes: string;
  evidenceFileName: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  decisionNote: string;
  decidedAt: string | null;
  createdAt: string;
};

export type NestTenderQuestion = {
  id: string;
  garageId: string;
  question: string;
  answer: string | null;
  askedAt: string;
  answeredAt: string | null;
};

export type NestRepair = {
  id: string;
  insurerId: string;
  claimId: string;
  claimReference: string;
  tenderReference?: string | null;
  vehicleLabel: string;
  ownerName: string;
  damageSummary: string;
  repairLocation?: string;
  requiredServiceCategories?: string;
  tenderTerms?: string;
  inspectionArrangements?: string;
  submissionDeadline?: string | null;
  closedForEvaluationAt?: string | null;
  evaluationNote?: string;
  nonSelectionReason?: string;
  awardedAt?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string;
  status: NestRepairJobStatus;
  garageId: string | null;
  awardedQuoteId: string | null;
  estimateAmount: string | null;
  workOrderNumber?: string | null;
  workOrderStatus?: NestWorkOrderStatus | null;
  workOrderIssuedAt?: string | null;
  workOrderAcceptedAt?: string | null;
  workOrderDeclinedReason?: string;
  repairStartDate?: string | null;
  expectedCompletionDate?: string | null;
  authorizedConditions?: string;
  authorizedAmount?: string | null;
  progressNotes: string;
  progressUpdates?: NestRepairProgressUpdate[];
  additionalRepairRequests?: NestAdditionalRepairRequest[];
  questions?: NestTenderQuestion[];
  completionReport: string;
  finalInvoice: string;
  supportingEvidence: string;
  reviewNote: string;
  quotes: NestQuote[];
  competingQuoteCount?: number;
  insurerName?: string;
  invitationStatus?: NestRepairTenderInvitationStatus | null;
  joinedAt?: string | null;
  viewedAt?: string | null;
  declinedAt?: string | null;
  declineReason?: string;
  resultStatus?: "SUBMITTED" | "UNDER_EVALUATION" | "AWARDED" | "NOT_SELECTED" | "CANCELLED" | null;
  invitedCount?: number;
  createdAt: string;
  updatedAt: string;
};

export type NestGarageDashboard = {
  totalPartnerships: number;
  pendingApplications: number;
  approvedPartnerships: number;
  newTenderInvitations: number;
  openTenders: number;
  submittedQuotations: number;
  awardedTenders: number;
  activeWorkOrders: number;
  pendingInvoices: number;
  outstandingPayments: string;
  recentActivities: Array<{ id: string; title: string; detail: string; type: string; at: string }>;
};

export type NestGarageInvoice = {
  id: string;
  invoiceNumber: string;
  insurerId: string;
  insurerName: string;
  repairId: string;
  workOrderNumber: string;
  vehicleLabel: string;
  claimReference: string;
  garageId: string;
  garageName: string;
  invoiceDate: string;
  labourAmount: string;
  partsAmount: string;
  otherAuthorizedCosts: string;
  taxAmount: string;
  totalAmount: string;
  documents: NestSupplierDocument[];
  status: NestGarageInvoiceStatus;
  reviewNote: string;
  correctionNote: string;
  paymentReference: string;
  paymentDate: string | null;
  paymentRemarks: string;
  approvedAt: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NestGarageNotification = {
  id: string;
  insurerId: string | null;
  title: string;
  message: string;
  eventType: string;
  relatedEntityType: string;
  relatedEntityId: string;
  readAt: string | null;
  createdAt: string;
};

export type NestGarageAuditLog = {
  id: string;
  garageSupplierId: string | null;
  insurerId: string | null;
  actorUserId: string;
  action: string;
  entityType: string;
  entityId: string;
  reason: string;
  createdAt: string;
};

export type NestGarageUser = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  roles: string[];
  status: string;
  emailVerifiedAt: string | null;
  phoneVerifiedAt: string | null;
  createdAt: string;
};

export type NestLoginHistoryRow = {
  id: string;
  userId: string | null;
  email: string;
  ip: string;
  userAgent: string;
  createdAt: string;
};

const GARAGE_STATUS = labels({
  PENDING: "Pending",
  APPROVED: "Approved",
  SUSPENDED: "Deactivated",
} as const);

const REPAIR_STATUS = labels({
  QUOTE: "Tender Open",
  SELECTION: "Awarded",
  REPAIR: "In Progress",
  REVIEW: "In Progress",
  COMPLETED: "Completed",
} as const);

export function formatEnumLabel(raw: string | null | undefined): string {
  if (!raw) return "—";
  return raw
    .toLowerCase()
    .split("_")
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : ""))
    .join(" ");
}

export type GarageWithVerification = Garage & {
  verificationStatus?: NestGarageVerificationStatus;
  verificationNote?: string;
  managerEmail?: string | null;
  backendStatus?: NestGarageStatus;
};

export type RepairWithBackendMeta = RepairJob & {
  claimReference?: string;
  tenderReference?: string | null;
  repairLocation?: string;
  requiredServiceCategories?: string;
  tenderTerms?: string;
  inspectionArrangements?: string;
  submissionDeadline?: string | null;
  closedForEvaluationAt?: string | null;
  evaluationNote?: string;
  nonSelectionReason?: string;
  cancelledAt?: string | null;
  cancelReason?: string;
  workOrderNumber?: string | null;
  workOrderStatus?: NestWorkOrderStatus | null;
  workOrderIssuedAt?: string | null;
  workOrderAcceptedAt?: string | null;
  workOrderDeclinedReason?: string;
  expectedCompletionDate?: string | null;
  authorizedConditions?: string;
  authorizedAmount?: string | null;
  progressUpdates?: NestRepairProgressUpdate[];
  additionalRepairRequests?: NestAdditionalRepairRequest[];
  questions?: NestTenderQuestion[];
  backendStatus?: NestRepairJobStatus;
  reviewNote?: string;
  competingQuoteCount?: number;
  insurerName?: string;
  invitationStatus?: NestRepairTenderInvitationStatus | null;
  joinedAt?: string | null;
  viewedAt?: string | null;
  declinedAt?: string | null;
  declineReason?: string;
  resultStatus?: NestRepair["resultStatus"];
  invitedCount?: number;
};

export type QuoteWithMeta = GarageQuote & {
  paintingCost?: string;
  otherCosts?: string;
  taxAmount?: string;
  totalAmount?: string;
  validityPeriod?: string;
  status?: NestGarageQuotationStatus;
  version?: number;
  versionHistory?: Array<Record<string, unknown>>;
  withdrawnAt?: string | null;
};

export function mapGarage(row: NestGarage): GarageWithVerification {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    region: row.region,
    phone: row.phone,
    serviceCategories: row.serviceCategories,
    status: GARAGE_STATUS.label(row.status) as GarageStatus,
    managerAccountId: row.managerUserId ?? undefined,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    createdBy: row.insurerId,
    verificationStatus: row.verificationStatus,
    verificationNote: row.verificationNote,
    managerEmail: row.managerEmail,
    backendStatus: row.status,
  };
}

export function mapQuote(row: NestQuote): QuoteWithMeta {
  return {
    id: row.id,
    repairId: row.repairId,
    garageId: row.garageId,
    repairCost: row.repairCost,
    spareParts: row.spareParts,
    laborCost: row.laborCost,
    paintingCost: row.paintingCost,
    otherCosts: row.otherCosts,
    taxAmount: row.taxAmount,
    totalAmount: row.totalAmount,
    validityPeriod: row.validityPeriod,
    status: row.status,
    version: row.version,
    versionHistory: row.versionHistory,
    withdrawnAt: row.withdrawnAt,
    estimatedCompletionTime: row.estimatedCompletionTime,
    repairApproach: row.repairApproach,
    submittedAt: row.submittedAt,
    submittedBy: row.garageName || row.garageId,
  };
}

export function mapRepair(row: NestRepair): {
  repair: RepairWithBackendMeta;
  quotes: QuoteWithMeta[];
} {
  const status: RepairStatus =
    row.status === "QUOTE" && (row.closedForEvaluationAt || row.quotes.some((q) => q.status !== "DRAFT"))
      ? "Under Evaluation"
      : (REPAIR_STATUS.label(row.status) as RepairStatus);
  return {
    repair: {
      id: row.id,
      insurerId: row.insurerId,
      claimId: row.claimId,
      claimReference: row.claimReference,
      tenderReference: row.tenderReference,
      assessmentId: "",
      vehicle: row.vehicleLabel,
      owner: row.ownerName,
      damageSummary: row.damageSummary,
      repairLocation: row.repairLocation,
      requiredServiceCategories: row.requiredServiceCategories,
      tenderTerms: row.tenderTerms,
      inspectionArrangements: row.inspectionArrangements,
      submissionDeadline: row.submissionDeadline,
      closedForEvaluationAt: row.closedForEvaluationAt,
      evaluationNote: row.evaluationNote,
      nonSelectionReason: row.nonSelectionReason,
      cancelledAt: row.cancelledAt,
      cancelReason: row.cancelReason,
      garageId: row.garageId ?? "",
      awardedQuoteId: row.awardedQuoteId ?? "",
      awardedBy: "",
      awardedAt: row.awardedAt ?? "",
      estimateAmount: row.estimateAmount ?? "",
      workOrderNumber: row.workOrderNumber,
      workOrderStatus: row.workOrderStatus,
      workOrderIssuedAt: row.workOrderIssuedAt,
      workOrderAcceptedAt: row.workOrderAcceptedAt,
      workOrderDeclinedReason: row.workOrderDeclinedReason,
      expectedCompletionDate: row.expectedCompletionDate,
      authorizedConditions: row.authorizedConditions,
      authorizedAmount: row.authorizedAmount,
      tenderPublishedAt: row.createdAt,
      tenderPublishedBy: "",
      status,
      backendStatus: row.status,
      progressNotes: row.progressNotes,
      progressUpdates: row.progressUpdates,
      additionalRepairRequests: row.additionalRepairRequests,
      questions: row.questions,
      completionReport: row.completionReport,
      finalInvoice: row.finalInvoice,
      supportingEvidence: row.supportingEvidence,
      reviewNote: row.reviewNote,
      competingQuoteCount: row.competingQuoteCount,
      insurerName: row.insurerName,
      invitationStatus: row.invitationStatus,
      joinedAt: row.joinedAt,
      viewedAt: row.viewedAt,
      declinedAt: row.declinedAt,
      declineReason: row.declineReason,
      resultStatus: row.resultStatus,
      invitedCount: row.invitedCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      createdBy: row.insurerId,
    },
    quotes: row.quotes.map(mapQuote),
  };
}

export function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

// Company garage network & suppliers
export async function listCompanyGarages(): Promise<GarageWithVerification[]> {
  return (await nestFetch<NestGarage[]>("/api/v1/company/garages")).map(mapGarage);
}

export async function createCompanyGarage(input: {
  name: string;
  city: string;
  region?: string;
  phone: string;
  serviceCategories?: string;
  managerEmail: string;
}): Promise<GarageWithVerification> {
  return mapGarage(
    await nestFetch<NestGarage>("/api/v1/company/garages", {
      method: "POST",
      body: JSON.stringify(input),
    })
  );
}

export async function approveCompanyGarage(id: string): Promise<GarageWithVerification> {
  return mapGarage(
    await nestFetch<NestGarage>(`/api/v1/company/garages/${id}/approve`, {
      method: "POST",
    })
  );
}

export async function suspendCompanyGarage(id: string): Promise<GarageWithVerification> {
  return mapGarage(
    await nestFetch<NestGarage>(`/api/v1/company/garages/${id}/suspend`, {
      method: "POST",
    })
  );
}

export async function verifyCompanyGarage(
  id: string,
  decision: NestGarageVerificationStatus,
  note: string
): Promise<GarageWithVerification> {
  return mapGarage(
    await nestFetch<NestGarage>(`/api/v1/company/garages/${id}/verify`, {
      method: "POST",
      body: JSON.stringify({ decision, note }),
    })
  );
}

export function listCompanyGarageSuppliers(): Promise<NestGarageSupplierForCompany[]> {
  return nestFetch<NestGarageSupplierForCompany[]>("/api/v1/company/garages/suppliers");
}

export function reviewCompanyGarageSupplier(
  supplierId: string,
  decision: NestSupplierReviewDecision,
  note: string,
  options?: {
    requestedDocTypes?: string[];
    approvedServiceCategories?: string;
    partnershipAgreementNote?: string;
    accreditationValidUntil?: string;
  }
): Promise<NestGarageSupplierForCompany> {
  return nestFetch<NestGarageSupplierForCompany>(
    `/api/v1/company/garages/suppliers/${supplierId}/review`,
    {
      method: "POST",
      body: JSON.stringify({ decision, note, ...options }),
    }
  );
}

export function reviewCompanySupplierDocument(
  supplierId: string,
  documentId: string,
  decision: NestGarageDocumentVerificationStatus,
  note: string
) {
  return nestFetch(`/api/v1/company/garages/suppliers/${supplierId}/documents/${documentId}/review`, {
    method: "POST",
    body: JSON.stringify({ decision, note }),
  });
}

export function downloadCompanyGarageSupplierDocument(
  supplierId: string,
  index: number
): Promise<Blob> {
  return nestFetchBlob(
    `/api/v1/company/garages/suppliers/${supplierId}/documents/${index}/download`
  );
}

export function downloadCompanyGarageSupplierDocumentById(
  supplierId: string,
  documentId: string
): Promise<Blob> {
  return nestFetchBlob(
    `/api/v1/company/garages/suppliers/${supplierId}/documents/by-id/${documentId}/download`
  );
}

export function analyzeCompanySupplierDocument(
  supplierId: string,
  documentId: string
): Promise<NestSupplierDocument> {
  return nestFetch<NestSupplierDocument>(
    `/api/v1/company/garages/suppliers/${supplierId}/documents/${documentId}/analyze`,
    { method: "POST" }
  );
}

export function downloadCompanyPartnershipDocument(docId: string): Promise<Blob> {
  return nestFetchBlob(`/api/v1/company/garages/partnerships/documents/${docId}/download`);
}

export function listCompanyGarageInvoices(): Promise<NestGarageInvoice[]> {
  return nestFetch<NestGarageInvoice[]>("/api/v1/company/garages/invoices");
}

export function reviewCompanyGarageInvoice(
  invoiceId: string,
  payload: {
    action: NestInvoiceReviewAction;
    note?: string;
    paymentReference?: string;
    paymentDate?: string;
    paymentRemarks?: string;
  }
): Promise<NestGarageInvoice> {
  return nestFetch<NestGarageInvoice>(`/api/v1/company/garages/invoices/${invoiceId}/review`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function downloadCompanyInvoiceDocument(invoiceId: string, index: number): Promise<Blob> {
  return nestFetchBlob(`/api/v1/company/garages/invoices/${invoiceId}/documents/${index}/download`);
}

export function listCompanyGarageAuditLogs(): Promise<NestGarageAuditLog[]> {
  return nestFetch<NestGarageAuditLog[]>("/api/v1/company/garages/audit-logs");
}

// Company repair tenders
export async function listCompanyRepairs() {
  const rows = await nestFetch<NestRepair[]>("/api/v1/company/repairs");
  const repairs: RepairWithBackendMeta[] = [];
  const quotes: QuoteWithMeta[] = [];
  for (const row of rows) {
    const mapped = mapRepair(row);
    repairs.push(mapped.repair);
    quotes.push(...mapped.quotes);
  }
  return { repairs, quotes };
}

export async function createCompanyRepair(
  claimId: string,
  damageSummary: string,
  options?: {
    repairLocation?: string;
    requiredServiceCategories?: string;
    tenderTerms?: string;
    inspectionArrangements?: string;
    submissionDeadline?: string;
  }
) {
  return mapRepair(
    await nestFetch<NestRepair>("/api/v1/company/repairs", {
      method: "POST",
      body: JSON.stringify({ claimId, damageSummary, ...options }),
    })
  );
}

export async function evaluateCompanyRepair(repairId: string, evaluationNote?: string) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/company/repairs/${repairId}/evaluate`, {
      method: "POST",
      body: JSON.stringify({ evaluationNote }),
    })
  );
}

export async function selectCompanyRepairQuote(
  repairId: string,
  quoteId: string,
  options?: {
    evaluationNote?: string;
    nonSelectionReason?: string;
    authorizedConditions?: string;
    expectedCompletionDate?: string;
  }
) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/company/repairs/${repairId}/select`, {
      method: "POST",
      body: JSON.stringify({ quoteId, ...options }),
    })
  );
}

export async function cancelCompanyRepair(repairId: string, reason: string) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/company/repairs/${repairId}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    })
  );
}

export async function answerCompanyTenderQuestion(
  repairId: string,
  questionId: string,
  answer: string
) {
  return mapRepair(
    await nestFetch<NestRepair>(
      `/api/v1/company/repairs/${repairId}/questions/${questionId}/answer`,
      {
        method: "POST",
        body: JSON.stringify({ answer }),
      }
    )
  );
}

export async function decideCompanyAdditionalRepair(
  repairId: string,
  requestId: string,
  decision: "APPROVE" | "REJECT",
  note: string
) {
  return mapRepair(
    await nestFetch<NestRepair>(
      `/api/v1/company/repairs/${repairId}/additional-repairs/${requestId}/decide`,
      {
        method: "POST",
        body: JSON.stringify({ decision, note }),
      }
    )
  );
}

export function downloadCompanyAdditionalRepairEvidence(requestId: string): Promise<Blob> {
  return nestFetchBlob(`/api/v1/company/repairs/additional-repairs/${requestId}/evidence`);
}

export async function reviewCompanyRepair(
  repairId: string,
  decision: "ACCEPT" | "RETURN",
  note?: string
) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/company/repairs/${repairId}/review`, {
      method: "POST",
      body: JSON.stringify({ decision, note }),
    })
  );
}

// Garage registration & legacy profile
export async function claimGarageAccount(input: {
  garageId: string;
  email: string;
  password: string;
  phone: string;
}): Promise<{ ok: true }> {
  const response = await fetch(nestApiUrl("/api/v1/auth/garage/register"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    cache: "no-store",
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      body && typeof body === "object" && typeof (body as { message?: unknown }).message === "string"
        ? (body as { message: string }).message
        : `Garage registration failed (${response.status})`;
    throw new Error(message);
  }
  return { ok: true };
}

export async function getOwnGarage(): Promise<GarageWithVerification> {
  return mapGarage(await nestFetch<NestGarage>("/api/v1/garage/me"));
}

export async function updateOwnGarage(input: {
  name?: string;
  city?: string;
  region?: string;
  phone?: string;
  serviceCategories?: string;
}): Promise<GarageWithVerification> {
  return mapGarage(
    await nestFetch<NestGarage>("/api/v1/garage/me", {
      method: "PATCH",
      body: JSON.stringify(input),
    })
  );
}

export async function registerGarageSupplier(input: {
  businessName: string;
  licenceNumber: string;
  licenceExpiryDate?: string;
  commercialRegistrationNumber?: string;
  tinNumber: string;
  address?: string;
  woreda?: string;
  city: string;
  region?: string;
  serviceCategories: string;
  contactPersonName: string;
  email: string;
  phone: string;
  password: string;
}): Promise<NestGarageSupplier> {
  const response = await fetch(nestApiUrl("/api/v1/auth/garage/supplier/register"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
    cache: "no-store",
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      body && typeof body === "object" && typeof (body as { message?: unknown }).message === "string"
        ? (body as { message: string }).message
        : body &&
            typeof body === "object" &&
            Array.isArray((body as { message?: unknown }).message)
          ? (body as { message: string[] }).message.join(", ")
          : `Garage supplier registration failed (${response.status})`;
    throw new Error(message);
  }
  return body as NestGarageSupplier;
}

// Garage portal endpoints
export function getGarageDashboard(): Promise<NestGarageDashboard> {
  return nestFetch<NestGarageDashboard>("/api/v1/garage/dashboard");
}

export function getOwnGarageSupplier(): Promise<NestGarageSupplier> {
  return nestFetch<NestGarageSupplier>("/api/v1/garage/supplier");
}

export function updateOwnGarageSupplier(input: {
  businessName?: string;
  licenceNumber?: string;
  tinNumber?: string;
  licenceExpiryDate?: string;
  commercialRegistrationNumber?: string;
  address?: string;
  woreda?: string;
  city?: string;
  region?: string;
  serviceCategories?: string;
  contactPersonName?: string;
  phone?: string;
}): Promise<NestGarageSupplier> {
  return nestFetch<NestGarageSupplier>("/api/v1/garage/supplier", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function uploadOwnGarageSupplierDocument(
  file: File,
  docType: NestSupplierDocType,
  expiryDate?: string,
  accessToken?: string
): Promise<NestGarageSupplier> {
  const form = new FormData();
  form.append("docType", docType);
  if (expiryDate) form.append("expiryDate", expiryDate);
  form.append("file", file);
  if (accessToken) {
    const response = await fetch(nestApiUrl("/api/v1/garage/supplier/documents"), {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
      cache: "no-store",
    });
    const body = await response.json().catch(() => null);
    if (!response.ok) {
      const message =
        body && typeof body === "object" && typeof (body as { message?: unknown }).message === "string"
          ? (body as { message: string }).message
          : `Document upload failed (${response.status})`;
      throw new Error(message);
    }
    return body as NestGarageSupplier;
  }
  return nestFetch<NestGarageSupplier>("/api/v1/garage/supplier/documents", {
    method: "POST",
    body: form,
  });
}

export function downloadOwnGarageSupplierDocument(index: number): Promise<Blob> {
  return nestFetchBlob(`/api/v1/garage/supplier/documents/${index}/download`);
}

export function downloadOwnGarageSupplierDocumentById(documentId: string): Promise<Blob> {
  return nestFetchBlob(`/api/v1/garage/supplier/documents/by-id/${documentId}/download`);
}

export function analyzeOwnGarageSupplierDocument(documentId: string): Promise<NestSupplierDocument> {
  return nestFetch<NestSupplierDocument>(
    `/api/v1/garage/supplier/documents/${documentId}/analyze`,
    { method: "POST" }
  );
}

export function listGarageInsurers(): Promise<NestInsurerPartnershipOption[]> {
  return nestFetch<NestInsurerPartnershipOption[]>("/api/v1/garage/insurers");
}

export function applyGaragePartnership(input: {
  insurerId: string;
  serviceCategories?: string;
  note?: string;
}) {
  return nestFetch("/api/v1/garage/partnerships", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function resubmitGaragePartnership(garageId: string, note: string) {
  return nestFetch(`/api/v1/garage/partnerships/${garageId}/resubmit`, {
    method: "POST",
    body: JSON.stringify({ note }),
  });
}

export function uploadGaragePartnershipDocument(
  garageId: string,
  file: File,
  docType: string
): Promise<NestGaragePartnershipDocument> {
  const form = new FormData();
  form.append("docType", docType);
  form.append("file", file);
  return nestFetch<NestGaragePartnershipDocument>(
    `/api/v1/garage/partnerships/${garageId}/documents`,
    { method: "POST", body: form }
  );
}

export function downloadGaragePartnershipDocument(docId: string): Promise<Blob> {
  return nestFetchBlob(`/api/v1/garage/partnerships/documents/${docId}/download`);
}

export async function listGarageRepairs() {
  const rows = await nestFetch<NestRepair[]>("/api/v1/garage/repairs");
  const repairs: RepairWithBackendMeta[] = [];
  const quotes: QuoteWithMeta[] = [];
  for (const row of rows) {
    const mapped = mapRepair(row);
    repairs.push(mapped.repair);
    quotes.push(...mapped.quotes);
  }
  return { repairs, quotes };
}

export async function markGarageTenderViewed(repairId: string) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/view`, {
      method: "POST",
    })
  );
}

export async function joinGarageRepairTender(repairId: string) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/join`, {
      method: "POST",
    })
  );
}

export async function declineGarageRepairTender(repairId: string, reason: string) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/decline`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    })
  );
}

export async function askGarageTenderQuestion(repairId: string, question: string) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/questions`, {
      method: "POST",
      body: JSON.stringify({ question }),
    })
  );
}

export async function submitGarageRepairQuote(
  repairId: string,
  input: {
    repairCost: string;
    spareParts: string;
    laborCost: string;
    paintingCost?: string;
    otherCosts?: string;
    taxAmount?: string;
    validityPeriod?: string;
    status?: "DRAFT" | "SUBMITTED";
    estimatedCompletionTime: string;
    repairApproach: string;
  }
) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/quotes`, {
      method: "POST",
      body: JSON.stringify(input),
    })
  );
}

export async function withdrawGarageRepairQuote(repairId: string) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/quotes/withdraw`, {
      method: "POST",
    })
  );
}

export async function acceptGarageWorkOrder(repairId: string) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/work-order/accept`, {
      method: "POST",
    })
  );
}

export async function declineGarageWorkOrder(repairId: string, reason: string) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/work-order/decline`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    })
  );
}

export async function awaitVehicleGarageWorkOrder(repairId: string) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/work-order/await-vehicle`, {
      method: "POST",
    })
  );
}

export async function startGarageRepair(repairId: string) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/start`, {
      method: "POST",
    })
  );
}

export async function recordGarageRepairProgress(
  repairId: string,
  notes: string,
  evidence?: File | null
) {
  if (evidence) {
    const form = new FormData();
    form.append("notes", notes);
    form.append("evidence", evidence);
    return mapRepair(
      await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/progress`, {
        method: "POST",
        body: form,
      })
    );
  }
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/progress`, {
      method: "POST",
      body: JSON.stringify({ notes }),
    })
  );
}

export async function createGarageAdditionalRepairRequest(
  repairId: string,
  input: {
    description: string;
    additionalCost: string;
    estimatedExtraDays?: number;
    evidenceNotes?: string;
    evidence?: File | null;
  }
) {
  const form = new FormData();
  form.append("description", input.description);
  form.append("additionalCost", input.additionalCost);
  if (input.estimatedExtraDays !== undefined) {
    form.append("estimatedExtraDays", String(input.estimatedExtraDays));
  }
  if (input.evidenceNotes) form.append("evidenceNotes", input.evidenceNotes);
  if (input.evidence) form.append("evidence", input.evidence);
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/additional-repairs`, {
      method: "POST",
      body: form,
    })
  );
}

export function downloadGarageAdditionalRepairEvidence(requestId: string): Promise<Blob> {
  return nestFetchBlob(`/api/v1/garage/additional-repairs/${requestId}/evidence`);
}

export async function submitGarageRepairReview(
  repairId: string,
  input: {
    completionReport: string;
    finalInvoice: string;
    supportingEvidence: string;
  }
) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/submit-review`, {
      method: "POST",
      body: JSON.stringify(input),
    })
  );
}

// Invoices
export function listGarageInvoices(): Promise<NestGarageInvoice[]> {
  return nestFetch<NestGarageInvoice[]>("/api/v1/garage/invoices");
}

export function createGarageInvoice(input: {
  repairId: string;
  invoiceDate: string;
  labourAmount: string;
  partsAmount: string;
  otherAuthorizedCosts?: string;
  taxAmount?: string;
  submitNow?: boolean;
}): Promise<NestGarageInvoice> {
  return nestFetch<NestGarageInvoice>("/api/v1/garage/invoices", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateGarageInvoice(
  invoiceId: string,
  input: {
    labourAmount?: string;
    partsAmount?: string;
    otherAuthorizedCosts?: string;
    taxAmount?: string;
  }
): Promise<NestGarageInvoice> {
  return nestFetch<NestGarageInvoice>(`/api/v1/garage/invoices/${invoiceId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function submitGarageInvoice(invoiceId: string): Promise<NestGarageInvoice> {
  return nestFetch<NestGarageInvoice>(`/api/v1/garage/invoices/${invoiceId}/submit`, {
    method: "POST",
  });
}

export function uploadGarageInvoiceDocument(
  invoiceId: string,
  file: File
): Promise<NestGarageInvoice> {
  const form = new FormData();
  form.append("file", file);
  return nestFetch<NestGarageInvoice>(`/api/v1/garage/invoices/${invoiceId}/documents`, {
    method: "POST",
    body: form,
  });
}

export function downloadGarageInvoiceDocument(invoiceId: string, index: number): Promise<Blob> {
  return nestFetchBlob(`/api/v1/garage/invoices/${invoiceId}/documents/${index}/download`);
}

// Notifications, Audit, Users, Verification & Preferences
export function listGarageNotifications(): Promise<NestGarageNotification[]> {
  return nestFetch<NestGarageNotification[]>("/api/v1/garage/notifications");
}

export function markGarageNotificationRead(id: string): Promise<{ ok: true }> {
  return nestFetch<{ ok: true }>(`/api/v1/garage/notifications/${id}/read`, { method: "POST" });
}

export function markAllGarageNotificationsRead(): Promise<{ ok: true }> {
  return nestFetch<{ ok: true }>("/api/v1/garage/notifications/read-all", { method: "POST" });
}

export function listGarageAuditLogs(): Promise<NestGarageAuditLog[]> {
  return nestFetch<NestGarageAuditLog[]>("/api/v1/garage/audit-logs");
}

export function listGarageLoginHistory(): Promise<NestLoginHistoryRow[]> {
  return nestFetch<NestLoginHistoryRow[]>("/api/v1/garage/login-history");
}

export function listGarageUsers(): Promise<NestGarageUser[]> {
  return nestFetch<NestGarageUser[]>("/api/v1/garage/users");
}

export function createGarageUser(input: {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  role: string;
}): Promise<NestGarageUser> {
  return nestFetch<NestGarageUser>("/api/v1/garage/users", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function updateGarageUser(
  userId: string,
  input: { role?: string; status?: string }
): Promise<NestGarageUser> {
  return nestFetch<NestGarageUser>(`/api/v1/garage/users/${userId}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function updateGarageNotificationPreferences(input: {
  inApp: boolean;
  email: boolean;
  sms: boolean;
}) {
  return nestFetch("/api/v1/garage/settings/notifications", {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export function requestGarageEmailOtp(): Promise<{ ok: true }> {
  return nestFetch<{ ok: true }>("/api/v1/garage/verify/email/request", { method: "POST" });
}

export function confirmGarageEmailOtp(code: string): Promise<{ ok: true }> {
  return nestFetch<{ ok: true }>("/api/v1/garage/verify/email/confirm", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}

export function requestGaragePhoneOtp(): Promise<{ ok: true; smsDelivered: boolean }> {
  return nestFetch<{ ok: true; smsDelivered: boolean }>("/api/v1/garage/verify/phone/request", {
    method: "POST",
  });
}

export function confirmGaragePhoneOtp(code: string): Promise<{ ok: true }> {
  return nestFetch<{ ok: true }>("/api/v1/garage/verify/phone/confirm", {
    method: "POST",
    body: JSON.stringify({ code }),
  });
}
