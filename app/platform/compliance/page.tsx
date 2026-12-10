"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { DataTable, type DataTableColumn, PageHeader, StatusBadge } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import {
  createPlatformWorkspaceSeed,
  readPlatformWorkspaces,
  type PlatformCompanyWorkspace,
} from "@/app/lib/platform-workspace";

interface AuditRow {
  id: string;
  occurredAt: string;
  action: string;
  actorName: string;
  detail: string;
}

export default function PlatformCompliancePage() {
  const { state } = usePlatformOnboarding();
  const [workspaces, setWorkspaces] = useState<PlatformCompanyWorkspace[]>(
    createPlatformWorkspaceSeed
  );

  useEffect(() => {
    setWorkspaces(readPlatformWorkspaces());
  }, []);

  const rows = useMemo<AuditRow[]>(() => {
    const reviews = state.reviewHistory.map((entry) => ({
      id: entry.id,
      occurredAt: entry.occurredAt,
      action: entry.action,
      actorName: entry.actorName,
      detail: entry.note || entry.applicationId,
    }));
    const invites = state.invitationEvents.map((entry) => ({
      id: entry.id,
      occurredAt: entry.occurredAt,
      action: entry.eventType,
      actorName: entry.actorName,
      detail: entry.note || entry.invitationId,
    }));
    return [...reviews, ...invites].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }, [state.invitationEvents, state.reviewHistory]);

  const columns: DataTableColumn<AuditRow>[] = [
    {
      key: "occurredAt",
      header: "When",
      render: (row) => (
        <span className="text-xs text-navy/70">{new Date(row.occurredAt).toLocaleString()}</span>
      ),
    },
    {
      key: "action",
      header: "Activity",
      render: (row) => <span className="text-sm font-semibold text-navy">{row.action}</span>,
    },
    {
      key: "actorName",
      header: "Actor",
      render: (row) => <span className="text-sm text-navy/80">{row.actorName}</span>,
    },
    {
      key: "detail",
      header: "Detail",
      render: (row) => <span className="text-sm text-navy/70">{row.detail}</span>,
    },
  ];

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Compliance & Audit" }]}>
        <div className="space-y-6">
          <PageHeader
            title="Compliance & Audit"
            description="Platform governance only: application reviews, activations, suspensions, subscriptions and invitations. Company claim and policy activity is not shown here."
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-card">
                <ShieldCheck className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                Governance
              </span>
            }
          />

          <section className={`${panel} overflow-hidden`}>
            <div className="border-b border-navy/10 px-5 py-4">
              <h2 className="text-sm font-semibold text-navy">Compliance review</h2>
              <p className="mt-1 text-xs text-navy/60">
                License verification, required documents and company status.
              </p>
            </div>
            <ul className="divide-y divide-navy/10">
              {workspaces.map((company) => (
                <li key={company.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <Link
                      href={`/platform/companies/${encodeURIComponent(company.id)}`}
                      className="text-sm font-semibold text-navy hover:underline"
                    >
                      {company.name}
                    </Link>
                    <p className="text-xs text-navy/55">Workspace {company.status}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <StatusBadge status={company.compliance.licenseVerification} />
                    <StatusBadge status={company.compliance.documentReview} />
                    <StatusBadge status={company.compliance.regulatoryStatus} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-navy">Audit logs</h2>
            <DataTable
              data={rows}
              columns={columns}
              keyExtractor={(row) => row.id}
              emptyTitle="No platform audit events"
              emptyDescription="Application reviews and invitation activity appear here."
            />
          </section>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
