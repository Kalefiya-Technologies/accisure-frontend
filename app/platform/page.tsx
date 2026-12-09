"use client";

import Link from "next/link";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { PageHeader } from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";

const CONTROLS = [
  {
    title: "Insurance companies",
    detail: "Review a company application before that company becomes an AcciSure customer.",
  },
  {
    title: "Company workspaces",
    detail: "Open a separate workspace after the company is approved. The company then runs its own insurance business there.",
  },
  {
    title: "Company staff accounts",
    detail: "Create staff inside one company's workspace. Staff do not cross into another company.",
    href: "/admin/users",
  },
  {
    title: "Company subscriptions",
    detail: "The company's subscription to AcciSure stays separate from the claim payments it makes to its own customers.",
  },
  {
    title: "Company support",
    detail: "Help the insurance company without opening its policyholder or claim files.",
  },
  {
    title: "Garages",
    detail: "Garages can be shared on the platform. Each company decides which garages its workspace uses.",
  },
  {
    title: "Platform audit",
    detail: "Record who managed an insurance company and which platform decision was made.",
  },
] as const;

export default function PlatformPage() {
  const { currentUser } = useAuth();
  const name = currentUser
    ? `${currentUser.firstName} ${currentUser.lastName}`.trim()
    : "Platform Administrator";

  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell>
        <div className="space-y-6">
          <PageHeader
            title="System control"
            description="AcciSure's customers are insurance companies. Each company manages its own insurance business in a separate workspace."
          />
          <p className="text-sm text-navy/75">
            {name} manages those companies as Platform Administrator. This
            screen does not open a company's policyholders, claims, repairs, or
            payments.
          </p>
          <ul className="divide-y divide-navy/10 overflow-hidden rounded-2xl border border-navy/12 bg-card">
            {CONTROLS.map((control) => (
              <li key={control.title} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-navy">{control.title}</h2>
                  <p className="mt-1 text-sm text-navy/70">{control.detail}</p>
                </div>
                {"href" in control ? (
                  <Link
                    href={control.href}
                    className="shrink-0 text-sm font-semibold text-primary hover:underline"
                  >
                    Open control
                  </Link>
                ) : (
                  <span className="shrink-0 text-xs font-medium text-navy/50">Not built yet</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
