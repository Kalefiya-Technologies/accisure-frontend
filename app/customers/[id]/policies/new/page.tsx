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
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";
import {
  PolicyForm,
  emptyPolicyFormValues,
  type PolicyFormPayload,
} from "@/app/policies/_components/PolicyForm";
import {
  customerPoliciesHref,
  nextPolicyNumber,
} from "@/app/policies/policy-list-core";

function NewCustomerPolicyContent() {
  const { id: customerId } = useParams<{ id: string }>();
  const router = useRouter();
  const { currentUser, effectivePermissions } = useAuth();
  const { state: rawState, isHydrated, createPolicy } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const { showToast } = useToast();
  const customer = state.customers.find((entry) => entry.id === customerId);
  const cancelHref = customerPoliciesHref(customerId);
  const defaultCompanyId = state.insuranceCompanies[0]?.id ?? "";

  return (
    <RoleGuard requiredPermission="policy:create">
      <AppShell
        breadcrumbs={[
          { label: "Customers", href: "/customers" },
          { label: customerId, href: `/customers/${customerId}` },
          { label: "Policies", href: cancelHref },
          { label: "Create" },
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
              title="Create Policy"
              description={`Draft a policy for ${customer.firstName} ${customer.lastName}. No premium invoices are created until activation.`}
            />

            <PolicyForm
              mode="create"
              customerId={customer.id}
              state={state}
              insuranceCompanies={state.insuranceCompanies}
              initialValues={emptyPolicyFormValues({
                insuranceCompanyId: defaultCompanyId,
              })}
              cancelHref={cancelHref}
              submit={(payload: PolicyFormPayload) => {
                if (!currentUser) {
                  return { ok: false, error: "No authenticated user." };
                }
                return createPolicy(
                  {
                    accountId: currentUser.id,
                    name: `${currentUser.firstName} ${currentUser.lastName}`,
                    permissions: effectivePermissions,
                  },
                  {
                    policyNumber: nextPolicyNumber(),
                    customerId: customer.id,
                    vehicleId: payload.vehicleId,
                    insuranceCompanyId: payload.insuranceCompanyId,
                    productType: payload.productType,
                    coverageDetails: payload.coverageDetails,
                    sumInsured: payload.sumInsured,
                    deductible: payload.deductible,
                    startDate: payload.startDate,
                    endDate: payload.endDate,
                  }
                );
              }}
              onSuccess={(policyId) => {
                showToast({
                  type: "success",
                  title: "Policy created",
                  message: `Draft policy ${policyId} was created for ${customer.id}.`,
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

export default function NewCustomerPolicyPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading policy form..." />}>
      <NewCustomerPolicyContent />
    </Suspense>
  );
}
