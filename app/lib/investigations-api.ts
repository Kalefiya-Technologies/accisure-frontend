import { labels } from "@/app/lib/api-labels";
import { nestFetch } from "@/app/lib/nest-fetch";
import type {
  FraudCase,
  FraudOutcome,
  InvestigationStatus,
} from "@/app/lib/staff-workflow-core";

export type NestInvestigationStatus =
  | "FLAGGED"
  | "ASSIGNED"
  | "UNDER_INVESTIGATION"
  | "AWAITING_EVIDENCE"
  | "REPORT_SUBMITTED"
  | "CLOSED";

export type NestFraudOutcome = "OPEN" | "CLEARED" | "CONFIRMED_RISK" | "ESCALATED";

export type NestInvestigation = {
  id: string;
  referenceNumber: string;
  claimId: string;
  claimReference: string;
  reasons: string;
  notes: string;
  riskIndicators: string;
  findings: string;
  status: NestInvestigationStatus;
  outcome: NestFraudOutcome;
  assignedInvestigator: { id: string; name: string } | null;
  assignedBy: { id: string; name: string } | null;
  assignedAt: string | null;
  flaggedBy: { id: string; name: string };
  reportSubmittedBy: { id: string; name: string } | null;
  reportSubmittedAt: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type FraudCaseView = FraudCase & {
  referenceNumber?: string;
  claimReference?: string;
  assignedInvestigatorName?: string;
  reportSubmittedById?: string;
};

const STATUS = labels({
  FLAGGED: "Flagged",
  ASSIGNED: "Assigned",
  UNDER_INVESTIGATION: "Under Investigation",
  AWAITING_EVIDENCE: "Awaiting Evidence",
  REPORT_SUBMITTED: "Report Submitted",
  CLOSED: "Closed",
} as const);

const OUTCOME = labels({
  OPEN: "Open",
  CLEARED: "Cleared",
  CONFIRMED_RISK: "Confirmed risk",
  ESCALATED: "Escalated",
} as const);

export function mapInvestigation(row: NestInvestigation): FraudCaseView {
  return {
    id: row.id,
    claimId: row.claimId,
    reasons: row.reasons,
    notes: row.notes,
    riskIndicators: row.riskIndicators,
    findings: row.findings,
    investigationStatus: STATUS.label(row.status) as InvestigationStatus,
    assignedInvestigatorId: row.assignedInvestigator?.id ?? "",
    assignedBy: row.assignedBy?.id ?? "",
    assignedAt: row.assignedAt ?? "",
    reportSubmittedAt: row.reportSubmittedAt ?? "",
    outcome: OUTCOME.label(row.outcome) as FraudOutcome,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    createdBy: row.flaggedBy.id,
    referenceNumber: row.referenceNumber,
    claimReference: row.claimReference,
    assignedInvestigatorName: row.assignedInvestigator?.name,
    reportSubmittedById: row.reportSubmittedBy?.id,
  };
}

export async function listInvestigations(): Promise<FraudCaseView[]> {
  return (await nestFetch<NestInvestigation[]>("/api/v1/company/investigations")).map(
    mapInvestigation
  );
}

export function listEligibleInvestigators() {
  return nestFetch<Array<{ id: string; name: string }>>(
    "/api/v1/company/investigations/investigators"
  );
}

export async function flagClaimInvestigation(input: {
  claimId: string;
  reasons: string;
  notes?: string;
  riskIndicators?: string;
}): Promise<FraudCaseView> {
  return mapInvestigation(
    await nestFetch<NestInvestigation>("/api/v1/company/investigations", {
      method: "POST",
      body: JSON.stringify(input),
    })
  );
}

export async function assignCaseInvestigator(
  id: string,
  input: { investigatorId: string; note: string; expectedUpdatedAt: string }
): Promise<FraudCaseView> {
  return mapInvestigation(
    await nestFetch<NestInvestigation>(`/api/v1/company/investigations/${id}/assign`, {
      method: "POST",
      body: JSON.stringify(input),
    })
  );
}

export async function progressInvestigation(
  id: string,
  input: {
    action: "start" | "await_evidence" | "resume";
    note: string;
    expectedUpdatedAt: string;
  }
): Promise<FraudCaseView> {
  return mapInvestigation(
    await nestFetch<NestInvestigation>(`/api/v1/company/investigations/${id}/progress`, {
      method: "POST",
      body: JSON.stringify(input),
    })
  );
}

export async function submitCaseReport(
  id: string,
  input: { findings: string; note: string; expectedUpdatedAt: string }
): Promise<FraudCaseView> {
  return mapInvestigation(
    await nestFetch<NestInvestigation>(`/api/v1/company/investigations/${id}/report`, {
      method: "POST",
      body: JSON.stringify(input),
    })
  );
}

export async function returnCaseReport(
  id: string,
  input: { note: string; expectedUpdatedAt: string }
): Promise<FraudCaseView> {
  return mapInvestigation(
    await nestFetch<NestInvestigation>(`/api/v1/company/investigations/${id}/return`, {
      method: "POST",
      body: JSON.stringify(input),
    })
  );
}

export async function recordCaseOutcome(
  id: string,
  input: {
    outcome: Exclude<FraudOutcome, "Open">;
    note: string;
    expectedUpdatedAt: string;
  }
): Promise<FraudCaseView> {
  return mapInvestigation(
    await nestFetch<NestInvestigation>(`/api/v1/company/investigations/${id}/outcome`, {
      method: "POST",
      body: JSON.stringify({
        outcome: OUTCOME.code(input.outcome),
        note: input.note,
        expectedUpdatedAt: input.expectedUpdatedAt,
      }),
    })
  );
}

export async function dismissCase(
  id: string,
  input: { note: string; expectedUpdatedAt: string }
): Promise<FraudCaseView> {
  return mapInvestigation(
    await nestFetch<NestInvestigation>(`/api/v1/company/investigations/${id}/dismiss`, {
      method: "POST",
      body: JSON.stringify(input),
    })
  );
}
