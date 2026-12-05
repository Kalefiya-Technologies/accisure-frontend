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
import { useTodayDateOnly } from "@/app/lib/use-today-date-only";
import {
  emptyVehicleFormValues,
  VehicleForm,
  type VehicleFormPayload,
} from "@/app/vehicles/_components/VehicleForm";

function NewCustomerVehicleContent() {
  const { id: customerId } = useParams<{ id: string }>();
  const router = useRouter();
  const { currentUser, effectivePermissions, hasPermission } = useAuth();
  const { state, isHydrated, createVehicle } = useInsuranceOps();
  const { showToast } = useToast();
  const today = useTodayDateOnly();
  const customer = state.customers.find((entry) => entry.id === customerId);
  const cancelHref = `/customers/${customerId}/vehicles`;

  return (
    <RoleGuard requiredPermission="vehicle:create">
      <AppShell
        breadcrumbs={[
          { label: "Customers", href: "/customers" },
          { label: customerId, href: `/customers/${customerId}` },
          { label: "Vehicles", href: cancelHref },
          { label: "Register" },
        ]}
      >
        {!isHydrated ? (
          <PageLoader label="Loading customer..." />
        ) : !customer ? (
          <div className="space-y-4">
            <AlertBanner
              type="error"
              title="Customer not found"
              message={`No customer record exists for ${customerId}.`}
            />
            <Button
              variant="outline"
              onClick={() => router.push("/customers")}
            >
              Return to customers
            </Button>
          </div>
        ) : (
          <div className="space-y-5">
            <PageHeader
              title="Register Vehicle"
              description={`Create an ownership record for ${customer.firstName} ${customer.lastName}. VIN is optional. This does not create a policy.`}
            />

            <VehicleForm
              mode="create"
              customerId={customer.id}
              initialValues={emptyVehicleFormValues(today)}
              cancelHref={cancelHref}
              canVerify={hasPermission("vehicle:verify")}
              submit={(payload: VehicleFormPayload) => {
                if (!currentUser) {
                  return { ok: false, error: "No authenticated user." };
                }
                return createVehicle(
                  {
                    accountId: currentUser.id,
                    name: `${currentUser.firstName} ${currentUser.lastName}`,
                    permissions: effectivePermissions,
                  },
                  {
                    customerId: customer.id,
                    registrationNumber: payload.registrationNumber,
                    make: payload.make,
                    model: payload.model,
                    year: payload.year,
                    color: payload.color,
                    vin: payload.vin,
                    vehicleType: payload.vehicleType,
                    ownershipStartDate: payload.ownershipStartDate,
                  }
                );
              }}
              onSuccess={(vehicleId) => {
                showToast({
                  type: "success",
                  title: "Vehicle registered",
                  message: `Ownership record ${vehicleId} was created for ${customer.id}.`,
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

export default function NewCustomerVehiclePage() {
  return (
    <Suspense fallback={<PageLoader label="Loading vehicle form..." />}>
      <NewCustomerVehicleContent />
    </Suspense>
  );
}
