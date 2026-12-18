import { labels } from "@/app/lib/api-labels";
import { nestApiUrl } from "@/app/lib/backend-auth";
import { nestFetch } from "@/app/lib/nest-fetch";
import type {
  Garage,
  GarageQuote,
  GarageStatus,
  RepairJob,
  RepairStatus,
} from "@/app/lib/staff-workflow-core";

export type NestGarageStatus = "PENDING" | "APPROVED" | "SUSPENDED";
export type NestGarageVerificationStatus = "UNVERIFIED" | "VERIFIED" | "REJECTED";
export type NestRepairJobStatus = "QUOTE" | "SELECTION" | "REPAIR" | "REVIEW" | "COMPLETED";

export type NestGarage = {
  id: string;
  insurerId: string;
  name: string;
  city: string;
  region: string;
  phone: string;
  serviceCategories: string;
  status: NestGarageStatus;
  verificationStatus: NestGarageVerificationStatus;
  verificationNote: string;
  managerEmail: string | null;
  managerUserId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type NestQuote = {
  id: string;
  repairId: string;
  garageId: string;
  garageName: string;
  repairCost: string;
  spareParts: string;
  laborCost: string;
  estimatedCompletionTime: string;
  repairApproach: string;
  submittedAt: string;
};

export type NestRepair = {
  id: string;
  insurerId: string;
  claimId: string;
  claimReference: string;
  vehicleLabel: string;
  ownerName: string;
  damageSummary: string;
  status: NestRepairJobStatus;
  garageId: string | null;
  awardedQuoteId: string | null;
  estimateAmount: string | null;
  progressNotes: string;
  completionReport: string;
  finalInvoice: string;
  supportingEvidence: string;
  reviewNote: string;
  quotes: NestQuote[];
  competingQuoteCount?: number;
  createdAt: string;
  updatedAt: string;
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

export type GarageWithVerification = Garage & {
  verificationStatus?: NestGarageVerificationStatus;
  verificationNote?: string;
  managerEmail?: string | null;
  backendStatus?: NestGarageStatus;
};

export type RepairWithBackendMeta = RepairJob & {
  claimReference?: string;
  backendStatus?: NestRepairJobStatus;
  reviewNote?: string;
  competingQuoteCount?: number;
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

export function mapQuote(row: NestQuote): GarageQuote {
  return {
    id: row.id,
    repairId: row.repairId,
    garageId: row.garageId,
    repairCost: row.repairCost,
    spareParts: row.spareParts,
    laborCost: row.laborCost,
    estimatedCompletionTime: row.estimatedCompletionTime,
    repairApproach: row.repairApproach,
    submittedAt: row.submittedAt,
    submittedBy: row.garageName || row.garageId,
  };
}

export function mapRepair(row: NestRepair): {
  repair: RepairWithBackendMeta;
  quotes: GarageQuote[];
} {
  const status: RepairStatus =
    row.status === "QUOTE" && row.quotes.length > 0
      ? "Under Evaluation"
      : (REPAIR_STATUS.label(row.status) as RepairStatus);
  return {
    repair: {
      id: row.id,
      insurerId: row.insurerId,
      claimId: row.claimId,
      claimReference: row.claimReference,
      assessmentId: "",
      vehicle: row.vehicleLabel,
      owner: row.ownerName,
      damageSummary: row.damageSummary,
      garageId: row.garageId ?? "",
      awardedQuoteId: row.awardedQuoteId ?? "",
      awardedBy: "",
      awardedAt: "",
      estimateAmount: row.estimateAmount ?? "",
      tenderPublishedAt: row.createdAt,
      tenderPublishedBy: "",
      status,
      backendStatus: row.status,
      progressNotes: row.progressNotes,
      completionReport: row.completionReport,
      finalInvoice: row.finalInvoice,
      supportingEvidence: row.supportingEvidence,
      reviewNote: row.reviewNote,
      competingQuoteCount: row.competingQuoteCount,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      createdBy: row.insurerId,
    },
    quotes: row.quotes.map(mapQuote),
  };
}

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

export async function listCompanyRepairs() {
  const rows = await nestFetch<NestRepair[]>("/api/v1/company/repairs");
  const repairs: RepairWithBackendMeta[] = [];
  const quotes: GarageQuote[] = [];
  for (const row of rows) {
    const mapped = mapRepair(row);
    repairs.push(mapped.repair);
    quotes.push(...mapped.quotes);
  }
  return { repairs, quotes };
}

export async function createCompanyRepair(claimId: string, damageSummary: string) {
  return mapRepair(
    await nestFetch<NestRepair>("/api/v1/company/repairs", {
      method: "POST",
      body: JSON.stringify({ claimId, damageSummary }),
    })
  );
}

export async function selectCompanyRepairQuote(repairId: string, quoteId: string) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/company/repairs/${repairId}/select`, {
      method: "POST",
      body: JSON.stringify({ quoteId }),
    })
  );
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

export async function listGarageRepairs() {
  const rows = await nestFetch<NestRepair[]>("/api/v1/garage/repairs");
  const repairs: RepairWithBackendMeta[] = [];
  const quotes: GarageQuote[] = [];
  for (const row of rows) {
    const mapped = mapRepair(row);
    repairs.push(mapped.repair);
    quotes.push(...mapped.quotes);
  }
  return { repairs, quotes };
}

export async function submitGarageRepairQuote(
  repairId: string,
  input: {
    repairCost: string;
    spareParts: string;
    laborCost: string;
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

export async function startGarageRepair(repairId: string) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/start`, {
      method: "POST",
    })
  );
}

export async function recordGarageRepairProgress(repairId: string, notes: string) {
  return mapRepair(
    await nestFetch<NestRepair>(`/api/v1/garage/repairs/${repairId}/progress`, {
      method: "POST",
      body: JSON.stringify({ notes }),
    })
  );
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
