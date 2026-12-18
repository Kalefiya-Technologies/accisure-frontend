"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  ConfirmDialog,
  DataTable,
  DataTableColumn,
  DatePicker,
  EmptyState,
  PageHeader,
  PageLoader,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { formatDisplayDate } from "@/app/lib/date-utils";
import {
  derivePremiumStatus,
  getPremiumAmountPaid,
  getPremiumBalanceRemaining,
} from "@/app/lib/insurance-ops-core";
import type { PaymentTransaction } from "@/app/lib/insurance-ops-types";
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";
import { useTodayDateOnly } from "@/app/lib/use-today-date-only";
import {
  canCloseOpenPremium,
  canRecordPaymentAgainstStatus,
  formatMoney,
  policyPremiumsHref,
} from "@/app/premiums/premium-list-core";
import { customerDisplayName } from "@/app/vehicles/vehicle-list-core";

function DetailField({
  label,
  value,
}: {
  label: string;
  value: string | undefined;
}) {
  return (
    <div>
      <dt className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
        {label}
      </dt>
      <dd className="mt-1 wrap-anywhere text-sm text-midnight">
        {value || "Not provided"}
      </dd>
    </div>
  );
}

const linkClass =
  "font-semibold text-primary underline decoration-cyan/40 underline-offset-2 hover:text-navy";

function AmountStat({
  label,
  value,
  emphasize = false,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <div>
      <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
        {label}
      </p>
      <p
        className={`mt-1 font-mono text-sm ${
          emphasize ? "font-bold text-primary" : "font-semibold text-midnight"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

export function PremiumDetailContent() {
  const { id: premiumId } = useParams<{ id: string }>();
  const router = useRouter();
  const { currentUser, effectivePermissions, hasPermission } = useAuth();
  const {
    state: rawState,
    isHydrated,
    recordPremiumPayment,
    waivePremium,
    cancelPremium,
  } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const { showToast } = useToast();

  const today = useTodayDateOnly();
  const premium = state.premiums.find((entry) => entry.id === premiumId);
  const customer = state.customers.find(
    (entry) => entry.id === premium?.customerId
  );
  const policy = state.policies.find(
    (entry) => entry.id === premium?.policyId
  );
  const transactions = state.paymentTransactions
    .filter((transaction) => transaction.premiumId === premiumId)
    .slice()
    .sort((a, b) => a.paidDate.localeCompare(b.paidDate));

  const displayStatus = premium
    ? derivePremiumStatus(premium, state.paymentTransactions, today)
    : undefined;
  const amountPaid = premium
    ? getPremiumAmountPaid(premium.id, state.paymentTransactions)
    : 0;
  const balanceRemaining = premium
    ? getPremiumBalanceRemaining(premium, state.paymentTransactions)
    : 0;

  const canRecordPayment = hasPermission("premium:record-payment");
  const canWaive = hasPermission("premium:waive");
  const canCancel = hasPermission("premium:cancel");

  const [paymentForm, setPaymentForm] = useState({
    amount: "",
    paidDate: today,
    paymentReference: "",
  });
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmWaiveOpen, setConfirmWaiveOpen] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [paying, setPaying] = useState(false);

  function actor() {
    if (!currentUser) return null;
    return {
      accountId: currentUser.id,
      name: `${currentUser.firstName} ${currentUser.lastName}`,
      permissions: effectivePermissions,
    };
  }

  async function handleRecordPayment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (paying) return;
    setPaymentError(null);

    if (!premium) return;
    const currentActor = actor();
    if (!currentActor) {
      setPaymentError("No authenticated user.");
      return;
    }

    const amount = Number(paymentForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setPaymentError("Enter a payment amount greater than zero.");
      return;
    }
    if (!paymentForm.paidDate) {
      setPaymentError("Paid date is required.");
      return;
    }
    if (!paymentForm.paymentReference.trim()) {
      setPaymentError("Payment reference is required.");
      return;
    }

    setPaying(true);
    const result = await recordPremiumPayment(currentActor, premium.id, {
      amount,
      paidDate: paymentForm.paidDate,
      paymentReference: paymentForm.paymentReference.trim(),
    });
    setPaying(false);

    if (!result.ok) {
      setPaymentError(result.error);
      return;
    }

    showToast({
      type: "success",
      title: "Payment recorded",
      message: `${formatMoney(amount, premium.currency)} applied to ${premium.invoiceNumber}.`,
    });
    setPaymentForm({
      amount: "",
      paidDate: today,
      paymentReference: "",
    });
    setPaymentError(null);
  }

  async function handleConfirmWaive() {
    setConfirmWaiveOpen(false);
    setActionError(null);
    if (!premium) return;
    const currentActor = actor();
    if (!currentActor) {
      setActionError("No authenticated user.");
      return;
    }

    const result = await waivePremium(currentActor, premium.id);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }

    showToast({
      type: "success",
      title: "Invoice waived",
      message: `${premium.invoiceNumber} was waived. Payment history is retained.`,
    });
  }

  async function handleConfirmCancel() {
    setConfirmCancelOpen(false);
    setActionError(null);
    if (!premium) return;
    const currentActor = actor();
    if (!currentActor) {
      setActionError("No authenticated user.");
      return;
    }

    const result = await cancelPremium(currentActor, premium.id);
    if (!result.ok) {
      setActionError(result.error);
      return;
    }

    showToast({
      type: "success",
      title: "Invoice cancelled",
      message: `${premium.invoiceNumber} was cancelled. Payment history is retained.`,
    });
  }

  function scrollToRecordPayment() {
    document
      .getElementById("record-payment")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  const transactionColumns: DataTableColumn<PaymentTransaction>[] = [
    {
      key: "id",
      header: "Transaction ID",
      render: (transaction) => (
        <span className="font-mono text-xs text-primary">{transaction.id}</span>
      ),
    },
    {
      key: "paidDate",
      header: "Paid date",
      render: (transaction) => (
        <span className="font-mono text-xs text-navy/75">
          {formatDisplayDate(transaction.paidDate)}
        </span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      render: (transaction) => (
        <span className="font-mono text-xs font-semibold text-midnight">
          {formatMoney(transaction.amount, transaction.currency)}
        </span>
      ),
    },
    {
      key: "paymentReference",
      header: "Reference",
      render: (transaction) => (
        <span className="text-sm text-midnight">
          {transaction.paymentReference}
        </span>
      ),
    },
    {
      key: "recordedBy",
      header: "Recorded by",
      render: (transaction) => (
        <span className="font-mono text-xs text-navy/65">
          {transaction.recordedBy}
        </span>
      ),
    },
  ];

  const showPaymentForm =
    canRecordPayment &&
    premium &&
    displayStatus &&
    canRecordPaymentAgainstStatus(displayStatus);
  const showCloseActions =
    premium &&
    displayStatus &&
    canCloseOpenPremium(displayStatus, amountPaid, premium.amount);

  return (
    <RoleGuard requiredPermission="premium:view">
      <AppShell
        breadcrumbs={[
          { label: "Premiums", href: "/premiums" },
          { label: premiumId },
        ]}
      >
        {!isHydrated ? (
          <PageLoader label="Loading premium invoice..." />
        ) : !premium || !displayStatus ? (
          <EmptyState
            title="404 — Premium invoice not found"
            description={`No premium invoice exists for ${premiumId}.`}
            action={
              <Button
                variant="outline"
                onClick={() => router.push("/premiums")}
              >
                Return to premiums
              </Button>
            }
          />
        ) : (
          <div className="space-y-5">
            <PageHeader
              title={premium.invoiceNumber}
              description={`${premium.periodLabel} · due ${formatDisplayDate(premium.dueDate)} · ${premium.id}`}
              badge={
                <StatusBadge
                  status={displayStatus}
                  tone={displayStatus === "Overdue" ? "error" : undefined}
                />
              }
              actions={
                showCloseActions ? (
                  <div className="flex flex-wrap gap-2">
                    {canWaive && (
                      <Button
                        variant="outline"
                        onClick={() => {
                          setActionError(null);
                          setConfirmWaiveOpen(true);
                        }}
                      >
                        Waive Invoice
                      </Button>
                    )}
                    {canCancel && (
                      <Button
                        variant="danger"
                        onClick={() => {
                          setActionError(null);
                          setConfirmCancelOpen(true);
                        }}
                      >
                        Cancel Invoice
                      </Button>
                    )}
                  </div>
                ) : undefined
              }
            />

            <section
              aria-label="Invoice amounts"
              className={`${panel} grid gap-4 p-4 sm:grid-cols-3`}
            >
              <AmountStat
                label="Amount"
                value={formatMoney(premium.amount, premium.currency)}
              />
              <AmountStat
                label="Amount paid"
                value={formatMoney(amountPaid, premium.currency)}
              />
              <AmountStat
                label="Balance remaining"
                value={formatMoney(balanceRemaining, premium.currency)}
                emphasize
              />
            </section>

            {actionError && (
              <AlertBanner
                type="error"
                title="Unable to update invoice"
                message={actionError}
              />
            )}

            <section className={`${panel} p-5`}>
              <div className="border-b border-border pb-4">
                <h2 className="text-lg font-semibold text-midnight">
                  Invoice details
                </h2>
              </div>
              <dl className="grid gap-x-6 gap-y-5 pt-5 sm:grid-cols-2 lg:grid-cols-3">
                <DetailField label="Premium ID" value={premium.id} />
                <DetailField
                  label="Invoice number"
                  value={premium.invoiceNumber}
                />
                <DetailField label="Period" value={premium.periodLabel} />
                <DetailField
                  label="Amount"
                  value={formatMoney(premium.amount, premium.currency)}
                />
                <DetailField
                  label="Amount paid"
                  value={formatMoney(amountPaid, premium.currency)}
                />
                <DetailField
                  label="Balance remaining"
                  value={formatMoney(balanceRemaining, premium.currency)}
                />
                <DetailField
                  label="Due date"
                  value={formatDisplayDate(premium.dueDate)}
                />
                <DetailField
                  label="Paid date"
                  value={
                    premium.paidDate
                      ? formatDisplayDate(premium.paidDate)
                      : undefined
                  }
                />
                <DetailField label="Stored status" value={premium.status} />
                <DetailField label="Derived status" value={displayStatus} />
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                    Customer
                  </dt>
                  <dd className="mt-1 text-sm">
                    <Link
                      href={`/customers/${premium.customerId}`}
                      className={linkClass}
                    >
                      {customerDisplayName(customer)}
                    </Link>
                  </dd>
                </div>
                <DetailField label="Customer ID" value={premium.customerId} />
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                    Policy
                  </dt>
                  <dd className="mt-1 text-sm">
                    <Link
                      href={policyPremiumsHref(premium.policyId)}
                      className={linkClass}
                    >
                      {policy?.policyNumber ?? premium.policyId}
                    </Link>
                  </dd>
                </div>
                <DetailField label="Policy ID" value={premium.policyId} />
              </dl>
            </section>

            <section id="payment-transactions" className={`${panel} p-5`}>
              <div className="border-b border-border pb-4">
                <h2 className="text-lg font-semibold text-midnight">
                  Payment transactions
                </h2>
                <p className="text-sm text-navy/70">
                  {transactions.length} recorded{" "}
                  {transactions.length === 1 ? "payment" : "payments"}. History
                  is retained after waive or cancel.
                </p>
              </div>
              <div className="pt-4">
                {transactions.length === 0 ? (
                  <EmptyState
                    title="No payments recorded yet"
                    description={
                      showPaymentForm
                        ? "This invoice has no payment history. Use Record payment below when you are ready to apply a receipt."
                        : "This invoice has no payment history. Payments can be recorded while the invoice is Due or Overdue."
                    }
                    action={
                      showPaymentForm ? (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={scrollToRecordPayment}
                        >
                          Record payment
                        </Button>
                      ) : undefined
                    }
                  />
                ) : (
                  <DataTable
                    data={transactions}
                    columns={transactionColumns}
                    keyExtractor={(transaction) => transaction.id}
                  />
                )}
              </div>
            </section>

            {showPaymentForm && (
              <section id="record-payment" className={`${panel} p-5`}>
                <div className="border-b border-border pb-4">
                  <h2 className="text-lg font-semibold text-midnight">
                    Record payment
                  </h2>
                  <p className="text-sm text-navy/70">
                    Multiple payments are allowed. Amounts above the remaining
                    balance of{" "}
                    {formatMoney(balanceRemaining, premium.currency)} are
                    rejected.
                  </p>
                </div>

                {paymentError && (
                  <div className="pt-4">
                    <AlertBanner
                      type="error"
                      title="Payment not recorded"
                      message={paymentError}
                    />
                  </div>
                )}

                <form
                  onSubmit={handleRecordPayment}
                  className="grid gap-4 pt-5 md:grid-cols-2"
                >
                  <TextInput
                    label="Amount"
                    required
                    inputMode="decimal"
                    value={paymentForm.amount}
                    helperText={`Remaining balance ${formatMoney(balanceRemaining, premium.currency)}`}
                    onChange={(event) => {
                      setPaymentForm((current) => ({
                        ...current,
                        amount: event.target.value,
                      }));
                      setPaymentError(null);
                    }}
                  />
                  <DatePicker
                    label="Paid date"
                    required
                    value={paymentForm.paidDate}
                    onChange={(event) => {
                      setPaymentForm((current) => ({
                        ...current,
                        paidDate: event.target.value,
                      }));
                      setPaymentError(null);
                    }}
                  />
                  <TextInput
                    className="md:col-span-2"
                    label="Payment reference"
                    required
                    value={paymentForm.paymentReference}
                    onChange={(event) => {
                      setPaymentForm((current) => ({
                        ...current,
                        paymentReference: event.target.value,
                      }));
                      setPaymentError(null);
                    }}
                  />
                  <div className="md:col-span-2 flex justify-end">
                    <Button type="submit" variant="primary" loading={paying}>
                      Record Payment
                    </Button>
                  </div>
                </form>
              </section>
            )}

            <ConfirmDialog
              open={confirmWaiveOpen}
              title="Waive this invoice?"
              description={`${premium.invoiceNumber} will move to Waived. Balance remaining becomes 0 while amount paid and payment history are retained. Requires premium:waive.`}
              confirmLabel="Waive Invoice"
              cancelLabel="Keep Invoice"
              intent="warning"
              onConfirm={handleConfirmWaive}
              onCancel={() => setConfirmWaiveOpen(false)}
            />

            <ConfirmDialog
              open={confirmCancelOpen}
              title="Cancel this invoice?"
              description={`${premium.invoiceNumber} will move to Cancelled. Balance remaining becomes 0 while amount paid and payment history are retained. Requires premium:cancel.`}
              confirmLabel="Cancel Invoice"
              cancelLabel="Keep Invoice"
              intent="danger"
              onConfirm={handleConfirmCancel}
              onCancel={() => setConfirmCancelOpen(false)}
            />
          </div>
        )}
      </AppShell>
    </RoleGuard>
  );
}

export default function PremiumDetailPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading premium invoice..." />}>
      <PremiumDetailContent />
    </Suspense>
  );
}
