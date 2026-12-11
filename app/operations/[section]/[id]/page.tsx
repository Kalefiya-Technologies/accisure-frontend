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
  assignInvestigation,
  changeAiAssessorDecision,
  changeFraudOutcome,
  changeGarageStatus,
  changeInvestigationStatus,
  changeRecoveryStatus,
  changeSettlementStatus,
  readWorkflow,
  submitInvestigationReport,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";
import type { InvestigationStatus } from "@/app/lib/staff-workflow-core";
import {
  outstandingRecovery,
  scopeWorkflowForInsurer,
} from "@/app/lib/staff-workflow-core";
import { useStaffInsurerScope } from "@/app/lib/use-staff-insurer";

export default function WorkflowDetailPage() {
  const { section, id } = useParams<{ section: string; id: string }>();
  const router = useRouter();
  const { accounts, currentUser, hasPermission } = useAuth();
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
  const [findings, setFindings] = useState("");
  const [amount, setAmount] = useState("");
  const [investigatorId, setInvestigatorId] = useState("");

  const garage = workflow.garages.find((entry) => entry.id === id);
  const settlement = workflow.settlements.find((entry) => entry.id === id);
  const recovery = workflow.recoveries.find((entry) => entry.id === id);
  const fraud = workflow.fraudCases.find((entry) => entry.id === id);
  const assessment = workflow.aiAssessments.find((entry) => entry.id === id);
  const linkedClaim = fraud
    ? opsState.claims.find(
        (claim) =>
          claim.id === fraud.claimId || claim.referenceNumber === fraud.claimId
      )
    : undefined;
  const canAssignInvestigation = hasPermission("claim:assign");
  const isClaimsFraudInvestigator = (
    currentUser?.roles ?? []
  ).includes("Claims Fraud Investigator");
  const investigatorOptions = useMemo(
    () => [
      { value: "", label: "Select investigator" },
      ...accounts
        .filter((account) =>
          (account.roles ?? [account.role]).includes("Claims Fraud Investigator")
        )
        .filter((account) => account.id !== currentUser?.id)
        .map((account) => ({
          value: account.id,
          label: `${account.firstName} ${account.lastName}`,
        })),
    ],
    [accounts, currentUser?.id]
  );
  const assignedInvestigator = accounts.find(
    (account) => account.id === fraud?.assignedInvestigatorId
  );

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
              <p className="text-sm text-navy/70">
                Status: {fraud.investigationStatus || "Flagged"} · Outcome:{" "}
                {fraud.outcome}
              </p>
              <AlertBanner
                type="info"
                title="Flagged is not fraud"
                message="AI risk indicators and flags support investigation only. Authorized insurance officers make the claim decision after the report is submitted."
              />
              <div className="space-y-2 text-sm">
                <p>
                  <span className="font-semibold text-navy">Claim: </span>
                  {linkedClaim
                    ? `${linkedClaim.referenceNumber} · ${linkedClaim.status}`
                    : fraud.claimId}
                </p>
                {linkedClaim ? (
                  <p className="text-navy/70">{linkedClaim.description}</p>
                ) : null}
                <p>
                  <span className="font-semibold text-navy">Flag reasons: </span>
                  {fraud.reasons}
                </p>
                <p>
                  <span className="font-semibold text-navy">
                    AI risk indicators:{" "}
                  </span>
                  {fraud.riskIndicators ||
                    "None recorded. Indicators support review and do not declare fraud."}
                </p>
                <p>
                  <span className="font-semibold text-navy">
                    Assigned investigator:{" "}
                  </span>
                  {assignedInvestigator
                    ? `${assignedInvestigator.firstName} ${assignedInvestigator.lastName}`
                    : "Unassigned — Claims Officer must assign"}
                </p>
                {fraud.findings ? (
                  <p>
                    <span className="font-semibold text-navy">Findings: </span>
                    {fraud.findings}
                  </p>
                ) : null}
              </div>

              {canAssignInvestigation && !isClaimsFraudInvestigator ? (
                <div className="space-y-2">
                  <SelectDropdown
                    label="Assign Claims Fraud Investigator"
                    value={investigatorId || fraud.assignedInvestigatorId}
                    options={investigatorOptions}
                    onChange={(event) => setInvestigatorId(event.target.value)}
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      if (!currentUser) return;
                      done(
                        assignInvestigation(
                          id,
                          currentUser.id,
                          investigatorId || fraud.assignedInvestigatorId
                        ),
                        "Investigation assigned."
                      );
                    }}
                  >
                    Save assignment
                  </Button>
                </div>
              ) : null}

              {isClaimsFraudInvestigator || hasPermission("investigation:manage") ? (
                <>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        "Under Investigation",
                        "Awaiting Evidence",
                        "Report Submitted",
                        "Closed",
                      ] as InvestigationStatus[]
                    ).map((status) => (
                      <Button
                        key={status}
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          done(
                            changeInvestigationStatus(id, status, note),
                            `Status updated: ${status}.`
                          )
                        }
                      >
                        {status}
                      </Button>
                    ))}
                  </div>
                  <TextArea
                    label="Investigator notes"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                  />
                  <TextArea
                    label="Investigation findings"
                    value={findings || fraud.findings}
                    onChange={(event) => setFindings(event.target.value)}
                    helperText="Submit findings with supporting notes. Claim decision remains with the authorized officer."
                  />
                  <Button
                    size="sm"
                    onClick={() =>
                      done(
                        submitInvestigationReport(id, {
                          findings: findings || fraud.findings,
                          notes: note,
                        }),
                        "Investigation report submitted."
                      )
                    }
                  >
                    Submit investigation report
                  </Button>
                </>
              ) : null}

              {canAssignInvestigation ? (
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
                            `Officer decision recorded: ${outcome}.`
                          )
                        }
                      >
                        Close as {outcome}
                      </Button>
                    )
                  )}
                </div>
              ) : null}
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
                label="Surveyor notes"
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
