"use client";

import { useEffect, useMemo, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { PageHeader } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  APPLICATION_STATUS_LABEL,
  nestPlatformAnalytics,
  SUBSCRIPTION_ANALYTICS_LABEL,
  type NestPlatformAnalytics,
} from "@/app/lib/platform-ops-api";
import { readSupportRequests } from "@/app/lib/platform-support";
import {
  platformWorkspaceSummary,
  readPlatformWorkspaces,
  displaySubscriptionStatus,
  type PlatformCompanyWorkspace,
} from "@/app/lib/platform-workspace";

export default function PlatformAnalyticsPage() {
  const { state } = usePlatformOnboarding();
  const nestOn = isBackendAuthConfigured();
  const [workspaces, setWorkspaces] = useState<PlatformCompanyWorkspace[]>([]);
  const [supportCount, setSupportCount] = useState(0);
  const [analytics, setAnalytics] = useState<NestPlatformAnalytics | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (nestOn) {
      void nestPlatformAnalytics()
        .then(setAnalytics)
        .catch((err) => setError(nestErrorMessage(err)));
      return;
    }
    setWorkspaces(readPlatformWorkspaces());
    setSupportCount(readSupportRequests().filter((request) => request.status !== "Closed").length);
  }, [nestOn]);

  const summary = platformWorkspaceSummary(workspaces);
  const applicationsByStatus = useMemo(() => {
    if (analytics) {
      return Object.entries(analytics.applications).map(
        ([status, count]) =>
          [APPLICATION_STATUS_LABEL[status] ?? status, count] as [string, number]
      );
    }
    const counts = new Map<string, number>();
    for (const app of state.applications) counts.set(app.status, (counts.get(app.status) ?? 0) + 1);
    return Array.from(counts.entries());
  }, [analytics, state.applications]);
  const subscriptions = useMemo(() => {
    if (analytics) {
      return Object.entries(analytics.subscriptions).map(
        ([status, count]) =>
          [SUBSCRIPTION_ANALYTICS_LABEL[status] ?? status, count] as [string, number]
      );
    }
    const counts = new Map<string, number>();
    for (const company of workspaces) {
      const status = displaySubscriptionStatus(company);
      counts.set(status, (counts.get(status) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [analytics, workspaces]);

  const sections = [
    { title: "Application trends", rows: applicationsByStatus },
    { title: "Subscription trends", rows: subscriptions },
    {
      title: "Activation trends",
      rows: analytics
        ? ([
            ["Activated workspaces", analytics.activation.activated],
            ["Invitation pending", analytics.activation.invitationPending],
          ] as [string, number][])
        : ([
            ["Activated workspaces", workspaces.filter((company) => company.activatedAt).length],
            ["Pending activation", summary.invitationPending + summary.activationIncomplete],
          ] as [string, number][]),
    },
    {
      title: "Company growth",
      rows: analytics
        ? ([
            ["Active companies", analytics.companies.active],
            ["Suspended companies", analytics.companies.suspended],
          ] as [string, number][])
        : ([
            ["Active companies", summary.activeCompanies],
            ["Suspended companies", summary.suspendedCompanies],
          ] as [string, number][]),
    },
    {
      title: "Support statistics",
      rows: [
        ["Open support cases", analytics ? analytics.openSupportTickets : supportCount],
      ] as [string, number][],
    },
  ];

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Platform Analytics" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Platform Analytics"
            description="Platform-level reporting only. These reports do not include customer records, policies, claims or settlements."
          />
          {error && <p className={`${panel} p-4 text-sm text-error`}>{error}</p>}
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
