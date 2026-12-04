"use client";

import { Suspense, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  AlertBanner,
  Button,
  ConfirmDialog,
  DatePicker,
  PageHeader,
  PageLoader,
  SelectDropdown,
  StatusBadge,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { sourceHasActivePolicies } from "@/app/lib/insurance-ops-core";
import { useTodayDateOnly } from "@/app/lib/use-today-date-only";
import {
  customerDisplayName,
  isActivePolicyTransferError,
  vehicleMakeModel,
} from "@/app/vehicles/vehicle-list-core";

export function TransferVehicleContent() {
  const { id: customerId, vehicleId } = useParams<{
    id: string;
    vehicleId: string;
  }>();
  const router = useRouter();
  const { currentUser, effectivePermissions, hasPermission } = useAuth();
  const { state, isHydrated, transferVehicle } = useInsuranceOps();
  const { showToast } = useToast();
  const cancelHref = `/customers/${customerId}/vehicles`;

  const vehicle = state.vehicles.find(
    (entry) => entry.id === vehicleId && entry.customerId === customerId
  );
  const sourceCustomer = state.customers.find(
    (entry) => entry.id === customerId
  );
  const hasActivePolicies = vehicle
    ? sourceHasActivePolicies(state.policies, vehicle.id)
    : false;

  const today = useTodayDateOnly();
  const [toCustomerId, setToCustomerId] = useState("");
  const [transferDate, setTransferDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const effectiveTransferDate = transferDate ?? today;

  const canTransfer =
    hasPermission("vehicle:edit") && hasPermission("vehicle:create");

  const destinationOptions = useMemo(
    () =>
      state.customers
        .filter((customer) => customer.id !== customerId)
        .map((customer) => ({
          value: customer.id,
          label: `${customerDisplayName(customer)} (${customer.id})`,
        })),
    [state.customers, customerId]
  );

  const destinationCustomer = state.customers.find(
    (customer) => customer.id === toCustomerId
  );

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!toCustomerId) {
      setError("Select a destination customer.");
      return;
    }
    if (!effectiveTransferDate) {
      setError("Transfer date is required.");
      return;
    }
    setConfirmOpen(true);
  }

  function handleConfirmTransfer() {
    setConfirmOpen(false);
    if (!currentUser || !vehicle) {
      setError("No authenticated user.");
      return;
    }

    const result = transferVehicle(
      {
        accountId: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`,
        permissions: effectivePermissions,
      },
      vehicle.id,
      { toCustomerId, transferDate: effectiveTransferDate }
    );

    if (!result.ok) {
      setError(result.error);
      return;
    }

    showToast({
      type: "success",
      title: "Vehicle transferred",
      message:
        "Prior ownership ended and a new ownership record was created. Coverage did not transfer.",
    });
    router.push(`/customers/${toCustomerId}/vehicles`);
  }

  return (
    <RoleGuard requiredPermission="vehicle:edit">
      <AppShell
        breadcrumbs={[
          { label: "Customers", href: "/customers" },
          { label: customerId, href: `/customers/${customerId}` },
          { label: "Vehicles", href: cancelHref },
          { label: vehicleId },
          { label: "Transfer" },
        ]}
      >
        {!isHydrated ? (
          <PageLoader label="Loading vehicle..." />
        ) : !vehicle || !sourceCustomer ? (
          <div className="space-y-4">
            <AlertBanner
              type="error"
              title="Vehicle not found"
              message={`No ownership record ${vehicleId} exists for customer ${customerId}.`}
            />
            <Button variant="outline" onClick={() => router.push(cancelHref)}>
              Return to vehicles
            </Button>
          </div>
        ) : !canTransfer ? (
          <div className="space-y-4">
            <AlertBanner
              type="error"
              title="Transfer not permitted"
              message="Transfer requires both vehicle edit and vehicle create permissions."
            />
            <Button variant="outline" onClick={() => router.push(cancelHref)}>
              Return to vehicles
            </Button>
          </div>
        ) : (
          <div className="space-y-5">
            <PageHeader
              title={`Transfer ${vehicle.registrationNumber}`}
              description="End this ownership and create a new ownership record for another customer. Active policies block transfer and coverage does not move."
              badge={<StatusBadge status={vehicle.status} showDot />}
            />

            {(hasActivePolicies || isActivePolicyTransferError(error ?? undefined)) && (
              <AlertBanner
                type="error"
                title="Cancel active policies before transfer"
                message="This ownership still has one or more Active policies. Cancel those policies first (or wait until they expire). Transfer does not auto-cancel coverage or move policies to the new owner."
              />
            )}

            {error && !isActivePolicyTransferError(error) && (
              <AlertBanner
                type="error"
                title="Unable to transfer vehicle"
                message={error}
              />
            )}

            <section className={`${panel} space-y-3 p-5`}>
              <h2 className="text-base font-semibold text-slate-900">
                Current ownership
              </h2>
              <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    Vehicle ID
                  </dt>
                  <dd className="mt-1 font-mono text-sm text-slate-900">
                    {vehicle.id}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    Make / Model
                  </dt>
                  <dd className="mt-1 text-sm text-slate-900">
                    {vehicleMakeModel(vehicle)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    Current owner
                  </dt>
                  <dd className="mt-1 text-sm text-slate-900">
                    {customerDisplayName(sourceCustomer)}
                  </dd>
                </div>
              </dl>
            </section>

            <form
              onSubmit={handleSubmit}
              className="space-y-5 rounded-lg border border-slate-300 bg-white p-5 shadow-sm sm:p-6"
            >
              <SelectDropdown
                label="Destination customer"
                required
                value={toCustomerId}
                options={[
                  { value: "", label: "Select a customer" },
                  ...destinationOptions,
                ]}
                onChange={(event) => {
                  setToCustomerId(event.target.value);
                  setError(null);
                }}
              />
              <DatePicker
                label="Transfer date"
                required
                value={effectiveTransferDate}
                helperText="Prior ownership ends on this date; the new ownership starts the same day."
                onChange={(event) => {
                  setTransferDate(event.target.value);
                  setError(null);
                }}
              />

              <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-5">
                <ActionButton
                  intent="cancel"
                  onClick={() => router.push(cancelHref)}
                />
                <Button
                  type="submit"
                  variant="primary"
                  disabled={hasActivePolicies}
                >
                  Continue to confirmation
                </Button>
              </div>
            </form>

            <ConfirmDialog
              open={confirmOpen}
              title="Transfer vehicle ownership?"
              description={`End ownership for ${customerDisplayName(
                sourceCustomer
              )} and create a new ownership record for ${
                destinationCustomer
                  ? customerDisplayName(destinationCustomer)
                  : "the selected customer"
              } on ${effectiveTransferDate}. Historical policies stay with the prior ownership. Coverage does not transfer.`}
              confirmLabel="Transfer ownership"
              intent="warning"
              onConfirm={handleConfirmTransfer}
              onCancel={() => setConfirmOpen(false)}
            />
          </div>
        )}
      </AppShell>
    </RoleGuard>
  );
}

export default function TransferVehiclePage() {
  return (
    <Suspense fallback={<PageLoader label="Loading transfer form..." />}>
      <TransferVehicleContent />
    </Suspense>
  );
}
