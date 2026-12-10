"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { useParams, useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  SelectDropdown,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import {
  EMPTY_WORKFLOW,
  addRecoveryPayment,
  changeAiAssessorDecision,
  changeFraudOutcome,
  changeGarageStatus,
  changeRecoveryStatus,
  changeSettlementStatus,
  readWorkflow,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import {
  outstandingRecovery,
  scopeWorkflowForInsurer,
} from "@/app/lib/staff-workflow-core";
import { useStaffInsurerScope } from "@/app/lib/use-staff-insurer";

export default function WorkflowDetailPage() {
  const { section, id } = useParams<{ section: string; id: string }>();
  const router = useRouter();
  const { currentUser } = useAuth();
  const insurerScope = useStaffInsurerScope();
  const { state: opsState } = useInsuranceOps();
  const { showToast } = useToast();
  const rawWorkflow = useSyncExternalStore(
    subscribeWorkflow,
    readWorkflow,
    () => EMPTY_WORKFLOW
  );
  const workflow = useMemo(
    () => scopeWorkflowForInsurer(rawWorkflow, opsState, insurerScope),
    [rawWorkflow, opsState, insurerScope]
  );
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");

  const garage = workflow.garages.find((entry) => entry.id === id);
  const settlement = workflow.settlements.find((entry) => entry.id === id);
  const recovery = workflow.recoveries.find((entry) => entry.id === id);
  const fraud = workflow.fraudCases.find((entry) => entry.id === id);
  const assessment = workflow.aiAssessments.find((entry) => entry.id === id);

  function done(result: { ok: boolean; error?: string }, message: string) {
    if (!result.ok) {
      setError(result.error ?? "Unable to save.");
      return;
    }
    showToast({ type: "success", title: "Updated", message });
  }

  return (
    <RoleGuard requiredPermission="dashboard:view">
      <AppShell
        breadcrumbs={[
          { label: section, href: `/operations/${section}` },
          { label: id },
        ]}
      >
        <div className={`${panel} max-w-2xl space-y-4 p-5`}>
          {error ? <AlertBanner type="error" message={error} /> : null}

          {section === "garages" && garage ? (
            <>
              <h1 className="text-xl font-semibold text-midnight">{garage.name}</h1>
              <p className="text-sm text-navy/70">
                {garage.city} · {garage.phone} · {garage.serviceCategories}
              </p>
              <p className="text-sm">Status: {garage.status}</p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() =>
                    done(changeGarageStatus(id, "Approved"), "Garage approved.")
                  }
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    done(
                      changeGarageStatus(id, "Deactivated"),
                      "Garage deactivated."
                    )
                  }
                >
                  Deactivate
                </Button>
              </div>
            </>
          ) : null}

          {section === "settlements" && settlement ? (
            <>
              <h1 className="text-xl font-semibold text-midnight">
                Settlement {settlement.id}
              </h1>
              <p className="text-sm text-navy/70">
                {settlement.kind} · {settlement.amount} · {settlement.status}
              </p>
              <p className="text-sm">{settlement.breakdown}</p>
              <p className="text-xs text-navy/60">
                Prepared by {settlement.preparedBy}. A different user must
                approve.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() =>
                    done(
                      changeSettlementStatus(id, "Submitted", currentUser?.id ?? ""),
                      "Submitted for approval."
                    )
                  }
                >
                  Submit
                </Button>
                <Button
                  size="sm"
                  onClick={() =>
                    done(
                      changeSettlementStatus(id, "Approved", currentUser?.id ?? ""),
                      "Settlement approved."
                    )
                  }
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    done(
                      changeSettlementStatus(id, "Returned", currentUser?.id ?? ""),
                      "Returned to maker."
                    )
                  }
                >
                  Return
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    done(
                      changeSettlementStatus(id, "Paid", currentUser?.id ?? ""),
                      "Marked paid."
                    )
                  }
                >
                  Mark paid
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    done(
                      changeSettlementStatus(id, "Reversed", currentUser?.id ?? ""),
                      "Reversal recorded."
                    )
                  }
                >
                  Reverse / refund
                </Button>
              </div>
            </>
          ) : null}

          {section === "recovery" && recovery ? (
            <>
              <h1 className="text-xl font-semibold text-midnight">
                Recovery {recovery.id}
              </h1>
              <p className="text-sm text-navy/70">{recovery.thirdParty}</p>
              <p className="text-sm">
                Outstanding {outstandingRecovery(recovery)} of{" "}
                {recovery.amountToRecover}
              </p>
              <TextInput
                label="Received payment"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
              <Button
                size="sm"
                onClick={() =>
                  done(addRecoveryPayment(id, Number(amount)), "Payment recorded.")
                }
              >
                Record payment
              </Button>
              <SelectDropdown
                label="Case status"
                value={recovery.status}
                options={[
                  "Open",
                  "Notice sent",
                  "Partial",
                  "Collected",
                  "Written off",
                  "Closed",
                ].map((value) => ({ value, label: value }))}
                onChange={(event) =>
                  done(
                    changeRecoveryStatus(
                      id,
                      event.target.value as typeof recovery.status
                    ),
                    "Recovery status updated."
                  )
                }
              />
            </>
          ) : null}

          {section === "investigations" && fraud ? (
            <>
              <h1 className="text-xl font-semibold text-midnight">
                Investigation {fraud.id}
              </h1>
              <p className="text-sm">{fraud.reasons}</p>
              <p className="text-xs text-navy/60">
                Flagged is not a fraud finding. Outcome: {fraud.outcome}
              </p>
              <TextArea
                label="Investigation notes"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                {(["Cleared", "Confirmed risk", "Escalated"] as const).map(
                  (outcome) => (
                    <Button
                      key={outcome}
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        done(
                          changeFraudOutcome(id, outcome, note),
                          `Outcome recorded: ${outcome}.`
                        )
                      }
                    >
                      {outcome}
                    </Button>
                  )
                )}
              </div>
            </>
          ) : null}

          {section === "assessments" && assessment ? (
            <>
              <h1 className="text-xl font-semibold text-midnight">
                AI assessment
              </h1>
              <p className="text-sm">Parts: {assessment.suggestedParts}</p>
              <p className="text-sm">
                {assessment.damageTypes} · {assessment.severity} · confidence{" "}
                {assessment.confidence}
              </p>
              <p className="text-sm text-navy/70">{assessment.explanation}</p>
              <TextArea
                label="Assessor notes"
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
              <div className="flex flex-wrap gap-2">
                {(["Accepted", "Edited", "Rejected"] as const).map((decision) => (
                  <Button
                    key={decision}
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      done(
                        changeAiAssessorDecision(id, decision, note),
                        `AI suggestion ${decision.toLowerCase()}.`
                      )
                    }
                  >
                    {decision}
                  </Button>
                ))}
              </div>
            </>
          ) : null}

          {!garage &&
          !settlement &&
          !recovery &&
          !fraud &&
          !assessment ? (
            <AlertBanner type="error" message="Record not found." />
          ) : null}

          <Button variant="outline" onClick={() => router.push(`/operations/${section}`)}>
            Back
          </Button>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
