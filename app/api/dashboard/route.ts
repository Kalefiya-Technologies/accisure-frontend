import { NextRequest } from "next/server";
import { validateDateRange } from "@/app/lib/date-utils";
import { seesOnlyReferredClaims } from "@/app/lib/insurance-ops-core";
import type {
  DashboardChartConfig,
  DashboardConfigResponse,
  DashboardLayoutConfig,
  DashboardQuickAction,
  DashboardRecordsSection,
  DashboardSummaryCard,
  NavigationGroupConfig,
} from "@/app/lib/dashboard-types";
import { filterPlatformDemoNavigation } from "@/app/lib/platform-nav";

interface DashboardRequestBody {
  userId?: string;
  fullName?: string;
  roles?: string[];
  permissions?: string[];
  from?: string;
  to?: string;
  timezone?: string;
}

const ALL_NAVIGATION_GROUPS: NavigationGroupConfig[] = [
  {
    id: "platform-admin",
    label: "Platform",
    items: [
      {
        id: "nav-platform",
        label: "Dashboard",
        href: "/platform",
        iconKey: "dashboard",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-companies",
        label: "Insurance Companies",
        href: "/platform/companies",
        iconKey: "insurers",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-onboarding",
        label: "Onboarding",
        href: "/platform/onboarding",
        iconKey: "invitations",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-subscriptions",
        label: "Subscriptions & Billing",
        href: "/platform/subscriptions",
        iconKey: "finance",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-plans",
        label: "Subscription Plans",
        href: "/platform/plans",
        iconKey: "packages",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-saas",
        label: "SaaS Administration",
        href: "/platform/saas",
        iconKey: "finance",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-users",
        label: "Platform Users & Roles",
        href: "/platform/users",
        iconKey: "users",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-settings",
        label: "Platform Settings",
        href: "/platform/settings",
        iconKey: "control",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-integrations",
        label: "Integrations & Monitoring",
        href: "/platform/integrations",
        iconKey: "integrations",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-support",
        label: "Support Center",
        href: "/platform/support",
        iconKey: "support",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-platform-analytics",
        label: "Platform Analytics",
        href: "/platform/analytics",
        iconKey: "analytics",
        requiredPermission: "platform:view",
      },
    ],
  },
  {
    id: "platform-compliance",
    label: "Compliance & Audit",
    items: [
      {
        id: "nav-compliance-overview",
        label: "Compliance Overview",
        href: "/platform/compliance",
        iconKey: "dashboard",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-compliance-companies",
        label: "Company Compliance",
        href: "/platform/compliance/companies",
        iconKey: "insurers",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-compliance-issues",
        label: "Compliance Issues",
        href: "/platform/compliance/issues",
        iconKey: "alert",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-compliance-notices",
        label: "Compliance Notices & Directives",
        href: "/platform/compliance/notices",
        iconKey: "notifications",
        requiredPermission: "platform:view",
        badge: "New",
      },
      {
        id: "nav-compliance-corrective",
        label: "Corrective Actions",
        href: "/platform/compliance/corrective-actions",
        iconKey: "control",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-compliance-audit",
        label: "Audit Logs",
        href: "/platform/compliance/audit-logs",
        iconKey: "audit",
        requiredPermission: "platform:view",
      },
      {
        id: "nav-compliance-reports",
        label: "Compliance Reports",
        href: "/platform/compliance/reports",
        iconKey: "reports",
        requiredPermission: "platform:view",
      },
    ],
  },
  {
    id: "insurer-application",
    label: "Insurer Application",
    items: [
      {
        id: "nav-insurer-application",
        label: "Application",
        href: "/insurer-application",
        iconKey: "policies",
        requiredPermission: "insurer-application:view",
      },
    ],
  },
  {
    id: "main-dashboard",
    label: "Main Dashboard",
    items: [
      {
        id: "nav-dashboard",
        label: "Dashboard",
        href: "/dashboard",
        iconKey: "dashboard",
        requiredPermission: "dashboard:view",
        hideForRoles: ["Garage Manager"],
      },
    ],
  },
  {
    id: "customer-ops",
    label: "Customer Operations",
    items: [
      {
        id: "nav-customers",
        label: "Policyholders",
        href: "/customers",
        iconKey: "customers",
        requiredPermission: "customer:view",
      },
      {
        id: "nav-vehicles",
        label: "Vehicles",
        href: "/vehicles",
        iconKey: "vehicles",
        requiredPermission: "vehicle:view",
      },
    ],
  },
  {
    id: "insurance-ops",
    label: "Insurance Operations",
    items: [
      {
        id: "nav-policies",
        label: "Active Policies",
        href: "/policies",
        iconKey: "policies",
        requiredPermission: "policy:view",
      },
      {
        id: "nav-premium-rules",
        label: "Premium Rules",
        href: "/operations/premium-rules",
        iconKey: "premium-rules",
        requiredPermission: "premium-rule:view",
      },
    ],
  },
  {
    id: "accident-ops",
    label: "Accident Operations",
    items: [
      {
        id: "nav-accidents",
        label: "Accident Reports",
        href: "/accidents",
        iconKey: "accidents",
        requiredPermission: "accident:view",
      },
    ],
  },
  {
    id: "police-ops",
    label: "Traffic Police",
    items: [
      {
        id: "nav-police",
        label: "Police Investigations",
        href: "/police",
        iconKey: "police",
        requiredPermission: "police:view",
      },
    ],
  },
  {
    id: "claim-ops",
    label: "Claim Operations",
    items: [
      {
        id: "nav-claims",
        label: "Claims",
        href: "/claims/list",
        iconKey: "claims",
        requiredPermission: "claim:view",
      },
      {
        id: "nav-claims-new",
        label: "File New Claim",
        href: "/claims/new",
        iconKey: "claim-new",
        requiredPermission: "claim:create",
      },
    ],
  },
  {
    id: "assessment",
    label: "Assessment",
    items: [
      {
        id: "nav-assessments",
        label: "Damage Assessments",
        href: "/operations/assessments",
        iconKey: "assessments",
        requiredPermission: "assessment:view",
      },
    ],
  },
  {
    id: "investigation",
    label: "Investigation",
    items: [
      {
        id: "nav-investigations",
        label: "Fraud Investigations",
        href: "/operations/investigations",
        iconKey: "investigations",
        requiredPermission: "investigation:view",
      },
    ],
  },
  {
    id: "garage-network",
    label: "Garage Network",
    items: [
      {
        id: "nav-garages",
        label: "Certified Garages",
        href: "/operations/garages",
        iconKey: "garages",
        requiredPermission: "garage:view",
        hideForRoles: ["Garage Manager"],
      },
    ],
  },
  {
    id: "repair-ops",
    label: "Repair Operations",
    items: [
      {
        id: "nav-repairs",
        label: "Repair Queue & Quotes",
        href: "/repairs",
        iconKey: "repairs",
        requiredPermission: "repair:manage",
        hideForRoles: [
          "Garage Manager",
          "Garage Tender Officer",
          "Garage Operations Officer",
          "Garage Finance Officer",
        ],
      },
    ],
  },
  {
    id: "garage-portal",
    label: "Garage",
    items: [
      {
        id: "nav-garage-dashboard",
        label: "Dashboard",
        href: "/garage",
        iconKey: "dashboard",
        requiredPermission: "garage:view",
        requiredRoles: [
          "Garage Manager",
          "Garage Tender Officer",
          "Garage Operations Officer",
          "Garage Finance Officer",
        ],
      },
      {
        id: "nav-garage-profile",
        label: "Garage Profile",
        href: "/garage/profile",
        iconKey: "garages",
        requiredPermission: "garage:view",
        requiredRoles: [
          "Garage Manager",
          "Garage Tender Officer",
          "Garage Operations Officer",
          "Garage Finance Officer",
        ],
      },
      {
        id: "nav-garage-partnerships",
        label: "Insurance Partnerships",
        href: "/garage/partnerships",
        iconKey: "garages",
        requiredPermission: "garage:view",
        requiredRoles: ["Garage Manager"],
      },
      {
        id: "nav-garage-locations",
        label: "Locations Map",
        href: "/garage/locations",
        iconKey: "locations",
        requiredPermission: "garage:view",
        requiredRoles: [
          "Garage Manager",
          "Garage Tender Officer",
          "Garage Operations Officer",
          "Garage Finance Officer",
        ],
      },
      {
        id: "nav-garage-opportunities",
        label: "Repair Opportunities",
        href: "/garage/opportunities",
        iconKey: "repairs",
        requiredPermission: "quotation:manage",
        requiredRoles: ["Garage Manager", "Garage Tender Officer"],
      },
      {
        id: "nav-garage-quotations",
        label: "My Quotations",
        href: "/garage/quotations",
        iconKey: "finance",
        requiredPermission: "quotation:manage",
        requiredRoles: ["Garage Manager", "Garage Tender Officer"],
      },
      {
        id: "nav-garage-awarded",
        label: "Awarded Work Orders",
        href: "/garage/awarded",
        iconKey: "settlements",
        requiredPermission: "repair:manage",
        requiredRoles: ["Garage Manager", "Garage Operations Officer"],
      },
      {
        id: "nav-garage-active",
        label: "Active Repairs",
        href: "/garage/active",
        iconKey: "repairs",
        requiredPermission: "repair:manage",
        requiredRoles: ["Garage Manager", "Garage Operations Officer"],
      },
      {
        id: "nav-garage-completed",
        label: "Completed Repairs",
        href: "/garage/completed",
        iconKey: "audit",
        requiredPermission: "repair:manage",
        requiredRoles: ["Garage Manager", "Garage Operations Officer"],
      },
      {
        id: "nav-garage-invoices",
        label: "Invoices & Payments",
        href: "/garage/invoices",
        iconKey: "finance",
        requiredPermission: "garage:invoice:manage",
        requiredRoles: ["Garage Manager", "Garage Finance Officer"],
      },
      {
        id: "nav-garage-notifications",
        label: "Notifications",
        href: "/garage/notifications",
        iconKey: "notifications",
        requiredPermission: "notification:view",
        requiredRoles: [
          "Garage Manager",
          "Garage Tender Officer",
          "Garage Operations Officer",
          "Garage Finance Officer",
        ],
      },
      {
        id: "nav-garage-settings",
        label: "Account Settings",
        href: "/garage/settings",
        iconKey: "audit",
        requiredPermission: "garage:view",
        requiredRoles: [
          "Garage Manager",
          "Garage Tender Officer",
          "Garage Operations Officer",
          "Garage Finance Officer",
        ],
      },
    ],
  },
  {
    id: "buyer-portal",
    label: "Salvage buyer",
    items: [
      {
        id: "nav-buyer-lots",
        label: "Open salvage lots",
        href: "/buyer",
        iconKey: "tenders",
        requiredPermission: "tender:view",
        requiredRoles: ["Salvage Buyer"],
      },
    ],
  },
  {
    id: "finance",
    label: "Finance",
    items: [
      {
        id: "nav-premiums",
        label: "Premiums",
        href: "/premiums",
        iconKey: "finance",
        requiredPermission: "premium:view",
        hideForRoles: ["Underwriter"],
      },
      {
        id: "nav-settlements",
        label: "Settlement Approvals",
        href: "/operations/settlements",
        iconKey: "settlements",
        requiredPermission: "settlement:approve",
      },
      {
        id: "nav-finance",
        label: "Settlements & Payments",
        href: "/operations/finance",
        iconKey: "finance",
        requiredPermission: "payment:view",
      },
    ],
  },
  {
    id: "recovery-salvage",
    label: "Recovery & Salvage",
    items: [
      {
        id: "nav-recovery",
        label: "Subrogation & Recovery",
        href: "/operations/recovery",
        iconKey: "recovery",
        requiredPermission: "recovery:view",
      },
      {
        id: "nav-tenders",
        label: "Salvage Tenders",
        href: "/tenders",
        iconKey: "tenders",
        requiredPermission: "tender:view",
        hideForRoles: ["Salvage Buyer"],
      },
    ],
  },
  {
    id: "communication",
    label: "Communication",
    items: [
      {
        id: "nav-notifications",
        label: "Notifications",
        href: "/operations/communication",
        iconKey: "notifications",
        requiredPermission: "notification:view",
        hideForRoles: ["Garage Manager"],
      },
    ],
  },
  {
    id: "reporting",
    label: "Reporting",
    items: [
      {
        id: "nav-reports",
        label: "Operational Reports",
        href: "/operations/reports",
        iconKey: "reports",
        requiredPermission: "report:view",
      },
      {
        id: "nav-analytics",
        label: "Management Analytics",
        href: "/operations/analytics",
        iconKey: "analytics",
        requiredPermission: "analytics:view",
      },
      {
        id: "nav-audit",
        label: "Audit Logs",
        href: "/operations/audit",
        iconKey: "audit",
        requiredPermission: "audit:view",
      },
    ],
  },
  {
    id: "administration",
    label: "Administration",
    items: [
      {
        id: "nav-company-employees",
        label: "Employees",
        href: "/admin/users",
        iconKey: "users",
        requiredPermission: "user:manage",
        hideOnPlatform: true,
      },
      {
        id: "nav-company-billing",
        label: "Subscription & Usage",
        href: "/admin/billing",
        iconKey: "finance",
        requiredPermission: "subscription:company:view",
        hideOnPlatform: true,
      },
      {
        id: "nav-company-support",
        label: "Support",
        href: "/admin/support",
        iconKey: "support",
        requiredPermission: "dashboard:view",
        hideOnPlatform: true,
      },
      {
        id: "nav-profile",
        label: "Profile & Security",
        href: "/profile",
        iconKey: "security",
        requiredPermission: "profile:password",
        hideOnPlatform: true,
        hideForRoles: [
          "Garage Manager",
          "Surveyor",
          "Claims Fraud Investigator",
          "Payment Administrator",
          "Underwriter",
        ],
      },
    ],
  },
];

const SUMMARY_CARD_DEFINITIONS: DashboardSummaryCard[] = [
  // System Administration summary statistics
  {
    id: "admin-total-users",
    label: "Total Users",
    value: 0,
    subtitle: "Registered system accounts",
    tone: "info",
    iconKey: "users",
    requiredPermission: "user:manage",
    href: "/admin/users",
    targetPermission: "user:manage",
  },
  {
    id: "admin-active-users",
    label: "Active Users",
    value: 0,
    subtitle: "Verified & enabled accounts",
    tone: "success",
    iconKey: "user-check",
    requiredPermission: "user:manage",
    href: "/admin/users",
    targetPermission: "user:manage",
  },
  {
    id: "admin-inactive-users",
    label: "Inactive Users",
    value: 0,
    subtitle: "Suspended or deactivated",
    tone: "error",
    iconKey: "user-x",
    requiredPermission: "user:manage",
    href: "/admin/users",
    targetPermission: "user:manage",
  },
  {
    id: "admin-pending-accounts",
    label: "Pending Accounts",
    value: 0,
    subtitle: "Awaiting activation or approval",
    tone: "warning",
    iconKey: "clock",
    requiredPermission: "user:manage",
    href: "/admin/users",
    targetPermission: "user:manage",
  },

  // Insurance Officer summary statistics
  {
    id: "ins-total-claims",
    label: "Total Claims",
    value: 0,
    subtitle: "Accessible insurance claims",
    tone: "info",
    iconKey: "claims",
    requiredPermission: "claim:view",
    href: "/claims/list",
    targetPermission: "claim:view",
  },
  {
    id: "ins-new-claims",
    label: "New Claims",
    value: 0,
    subtitle: "Awaiting initial processing",
    tone: "accent",
    iconKey: "file-plus",
    requiredPermission: "claim:review",
    href: "/claims/list",
    targetPermission: "claim:view",
  },
  {
    id: "ins-pending-claims",
    label: "Pending Claims",
    value: 0,
    subtitle: "Awaiting review or action",
    tone: "warning",
    iconKey: "clock",
    requiredPermission: "claim:review",
    href: "/claims/list",
    targetPermission: "claim:view",
  },
  {
    id: "ins-approved-claims",
    label: "Approved Claims",
    value: 0,
    subtitle: "Authorized by officers",
    tone: "success",
    iconKey: "check",
    requiredPermission: "claim:approve",
    href: "/claims/list",
    targetPermission: "claim:view",
  },

  // Surveyor summary statistics
  {
    id: "assessor-assigned",
    label: "Assigned Assessments",
    value: 0,
    subtitle: "Assigned vehicle inspections",
    tone: "info",
    iconKey: "assessments",
    requiredPermission: "assessment:view",
    href: "/operations/assessments",
    targetPermission: "assessment:view",
  },
  {
    id: "assessor-pending",
    label: "Pending Assessments",
    value: 0,
    subtitle: "Awaiting examination",
    tone: "warning",
    iconKey: "clock",
    requiredPermission: "assessment:view",
    href: "/operations/assessments",
    targetPermission: "assessment:view",
  },
  {
    id: "assessor-progress",
    label: "In Progress",
    value: 0,
    subtitle: "Currently being assessed",
    tone: "accent",
    iconKey: "activity",
    requiredPermission: "assessment:view",
    href: "/operations/assessments",
    targetPermission: "assessment:view",
  },
  {
    id: "assessor-completed",
    label: "Completed Assessments",
    value: 0,
    subtitle: "Completed assessment reports",
    tone: "success",
    iconKey: "check",
    requiredPermission: "assessment:view",
    href: "/operations/assessments",
    targetPermission: "assessment:view",
  },

  // Claims Fraud Investigator summary statistics
  {
    id: "fraud-flagged",
    label: "Flagged Claims",
    value: 0,
    subtitle: "Queued for investigation assignment",
    tone: "error",
    iconKey: "alert",
    requiredPermission: "investigation:view",
    href: "/operations/investigations",
    targetPermission: "investigation:view",
  },
  {
    id: "fraud-assigned",
    label: "Assigned Investigations",
    value: 0,
    subtitle: "Assigned by Claims Officer / Manager",
    tone: "warning",
    iconKey: "clock",
    requiredPermission: "investigation:view",
    href: "/operations/investigations",
    targetPermission: "investigation:view",
  },
  {
    id: "fraud-active",
    label: "Under Investigation",
    value: 0,
    subtitle: "Evidence and claim review in progress",
    tone: "info",
    iconKey: "investigations",
    requiredPermission: "investigation:view",
    href: "/operations/investigations",
    targetPermission: "investigation:view",
  },
  {
    id: "fraud-awaiting",
    label: "Awaiting Evidence",
    value: 0,
    subtitle: "Additional documentation requested",
    tone: "accent",
    iconKey: "clock",
    requiredPermission: "investigation:view",
    href: "/operations/investigations",
    targetPermission: "investigation:view",
  },
  {
    id: "fraud-reports",
    label: "Reports Submitted",
    value: 0,
    subtitle: "Awaiting authorized officer review",
    tone: "success",
    iconKey: "check",
    requiredPermission: "investigation:view",
    href: "/operations/investigations",
    targetPermission: "investigation:view",
  },
  {
    id: "fraud-closed",
    label: "Closed Cases",
    value: 0,
    subtitle: "Investigation closed after officer review",
    tone: "neutral",
    iconKey: "audit",
    requiredPermission: "investigation:view",
    href: "/operations/investigations",
    targetPermission: "investigation:view",
  },

  // Garage Manager summary statistics
  {
    id: "garage-assigned",
    label: "Assigned Repairs",
    value: 0,
    subtitle: "Tenders awarded to a garage",
    tone: "info",
    iconKey: "repairs",
    requiredPermission: "repair:manage",
    href: "/repairs?section=awarded",
    targetPermission: "repair:manage",
  },
  {
    id: "garage-pending-quotes",
    label: "Pending Quotations",
    value: 0,
    subtitle: "Quotations awaiting review",
    tone: "warning",
    iconKey: "file-plus",
    requiredPermission: "quotation:manage",
    href: "/repairs?section=quotes",
    targetPermission: "repair:manage",
  },
  {
    id: "garage-active",
    label: "Active Repairs",
    value: 0,
    subtitle: "Vehicles currently in repair",
    tone: "accent",
    iconKey: "activity",
    requiredPermission: "repair:manage",
    href: "/repairs?section=active",
    targetPermission: "repair:manage",
  },
  {
    id: "garage-completed",
    label: "Completed Repairs",
    value: 0,
    subtitle: "Completed repair jobs",
    tone: "success",
    iconKey: "check",
    requiredPermission: "repair:manage",
    href: "/repairs?section=completed",
    targetPermission: "repair:manage",
  },

  // Payment Administrator summary statistics
  {
    id: "pay-approved-settlements",
    label: "Approved Settlements",
    value: 0,
    subtitle: "Settlements approved for payment",
    tone: "info",
    iconKey: "badge-check",
    requiredPermission: "payment:view",
    href: "/operations/finance",
    targetPermission: "payment:view",
  },
  {
    id: "pay-pending",
    label: "Pending Payments",
    value: 0,
    subtitle: "Awaiting payment processing",
    tone: "warning",
    iconKey: "clock",
    requiredPermission: "payment:view",
    href: "/operations/finance",
    targetPermission: "payment:view",
  },
  {
    id: "pay-successful",
    label: "Successful Payments",
    value: 0,
    subtitle: "Completed payment transfers",
    tone: "success",
    iconKey: "check",
    requiredPermission: "payment:view",
    href: "/operations/finance",
    targetPermission: "payment:view",
  },
  {
    id: "pay-failed",
    label: "Failed Payments",
    value: 0,
    subtitle: "Transactions requiring attention",
    tone: "error",
    iconKey: "alert",
    requiredPermission: "payment:process",
    href: "/operations/finance",
    targetPermission: "payment:view",
  },
];

const CHART_DEFINITIONS: DashboardChartConfig[] = [
  // System Administrator charts
  {
    id: "chart-users-by-role",
    title: "Users by Role",
    subtitle: "Distribution of registered users across system roles",
    type: "bar",
    requiredPermission: "user:manage",
    xAxisLabel: "Role",
    points: [],
  },
  {
    id: "chart-account-activity",
    title: "Account Activity",
    subtitle: "Account activations, logins, and access changes over time",
    type: "area",
    requiredPermission: "audit:view",
    points: [],
  },

  // Insurance Officer charts
  {
    id: "chart-claims-by-status",
    title: "Claims by Status",
    subtitle: "Distribution across submitted, pending, approved, and rejected claims",
    type: "donut",
    requiredPermission: "claim:view",
    points: [],
  },
  {
    id: "chart-monthly-claims",
    title: "Monthly Claims",
    subtitle: "Claims intake trend over the selected date range",
    type: "line",
    requiredPermission: "claim:view",
    points: [],
  },

  // Surveyor charts
  {
    id: "chart-assessments-by-status",
    title: "Assessments by Status",
    subtitle: "Assigned, pending, in-progress, and completed assessments",
    type: "donut",
    requiredPermission: "assessment:view",
    points: [],
  },
  {
    id: "chart-monthly-assessments",
    title: "Monthly Assessments",
    subtitle: "Completed assessment reports over time",
    type: "bar",
    requiredPermission: "assessment:view",
    xAxisLabel: "Month",
    points: [],
  },

  // Claims Fraud Investigator charts
  {
    id: "chart-investigations-by-status",
    title: "Investigations by Status",
    subtitle: "Pending, active, and completed fraud investigations",
    type: "donut",
    requiredPermission: "investigation:view",
    points: [],
  },
  {
    id: "chart-flagged-claims",
    title: "Flagged Claims",
    subtitle: "Trend of flagged claims escalated for fraud review",
    type: "line",
    requiredPermission: "investigation:view",
    points: [],
  },

  // Garage Manager charts
  {
    id: "chart-repairs-by-status",
    title: "Repairs by Status",
    subtitle: "Requests, open tenders, active work, and completed repairs",
    type: "donut",
    requiredPermission: "repair:manage",
    points: [],
  },
  {
    id: "chart-repair-completion-trends",
    title: "Repair Completion Trends",
    subtitle: "Completed workshop repairs over the selected period",
    type: "area",
    requiredPermission: "repair:manage",
    points: [],
  },

  // Payment Administrator charts
  {
    id: "chart-payments-by-status",
    title: "Payments by Status",
    subtitle: "Approved, pending, successful, and failed payment distribution",
    type: "donut",
    requiredPermission: "payment:view",
    points: [],
  },
  {
    id: "chart-monthly-payment-amounts",
    title: "Monthly Payment Amounts",
    subtitle: "Disbursed settlement totals over the selected date range",
    type: "bar",
    requiredPermission: "payment:view",
    xAxisLabel: "Month",
    points: [],
  },
];

const QUICK_ACTION_DEFINITIONS: DashboardQuickAction[] = [
  // System Administrator quick actions
  {
    id: "qa-create-user",
    label: "Create User",
    description: "Provision a new staff or operational user account",
    href: "/admin/users?action=create-user",
    iconKey: "users",
    tone: "info",
    requiredPermission: "user:manage",
    requiresConfirmation: true,
    confirmTitle: "Proceed to Create User?",
    confirmDescription:
      "You are about to open user account provisioning. Backend permissions will be verified before continuing.",
  },
  {
    id: "qa-manage-roles",
    label: "Manage Roles",
    description: "Assign or update multi-role definitions on user accounts",
    href: "/admin/users?action=manage-roles",
    iconKey: "shield",
    tone: "accent",
    requiredPermission: "role:manage",
    requiresConfirmation: true,
    confirmTitle: "Proceed to Role Management?",
    confirmDescription:
      "Modifying role assignments changes user access across AcciSure modules.",
  },
  {
    id: "qa-manage-permissions",
    label: "Manage Permissions",
    description: "Configure individual permission overrides for users",
    href: "/admin/users?action=manage-permissions",
    iconKey: "badge-check",
    tone: "warning",
    requiredPermission: "role:manage",
    requiresConfirmation: true,
    confirmTitle: "Proceed to Permission Controls?",
    confirmDescription:
      "Custom permission updates take effect immediately on user sessions.",
  },

  // Insurance Officer quick actions
  {
    id: "qa-register-customer",
    label: "Register Customer",
    description: "Open policyholder directory and customer onboarding",
    href: "/operations/customers?action=register",
    iconKey: "user-check",
    tone: "info",
    requiredPermission: "customer:view",
  },
  {
    id: "qa-view-claims",
    label: "View Claims",
    description: "Open the claims queue and inspect claim records",
    href: "/claims/list",
    iconKey: "claims",
    tone: "success",
    requiredPermission: "claim:view",
  },
  {
    id: "qa-review-pending-claims",
    label: "Review Pending Claims",
    description: "Filter claims awaiting review or approval decisions",
    href: "/claims/list?status=Under%20Review",
    iconKey: "clock",
    tone: "warning",
    requiredPermission: "claim:review",
  },
  {
    id: "qa-new-claim",
    label: "File New Claim",
    description: "Submit incident photos and supporting documents",
    href: "/claims/new",
    iconKey: "file-plus",
    tone: "info",
    requiredPermission: "claim:create",
  },

  // Surveyor quick actions
  {
    id: "qa-start-assessment",
    label: "Start Assessment",
    description: "Begin a pending vehicle damage inspection",
    href: "/operations/assessments?action=start",
    iconKey: "assessments",
    tone: "info",
    requiredPermission: "assessment:view",
  },
  {
    id: "qa-review-ai-results",
    label: "Review triage results",
    description: "Inspect preliminary AI damage scoring and estimates",
    href: "/operations/assessments?action=ai-results",
    iconKey: "sparkles",
    tone: "accent",
    requiredPermission: "assessment:review",
  },
  {
    id: "qa-submit-assessment-report",
    label: "Submit Report",
    description: "Finalize and submit a verified damage assessment report",
    href: "/operations/assessments?action=submit-report",
    iconKey: "check",
    tone: "success",
    requiredPermission: "assessment:review",
    requiresConfirmation: true,
    confirmTitle: "Open Assessment Report Submission?",
    confirmDescription:
      "Submitted assessment reports are forwarded directly to Insurance Officers for claim decisions.",
  },

  // Claims Fraud Investigator quick actions
  {
    id: "qa-view-flagged-claims",
    label: "View Flagged Claims",
    description: "Inspect claims escalated with fraud risk indicators",
    href: "/operations/investigations?filter=flagged",
    iconKey: "alert",
    tone: "error",
    requiredPermission: "investigation:view",
  },
  {
    id: "qa-start-investigation",
    label: "Start Investigation",
    description: "Open an active investigation case for flagged claims",
    href: "/operations/investigations?action=start",
    iconKey: "investigations",
    tone: "warning",
    requiredPermission: "investigation:manage",
  },
  {
    id: "qa-submit-investigation-report",
    label: "Submit Report",
    description: "Submit completed fraud investigation findings",
    href: "/operations/investigations?action=submit-report",
    iconKey: "reports",
    tone: "success",
    requiredPermission: "investigation:manage",
    requiresConfirmation: true,
    confirmTitle: "Open Investigation Report Submission?",
    confirmDescription:
      "Confirm you want to proceed to submit official fraud investigation findings.",
  },

  // Garage Manager quick actions
  {
    id: "qa-view-assignments",
    label: "View Assignments",
    description: "Review repair jobs awarded to your workshop",
    href: "/repairs?section=awarded",
    iconKey: "repairs",
    tone: "info",
    requiredPermission: "repair:manage",
  },
  {
    id: "qa-submit-quotation",
    label: "Submit Quotation",
    description: "Submit repair cost, parts, labor, time, and approach for an open tender",
    href: "/repairs?section=tenders",
    iconKey: "file-plus",
    tone: "warning",
    requiredPermission: "quotation:manage",
    requiresConfirmation: true,
    confirmTitle: "Proceed to Quotation Submission?",
    confirmDescription:
      "Submitted quotations are compared by the insurance company before a garage is approved.",
  },
  {
    id: "qa-update-repair-progress",
    label: "Update Repair Progress",
    description: "Record repair progress, then submit the completion report, invoice, and evidence",
    href: "/repairs?section=active",
    iconKey: "activity",
    tone: "success",
    requiredPermission: "repair:manage",
  },

  // Payment Administrator quick actions
  {
    id: "qa-view-settlements",
    label: "View Settlements",
    description: "Inspect approved claim settlements awaiting payment",
    href: "/operations/finance?view=settlements",
    iconKey: "badge-check",
    tone: "info",
    requiredPermission: "payment:view",
  },
  {
    id: "qa-process-payment",
    label: "Process Payment",
    description: "Authorize and execute approved settlement disbursements",
    href: "/operations/finance?action=process-payment",
    iconKey: "finance",
    tone: "success",
    requiredPermission: "payment:process",
    requiresConfirmation: true,
    confirmTitle: "Confirm Payment Processing?",
    confirmDescription:
      "Payment processing is a sensitive financial operation. Your authorization will be verified before opening settlement execution.",
  },
  {
    id: "qa-view-transactions",
    label: "View Transactions",
    description: "Audit completed, pending, and failed payment records",
    href: "/operations/finance?view=transactions",
    iconKey: "reports",
    tone: "accent",
    requiredPermission: "payment:view",
  },
];

const RECORDS_SECTION_DEFINITIONS: Omit<DashboardRecordsSection, "records">[] =
  [
    {
      id: "records-claims",
      title: "Recent Claims",
      viewAllHref: "/claims/list",
      viewAllLabel: "View all claims",
      requiredPermission: "claim:view",
      emptyTitle: "No recent claims",
      emptyDescription:
        "Claim records returned by the backend for the selected date range will appear here.",
    },
    {
      id: "records-assessments",
      title: "Recent Assessments",
      viewAllHref: "/operations/assessments",
      viewAllLabel: "View all assessments",
      requiredPermission: "assessment:view",
      emptyTitle: "No recent assessments",
      emptyDescription:
        "Vehicle damage assessment records for the selected date range will appear here.",
    },
    {
      id: "records-investigations",
      title: "Recent Investigations",
      viewAllHref: "/operations/investigations",
      viewAllLabel: "View all investigations",
      requiredPermission: "investigation:view",
      emptyTitle: "No recent investigations",
      emptyDescription:
        "Flagged claim investigation records for the selected date range will appear here.",
    },
    {
      id: "records-repairs",
      title: "Recent Repairs",
      viewAllHref: "/repairs",
      viewAllLabel: "View all repairs",
      requiredPermission: "repair:manage",
      emptyTitle: "No recent repairs",
      emptyDescription:
        "Repair requests, quotations, and workshop jobs for the selected date range will appear here.",
    },
    {
      id: "records-payments",
      title: "Recent Payment Transactions",
      viewAllHref: "/operations/finance",
      viewAllLabel: "View all transactions",
      requiredPermission: "payment:view",
      emptyTitle: "No recent transactions",
      emptyDescription:
        "Approved settlement and payment transaction records will appear here.",
    },
    {
      id: "records-users",
      title: "Recent User Accounts",
      viewAllHref: "/admin/users",
      viewAllLabel: "Manage all users",
      requiredPermission: "user:manage",
      emptyTitle: "No recent account updates",
      emptyDescription:
        "User account registrations and role changes for the selected date range will appear here.",
    },
  ];

function buildAuthorizedDashboardShell(
  body: DashboardRequestBody
): DashboardConfigResponse {
  const permSet = new Set(body.permissions ?? []);
  const hasPerm = (perm: string) => permSet.has(perm);
  const from = body.from?.trim() ?? "";
  const to = body.to?.trim() ?? "";
  const timezone = body.timezone?.trim() || "UTC";

  const roles = body.roles ?? [];
  const investigatorDesk = seesOnlyReferredClaims(body.permissions ?? []);
  const navigationGroups = filterPlatformDemoNavigation(
    ALL_NAVIGATION_GROUPS.map((group) => ({
      ...group,
      items: group.items
        .filter((item) => hasPerm(item.requiredPermission))
        .filter((item) => !(hasPerm("platform:view") && item.hideOnPlatform))
        .filter(
          (item) =>
            !item.requiredRoles?.length ||
            item.requiredRoles.some((role) => roles.includes(role))
        )
        .filter(
          (item) =>
            !item.hideForRoles?.some((role) => roles.includes(role))
        )
        .map((item) => {
          if (!investigatorDesk) return item;
          if (item.id === "nav-claims") return { ...item, label: "Assigned Claims" };
          if (item.id === "nav-reports") return { ...item, label: "Investigation Reports" };
          return item;
        }),
    })).filter((group) => group.items.length > 0)
  );

  const summaryCards = SUMMARY_CARD_DEFINITIONS.filter((card) =>
    hasPerm(card.requiredPermission)
  );

  const charts = CHART_DEFINITIONS.filter((chart) =>
    hasPerm(chart.requiredPermission)
  );

  const quickActions = QUICK_ACTION_DEFINITIONS.filter((action) =>
    hasPerm(action.requiredPermission)
  );

  const recordsSections: DashboardRecordsSection[] =
    RECORDS_SECTION_DEFINITIONS.filter((sec) =>
      hasPerm(sec.requiredPermission)
    ).map((sec) => ({ ...sec, records: [] }));

  const hasOperationalWorkArea =
    hasPerm("user:manage") ||
    hasPerm("claim:review") ||
    hasPerm("claim:approve") ||
    hasPerm("assessment:view") ||
    hasPerm("investigation:view") ||
    hasPerm("repair:manage") ||
    hasPerm("payment:view");

  const hasActivityFeed =
    hasPerm("audit:view") ||
    hasPerm("user:manage") ||
    hasPerm("claim:view") ||
    hasPerm("assessment:view") ||
    hasPerm("investigation:view") ||
    hasPerm("repair:manage") ||
    hasPerm("payment:view");

  const layout: DashboardLayoutConfig = {
    header: true,
    filters: true,
    overview: summaryCards.length > 0,
    analytics: charts.length > 0,
    workArea: hasOperationalWorkArea,
    records: recordsSections.length > 0,
    activity: hasActivityFeed,
    shortcuts: quickActions.length > 0,
    notifications: hasPerm("notification:view"),
  };

  return {
    generatedAt: new Date().toISOString(),
    user: {
      id: body.userId ?? "",
      fullName: body.fullName ?? "Member",
      roles: body.roles ?? [],
      permissions: Array.from(permSet),
    },
    dateRange: { from, to, timezone },
    layout,
    navigationGroups,
    summaryCards,
    charts,
    pendingTasks: [],
    recentActivities: [],
    recentClaims: [],
    recordsSections,
    quickActions,
    notifications: [],
  };
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as DashboardRequestBody;
  if (!body.userId || !Array.isArray(body.permissions)) {
    return Response.json(
      { error: "Authorized user session and permissions are required." },
      { status: 401 }
    );
  }

  const rangeCheck = validateDateRange(
    body.from?.trim() ?? "",
    body.to?.trim() ?? ""
  );
  if (!rangeCheck.valid) {
    return Response.json(
      { error: rangeCheck.error ?? "Invalid date range." },
      { status: 400 }
    );
  }

  // Company sessions load GET /api/v1/dashboard from Nest. This BFF only
  // builds the local permission shell used by demo / no-session callers.
  return Response.json(buildAuthorizedDashboardShell(body));
}
