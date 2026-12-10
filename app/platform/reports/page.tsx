"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { PageHeader } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import {
  createPlatformWorkspaceSeed,
  platformWorkspaceSummary,
  readPlatformWorkspaces,
} from "@/app/lib/platform-workspace";

export default function PlatformReportsPage() {
  const { state } = usePlatformOnboarding();
  const [workspaces, setWorkspaces] = useState(createPlatformWorkspaceSeed);
  useEffect(() => {
    setWorkspaces(readPlatformWorkspaces());
  }, []);
  const summary = platformWorkspaceSummary(workspaces);

  const byStatus = useMemo(() => {
    const counts = new Map<string, number>();
    for (const app of state.applications) {
      counts.set(app.status, (counts.get(app.status) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [state.applications]);

  const cards = [
    { label: "Total applications", value: state.applications.length },
    { label: "Active company workspaces", value: summary.activeCompanies },
    { label: "Suspended workspaces", value: summary.suspendedCompanies },
    { label: "Past due subscriptions", value: summary.pastDueSubscriptions },
    {
      label: "Pending invitations",
      value: state.invitations.filter(
        (invite) => invite.status === "Pending" || invite.status === "Resent"
      ).length,
    },
    { label: "Review events logged", value: state.reviewHistory.length },
  ];

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Reports" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Platform Reports"
            description="High-level platform governance metrics across companies, applications, subscriptions and invitations."
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-card">
                <BarChart3 className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                Platform only
              </span>
            }
          />

          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => (
              <article key={card.label} className={`${panel} p-4`}>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/55">
                  {card.label}
                </p>
                <p className="mt-2 font-display text-3xl text-navy">{card.value}</p>
              </article>
            ))}
          </section>

          <section className={`${panel} p-5`}>
            <h2 className="text-sm font-semibold text-navy">Applications by status</h2>
            <ul className="mt-4 divide-y divide-navy/10">
              {byStatus.map(([status, count]) => (
                <li
                  key={status}
                  className="flex items-center justify-between gap-3 py-2 text-sm"
                >
                  <span className="text-navy/75">{status}</span>
                  <span className="font-semibold text-navy">{count}</span>
                </li>
              ))}
              {byStatus.length === 0 && (
                <li className="py-2 text-sm text-navy/60">No application data.</li>
              )}
            </ul>
          </section>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
