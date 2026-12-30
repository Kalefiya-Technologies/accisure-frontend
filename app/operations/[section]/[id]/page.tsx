"use client";

import { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useParams, useRouter } from "next/navigation";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  PageLoader,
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
  approvePremiumRuleForActivation,
  authorizePayment,
  changeAiAssessorDecision,
  changeFraudOutcome,
  changeGarageStatus,
  changeInvestigationStatus,
  changeRecoveryStatus,
  changeSettlementStatus,
  preparePayment,
  processPayment,
  readWorkflow,
  retryFailedPayment,
  returnPremiumRuleToDraft,
  submitInvestigationReport,
  submitPremiumRuleForApproval,
  subscribeWorkflow,
  syncAssessmentsFromServer,
  syncGaragesFromServer,
  syncInvestigationsFromServer,
  syncPremiumRulesFromServer,
  syncRecoveriesFromServer,
  syncSettlementsFromServer,
  verifyGarageRecord,
} from "@/app/lib/staff-workflow-store";
import type { InvestigationStatus } from "@/app/lib/staff-workflow-core";
import {
  canApprovePremiumRule,
  outstandingRecovery,
  scopeWorkflowForInsurer,
} from "@/app/lib/staff-workflow-core";
import { listEligibleInvestigators, type FraudCaseView } from "@/app/lib/investigations-api";
import { downloadRecoveryDemandPdf } from "@/app/lib/recovery-api";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import { useCompanyApiSession } from "@/app/lib/use-company-api-session";
import { useStaffInsurerScope } from "@/app/lib/use-staff-insurer";

function WorkflowDetailPageContent() {
  const { section, id } = useParams<{ section: string; id: string }>();
  const router = useRouter();
  const { accounts, currentUser, hasPermission } = useAuth();
  const nestOn = useCompanyApiSession();
  const insurerScope = useStaffInsurerScope();
  const { state: opsState, apiMode } = useInsuranceOps();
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
  const [paymentReference, setPaymentReference] = useState("");
  const [investigatorId, setInvestigatorId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [remoteInvestigators, setRemoteInvestigators] = useState<
    Array<{ id: string; name: string }>
  >([]);

  const garage = workflow.garages.find((entry) => entry.id === id);
  const settlement = workflow.settlements.find((entry) => entry.id === id);
  const recovery = workflow.recoveries.find((entry) => entry.id === id);
  const fraud = workflow.fraudCases.find((entry) => entry.id === id);
  const assessment = workflow.aiAssessments.find((entry) => entry.id === id);
  const premiumRule = workflow.premiumRules.find((entry) => entry.id === id);
  const canApproveRule =
    premiumRule && currentUser
      ? canApprovePremiumRule(currentUser.roles ?? [], currentUser.id, premiumRule)
      : false;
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
      ...(nestOn
        ? remoteInvestigators.map((row) => ({ value: row.id, label: row.name }))
        : accounts
            .filter((account) =>
              (account.roles ?? [account.role]).includes(
                "Claims Fraud Investigator"
              )
            )
            .filter((account) => account.id !== currentUser?.id)
            .map((account) => ({
              value: account.id,
              label: `${account.firstName} ${account.lastName}`,
            }))),
    ],
    [accounts, currentUser?.id, nestOn, remoteInvestigators]
  );
  const assignedInvestigator = accounts.find(
    (account) => account.id === fraud?.assignedInvestigatorId
  );

  useEffect(() => {
    if (!apiMode) return;
    if (section === "premium-rules") {
      void syncPremiumRulesFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
    }
    if (section === "settlements" || section === "finance") {
      void syncSettlementsFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
    }
    if (section === "recovery") {
      void syncRecoveriesFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
    }
    if (section === "assessments") {
      void syncAssessmentsFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
    }
    if (section === "garages") {
      void syncGaragesFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
    }
    if (section === "investigations") {
      void syncInvestigationsFromServer().then((synced) => {
        if (!synced.ok) setError(synced.error);
      });
      if (canAssignInvestigation) {
        void listEligibleInvestigators()
          .then((rows) => setRemoteInvestigators(rows))
          .catch(() => setRemoteInvestigators([]));
      }
    }
  }, [apiMode, section]);

  async function done(
    pending:
      | { ok: boolean; error?: string }
      | Promise<{ ok: boolean; error?: string }>,
    message: string
  ) {
    const result = await pending;
    if (!result.ok) {
      setError(result.error ?? "Unable to save.");
      return false;
    }
    setError(null);
    showToast({ type: "success", title: "Updated", message });
    return true;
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
              {apiMode ? (
                <div className="space-y-2 border-t border-border pt-3">
                  <TextInput
                    label="Verification note"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        done(
                          verifyGarageRecord(id, "VERIFIED", note),
                          "Garage verified."
                        )
                      }
                    >
                      Verify garage
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        done(
                          verifyGarageRecord(id, "REJECTED", note),
                          "Garage verification rejected."
                        )
                      }
                    >
                      Reject verification
                    </Button>
                  </div>
                </div>
              ) : null}
            </>
          ) : null}

          {(section === "settlements" || section === "finance") && settlement ? (
            <>
              <h1 className="text-xl font-semibold text-midnight">
                Settlement {settlement.id}
              </h1>
              <p className="text-sm text-navy/70">
                Claim {settlement.claimId} · {settlement.kind} · Status{" "}
                {settlement.status}
              </p>
              <AlertBanner
                type="info"
                title="Approved amount is locked"
                message="Payment preparation cannot change the approved settlement amount. Amendments require a separate approval process. Duplicate payouts are blocked."
              />
              <div className="space-y-1 text-sm">
                <p>
                  <span className="font-semibold text-navy">Customer / payee: </span>
                  {settlement.payee || "—"}
                </p>
                <p>
                  <span className="font-semibold text-navy">Approved amount: </span>
                  {settlement.amount}
                </p>
                <p className="text-navy/70">{settlement.breakdown}</p>
                <p>
                  <span className="font-semibold text-navy">Payment method: </span>
                  {settlement.paymentMethod || "Not prepared"}
                </p>
                <p>
                  <span className="font-semibold text-navy">Payment reference: </span>
                  {settlement.paymentReference || "—"}
                </p>
                <p className="text-xs text-navy/60">
                  Prepared by {settlement.preparedBy}
                  {settlement.approvedBy
                    ? ` · Approved by ${settlement.approvedBy}`
                    : ""}
                  {settlement.paymentAuthorizedBy
                    ? ` · Payment authorized by ${settlement.paymentAuthorizedBy}`
                    : ""}
                </p>
              </div>

              {apiMode ? (
                <TextArea
                  label="Note / reason"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  placeholder="Required to return or reverse. Optional on submit and approve."
                />
              ) : null}

              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() =>
                    done(
                      changeSettlementStatus(
                        id,
                        "Submitted",
                        currentUser?.id ?? "",
                        note
                      ),
                      "Submitted for settlement approval."
                    )
                  }
                >
                  Submit settlement
                </Button>
                {hasPermission("settlement:approve") ? (
                  <>
                    <Button
                      size="sm"
                      onClick={() =>
                        done(
                          changeSettlementStatus(
                            id,
                            "Approved",
                            currentUser?.id ?? "",
                            note
                          ),
                          "Settlement approved."
                        )
                      }
                    >
                      Approve settlement
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        done(
                          changeSettlementStatus(
                            id,
                            "Returned",
                            currentUser?.id ?? "",
                            note
                          ),
                          "Returned to maker."
                        )
                      }
                    >
                      Return
                    </Button>
                    {!apiMode ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          done(
                            authorizePayment(id, currentUser?.id ?? ""),
                            "Payment authorized."
                          )
                        }
                      >
                        Authorize payment
                      </Button>
                    ) : null}
                  </>
                ) : null}
              </div>

              {hasPermission("payment:process") ? (
                <div className="space-y-3 border-t border-border pt-4">
                  <h2 className="text-sm font-semibold text-navy">
                    Payment processing
                  </h2>
                  {!apiMode ? (
                    <TextInput
                      label="Payment method"
                      value={paymentMethod || settlement.paymentMethod}
                      onChange={(event) => setPaymentMethod(event.target.value)}
                      placeholder="Chapa, bank transfer, cheque"
                      helperText="Does not change the approved settlement amount."
                    />
                  ) : null}
                  <div className="flex flex-wrap gap-2">
                    {!apiMode ? (
                      <Button
                        size="sm"
                        onClick={() =>
                          done(
                            preparePayment(
                              id,
                              paymentMethod || settlement.paymentMethod
                            ),
                            "Payment prepared."
                          )
                        }
                      >
                        Prepare payment
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      onClick={() =>
                        done(
                          processPayment(id, currentUser?.id ?? "", "Paid"),
                          "Payment confirmed as paid."
                        )
                      }
                    >
                      {apiMode ? "Process payment" : "Confirm paid"}
                    </Button>
                    {!apiMode ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          done(
                            processPayment(id, currentUser?.id ?? "", "Failed"),
                            "Payment recorded as failed."
                          )
                        }
                      >
                        Mark failed
                      </Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        done(
                          retryFailedPayment(id, currentUser?.id ?? ""),
                          "Safe retry started."
                        )
                      }
                    >
                      Retry failed payment
                    </Button>
                    {hasPermission("settlement:approve") ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          done(
                            changeSettlementStatus(
                              id,
                              "Reversed",
                              currentUser?.id ?? "",
                              note
                            ),
                            "Reversal recorded."
                          )
                        }
                      >
                        Reverse / refund
                      </Button>
                    ) : null}
                  </div>
                </div>
              ) : null}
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
              {recovery.status === "Open" ? (
                <Button
                  size="sm"
                  onClick={() =>
                    done(
                      changeRecoveryStatus(id, "Notice sent", note),
                      "Recovery notice issued."
                    )
                  }
                >
                  Issue notice
                </Button>
              ) : null}
              {apiMode && recovery.status !== "Open" ? (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    void downloadRecoveryDemandPdf(id)
                      .then((blob) => {
                        const url = URL.createObjectURL(blob);
                        window.open(url, "_blank", "noopener,noreferrer");
                      })
                      .catch((caught) => setError(nestErrorMessage(caught)));
                  }}
                >
                  Download demand PDF
                </Button>
              ) : null}
              <TextInput
                label="Received payment"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
              {apiMode ? (
                <TextInput
                  label="Payment reference"
                  value={paymentReference}
                  onChange={(event) => setPaymentReference(event.target.value)}
                />
              ) : null}
              <Button
                size="sm"
                onClick={async () => {
                  const saved = await done(
                    addRecoveryPayment(id, Number(amount), paymentReference),
                    "Payment recorded."
                  );
                  if (saved) {
                    setAmount("");
                    setPaymentReference("");
                  }
                }}
              >
                Record payment
              </Button>
              {apiMode ? (
                <TextInput
                  label="Reason or note (required to write off)"
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                />
              ) : null}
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
                      event.target.value as typeof recovery.status,
                      note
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
                    : (fraud as FraudCaseView).assignedInvestigatorName
                      ? (fraud as FraudCaseView).assignedInvestigatorName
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

          {section === "premium-rules" && premiumRule ? (
            <>
              <h1 className="text-xl font-semibold text-midnight">
                {premiumRule.name}
              </h1>
              <p className="text-sm text-navy/70">
                {premiumRule.productType} · {premiumRule.coverageType} · Status{" "}
                {premiumRule.status} · v{premiumRule.version}
              </p>
              <AlertBanner
                type="info"
                title="Historical premiums stay frozen"
                message="When this rule changes or is superseded, previously issued policies keep the premium calculation recorded at issue."
              />
              <div className="space-y-4 text-sm">
                <section className="space-y-1">
                  <h2 className="text-sm font-semibold text-navy">
                    Basic information
                  </h2>
                  <p>
                    <span className="font-semibold text-navy">Product type: </span>
                    {premiumRule.productType}
                  </p>
                  <p>
                    <span className="font-semibold text-navy">Description: </span>
                    {premiumRule.description || "—"}
                  </p>
                </section>
                <section className="space-y-1">
                  <h2 className="text-sm font-semibold text-navy">
                    Applicability
                  </h2>
                  <p>
                    <span className="font-semibold text-navy">
                      Vehicle category:{" "}
                    </span>
                    {premiumRule.vehicleCategory || "—"}
                  </p>
                  <p>
                    <span className="font-semibold text-navy">Vehicle usage: </span>
                    {premiumRule.vehicleUsage || "—"}
                  </p>
                  <p>
                    <span className="font-semibold text-navy">Coverage type: </span>
                    {premiumRule.coverageType}
                  </p>
                </section>
                <section className="space-y-1">
                  <h2 className="text-sm font-semibold text-navy">
                    Premium calculation
                  </h2>
                  <p>
                    <span className="font-semibold text-navy">Base rate: </span>
                    {premiumRule.baseRate}
                    {premiumRule.rateType === "Percentage" ? "%" : ""} (
                    {premiumRule.rateType})
                  </p>
                  <p>
                    <span className="font-semibold text-navy">Deductible: </span>
                    {premiumRule.deductible
                      ? `${premiumRule.deductible}${
                          premiumRule.deductibleType === "Percentage" ? "%" : ""
                        } (${premiumRule.deductibleType})`
                      : "—"}
                  </p>
                  <p>
                    <span className="font-semibold text-navy">Risk loading: </span>
                    {premiumRule.riskLoading || "—"}
                  </p>
                  <p>
                    <span className="font-semibold text-navy">Discount: </span>
                    {premiumRule.discountConditions || "—"}
                  </p>
                  <p>
                    <span className="font-semibold text-navy">
                      Minimum premium:{" "}
                    </span>
                    {premiumRule.minimumPremium || "—"}
                  </p>
                  <p>
                    <span className="font-semibold text-navy">
                      Maximum premium:{" "}
                    </span>
                    {premiumRule.maximumPremium || "—"}
                  </p>
                </section>
                <section className="space-y-1">
                  <h2 className="text-sm font-semibold text-navy">Validity</h2>
                  <p>
                    <span className="font-semibold text-navy">Effective date: </span>
                    {premiumRule.effectiveDate}
                  </p>
                  <p>
                    <span className="font-semibold text-navy">Expiry date: </span>
                    {premiumRule.effectiveEndDate || "—"}
                  </p>
                </section>
              </div>
              <div className="flex flex-wrap gap-2">
                {premiumRule.status === "Draft" &&
                currentUser?.id === premiumRule.createdBy ? (
                  <Button
                    size="sm"
                    onClick={() =>
                      done(
                        submitPremiumRuleForApproval(id, currentUser.id),
                        "Submitted for approval."
                      )
                    }
                  >
                    Submit for approval
                  </Button>
                ) : null}
                {canApproveRule && premiumRule.status === "Pending Approval" ? (
                  <>
                    <Button
                      size="sm"
                      onClick={() =>
                        done(
                          approvePremiumRuleForActivation(
                            id,
                            currentUser?.id ?? "",
                            currentUser?.roles ?? []
                          ),
                          "Premium rule activated."
                        )
                      }
                    >
                      Approve & activate
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        done(
                          returnPremiumRuleToDraft(
                            id,
                            currentUser?.id ?? "",
                            currentUser?.roles ?? []
                          ),
                          "Returned to draft."
                        )
                      }
                    >
                      Return to draft
                    </Button>
                  </>
                ) : null}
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
          !assessment &&
          !premiumRule ? (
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

export default function WorkflowDetailPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading record..." />}>
      <WorkflowDetailPageContent />
    </Suspense>
  );
}
