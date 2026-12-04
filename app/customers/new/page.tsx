"use client";

import { useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { PageHeader, useToast } from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import {
  CustomerForm,
  CustomerFormPayload,
} from "@/app/customers/_components/CustomerForm";

export default function NewCustomerPage() {
  const router = useRouter();
  const { currentUser, effectivePermissions } = useAuth();
  const { createCustomer } = useInsuranceOps();
  const { showToast } = useToast();

  return (
    <RoleGuard requiredPermission="customer:create">
      <AppShell
        breadcrumbs={[
          { label: "Customers", href: "/customers" },
          { label: "Register" },
        ]}
      >
        <div className="space-y-5">
          <PageHeader
            title="Register Customer"
            description="Create the customer profile only. Vehicles, policies, and portal access are handled separately."
          />

          <CustomerForm
            mode="create"
            cancelHref="/customers"
            submit={(payload: CustomerFormPayload, review) => {
              if (!currentUser) {
                return { ok: false, error: "No authenticated user." };
              }
              return createCustomer(
                {
                  accountId: currentUser.id,
                  name: `${currentUser.firstName} ${currentUser.lastName}`,
                  permissions: effectivePermissions,
                },
                payload,
                review
              );
            }}
            onSuccess={(customerId) => {
              showToast({
                type: "success",
                title: "Customer registered",
                message: `Customer ${customerId} was created without vehicle, policy, or portal changes.`,
              });
              router.push(`/customers/${customerId}`);
            }}
          />
        </div>
      </AppShell>
    </RoleGuard>
  );
}
