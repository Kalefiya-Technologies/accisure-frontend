"use client";

import { useEffect, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { PageHeader, StatusBadge } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { isCompanyApiSession, nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  invoiceStatusLabel,
  nestCompanyBilling,
  subscriptionStatusLabel,
  type NestSubscription,
  type NestUsage,
} from "@/app/lib/billing-api";

function meter(label: string, used: number, limit: number | null, over: boolean) {
  const cap = limit == null ? "Unlimited" : String(limit);
  return (
    <li className="flex items-center justify-between gap-3 py-2 text-sm">
      <span className="text-navy/80">{label}</span>
      <span className={over ? "font-semibold text-error" : "text-navy"}>
        {used} / {cap}
        {over ? " · over limit" : ""}
      </span>
    </li>
  );
}

export default function CompanyBillingPage() {
  const nestOn = isCompanyApiSession();
  const [subscription, setSubscription] = useState<NestSubscription | null>(null);
  const [usage, setUsage] = useState<NestUsage | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!nestOn) return;
    void nestCompanyBilling()
      .then((payload) => {
        setSubscription(payload.subscription);
        setUsage(payload.usage);
      })
      .catch((err) => setError(nestErrorMessage(err)));
  }, [nestOn]);

  return (
    <RoleGuard requiredPermission="user:manage">
      <AppShell breadcrumbs={[{ label: "Subscription & Usage" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Subscription & Usage"
            description="Your company's AcciSure plan, live usage against package limits, and subscription invoices."
          />
          {!nestOn && (
            <p className={`${panel} p-5 text-sm text-navy/70`}>
              Connect the AcciSure API to view live subscription usage for this company.
            </p>
          )}
          {error && <p className={`${panel} p-5 text-sm text-error`}>{error}</p>}
          {subscription && (
            <section className={`${panel} space-y-3 p-5`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-navy">{subscription.planName}</h2>
                  <p className="text-xs text-navy/55">Code {subscription.planCode}</p>
                </div>
                <StatusBadge status={subscriptionStatusLabel(subscription.status)} showDot />
              </div>
              <p className="text-sm text-navy/70">
                {subscription.billingPeriod === "YEARLY" ? "Billed yearly" : "Billed monthly"}
                {subscription.trialEndsAt
                  ? ` · trial until ${new Date(subscription.trialEndsAt).toLocaleDateString()}`
                  : ""}
                {subscription.currentPeriodEnd
                  ? ` · current period ends ${new Date(subscription.currentPeriodEnd).toLocaleDateString()}`
                  : ""}
              </p>
            </section>
          )}
          {usage && (
            <section className={`${panel} p-5`}>
              <h2 className="text-sm font-semibold text-navy">Usage this month</h2>
              <ul className="mt-2 divide-y divide-navy/10">
                {meter("Users", usage.counts.users, usage.limits.maxUsers, usage.overage.users)}
                {meter(
                  "Customers",
                  usage.counts.customers,
                  usage.limits.maxCustomers,
                  usage.overage.customers
                )}
                {meter(
                  "Claims",
                  usage.counts.claimsThisMonth,
                  usage.limits.maxClaimsPerMonth,
                  usage.overage.claims
                )}
                {meter("Vehicles", usage.counts.vehicles, null, false)}
                {meter("Policies", usage.counts.policies, null, false)}
              </ul>
            </section>
          )}
          {subscription && (
            <section className={`${panel} p-5`}>
              <h2 className="text-sm font-semibold text-navy">Invoices</h2>
              <ul className="mt-3 divide-y divide-navy/10">
                {subscription.invoices.map((invoice) => (
                  <li key={invoice.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="text-navy/80">
                      {invoice.referenceNumber} · {invoice.amount} {invoice.currency}
                    </span>
                    <StatusBadge status={invoiceStatusLabel(invoice.status)} showDot />
                  </li>
                ))}
                {subscription.invoices.length === 0 && (
                  <li className="py-2 text-sm text-navy/60">No invoices yet.</li>
                )}
              </ul>
            </section>
          )}
        </div>
      </AppShell>
    </RoleGuard>
  );
}
