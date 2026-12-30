"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  AlertBanner,
  Button,
  ConfirmDialog,
  DatePicker,
  EmptyState,
  PageHeader,
  PageLoader,
  SelectDropdown,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { formatDisplayDate } from "@/app/lib/date-utils";
import {
  derivePolicyStatus,
  isPolicyEffective,
} from "@/app/lib/insurance-ops-core";
import type { PremiumScheduleInput } from "@/app/lib/insurance-ops-types";
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";
import { useTodayDateOnly } from "@/app/lib/use-today-date-only";
import { premiumDetailHref } from "@/app/premiums/premium-list-core";
import {
  canActivatePolicyStatus,
  canCancelPolicyStatus,
  canEditPolicyStatus,
  canRenewPolicyStatus,
  coverageBadgeLabel,
  formatMoney,
  policyDetailHref,
  policyEditHref,
} from "@/app/policies/policy-list-core";
import {
  customerDisplayName,
  vehicleDetailHref,
  vehicleMakeModel,
} from "@/app/vehicles/vehicle-list-core";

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

const CURRENCY_OPTIONS = [
  { value: "USD", label: "USD" },
  { value: "ETB", label: "ETB" },
  { value: "EUR", label: "EUR" },
];

const linkClass =
  "font-semibold text-primary underline decoration-cyan/40 underline-offset-2 hover:text-navy";

export function PolicyDetailContent() {
  const { id: policyId } = useParams<{ id: string }>();
  const router = useRouter();
  const { currentUser, effectivePermissions, hasPermission } = useAuth();
  const {
    state: rawState,
    isHydrated,
    activatePolicy,
    renewPolicy,
    cancelPolicy,
  } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const { showToast } = useToast();

  const today = useTodayDateOnly();
  const policy = state.policies.find((entry) => entry.id === policyId);
  const customer = state.customers.find(
    (entry) => entry.id === policy?.customerId
  );
  const vehicle = state.vehicles.find(
    (entry) => entry.id === policy?.vehicleId
  );
  const insurer = state.insuranceCompanies.find(
    (entry) => entry.id === policy?.insuranceCompanyId
  );
  const premiums = state.premiums.filter(
    (premium) => premium.policyId === policyId
  );

  const displayStatus = policy
    ? derivePolicyStatus(policy, today)
    : undefined;
  const isEffective = policy ? isPolicyEffective(policy, today) : false;

  const canEdit = hasPermission("policy:edit");
  const canActivate = hasPermission("policy:activate");
  const canCancel = hasPermission("policy:cancel");
  const canRenew = hasPermission("policy:create");

  const [schedule, setSchedule] = useState({
    totalPremium: "",
    currency: "USD",
    installmentCount: "1",
    firstDueDate: "",
    periodLabel: "",
  });
  const firstDueDate = schedule.firstDueDate || today;
  const [activateError, setActivateError] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [renewError, setRenewError] = useState<string | null>(null);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [activating, setActivating] = useState(false);
  const [renewing, setRenewing] = useState(false);

  function actor() {
    if (!currentUser) return null;
    return {
      accountId: currentUser.id,
      name: `${currentUser.firstName} ${currentUser.lastName}`,
      permissions: effectivePermissions,
    };
  }

  async function handleActivate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (activating) return;
    setActivateError(null);

    if (!policy) return;
    const currentActor = actor();
    if (!currentActor) {
      setActivateError("No authenticated user.");
      return;
    }

    const totalPremium = Number(schedule.totalPremium);
    const installmentCount = Number(schedule.installmentCount);
    if (!Number.isFinite(totalPremium) || totalPremium <= 0) {
      setActivateError("Enter a valid total premium greater than zero.");
      return;
    }
    if (
      !Number.isInteger(installmentCount) ||
      installmentCount < 1
    ) {
      setActivateError("Installment count must be a whole number of 1 or more.");
      return;
    }
    if (!firstDueDate) {
      setActivateError("First due date is required.");
      return;
    }
    if (!schedule.periodLabel.trim()) {
      setActivateError("Period label is required.");
      return;
    }

    const payload: PremiumScheduleInput = {
      totalPremium,
      currency: schedule.currency,
      installmentCount,
      firstDueDate,
      periodLabel: schedule.periodLabel.trim(),
    };

    setActivating(true);
    const result = await activatePolicy(currentActor, policy.id, payload);
    setActivating(false);
    if (!result.ok) {
      setActivateError(result.error);
      return;
    }

    showToast({
      type: "success",
      title: "Policy activated",
      message: `${policy.policyNumber} is Active and premium invoices were created.`,
    });
    setActivateError(null);
  }

  async function handleConfirmCancel() {
    setConfirmCancelOpen(false);
    setCancelError(null);
    if (!policy) return;
    const currentActor = actor();
    if (!currentActor) {
      setCancelError("No authenticated user.");
      return;
    }

    const result = await cancelPolicy(currentActor, policy.id);
    if (!result.ok) {
      setCancelError(result.error);
      return;
    }

    showToast({
      type: "success",
      title: "Policy cancelled",
      message: `${policy.policyNumber} was cancelled.`,
    });
  }

  async function handleRenew() {
    setRenewError(null);
    if (!policy) return;
    const currentActor = actor();
    if (!currentActor) {
      setRenewError("No authenticated user.");
      return;
    }
    setRenewing(true);
    const result = await renewPolicy(currentActor, policy.id);
    setRenewing(false);
    if (!result.ok) {
      setRenewError(result.error);
      return;
    }
    showToast({
      type: "success",
      title: "Renewal draft created",
      message: "Review the new term, then submit and activate it.",
    });
    if (result.id) router.push(policyDetailHref(result.id));
  }

  return (
    <RoleGuard requiredPermission="policy:view">
      <AppShell
        breadcrumbs={[
          { label: "Policies", href: "/policies" },
          { label: policyId },
        ]}
      >
        {!isHydrated ? (
          <PageLoader label="Loading policy..." />
        ) : !policy || !displayStatus ? (
          <EmptyState
            title="404 — Policy not found"
            description={`No policy record exists for ${policyId}.`}
            action={
              <Button
                variant="outline"
                onClick={() => router.push("/policies")}
              >
                Return to policies
              </Button>
            }
          />
        ) : (
          <div className="space-y-5">
            <PageHeader
              title={policy.policyNumber}
              description={`${policy.productType} · ${formatDisplayDate(policy.startDate)} – ${formatDisplayDate(policy.endDate)} · ${policy.id}`}
              badge={
                <div
                  className="flex flex-wrap items-center gap-2"
                  aria-label="Policy status and coverage"
                >
                  <StatusBadge status={displayStatus} showDot />
                  <StatusBadge
                    status={coverageBadgeLabel(isEffective)}
                    tone={isEffective ? "success" : "neutral"}
                    showIcon={false}
                  />
                </div>
              }
              actions={
                <div className="flex flex-wrap gap-2">
                  {canEdit && canEditPolicyStatus(policy.status) && (
                    <ActionButton
                      intent="edit"
                      onClick={() =>
                        router.push(policyEditHref(policy.id))
                      }
                    />
                  )}
                  {canRenew &&
                    displayStatus &&
                    canRenewPolicyStatus(displayStatus) && (
                    <Button
                      variant="secondary"
                      loading={renewing}
                      onClick={() => void handleRenew()}
                    >
                      Renew
                    </Button>
                  )}
                  {canCancel && canCancelPolicyStatus(policy.status) && (
                    <Button
                      variant="danger"
                      onClick={() => {
                        setCancelError(null);
                        setConfirmCancelOpen(true);
                      }}
                    >
                      Cancel Policy
                    </Button>
                  )}
                </div>
              }
            />

            {displayStatus === "Active" && !isEffective && (
              <AlertBanner
                type="info"
                title="Active but not effective today"
                message="Policy status is Active while coverage is outside the effective date window. Status and coverage remain separate."
              />
            )}

            {cancelError && (
              <AlertBanner
                type="error"
                title="Unable to cancel policy"
                message={cancelError}
              />
            )}

            {renewError && (
              <AlertBanner
                type="error"
                title="Unable to renew policy"
                message={renewError}
              />
            )}

            <section className={`${panel} p-5`}>
              <div className="border-b border-border pb-4">
                <h2 className="text-lg font-semibold text-midnight">
                  Policy details
                </h2>
              </div>
              <dl className="grid gap-x-6 gap-y-5 pt-5 sm:grid-cols-2 lg:grid-cols-3">
                <DetailField label="Policy ID" value={policy.id} />
                <DetailField label="Policy number" value={policy.policyNumber} />
                <DetailField label="Product type" value={policy.productType} />
                <DetailField
                  label="Insurance company"
                  value={insurer?.name ?? policy.insuranceCompanyId}
                />
                <DetailField
                  label="Sum insured"
                  value={formatMoney(policy.sumInsured)}
                />
                <DetailField
                  label="Deductible"
                  value={formatMoney(policy.deductible)}
                />
                <DetailField
                  label="Start date"
                  value={formatDisplayDate(policy.startDate)}
                />
                <DetailField
                  label="End date / expiry"
                  value={formatDisplayDate(policy.endDate)}
                />
                <DetailField label="Stored status" value={policy.status} />
                {policy.renewedFromPolicyId ? (
                  <div>
                    <dt className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                      Renewed from
                    </dt>
                    <dd className="mt-1 text-sm">
                      <Link
                        href={policyDetailHref(policy.renewedFromPolicyId)}
                        className={linkClass}
                      >
                        {state.policies.find(
                          (entry) => entry.id === policy.renewedFromPolicyId
                        )?.policyNumber ?? policy.renewedFromPolicyId}
                      </Link>
                    </dd>
                  </div>
                ) : null}
                <DetailField label="Derived status" value={displayStatus} />
                <DetailField
                  label="Coverage (effective)"
                  value={coverageBadgeLabel(isEffective)}
                />
                <DetailField
                  label="Coverage details"
                  value={policy.coverageDetails}
                />
              </dl>
            </section>

            <section className={`${panel} p-5`}>
              <div className="border-b border-border pb-4">
                <h2 className="text-lg font-semibold text-midnight">
                  Customer and vehicle
                </h2>
              </div>
              <dl className="grid gap-x-6 gap-y-5 pt-5 sm:grid-cols-2 lg:grid-cols-3">
                <DetailField
                  label="Customer"
                  value={customerDisplayName(customer)}
                />
                <DetailField label="Customer ID" value={policy.customerId} />
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                    Customer profile
                  </dt>
                  <dd className="mt-1 text-sm">
                    <Link
                      href={`/customers/${policy.customerId}/policies`}
                      className={linkClass}
                    >
                      Open customer policies
                    </Link>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                    Vehicle plate
                  </dt>
                  <dd className="mt-1 text-sm">
                    <Link
                      href={vehicleDetailHref(policy.vehicleId)}
                      className={`font-mono ${linkClass}`}
                    >
                      {vehicle?.registrationNumber || "Not provided"}
                    </Link>
                  </dd>
                </div>
                <DetailField
                  label="Make / model"
                  value={vehicle ? vehicleMakeModel(vehicle) : undefined}
                />
                <DetailField label="Vehicle ID" value={policy.vehicleId} />
                <DetailField
                  label="Customer verification"
                  value={customer?.verificationStatus}
                />
                <DetailField
                  label="Vehicle verification"
                  value={vehicle?.verificationStatus}
                />
              </dl>
            </section>

            <section className={`${panel} p-5`}>
              <div className="border-b border-border pb-4">
                <h2 className="text-lg font-semibold text-midnight">
                  Premium invoices
                </h2>
                <p className="text-sm text-navy/70">
                  {premiums.length} linked{" "}
                  {premiums.length === 1 ? "invoice" : "invoices"}. Invoices are
                  created only by successful activation.
                </p>
              </div>
              {premiums.length === 0 ? (
                <p className="pt-5 text-sm text-navy/70">
                  No premium invoices yet.
                </p>
              ) : (
                <ul className="divide-y divide-border pt-2">
                  {premiums.map((premium) => (
                    <li
                      key={premium.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <p className="font-semibold text-midnight">
                          <Link
                            href={premiumDetailHref(premium.id)}
                            className={`font-mono ${linkClass}`}
                          >
                            {premium.invoiceNumber}
                          </Link>
                        </p>
                        <p className="text-sm text-navy/70">
                          {premium.periodLabel} · due{" "}
                          {formatDisplayDate(premium.dueDate)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm text-midnight">
                          {formatMoney(premium.amount, premium.currency)}
                        </span>
                        <StatusBadge status={premium.status} showDot />
                        <Link
                          href={premiumDetailHref(premium.id)}
                          className={`text-sm ${linkClass}`}
                        >
                          Open invoice
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {canActivate && canActivatePolicyStatus(policy.status) && (
              <section className={`${panel} p-5`}>
                <div className="border-b border-border pb-4">
                  <h2 className="text-lg font-semibold text-midnight">
                    Activate with premium schedule
                  </h2>
                  <p className="text-sm text-navy/70">
                    Requires a verified customer, verified vehicle, active
                    ownership, and no overlapping Active policy for the same
                    physical vehicle identity and product. Failure creates no
                    invoices.
                  </p>
                </div>

                {activateError && (
                  <div className="pt-4">
                    <AlertBanner
                      type="error"
                      title="Activation failed"
                      message={activateError}
                    />
                  </div>
                )}

                <form
                  onSubmit={handleActivate}
                  className="grid gap-4 pt-5 md:grid-cols-2"
                >
                  <TextInput
                    label="Total premium"
                    required
                    inputMode="decimal"
                    value={schedule.totalPremium}
                    onChange={(event) => {
                      setSchedule((current) => ({
                        ...current,
                        totalPremium: event.target.value,
                      }));
                      setActivateError(null);
                    }}
                  />
                  <SelectDropdown
                    label="Currency"
                    required
                    value={schedule.currency}
                    options={CURRENCY_OPTIONS}
                    onChange={(event) => {
                      setSchedule((current) => ({
                        ...current,
                        currency: event.target.value,
                      }));
                      setActivateError(null);
                    }}
                  />
                  <TextInput
                    label="Installment count"
                    required
                    inputMode="numeric"
                    value={schedule.installmentCount}
                    onChange={(event) => {
                      setSchedule((current) => ({
                        ...current,
                        installmentCount: event.target.value,
                      }));
                      setActivateError(null);
                    }}
                  />
                  <DatePicker
                    label="First due date"
                    required
                    value={firstDueDate}
                    onChange={(event) => {
                      setSchedule((current) => ({
                        ...current,
                        firstDueDate: event.target.value,
                      }));
                      setActivateError(null);
                    }}
                  />
                  <TextInput
                    className="md:col-span-2"
                    label="Period label"
                    required
                    value={schedule.periodLabel}
                    helperText="Shown on each generated invoice."
                    onChange={(event) => {
                      setSchedule((current) => ({
                        ...current,
                        periodLabel: event.target.value,
                      }));
                      setActivateError(null);
                    }}
                  />
                  <div className="md:col-span-2 flex justify-end">
                    <Button type="submit" variant="primary" loading={activating}>
                      Activate Policy
                    </Button>
                  </div>
                </form>
              </section>
            )}

            <ConfirmDialog
              open={confirmCancelOpen}
              title="Cancel this policy?"
              description={`${policy.policyNumber} will move to Cancelled. Cancellation requires policy:cancel and preserves the record.`}
              confirmLabel="Cancel Policy"
              cancelLabel="Keep Policy"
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

export default function PolicyDetailPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading policy..." />}>
      <PolicyDetailContent />
    </Suspense>
  );
}
