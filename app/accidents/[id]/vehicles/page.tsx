"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { AccidentDetailShell } from "@/app/accidents/_components/AccidentDetailShell";
import { EmptyState, StatusBadge } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { customerDisplayName } from "@/app/vehicles/vehicle-list-core";

export default function AccidentVehiclesPage() {
  const { id } = useParams<{ id: string }>();
  const { state } = useInsuranceOps();
  const accident = state.accidents.find((entry) => entry.id === id);
  const vehicles = accident?.involvedVehicles ?? [];

  return (
    <AccidentDetailShell accidentId={id}>
      {vehicles.length === 0 ? (
        <EmptyState
          title="No vehicles recorded"
          description="Add involved vehicles when editing this accident."
        />
      ) : (
        <ul className="space-y-3">
          {vehicles.map((vehicle, index) => {
            const registered = vehicle.vehicleId
              ? state.vehicles.find((entry) => entry.id === vehicle.vehicleId)
              : undefined;
            const owner = vehicle.ownerCustomerId
              ? state.customers.find(
                  (customer) => customer.id === vehicle.ownerCustomerId
                )
              : registered
                ? state.customers.find(
                    (customer) => customer.id === registered.customerId
                  )
                : undefined;
            return (
              <li key={`${vehicle.registrationNumber}-${index}`} className={`${panel} p-5`}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-sm font-semibold text-midnight">
                      {vehicle.registrationNumber}
                    </p>
                    <p className="mt-1 text-sm text-navy/70">
                      {vehicle.detailsWithheld
                        ? "Details withheld by the reporting insurer"
                        : registered
                          ? `${registered.make} ${registered.model}`
                          : "Unregistered plate on this accident"}
                    </p>
                    {owner ? (
                      <Link
                        href={`/customers/${owner.id}`}
                        className="mt-2 inline-block text-sm font-semibold text-primary hover:underline"
                      >
                        {customerDisplayName(owner)}
                      </Link>
                    ) : null}
                    {vehicle.policyId ? (
                      <Link
                        href={`/policies/${vehicle.policyId}`}
                        className="mt-1 block text-sm font-semibold text-primary hover:underline"
                      >
                        Policy {vehicle.policyNumber ?? vehicle.policyId}
                      </Link>
                    ) : null}
                  </div>
                  {registered ? (
                    <StatusBadge status={registered.verificationStatus} />
                  ) : null}
                </div>
                {vehicle.notes ? (
                  <p className="mt-3 text-sm text-navy">{vehicle.notes}</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </AccidentDetailShell>
  );
}
