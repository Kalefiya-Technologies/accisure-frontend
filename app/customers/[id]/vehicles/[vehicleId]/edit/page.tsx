"use client";

import { Suspense } from "react";
import { useParams, useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  PageHeader,
  PageLoader,
  useToast,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import type { OpsActor, OpsActionResult } from "@/app/lib/insurance-ops-types";
import {
  VehicleForm,
  vehicleToFormValues,
  type VehicleFormPayload,
} from "@/app/vehicles/_components/VehicleForm";

function EditCustomerVehicleContent() {
  const { id: customerId, vehicleId } = useParams<{
    id: string;
    vehicleId: string;
  }>();
  const router = useRouter();
  const { currentUser, effectivePermissions, hasPermission } = useAuth();
  const {
    state,
    isHydrated,
    updateVehicle,
    setVehicleStatus,
    setVehicleVerificationStatus,
  } = useInsuranceOps();
  const { showToast } = useToast();
  const cancelHref = `/customers/${customerId}/vehicles`;
  const vehicle = state.vehicles.find(
    (entry) => entry.id === vehicleId && entry.customerId === customerId
  );
  const canVerify = hasPermission("vehicle:verify");

  function actor(): OpsActor | null {
    if (!currentUser) return null;
    return {
      accountId: currentUser.id,
      name: `${currentUser.firstName} ${currentUser.lastName}`,
      permissions: effectivePermissions,
    };
  }

  async function submitEdit(
    payload: VehicleFormPayload
  ): Promise<OpsActionResult> {
    const currentActor = actor();
    if (!currentActor || !vehicle) {
      return { ok: false, error: "No authenticated user." };
    }

    const updateResult = await updateVehicle(currentActor, vehicle.id, {
      registrationNumber: payload.registrationNumber,
      make: payload.make,
      model: payload.model,
      year: payload.year,
      color: payload.color,
      vin: payload.vin,
      vehicleType: payload.vehicleType,
      ownershipStartDate: payload.ownershipStartDate,
    });
    if (!updateResult.ok) return updateResult;

    if (payload.status !== vehicle.status) {
      const statusResult = await setVehicleStatus(
        currentActor,
        vehicle.id,
        payload.status
      );
      if (!statusResult.ok) return statusResult;
    }

    if (
      canVerify &&
      payload.verificationStatus !== vehicle.verificationStatus
    ) {
      const verificationResult = await setVehicleVerificationStatus(
        currentActor,
        vehicle.id,
        payload.verificationStatus
      );
      if (!verificationResult.ok) return verificationResult;
    }

    return { ok: true, id: vehicle.id };
  }

  return (
    <RoleGuard requiredPermission="vehicle:edit">
      <AppShell
        breadcrumbs={[
          { label: "Customers", href: "/customers" },
          { label: customerId, href: `/customers/${customerId}` },
          { label: "Vehicles", href: cancelHref },
          { label: vehicleId },
          { label: "Edit" },
        ]}
      >
        {!isHydrated ? (
          <PageLoader label="Loading vehicle..." />
        ) : !vehicle ? (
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
        ) : (
          <div className="space-y-5">
            <PageHeader
              title={`Edit ${vehicle.registrationNumber}`}
              description="Update ownership attributes and status. Coverage does not change from edits here."
            />

            <VehicleForm
              mode="edit"
              vehicleId={vehicle.id}
              customerId={vehicle.customerId}
              initialValues={vehicleToFormValues(vehicle)}
              cancelHref={cancelHref}
              canVerify={canVerify}
              submit={submitEdit}
              onSuccess={() => {
                showToast({
                  type: "success",
                  title: "Vehicle updated",
                  message: `Ownership record ${vehicle.id} was updated.`,
                });
                router.push(cancelHref);
              }}
            />
          </div>
        )}
      </AppShell>
    </RoleGuard>
  );
}

export default function EditCustomerVehiclePage() {
  return (
    <Suspense fallback={<PageLoader label="Loading vehicle form..." />}>
      <EditCustomerVehicleContent />
    </Suspense>
  );
}
