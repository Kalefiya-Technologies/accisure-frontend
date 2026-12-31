import { nestFetch, nestFetchBlob } from "@/app/lib/nest-fetch";
import type {
  OfficialPoliceReport,
  PoliceInvestigation,
  PoliceInvestigationSource,
  PoliceInvestigationStatus,
  PoliceLinkedInsurer,
} from "@/app/police/police-core";

const POLICE_BASE = "/api/v1/police";
const POLICE_INVESTIGATIONS = `${POLICE_BASE}/investigations`;
const COMPANY_POLICE_BASE = "/api/v1/company/police";
const PLATFORM_POLICE_ORGS = "/api/v1/platform/police/organizations";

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
  source?: PoliceInvestigationSource;
  policeOrganizationId?: string;
  policeOrganizationName?: string | null;
  accidentId: string | null;
  guestReportId?: string | null;
  plateNumbers?: string[];
  linkedInsurers?: PoliceLinkedInsurer[];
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

export type PoliceOrganizationSummary = {
  id: string;
  stationName: string;
  stationCode: string;
  region?: string | null;
  city?: string | null;
  subCityOrZone?: string | null;
  woreda?: string | null;
  address?: string | null;
  contactEmail?: string;
  contactPhone?: string | null;
  authorizationDocFileName?: string | null;
  authorizationDocMimeType?: string | null;
  rejectionReason?: string | null;
  status?: "PENDING" | "ACTIVE" | "REJECTED" | "SUSPENDED" | "INACTIVE";
  createdAt?: string;
  updatedAt?: string;
};

export type PoliceRoleCode =
  | "POLICE_ADMIN"
  | "TRAFFIC_POLICE"
  | "ACCIDENT_INVESTIGATOR";

export type PoliceOfficerSummary = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  employeeId: string | null;
  role: PoliceRoleCode;
  permissionOverrides: string[];
  effectivePermissions: string[];
  status: string;
  createdAt: string;
};

export type PoliceGuestReportItem = {
  id: string;
  referenceNumber: string;
  reporterName: string;
  reporterPhone: string;
  location: string;
  accidentDate: string;
  description: string;
  status: string;
  hasPhoto: boolean;
  createdAt: string;
  policeInvestigation: {
    id: string;
    referenceNumber: string;
    status: string;
    policeOrganizationId: string;
  } | null;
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
  const accidentReference =
    row.accidentId ||
    (row.source === "GUEST_REPORT"
      ? "Guest report"
      : row.source === "DIRECT_ROADSIDE"
        ? "Roadside case"
        : "—");
  return {
    id: row.id,
    access: row.access,
    referenceNumber: row.referenceNumber,
    ...(row.source ? { source: row.source } : {}),
    ...(row.policeOrganizationId
      ? { policeOrganizationId: row.policeOrganizationId }
      : {}),
    ...(row.policeOrganizationName
      ? { policeOrganizationName: row.policeOrganizationName }
      : {}),
    accidentId: row.accidentId ?? "",
    accidentReference,
    ...(row.guestReportId ? { guestReportId: row.guestReportId } : {}),
    ...(row.plateNumbers ? { plateNumbers: row.plateNumbers } : {}),
    ...(row.linkedInsurers ? { linkedInsurers: row.linkedInsurers } : {}),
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

// ---------------------------------------------------------------------------
// Police Portal APIs (/api/v1/police/*)
// ---------------------------------------------------------------------------

export async function listPolicePortalInvestigations(): Promise<PoliceInvestigation[]> {
  const page = await nestFetch<InvestigationList>(`${POLICE_INVESTIGATIONS}?limit=100`);
  return page.items.map(mapInvestigation);
}

export async function openDirectInvestigation(input: {
  location?: string;
  summary: string;
  plateNumbers?: string[];
}): Promise<PoliceInvestigation> {
  const created = await nestFetch<NestInvestigation>(POLICE_INVESTIGATIONS, {
    method: "POST",
    body: JSON.stringify({
      ...(input.location?.trim() ? { location: input.location.trim() } : {}),
      summary: input.summary.trim(),
      ...(input.plateNumbers?.length ? { plateNumbers: input.plateNumbers } : {}),
    }),
  });
  return mapInvestigation(created);
}

type RawPoliceOrg = {
  id: string;
  name?: string;
  stationName?: string;
  stationCode: string;
  region?: string | null;
  city?: string | null;
  subCityOrZone?: string | null;
  woreda?: string | null;
  address?: string | null;
  contactEmail?: string;
  contactPhone?: string | null;
  authorizationDocFileName?: string | null;
  authorizationDocMimeType?: string | null;
  rejectionReason?: string | null;
  status?: "PENDING" | "ACTIVE" | "REJECTED" | "SUSPENDED" | "INACTIVE";
  createdAt?: string;
  updatedAt?: string;
};

function mapPoliceOrg(raw: RawPoliceOrg): PoliceOrganizationSummary {
  return {
    id: raw.id,
    stationName: raw.stationName ?? raw.name ?? raw.stationCode,
    stationCode: raw.stationCode,
    region: raw.region ?? null,
    city: raw.city ?? null,
    subCityOrZone: raw.subCityOrZone ?? null,
    woreda: raw.woreda ?? null,
    address: raw.address ?? null,
    contactEmail: raw.contactEmail,
    contactPhone: raw.contactPhone ?? null,
    authorizationDocFileName: raw.authorizationDocFileName ?? null,
    authorizationDocMimeType: raw.authorizationDocMimeType ?? null,
    rejectionReason: raw.rejectionReason ?? null,
    status: raw.status,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

type RawPoliceOfficer = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  employeeId: string | null;
  role?: PoliceRoleCode;
  roles?: string[];
  permissionOverrides?: string[];
  effectivePermissions?: string[];
  status: string;
  createdAt: string;
};

function mapPoliceOfficer(raw: RawPoliceOfficer): PoliceOfficerSummary {
  const role: PoliceRoleCode =
    raw.role ??
    (raw.roles?.includes("POLICE_ADMIN")
      ? "POLICE_ADMIN"
      : raw.roles?.includes("ACCIDENT_INVESTIGATOR")
        ? "ACCIDENT_INVESTIGATOR"
        : "TRAFFIC_POLICE");
  return {
    id: raw.id,
    firstName: raw.firstName,
    lastName: raw.lastName,
    email: raw.email ?? "",
    phone: raw.phone ?? null,
    employeeId: raw.employeeId ?? null,
    role,
    permissionOverrides: raw.permissionOverrides ?? [],
    effectivePermissions: raw.effectivePermissions ?? [],
    status: raw.status,
    createdAt: raw.createdAt,
  };
}

export async function listPoliceOfficers(): Promise<PoliceOfficerSummary[]> {
  const res = await nestFetch<
    RawPoliceOfficer[] | { items: RawPoliceOfficer[] }
  >(`${POLICE_BASE}/officers`);
  const list = Array.isArray(res) ? res : res.items;
  return list.map(mapPoliceOfficer);
}

export async function createPoliceOfficer(input: {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  employeeId?: string;
  role?: PoliceRoleCode;
}): Promise<{ officer: PoliceOfficerSummary; temporaryPassword: string }> {
  const res = await nestFetch<{
    officer: RawPoliceOfficer;
    temporaryPassword: string;
  }>(`${POLICE_BASE}/officers`, {
    method: "POST",
    body: JSON.stringify({
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      email: input.email.trim(),
      phone: input.phone?.trim() || "",
      ...(input.role ? { role: input.role } : {}),
    }),
  });
  return {
    officer: mapPoliceOfficer(res.officer),
    temporaryPassword: res.temporaryPassword,
  };
}

export async function setPoliceOfficerStatus(
  officerId: string,
  status: "ACTIVE" | "SUSPENDED" | "INACTIVE"
): Promise<PoliceOfficerSummary> {
  return nestFetch<PoliceOfficerSummary>(
    `${POLICE_BASE}/officers/${officerId}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }
  );
}

export async function listPoliceGuestReports(
  status?: string
): Promise<PoliceGuestReportItem[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}&limit=50` : "?limit=50";
  const res = await nestFetch<{ items: PoliceGuestReportItem[] }>(
    `${POLICE_BASE}/guest-reports${qs}`
  );
  return res.items;
}

export async function openInvestigationFromGuestReport(
  guestReportId: string,
  input?: { summary?: string; plateNumbers?: string[] }
): Promise<PoliceInvestigation> {
  const created = await nestFetch<NestInvestigation>(
    `${POLICE_BASE}/guest-reports/${guestReportId}/open`,
    {
      method: "POST",
      body: JSON.stringify({
        ...(input?.summary?.trim() ? { summary: input.summary.trim() } : {}),
        ...(input?.plateNumbers?.length
          ? { plateNumbers: input.plateNumbers }
          : {}),
      }),
    }
  );
  return mapInvestigation(created);
}

export async function fetchGuestReportPhotoUrl(
  guestReportId: string
): Promise<string> {
  const blob = await nestFetchBlob(
    `${POLICE_BASE}/guest-reports/${guestReportId}/photo`
  );
  return URL.createObjectURL(blob);
}

function postPolice(path: string, body: unknown) {
  return nestFetch<NestInvestigation>(`${POLICE_INVESTIGATIONS}${path}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

function putPolice(path: string, body: unknown) {
  return nestFetch<NestInvestigation>(`${POLICE_INVESTIGATIONS}${path}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

export async function assignInvestigationOfficer(id: string, officerId: string) {
  await postPolice(`/${id}/assign`, { officerId });
}

export async function changeInvestigationStatus(
  id: string,
  status: PoliceInvestigationStatus
) {
  await postPolice(`/${id}/status`, { status: serverPoliceStatus(status) });
}

export async function saveInvestigationFindings(
  id: string,
  findings: string,
  plateNumbers?: string[]
) {
  await putPolice(`/${id}/findings`, {
    findings: findings.trim(),
    ...(plateNumbers ? { plateNumbers } : {}),
  });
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
  await putPolice(`/${id}/report`, {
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
  await postPolice(`/${id}/permit`, {
    ...(input.findings ? { findings: true } : {}),
    ...(input.report ? { report: true } : {}),
  });
}

// ---------------------------------------------------------------------------
// Company Portal APIs (/api/v1/company/police/*)
// ---------------------------------------------------------------------------

export async function listCompanyPoliceOrganizations(): Promise<
  PoliceOrganizationSummary[]
> {
  const res = await nestFetch<RawPoliceOrg[] | { items: RawPoliceOrg[] }>(
    `${COMPANY_POLICE_BASE}/organizations`
  );
  const list = Array.isArray(res) ? res : res.items;
  return list.map(mapPoliceOrg);
}

export async function listCompanyPoliceInvestigations(): Promise<
  PoliceInvestigation[]
> {
  const page = await nestFetch<InvestigationList>(
    `${COMPANY_POLICE_BASE}/investigations?limit=100`
  );
  return page.items.map(mapInvestigation);
}

export async function referInvestigation(input: {
  accidentId: string;
  policeOrganizationId: string;
  summary: string;
}): Promise<PoliceInvestigation> {
  const created = await nestFetch<NestInvestigation>(
    `${COMPANY_POLICE_BASE}/investigations`,
    {
      method: "POST",
      body: JSON.stringify({
        accidentId: input.accidentId.trim(),
        policeOrganizationId: input.policeOrganizationId.trim(),
        summary: input.summary.trim(),
      }),
    }
  );
  return mapInvestigation(created);
}

/** Backwards-compatible alias for company portal listing. */
export const listInvestigations = listCompanyPoliceInvestigations;

// ---------------------------------------------------------------------------
// Platform Admin APIs (/api/v1/platform/police/*)
// ---------------------------------------------------------------------------

export async function platformPoliceOrganizations(): Promise<
  PoliceOrganizationSummary[]
> {
  const res = await nestFetch<RawPoliceOrg[] | { items: RawPoliceOrg[] }>(
    PLATFORM_POLICE_ORGS
  );
  const list = Array.isArray(res) ? res : res.items;
  return list.map(mapPoliceOrg);
}

export async function registerPlatformPoliceOrganization(input: {
  stationName: string;
  stationCode: string;
  region?: string;
  city?: string;
  contactEmail: string;
  contactPhone?: string;
  adminFirstName: string;
  adminLastName: string;
  adminPhone?: string;
}): Promise<{
  organization: PoliceOrganizationSummary;
  administrator: {
    id: string;
    email: string;
    loginId: string;
    role: string;
    temporaryPassword: string;
  };
}> {
  const raw = await nestFetch<{
    organization: RawPoliceOrg;
    initialAdmin?: {
      id: string;
      email: string | null;
      phone: string | null;
      roles?: string[];
      temporaryPassword: string;
    };
    administrator?: {
      id: string;
      email: string;
      loginId: string;
      role: string;
      temporaryPassword: string;
    };
  }>(PLATFORM_POLICE_ORGS, {
    method: "POST",
    body: JSON.stringify({
      name: input.stationName.trim(),
      stationCode: input.stationCode.trim(),
      ...(input.region?.trim() ? { region: input.region.trim() } : {}),
      ...(input.city?.trim() ? { city: input.city.trim() } : {}),
      contactEmail: input.contactEmail.trim(),
      ...(input.contactPhone?.trim()
        ? { contactPhone: input.contactPhone.trim() }
        : {}),
      adminFirstName: input.adminFirstName.trim(),
      adminLastName: input.adminLastName.trim(),
      adminEmail: input.contactEmail.trim(),
      adminPhone: input.adminPhone?.trim() || input.contactPhone?.trim() || "",
    }),
  });
  const admin = raw.administrator ?? {
    id: raw.initialAdmin?.id ?? "",
    email: raw.initialAdmin?.email ?? "",
    loginId: raw.initialAdmin?.email ?? raw.initialAdmin?.phone ?? "",
    role: raw.initialAdmin?.roles?.[0] ?? "POLICE_ADMIN",
    temporaryPassword: raw.initialAdmin?.temporaryPassword ?? "",
  };
  return {
    organization: mapPoliceOrg(raw.organization),
    administrator: admin,
  };
}

export async function setPlatformPoliceStatus(
  id: string,
  status: "PENDING" | "ACTIVE" | "REJECTED" | "SUSPENDED" | "INACTIVE",
  rejectionReason?: string
): Promise<PoliceOrganizationSummary> {
  return nestFetch<PoliceOrganizationSummary>(
    `${PLATFORM_POLICE_ORGS}/${id}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({
        status,
        ...(rejectionReason?.trim() ? { rejectionReason: rejectionReason.trim() } : {}),
      }),
    }
  );
}

export async function fetchPlatformPoliceAuthorizationDocUrl(
  id: string
): Promise<string> {
  const blob = await nestFetchBlob(
    `${PLATFORM_POLICE_ORGS}/${id}/authorization-document`
  );
  return URL.createObjectURL(blob);
}

export async function setPoliceOfficerPermissions(
  officerId: string,
  permissions: string[]
): Promise<PoliceOfficerSummary> {
  const raw = await nestFetch<RawPoliceOfficer>(
    `${POLICE_BASE}/officers/${officerId}/permissions`,
    {
      method: "PATCH",
      body: JSON.stringify({ permissions }),
    }
  );
  return mapPoliceOfficer(raw);
}

export type PoliceEvidenceItem = {
  id: string;
  investigationId: string;
  title: string;
  notes: string | null;
  fileName: string;
  mimeType: string;
  createdAt: string;
};

export function listPoliceEvidence(
  investigationId: string
): Promise<PoliceEvidenceItem[]> {
  return nestFetch<PoliceEvidenceItem[]>(
    `${POLICE_INVESTIGATIONS}/${investigationId}/evidence`
  );
}

export function addPoliceEvidence(
  investigationId: string,
  input: {
    title: string;
    notes?: string;
    fileName: string;
    mimeType: "image/jpeg" | "image/png" | "application/pdf";
    fileBase64: string;
  }
): Promise<PoliceEvidenceItem> {
  return nestFetch<PoliceEvidenceItem>(
    `${POLICE_INVESTIGATIONS}/${investigationId}/evidence`,
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
}

export async function fetchPoliceEvidenceFileUrl(
  investigationId: string,
  evidenceId: string
): Promise<string> {
  const blob = await nestFetchBlob(
    `${POLICE_INVESTIGATIONS}/${investigationId}/evidence/${evidenceId}/file`
  );
  return URL.createObjectURL(blob);
}

export function removePoliceEvidence(
  investigationId: string,
  evidenceId: string
): Promise<{ ok: true }> {
  return nestFetch<{ ok: true }>(
    `${POLICE_INVESTIGATIONS}/${investigationId}/evidence/${evidenceId}`,
    { method: "DELETE" }
  );
}

export type PoliceWitnessStatementItem = {
  id: string;
  investigationId: string;
  witnessName: string;
  witnessPhone: string | null;
  witnessRole: string;
  statement: string;
  recordedAt: string;
};

export function listPoliceWitnessStatements(
  investigationId: string
): Promise<PoliceWitnessStatementItem[]> {
  return nestFetch<PoliceWitnessStatementItem[]>(
    `${POLICE_INVESTIGATIONS}/${investigationId}/witnesses`
  );
}

export function addPoliceWitnessStatement(
  investigationId: string,
  input: {
    witnessName: string;
    witnessPhone?: string;
    witnessRole?: string;
    statement: string;
  }
): Promise<PoliceWitnessStatementItem> {
  return nestFetch<PoliceWitnessStatementItem>(
    `${POLICE_INVESTIGATIONS}/${investigationId}/witnesses`,
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
}

export function removePoliceWitnessStatement(
  investigationId: string,
  statementId: string
): Promise<{ ok: true }> {
  return nestFetch<{ ok: true }>(
    `${POLICE_INVESTIGATIONS}/${investigationId}/witnesses/${statementId}`,
    { method: "DELETE" }
  );
}
