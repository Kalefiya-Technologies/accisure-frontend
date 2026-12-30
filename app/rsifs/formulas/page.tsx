"use client";

import { useEffect, useState } from "react";
import { AlertBanner, Button, PageHeader, TextArea, TextInput } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  activateRsifsFormula,
  archiveRsifsFormula,
  createRsifsFormula,
  decideRsifsFormula,
  rsifsFormulas,
  submitRsifsFormula,
  testRsifsFormula,
} from "@/app/lib/rsifs-api";
import { RsifsGuard } from "../_components/RsifsGuard";

export default function RsifsFormulasPage() {
  const { hasPermission } = useAuth();
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [name, setName] = useState("");
  const [legalSource, setLegalSource] = useState("");
  const [constant, setConstant] = useState("0");
  const [coefficientName, setCoefficientName] = useState("sampleInput");
  const [coefficientValue, setCoefficientValue] = useState("1");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState("");
  const [effectiveTo, setEffectiveTo] = useState("");
  const [reason, setReason] = useState("");
  const [testResult, setTestResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    setRows(await rsifsFormulas());
  }

  useEffect(() => {
    reload().catch((caught) => setError(nestErrorMessage(caught)));
  }, []);

  return (
    <RsifsGuard breadcrumbs={[{ label: "Formulas" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Formula management"
          description="Draft and version calculation rules. Official Ethiopian formulas must come from RSIFS. Automation stays disabled until those rules are confirmed."
        />
        {error ? <AlertBanner type="error" message={error} /> : null}
        {hasPermission("rsifs:formula:draft") ? (
          <section className={`${panel} space-y-3 p-5`}>
            <h2 className="text-sm font-semibold text-navy">New draft</h2>
            <TextInput label="Formula name" value={name} onChange={(event) => setName(event.target.value)} />
            <TextArea label="Legal source reference" value={legalSource} onChange={(event) => setLegalSource(event.target.value)} />
            <TextInput label="Constant" value={constant} onChange={(event) => setConstant(event.target.value)} />
            <TextInput label="Coefficient name" value={coefficientName} onChange={(event) => setCoefficientName(event.target.value)} />
            <TextInput label="Coefficient value" value={coefficientValue} onChange={(event) => setCoefficientValue(event.target.value)} />
            <TextInput label="Minimum amount" value={minAmount} onChange={(event) => setMinAmount(event.target.value)} />
            <TextInput label="Maximum amount" value={maxAmount} onChange={(event) => setMaxAmount(event.target.value)} />
            <TextInput label="Effective from" type="date" value={effectiveFrom} onChange={(event) => setEffectiveFrom(event.target.value)} />
            <TextInput label="Effective to" type="date" value={effectiveTo} onChange={(event) => setEffectiveTo(event.target.value)} />
            <Button
              onClick={() =>
                createRsifsFormula({
                  name,
                  legalSource,
                  parameters: {
                    kind: "LINEAR",
                    constant: Number(constant),
                    coefficients: { [coefficientName]: Number(coefficientValue) },
                  },
                  ...(minAmount ? { minAmount: Number(minAmount) } : {}),
                  ...(maxAmount ? { maxAmount: Number(maxAmount) } : {}),
                  ...(effectiveFrom ? { effectiveFrom } : {}),
                  ...(effectiveTo ? { effectiveTo } : {}),
                })
                  .then(reload)
                  .catch((caught) => setError(nestErrorMessage(caught)))
              }
            >
              Save draft
            </Button>
          </section>
        ) : null}
        <TextArea label="Approval or return reason" value={reason} onChange={(event) => setReason(event.target.value)} />
        {testResult ? <AlertBanner type="info" message={testResult} /> : null}
        {rows.map((formula) => {
          const versions = Array.isArray(formula.versions) ? (formula.versions as Array<Record<string, unknown>>) : [];
          return (
            <section key={String(formula.id)} className={`${panel} space-y-3 p-5`}>
              <h2 className="text-sm font-semibold text-navy">{String(formula.name)}</h2>
              {versions.map((version) => (
                <div key={String(version.id)} className="space-y-2 border-t border-navy/10 pt-3 text-sm">
                  <p>Version {String(version.versionNumber)} · {String(version.status)}</p>
                  <p>Legal source: {String(version.legalSource)}</p>
                  <p>Limits: {String(version.minAmount ?? "—")} to {String(version.maxAmount ?? "—")}</p>
                  <p>Effective: {String(version.effectiveFrom ?? "—")} to {String(version.effectiveTo ?? "—")}</p>
                  <div className="flex flex-wrap gap-2">
                    {hasPermission("rsifs:formula:draft") ? (
                      <Button size="sm" variant="outline" onClick={() => submitRsifsFormula(String(version.id)).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Submit</Button>
                    ) : null}
                    {hasPermission("rsifs:formula:approve") ? (
                      <>
                        <Button size="sm" onClick={() => decideRsifsFormula(String(version.id), true, reason).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Approve</Button>
                        <Button size="sm" variant="outline" onClick={() => decideRsifsFormula(String(version.id), false, reason).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Return</Button>
                      </>
                    ) : null}
                    {hasPermission("rsifs:formula:approve") || hasPermission("rsifs:formula:draft") ? (
                      <Button size="sm" variant="outline" onClick={() => activateRsifsFormula(String(version.id)).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Activate</Button>
                    ) : null}
                    {hasPermission("rsifs:formula:draft") ? (
                      <Button size="sm" variant="outline" onClick={() => archiveRsifsFormula(String(version.id)).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Deactivate</Button>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        testRsifsFormula(String(version.id), { [coefficientName]: 1 })
                          .then((result) => setTestResult(JSON.stringify(result)))
                          .catch((caught) => setError(nestErrorMessage(caught)))
                      }
                    >
                      Test sample
                    </Button>
                  </div>
                </div>
              ))}
            </section>
          );
        })}
      </div>
    </RsifsGuard>
  );
}
