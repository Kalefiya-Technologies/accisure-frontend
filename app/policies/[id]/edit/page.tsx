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
  policyDetailHref,
} from "@/app/policies/policy-list-core";

function EditPolicyContent() {
  const { id: policyId } = useParams<{ id: string }>();
  const router = useRouter();
  const { currentUser, effectivePermissions } = useAuth();
  const { state: rawState, isHydrated, updatePolicy } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const { showToast } = useToast();
  const policy = state.policies.find((entry) => entry.id === policyId);
  const cancelHref = policy ? policyDetailHref(policy.id) : "/policies";

  return (
    <RoleGuard requiredPermission="policy:edit">
      <AppShell
        breadcrumbs={[
          { label: "Policies", href: "/policies" },
          { label: policyId, href: cancelHref },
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
              message={`No policy record exists for ${policyId}.`}
            />
            <Button
              variant="outline"
              onClick={() => router.push("/policies")}
            >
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
            <Button
              variant="outline"
              onClick={() => router.push(policyDetailHref(policy.id))}
            >
              Return to policy
            </Button>
          </div>
        ) : (
          <div className="space-y-5">
            <PageHeader
              title={`Edit ${policy.policyNumber}`}
              description="Update draft or pending policy fields. Activation and cancellation happen on the policy detail page."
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
                router.push(policyDetailHref(policy.id));
              }}
            />
          </div>
        )}
      </AppShell>
    </RoleGuard>
  );
}

export default function EditPolicyPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading policy form..." />}>
      <EditPolicyContent />
    </Suspense>
  );
}
