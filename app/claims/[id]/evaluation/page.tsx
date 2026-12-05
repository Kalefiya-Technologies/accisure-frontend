"use client";

import { useParams } from "next/navigation";
import { ClaimDetailShell } from "@/app/components/claims/ClaimDetailShell";
import { ClaimNoteActions } from "@/app/claims/_components/ClaimNoteActions";
import { AlertBanner } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { formatDisplayDate } from "@/app/lib/date-utils";

export default function ClaimEvaluationPage() {
  const { id } = useParams<{ id: string }>();
  const { currentUser, effectivePermissions } = useAuth();
  const { state, recordClaimEvaluation } = useInsuranceOps();
  const claim = state.claims.find((entry) => entry.id === id);
  const snapshot = claim?.coverageSnapshot;
  const covered =
    snapshot && claim
      ? claim.accidentDate >= snapshot.startDate &&
        claim.accidentDate <= snapshot.endDate
      : false;
  const postApproval =
    claim &&
    (claim.status === "Approved" ||
      claim.status === "Partially Approved" ||
      claim.status === "Settlement Pending");
  const terminal =
    claim &&
    (claim.status === "Rejected" ||
      claim.status === "Settled" ||
      claim.status === "Closed");

  function actor() {
    if (!currentUser) return null;
    return {
      accountId: currentUser.id,
      name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
      permissions: effectivePermissions,
    };
  }

  return (
    <ClaimDetailShell claimId={id} requiredPermission="claim:evaluate">
      {claim ? (
        <div className="space-y-4">
          <section className={`${panel} p-5`}>
            <h2 className="text-lg font-semibold text-midnight">Policy</h2>
            <p className="mt-2 text-sm text-navy/70">
              {snapshot?.policyNumber} · {snapshot?.productType} ·{" "}
              {covered ? "Covered on accident date" : "Outside snapshot term"}
            </p>
            <p className="text-sm text-navy/70">
              Accident date {formatDisplayDate(claim.accidentDate)}
            </p>
          </section>
          <AlertBanner
            type="info"
            title="Assessment and investigation"
            message="Linked assessment and investigation records appear when later modules store a claimId. A flag is not proof of fraud."
          />
          <ClaimNoteActions
            title="Evaluation"
            description="Request more work or mark the claim under review. Approval stays on Decision."
            readOnlyMessage={
              terminal
                ? "This claim is closed to evaluation."
                : postApproval
                  ? "Use Decision for approval outcomes on this claim."
                  : null
            }
            actions={[
              claim.status !== "Under Review"
                ? {
                    label: "Mark under review",
                    run: (note: string) =>
                      recordClaimEvaluation(
                        actor()!,
                        claim.id,
                        "evaluation_under_review",
                        note,
                        claim.updatedAt
                      ),
                  }
                : null,
              claim.status !== "Assessment Pending"
                ? {
                    label: "Request assessment",
                    run: (note: string) =>
                      recordClaimEvaluation(
                        actor()!,
                        claim.id,
                        "evaluation_assessment_requested",
                        note,
                        claim.updatedAt
                      ),
                  }
                : null,
              claim.status !== "Investigation Pending"
                ? {
                    label: "Refer for investigation",
                    run: (note: string) =>
                      recordClaimEvaluation(
                        actor()!,
                        claim.id,
                        "evaluation_investigation_referred",
                        note,
                        claim.updatedAt
                      ),
                  }
                : null,
              claim.status !== "Additional Information Required"
                ? {
                    label: "Request additional information",
                    run: (note: string) =>
                      recordClaimEvaluation(
                        actor()!,
                        claim.id,
                        "evaluation_information_requested",
                        note,
                        claim.updatedAt
                      ),
                  }
                : null,
            ].filter(Boolean) as {
              label: string;
              run: (note: string) => ReturnType<typeof recordClaimEvaluation>;
            }[]}
          />
        </div>
      ) : null}
    </ClaimDetailShell>
  );
}
