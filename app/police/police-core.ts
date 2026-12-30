export type PoliceInvestigationStatus =
  | "Received"
  | "Under Review"
  | "Investigation Required"
  | "Assigned"
  | "Investigation In Progress"
  | "Additional Information Required"
  | "Investigation Completed"
  | "Report Recorded"
  | "Closed";

export const POLICE_INVESTIGATION_STATUSES: PoliceInvestigationStatus[] = [
  "Received",
  "Under Review",
  "Investigation Required",
  "Assigned",
  "Investigation In Progress",
  "Additional Information Required",
  "Investigation Completed",
  "Report Recorded",
  "Closed",
];

export interface OfficialPoliceReport {
  reportNumber: string;
  issuingAuthority: string;
  issueDate: string;
  documentRef: string;
  recordedByAccountId: string;
  recordedByName: string;
  recordedAt: string;
}

export type PoliceInvestigationSource =
  | "INSURER_REFERRAL"
  | "DIRECT_ROADSIDE"
  | "GUEST_REPORT";

export interface PoliceLinkedInsurer {
  id: string;
  insurerId: string;
  companyName: string;
  reason: "REFERRING_INSURER" | "PLATE_MATCH";
  matchedPlate: string | null;
  createdAt: string;
}

export interface PoliceInvestigation {
  id: string;
  /** Set on server records: the API already limited this record to what the viewer may see. */
  access?: "FULL" | "OPERATIONAL" | "PERMITTED";
  referenceNumber: string;
  source?: PoliceInvestigationSource;
  policeOrganizationId?: string;
  policeOrganizationName?: string;
  accidentId: string;
  accidentReference: string;
  guestReportId?: string;
  plateNumbers?: string[];
  linkedInsurers?: PoliceLinkedInsurer[];
  location: string;
  summary: string;
  status: PoliceInvestigationStatus;
  assignedOfficerAccountId?: string;
  assignedOfficerName?: string;
  findings?: string;
  findingsAuthorAccountId?: string;
  findingsAuthorName?: string;
  findingsUpdatedAt?: string;
  /** Officer must explicitly permit insurer access. Hidden by default. */
  findingsPermittedToInsurers?: boolean;
  officialReport?: OfficialPoliceReport;
  reportPermittedToInsurers?: boolean;
  /** Prior official reports kept when an authorized officer corrects the record. */
  reportCorrections?: OfficialPoliceReport[];
  /** AcciSure never auto-fills legal fault. */
  legalFaultDecision?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  history: {
    id: string;
    action: string;
    note: string;
    actorAccountId: string;
    actorName: string;
    createdAt: string;
  }[];
}

export interface PoliceState {
  investigations: PoliceInvestigation[];
}

export const EMPTY_POLICE: PoliceState = { investigations: [] };

export interface PoliceCreateInput {
  accidentId: string;
  accidentReference: string;
  policeOrganizationId?: string;
  location: string;
  summary: string;
}

export type PoliceActor = {
  accountId: string;
  name?: string;
  insurerId?: string;
  roles?: string[];
  permissions?: string[];
};

function hasPermission(actor: PoliceActor, permission: string) {
  return Boolean(actor.permissions?.includes(permission));
}

function historyEntry(
  actor: PoliceActor,
  action: string,
  note: string,
  now: string
) {
  return {
    id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    action,
    note,
    actorAccountId: actor.accountId,
    actorName: actor.name?.trim() || actor.accountId,
    createdAt: now,
  };
}

export function createPoliceInvestigation(
  state: PoliceState,
  actor: PoliceActor,
  input: PoliceCreateInput,
  now: string
): { state: PoliceState; id?: string; error?: string } {
  if (
    !hasPermission(actor, "police:refer") &&
    !hasPermission(actor, "police:investigate")
  ) {
    return { state, error: "Missing permission: police:refer" };
  }
  if (!input.accidentId.trim() || !input.accidentReference.trim()) {
    return { state, error: "Accident reference is required." };
  }
  if (input.summary.trim().length < 10) {
    return { state, error: "Summary must be at least 10 characters." };
  }
  const accidentId = input.accidentId.trim();
  if (
    state.investigations.some(
      (entry) => entry.accidentId === accidentId && entry.status !== "Closed"
    )
  ) {
    return {
      state,
      error: "This accident already has an open police investigation.",
    };
  }
  const sequence = state.investigations.length + 1;
  const investigation: PoliceInvestigation = {
    id: `police-${sequence}`,
    referenceNumber: `POL-${String(sequence).padStart(3, "0")}`,
    accidentId,
    accidentReference: input.accidentReference.trim(),
    location: input.location.trim(),
    summary: input.summary.trim(),
    status: "Received",
    legalFaultDecision: undefined,
    createdBy: actor.accountId,
    createdAt: now,
    updatedAt: now,
    history: [
      historyEntry(actor, "received", "Investigation opened from an accident referral.", now),
    ],
  };
  return {
    id: investigation.id,
    state: { investigations: [investigation, ...state.investigations] },
  };
}

export function listPoliceInvestigations(state: PoliceState, actor: PoliceActor) {
  if (!hasPermission(actor, "police:view")) return [];
  return state.investigations;
}

export function presentPoliceInvestigation(
  record: PoliceInvestigation,
  actor: PoliceActor
): PoliceInvestigation | undefined {
  if (record.access) return record;
  const operationalOnly =
    hasPermission(actor, "police:view") &&
    !hasPermission(actor, "police:investigate") &&
    !hasPermission(actor, "police:record-report");
  if (operationalOnly) {
    return {
      ...record,
      findings: undefined,
      findingsAuthorAccountId: undefined,
      findingsAuthorName: undefined,
      findingsUpdatedAt: undefined,
      legalFaultDecision: undefined,
      officialReport: record.officialReport
        ? { ...record.officialReport, documentRef: "Restricted" }
        : undefined,
      history: record.history.map((entry) =>
        entry.action === "findings" || entry.action === "official-report"
          ? { ...entry, note: "Restricted operational entry." }
          : entry
      ),
    };
  }
  if (hasPermission(actor, "police:view")) {
    return { ...record, legalFaultDecision: undefined };
  }
  const findingsShared = Boolean(
    record.findingsPermittedToInsurers && record.findings
  );
  const reportShared = Boolean(
    record.reportPermittedToInsurers && record.officialReport
  );
  if (!findingsShared && !reportShared) return undefined;
  if (
    !hasPermission(actor, "accident:view") &&
    !hasPermission(actor, "claim:view")
  ) {
    return undefined;
  }
  return {
    ...record,
    summary: `Permitted police update for ${record.accidentReference}.`,
    findings: findingsShared ? record.findings : undefined,
    findingsAuthorAccountId: findingsShared
      ? record.findingsAuthorAccountId
      : undefined,
    findingsAuthorName: findingsShared ? record.findingsAuthorName : undefined,
    findingsUpdatedAt: findingsShared ? record.findingsUpdatedAt : undefined,
    officialReport: reportShared ? record.officialReport : undefined,
    history: [],
    legalFaultDecision: undefined,
    reportCorrections: [],
  };
}

export function assignPoliceInvestigation(
  state: PoliceState,
  actor: PoliceActor,
  id: string,
  assignment: { officerAccountId: string; officerName: string },
  now: string
): { state: PoliceState; error?: string } {
  if (!hasPermission(actor, "police:investigate")) {
    return { state, error: "Missing permission: police:investigate" };
  }
  if (!assignment.officerAccountId.trim() || !assignment.officerName.trim()) {
    return { state, error: "Assigned officer is required." };
  }
  if (!state.investigations.some((entry) => entry.id === id)) {
    return { state, error: "Investigation not found." };
  }
  return {
    state: {
      investigations: state.investigations.map((entry) =>
        entry.id === id
          ? {
              ...entry,
              status: "Assigned" as const,
              assignedOfficerAccountId: assignment.officerAccountId.trim(),
              assignedOfficerName: assignment.officerName.trim(),
              updatedAt: now,
              history: [
                historyEntry(
                  actor,
                  "assigned",
                  `Assigned to ${assignment.officerName.trim()}.`,
                  now
                ),
                ...entry.history,
              ],
            }
          : entry
      ),
    },
  };
}

export function updatePoliceInvestigationStatus(
  state: PoliceState,
  actor: PoliceActor,
  id: string,
  status: PoliceInvestigationStatus,
  now: string
): { state: PoliceState; error?: string } {
  if (!hasPermission(actor, "police:investigate")) {
    return { state, error: "Missing permission: police:investigate" };
  }
  const current = state.investigations.find((entry) => entry.id === id);
  if (!current) return { state, error: "Investigation not found." };
  if (status === "Report Recorded" && !current.officialReport) {
    return {
      state,
      error:
        "Record the official report number, issuing authority, issue date, and document before Report Recorded.",
    };
  }
  if (
    status === "Closed" &&
    current.status !== "Report Recorded" &&
    current.status !== "Investigation Completed" &&
    current.status !== "Closed"
  ) {
    return {
      state,
      error: "Close only after investigation is completed or an official report is recorded.",
    };
  }
  return {
    state: {
      investigations: state.investigations.map((entry) =>
        entry.id === id
          ? {
              ...entry,
              status,
              updatedAt: now,
              history: [
                historyEntry(actor, "status", `Status changed to ${status}.`, now),
                ...entry.history,
              ],
            }
          : entry
      ),
    },
  };
}

export function updatePoliceFindings(
  state: PoliceState,
  actor: PoliceActor,
  id: string,
  findings: string,
  now: string
): { state: PoliceState; error?: string } {
  if (!hasPermission(actor, "police:investigate")) {
    return { state, error: "Missing permission: police:investigate" };
  }
  if (findings.trim().length < 10) {
    return { state, error: "Findings must be at least 10 characters." };
  }
  if (!state.investigations.some((entry) => entry.id === id)) {
    return { state, error: "Investigation not found." };
  }
  return {
    state: {
      investigations: state.investigations.map((entry) =>
        entry.id === id
          ? {
              ...entry,
              findings: findings.trim(),
              findingsAuthorAccountId: actor.accountId,
              findingsAuthorName: actor.name?.trim() || actor.accountId,
              findingsUpdatedAt: now,
              updatedAt: now,
              history: [
                historyEntry(actor, "findings", "Investigation findings updated.", now),
                ...entry.history,
              ],
            }
          : entry
      ),
    },
  };
}

export function recordOfficialPoliceReport(
  state: PoliceState,
  actor: PoliceActor,
  id: string,
  input: {
    reportNumber: string;
    issuingAuthority: string;
    issueDate: string;
    documentRef: string;
  },
  now: string
): { state: PoliceState; error?: string } {
  if (!hasPermission(actor, "police:record-report")) {
    return { state, error: "Missing permission: police:record-report" };
  }
  if (
    !input.reportNumber.trim() ||
    !input.issuingAuthority.trim() ||
    !input.issueDate.trim() ||
    !input.documentRef.trim()
  ) {
    return {
      state,
      error: "Official report number, issuing authority, issue date, and document are required.",
    };
  }
  if (!state.investigations.some((entry) => entry.id === id)) {
    return { state, error: "Investigation not found." };
  }
  const officialReport: OfficialPoliceReport = {
    reportNumber: input.reportNumber.trim(),
    issuingAuthority: input.issuingAuthority.trim(),
    issueDate: input.issueDate.trim(),
    documentRef: input.documentRef.trim(),
    recordedByAccountId: actor.accountId,
    recordedByName: actor.name?.trim() || actor.accountId,
    recordedAt: now,
  };
  return {
    state: {
      investigations: state.investigations.map((entry) => {
        if (entry.id !== id) return entry;
        const previous = entry.officialReport;
        const note = previous
          ? `Corrected official report ${previous.reportNumber} (${previous.issuingAuthority}, ${previous.issueDate}, ${previous.documentRef}) to ${officialReport.reportNumber} (${officialReport.issuingAuthority}, ${officialReport.issueDate}, ${officialReport.documentRef}).`
          : `Official report ${officialReport.reportNumber} recorded by ${officialReport.recordedByName}.`;
        return {
          ...entry,
          officialReport,
          reportCorrections: previous
            ? [previous, ...(entry.reportCorrections ?? [])]
            : entry.reportCorrections ?? [],
          status: "Report Recorded" as const,
          updatedAt: now,
          history: [historyEntry(actor, "official-report", note, now), ...entry.history],
        };
      }),
    },
  };
}

export function permitPoliceMaterials(
  state: PoliceState,
  actor: PoliceActor,
  id: string,
  input: { findings?: boolean; report?: boolean },
  now: string
): { state: PoliceState; error?: string } {
  if (
    !hasPermission(actor, "police:investigate") &&
    !hasPermission(actor, "police:record-report")
  ) {
    return { state, error: "Missing permission: police:investigate" };
  }
  const current = state.investigations.find((entry) => entry.id === id);
  if (!current) return { state, error: "Investigation not found." };
  if (input.findings && !current.findings?.trim()) {
    return { state, error: "Record findings before permitting them." };
  }
  if (input.report && !current.officialReport) {
    return { state, error: "Record the official report before permitting it." };
  }
  if (!input.findings && !input.report) {
    return { state, error: "Choose findings or the official report to permit." };
  }
  const note = [
    input.findings ? "Findings permitted to relevant insurers." : "",
    input.report ? "Official report permitted to relevant insurers." : "",
  ]
    .filter(Boolean)
    .join(" ");
  return {
    state: {
      investigations: state.investigations.map((entry) =>
        entry.id === id
          ? {
              ...entry,
              findingsPermittedToInsurers:
                input.findings ? true : entry.findingsPermittedToInsurers,
              reportPermittedToInsurers:
                input.report ? true : entry.reportPermittedToInsurers,
              updatedAt: now,
              history: [historyEntry(actor, "permit", note, now), ...entry.history],
            }
          : entry
      ),
    },
  };
}

export function closePoliceInvestigation(
  state: PoliceState,
  actor: PoliceActor,
  id: string,
  now: string
): { state: PoliceState; error?: string } {
  return updatePoliceInvestigationStatus(state, actor, id, "Closed", now);
}
