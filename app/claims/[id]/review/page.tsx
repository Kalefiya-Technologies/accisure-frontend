"use client";

import { useParams } from "next/navigation";
import { ClaimDetailShell } from "@/app/components/claims/ClaimDetailShell";
import { ClaimNoteActions } from "@/app/claims/_components/ClaimNoteActions";
import { StatusBadge } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";

export default function ClaimReviewPage() {
  const { id } = useParams<{ id: string }>();
  const { currentUser, effectivePermissions } = useAuth();
  const { state, recordClaimReview } = useInsuranceOps();
  const claim = state.claims.find((entry) => entry.id === id);
  const accident = state.accidents.find(
    (entry) => entry.id === claim?.accidentId
  );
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

  const checks = claim
    ? [
        {
          label: "Coverage snapshot",
          pass: Boolean(claim.coverageSnapshot),
        },
        { label: "Accident link", pass: Boolean(accident) },
        {
          label: "Assignee",
          pass: Boolean(claim.assignedOfficerAccountId),
        },
      ]
    : [];

  return (
    <ClaimDetailShell claimId={id} requiredPermission="claim:review">
      {claim ? (
        <div className="space-y-4">
          <section className={`${panel} p-5`}>
            <h2 className="text-lg font-semibold text-midnight">Readiness</h2>
            <ul className="mt-3 space-y-2">
              {checks.map((check) => (
                <li key={check.label} className="flex items-center gap-2">
                  <StatusBadge
                    status={check.pass ? "Pass" : "Missing"}
                    tone={check.pass ? "success" : "warning"}
                    showIcon={false}
                  />
                  <span className="text-sm text-midnight">{check.label}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-navy/70">
              Missing items do not block a review action. The note must
              acknowledge outstanding issues.
            </p>
          </section>
          <ClaimNoteActions
            title="Review"
            description="Accept the claim for a decision pathway or return it for more work."
            readOnlyMessage={
              terminal
                ? "This claim is closed to review."
                : postApproval
                  ? "Use Decision for approval outcomes on this claim."
                  : null
            }
            actions={[
              claim.status !== "Under Review" && !terminal && !postApproval
                ? {
                    label: "Accept for decision pathway",
                    run: (note: string) =>
                      recordClaimReview(
                        actor()!,
                        claim.id,
                        "review_accepted",
                        note,
                        claim.updatedAt
                      ),
                  }
                : null,
              claim.status !== "Additional Information Required"
                ? {
                    label: "Return for additional information",
                    run: (note: string) =>
                      recordClaimReview(
                        actor()!,
                        claim.id,
                        "review_information_requested",
                        note,
                        claim.updatedAt
                      ),
                  }
                : null,
              claim.status !== "Assessment Pending"
                ? {
                    label: "Return for assessment",
                    run: (note: string) =>
                      recordClaimReview(
                        actor()!,
                        claim.id,
                        "review_assessment_requested",
                        note,
                        claim.updatedAt
                      ),
                  }
                : null,
              claim.status !== "Investigation Pending"
                ? {
                    label: "Return for investigation",
                    run: (note: string) =>
                      recordClaimReview(
                        actor()!,
                        claim.id,
                        "review_investigation_referred",
                        note,
                        claim.updatedAt
                      ),
                  }
                : null,
            ].filter(Boolean) as {
              label: string;
              run: (note: string) => ReturnType<typeof recordClaimReview>;
            }[]}
          />
        </div>
      ) : null}
    </ClaimDetailShell>
  );
}
