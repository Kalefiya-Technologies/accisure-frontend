"use client";

import type { ReactNode } from "react";
import { useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { EMPTY_AUTHORITY, readAuthority, subscribeAuthority } from "@/app/authority/authority-store";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { isLinkedAccident } from "@/app/accidents/accident-list-core";
import {
  EmptyState,
  PageHeader,
  PageLoader,
  StatusBadge,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { accidentVisibleToInsurer } from "@/app/lib/insurer-scope";
import { accidentAllowedForPortal, isBasicPortalRole } from "@/app/lib/record-access";
import { useStaffInsurerScope } from "@/app/lib/use-staff-insurer";
import { EMPTY_POLICE, readPolice, subscribePolice } from "@/app/police/police-store";
import { formatDisplayDate } from "@/app/lib/date-utils";

const TABS = [
  { label: "Overview", suffix: "" },
  { label: "Vehicles", suffix: "/vehicles" },
  { label: "Documents", suffix: "/documents" },
  { label: "History", suffix: "/history" },
  { label: "Review", suffix: "/review" },
] as const;

export function AccidentDetailShell({
  accidentId,
  children,
  actions,
}: {
  accidentId: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  const pathname = usePathname();
  const { currentUser } = useAuth();
  const { state, isHydrated } = useInsuranceOps();
  const insurerScope = useStaffInsurerScope();
  const police = useSyncExternalStore(subscribePolice, readPolice, () => EMPTY_POLICE);
  const authority = useSyncExternalStore(
    subscribeAuthority,
    readAuthority,
    () => EMPTY_AUTHORITY
  );
  const accident = state.accidents.find((entry) => entry.id === accidentId);
  const allowed =
    !!accident &&
    accidentVisibleToInsurer(state, accident, insurerScope) &&
    accidentAllowedForPortal({
      roles: currentUser?.roles,
      accidentId: accident.id,
      policeAccidentIds: police.investigations.map((entry) => entry.accidentId),
      authorityAccidentIds: authority.referrals.map((entry) => entry.accidentId),
    });
  const base = `/accidents/${accidentId}`;
  const linked = accident ? isLinkedAccident(accident) : false;
  const tabs = linked
    ? TABS.filter((tab) => tab.suffix === "" || tab.suffix === "/vehicles")
    : isBasicPortalRole(currentUser?.roles)
      ? TABS.filter((tab) => tab.suffix !== "/review")
      : TABS;
  const sectionShared =
    !linked || pathname === base || pathname === `${base}/vehicles`;

  if (!isHydrated) {
    return (
      <RoleGuard requiredPermission="accident:view">
        <AppShell breadcrumbs={[{ label: "Accidents", href: "/accidents" }]}>
          <PageLoader label="Loading accident..." />
        </AppShell>
      </RoleGuard>
    );
  }

  if (!accident || !allowed) {
    return (
      <RoleGuard requiredPermission="accident:view">
        <AppShell
          breadcrumbs={[
            { label: "Accidents", href: "/accidents" },
            { label: "Not found" },
          ]}
        >
          <EmptyState
            title="Accident not available"
            description="This incident is outside your authorized cases, or it does not exist."
          />
        </AppShell>
      </RoleGuard>
    );
  }

  return (
    <RoleGuard requiredPermission="accident:view">
      <AppShell
        breadcrumbs={[
          { label: "Accidents", href: "/accidents" },
          { label: accident.referenceNumber },
        ]}
      >
        <div className="space-y-5">
          <PageHeader
            title={accident.referenceNumber}
            description={`${accident.accidentType} · ${formatDisplayDate(accident.accidentDate)} ${accident.accidentTime} · ${accident.city}`}
            actions={
              <div className="flex flex-wrap items-center gap-3">
                <StatusBadge status={accident.status} showDot />
                {linked ? (
                  <StatusBadge
                    status="Reported by another insurer"
                    tone="neutral"
                    showIcon={false}
                  />
                ) : null}
                {actions}
              </div>
            }
          />

          <nav
            aria-label="Accident sections"
            className="flex flex-wrap gap-1 border-b border-border pb-px"
          >
            {tabs.map((tab) => {
              const href = `${base}${tab.suffix}`;
              const active =
                tab.suffix === ""
                  ? pathname === base
                  : pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={tab.label}
                  href={href}
                  className={`rounded-t-md px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "border-b-2 border-primary text-navy"
                      : "text-navy/60 hover:text-navy"
                  }`}
                >
                  {tab.label}
                </Link>
              );
            })}
          </nav>

          {sectionShared ? (
            children
          ) : (
            <EmptyState
              title="Not shared with your company"
              description="Only the reporting insurer can open this section of the report."
            />
          )}
        </div>
      </AppShell>
    </RoleGuard>
  );
}
