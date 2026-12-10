"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, MailCheck, Rocket } from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { PageHeader, StatusBadge } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import {
  createPlatformWorkspaceSeed,
  readPlatformWorkspaces,
  type PlatformCompanyWorkspace,
} from "@/app/lib/platform-workspace";

export default function PlatformOnboardingPage() {
  const { state } = usePlatformOnboarding();
  const [workspaces, setWorkspaces] = useState<PlatformCompanyWorkspace[]>(
    createPlatformWorkspaceSeed
  );

  useEffect(() => {
    setWorkspaces(readPlatformWorkspaces());
  }, []);

  const approved = state.applications.filter((app) => app.status === "Approved");
  const pendingActivation = workspaces.filter(
    (company) =>
      company.health === "Invitation Pending" || company.health === "Activation Incomplete"
  );
  const activated = workspaces.filter((company) => Boolean(company.activatedAt));

  const lanes = [
    {
      title: "Applications",
      description: "Review, request documents, approve or reject insurer applications.",
      href: "/admin/insurer-applications",
      icon: ClipboardList,
      meta: `${state.applications.length} on file`,
    },
    {
      title: "Invitations",
      description: "Generate, resend, revoke and track company administrator invitations.",
      href: "/admin/invitations",
      icon: MailCheck,
      meta: `${state.invitations.length} invitations`,
    },
  ] as const;

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "Onboarding" }]}>
        <div className="space-y-6">
          <PageHeader
            title="Onboarding"
            description="Manage the insurance company onboarding lifecycle from application through workspace activation."
          />

          <section className="grid gap-3 md:grid-cols-2">
            {lanes.map(({ title, description, href, icon: Icon, meta }) => (
              <Link key={title} href={href} className={`${panel} block p-5 transition hover:border-navy/25`}>
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-md bg-mist text-navy">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="text-sm font-semibold text-navy">{title}</h2>
                    <p className="text-xs text-navy/55">{meta}</p>
                  </div>
                </div>
                <p className="mt-3 text-sm text-navy/70">{description}</p>
              </Link>
            ))}
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            <article className={`${panel} p-5`}>
              <h2 className="text-sm font-semibold text-navy">Approved companies</h2>
              <ul className="mt-3 space-y-2">
                {approved.map((app) => (
                  <li key={app.id} className="text-sm text-navy">
                    {app.companyName}
                    <span className="mt-0.5 block text-xs text-navy/55">{app.id}</span>
                  </li>
                ))}
                {approved.length === 0 && (
                  <li className="text-sm text-navy/60">No approved applications yet.</li>
                )}
              </ul>
            </article>
            <article className={`${panel} p-5`}>
              <h2 className="text-sm font-semibold text-navy">Pending activations</h2>
              <ul className="mt-3 space-y-3">
                {pendingActivation.map((company) => (
                  <li key={company.id} className="flex items-start justify-between gap-2">
                    <span className="text-sm text-navy">{company.name}</span>
                    <StatusBadge status={company.health} showDot />
                  </li>
                ))}
                {pendingActivation.length === 0 && (
                  <li className="text-sm text-navy/60">Every approved workspace is activated.</li>
                )}
              </ul>
            </article>
            <article className={`${panel} p-5`}>
              <div className="flex items-center gap-2">
                <Rocket className="h-4 w-4 text-navy/60" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-navy">Activated workspaces</h2>
              </div>
              <ul className="mt-3 space-y-2">
                {activated.map((company) => (
                  <li key={company.id}>
                    <Link
                      href={`/platform/companies/${encodeURIComponent(company.id)}`}
                      className="text-sm font-medium text-navy hover:underline"
                    >
                      {company.name}
                    </Link>
                    <p className="text-xs text-navy/55">
                      {company.activatedAt
                        ? new Date(company.activatedAt).toLocaleDateString()
                        : "—"}
                    </p>
                  </li>
                ))}
                {activated.length === 0 && (
                  <li className="text-sm text-navy/60">No activated workspaces yet.</li>
                )}
              </ul>
            </article>
          </section>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
