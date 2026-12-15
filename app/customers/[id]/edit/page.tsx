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
import {
  CustomerForm,
  CustomerFormPayload,
  customerToFormValues,
} from "@/app/customers/_components/CustomerForm";

function EditCustomerContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const customerId = params.id;
  const { currentUser, effectivePermissions } = useAuth();
  const { state, isHydrated, updateCustomer, addCustomerDocument } =
    useInsuranceOps();
  const { showToast } = useToast();
  const customer = state.customers.find((entry) => entry.id === customerId);

  return (
    <RoleGuard requiredPermission="customer:edit">
      <AppShell
        breadcrumbs={[
          { label: "Customers", href: "/customers" },
          {
            label: customerId,
            href: `/customers/${customerId}`,
          },
          { label: "Edit" },
        ]}
      >
        {!isHydrated ? (
          <PageLoader label="Loading customer profile..." />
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
              title={`Edit ${customer.firstName} ${customer.lastName}`}
              description="Update customer profile information. Verification and account status are managed in their dedicated workflows."
            />

            <CustomerForm
              mode="edit"
              customerId={customer.id}
              initialValues={customerToFormValues(customer)}
              cancelHref={`/customers/${customer.id}`}
              submit={async (payload: CustomerFormPayload, review) => {
                if (!currentUser) {
                  return { ok: false, error: "No authenticated user." };
                }
                const { identificationScan, ...customerFields } = payload;
                const actor = {
                  accountId: currentUser.id,
                  name: `${currentUser.firstName} ${currentUser.lastName}`,
                  permissions: effectivePermissions,
                };
                const updated = await updateCustomer(
                  actor,
                  customer.id,
                  customerFields,
                  review
                );
                if (updated.ok && identificationScan) {
                  const uploaded = await addCustomerDocument(
                    actor,
                    customer.id,
                    identificationScan
                  );
                  if (!uploaded.ok) {
                    showToast({
                      type: "warning",
                      title: "ID scan not saved",
                      message: `${uploaded.error} Try adding the scan again.`,
                    });
                  }
                }
                return updated;
              }}
              onSuccess={() => {
                showToast({
                  type: "success",
                  title: "Customer updated",
                  message: `Customer ${customer.id} was updated.`,
                });
                router.push(`/customers/${customer.id}`);
              }}
            />
          </div>
        )}
      </AppShell>
    </RoleGuard>
  );
}

export default function EditCustomerPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading customer profile..." />}>
      <EditCustomerContent />
    </Suspense>
  );
}
