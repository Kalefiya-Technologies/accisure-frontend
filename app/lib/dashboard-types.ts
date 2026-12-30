export type StatusTone =
  | "success"
  | "warning"
  | "error"
  | "info"
  | "accent"
  | "neutral";

export interface DashboardSummaryCard {
  id: string;
  label: string;
  value: number | string;
  subtitle: string;
  tone: StatusTone;
  iconKey: string;
  requiredPermission: string;
  statusIndicator?: string;
  statusTone?: StatusTone;
  href?: string;
  targetPermission?: string;
}

export interface ChartSeriesPoint {
  label: string;
  value: number;
  tone: StatusTone;
  formattedValue?: string;
}

export interface ChartSeries {
  id: string;
  label: string;
  tone: StatusTone;
  points: ChartSeriesPoint[];
}

export interface DashboardChartConfig {
  id: string;
  title: string;
  subtitle: string;
  type: "bar" | "bar-horizontal" | "line" | "donut" | "area";
  requiredPermission: string;
  xAxisLabel?: string;
  yAxisLabel?: string;
  points: ChartSeriesPoint[];
  series?: ChartSeries[];
}

export interface DashboardPendingTask {
  id: string;
  title: string;
  relatedRecord: string;
  category: string;
  priority?: "High" | "Medium" | "Low";
  assignedDate: string;
  dueDate?: string;
  status: string;
  href: string;
  requiredPermission: string;
  targetPermission?: string;
}

export interface DashboardActivityItem {
  id: string;
  description: string;
  actor?: string;
  actorPermission?: string;
  module: string;
  relatedRecord: string;
  occurredAt: string;
  activityType: string;
  status: string;
  href?: string;
  requiredPermission: string;
  targetPermission?: string;
}

export type ClaimLifecycleStatus =
  | "Draft"
  | "Submitted"
  | "Under Review"
  | "Assessment Pending"
  | "Investigation Pending"
  | "Awaiting Documents"
  | "Approved"
  | "Rejected"
  | "Closed";

export interface DashboardRecentClaim {
  id: string;
  claimNumber: string;
  customer: string;
  vehicle: string;
  accidentDate: string;
  submissionDate: string;
  status: ClaimLifecycleStatus | string;
  lastUpdated: string;
  href?: string;
  requiredPermission?: string;
  targetPermission?: string;
}

export interface DashboardQuickAction {
  id: string;
  label: string;
  description: string;
  href: string;
  iconKey: string;
  tone: StatusTone;
  requiredPermission: string;
  requiresConfirmation?: boolean;
  confirmTitle?: string;
  confirmDescription?: string;
}

export type NotificationType =
  | "Assignment"
  | "Update"
  | "Approval"
  | "Alert"
  | "Reminder";

export interface DashboardNotification {
  id: string;
  insurerId?: string;
  title: string;
  message: string;
  type: NotificationType | string;
  relatedModule: string;
  relatedRecord: string;
  createdAt: string;
  read: boolean;
  href?: string;
  requiredPermission: string;
  targetPermission?: string;
}

export interface NavigationItemConfig {
  id: string;
  label: string;
  href: string;
  iconKey: string;
  requiredPermission: string;
  badge?: string;
  /** Hide this item from Platform Administrators. */
  hideOnPlatform?: boolean;
  /** If set, user must have at least one of these roles. */
  requiredRoles?: string[];
  /** Hide this item when the user has any of these roles. */
  hideForRoles?: string[];
}

export interface NavigationGroupConfig {
  id: string;
  label: string;
  items: NavigationItemConfig[];
}

export interface DashboardLayoutConfig {
  header: boolean;
  filters: boolean;
  overview: boolean;
  analytics: boolean;
  workArea: boolean;
  records: boolean;
  activity: boolean;
  shortcuts: boolean;
  notifications: boolean;
}

export interface DashboardRecordsSection {
  id: string;
  title: string;
  viewAllHref: string;
  viewAllLabel: string;
  requiredPermission: string;
  emptyTitle: string;
  emptyDescription: string;
  records: DashboardRecentClaim[];
}

export interface DashboardConfigResponse {
  generatedAt: string;
  user: {
    id: string;
    fullName: string;
    roles: string[];
    permissions: string[];
  };
  dateRange: {
    from: string;
    to: string;
    timezone: string;
  };
  layout: DashboardLayoutConfig;
  navigationGroups: NavigationGroupConfig[];
  summaryCards: DashboardSummaryCard[];
  charts: DashboardChartConfig[];
  pendingTasks: DashboardPendingTask[];
  recentActivities: DashboardActivityItem[];
  recentClaims: DashboardRecentClaim[];
  recordsSections: DashboardRecordsSection[];
  quickActions: DashboardQuickAction[];
  notifications: DashboardNotification[];
}
