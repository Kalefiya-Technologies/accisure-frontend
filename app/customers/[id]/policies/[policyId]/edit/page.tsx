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
  policyToFormValues,
  type PolicyFormPayload,
} from "@/app/policies/_components/PolicyForm";
import {
  canEditPolicyStatus,
  customerPoliciesHref,
} from "@/app/policies/policy-list-core";

function EditCustomerPolicyContent() {
  const { id: customerId, policyId } = useParams<{
    id: string;
    policyId: string;
  }>();
  const router = useRouter();
  const { currentUser, effectivePermissions } = useAuth();
  const { state: rawState, isHydrated, updatePolicy } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const { showToast } = useToast();
  const cancelHref = customerPoliciesHref(customerId);
  const policy = state.policies.find(
    (entry) => entry.id === policyId && entry.customerId === customerId
  );

  return (
    <RoleGuard requiredPermission="policy:edit">
      <AppShell
        breadcrumbs={[
          { label: "Customers", href: "/customers" },
          { label: customerId, href: `/customers/${customerId}` },
          { label: "Policies", href: cancelHref },
          { label: policyId },
          { label: "Edit" },
        ]}
      >
        {!isHydrated ? (
          <PageLoader label="Loading policy..." />
        ) : !policy ? (
          <div className="space-y-4">
            <AlertBanner
              type="error"
              title="Policy not found"
              message={`No policy ${policyId} exists for customer ${customerId}.`}
            />
            <Button variant="outline" onClick={() => router.push(cancelHref)}>
              Return to policies
            </Button>
          </div>
        ) : !canEditPolicyStatus(policy.status) ? (
          <div className="space-y-4">
            <AlertBanner
              type="warning"
              title="Policy is not editable"
              message={`Only Draft or Pending policies can be edited. This policy is ${policy.status}.`}
            />
            <Button variant="outline" onClick={() => router.push(cancelHref)}>
              Return to policies
            </Button>
          </div>
        ) : (
          <div className="space-y-5">
            <PageHeader
              title={`Edit ${policy.policyNumber}`}
              description="Update draft or pending policy fields. Vehicle ownership and policy number stay fixed."
            />

            <PolicyForm
              mode="edit"
              customerId={policy.customerId}
              policyId={policy.id}
              policyNumber={policy.policyNumber}
              state={state}
              insuranceCompanies={state.insuranceCompanies}
              initialValues={policyToFormValues(policy)}
              cancelHref={cancelHref}
              submit={(payload: PolicyFormPayload) => {
                if (!currentUser) {
                  return { ok: false, error: "No authenticated user." };
                }
                return updatePolicy(
                  {
                    accountId: currentUser.id,
                    name: `${currentUser.firstName} ${currentUser.lastName}`,
                    permissions: effectivePermissions,
                  },
                  policy.id,
                  {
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
              onSuccess={() => {
                showToast({
                  type: "success",
                  title: "Policy updated",
                  message: `Policy ${policy.policyNumber} was updated.`,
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

export default function EditCustomerPolicyPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading policy form..." />}>
      <EditCustomerPolicyContent />
    </Suspense>
  );
}
