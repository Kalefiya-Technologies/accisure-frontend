"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertBanner, Button, PageHeader, TextArea, TextInput } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import { decideRsifsCommittee, rsifsApprovals, rsifsCase } from "@/app/lib/rsifs-api";
import { RsifsGuard } from "../_components/RsifsGuard";

export default function RsifsApprovalsPage() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [details, setDetails] = useState<Record<string, Record<string, unknown>>>({});
  const [reason, setReason] = useState("");
  const [approvedAmount, setApprovedAmount] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    const nextRows = await rsifsApprovals();
    setRows(nextRows);
    const loaded = await Promise.all(nextRows.map(async (row) => [String(row.id), await rsifsCase(String(row.id))] as const));
    setDetails(Object.fromEntries(loaded));
  }

  useEffect(() => {
    reload().catch((caught) => setError(nestErrorMessage(caught)));
  }, []);

  return (
    <RsifsGuard breadcrumbs={[{ label: "Approvals" }]}>
      <div className="space-y-5">
        <PageHeader title="Committee approval" description="Review the submitted assessment and evidence, then approve, return, or reject. An assessor cannot approve their own work." />
        {error ? <AlertBanner type="error" message={error} /> : null}
        <TextArea label="Decision reason" value={reason} onChange={(event) => setReason(event.target.value)} />
        <TextInput label="Approved amount (leave blank to keep the proposed amount)" value={approvedAmount} onChange={(event) => setApprovedAmount(event.target.value)} />
        <div className="space-y-3">
          {rows.map((row) => {
            const detail = details[String(row.id)] ?? {};
            const assessments = Array.isArray(detail.assessments) ? (detail.assessments as Array<Record<string, unknown>>) : [];
            const latest = assessments[0] ?? {};
            const documents = Array.isArray(detail.documents) ? (detail.documents as Array<Record<string, unknown>>) : [];
            return (
              <section key={String(row.id)} className={`${panel} space-y-3 p-5`}>
                <Link href={`/rsifs/cases/${row.id}`} className="font-semibold text-primary hover:underline">
                  {String(row.referenceNumber)}
                </Link>
                <p className="text-sm text-navy/70">{String(row.claimType)} · {String(row.status)}</p>
                <p className="text-sm">Proposed amount: {String(latest.proposedAmount ?? "Not recorded")}</p>
                <p className="text-sm">{String(latest.explanation ?? "No assessment explanation is available yet.")}</p>
                {latest.incomeNotes ? <p className="text-sm">Income: {String(latest.incomeNotes)}</p> : null}
                {latest.medicalExpenseNotes ? <p className="text-sm">Medical: {String(latest.medicalExpenseNotes)}</p> : null}
                {latest.dependentNotes ? <p className="text-sm">Dependents: {String(latest.dependentNotes)}</p> : null}
                <p className="text-sm">Supporting documents: {documents.length}</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    onClick={() =>
                      decideRsifsCommittee(String(row.id), {
                        outcome: "APPROVED",
                        reason: reason || "Approved after independent review.",
                        ...(approvedAmount ? { approvedAmount: Number(approvedAmount) } : {}),
                      })
                        .then(reload)
                        .catch((caught) => setError(nestErrorMessage(caught)))
                    }
                  >
                    Approve
                  </Button>
                  <Button variant="outline" onClick={() => decideRsifsCommittee(String(row.id), { outcome: "RETURNED", reason }).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Return</Button>
                  <Button variant="outline" onClick={() => decideRsifsCommittee(String(row.id), { outcome: "REJECTED", reason }).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Reject</Button>
                </div>
              </section>
            );
          })}
          {rows.length === 0 && !error ? <p className="text-sm text-navy/60">No assessments are waiting for approval.</p> : null}
        </div>
      </div>
    </RsifsGuard>
  );
}
