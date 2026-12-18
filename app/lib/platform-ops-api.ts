import { nestFetch } from "@/app/lib/nest-fetch";
import type {
  ComplianceIssue,
  ComplianceIssueSeverity,
  ComplianceIssueStatus,
  ComplianceNotice,
  ComplianceNoticeStatus,
  CorrectiveAction,
  CorrectiveActionStatus,
  PlatformComplianceState,
} from "@/app/lib/platform-compliance";
import type {
  CommunicationSettings,
  SystemSecuritySettings,
} from "@/app/lib/admin-governance";
import type { IntegrationCategory, IntegrationStatus, PlatformIntegration } from "@/app/lib/platform-integrations";

export type NestPlatformAnalytics = {
  applications: Record<string, number>;
  subscriptions: Record<string, number>;
  companies: { total: number; active: number; suspended: number };
  activation: { activated: number; invitationPending: number };
  openSupportTickets: number;
};

export type NestPlatformSettings = {
  security: SystemSecuritySettings;
  communication: CommunicationSettings;
};

export type NestAuditRow = {
  id: string;
  occurredAt: string;
  action: string;
  actorName: string;
  detail: string;
};

export type NestCompanyCompliance = {
  id: string;
  name: string;
  status: string;
  applicationReference: string | null;
  licenseVerification: string;
  documentReview: string;
  regulatoryStatus: string;
};

export type NestComplianceOverview = {
  companiesMonitored: number;
  actionRequired: number;
  openIssues: number;
  publishedNotices: number;
  openActions: number;
  overdueActions: number;
  companies: NestCompanyCompliance[];
};

const SEVERITY_UI: Record<string, ComplianceIssueSeverity> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  CRITICAL: "Critical",
};
const SEVERITY_API: Record<ComplianceIssueSeverity, string> = {
  Low: "LOW",
  Medium: "MEDIUM",
  High: "HIGH",
  Critical: "CRITICAL",
};
const ISSUE_UI: Record<string, ComplianceIssueStatus> = {
  OPEN: "Open",
  IN_PROGRESS: "In Progress",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};
const ISSUE_API: Record<ComplianceIssueStatus, string> = {
  Open: "OPEN",
  "In Progress": "IN_PROGRESS",
  Resolved: "RESOLVED",
  Closed: "CLOSED",
};
const NOTICE_UI: Record<string, ComplianceNoticeStatus> = {
  DRAFT: "Draft",
  PUBLISHED: "Published",
  ARCHIVED: "Archived",
};
const ACTION_UI: Record<string, CorrectiveActionStatus> = {
  PENDING: "Pending",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
  OVERDUE: "Overdue",
};
const ACTION_API: Record<CorrectiveActionStatus, string> = {
  Pending: "PENDING",
  "In Progress": "IN_PROGRESS",
  Completed: "COMPLETED",
  Overdue: "OVERDUE",
};

function mapIssue(row: {
  id: string;
  companyId: string;
  companyName: string;
  title: string;
  severity: string;
  status: string;
  dueAt: string;
  owner: string;
  summary: string;
  openedAt: string;
}): ComplianceIssue {
  return {
    ...row,
    severity: SEVERITY_UI[row.severity] ?? "Medium",
    status: ISSUE_UI[row.status] ?? "Open",
  };
}

function mapNotice(row: {
  id: string;
  title: string;
  audience: string;
  status: string;
  publishedAt: string | null;
  effectiveAt: string;
  body: string;
}): ComplianceNotice {
  return {
    ...row,
    status: NOTICE_UI[row.status] ?? "Draft",
  };
}

function mapAction(row: {
  id: string;
  issueId: string;
  companyName: string;
  title: string;
  status: string;
  owner: string;
  dueAt: string;
  updatedAt: string;
  notes: string;
}): CorrectiveAction {
  return {
    ...row,
    status: ACTION_UI[row.status] ?? "Pending",
  };
}

export function nestPlatformAnalytics() {
  return nestFetch<NestPlatformAnalytics>("/api/v1/platform/analytics");
}

export function nestPlatformIntegrations() {
  return nestFetch<PlatformIntegration[]>("/api/v1/platform/integrations");
}

export function nestPlatformSettings() {
  return nestFetch<NestPlatformSettings>("/api/v1/platform/settings");
}

export function nestUpdateSecuritySettings(body: Partial<SystemSecuritySettings>) {
  return nestFetch<NestPlatformSettings>("/api/v1/platform/settings/security", {
    method: "PATCH",
    body: JSON.stringify({
      minPasswordLength: body.minPasswordLength,
      requireEmailVerification: body.requireEmailVerification,
      allowSelfRegistration: body.allowSelfRegistration,
      sessionIdleTimeoutMinutes: body.sessionIdleTimeoutMinutes,
      auditLoggingEnabled: body.auditLoggingEnabled,
    }),
  });
}

export function nestUpdateCommunicationSettings(body: Partial<CommunicationSettings>) {
  return nestFetch<NestPlatformSettings>("/api/v1/platform/settings/communication", {
    method: "PATCH",
    body: JSON.stringify({
      inAppAlertsEnabled: body.inAppAlertsEnabled,
      emailNotificationsEnabled: body.emailNotificationsEnabled,
      smsAlertsEnabled: body.smsAlertsEnabled,
      overdueReminderDays: body.overdueReminderDays,
      customerVerificationAlerts: body.customerVerificationAlerts,
      claimStatusAlerts: body.claimStatusAlerts,
      securityAuditAlerts: body.securityAuditAlerts,
    }),
  });
}

export function nestPlatformAudit() {
  return nestFetch<NestAuditRow[]>("/api/v1/platform/audit");
}

export function nestComplianceOverview() {
  return nestFetch<NestComplianceOverview>("/api/v1/platform/compliance");
}

export function nestCompanyCompliance() {
  return nestFetch<NestCompanyCompliance[]>("/api/v1/platform/compliance/companies");
}

export async function nestComplianceState(): Promise<PlatformComplianceState> {
  const [issues, notices, correctiveActions] = await Promise.all([
    nestFetch<Parameters<typeof mapIssue>[0][]>("/api/v1/platform/compliance/issues"),
    nestFetch<Parameters<typeof mapNotice>[0][]>("/api/v1/platform/compliance/notices"),
    nestFetch<Parameters<typeof mapAction>[0][]>("/api/v1/platform/compliance/corrective-actions"),
  ]);
  return {
    issues: issues.map(mapIssue),
    notices: notices.map(mapNotice),
    correctiveActions: correctiveActions.map(mapAction),
  };
}

export async function nestUpsertIssue(input: {
  id?: string;
  companyId: string;
  title: string;
  severity: ComplianceIssueSeverity;
  status?: ComplianceIssueStatus;
  dueAt: string;
  owner: string;
  summary: string;
}) {
  return mapIssue(
    await nestFetch("/api/v1/platform/compliance/issues", {
      method: "POST",
      body: JSON.stringify({
        ...input,
        severity: SEVERITY_API[input.severity],
        status: input.status ? ISSUE_API[input.status] : undefined,
      }),
    })
  );
}

export async function nestSetIssueStatus(id: string, status: ComplianceIssueStatus) {
  return mapIssue(
    await nestFetch(`/api/v1/platform/compliance/issues/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: ISSUE_API[status] }),
    })
  );
}

export async function nestUpsertNotice(input: {
  id?: string;
  title: string;
  audience: string;
  status?: ComplianceNoticeStatus;
  effectiveAt: string;
  body: string;
  publish?: boolean;
}) {
  return mapNotice(
    await nestFetch("/api/v1/platform/compliance/notices", {
      method: "POST",
      body: JSON.stringify(input),
    })
  );
}

export async function nestUpsertCorrectiveAction(input: {
  id?: string;
  issueId: string;
  title: string;
  status?: CorrectiveActionStatus;
  owner: string;
  dueAt: string;
  notes?: string;
}) {
  return mapAction(
    await nestFetch("/api/v1/platform/compliance/corrective-actions", {
      method: "POST",
      body: JSON.stringify({
        ...input,
        status: input.status ? ACTION_API[input.status] : undefined,
      }),
    })
  );
}

export async function nestSetCorrectiveActionStatus(
  id: string,
  status: CorrectiveActionStatus
) {
  return mapAction(
    await nestFetch(`/api/v1/platform/compliance/corrective-actions/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status: ACTION_API[status] }),
    })
  );
}

export const APPLICATION_STATUS_LABEL: Record<string, string> = {
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under Review",
  MORE_INFO_REQUESTED: "Additional Documents Requested",
  APPROVED: "Approved",
  REJECTED: "Rejected",
};

export const SUBSCRIPTION_ANALYTICS_LABEL: Record<string, string> = {
  TRIALING: "Trial",
  ACTIVE: "Current",
  PAST_DUE: "Past Due",
  CANCELED: "Cancelled",
};

export type { IntegrationCategory, IntegrationStatus };
