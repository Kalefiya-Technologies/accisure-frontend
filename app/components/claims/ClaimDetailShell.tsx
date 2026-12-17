"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import { ClaimTabs } from "@/app/components/claims/ClaimTabs";
import {
  Button,
  EmptyState,
  PageHeader,
  PageLoader,
  StatusBadge,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import {
  canShowClaimWorkflowActions,
  claimHeaderDescription,
} from "@/app/claims/claim-detail-core";
import { canCallerViewClaim, seesOnlyReferredClaims } from "@/app/lib/insurance-ops-core";

export function ClaimDetailShell({
  claimId,
  requiredPermission = "claim:view",
  children,
}: {
  claimId: string;
  requiredPermission?:
    | "claim:view"
    | "claim:evaluate"
    | "claim:assign"
    | "claim:review"
    | "claim:approve"
    | "claim:edit";
  children: ReactNode;
}) {
  const router = useRouter();
  const { currentUser, effectivePermissions, hasPermission, accounts } =
    useAuth();
  const { state, isHydrated } = useInsuranceOps();
  const claim = state.claims.find((entry) => entry.id === claimId);
  const actor = currentUser
    ? {
        accountId: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
        permissions: effectivePermissions,
        insurerId: currentUser.insurerId,
        roles: currentUser.roles,
      }
    : null;
  const assignedOnly = seesOnlyReferredClaims(effectivePermissions);
  const visible = Boolean(claim && actor && canCallerViewClaim(state, claim, actor));
  const assignee = claim?.assignedOfficerAccountId
    ? accounts.find((account) => account.id === claim.assignedOfficerAccountId)
    : undefined;
  const assigneeLabel = claim?.assignedOfficerAccountId
    ? assignee
      ? `${assignee.firstName} ${assignee.lastName}`.trim()
      : claim.assignedOfficerAccountId
    : "Unassigned";
  const open = claim ? canShowClaimWorkflowActions(claim.status) : false;

  return (
    <RoleGuard requiredPermission={requiredPermission}>
      <AppShell
        breadcrumbs={[
          { label: assignedOnly ? "Assigned Claims" : "Claims", href: "/claims/list" },
          { label: visible && claim ? claim.referenceNumber : "Not found" },
        ]}
      >
        {!isHydrated ? (
          <PageLoader label="Loading claim..." />
        ) : !visible || !claim ? (
          <EmptyState
            title="404 — Claim not found"
            description="This claim is missing or you are not authorized to view it."
            action={
              <Button variant="outline" onClick={() => router.push("/claims/list")}>
                Return to claims
              </Button>
            }
          />
        ) : (
          <div className="space-y-5">
            <PageHeader
              title={claim.referenceNumber}
              description={`${claimHeaderDescription(claim)} · ${assigneeLabel}`}
              badge={<StatusBadge status={claim.status} showDot />}
              actions={
                open ? (
                  <div className="flex flex-wrap gap-2">
                    {hasPermission("claim:evaluate") && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          router.push(`/claims/${claim.id}/evaluation`)
                        }
                      >
                        Evaluation
                      </Button>
                    )}
                    {hasPermission("claim:assign") && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          router.push(`/claims/${claim.id}/assignment`)
                        }
                      >
                        Assignment
                      </Button>
                    )}
                    {hasPermission("claim:review") && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => router.push(`/claims/${claim.id}/review`)}
                      >
                        Review
                      </Button>
                    )}
                    {hasPermission("claim:approve") && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          router.push(`/claims/${claim.id}/decision`)
                        }
                      >
                        Decision
                      </Button>
                    )}
                  </div>
                ) : undefined
              }
            />
            <ClaimTabs
              claimId={claim.id}
              permissions={effectivePermissions}
            />
            {children}
          </div>
        )}
      </AppShell>
    </RoleGuard>
  );
}
