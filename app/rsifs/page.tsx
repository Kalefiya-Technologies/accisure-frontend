"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PageHeader } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import { rsifsDashboard, type RsifsDashboard } from "@/app/lib/rsifs-api";
import { RsifsGuard } from "./_components/RsifsGuard";

const CARDS: Array<{ key: keyof RsifsDashboard; label: string; href: string }> = [
  { key: "totalReferrals", label: "Total referrals", href: "/rsifs/referrals" },
  { key: "pendingReferrals", label: "Pending referrals", href: "/rsifs/referrals" },
  { key: "acceptedReferrals", label: "Accepted referrals", href: "/rsifs/referrals" },
  { key: "rejectedReferrals", label: "Rejected referrals", href: "/rsifs/referrals" },
  { key: "eligibleCases", label: "Eligible cases", href: "/rsifs/cases" },
  { key: "awaitingAssessment", label: "Awaiting assessment", href: "/rsifs/cases" },
  { key: "awaitingApproval", label: "Awaiting approval", href: "/rsifs/approvals" },
  { key: "approvedCompensation", label: "Approved compensation", href: "/rsifs/payments" },
  { key: "pendingPayments", label: "Pending payments", href: "/rsifs/payments" },
  { key: "completedCases", label: "Completed cases", href: "/rsifs/cases" },
];

export default function RsifsDashboardPage() {
  const [data, setData] = useState<RsifsDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    rsifsDashboard()
      .then(setData)
      .catch((caught) => setError(nestErrorMessage(caught)));
  }, []);

  return (
    <RsifsGuard breadcrumbs={[{ label: "RSIFS Dashboard" }]}>
      <div className="space-y-5">
        <PageHeader
          title="RSIFS Dashboard"
          description="Compensation workspace for uninsured and unidentified vehicle cases. Eligibility and amounts remain under RSIFS authority."
        />
        {error ? <p className="text-sm text-red-700">{error}</p> : null}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {CARDS.map((card) => (
            <Link key={card.key} href={card.href} className={`${panel} p-4`}>
              <p className="text-xs font-semibold uppercase tracking-wide text-navy/60">{card.label}</p>
              <p className="mt-2 font-display text-2xl text-navy">{data ? data[card.key] : "—"}</p>
            </Link>
          ))}
        </div>
      </div>
    </RsifsGuard>
  );
}
