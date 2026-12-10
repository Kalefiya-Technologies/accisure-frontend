"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3 } from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { PageHeader } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import { readSupportRequests } from "@/app/lib/platform-support";
import {
  createPlatformWorkspaceSeed,
  platformWorkspaceSummary,
  readPlatformWorkspaces,
  displaySubscriptionStatus,
} from "@/app/lib/platform-workspace";

export default function PlatformAnalyticsPage() {
  const { state } = usePlatformOnboarding();
  const [workspaces, setWorkspaces] = useState(createPlatformWorkspaceSeed);
  const [supportCount, setSupportCount] = useState(0);

  useEffect(() => {
    setWorkspaces(readPlatformWorkspaces());
    setSupportCount(readSupportRequests().filter((request) => request.status !== "Closed").length);
  }, []);

  const summary = platformWorkspaceSummary(workspaces);
  const applicationsByStatus = useMemo(() => {
    const counts = new Map<string, number>();
    for (const app of state.applications) counts.set(app.status, (counts.get(app.status) ?? 0) + 1);
    return Array.from(counts.entries());
  }, [state.applications]);
  const subscriptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const company of workspaces) {
      const status = displaySubscriptionStatus(company);
      counts.set(status, (counts.get(status) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [workspaces]);

  const sections = [
    { title: "Application trends", rows: applicationsByStatus },
    { title: "Subscription trends", rows: subscriptions },
    {
      title: "Activation trends",
      rows: [
        ["Activated workspaces", workspaces.filter((company) => company.activatedAt).length],
        ["Pending activation", summary.invitationPending + summary.activationIncomplete],
      ] as [string, number][],
    },
    {
      title: "Company growth",
      rows: [
        ["Active companies", summary.activeCompanies],
        ["Suspended companies", summary.suspendedCompanies],
      ] as [string, number][],
    },
    {
      title: "Support statistics",
      rows: [["Open support cases", supportCount]] as [string, number][],
    },
  ];

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Platform Analytics" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Platform Analytics"
            description="Platform-level reporting only. These reports do not include customer records, policies, claims or settlements."
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-card">
                <BarChart3 className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                Companies, not insurance operations
              </span>
            }
          />
          <section className="grid gap-4 lg:grid-cols-2">
            {sections.map((section) => (
              <article key={section.title} className={`${panel} p-5`}>
                <h2 className="text-sm font-semibold text-navy">{section.title}</h2>
                <ul className="mt-3 divide-y divide-navy/10">
                  {section.rows.map(([label, value]) => (
                    <li key={label} className="flex items-center justify-between py-2 text-sm">
                      <span className="text-navy/70">{label}</span>
                      <span className="font-semibold text-navy">{value}</span>
                    </li>
                  ))}
                  {section.rows.length === 0 && (
                    <li className="py-2 text-sm text-navy/60">No data yet.</li>
                  )}
                </ul>
              </article>
            ))}
          </section>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
