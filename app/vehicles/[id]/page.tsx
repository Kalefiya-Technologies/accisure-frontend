"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  AlertBanner,
  Button,
  EmptyState,
  PageHeader,
  PageLoader,
  StatusBadge,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { formatDisplayDate } from "@/app/lib/date-utils";
import {
  customerDisplayName,
  customerVehicleEditHref,
  customerVehicleTransferHref,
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
      <dt className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
        {label}
      </dt>
      <dd className="mt-1 wrap-anywhere text-sm text-slate-900">
        {value || "Not provided"}
      </dd>
    </div>
  );
}

function VehicleDetailContent() {
  const { id: vehicleId } = useParams<{ id: string }>();
  const router = useRouter();
  const { hasPermission } = useAuth();
  const { state, isHydrated } = useInsuranceOps();
  const vehicle = state.vehicles.find((entry) => entry.id === vehicleId);
  const owner = state.customers.find(
    (customer) => customer.id === vehicle?.customerId
  );
  const policies = state.policies.filter(
    (policy) => policy.vehicleId === vehicleId
  );
  const canEdit = hasPermission("vehicle:edit");
  const canTransfer =
    hasPermission("vehicle:edit") && hasPermission("vehicle:create");

  return (
    <RoleGuard requiredPermission="vehicle:view">
      <AppShell
        breadcrumbs={[
          { label: "Vehicles", href: "/vehicles" },
          { label: vehicleId },
        ]}
      >
        {!isHydrated ? (
          <PageLoader label="Loading vehicle..." />
        ) : !vehicle ? (
          <EmptyState
            title="404 — Vehicle not found"
            description={`No ownership record exists for ${vehicleId}.`}
            action={
              <Button
                variant="outline"
                onClick={() => router.push("/vehicles")}
              >
                Return to vehicles
              </Button>
            }
          />
        ) : (
          <div className="space-y-5">
            <PageHeader
              title={vehicle.registrationNumber}
              description={`${vehicleMakeModel(vehicle)} · Ownership ${vehicle.id}`}
              badge={
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={vehicle.verificationStatus} />
                  <StatusBadge status={vehicle.status} showDot />
                </div>
              }
              actions={
                <div className="flex flex-wrap gap-2">
                  {canEdit && (
                    <ActionButton
                      intent="edit"
                      onClick={() =>
                        router.push(
                          customerVehicleEditHref(
                            vehicle.customerId,
                            vehicle.id
                          )
                        )
                      }
                    />
                  )}
                  {canTransfer && vehicle.status === "Active" && (
                    <Button
                      variant="outline"
                      onClick={() =>
                        router.push(
                          customerVehicleTransferHref(
                            vehicle.customerId,
                            vehicle.id
                          )
                        )
                      }
                    >
                      Transfer
                    </Button>
                  )}
                </div>
              }
            />

            <AlertBanner
              type="info"
              title="Ownership record"
              message="This vehicle ID identifies the current or historical ownership record for a physical vehicle. Transfer creates a new ownership ID; coverage does not transfer."
            />

            <section className={`${panel} p-5`}>
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-lg font-semibold text-slate-900">
                  Vehicle details
                </h2>
              </div>
              <dl className="grid gap-x-6 gap-y-5 pt-5 sm:grid-cols-2 lg:grid-cols-3">
                <DetailField label="Vehicle ID" value={vehicle.id} />
                <DetailField
                  label="Registration number"
                  value={vehicle.registrationNumber}
                />
                <DetailField label="VIN" value={vehicle.vin} />
                <DetailField label="Make" value={vehicle.make} />
                <DetailField label="Model" value={vehicle.model} />
                <DetailField label="Year" value={String(vehicle.year)} />
                <DetailField label="Color" value={vehicle.color} />
                <DetailField label="Vehicle type" value={vehicle.vehicleType} />
                <DetailField
                  label="Ownership start"
                  value={formatDisplayDate(vehicle.ownershipStartDate)}
                />
                <DetailField
                  label="Ownership end"
                  value={
                    vehicle.ownershipEndDate
                      ? formatDisplayDate(vehicle.ownershipEndDate)
                      : undefined
                  }
                />
              </dl>
            </section>

            <section className={`${panel} p-5`}>
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-lg font-semibold text-slate-900">Owner</h2>
              </div>
              <dl className="grid gap-x-6 gap-y-5 pt-5 sm:grid-cols-2 lg:grid-cols-3">
                <DetailField
                  label="Customer"
                  value={customerDisplayName(owner)}
                />
                <DetailField label="Customer ID" value={vehicle.customerId} />
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-slate-600 uppercase">
                    Customer profile
                  </dt>
                  <dd className="mt-1 text-sm">
                    <Link
                      href={`/customers/${vehicle.customerId}`}
                      className="font-semibold text-blue-700 underline decoration-blue-300 underline-offset-2 hover:text-blue-900"
                    >
                      Open customer
                    </Link>
                  </dd>
                </div>
              </dl>
            </section>

            <section className={`${panel} p-5`}>
              <div className="border-b border-slate-200 pb-4">
                <h2 className="text-lg font-semibold text-slate-900">
                  Policies on this ownership
                </h2>
                <p className="text-sm text-slate-600">
                  {policies.length} linked{" "}
                  {policies.length === 1 ? "policy" : "policies"}.
                </p>
              </div>
              {policies.length === 0 ? (
                <p className="pt-5 text-sm text-slate-600">
                  No policies are linked to this ownership record.
                </p>
              ) : (
                <ul className="divide-y divide-slate-200 pt-2">
                  {policies.map((policy) => (
                    <li
                      key={policy.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {policy.policyNumber}
                        </p>
                        <p className="text-sm text-slate-600">
                          {policy.productType} ·{" "}
                          {formatDisplayDate(policy.startDate)} –{" "}
                          {formatDisplayDate(policy.endDate)}
                        </p>
                      </div>
                      <StatusBadge status={policy.status} showDot />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        )}
      </AppShell>
    </RoleGuard>
  );
}

export default function VehicleDetailPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading vehicle..." />}>
      <VehicleDetailContent />
    </Suspense>
  );
}
