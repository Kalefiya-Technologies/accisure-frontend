"use client";

import Link from "next/link";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { PageHeader, StatusBadge } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { usePlatformWorkspaces } from "@/app/lib/use-platform-workspaces";

export default function CompanyCompliancePage() {
  const workspaces = usePlatformWorkspaces();

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell
        breadcrumbs={[
          { label: "Compliance & Audit", href: "/platform/compliance" },
          { label: "Company Compliance" },
        ]}
      >
        <div className="space-y-5">
          <PageHeader
            title="Company Compliance"
            description="Licence verification, document review and regulatory status for each insurance company workspace."
          />

          <section className={`${panel} overflow-hidden`}>
            <ul className="divide-y divide-navy/10">
              {workspaces.map((company) => (
                <li
                  key={company.id}
                  className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <Link
                      href={`/platform/companies/${encodeURIComponent(company.id)}`}
                      className="text-sm font-semibold text-navy hover:underline"
                    >
                      {company.name}
                    </Link>
                    <p className="text-xs text-navy/55">
                      Workspace {company.status} · {company.id}
                      {company.applicationId
                        ? ` · App ${company.applicationId}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge status={company.compliance.licenseVerification} />
                    <StatusBadge status={company.compliance.documentReview} />
                    <StatusBadge status={company.compliance.regulatoryStatus} />
                  </div>
                </li>
              ))}
              {workspaces.length === 0 && (
                <li className="px-5 py-8 text-sm text-navy/60">
                  No company workspaces yet. Approved insurers appear here after
                  application approval.
                </li>
              )}
            </ul>
          </section>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
