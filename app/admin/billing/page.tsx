"use client";

import { useCallback, useEffect, useState } from "react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { Button, PageHeader, StatusBadge, useToast } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import { useCompanyApiSession } from "@/app/lib/use-company-api-session";
import {
  invoiceStatusLabel,
  nestCompanyBilling,
  nestInvoicePdf,
  nestPayInvoice,
  nestRequestCancel,
  nestRequestCapacityChange,
  nestRequestPlanChange,
  nestRequestRenewal,
  nestSubmitBankTransfer,
  subscriptionStatusLabel,
  type NestBillingPlan,
  type NestSubscription,
  type NestUsage,
  type NestUsageMeter,
} from "@/app/lib/billing-api";
import { meterCopy, metersFromUsage } from "@/app/lib/usage-meter";

function meterBar(label: string, meter: NestUsageMeter) {
  const width = meter.percent ?? 0;
  const tone =
    meter.warning === "reached"
      ? "bg-error"
      : meter.warning === "approaching"
        ? "bg-warning"
        : "bg-navy";
  return (
    <li className="space-y-1.5 py-3">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="text-navy/80">{label}</span>
        <span
          className={
            meter.warning === "reached"
              ? "font-semibold text-error"
              : meter.warning === "approaching"
                ? "font-medium text-warning"
                : "text-navy"
          }
        >
          {meterCopy(meter)}
        </span>
      </div>
      {meter.warning === "unlimited" ? (
        <p className="text-xs text-navy/50">No cap on this plan.</p>
      ) : (
        <div className="h-2 overflow-hidden rounded-full bg-navy/10">
          <div className={`h-full ${tone}`} style={{ width: `${width}%` }} />
        </div>
      )}
    </li>
  );
}

export default function CompanyBillingPage() {
  const nestOn = useCompanyApiSession();
  const { showToast } = useToast();
  const [subscription, setSubscription] = useState<NestSubscription | null>(null);
  const [usage, setUsage] = useState<NestUsage | null>(null);
  const [plans, setPlans] = useState<NestBillingPlan[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [changeTiming, setChangeTiming] = useState<"IMMEDIATE" | "NEXT_CYCLE">("IMMEDIATE");
  const [extraUsers, setExtraUsers] = useState("");
  const [extraBranches, setExtraBranches] = useState("");
  const [extraModule, setExtraModule] = useState("finance");
  const [bankInvoiceId, setBankInvoiceId] = useState<string | null>(null);
  const [bankReference, setBankReference] = useState("");
  const [bankFile, setBankFile] = useState<File | null>(null);
  const [paymentChannels, setPaymentChannels] = useState({
    bankTransfer: true,
    chapa: false,
    telebirr: false,
  });

  const refresh = useCallback(async () => {
    const payload = await nestCompanyBilling();
    setSubscription(payload.subscription);
    setUsage(payload.usage);
    setPlans(payload.plans ?? []);
    setPaymentChannels(
      payload.paymentChannels ?? {
        bankTransfer: true,
        chapa: false,
        telebirr: false,
      }
    );
  }, []);

  useEffect(() => {
    if (!nestOn) return;
    void refresh().catch((err) => setError(nestErrorMessage(err)));
  }, [nestOn, refresh]);

  async function run(label: string, work: () => Promise<unknown>) {
    setBusy(true);
    try {
      await work();
      await refresh();
      showToast({ type: "success", title: label, message: "" });
    } catch (err) {
      showToast({ type: "error", title: label, message: nestErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  }

  const meters = usage ? metersFromUsage(usage) : null;

  return (
    <RoleGuard requiredPermission="subscription:company:view">
      <AppShell breadcrumbs={[{ label: "Subscription & Usage" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Subscription & Usage"
            description="Your company's AcciSure plan, live usage against package limits, invoices, and billing history."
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
              {subscription.status === "TRIALING" && (
                <p className="text-sm text-navy/70">
                  Trial access is active for this company
                  {subscription.daysRemaining != null
                    ? ` with ${subscription.daysRemaining} day${subscription.daysRemaining === 1 ? "" : "s"} remaining. `
                    : ". "}
                  Authorized plan features and limits apply during the trial.
                  {subscription.enabledModules?.length
                    ? ` Modules: ${subscription.enabledModules.join(", ")}.`
                    : ""}
                </p>
              )}
              {subscription.status === "PAYMENT_PENDING" && (
                <p className="text-sm text-navy/70">
                  Payment is required before operational access starts. Pay the open invoice below.
                  Super Admin verification activates the subscription and starts the expiration countdown.
                </p>
              )}
              {subscription.status === "ACTIVE" && subscription.daysRemaining != null && (
                <p className="text-sm text-navy/70">
                  Subscription is active. {subscription.daysRemaining} day
                  {subscription.daysRemaining === 1 ? "" : "s"} remaining until expiration.
                </p>
              )}
              <p className="text-sm text-navy/70">
                {subscription.agreedMonthlyPriceEtb != null
                  ? `${subscription.agreedMonthlyPriceEtb.toLocaleString()} ETB / month`
                  : ""}
                {subscription.agreedYearlyPriceEtb != null
                  ? ` · ${subscription.agreedYearlyPriceEtb.toLocaleString()} ETB / year`
                  : ""}
                {subscription.billingPeriod === "YEARLY" ? " · billed yearly" : " · billed monthly"}
                {subscription.displayStatus
                  ? ` · ${subscription.displayStatus.replaceAll("_", " ").toLowerCase()}`
                  : ""}
                {subscription.daysRemaining != null
                  ? ` · ${subscription.daysRemaining} day${subscription.daysRemaining === 1 ? "" : "s"} remaining`
                  : ""}
                {subscription.hoursRemaining != null &&
                subscription.daysRemaining != null &&
                subscription.daysRemaining <= 1
                  ? ` (${subscription.hoursRemaining} hours)`
                  : ""}
                {subscription.startedAt
                  ? ` · started ${new Date(subscription.startedAt).toLocaleDateString()}`
                  : ""}
                {subscription.trialEndsAt
                  ? ` · trial until ${new Date(subscription.trialEndsAt).toLocaleDateString()}`
                  : ""}
                {subscription.currentPeriodEnd
                  ? ` · expires ${new Date(subscription.currentPeriodEnd).toLocaleDateString()}`
                  : ""}
                {subscription.nextPaymentAt
                  ? ` · next payment ${new Date(subscription.nextPaymentAt).toLocaleDateString()}`
                  : ""}
                {subscription.graceEndsAt
                  ? ` · grace until ${new Date(subscription.graceEndsAt).toLocaleDateString()}`
                  : ""}
              </p>
              {subscription.pendingPlanCode && (
                <p className="text-sm text-navy/70">
                  Pending change to {subscription.pendingPlanName ?? subscription.pendingPlanCode}
                  {subscription.pendingChange?.effective === "NEXT_CYCLE"
                    ? " at the next billing cycle"
                    : ""}
                  {subscription.pendingChange?.extraUsers
                    ? ` · +${subscription.pendingChange.extraUsers} employees`
                    : ""}
                  {subscription.pendingChange?.extraBranches
                    ? ` · +${subscription.pendingChange.extraBranches} branches`
                    : ""}
                  {subscription.pendingChange?.modules?.length
                    ? ` · modules ${subscription.pendingChange.modules.join(", ")}`
                    : ""}
                  .
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    void run("Renewal invoice issued", () => nestRequestRenewal())
                  }
                >
                  Renew subscription
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy || Boolean(subscription.cancelRequestedAt)}
                  onClick={() =>
                    void run("Cancellation requested", () => nestRequestCancel())
                  }
                >
                  Request cancellation
                </Button>
              </div>
            </section>
          )}
          {plans.length > 0 && (
            <section className={`${panel} p-5`}>
              <h2 className="text-sm font-semibold text-navy">Available plans</h2>
              <div className="mt-3 flex flex-wrap gap-3 text-sm text-navy/70">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="change-timing"
                    checked={changeTiming === "IMMEDIATE"}
                    onChange={() => setChangeTiming("IMMEDIATE")}
                  />
                  Apply as soon as Super Admin approves
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="change-timing"
                    checked={changeTiming === "NEXT_CYCLE"}
                    onChange={() => setChangeTiming("NEXT_CYCLE")}
                  />
                  Apply at the next billing cycle
                </label>
              </div>
              <ul className="mt-3 divide-y divide-navy/10">
                {plans.map((plan) => (
                  <li
                    key={plan.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-navy">{plan.name}</p>
                      <p className="text-xs text-navy/55">
                        {plan.monthlyPriceEtb.toFixed(2)} ETB / month ·{" "}
                        {plan.yearlyPriceEtb.toFixed(2)} ETB / year
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="xs"
                      disabled={busy || plan.code === subscription?.planCode}
                      onClick={() =>
                        void run(`Requested ${plan.name}`, () =>
                          nestRequestPlanChange(
                            plan.code,
                            subscription?.billingPeriod,
                            changeTiming
                          )
                        )
                      }
                    >
                      {plan.code === subscription?.planCode
                        ? "Current"
                        : (subscription?.planCode === "enterprise" && plan.code !== "enterprise") ||
                            (Number(plan.monthlyPriceEtb) <
                              Number(
                                plans.find((row) => row.code === subscription?.planCode)
                                  ?.monthlyPriceEtb ?? 0
                              ))
                          ? "Request downgrade"
                          : "Request upgrade"}
                    </Button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {subscription && (
            <section className={`${panel} space-y-3 p-5`}>
              <h2 className="text-sm font-semibold text-navy">Request extra capacity or modules</h2>
              <p className="text-xs text-navy/55">
                Super Admin reviews the request before limits or modules change.
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="text-sm text-navy">
                  Extra employees
                  <input
                    className="mt-1 w-full rounded-lg border border-navy/15 bg-card px-3 py-2"
                    type="number"
                    min={1}
                    value={extraUsers}
                    onChange={(event) => setExtraUsers(event.target.value)}
                  />
                </label>
                <label className="text-sm text-navy">
                  Extra branches
                  <input
                    className="mt-1 w-full rounded-lg border border-navy/15 bg-card px-3 py-2"
                    type="number"
                    min={1}
                    value={extraBranches}
                    onChange={(event) => setExtraBranches(event.target.value)}
                  />
                </label>
                <label className="text-sm text-navy">
                  Extra module
                  <select
                    className="mt-1 w-full rounded-lg border border-navy/15 bg-card px-3 py-2"
                    value={extraModule}
                    onChange={(event) => setExtraModule(event.target.value)}
                  >
                    {["crm", "claims", "investigations", "finance", "garage", "compliance"].map(
                      (moduleName) => (
                        <option key={moduleName} value={moduleName}>
                          {moduleName}
                        </option>
                      )
                    )}
                  </select>
                </label>
              </div>
              <Button
                size="sm"
                disabled={busy}
                onClick={() =>
                  void run("Capacity request submitted", () =>
                    nestRequestCapacityChange({
                      extraUsers: extraUsers.trim() ? Number(extraUsers) : undefined,
                      extraBranches: extraBranches.trim() ? Number(extraBranches) : undefined,
                      modules: extraModule ? [extraModule] : undefined,
                      effective: changeTiming,
                    })
                  )
                }
              >
                Request capacity change
              </Button>
            </section>
          )}
          {meters && (
            <section className={`${panel} p-5`}>
              <h2 className="text-sm font-semibold text-navy">Usage this month</h2>
              <ul className="mt-2 divide-y divide-navy/10">
                {meterBar("Users", meters.users)}
                {meterBar("Customers", meters.customers)}
                {meterBar("Vehicles", meters.vehicles)}
                {meterBar("Policies", meters.policies)}
                {meterBar("Claims", meters.claims)}
                {meters.branches ? meterBar("Branches", meters.branches) : null}
              </ul>
            </section>
          )}
          {subscription && (
            <section className={`${panel} p-5`}>
              <h2 className="text-sm font-semibold text-navy">Invoices</h2>
              {!paymentChannels.chapa && !paymentChannels.telebirr ? (
                <p className="mt-2 text-sm text-navy/70">
                  Payment rail: sandbox. Chapa and Telebirr stay inactive until provider credentials
                  are set. Bank transfer evidence does not activate the subscription until Super Admin
                  verifies it.
                </p>
              ) : null}
              <ul className="mt-3 divide-y divide-navy/10">
                {subscription.invoices.map((invoice) => (
                  <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
                    <span className="text-navy/80">
                      {invoice.referenceNumber} · {invoice.amount} {invoice.currency}
                      {invoice.taxAmount !== "0.00" ? ` · tax ${invoice.taxAmount}` : ""}
                    </span>
                    <span className="flex items-center gap-2">
                      <StatusBadge status={invoiceStatusLabel(invoice.status)} showDot />
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() =>
                          void nestInvoicePdf(invoice.id, "company").then((blob) => {
                            const url = URL.createObjectURL(blob);
                            window.open(url, "_blank", "noopener,noreferrer");
                          })
                        }
                      >
                        PDF
                      </Button>
                      {invoice.status === "OPEN" ? (
                        <>
                          {paymentChannels.chapa ? (
                            <Button
                              variant="outline"
                              size="xs"
                              disabled={busy}
                              onClick={() =>
                                void run("Payment started", async () => {
                                  const paid = await nestPayInvoice(invoice.id, "CHAPA");
                                  if (paid.checkoutUrl) window.location.assign(paid.checkoutUrl);
                                })
                              }
                            >
                              Pay with Chapa
                            </Button>
                          ) : null}
                          {paymentChannels.telebirr ? (
                            <Button
                              variant="outline"
                              size="xs"
                              disabled={busy}
                              onClick={() =>
                                void run("Payment started", async () => {
                                  const paid = await nestPayInvoice(invoice.id, "TELEBIRR");
                                  if (paid.checkoutUrl) window.location.assign(paid.checkoutUrl);
                                })
                              }
                            >
                              Pay with Telebirr
                            </Button>
                          ) : null}
                          <Button
                            variant="outline"
                            size="xs"
                            disabled={busy}
                            onClick={() => {
                              setBankInvoiceId(invoice.id);
                              setBankReference("");
                              setBankFile(null);
                            }}
                          >
                            Bank transfer
                          </Button>
                        </>
                      ) : null}
                    </span>
                  </li>
                ))}
                {subscription.invoices.length === 0 && (
                  <li className="py-2 text-sm text-navy/60">No invoices yet.</li>
                )}
              </ul>
              {bankInvoiceId && (
                <form
                  className="mt-4 space-y-3 rounded-xl border border-navy/10 p-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!bankReference.trim() || !bankFile) return;
                    void run("Bank transfer submitted", async () => {
                      await nestSubmitBankTransfer(bankInvoiceId, bankReference.trim(), bankFile);
                      setBankInvoiceId(null);
                      setBankReference("");
                      setBankFile(null);
                    });
                  }}
                >
                  <p className="text-sm font-medium text-navy">
                    Submit bank transfer evidence. Super Admin verifies it before the subscription activates.
                  </p>
                  <label className="block text-sm text-navy">
                    Bank reference
                    <input
                      className="mt-1 w-full rounded-lg border border-navy/15 bg-card px-3 py-2"
                      value={bankReference}
                      onChange={(event) => setBankReference(event.target.value)}
                      required
                      minLength={4}
                    />
                  </label>
                  <label className="block text-sm text-navy">
                    Transfer slip
                    <input
                      className="mt-1 block w-full text-sm"
                      type="file"
                      accept="image/*,.pdf"
                      required
                      onChange={(event) => setBankFile(event.target.files?.[0] ?? null)}
                    />
                  </label>
                  <div className="flex gap-2">
                    <Button size="sm" type="submit" disabled={busy || !bankFile}>
                      Submit evidence
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      type="button"
                      onClick={() => setBankInvoiceId(null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              )}
            </section>
          )}
          {subscription && (
            <section className={`${panel} p-5`}>
              <h2 className="text-sm font-semibold text-navy">Payment history</h2>
              <ul className="mt-3 divide-y divide-navy/10">
                {(subscription.payments ?? []).map((payment) => (
                  <li key={payment.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="text-navy/80">
                      {payment.channel} · {payment.amount} ETB
                      {payment.bankReference ? ` · ${payment.bankReference}` : ""}
                    </span>
                    <span className="text-xs text-navy/50">
                      {payment.status} · {new Date(payment.createdAt).toLocaleString()}
                    </span>
                  </li>
                ))}
                {(subscription.payments ?? []).length === 0 && (
                  <li className="py-2 text-sm text-navy/60">No payments recorded yet.</li>
                )}
              </ul>
            </section>
          )}
          {subscription && (
            <section className={`${panel} p-5`}>
              <h2 className="text-sm font-semibold text-navy">History</h2>
              <ul className="mt-3 divide-y divide-navy/10">
                {(subscription.history ?? []).map((entry) => (
                  <li key={entry.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="text-navy/80">{entry.note || entry.kind}</span>
                    <span className="text-xs text-navy/50">
                      {new Date(entry.createdAt).toLocaleString()}
                    </span>
                  </li>
                ))}
                {(subscription.history ?? []).length === 0 && (
                  <li className="py-2 text-sm text-navy/60">No billing history yet.</li>
                )}
              </ul>
            </section>
          )}
        </div>
      </AppShell>
    </RoleGuard>
  );
}
