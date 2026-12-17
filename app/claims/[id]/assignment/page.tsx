"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ClaimDetailShell } from "@/app/components/claims/ClaimDetailShell";
import { ClaimNoteActions } from "@/app/claims/_components/ClaimNoteActions";
import { SelectDropdown } from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { listClaimAssignees, type ClaimAssignee } from "@/app/lib/claims-api";
import { isOpenClaimStatus } from "@/app/lib/insurance-ops-core";
import { useStaffInsurerScope } from "@/app/lib/use-staff-insurer";

export default function ClaimAssignmentPage() {
  const { id } = useParams<{ id: string }>();
  const { currentUser, effectivePermissions, accounts } = useAuth();
  const insurerScope = useStaffInsurerScope();
  const { state, assignClaimOfficer, apiMode } = useInsuranceOps();
  const claim = state.claims.find((entry) => entry.id === id);
  const [serverAssignees, setServerAssignees] = useState<ClaimAssignee[] | null>(null);
  const localEligible = useMemo(
    () =>
      accounts.filter(
        (account) =>
          account.status === "Active" &&
          (!insurerScope || account.insurerId === insurerScope) &&
          (account.roles?.some((role) => ["Insurance Officer"].includes(role)) ||
            account.customPermissions?.includes("claim:evaluate") ||
            account.customPermissions?.includes("claim:approve"))
      ),
    [accounts, insurerScope]
  );
  useEffect(() => {
    if (!apiMode) return;
    void listClaimAssignees()
      .then(setServerAssignees)
      .catch(() => setServerAssignees([]));
  }, [apiMode]);
  const eligible = apiMode
    ? (serverAssignees ?? []).map((row) => ({
        id: row.id,
        firstName: row.name,
        lastName: "",
        label: `${row.name}${row.roles.length ? ` · ${row.roles.join(", ")}` : ""}`,
      }))
    : localEligible.map((account) => ({
        id: account.id,
        firstName: account.firstName,
        lastName: account.lastName,
        label: `${account.firstName} ${account.lastName} · ${account.id}`,
      }));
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
        ["Insurance Officer"].includes(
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
                ...eligible.map((row) => ({ value: row.id, label: row.label })),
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
                  officerId && !apiMode ? permissionsFor(officerId) : []
                ),
            },
          ]}
        />
      ) : null}
    </ClaimDetailShell>
  );
}
