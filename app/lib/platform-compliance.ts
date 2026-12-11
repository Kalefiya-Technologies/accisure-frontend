"use client";

export type ComplianceIssueSeverity = "Low" | "Medium" | "High" | "Critical";
export type ComplianceIssueStatus = "Open" | "In Progress" | "Resolved" | "Closed";
export type ComplianceNoticeStatus = "Draft" | "Published" | "Archived";
export type CorrectiveActionStatus =
  | "Pending"
  | "In Progress"
  | "Completed"
  | "Overdue";

export interface ComplianceIssue {
  id: string;
  companyId: string;
  companyName: string;
  title: string;
  severity: ComplianceIssueSeverity;
  status: ComplianceIssueStatus;
  openedAt: string;
  dueAt: string;
  owner: string;
  summary: string;
}

export interface ComplianceNotice {
  id: string;
  title: string;
  audience: string;
  status: ComplianceNoticeStatus;
  publishedAt: string | null;
  effectiveAt: string;
  body: string;
}

export interface CorrectiveAction {
  id: string;
  issueId: string;
  companyName: string;
  title: string;
  status: CorrectiveActionStatus;
  owner: string;
  dueAt: string;
  updatedAt: string;
  notes: string;
}

export interface PlatformComplianceState {
  issues: ComplianceIssue[];
  notices: ComplianceNotice[];
  correctiveActions: CorrectiveAction[];
}

const STORAGE_KEY = "accisure.platformCompliance.v2";

const EMPTY_STATE: PlatformComplianceState = {
  issues: [],
  notices: [],
  correctiveActions: [],
};

function writeState(state: PlatformComplianceState): PlatformComplianceState {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }
  return state;
}

export function readPlatformCompliance(): PlatformComplianceState {
  if (typeof window === "undefined" || !window.localStorage) {
    return { ...EMPTY_STATE };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return writeState({ ...EMPTY_STATE });
    const parsed = JSON.parse(raw) as Partial<PlatformComplianceState>;
    return {
      issues: Array.isArray(parsed.issues) ? parsed.issues : [],
      notices: Array.isArray(parsed.notices) ? parsed.notices : [],
      correctiveActions: Array.isArray(parsed.correctiveActions)
        ? parsed.correctiveActions
        : [],
    };
  } catch {
    return { ...EMPTY_STATE };
  }
}

export function upsertComplianceIssue(
  input: Omit<ComplianceIssue, "id" | "openedAt"> & { id?: string }
): PlatformComplianceState {
  const state = readPlatformCompliance();
  if (input.id) {
    return writeState({
      ...state,
      issues: state.issues.map((issue) =>
        issue.id === input.id
          ? {
              ...issue,
              ...input,
              id: issue.id,
              openedAt: issue.openedAt,
            }
          : issue
      ),
    });
  }
  const id = `ISS-${Date.now().toString(36).toUpperCase()}`;
  return writeState({
    ...state,
    issues: [
      {
        id,
        openedAt: new Date().toISOString(),
        companyId: input.companyId,
        companyName: input.companyName,
        title: input.title.trim(),
        severity: input.severity,
        status: input.status,
        dueAt: input.dueAt,
        owner: input.owner.trim(),
        summary: input.summary.trim(),
      },
      ...state.issues,
    ],
  });
}

export function setComplianceIssueStatus(
  id: string,
  status: ComplianceIssueStatus
): PlatformComplianceState {
  const state = readPlatformCompliance();
  return writeState({
    ...state,
    issues: state.issues.map((issue) =>
      issue.id === id ? { ...issue, status } : issue
    ),
  });
}

export function upsertComplianceNotice(
  input: Omit<ComplianceNotice, "id" | "publishedAt"> & {
    id?: string;
    publish?: boolean;
  }
): PlatformComplianceState {
  const state = readPlatformCompliance();
  const now = new Date().toISOString();
  if (input.id) {
    return writeState({
      ...state,
      notices: state.notices.map((notice) =>
        notice.id === input.id
          ? {
              ...notice,
              title: input.title.trim(),
              audience: input.audience.trim(),
              status: input.publish ? "Published" : input.status,
              publishedAt:
                input.publish || input.status === "Published"
                  ? notice.publishedAt ?? now
                  : null,
              effectiveAt: input.effectiveAt,
              body: input.body.trim(),
            }
          : notice
      ),
    });
  }
  const id = `NTC-${Date.now().toString(36).toUpperCase()}`;
  const status: ComplianceNoticeStatus = input.publish ? "Published" : input.status;
  return writeState({
    ...state,
    notices: [
      {
        id,
        title: input.title.trim(),
        audience: input.audience.trim(),
        status,
        publishedAt: status === "Published" ? now : null,
        effectiveAt: input.effectiveAt,
        body: input.body.trim(),
      },
      ...state.notices,
    ],
  });
}

export function upsertCorrectiveAction(
  input: Omit<CorrectiveAction, "id" | "updatedAt"> & { id?: string }
): PlatformComplianceState {
  const state = readPlatformCompliance();
  const now = new Date().toISOString();
  if (input.id) {
    return writeState({
      ...state,
      correctiveActions: state.correctiveActions.map((action) =>
        action.id === input.id
          ? {
              ...action,
              ...input,
              id: action.id,
              updatedAt: now,
              title: input.title.trim(),
              owner: input.owner.trim(),
              notes: input.notes.trim(),
            }
          : action
      ),
    });
  }
  const id = `CA-${Date.now().toString(36).toUpperCase()}`;
  return writeState({
    ...state,
    correctiveActions: [
      {
        id,
        updatedAt: now,
        issueId: input.issueId,
        companyName: input.companyName.trim(),
        title: input.title.trim(),
        status: input.status,
        owner: input.owner.trim(),
        dueAt: input.dueAt,
        notes: input.notes.trim(),
      },
      ...state.correctiveActions,
    ],
  });
}

export function setCorrectiveActionStatus(
  id: string,
  status: CorrectiveActionStatus
): PlatformComplianceState {
  const state = readPlatformCompliance();
  return writeState({
    ...state,
    correctiveActions: state.correctiveActions.map((action) =>
      action.id === id
        ? { ...action, status, updatedAt: new Date().toISOString() }
        : action
    ),
  });
}

export function complianceOverviewCounts(state: PlatformComplianceState) {
  return {
    openIssues: state.issues.filter(
      (issue) => issue.status === "Open" || issue.status === "In Progress"
    ).length,
    publishedNotices: state.notices.filter((notice) => notice.status === "Published")
      .length,
    openActions: state.correctiveActions.filter(
      (action) =>
        action.status === "Pending" ||
        action.status === "In Progress" ||
        action.status === "Overdue"
    ).length,
    overdueActions: state.correctiveActions.filter(
      (action) => action.status === "Overdue"
    ).length,
  };
}
