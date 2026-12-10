"use client";

import { Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import { CarFront } from "lucide-react";
import { CustomerDetailShell } from "@/app/components/customers/CustomerDetailShell";
import {
  ActionButton,
  Button,
  DataTable,
  DataTableColumn,
  EmptyState,
  PageLoader,
  StatusBadge,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";
import {
  customerVehicleEditHref,
  customerVehicleTransferHref,
  listCustomerVehicles,
  vehicleDetailHref,
  vehicleMakeModel,
  type VehicleListRow,
} from "@/app/vehicles/vehicle-list-core";

const TABLET_HIDE = "hidden lg:table-cell";

export function CustomerVehiclesContent() {
  const { id: customerId } = useParams<{ id: string }>();
  const router = useRouter();
  const { hasPermission } = useAuth();
  const { state: rawState } = useInsuranceOps();
  const state = useScopedOpsState(rawState);

  const canView = hasPermission("vehicle:view");
  const canCreate = hasPermission("vehicle:create");
  const canEdit = hasPermission("vehicle:edit");
  const canTransfer =
    hasPermission("vehicle:edit") && hasPermission("vehicle:create");

  const rows = listCustomerVehicles(state, customerId);

  const columns: DataTableColumn<VehicleListRow>[] = [
    {
      key: "id",
      header: "Vehicle ID",
      render: ({ vehicle }) => (
        <span className="font-mono text-xs font-semibold text-midnight">
          {vehicle.id}
        </span>
      ),
    },
    {
      key: "registration",
      header: "Registration",
      render: ({ vehicle }) => (
        <span className="font-mono text-xs font-semibold text-midnight">
          {vehicle.registrationNumber}
        </span>
      ),
    },
    {
      key: "makeModel",
      header: "Make / Model",
      className: TABLET_HIDE,
      render: ({ vehicle }) => (
        <span className="text-sm text-navy">{vehicleMakeModel(vehicle)}</span>
      ),
    },
    {
      key: "year",
      header: "Year",
      className: TABLET_HIDE,
      render: ({ vehicle }) => (
        <span className="font-mono text-xs text-navy">{vehicle.year}</span>
      ),
    },
    {
      key: "verification",
      header: "Verification",
      className: TABLET_HIDE,
      render: ({ vehicle }) => (
        <StatusBadge status={vehicle.verificationStatus} />
      ),
    },
    {
      key: "status",
      header: "Status",
      className: TABLET_HIDE,
      render: ({ vehicle }) => (
        <StatusBadge status={vehicle.status} showDot />
      ),
    },
    {
      key: "policies",
      header: "Policies",
      align: "right",
      className: TABLET_HIDE,
      render: ({ policyCount }) => (
        <span className="font-mono text-xs text-navy">{policyCount}</span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: ({ vehicle }) => (
        <div
          className="flex items-center justify-end gap-1"
          onClick={(event) => event.stopPropagation()}
        >
          {canView && (
            <ActionButton
              intent="view"
              size="xs"
              onClick={() => router.push(vehicleDetailHref(vehicle.id))}
            />
          )}
          {canEdit && (
            <ActionButton
              intent="edit"
              size="xs"
              onClick={() =>
                router.push(customerVehicleEditHref(customerId, vehicle.id))
              }
            />
          )}
          {canTransfer && vehicle.status === "Active" && (
            <ActionButton
              intent="submit"
              size="xs"
              onClick={() =>
                router.push(
                  customerVehicleTransferHref(customerId, vehicle.id)
                )
              }
            >
              Transfer
            </ActionButton>
          )}
        </div>
      ),
    },
  ];

  return (
    <CustomerDetailShell customerId={customerId}>
      <section aria-labelledby="vehicles-heading" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2
              id="vehicles-heading"
              className="text-base font-semibold text-midnight"
            >
              Vehicles
            </h2>
            <p className="text-sm text-navy/65">
              Ownership records linked to this customer. Transfer ends the
              current ownership and creates a new record for the destination
              customer.
            </p>
          </div>
          {canCreate && (
            <Button
              variant="primary"
              leftIcon={<CarFront className="h-4 w-4" />}
              onClick={() =>
                router.push(`/customers/${customerId}/vehicles/new`)
              }
            >
              Register Vehicle
            </Button>
          )}
        </div>

        {!canView ? (
          <EmptyState
            title="Vehicle access required"
            description="You need vehicle view permission to review ownership records for this customer."
          />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<CarFront className="h-6 w-6" />}
            title="No vehicles registered"
            description="Register a vehicle ownership record for this customer. Creating a vehicle does not create a policy."
            action={
              canCreate ? (
                <Button
                  variant="primary"
                  leftIcon={<CarFront className="h-4 w-4" />}
                  onClick={() =>
                    router.push(`/customers/${customerId}/vehicles/new`)
                  }
                >
                  Register Vehicle
                </Button>
              ) : undefined
            }
          />
        ) : (
          <DataTable
            data={rows}
            columns={columns}
            keyExtractor={({ vehicle }) => vehicle.id}
            onRowClick={
              canView
                ? ({ vehicle }) => router.push(vehicleDetailHref(vehicle.id))
                : undefined
            }
            emptyTitle="No vehicles registered"
            emptyDescription="Register a vehicle ownership record for this customer."
          />
        )}
      </section>
    </CustomerDetailShell>
  );
}

export default function CustomerVehiclesPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading customer vehicles..." />}>
      <CustomerVehiclesContent />
    </Suspense>
  );
}
