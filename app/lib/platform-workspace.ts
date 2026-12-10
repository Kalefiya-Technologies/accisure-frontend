export type WorkspaceStatus = "Active" | "Suspended";
export type SubscriptionBillingStatus = "Current" | "Past Due" | "Trial";
export type SubscriptionDisplayStatus = "Active" | "Trial" | "Past Due" | "Suspended";
export type SubscriptionPlan = "Starter" | "Professional" | "Enterprise";

export interface BillingHistoryEntry {
  id: string;
  at: string;
  summary: string;
}
export type WorkspaceHealth =
  | "Active"
  | "Invitation Pending"
  | "Activation Incomplete"
  | "Suspended";
export type CompanyAdministratorStatus =
  | "Active"
  | "Invitation Pending"
  | "Not Invited";
export type ComplianceCheckStatus =
  | "Verified"
  | "In Review"
  | "Action Required"
  | "Not Started";

export interface CompanyCompliance {
  licenseVerification: ComplianceCheckStatus;
  documentReview: ComplianceCheckStatus;
  regulatoryStatus: ComplianceCheckStatus;
}

export interface PlatformCompanyWorkspace {
  id: string;
  name: string;
  status: WorkspaceStatus;
  health: WorkspaceHealth;
  subscriptionStatus: SubscriptionBillingStatus;
  administratorStatus: CompanyAdministratorStatus;
  administratorName: string;
  branches: string[];
  branchCount: number;
  employeeCount: number;
  plan: SubscriptionPlan;
  renewalDate: string;
  billingHistory: BillingHistoryEntry[];
  createdAt: string;
  activatedAt?: string;
  updatedAt: string;
  applicationId?: string;
  compliance: CompanyCompliance;
}

export const PLATFORM_WORKSPACE_STORAGE_KEY = "accisure.platformWorkspaces.v2";

const DEFAULT_WORKSPACES: Array<Partial<PlatformCompanyWorkspace> & Pick<PlatformCompanyWorkspace, "id" | "name" | "status" | "health" | "subscriptionStatus" | "administratorStatus" | "branchCount" | "employeeCount" | "createdAt" | "updatedAt" | "compliance">> = [
  {
    id: "insurer-demo-001",
    name: "Harbor Mutual",
    status: "Active",
    health: "Active",
    subscriptionStatus: "Current",
    administratorStatus: "Active",
    branchCount: 4,
    employeeCount: 18,
    createdAt: "2026-10-12T09:00:00.000Z",
    activatedAt: "2026-10-14T11:30:00.000Z",
    updatedAt: "2026-12-01T10:00:00.000Z",
    compliance: {
      licenseVerification: "Verified",
      documentReview: "Verified",
      regulatoryStatus: "Verified",
    },
  },
  {
    id: "insurer-demo-002",
    name: "Northstar General",
    status: "Active",
    health: "Invitation Pending",
    subscriptionStatus: "Past Due",
    administratorStatus: "Invitation Pending",
    branchCount: 2,
    employeeCount: 7,
    createdAt: "2026-11-20T08:00:00.000Z",
    activatedAt: "2026-11-22T16:00:00.000Z",
    updatedAt: "2026-12-05T14:20:00.000Z",
    compliance: {
      licenseVerification: "Verified",
      documentReview: "In Review",
      regulatoryStatus: "Verified",
    },
  },
  {
    id: "insurer-ethiosafe-demo",
    name: "EthioSafe Comprehensive S.C.",
    status: "Suspended",
    health: "Suspended",
    subscriptionStatus: "Past Due",
    administratorStatus: "Active",
    branchCount: 6,
    employeeCount: 24,
    createdAt: "2026-11-28T08:00:00.000Z",
    activatedAt: "2026-12-03T10:30:00.000Z",
    updatedAt: "2026-12-08T09:45:00.000Z",
    applicationId: "APP-ETH-2026-003",
    compliance: {
      licenseVerification: "Verified",
      documentReview: "Verified",
      regulatoryStatus: "Action Required",
    },
  },
  {
    id: "insurer-awash-demo",
    name: "Awash Direct Assurance S.C.",
    status: "Active",
    health: "Activation Incomplete",
    subscriptionStatus: "Current",
    administratorStatus: "Not Invited",
    branchCount: 0,
    employeeCount: 0,
    createdAt: "2026-12-03T11:00:00.000Z",
    updatedAt: "2026-12-03T11:00:00.000Z",
    applicationId: "APP-ETH-2026-002",
    compliance: {
      licenseVerification: "In Review",
      documentReview: "Action Required",
      regulatoryStatus: "Not Started",
    },
  },
  {
    id: "insurer-nyala-demo",
    name: "Nyala Motor & General Assurance S.C.",
    status: "Active",
    health: "Invitation Pending",
    subscriptionStatus: "Trial",
    administratorStatus: "Invitation Pending",
    branchCount: 1,
    employeeCount: 3,
    createdAt: "2026-12-06T09:15:00.000Z",
    activatedAt: "2026-12-07T08:30:00.000Z",
    updatedAt: "2026-12-07T08:30:00.000Z",
    applicationId: "APP-ETH-2026-001",
    compliance: {
      licenseVerification: "In Review",
      documentReview: "In Review",
      regulatoryStatus: "Not Started",
    },
  },
];

function normalizeCompliance(raw: Partial<CompanyCompliance> | undefined): CompanyCompliance {
  const allowed: ComplianceCheckStatus[] = [
    "Verified",
    "In Review",
    "Action Required",
    "Not Started",
  ];
  const pick = (value: unknown, fallback: ComplianceCheckStatus): ComplianceCheckStatus =>
    allowed.includes(value as ComplianceCheckStatus)
      ? (value as ComplianceCheckStatus)
      : fallback;
  return {
    licenseVerification: pick(raw?.licenseVerification, "Not Started"),
    documentReview: pick(raw?.documentReview, "Not Started"),
    regulatoryStatus: pick(raw?.regulatoryStatus, "Not Started"),
  };
}

function normalizeWorkspace(
  workspace: Partial<PlatformCompanyWorkspace>
): PlatformCompanyWorkspace | null {
  if (!workspace?.id || !workspace?.name) return null;
  const status: WorkspaceStatus =
    workspace.status === "Suspended" ? "Suspended" : "Active";
  const healthOptions: WorkspaceHealth[] = [
    "Active",
    "Invitation Pending",
    "Activation Incomplete",
    "Suspended",
  ];
  const health: WorkspaceHealth =
    status === "Suspended"
      ? "Suspended"
      : healthOptions.includes(workspace.health as WorkspaceHealth)
        ? (workspace.health as WorkspaceHealth)
        : "Active";
  const adminOptions: CompanyAdministratorStatus[] = [
    "Active",
    "Invitation Pending",
    "Not Invited",
  ];
  return {
    id: String(workspace.id),
    name: String(workspace.name),
    status,
    health,
    subscriptionStatus:
      workspace.subscriptionStatus === "Past Due"
        ? "Past Due"
        : workspace.subscriptionStatus === "Trial"
          ? "Trial"
          : "Current",
    administratorStatus: adminOptions.includes(
      workspace.administratorStatus as CompanyAdministratorStatus
    )
      ? (workspace.administratorStatus as CompanyAdministratorStatus)
      : "Not Invited",
    administratorName: workspace.administratorName?.trim() || "Company Administrator",
    branches:
      Array.isArray(workspace.branches) && workspace.branches.length > 0
        ? workspace.branches.map(String)
        : ["Head office"],
    branchCount: Number.isFinite(workspace.branchCount)
      ? Number(workspace.branchCount)
      : Array.isArray(workspace.branches)
        ? workspace.branches.length
        : 1,
    plan:
      workspace.plan === "Starter" || workspace.plan === "Enterprise"
        ? workspace.plan
        : "Professional",
    renewalDate: workspace.renewalDate || "2027-03-01",
    billingHistory: Array.isArray(workspace.billingHistory)
      ? workspace.billingHistory.map((entry) => ({
          id: String(entry.id),
          at: String(entry.at),
          summary: String(entry.summary),
        }))
      : [
          {
            id: `${workspace.id}-opened`,
            at: String(workspace.createdAt ?? new Date().toISOString()),
            summary: "Subscription opened",
          },
        ],
    employeeCount: Number.isFinite(workspace.employeeCount)
      ? Number(workspace.employeeCount)
      : 0,
    createdAt: String(workspace.createdAt ?? workspace.updatedAt ?? new Date().toISOString()),
    activatedAt: workspace.activatedAt ? String(workspace.activatedAt) : undefined,
    updatedAt: String(workspace.updatedAt ?? new Date().toISOString()),
    applicationId: workspace.applicationId ? String(workspace.applicationId) : undefined,
    compliance: normalizeCompliance(workspace.compliance),
  };
}

export function createPlatformWorkspaceSeed(): PlatformCompanyWorkspace[] {
  return DEFAULT_WORKSPACES.map(
    (workspace) => normalizeWorkspace({ ...workspace, compliance: { ...workspace.compliance } })!
  );
}

export function readPlatformWorkspaces(): PlatformCompanyWorkspace[] {
  if (typeof window === "undefined") return createPlatformWorkspaceSeed();
  try {
    const raw = window.localStorage.getItem(PLATFORM_WORKSPACE_STORAGE_KEY);
    if (!raw) return createPlatformWorkspaceSeed();
    const parsed = JSON.parse(raw) as PlatformCompanyWorkspace[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return createPlatformWorkspaceSeed();
    }
    const normalized = parsed
      .map((workspace) => normalizeWorkspace(workspace))
      .filter((workspace): workspace is PlatformCompanyWorkspace => Boolean(workspace));
    return normalized.length > 0 ? normalized : createPlatformWorkspaceSeed();
  } catch {
    return createPlatformWorkspaceSeed();
  }
}

function writePlatformWorkspaces(workspaces: PlatformCompanyWorkspace[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    PLATFORM_WORKSPACE_STORAGE_KEY,
    JSON.stringify(workspaces)
  );
}

export function getPlatformWorkspace(
  insurerId: string
): PlatformCompanyWorkspace | undefined {
  return readPlatformWorkspaces().find((workspace) => workspace.id === insurerId);
}

export function setPlatformWorkspaceStatus(
  insurerId: string,
  status: WorkspaceStatus
): PlatformCompanyWorkspace[] {
  const next = readPlatformWorkspaces().map((workspace) => {
    if (workspace.id !== insurerId) return workspace;
    const health: WorkspaceHealth =
      status === "Suspended"
        ? "Suspended"
        : workspace.administratorStatus === "Invitation Pending"
          ? "Invitation Pending"
          : workspace.administratorStatus === "Not Invited"
            ? "Activation Incomplete"
            : "Active";
    return {
      ...workspace,
      status,
      health,
      activatedAt:
        status === "Active"
          ? workspace.activatedAt ?? new Date().toISOString()
          : workspace.activatedAt,
      updatedAt: new Date().toISOString(),
    };
  });
  writePlatformWorkspaces(next);
  return next;
}

export function platformWorkspaceSummary(workspaces: PlatformCompanyWorkspace[]) {
  return {
    activeCompanies: workspaces.filter((w) => w.status === "Active").length,
    suspendedCompanies: workspaces.filter((w) => w.status === "Suspended").length,
    pastDueSubscriptions: workspaces.filter(
      (w) => w.subscriptionStatus === "Past Due"
    ).length,
    invitationPending: workspaces.filter((w) => w.health === "Invitation Pending")
      .length,
    activationIncomplete: workspaces.filter(
      (w) => w.health === "Activation Incomplete"
    ).length,
  };
}

export function workspaceHealthSummary(workspaces: PlatformCompanyWorkspace[]) {
  const counts: Record<WorkspaceHealth, number> = {
    Active: 0,
    "Invitation Pending": 0,
    "Activation Incomplete": 0,
    Suspended: 0,
  };
  for (const workspace of workspaces) {
    counts[workspace.health] += 1;
  }
  return counts;
}

export function recentlyActivatedCompanies(
  workspaces: PlatformCompanyWorkspace[],
  limit = 5
): PlatformCompanyWorkspace[] {
  return [...workspaces]
    .filter((workspace) => Boolean(workspace.activatedAt))
    .sort((a, b) => (b.activatedAt ?? "").localeCompare(a.activatedAt ?? ""))
    .slice(0, limit);
}

export function displaySubscriptionStatus(
  workspace: PlatformCompanyWorkspace
): SubscriptionDisplayStatus {
  if (workspace.status === "Suspended") return "Suspended";
  if (workspace.subscriptionStatus === "Past Due") return "Past Due";
  if (workspace.subscriptionStatus === "Trial") return "Trial";
  return "Active";
}

const PLAN_CYCLE: SubscriptionPlan[] = ["Starter", "Professional", "Enterprise"];

export function changeCompanyPlan(insurerId: string): PlatformCompanyWorkspace[] {
  const next = readPlatformWorkspaces().map((workspace) => {
    if (workspace.id !== insurerId) return workspace;
    const index = PLAN_CYCLE.indexOf(workspace.plan);
    const plan = PLAN_CYCLE[(index + 1) % PLAN_CYCLE.length] ?? "Professional";
    return {
      ...workspace,
      plan,
      updatedAt: new Date().toISOString(),
      billingHistory: [
        {
          id: `bill-${Date.now()}`,
          at: new Date().toISOString(),
          summary: `Plan changed to ${plan}`,
        },
        ...workspace.billingHistory,
      ],
    };
  });
  writePlatformWorkspaces(next);
  return next;
}

export function markCompanyPastDue(insurerId: string): PlatformCompanyWorkspace[] {
  const next = readPlatformWorkspaces().map((workspace) => {
    if (workspace.id !== insurerId) return workspace;
    return {
      ...workspace,
      subscriptionStatus: "Past Due" as const,
      updatedAt: new Date().toISOString(),
      billingHistory: [
        {
          id: `bill-${Date.now()}`,
          at: new Date().toISOString(),
          summary: "Marked past due",
        },
        ...workspace.billingHistory,
      ],
    };
  });
  writePlatformWorkspaces(next);
  return next;
}

export function searchPlatformWorkspaces(
  workspaces: PlatformCompanyWorkspace[],
  query: string
): PlatformCompanyWorkspace[] {
  const q = query.trim().toLowerCase();
  if (!q) return workspaces;
  return workspaces.filter(
    (workspace) =>
      workspace.name.toLowerCase().includes(q) ||
      workspace.id.toLowerCase().includes(q) ||
      workspace.health.toLowerCase().includes(q) ||
      workspace.subscriptionStatus.toLowerCase().includes(q)
  );
}
