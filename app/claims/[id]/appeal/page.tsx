"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { ClaimDetailShell } from "@/app/components/claims/ClaimDetailShell";
import {
  AlertBanner,
  Button,
  TextArea,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { canAppealRejectedClaim } from "@/app/lib/insurance-ops-core";

export default function ClaimAppealPage() {
  const { id } = useParams<{ id: string }>();
  const { currentUser, effectivePermissions } = useAuth();
  const { state, appealRejectedClaim } = useInsuranceOps();
  const { showToast } = useToast();
  const claim = state.claims.find((entry) => entry.id === id);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const actor = currentUser
    ? {
        accountId: currentUser.id,
        name: `${currentUser.firstName} ${currentUser.lastName}`.trim(),
        permissions: effectivePermissions,
      }
    : null;
  const canAppeal =
    claim && actor ? canAppealRejectedClaim(state, claim, actor) : false;

  function handleSubmit() {
    setError(null);
    if (!actor || !claim) return;
    const result = appealRejectedClaim(actor, claim.id, note);
    if (!result.ok) {
      setError(result.error ?? "Unable to submit the appeal.");
      return;
    }
    showToast({
      type: "success",
      title: "Appeal submitted",
      message: "The claim returned to Under Review. This was the one allowed appeal.",
    });
    setNote("");
  }

  return (
    <ClaimDetailShell claimId={id}>
      <section className={`${panel} space-y-4 p-5`}>
        <h2 className="text-lg font-semibold text-midnight">
          Appeal a rejected claim
        </h2>
        <p className="text-sm text-navy/70">
          A customer may appeal a rejected claim once. Staff with review
          permission can also record that appeal.
        </p>
        {claim?.appealCount ? (
          <AlertBanner
            type="info"
            message="This claim has already used its one appeal."
          />
        ) : null}
        {error ? <AlertBanner type="error" message={error} /> : null}
        {!canAppeal ? (
          <AlertBanner
            type="info"
            message="Appeals are available only on a rejected claim that has not already been appealed."
          />
        ) : (
          <>
            <TextArea
              label="Appeal reason"
              required
              rows={5}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
            <Button variant="primary" onClick={handleSubmit}>
              Submit appeal
            </Button>
          </>
        )}
      </section>
    </ClaimDetailShell>
  );
}
