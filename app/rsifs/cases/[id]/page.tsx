"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { AlertBanner, Button, PageHeader, SelectDropdown, TextArea, TextInput } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  assignRsifsAssessor,
  downloadRsifsDocument,
  recordRsifsEligibility,
  rsifsAssessors,
  rsifsCase,
  saveRsifsAssessment,
  uploadRsifsCaseDocument,
} from "@/app/lib/rsifs-api";
import { RsifsGuard } from "../../_components/RsifsGuard";

export default function RsifsCaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { hasPermission } = useAuth();
  const [row, setRow] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [decision, setDecision] = useState("ELIGIBLE");
  const [cover, setCover] = useState("UNINSURED");
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState("");
  const [explanation, setExplanation] = useState("");
  const [incomeNotes, setIncomeNotes] = useState("");
  const [medicalExpenseNotes, setMedicalExpenseNotes] = useState("");
  const [dependentNotes, setDependentNotes] = useState("");
  const [disabilityNotes, setDisabilityNotes] = useState("");
  const [recoveryDurationNotes, setRecoveryDurationNotes] = useState("");
  const [ageYears, setAgeYears] = useState("");
  const [assessors, setAssessors] = useState<Array<{ id: string; firstName: string; lastName: string }>>([]);
  const [assessorId, setAssessorId] = useState("");
  const [category, setCategory] = useState("MEDICAL");

  async function reload() {
    setRow(await rsifsCase(id));
  }

  useEffect(() => {
    reload().catch((caught) => setError(nestErrorMessage(caught)));
  }, [id]);

  useEffect(() => {
    if (!hasPermission("rsifs:claim:register")) return;
    rsifsAssessors()
      .then((rows) => {
        setAssessors(rows);
        if (rows[0]) setAssessorId(rows[0].id);
      })
      .catch((caught) => setError(nestErrorMessage(caught)));
  }, [hasPermission]);

  const victim = (row?.victim ?? {}) as Record<string, unknown>;
  const assessments = Array.isArray(row?.assessments) ? (row.assessments as Array<Record<string, unknown>>) : [];
  const eligibility = Array.isArray(row?.eligibilityDecisions)
    ? (row.eligibilityDecisions as Array<Record<string, unknown>>)
    : [];
  const documents = Array.isArray(row?.documents) ? (row.documents as Array<Record<string, unknown>>) : [];
  const committee = Array.isArray(row?.committeeDecisions)
    ? (row.committeeDecisions as Array<Record<string, unknown>>)
    : [];
  const claimType = String(row?.claimType ?? "INJURY");

  return (
    <RsifsGuard breadcrumbs={[{ label: "Cases", href: "/rsifs/cases" }, { label: String(row?.referenceNumber ?? "Case") }]}>
      <div className="space-y-5">
        <PageHeader title={String(row?.referenceNumber ?? "Case")} description="Record eligibility and prepare a manual assessment until official RSIFS formulas are confirmed." />
        {error ? <AlertBanner type="error" message={error} /> : null}
        {row ? (
          <>
            <section className={`${panel} space-y-2 p-5 text-sm`}>
              <p>Status: {String(row.status)}</p>
              <p>Claim type: {claimType}</p>
              <p>Victim: {String(victim.fullName)} · {String(victim.outcome)}</p>
              {victim.ageYears != null ? <p>Age: {String(victim.ageYears)}</p> : null}
              <p>Uninsured or unidentified vehicle status does not automatically make a person eligible.</p>
            </section>
            {hasPermission("rsifs:claim:register") ? (
              <section className={`${panel} space-y-3 p-5`}>
                <h2 className="text-sm font-semibold text-navy">Assign assessor</h2>
                <SelectDropdown
                  label="Assessor"
                  value={assessorId}
                  onChange={(event) => setAssessorId(event.target.value)}
                  options={assessors.map((assessor) => ({
                    value: assessor.id,
                    label: `${assessor.firstName} ${assessor.lastName}`,
                  }))}
                />
                <Button
                  onClick={() =>
                    assignRsifsAssessor(id, assessorId)
                      .then(reload)
                      .catch((caught) => setError(nestErrorMessage(caught)))
                  }
                >
                  Assign assessor
                </Button>
              </section>
            ) : null}
            {hasPermission("rsifs:eligibility:review") ? (
              <section className={`${panel} space-y-3 p-5`}>
                <h2 className="text-sm font-semibold text-navy">Eligibility review</h2>
                <SelectDropdown
                  label="Vehicle cover status"
                  value={cover}
                  onChange={(event) => setCover(event.target.value)}
                  options={[
                    { value: "UNINSURED", label: "Uninsured" },
                    { value: "UNIDENTIFIED", label: "Unidentified" },
                    { value: "INSURED", label: "Insured" },
                    { value: "UNKNOWN", label: "Unknown" },
                  ]}
                />
                <SelectDropdown
                  label="Decision"
                  value={decision}
                  onChange={(event) => setDecision(event.target.value)}
                  options={[
                    { value: "ELIGIBLE", label: "Eligible" },
                    { value: "INELIGIBLE", label: "Ineligible" },
                    { value: "ADDITIONAL_INFO_REQUIRED", label: "Additional information required" },
                  ]}
                />
                <TextArea label="Reason" value={reason} onChange={(event) => setReason(event.target.value)} />
                <Button
                  onClick={() =>
                    recordRsifsEligibility(id, { decision, vehicleCoverStatus: cover, reason })
                      .then(reload)
                      .catch((caught) => setError(nestErrorMessage(caught)))
                  }
                >
                  Record eligibility decision
                </Button>
              </section>
            ) : null}
            {eligibility.length > 0 ? (
              <section className={`${panel} space-y-2 p-5 text-sm`}>
                <h2 className="text-sm font-semibold text-navy">Eligibility history</h2>
                {eligibility.map((item) => (
                  <p key={String(item.id)}>
                    {String(item.decision)} · {String(item.vehicleCoverStatus)} · {String(item.reason)}
                  </p>
                ))}
              </section>
            ) : null}
            <section className={`${panel} space-y-3 p-5`}>
              <h2 className="text-sm font-semibold text-navy">Case evidence</h2>
              {documents.map((document) => (
                <div key={String(document.id)} className="flex flex-wrap items-center gap-2 text-sm">
                  <span>
                    {String(document.fileName)} · v{String(document.version)} · {String(document.sha256).slice(0, 12)}
                  </span>
                  {hasPermission("rsifs:document:view") ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        downloadRsifsDocument(String(document.id), String(document.fileName)).catch((caught) =>
                          setError(nestErrorMessage(caught))
                        )
                      }
                    >
                      Download
                    </Button>
                  ) : null}
                </div>
              ))}
              {documents.length === 0 ? <p className="text-sm text-navy/60">No documents are attached yet.</p> : null}
              {hasPermission("rsifs:document:upload") ? (
                <div className="space-y-2">
                  <SelectDropdown
                    label="Category"
                    value={category}
                    onChange={(event) => setCategory(event.target.value)}
                    options={[
                      { value: "POLICE_REPORT", label: "Police report" },
                      { value: "MEDICAL", label: "Medical" },
                      { value: "INCOME", label: "Income" },
                      { value: "BENEFICIARY", label: "Beneficiary" },
                      { value: "LEGAL", label: "Legal" },
                      { value: "PAYMENT", label: "Payment" },
                      { value: "OTHER", label: "Other" },
                    ]}
                  />
                  <input
                    type="file"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      uploadRsifsCaseDocument(id, file, category)
                        .then(reload)
                        .catch((caught) => setError(nestErrorMessage(caught)));
                    }}
                  />
                </div>
              ) : null}
            </section>
            {hasPermission("rsifs:assessment:write") ? (
              <section className={`${panel} space-y-3 p-5`}>
                <h2 className="text-sm font-semibold text-navy">Compensation assessment</h2>
                <p className="text-sm text-navy/70">
                  Enter the proposed amount and explanation. Automated calculation stays off until RSIFS supplies official rules.
                </p>
                <TextArea label="Income information" value={incomeNotes} onChange={(event) => setIncomeNotes(event.target.value)} />
                {claimType === "DEATH" ? (
                  <>
                    <TextInput label="Age of deceased" value={ageYears} onChange={(event) => setAgeYears(event.target.value)} />
                    <TextArea label="Dependents" value={dependentNotes} onChange={(event) => setDependentNotes(event.target.value)} />
                  </>
                ) : (
                  <>
                    <TextArea label="Medical expenses" value={medicalExpenseNotes} onChange={(event) => setMedicalExpenseNotes(event.target.value)} />
                    <TextArea label="Recovery duration" value={recoveryDurationNotes} onChange={(event) => setRecoveryDurationNotes(event.target.value)} />
                    <TextArea label="Certified disability" value={disabilityNotes} onChange={(event) => setDisabilityNotes(event.target.value)} />
                  </>
                )}
                <TextInput label="Proposed amount" value={amount} onChange={(event) => setAmount(event.target.value)} />
                <TextArea label="Assessment explanation" value={explanation} onChange={(event) => setExplanation(event.target.value)} />
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    onClick={() =>
                      saveRsifsAssessment(
                        id,
                        {
                          assessmentType: claimType,
                          proposedAmount: Number(amount),
                          explanation,
                          incomeNotes,
                          medicalExpenseNotes,
                          dependentNotes,
                          disabilityNotes,
                          recoveryDurationNotes,
                          ageYears: ageYears ? Number(ageYears) : undefined,
                        },
                        false
                      )
                        .then(reload)
                        .catch((caught) => setError(nestErrorMessage(caught)))
                    }
                  >
                    Save draft
                  </Button>
                  <Button
                    onClick={() =>
                      saveRsifsAssessment(
                        id,
                        {
                          assessmentType: claimType,
                          proposedAmount: Number(amount),
                          explanation,
                          incomeNotes,
                          medicalExpenseNotes,
                          dependentNotes,
                          disabilityNotes,
                          recoveryDurationNotes,
                          ageYears: ageYears ? Number(ageYears) : undefined,
                        },
                        true
                      )
                        .then(reload)
                        .catch((caught) => setError(nestErrorMessage(caught)))
                    }
                  >
                    Submit for approval
                  </Button>
                </div>
              </section>
            ) : null}
            {assessments.length > 0 ? (
              <section className={`${panel} space-y-2 p-5 text-sm`}>
                <h2 className="text-sm font-semibold text-navy">Assessment history</h2>
                {assessments.map((item) => (
                  <div key={String(item.id)} className="space-y-1 border-t border-navy/10 pt-2">
                    <p>{String(item.status)} · proposed {String(item.proposedAmount)}</p>
                    <p>{String(item.explanation)}</p>
                    {item.formulaVersionId ? <p>Formula version: {String(item.formulaVersionId)}</p> : <p>Manual assessment</p>}
                  </div>
                ))}
              </section>
            ) : null}
            {committee.length > 0 ? (
              <section className={`${panel} space-y-2 p-5 text-sm`}>
                <h2 className="text-sm font-semibold text-navy">Committee history</h2>
                {committee.map((item) => (
                  <p key={String(item.id)}>
                    {String(item.outcome)} · proposed {String(item.proposedAmount)} · approved {String(item.approvedAmount ?? "—")} · {String(item.reason)}
                  </p>
                ))}
              </section>
            ) : null}
          </>
        ) : null}
      </div>
    </RsifsGuard>
  );
}
