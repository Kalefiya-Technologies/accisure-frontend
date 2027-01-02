"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { Button, PageHeader, PageLoader, StatusBadge, useToast } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import {
  invoiceStatusLabel,
  nestApplyPlanChange,
  nestBillingOverview,
  nestInvoicePdf,
  nestListBillingAudit,
  nestListPlatformPayments,
  nestListSubscriptions,
  nestRejectBankPayment,
  nestVerifyBankPayment,
  subscriptionStatusLabel,
  type NestBillingAudit,
  type NestBillingOverview,
  type NestPlatformPayment,
  type NestSubscription,
} from "@/app/lib/billing-api";
import { nestErrorMessage } from "@/app/lib/nest-fetch";

const SECTIONS = [
  { id: "overview", label: "Subscription Overview" },
  { id: "applications", label: "Company Applications", href: "/platform/onboarding" },
  { id: "subscriptions", label: "Subscription Management", href: "/platform/subscriptions" },
  { id: "plans", label: "Plan Management", href: "/platform/plans" },
  { id: "pricing", label: "Custom Pricing", href: "/platform/subscriptions" },
  { id: "upgrades", label: "Upgrade Requests" },
  { id: "payments", label: "Payment Verification" },
  { id: "invoices", label: "Invoice Management" },
  { id: "renewals", label: "Renewals and Expirations" },
  { id: "suspended", label: "Suspended Companies" },
  { id: "revenue", label: "Revenue Reports" },
  { id: "audit", label: "Subscription Audit Logs" },
] as const;

function SaasAdmin() {
  const searchParams = useSearchParams();
  const { showToast } = useToast();
  const section = searchParams.get("section") ?? "overview";
  const [overview, setOverview] = useState<NestBillingOverview | null>(null);
  const [rows, setRows] = useState<NestSubscription[]>([]);
  const [payments, setPayments] = useState<NestPlatformPayment[]>([]);
  const [audit, setAudit] = useState<NestBillingAudit[]>([]);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const [nextOverview, nextRows, nextPayments, nextAudit] = await Promise.all([
      nestBillingOverview(),
      nestListSubscriptions(),
      nestListPlatformPayments(),
      nestListBillingAudit(),
    ]);
    setOverview(nextOverview);
    setRows(nextRows);
    setPayments(nextPayments);
    setAudit(nextAudit);
  }, []);

  useEffect(() => {
    if (!isBackendAuthConfigured()) return;
    void refresh().catch((error) => {
      showToast({
        type: "error",
        title: "Unable to load SaaS billing",
        message: nestErrorMessage(error),
      });
    });
  }, [refresh, showToast]);

  const invoices = useMemo(
    () =>
      rows.flatMap((row) =>
        row.invoices.map((invoice) => ({ ...invoice, companyName: row.companyName }))
      ),
    [rows]
  );
  const upgrades = rows.filter((row) => row.pendingPlanCode);
  const suspended = rows.filter((row) => row.status === "SUSPENDED");
  const renewals = rows.filter(
    (row) =>
      row.displayStatus === "EXPIRING_SOON" ||
      row.displayStatus === "GRACE_PERIOD" ||
      row.status === "PAST_DUE" ||
      row.status === "PAYMENT_PENDING"
  );
  const pendingPayments = payments.filter(
    (row) => row.status === "PENDING_REVIEW" || row.status === "INITIATED"
  );

  async function run(label: string, work: () => Promise<void>) {
    setBusy(true);
    try {
      await work();
      await refresh();
      showToast({ type: "success", title: label, message: "" });
    } catch (error) {
      showToast({ type: "error", title: label, message: nestErrorMessage(error) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="SaaS Subscriptions & Invoices"
        description="Manage platform-wide tenant subscription lifecycles, SaaS invoices, and payment verification across insurance companies. Each company's records stay isolated by insurer."
      />
      <nav className="flex flex-wrap gap-2">
        {SECTIONS.map((item) => (
          <Link
            key={item.id}
            href={"href" in item ? item.href : `/platform/saas?section=${item.id}`}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${
              section === item.id
                ? "border-primary bg-primary/10 text-primary"
                : "border-navy/15 text-navy"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </nav>

      {(section === "overview" || section === "revenue") && overview && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Subscribed companies", overview.counts.companies],
            ["Active", overview.counts.active],
            ["Trial", overview.counts.trialing],
            ["Expiring soon", overview.counts.expiringSoon ?? 0],
            ["Past due", overview.counts.pastDue],
            ["Suspended", overview.counts.suspended],
            ["Collected payments (ETB)", overview.revenue.paidInvoiceTotal],
            ["Outstanding invoices (ETB)", overview.revenue.outstandingOpen],
            ["MRR", overview.revenue.mrr.toFixed(2)],
            ["ARR", overview.revenue.arr.toFixed(2)],
          ].map(([label, value]) => (
            <div key={String(label)} className={`${panel} p-4`}>
              <p className="text-xs text-navy/55">{label}</p>
              <p className="mt-1 text-lg font-semibold text-navy">{value}</p>
            </div>
          ))}
        </div>
      )}

      {section === "upgrades" && (
        <section className={`${panel} p-5`}>
          <h2 className="text-sm font-semibold text-navy">Pending upgrade and downgrade requests</h2>
          <ul className="mt-3 divide-y divide-navy/10">
            {upgrades.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                <span>
                  {row.companyName} · {row.planName} → {row.pendingPlanName ?? row.pendingPlanCode}
                </span>
                <Button
                  variant="outline"
                  size="xs"
                  disabled={busy}
                  onClick={() =>
                    void run("Plan change applied", () =>
                      nestApplyPlanChange(row.companyId).then(() => undefined)
                    )
                  }
                >
                  Approve change
                </Button>
              </li>
            ))}
            {upgrades.length === 0 && (
              <li className="py-2 text-sm text-navy/60">No pending plan changes.</li>
            )}
          </ul>
        </section>
      )}

      {section === "payments" && (
        <section className={`${panel} p-5`}>
          <h2 className="text-sm font-semibold text-navy">Payment verification</h2>
          <p className="mt-1 text-xs text-navy/55">
            Uploaded bank evidence does not activate a subscription until Super Admin verifies it.
            Chapa and Telebirr stay inactive until provider credentials succeed.
          </p>
          <ul className="mt-3 divide-y divide-navy/10">
            {pendingPayments.map((row) => (
              <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                <span>
                  {row.companyName} · {row.invoiceReference} · {row.amount} {row.currency} ·{" "}
                  {row.channel} · {row.bankReference ?? row.txRef ?? "—"}
                </span>
                <span className="flex gap-2">
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={busy}
                    onClick={() =>
                      void run("Payment verified", () =>
                        nestVerifyBankPayment(row.invoiceId).then(() => undefined)
                      )
                    }
                  >
                    Verify
                  </Button>
                  <Button
                    variant="outline"
                    size="xs"
                    disabled={busy}
                    onClick={() => {
                      const reason = window.prompt("Rejection reason");
                      if (!reason) return;
                      void run("Payment rejected", () =>
                        nestRejectBankPayment(row.invoiceId, reason).then(() => undefined)
                      );
                    }}
                  >
                    Reject
                  </Button>
                </span>
              </li>
            ))}
            {pendingPayments.length === 0 && (
              <li className="py-2 text-sm text-navy/60">No payments waiting for review.</li>
            )}
          </ul>
        </section>
      )}

      {section === "invoices" && (
        <section className={`${panel} p-5`}>
          <h2 className="text-sm font-semibold text-navy">Invoices</h2>
          <ul className="mt-3 divide-y divide-navy/10">
            {invoices.map((invoice) => (
              <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                <span>
                  {invoice.companyName} · {invoice.referenceNumber} · {invoice.amount}{" "}
                  {invoice.currency}
                </span>
                <span className="flex items-center gap-2">
                  <StatusBadge status={invoiceStatusLabel(invoice.status)} showDot />
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() =>
                      void nestInvoicePdf(invoice.id, "platform").then((blob) => {
                        const url = URL.createObjectURL(blob);
                        window.open(url, "_blank", "noopener,noreferrer");
                      })
                    }
                  >
                    PDF
                  </Button>
                </span>
              </li>
            ))}
            {invoices.length === 0 && (
              <li className="py-2 text-sm text-navy/60">No invoices yet.</li>
            )}
          </ul>
        </section>
      )}

      {section === "renewals" && (
        <section className={`${panel} p-5`}>
          <h2 className="text-sm font-semibold text-navy">Renewals and expirations</h2>
          <ul className="mt-3 divide-y divide-navy/10">
            {renewals.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>
                  {row.companyName} · {subscriptionStatusLabel(row.displayStatus ?? row.status)} ·{" "}
                  {row.daysRemaining != null ? `${row.daysRemaining} days remaining` : "no end date"}
                </span>
                <Link href={`/platform/subscriptions?company=${row.companyId}`} className="text-primary">
                  Open
                </Link>
              </li>
            ))}
            {renewals.length === 0 && (
              <li className="py-2 text-sm text-navy/60">No companies are in a renewal window.</li>
            )}
          </ul>
        </section>
      )}

      {section === "suspended" && (
        <section className={`${panel} p-5`}>
          <h2 className="text-sm font-semibold text-navy">Suspended companies</h2>
          <p className="mt-1 text-xs text-navy/55">
            Records stay in the database. Operational writes are blocked until payment is verified.
          </p>
          <ul className="mt-3 divide-y divide-navy/10">
            {suspended.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>{row.companyName}</span>
                <Link href={`/platform/subscriptions?company=${row.companyId}`} className="text-primary">
                  Manage
                </Link>
              </li>
            ))}
            {suspended.length === 0 && (
              <li className="py-2 text-sm text-navy/60">No suspended companies.</li>
            )}
          </ul>
        </section>
      )}

      {section === "audit" && (
        <section className={`${panel} p-5`}>
          <h2 className="text-sm font-semibold text-navy">Subscription audit logs</h2>
          <ul className="mt-3 divide-y divide-navy/10">
            {audit.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>
                  {row.companyName} · {row.action} · {row.actorEmail}
                </span>
                <span className="text-xs text-navy/50">
                  {new Date(row.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
            {audit.length === 0 && (
              <li className="py-2 text-sm text-navy/60">No subscription audit events yet.</li>
            )}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function PlatformSaasPage() {
  return (
    <RoleGuard requiredPermission="platform:view" signInPath="/platform/login">
      <AppShell breadcrumbs={[{ label: "SaaS Administration" }]}>
        <Suspense fallback={<PageLoader label="Loading SaaS administration…" />}>
          <SaasAdmin />
        </Suspense>
      </AppShell>
    </RoleGuard>
  );
}
