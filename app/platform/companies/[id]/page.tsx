"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  ClipboardCheck,
  FileWarning,
  ShieldCheck,
} from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  Button,
  PageHeader,
  StatusBadge,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import {
  getPlatformWorkspace,
  setPlatformWorkspaceStatus,
  type PlatformCompanyWorkspace,
  type WorkspaceStatus,
} from "@/app/lib/platform-workspace";

export default function PlatformCompanyDetailPage() {
  const params = useParams<{ id: string }>();
  const companyId = decodeURIComponent(params.id ?? "");
  const { showToast } = useToast();
  const { accounts } = useAuth();
  const { state: onboarding } = usePlatformOnboarding();
  const [company, setCompany] = useState<PlatformCompanyWorkspace | undefined>();

  useEffect(() => {
    setCompany(getPlatformWorkspace(companyId));
  }, [companyId]);

  const application = useMemo(
    () =>
      onboarding.applications.find(
        (app) =>
          app.approvedInsurerId === companyId ||
          app.id === company?.applicationId ||
          app.companyName === company?.name
      ),
    [company?.applicationId, company?.name, companyId, onboarding.applications]
  );

  if (!company) {
    return (
      <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
        <AppShell breadcrumbs={[{ label: "Insurance Companies", href: "/platform/companies" }, { label: "Not found" }]}>
          <div className={`${panel} space-y-4 p-6`}>
            <h1 className="text-xl font-semibold text-navy">Company not found</h1>
            <p className="text-sm text-navy/70">
              This company workspace is not available in platform governance.
            </p>
            <Link href="/platform/companies">
              <Button variant="outline" leftIcon={<ArrowLeft className="h-4 w-4" />}>
                Back to companies
              </Button>
            </Link>
          </div>
        </AppShell>
      </RoleGuard>
    );
  }

  const nextStatus: WorkspaceStatus =
    company.status === "Active" ? "Suspended" : "Active";

  function applyStatusChange() {
    const next = setPlatformWorkspaceStatus(companyId, nextStatus);
    setCompany(next.find((row) => row.id === companyId));
    showToast({
      type: nextStatus === "Suspended" ? "warning" : "success",
      title: `${company!.name} ${nextStatus.toLowerCase()}`,
      message:
        nextStatus === "Suspended"
          ? "Company workspace suspended."
          : "Company workspace reactivated.",
    });
  }

  const overview = [
    { label: "Company Name", value: company.name },
    { label: "Status", value: company.status, badge: true },
    { label: "Workspace Health", value: company.health, badge: true },
    { label: "Subscription", value: company.subscriptionStatus, badge: true },
    { label: "Branch Count", value: String(company.branchCount) },
    { label: "Employee Count", value: String(company.employeeCount) },
    {
      label: "Created Date",
      value: new Date(company.createdAt).toLocaleDateString(),
    },
    {
      label: "Activated Date",
      value: company.activatedAt
        ? new Date(company.activatedAt).toLocaleDateString()
        : "Not activated",
    },
    {
      label: "Company Administrator",
      value: company.administratorStatus,
      badge: true,
    },
  ] as const;

  const compliance = [
    {
      label: "License Verification",
      value: company.compliance.licenseVerification,
      icon: ShieldCheck,
    },
    {
      label: "Document Review",
      value: company.compliance.documentReview,
      icon: ClipboardCheck,
    },
    {
      label: "Regulatory Status",
      value: company.compliance.regulatoryStatus,
      icon: FileWarning,
    },
  ] as const;

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell
        breadcrumbs={[
          { label: "Insurance Companies", href: "/platform/companies" },
          { label: company.name },
        ]}
      >
        <div className="space-y-6">
          <PageHeader
            title={company.name}
            description="Company overview for platform governance. This view does not open policies, claims, customers or payments."
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-card">
                <Building2 className="h-3.5 w-3.5 text-gold" aria-hidden="true" />
                Company overview
              </span>
            }
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Link href="/platform/companies">
                  <Button variant="outline" size="md" leftIcon={<ArrowLeft className="h-4 w-4" />}>
                    Back
                  </Button>
                </Link>
                <ActionButton
                  intent={nextStatus === "Suspended" ? "reject" : "approve"}
                  size="md"
                  onClick={applyStatusChange}
                >
                  {nextStatus === "Suspended" ? "Suspend" : "Reactivate"}
                </ActionButton>
              </div>
            }
          />

          <section className="grid gap-4 lg:grid-cols-3">
            <article className={`lg:col-span-2 ${panel} p-5`}>
              <h2 className="text-sm font-semibold text-navy">Company Overview</h2>
              <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                {overview.map((item) => (
                  <div key={item.label} className="rounded-md border border-navy/10 bg-page/40 px-3 py-2.5">
                    <dt className="text-[11px] font-semibold uppercase tracking-[0.12em] text-navy/50">
                      {item.label}
                    </dt>
                    <dd className="mt-1.5 text-sm text-navy">
                      {"badge" in item && item.badge ? (
                        <StatusBadge status={item.value} showDot />
                      ) : (
                        item.value
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            </article>

            <article className={`${panel} p-5`}>
              <h2 className="text-sm font-semibold text-navy">Compliance</h2>
              <p className="mt-1 text-xs text-navy/60">
                License verification, document review and regulatory status for onboarding.
              </p>
              <ul className="mt-4 space-y-3">
                {compliance.map(({ label, value, icon: Icon }) => (
                  <li
                    key={label}
                    className="flex items-center justify-between gap-3 rounded-md border border-navy/10 px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-navy/55" aria-hidden="true" />
                      <span className="text-sm text-navy/80">{label}</span>
                    </div>
                    <StatusBadge status={value} showDot />
                  </li>
                ))}
              </ul>
              {application && (
                <Link
                  href={`/admin/insurer-applications/${encodeURIComponent(application.id)}`}
                  className="mt-4 inline-flex text-xs font-semibold text-primary hover:underline"
                >
                  Open related application
                </Link>
              )}
            </article>
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <article className={`${panel} p-5`}>
              <h2 className="text-sm font-semibold text-navy">Company administrator</h2>
              <p className="mt-2 text-sm text-navy">{company.administratorName}</p>
              <div className="mt-2">
                <StatusBadge status={company.administratorStatus} showDot />
              </div>
            </article>
            <article className={`${panel} p-5`}>
              <h2 className="text-sm font-semibold text-navy">Subscription status</h2>
              <p className="mt-2 text-sm text-navy">{company.plan} plan · renews {company.renewalDate}</p>
              <div className="mt-2">
                <StatusBadge status={company.subscriptionStatus} showDot />
              </div>
            </article>
            <article className={`${panel} p-5`}>
              <h2 className="text-sm font-semibold text-navy">Branches</h2>
              <ul className="mt-3 space-y-2 text-sm text-navy/80">
                {company.branches.map((branch) => (
                  <li key={branch}>{branch}</li>
                ))}
              </ul>
            </article>
            <article className={`${panel} p-5`}>
              <h2 className="text-sm font-semibold text-navy">Employees</h2>
              <p className="mt-1 text-xs text-navy/55">Read-only. Role assignment stays with the company.</p>
              <ul className="mt-3 space-y-2">
                {accounts
                  .filter((account) => account.insurerId === company.id)
                  .map((account) => (
                    <li key={account.id} className="text-sm text-navy">
                      {account.firstName} {account.lastName}
                      <span className="ml-2 text-xs text-navy/55">{account.roles.join(", ")}</span>
                    </li>
                  ))}
                {accounts.filter((account) => account.insurerId === company.id).length === 0 && (
                  <li className="text-sm text-navy/60">
                    {company.employeeCount} employees recorded on the workspace. Named staff appear after company accounts are linked.
                  </li>
                )}
              </ul>
            </article>
          </section>

          <section className={`${panel} p-5`}>
            <h2 className="text-sm font-semibold text-navy">Audit history</h2>
            <ul className="mt-3 space-y-2">
              {onboarding.reviewHistory
                .filter((entry) => entry.applicationId === application?.id)
                .slice(0, 6)
                .map((entry) => (
                  <li key={entry.id} className="text-sm text-navy/80">
                    <span className="font-medium text-navy">{entry.action}</span>
                    <span className="ml-2 text-xs text-navy/50">
                      {entry.actorName} · {new Date(entry.occurredAt).toLocaleString()}
                    </span>
                  </li>
                ))}
              {onboarding.reviewHistory.filter((entry) => entry.applicationId === application?.id).length === 0 && (
                <li className="text-sm text-navy/60">No application audit events for this company yet.</li>
              )}
            </ul>
          </section>

          <section className={`${panel} p-5`}>
            <h2 className="text-sm font-semibold text-navy">Allowed platform actions</h2>
            <ul className="mt-3 grid gap-2 text-sm text-navy/75 sm:grid-cols-3">
              <li className="rounded-md bg-emerald-50 px-3 py-2 text-emerald-800">View company</li>
              <li className="rounded-md bg-emerald-50 px-3 py-2 text-emerald-800">Suspend workspace</li>
              <li className="rounded-md bg-emerald-50 px-3 py-2 text-emerald-800">Reactivate workspace</li>
              <li className="rounded-md bg-rose-50 px-3 py-2 text-rose-800 line-through">Claims</li>
              <li className="rounded-md bg-rose-50 px-3 py-2 text-rose-800 line-through">Policies</li>
              <li className="rounded-md bg-rose-50 px-3 py-2 text-rose-800 line-through">Customers</li>
            </ul>
          </section>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
