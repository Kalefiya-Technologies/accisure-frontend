export type WorkspaceStatus = "Active" | "Suspended";
export type SubscriptionBillingStatus = "Current" | "Past Due" | "Trial" | "Pending";
export type SubscriptionDisplayStatus =
  | "Active"
  | "Trial"
  | "Past Due"
  | "Suspended"
  | "Pending";
export type SubscriptionPlan = "Starter" | "Business" | "Professional" | "Enterprise" | "Custom";

const WORKSPACE_CHANGE_EVENT = "accisure-platform-workspaces";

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

export const PLATFORM_WORKSPACE_STORAGE_KEY = "accisure.platformWorkspaces.v3";

export const EMPTY_PLATFORM_WORKSPACES: PlatformCompanyWorkspace[] = [];
const FALLBACK_ISO = "1970-01-01T00:00:00.000Z";

const DEFAULT_WORKSPACES: PlatformCompanyWorkspace[] = [];

/** Stable references matter: `useSyncExternalStore` compares snapshots by identity. */
let cachedRaw: string | null | undefined;
let cachedSnapshot: PlatformCompanyWorkspace[] = EMPTY_PLATFORM_WORKSPACES;

function cacheSnapshot(
  raw: string | null,
  snapshot: PlatformCompanyWorkspace[]
): PlatformCompanyWorkspace[] {
  cachedRaw = raw;
  cachedSnapshot = snapshot;
  return snapshot;
}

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
          : workspace.subscriptionStatus === "Pending"
            ? "Pending"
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
            at: String(workspace.createdAt ?? FALLBACK_ISO),
            summary: "Subscription opened",
          },
        ],
    employeeCount: Number.isFinite(workspace.employeeCount)
      ? Number(workspace.employeeCount)
      : 0,
    createdAt: String(workspace.createdAt ?? workspace.updatedAt ?? FALLBACK_ISO),
    activatedAt: workspace.activatedAt ? String(workspace.activatedAt) : undefined,
    updatedAt: String(workspace.updatedAt ?? workspace.createdAt ?? FALLBACK_ISO),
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
  if (typeof window === "undefined") return EMPTY_PLATFORM_WORKSPACES;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(PLATFORM_WORKSPACE_STORAGE_KEY);
    if (cachedRaw !== undefined && raw === cachedRaw) return cachedSnapshot;
    if (!raw) return cacheSnapshot(raw, EMPTY_PLATFORM_WORKSPACES);
    const parsed = JSON.parse(raw) as PlatformCompanyWorkspace[];
    if (!Array.isArray(parsed)) return cacheSnapshot(raw, EMPTY_PLATFORM_WORKSPACES);
    const workspaces = parsed
      .map((workspace) => normalizeWorkspace(workspace))
      .filter((workspace): workspace is PlatformCompanyWorkspace => Boolean(workspace));
    return cacheSnapshot(
      raw,
      workspaces.length === 0 ? EMPTY_PLATFORM_WORKSPACES : workspaces
    );
  } catch {
    return cacheSnapshot(raw, EMPTY_PLATFORM_WORKSPACES);
  }
}

function writePlatformWorkspaces(workspaces: PlatformCompanyWorkspace[]) {
  if (typeof window === "undefined") return;
  const raw = JSON.stringify(workspaces);
  if (window.localStorage.getItem(PLATFORM_WORKSPACE_STORAGE_KEY) === raw) {
    if (cachedRaw !== raw) cacheSnapshot(raw, readNormalizedSnapshot(workspaces));
    return;
  }
  window.localStorage.setItem(PLATFORM_WORKSPACE_STORAGE_KEY, raw);
  cacheSnapshot(raw, readNormalizedSnapshot(workspaces));
  window.dispatchEvent(new Event(WORKSPACE_CHANGE_EVENT));
}

function readNormalizedSnapshot(
  workspaces: PlatformCompanyWorkspace[]
): PlatformCompanyWorkspace[] {
  const normalized = workspaces
    .map((workspace) => normalizeWorkspace(workspace))
    .filter((workspace): workspace is PlatformCompanyWorkspace => Boolean(workspace));
  return normalized.length === 0 ? EMPTY_PLATFORM_WORKSPACES : normalized;
}

/** Compare workspaces after the same normalization used by `readPlatformWorkspaces`. */
export function platformWorkspacesEqual(
  left: PlatformCompanyWorkspace[],
  right: PlatformCompanyWorkspace[]
): boolean {
  if (left === right) return true;
  return JSON.stringify(readNormalizedSnapshot(left)) === JSON.stringify(readNormalizedSnapshot(right));
}

export function replacePlatformWorkspaces(workspaces: PlatformCompanyWorkspace[]) {
  writePlatformWorkspaces(workspaces);
}

export function subscribePlatformWorkspaces(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === PLATFORM_WORKSPACE_STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(WORKSPACE_CHANGE_EVENT, listener);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(WORKSPACE_CHANGE_EVENT, listener);
  };
}

export interface ApprovedCompanyWorkspaceInput {
  id: string;
  name: string;
  applicationId: string;
  administratorName: string;
  nowIso?: string;
  licenseVerification?: ComplianceCheckStatus;
}

/** Idempotent: creates or refreshes a company workspace when an application is approved. */
export function upsertApprovedCompanyWorkspace(
  input: ApprovedCompanyWorkspaceInput
): PlatformCompanyWorkspace {
  const now = input.nowIso ?? new Date().toISOString();
  const existing = readPlatformWorkspaces();
  const found = existing.find((workspace) => workspace.id === input.id);
  if (found) {
    const next = existing.map((workspace) =>
      workspace.id === input.id
        ? {
            ...workspace,
            name: input.name,
            applicationId: input.applicationId,
            administratorName:
              input.administratorName.trim() || workspace.administratorName,
            compliance: {
              ...workspace.compliance,
              licenseVerification:
                input.licenseVerification ?? workspace.compliance.licenseVerification,
            },
            updatedAt: now,
          }
        : workspace
    );
    writePlatformWorkspaces(next);
    return next.find((workspace) => workspace.id === input.id)!;
  }

  const workspace: PlatformCompanyWorkspace = {
    id: input.id,
    name: input.name,
    status: "Active",
    health: "Invitation Pending",
    subscriptionStatus: "Pending",
    administratorStatus: "Invitation Pending",
    administratorName: input.administratorName.trim() || "Company Administrator",
    branches: ["Head office"],
    branchCount: 1,
    employeeCount: 0,
    plan: "Professional",
    renewalDate: `${Number(now.slice(0, 4)) + 1}-03-01`,
    billingHistory: [
      {
        id: `${input.id}-opened`,
        at: now,
        summary: "Demo subscription created with Pending status",
      },
    ],
    createdAt: now,
    updatedAt: now,
    applicationId: input.applicationId,
    compliance: {
      licenseVerification: input.licenseVerification ?? "In Review",
      documentReview: "In Review",
      regulatoryStatus: "Not Started",
    },
  };
  writePlatformWorkspaces([workspace, ...existing]);
  return workspace;
}

export function syncWorkspacesFromApprovedApplications(
  applications: Array<{
    id: string;
    status: string;
    companyName: string;
    contactPersonName: string;
    approvedInsurerId?: string;
  }>
): PlatformCompanyWorkspace[] {
  for (const app of applications) {
    if (app.status !== "Approved" || !app.approvedInsurerId) continue;
    upsertApprovedCompanyWorkspace({
      id: app.approvedInsurerId,
      name: app.companyName,
      applicationId: app.id,
      administratorName: app.contactPersonName,
      licenseVerification: "Verified",
    });
  }
  return readPlatformWorkspaces();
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
  if (workspace.subscriptionStatus === "Pending") return "Pending";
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
