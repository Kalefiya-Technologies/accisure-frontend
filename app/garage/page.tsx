"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AlertBanner, PageHeader, StatusBadge } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import {
  formatEnumLabel,
  getGarageDashboard,
  type NestGarageDashboard,
} from "@/app/lib/garages-api";
import {
  garageDashboardCountsForIds,
  linkedGarage,
} from "@/app/lib/garage-portal";
import { isGarageSupplierSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  EMPTY_WORKFLOW,
  readGarageSupplier,
  readWorkflow,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import { GarageGuard } from "./_components/GarageGuard";

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

function useSupplier() {
  return useSyncExternalStore(subscribeWorkflow, readGarageSupplier, () => null);
}

export default function GarageDashboardPage() {
  const { currentUser } = useAuth();
  const workflow = useWorkflow();
  const supplier = useSupplier();
  const isSupplier = isGarageSupplierSession();
  const garage = linkedGarage(workflow, currentUser?.id);
  const [dashboard, setDashboard] = useState<NestGarageDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupplier) return;
    let active = true;
    void getGarageDashboard()
      .then((data) => {
        if (active) setDashboard(data);
      })
      .catch((caught) => {
        if (active) setError(nestErrorMessage(caught));
      });
    return () => {
      active = false;
    };
  }, [isSupplier]);

  const legacyGarageIds = garage ? [garage.id] : [];
  const legacyCounts = garageDashboardCountsForIds(workflow, legacyGarageIds);

  const supplierCards = dashboard
    ? [
        { label: "Total Partnerships", value: dashboard.totalPartnerships, href: "/garage/partnerships" },
        { label: "Pending Applications", value: dashboard.pendingApplications, href: "/garage/partnerships" },
        { label: "Approved Partnerships", value: dashboard.approvedPartnerships, href: "/garage/partnerships" },
        { label: "New Tender Invitations", value: dashboard.newTenderInvitations, href: "/garage/opportunities" },
        { label: "Open Tenders", value: dashboard.openTenders, href: "/garage/opportunities" },
        { label: "Submitted Quotations", value: dashboard.submittedQuotations, href: "/garage/quotations" },
        { label: "Awarded Tenders", value: dashboard.awardedTenders, href: "/garage/awarded" },
        { label: "Active Work Orders", value: dashboard.activeWorkOrders, href: "/garage/active" },
        { label: "Pending Invoices", value: dashboard.pendingInvoices, href: "/garage/invoices" },
        { label: "Outstanding Payments (ETB)", value: dashboard.outstandingPayments, href: "/garage/invoices" },
      ]
    : [];

  const legacyCards = [
    { label: "Repair opportunities", value: legacyCounts.opportunities, href: "/garage/opportunities" },
    { label: "Submitted quotations", value: legacyCounts.quotations, href: "/garage/quotations" },
    { label: "Awarded repairs", value: legacyCounts.awarded, href: "/garage/awarded" },
    { label: "Active repairs", value: legacyCounts.active, href: "/garage/active" },
    { label: "Completed repairs", value: legacyCounts.completed, href: "/garage/completed" },
  ];

  return (
    <GarageGuard>
      <div className="space-y-5">
        <PageHeader
          title="Garage Supplier Dashboard"
          description="Live supplier activity across insurer partnerships, repair tenders, work orders, invoices, and payments."
        />

        {error ? <AlertBanner type="error" message={error} /> : null}

        {isSupplier ? (
          <>
            <section className={`${panel} space-y-2 p-5`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/55">
                    Garage supplier account
                  </p>
                  <p className="mt-1 text-lg font-semibold text-navy">
                    {supplier?.businessName || "Loading supplier profile..."}
                  </p>
                  {supplier ? (
                    <p className="text-sm text-navy/65">
                      Licence {supplier.licenceNumber}
                      {supplier.licenceExpiryDate ? ` (exp. ${supplier.licenceExpiryDate})` : ""} · TIN {supplier.tinNumber} · {supplier.city}
                      {supplier.woreda ? `, Woreda ${supplier.woreda}` : ""}
                      {supplier.region ? `, ${supplier.region}` : ""}
                    </p>
                  ) : null}
                </div>
                {supplier ? (
                  <StatusBadge status={formatEnumLabel(supplier.status)} showDot />
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link
                  href="/garage/profile"
                  className="inline-flex rounded-md border border-navy/15 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-page"
                >
                  Business Profile & Documents
                </Link>
                <Link
                  href="/garage/partnerships"
                  className="inline-flex rounded-md bg-navy px-3 py-1.5 text-xs font-semibold text-card hover:bg-navy/90"
                >
                  Apply to Insurance Companies
                </Link>
              </div>
            </section>

            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {supplierCards.length > 0
                ? supplierCards.map((card) => (
                    <Link
                      key={card.label}
                      href={card.href}
                      className={`${panel} p-4 transition hover:border-navy/25`}
                    >
                      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/55">
                        {card.label}
                      </p>
                      <p className="mt-2 font-display text-2xl text-navy">{card.value}</p>
                    </Link>
                  ))
                : Array.from({ length: 10 }).map((_, index) => (
                    <div key={index} className={`${panel} p-4`}>
                      <p className="text-xs text-navy/45">Loading...</p>
                    </div>
                  ))}
            </section>

            <section className={`${panel} space-y-3 p-5`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-navy">Recent Activities</h2>
                <Link href="/garage/notifications" className="text-xs font-semibold text-primary hover:underline">
                  View notifications
                </Link>
              </div>
              {!dashboard || dashboard.recentActivities.length === 0 ? (
                <p className="text-sm text-navy/65">
                  No activity recorded yet. Submit a partnership application or upload documents to get started.
                </p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {dashboard.recentActivities.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-navy/10 px-3 py-2"
                    >
                      <div>
                        <p className="font-semibold text-navy">{item.title}</p>
                        <p className="text-xs text-navy/65">{item.detail}</p>
                      </div>
                      <span className="text-xs text-navy/55">
                        {new Date(item.at).toLocaleString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : !garage ? (
          <section className={`${panel} space-y-3 p-5`}>
            <h2 className="text-sm font-semibold text-navy">Set up your garage profile</h2>
            <p className="text-sm text-navy/70">
              Link or create your workshop profile before submitting quotations.
            </p>
            <Link
              href="/garage/profile"
              className="inline-flex rounded-md bg-navy px-3 py-2 text-sm font-semibold text-card hover:bg-navy/90"
            >
              Open Garage Profile
            </Link>
          </section>
        ) : (
          <>
            <section className={`${panel} p-5`}>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/55">
                Workshop
              </p>
              <p className="mt-1 text-lg font-semibold text-navy">{garage.name}</p>
              <p className="text-sm text-navy/65">
                {garage.city}
                {garage.region ? `, ${garage.region}` : ""} · {garage.status}
              </p>
            </section>
            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
              {legacyCards.map((card) => (
                <Link
                  key={card.href}
                  href={card.href}
                  className={`${panel} p-4 transition hover:border-navy/25`}
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/55">
                    {card.label}
                  </p>
                  <p className="mt-2 font-display text-3xl text-navy">{card.value}</p>
                </Link>
              ))}
            </section>
          </>
        )}
      </div>
    </GarageGuard>
  );
}
