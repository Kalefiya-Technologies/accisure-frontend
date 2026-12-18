import { nestFetch } from "@/app/lib/nest-fetch";
import type {
  OfficialPoliceReport,
  PoliceInvestigation,
  PoliceInvestigationStatus,
} from "@/app/police/police-core";

const INVESTIGATIONS = "/api/v1/police/investigations";

const STATUS_FROM_SERVER: Record<string, PoliceInvestigationStatus> = {
  RECEIVED: "Received",
  UNDER_REVIEW: "Under Review",
  INVESTIGATION_REQUIRED: "Investigation Required",
  ASSIGNED: "Assigned",
  IN_PROGRESS: "Investigation In Progress",
  ADDITIONAL_INFO_REQUIRED: "Additional Information Required",
  COMPLETED: "Investigation Completed",
  REPORT_RECORDED: "Report Recorded",
  CLOSED: "Closed",
};

const STATUS_TO_SERVER = Object.fromEntries(
  Object.entries(STATUS_FROM_SERVER).map(([server, label]) => [label, server])
) as Record<PoliceInvestigationStatus, string>;

export function serverPoliceStatus(status: PoliceInvestigationStatus): string {
  return STATUS_TO_SERVER[status];
}

type NestReport = {
  reportNumber: string;
  issuingAuthority: string | null;
  issueDate: string;
  documentRef: string | null;
  documentRestricted?: boolean;
  recordedById: string | null;
  recordedAt: string | null;
  permitted?: boolean;
};

type NestCorrection = {
  reportNumber: string;
  issuingAuthority: string;
  issueDate: string;
  documentRef: string;
  recordedById: string;
  recordedAt: string;
};

type NestHistory = {
  id: string;
  action: string;
  note: string | null;
  actorId: string;
  createdAt: string;
};

/** Every view the API returns; fields a viewer may not see are absent or null. */
export type NestInvestigation = {
  access: "FULL" | "OPERATIONAL" | "PERMITTED";
  id: string;
  referenceNumber: string;
  accidentId: string;
  location?: string | null;
  summary?: string;
  status?: string;
  assignedOfficerId?: string | null;
  findingsPermitted?: boolean;
  findings?: string | null;
  findingsAuthorId?: string | null;
  findingsUpdatedAt?: string | null;
  report?: NestReport | null;
  reportCorrections?: NestCorrection[];
  history?: NestHistory[];
  createdById?: string;
  createdAt?: string;
  updatedAt: string;
};

type InvestigationList = { items: NestInvestigation[] };

const RESTRICTED = "Restricted";

function mapReport(report: NestReport): OfficialPoliceReport {
  return {
    reportNumber: report.reportNumber,
    issuingAuthority: report.issuingAuthority ?? "",
    issueDate: report.issueDate,
    documentRef: report.documentRef ?? RESTRICTED,
    recordedByAccountId: report.recordedById ?? "",
    recordedByName: "",
    recordedAt: report.recordedAt ?? "",
  };
}

export function mapInvestigation(row: NestInvestigation): PoliceInvestigation {
  const permitted = row.access === "PERMITTED";
  const history = [...(row.history ?? [])]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((entry) => ({
      id: entry.id,
      action: entry.action,
      note: entry.note ?? "",
      actorAccountId: entry.actorId,
      actorName: "",
      createdAt: entry.createdAt,
    }));
  return {
    id: row.id,
    access: row.access,
    referenceNumber: row.referenceNumber,
    accidentId: row.accidentId,
    accidentReference: row.accidentId,
    location: row.location ?? "",
    summary: row.summary ?? "Permitted police update.",
    status: (row.status && STATUS_FROM_SERVER[row.status]) || "Received",
    ...(row.assignedOfficerId
      ? { assignedOfficerAccountId: row.assignedOfficerId }
      : {}),
    ...(row.findings ? { findings: row.findings } : {}),
    ...(row.findingsAuthorId
      ? { findingsAuthorAccountId: row.findingsAuthorId }
      : {}),
    ...(row.findingsUpdatedAt
      ? { findingsUpdatedAt: row.findingsUpdatedAt }
      : {}),
    findingsPermittedToInsurers: permitted
      ? Boolean(row.findings)
      : Boolean(row.findingsPermitted),
    ...(row.report ? { officialReport: mapReport(row.report) } : {}),
    reportPermittedToInsurers: permitted
      ? Boolean(row.report)
      : Boolean(row.report?.permitted),
    reportCorrections: (row.reportCorrections ?? []).map((entry) => ({
      reportNumber: entry.reportNumber,
      issuingAuthority: entry.issuingAuthority,
      issueDate: entry.issueDate,
      documentRef: entry.documentRef,
      recordedByAccountId: entry.recordedById,
      recordedByName: "",
      recordedAt: entry.recordedAt,
    })),
    createdBy: row.createdById ?? "",
    createdAt: row.createdAt ?? row.updatedAt,
    updatedAt: row.updatedAt,
    history,
  };
}

export async function listInvestigations(): Promise<PoliceInvestigation[]> {
  const page = await nestFetch<InvestigationList>(`${INVESTIGATIONS}?limit=100`);
  return page.items.map(mapInvestigation);
}

function post(path: string, body: unknown) {
  return nestFetch<NestInvestigation>(`${INVESTIGATIONS}${path}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

function put(path: string, body: unknown) {
  return nestFetch<NestInvestigation>(`${INVESTIGATIONS}${path}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export async function referInvestigation(input: {
  accidentId: string;
  summary: string;
}): Promise<PoliceInvestigation> {
  return mapInvestigation(
    await post("", {
      accidentId: input.accidentId.trim(),
      summary: input.summary.trim(),
    })
  );
}

export async function assignInvestigationOfficer(id: string, officerId: string) {
  await post(`/${id}/assign`, { officerId });
}

export async function changeInvestigationStatus(
  id: string,
  status: PoliceInvestigationStatus
) {
  await post(`/${id}/status`, { status: serverPoliceStatus(status) });
}

export async function saveInvestigationFindings(id: string, findings: string) {
  await put(`/${id}/findings`, { findings: findings.trim() });
}

export async function saveInvestigationReport(
  id: string,
  input: {
    reportNumber: string;
    issuingAuthority: string;
    issueDate: string;
    documentRef: string;
  }
) {
  await put(`/${id}/report`, {
    reportNumber: input.reportNumber.trim(),
    issuingAuthority: input.issuingAuthority.trim(),
    issueDate: input.issueDate.trim(),
    documentRef: input.documentRef.trim(),
  });
}

export async function permitInvestigationMaterials(
  id: string,
  input: { findings?: boolean; report?: boolean }
) {
  await post(`/${id}/permit`, {
    ...(input.findings ? { findings: true } : {}),
    ...(input.report ? { report: true } : {}),
  });
}
