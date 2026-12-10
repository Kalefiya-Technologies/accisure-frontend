"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Building2,
  ClipboardList,
  CreditCard,
  MailCheck,
  Search,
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
  recentlyActivatedCompanies,
  workspaceHealthSummary,
} from "@/app/lib/platform-workspace";

const PENDING_APPLICATION_STATUSES = new Set([
  "Submitted",
  "Under Review",
  "Additional Documents Requested",
]);

export default function PlatformPage() {
  const router = useRouter();
  const { currentUser } = useAuth();
  const { state: onboarding } = usePlatformOnboarding();
  const [workspaces, setWorkspaces] = useState(createPlatformWorkspaceSeed);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchScope, setSearchScope] = useState<
    "companies" | "applications" | "invitations"
  >("companies");

  useEffect(() => {
    setWorkspaces(readPlatformWorkspaces());
  }, []);

  const workspaceSummary = platformWorkspaceSummary(workspaces);
  const health = workspaceHealthSummary(workspaces);

  const pendingApplications = onboarding.applications.filter((app) =>
    PENDING_APPLICATION_STATUSES.has(app.status)
  ).length;
  const outstandingInvitations = onboarding.invitations.filter(
    (invite) => invite.status === "Pending" || invite.status === "Resent"
  ).length;

  const recentApplications = [...onboarding.applications]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 5);
  const activatedCompanies = recentlyActivatedCompanies(workspaces, 5);
  const recentAudit = [...onboarding.reviewHistory]
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
    .slice(0, 5);

  const name = currentUser
    ? `${currentUser.firstName} ${currentUser.lastName}`.trim()
    : "Platform Administrator";

  const dominantHealth = useMemo(() => {
    const entries = Object.entries(health) as [keyof typeof health, number][];
    return entries.sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Active";
  }, [health]);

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

  function runSearch(event: React.FormEvent) {
    event.preventDefault();
    const q = searchQuery.trim();
    if (!q) {
      if (searchScope === "companies") router.push("/platform/companies");
      else if (searchScope === "applications") router.push("/admin/insurer-applications");
      else router.push("/admin/invitations");
      return;
    }
    if (searchScope === "companies") {
      router.push(`/platform/companies?q=${encodeURIComponent(q)}`);
      return;
    }
    if (searchScope === "applications") {
      router.push(`/admin/insurer-applications?q=${encodeURIComponent(q)}`);
      return;
    }
    router.push(`/admin/invitations?q=${encodeURIComponent(q)}`);
  }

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

          <form
            onSubmit={runSearch}
            className={`${panel} flex flex-col gap-3 p-4 sm:flex-row sm:items-end`}
          >
            <div className="min-w-0 flex-1 space-y-1.5">
              <label htmlFor="platform-search" className="text-xs font-semibold text-navy/65">
                Platform search
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy/40" />
                <input
                  id="platform-search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search companies, applications or invitations"
                  className="h-11 w-full rounded-md border border-navy/15 bg-card pl-10 pr-3 text-sm text-navy outline-none focus:border-primary"
                />
              </div>
            </div>
            <div className="space-y-1.5 sm:w-52">
              <label htmlFor="platform-search-scope" className="text-xs font-semibold text-navy/65">
                Scope
              </label>
              <select
                id="platform-search-scope"
                value={searchScope}
                onChange={(event) =>
                  setSearchScope(event.target.value as typeof searchScope)
                }
                className="h-11 w-full rounded-md border border-navy/15 bg-card px-3 text-sm text-navy outline-none focus:border-primary"
              >
                <option value="companies">Search Companies</option>
                <option value="applications">Search Applications</option>
                <option value="invitations">Search Invitations</option>
              </select>
            </div>
            <button
              type="submit"
              className="inline-flex h-11 items-center justify-center rounded-md bg-navy px-4 text-sm font-semibold text-card hover:bg-navy/90"
            >
              Search
            </button>
          </form>

          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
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

            <Link
              href="/platform/companies?health=all"
              className={`${panel} flex flex-col gap-3 p-4 transition hover:border-navy/25 xl:col-span-1`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/55">
                    Workspace Health
                  </p>
                  <p className="mt-2 text-sm font-semibold text-navy">{dominantHealth}</p>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-violet-50 text-violet-700">
                  <Activity className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <ul className="space-y-1 text-xs text-navy/65">
                <li>Active · {health.Active}</li>
                <li>Invitation Pending · {health["Invitation Pending"]}</li>
                <li>Activation Incomplete · {health["Activation Incomplete"]}</li>
                <li>Suspended · {health.Suspended}</li>
              </ul>
            </Link>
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
                <h2 className="text-sm font-semibold text-navy">Recently Activated Companies</h2>
                <Link href="/platform/companies" className="text-xs font-semibold text-primary hover:underline">
                  Companies
                </Link>
              </div>
              <ul className="space-y-3">
                {activatedCompanies.map((company) => (
                  <li key={company.id} className="space-y-1">
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/platform/companies/${encodeURIComponent(company.id)}`}
                        className="min-w-0 truncate text-sm font-medium text-navy hover:underline"
                      >
                        {company.name}
                      </Link>
                      <StatusBadge status={company.health} showDot />
                    </div>
                    <p className="text-xs text-navy/55">
                      Approved{" "}
                      {company.activatedAt
                        ? new Date(company.activatedAt).toLocaleDateString()
                        : "—"}
                      {" · Admin "}
                      {company.administratorStatus}
                    </p>
                  </li>
                ))}
                {activatedCompanies.length === 0 && (
                  <li className="text-sm text-navy/60">No activated companies yet.</li>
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

          <section className={`${panel} p-5`}>
            <h2 className="text-sm font-semibold text-navy">Quick actions</h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {[
                ["Review applications", "/admin/insurer-applications"],
                ["Insurance companies", "/platform/companies"],
                ["Onboarding", "/platform/onboarding"],
                ["Subscriptions", "/platform/subscriptions"],
                ["Support Center", "/platform/support"],
                ["Notifications", "/operations/communication"],
              ].map(([label, href]) => (
                <Link
                  key={href}
                  href={href}
                  className="rounded-md border border-navy/15 px-3 py-2 text-sm font-medium text-navy hover:bg-mist"
                >
                  {label}
                </Link>
              ))}
            </div>
          </section>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
