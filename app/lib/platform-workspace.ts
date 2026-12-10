export type WorkspaceStatus = "Active" | "Suspended";
export type SubscriptionBillingStatus = "Current" | "Past Due" | "Trial";

export interface PlatformCompanyWorkspace {
  id: string;
  name: string;
  status: WorkspaceStatus;
  subscriptionStatus: SubscriptionBillingStatus;
  updatedAt: string;
}

export const PLATFORM_WORKSPACE_STORAGE_KEY = "accisure.platformWorkspaces.v1";

const DEFAULT_WORKSPACES: PlatformCompanyWorkspace[] = [
  {
    id: "insurer-demo-001",
    name: "Harbor Mutual",
    status: "Active",
    subscriptionStatus: "Current",
    updatedAt: "2026-12-01T10:00:00.000Z",
  },
  {
    id: "insurer-demo-002",
    name: "Northstar General",
    status: "Active",
    subscriptionStatus: "Past Due",
    updatedAt: "2026-12-05T14:20:00.000Z",
  },
  {
    id: "insurer-ethiosafe-demo",
    name: "EthioSafe Comprehensive S.C.",
    status: "Suspended",
    subscriptionStatus: "Past Due",
    updatedAt: "2026-12-08T09:45:00.000Z",
  },
  {
    id: "insurer-awash-demo",
    name: "Awash Direct Assurance S.C.",
    status: "Active",
    subscriptionStatus: "Current",
    updatedAt: "2026-12-03T11:00:00.000Z",
  },
  {
    id: "insurer-nyala-demo",
    name: "Nyala Motor & General Assurance S.C.",
    status: "Active",
    subscriptionStatus: "Trial",
    updatedAt: "2026-12-07T08:30:00.000Z",
  },
];

export function createPlatformWorkspaceSeed(): PlatformCompanyWorkspace[] {
  return DEFAULT_WORKSPACES.map((workspace) => ({ ...workspace }));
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
    return parsed.map((workspace) => ({
      id: String(workspace.id),
      name: String(workspace.name),
      status: workspace.status === "Suspended" ? "Suspended" : "Active",
      subscriptionStatus:
        workspace.subscriptionStatus === "Past Due"
          ? "Past Due"
          : workspace.subscriptionStatus === "Trial"
            ? "Trial"
            : "Current",
      updatedAt: String(workspace.updatedAt ?? new Date().toISOString()),
    }));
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

export function setPlatformWorkspaceStatus(
  insurerId: string,
  status: WorkspaceStatus
): PlatformCompanyWorkspace[] {
  const next = readPlatformWorkspaces().map((workspace) =>
    workspace.id === insurerId
      ? { ...workspace, status, updatedAt: new Date().toISOString() }
      : workspace
  );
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
  };
}
