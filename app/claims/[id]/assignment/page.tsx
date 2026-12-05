"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ClaimDetailShell } from "@/app/components/claims/ClaimDetailShell";
import { ClaimNoteActions } from "@/app/claims/_components/ClaimNoteActions";
import { SelectDropdown } from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { isOpenClaimStatus } from "@/app/lib/insurance-ops-core";

export default function ClaimAssignmentPage() {
  const { id } = useParams<{ id: string }>();
  const { currentUser, effectivePermissions, accounts } = useAuth();
  const { state, assignClaimOfficer } = useInsuranceOps();
  const claim = state.claims.find((entry) => entry.id === id);
  const eligible = useMemo(
    () =>
      accounts.filter(
        (account) =>
          account.status === "Active" &&
          (account.roles?.some((role) =>
            ["Insurance Officer", "Insurance Staff", "System Administrator"].includes(
              role
            )
          ) ||
            account.customPermissions?.includes("claim:evaluate") ||
            account.customPermissions?.includes("claim:approve"))
      ),
    [accounts]
  );
  const [officerId, setOfficerId] = useState(
    claim?.assignedOfficerAccountId ?? ""
  );

  function actor() {
    if (!currentUser) return null;
    return {
      accountId: currentUser.id,
      name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
      permissions: effectivePermissions,
    };
  }

  function permissionsFor(accountId: string) {
    const account = accounts.find((entry) => entry.id === accountId);
    if (!account) return [];
    if (
      account.roles?.some((role) =>
        ["Insurance Officer", "Insurance Staff", "System Administrator"].includes(
          role
        )
      )
    ) {
      return ["claim:evaluate", "claim:approve"];
    }
    return account.customPermissions ?? [];
  }

  return (
    <ClaimDetailShell claimId={id} requiredPermission="claim:assign">
      {claim ? (
        <ClaimNoteActions
          title="Assignment"
          description={`Current assignee: ${claim.assignedOfficerAccountId ?? "Unassigned"}`}
          readOnlyMessage={
            isOpenClaimStatus(claim.status)
              ? null
              : "This claim is closed to assignment."
          }
          extraFields={
            <SelectDropdown
              label="Officer"
              value={officerId}
              options={[
                { value: "", label: "Unassigned" },
                ...eligible.map((account) => ({
                  value: account.id,
                  label: `${account.firstName} ${account.lastName} · ${account.id}`,
                })),
              ]}
              onChange={(event) => setOfficerId(event.target.value)}
            />
          }
          actions={[
            {
              label: officerId ? "Save assignment" : "Clear assignment",
              run: (note: string) =>
                assignClaimOfficer(
                  actor()!,
                  claim.id,
                  officerId || undefined,
                  note,
                  claim.updatedAt,
                  officerId ? permissionsFor(officerId) : []
                ),
            },
          ]}
        />
      ) : null}
    </ClaimDetailShell>
  );
}
