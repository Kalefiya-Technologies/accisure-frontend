"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { PageHeader, PageLoader, useToast } from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { ClaimForm } from "@/app/claims/_components/ClaimForm";
import { useScopedOpsState } from "@/app/lib/use-staff-insurer";

function NewClaimPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const accidentId = searchParams.get("accidentId");
  const { currentUser, effectivePermissions } = useAuth();
  const { state: rawState, isHydrated, createClaim } = useInsuranceOps();
  const state = useScopedOpsState(rawState);
  const { showToast } = useToast();

  return (
    <RoleGuard requiredPermission="claim:create">
      <AppShell
        breadcrumbs={[
          { label: "Claims", href: "/claims/list" },
          { label: "Register" },
        ]}
      >
        <div className="space-y-5">
          <PageHeader
            title="Register Claim"
            description="Create a Submitted claim from a Reviewed accident, eligible policy, and insured vehicle. This does not approve coverage or payment."
          />
          {!isHydrated ? (
            <PageLoader label="Loading claim form..." />
          ) : (
            <ClaimForm
              state={state}
              initialAccidentId={accidentId}
              cancelHref="/claims/list"
              submit={async (payload) => {
                if (!currentUser) {
                  return { ok: false, error: "No authenticated user." };
                }
                return createClaim(
                  {
                    accountId: currentUser.id,
                    name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
                    permissions: effectivePermissions,
                    insurerId: currentUser.insurerId,
                    roles: currentUser.roles,
                  },
                  payload
                );
              }}
              onSuccess={(claimId) => {
                const claim = state.claims.find((entry) => entry.id === claimId);
                showToast({
                  type: "success",
                  title: "Claim registered",
                  message: claim
                    ? `${claim.referenceNumber} was created as Submitted.`
                    : "The claim was created as Submitted.",
                });
                router.push(`/claims/${claimId}`);
              }}
            />
          )}
        </div>
      </AppShell>
    </RoleGuard>
  );
}

export default function NewClaimPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading claim form..." />}>
      <NewClaimPageContent />
    </Suspense>
  );
}
