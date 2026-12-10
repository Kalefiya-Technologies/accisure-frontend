"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  ClipboardList,
  CreditCard,
  MailCheck,
  ShieldCheck,
} from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { PageHeader, StatusBadge } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import {
  createPlatformWorkspaceSeed,
  platformWorkspaceSummary,
  readPlatformWorkspaces,
} from "@/app/lib/platform-workspace";

const PENDING_APPLICATION_STATUSES = new Set([
  "Submitted",
  "Under Review",
  "Additional Documents Requested",
]);

export default function PlatformPage() {
  const { currentUser } = useAuth();
  const { state: onboarding } = usePlatformOnboarding();
  const [workspaces, setWorkspaces] = useState(createPlatformWorkspaceSeed);
  useEffect(() => {
    setWorkspaces(readPlatformWorkspaces());
  }, []);
  const workspaceSummary = platformWorkspaceSummary(workspaces);

  const pendingApplications = onboarding.applications.filter((app) =>
    PENDING_APPLICATION_STATUSES.has(app.status)
  ).length;
  const outstandingInvitations = onboarding.invitations.filter(
    (invite) => invite.status === "Pending" || invite.status === "Resent"
  ).length;

  const recentApplications = [...onboarding.applications]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);
  const recentApprovals = onboarding.applications
    .filter((app) => app.status === "Approved")
    .sort((a, b) => (b.decidedAt ?? b.updatedAt).localeCompare(a.decidedAt ?? a.updatedAt))
    .slice(0, 5);
  const recentAudit = [...onboarding.reviewHistory]
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, 5);

  const name = currentUser
    ? `${currentUser.firstName} ${currentUser.lastName}`.trim()
    : "Platform Administrator";

  const kpis = [
    {
      label: "Pending Applications",
      value: pendingApplications,
      href: "/admin/insurer-applications",
      icon: ClipboardList,
      tone: "text-amber-700 bg-amber-50",
    },
    {
      label: "Active Companies",
      value: workspaceSummary.activeCompanies,
      href: "/platform/companies",
      icon: Building2,
      tone: "text-emerald-700 bg-emerald-50",
    },
    {
      label: "Past Due Subscriptions",
      value: workspaceSummary.pastDueSubscriptions,
      href: "/platform/subscriptions",
      icon: CreditCard,
      tone: "text-rose-700 bg-rose-50",
    },
    {
      label: "Outstanding Invitations",
      value: outstandingInvitations,
      href: "/admin/invitations",
      icon: MailCheck,
      tone: "text-sky-700 bg-sky-50",
    },
  ] as const;

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell>
        <div className="space-y-6">
          <PageHeader
            title="Platform Administration"
            description="AcciSure's customers are insurance companies. Each company manages its own insurance business in a separate workspace."
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-card">
                <ShieldCheck className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                Platform governance
              </span>
            }
          />

          <p className="text-sm text-navy/75">
            {name} manages those companies as Platform Administrator. This
            screen does not open a company&apos;s policyholders, claims, repairs, or
            payments.
          </p>

          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {kpis.map(({ label, value, href, icon: Icon, tone }) => (
              <Link
                key={label}
                href={href}
                className={`${panel} flex items-start justify-between gap-3 p-4 transition hover:border-navy/25`}
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/55">
                    {label}
                  </p>
                  <p className="mt-2 font-display text-3xl text-navy">{value}</p>
                </div>
                <span className={`flex h-10 w-10 items-center justify-center rounded-md ${tone}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            ))}
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            <article className={`${panel} p-5`}>
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-navy">Recent Applications</h2>
                <Link href="/admin/insurer-applications" className="text-xs font-semibold text-primary hover:underline">
                  View all
                </Link>
              </div>
              <ul className="space-y-3">
                {recentApplications.map((app) => (
                  <li key={app.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-navy">{app.companyName}</p>
                      <p className="text-xs text-navy/55">{app.id}</p>
                    </div>
                    <StatusBadge status={app.status} showDot />
                  </li>
                ))}
                {recentApplications.length === 0 && (
                  <li className="text-sm text-navy/60">No applications yet.</li>
                )}
              </ul>
            </article>

            <article className={`${panel} p-5`}>
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-navy">Recent Approvals</h2>
                <Link href="/platform/companies" className="text-xs font-semibold text-primary hover:underline">
                  Companies
                </Link>
              </div>
              <ul className="space-y-3">
                {recentApprovals.map((app) => (
                  <li key={app.id} className="min-w-0">
                    <p className="truncate text-sm font-medium text-navy">{app.companyName}</p>
                    <p className="text-xs text-navy/55">
                      Approved {app.decidedAt ? new Date(app.decidedAt).toLocaleDateString() : "—"}
                    </p>
                  </li>
                ))}
                {recentApprovals.length === 0 && (
                  <li className="text-sm text-navy/60">No approvals yet.</li>
                )}
              </ul>
            </article>

            <article className={`${panel} p-5`}>
              <div className="mb-3 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-navy">Recent Audit Events</h2>
                <Link href="/platform/audit" className="text-xs font-semibold text-primary hover:underline">
                  Audit logs
                </Link>
              </div>
              <ul className="space-y-3">
                {recentAudit.map((entry) => (
                  <li key={entry.id} className="min-w-0">
                    <p className="truncate text-sm font-medium text-navy">{entry.action}</p>
                    <p className="text-xs text-navy/55">
                      {entry.actorName} · {new Date(entry.occurredAt).toLocaleString()}
                    </p>
                  </li>
                ))}
                {recentAudit.length === 0 && (
                  <li className="text-sm text-navy/60">No audit events yet.</li>
                )}
              </ul>
            </article>
          </section>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
