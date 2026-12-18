"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { PageHeader, StatusBadge } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  nestComplianceOverview,
  type NestComplianceOverview,
} from "@/app/lib/platform-ops-api";
import {
  complianceOverviewCounts,
  readPlatformCompliance,
  type PlatformComplianceState,
} from "@/app/lib/platform-compliance";
import {
  readPlatformWorkspaces,
  type PlatformCompanyWorkspace,
} from "@/app/lib/platform-workspace";

const MODULES = [
  {
    title: "Company Compliance",
    href: "/platform/compliance/companies",
    detail: "Licence, document and regulatory status by company workspace.",
  },
  {
    title: "Compliance Issues",
    href: "/platform/compliance/issues",
    detail: "Open findings that need platform follow-up.",
  },
  {
    title: "Compliance Notices & Directives",
    href: "/platform/compliance/notices",
    detail: "Publish directives to insurance companies.",
    badge: "New",
  },
  {
    title: "Corrective Actions",
    href: "/platform/compliance/corrective-actions",
    detail: "Track remediation work against open issues.",
  },
  {
    title: "Audit Logs",
    href: "/platform/compliance/audit-logs",
    detail: "Application reviews, invitations and activation events.",
  },
  {
    title: "Compliance Reports",
    href: "/platform/compliance/reports",
    detail: "Summary counts for governance reporting.",
  },
] as const;

export default function ComplianceOverviewPage() {
  const nestOn = isBackendAuthConfigured();
  const [workspaces, setWorkspaces] = useState<PlatformCompanyWorkspace[]>([]);
  const [compliance, setCompliance] = useState<PlatformComplianceState | null>(null);
  const [overview, setOverview] = useState<NestComplianceOverview | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (nestOn) {
      void nestComplianceOverview()
        .then(setOverview)
        .catch((err) => setError(nestErrorMessage(err)));
      return;
    }
    setWorkspaces(readPlatformWorkspaces());
    setCompliance(readPlatformCompliance());
  }, [nestOn]);

  const counts = useMemo(
    () =>
      compliance
        ? complianceOverviewCounts(compliance)
        : { openIssues: 0, publishedNotices: 0, openActions: 0, overdueActions: 0 },
    [compliance]
  );

  const actionRequiredCompanies = overview
    ? overview.actionRequired
    : workspaces.filter(
        (company) =>
          company.compliance.licenseVerification === "Action Required" ||
          company.compliance.documentReview === "Action Required" ||
          company.compliance.regulatoryStatus === "Action Required"
      ).length;

  const kpis = [
    {
      label: "Companies monitored",
      value: overview?.companiesMonitored ?? workspaces.length,
      href: "/platform/compliance/companies",
    },
    { label: "Action required", value: actionRequiredCompanies, href: "/platform/compliance/companies" },
    { label: "Open issues", value: overview?.openIssues ?? counts.openIssues, href: "/platform/compliance/issues" },
    {
      label: "Open corrective actions",
      value: overview?.openActions ?? counts.openActions,
      href: "/platform/compliance/corrective-actions",
    },
  ];

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Compliance & Audit" }, { label: "Overview" }]}>
        <div className="space-y-6">
          <PageHeader
            title="Compliance Overview"
            description="Platform governance only: company licence posture, issues, notices, corrective actions and audit history. Company claims and policies are not shown here."
          />
          {error && <p className="text-sm text-error">{error}</p>}

          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {kpis.map((kpi) => (
              <Link
                key={kpi.label}
                href={kpi.href}
                className={`${panel} p-4 transition hover:border-navy/25`}
              >
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/55">
                  {kpi.label}
                </p>
                <p className="mt-2 font-display text-3xl text-navy">{kpi.value}</p>
              </Link>
            ))}
          </section>

          <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {MODULES.map((module) => (
              <Link
                key={module.href}
                href={module.href}
                className={`${panel} space-y-2 p-5 transition hover:border-navy/25`}
              >
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-semibold text-navy">{module.title}</h2>
                  {"badge" in module && module.badge ? (
                    <StatusBadge status={module.badge} />
                  ) : null}
                </div>
                <p className="text-sm text-navy/65">{module.detail}</p>
              </Link>
            ))}
          </section>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
