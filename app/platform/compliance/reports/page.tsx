"use client";

import { useEffect, useMemo, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { PageHeader } from "@/app/components/ui";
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

export default function ComplianceReportsPage() {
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

  const reportRows = useMemo(() => {
    const counts = compliance
      ? complianceOverviewCounts(compliance)
      : { openIssues: 0, publishedNotices: 0, openActions: 0, overdueActions: 0 };

    const companies = overview?.companies ?? workspaces.map((company) => ({
      licenseVerification: company.compliance.licenseVerification,
    }));
    const byLicense = companies.reduce<Record<string, number>>((acc, company) => {
      const key = company.licenseVerification;
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {});

    return [
      {
        title: "Company posture",
        rows: [
          ["Companies monitored", overview?.companiesMonitored ?? workspaces.length],
          ["Licence verified", byLicense.Verified ?? 0],
          ["Licence in review", byLicense["In Review"] ?? 0],
          ["Licence action required", byLicense["Action Required"] ?? 0],
          ["Licence not started", byLicense["Not Started"] ?? 0],
        ] as [string, number][],
      },
      {
        title: "Issues & remediation",
        rows: [
          ["Open issues", overview?.openIssues ?? counts.openIssues],
          ["Published notices", overview?.publishedNotices ?? counts.publishedNotices],
          ["Open corrective actions", overview?.openActions ?? counts.openActions],
          ["Overdue corrective actions", overview?.overdueActions ?? counts.overdueActions],
        ] as [string, number][],
      },
    ];
  }, [compliance, overview, workspaces]);

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell
        breadcrumbs={[
          { label: "Compliance & Audit", href: "/platform/compliance" },
          { label: "Compliance Reports" },
        ]}
      >
        <div className="space-y-5">
          <PageHeader
            title="Compliance Reports"
            description="Governance summary counts for platform administrators. Export and company-claim analytics are out of scope here."
          />
          {error && <p className="text-sm text-error">{error}</p>}

          <div className="grid gap-4 lg:grid-cols-2">
            {reportRows.map((section) => (
              <section key={section.title} className={`${panel} p-5`}>
                <h2 className="text-sm font-semibold text-navy">{section.title}</h2>
                <ul className="mt-3 divide-y divide-navy/10">
                  {section.rows.map(([label, value]) => (
                    <li
                      key={label}
                      className="flex items-center justify-between gap-3 py-2 text-sm"
                    >
                      <span className="text-navy/75">{label}</span>
                      <span className="font-semibold text-navy">{value}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
