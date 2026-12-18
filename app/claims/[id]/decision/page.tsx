"use client";

import { Suspense, useState } from "react";
import { useParams } from "next/navigation";
import { ClaimDetailShell } from "@/app/components/claims/ClaimDetailShell";
import { ClaimNoteActions } from "@/app/claims/_components/ClaimNoteActions";
import {
  AlertBanner,
  PageLoader,
  SelectDropdown,
  TextInput,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { CLAIM_REJECT_REASONS } from "@/app/lib/insurance-ops-core";

export function ClaimDecisionPageContent() {
  const { id } = useParams<{ id: string }>();
  const { currentUser, effectivePermissions } = useAuth();
  const { state, recordClaimDecision } = useInsuranceOps();
  const claim = state.claims.find((entry) => entry.id === id);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  const preDecision = [
    "Draft",
    "Submitted",
    "Under Review",
    "Assigned",
    "Assessment Pending",
    "Investigation Pending",
    "Additional Information Required",
  ];

  function actor() {
    if (!currentUser) return null;
    return {
      accountId: currentUser.id,
      name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
      permissions: effectivePermissions,
    };
  }

  const amountValue = amount.trim() ? Number(amount) : undefined;
  const decisionCurrency = claim?.coverageSnapshot.currency ?? claim?.currency;
  const snapshotCurrency = decisionCurrency ?? "ETB";
  const maxApproved = Math.max(
    0,
    (claim?.coverageSnapshot.sumInsured ?? 0) - (claim?.coverageSnapshot.deductible ?? 0)
  );

  if (!claim) {
    return <ClaimDetailShell claimId={id} requiredPermission="claim:approve">{null}</ClaimDetailShell>;
  }

  const closed = claim.status === "Closed";
  const settled = claim.status === "Settled";

  const actions = [];
  if (preDecision.includes(claim.status)) {
    actions.push(
      {
        label: "Approve",
        run: (note: string) =>
          recordClaimDecision(actor()!, claim.id, {
            action: "decision_approved",
            note,
            expectedUpdatedAt: claim.updatedAt,
            approvedAmount: amountValue,
            currency: decisionCurrency,
          }),
      },
      {
        label: "Partially approve",
        run: (note: string) =>
          recordClaimDecision(actor()!, claim.id, {
            action: "decision_partially_approved",
            note,
            expectedUpdatedAt: claim.updatedAt,
            approvedAmount: amountValue,
            currency: decisionCurrency,
          }),
      },
      {
        label: "Reject",
        run: (note: string) =>
          recordClaimDecision(actor()!, claim.id, {
            action: "decision_rejected",
            note,
            expectedUpdatedAt: claim.updatedAt,
            reasonCode: reason,
          }),
      }
    );
  }
  if (claim.status === "Approved" || claim.status === "Partially Approved") {
    actions.push(
      {
        label: "Mark settlement pending",
        run: (note: string) =>
          recordClaimDecision(actor()!, claim.id, {
            action: "decision_settlement_pending",
            note,
            expectedUpdatedAt: claim.updatedAt,
          }),
      },
      {
        label: "Close claim",
        run: (note: string) =>
          recordClaimDecision(actor()!, claim.id, {
            action: "decision_closed",
            note,
            expectedUpdatedAt: claim.updatedAt,
          }),
      }
    );
  }
  if (claim.status === "Rejected" || claim.status === "Settlement Pending") {
    actions.push({
      label: "Close claim",
      run: (note: string) =>
        recordClaimDecision(actor()!, claim.id, {
          action: "decision_closed",
          note,
          expectedUpdatedAt: claim.updatedAt,
        }),
    });
  }

  return (
    <ClaimDetailShell claimId={id} requiredPermission="claim:approve">
      <div className="space-y-4">
        {claim.status === "Settlement Pending" && (
          <AlertBanner
            type="info"
            title="Ready for settlement"
            message="This claim is ready for the settlement workflow. No settlement record has been created yet."
          />
        )}
        <ClaimNoteActions
          title="Decision"
          description="Approval is not payment. Settlement Pending is not Settled."
          readOnlyMessage={
            closed
              ? "This claim is closed."
              : settled
                ? "Settlement completion is managed in Settlement Management."
                : null
          }
          extraFields={
            preDecision.includes(claim.status) ? (
              <div className="grid gap-4 md:grid-cols-3">
                <TextInput
                  label="Approved amount"
                  inputMode="decimal"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  helperText={`At most ${maxApproved.toFixed(2)} ${snapshotCurrency} (sum insured minus deductible).`}
                />
                <TextInput
                  label="Currency"
                  value={snapshotCurrency}
                  readOnly
                  disabled
                />
                <SelectDropdown
                  label="Rejection reason"
                  value={reason}
                  options={[
                    { value: "", label: "Select reason" },
                    ...CLAIM_REJECT_REASONS.map((value) => ({
                      value,
                      label: value,
                    })),
                  ]}
                  onChange={(event) => setReason(event.target.value)}
                  helperText={
                    reason === "Fraud concern after investigation"
                      ? "Allowed only when this claim has already been referred to investigation."
                      : undefined
                  }
                />
              </div>
            ) : null
          }
          actions={actions}
        />
      </div>
    </ClaimDetailShell>
  );
}

export default function ClaimDecisionPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading claim decision..." />}>
      <ClaimDecisionPageContent />
    </Suspense>
  );
}
