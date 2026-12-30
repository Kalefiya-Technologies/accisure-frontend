"use client";

import { useEffect, useState } from "react";
import { AlertBanner, Button, PageHeader, TextInput } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  recordRsifsPayment,
  rsifsPaymentQueue,
  rsifsPayments,
  updateRsifsPayment,
} from "@/app/lib/rsifs-api";
import { RsifsGuard } from "../_components/RsifsGuard";

export default function RsifsPaymentsPage() {
  const [queue, setQueue] = useState<Array<Record<string, unknown>>>([]);
  const [payments, setPayments] = useState<Array<Record<string, unknown>>>([]);
  const [reference, setReference] = useState("");
  const [method, setMethod] = useState("manual-record");
  const [failureReason, setFailureReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    const [nextQueue, nextPayments] = await Promise.all([rsifsPaymentQueue(), rsifsPayments()]);
    setQueue(nextQueue);
    setPayments(nextPayments);
  }

  useEffect(() => {
    reload().catch((caught) => setError(nestErrorMessage(caught)));
  }, []);

  return (
    <RsifsGuard breadcrumbs={[{ label: "Payments" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Payment recording"
          description="Record RSIFS payment references and status. AcciSure does not execute a bank transfer unless an authorized payment integration is later approved."
        />
        {error ? <AlertBanner type="error" message={error} /> : null}
        <TextInput label="Payment reference" value={reference} onChange={(event) => setReference(event.target.value)} />
        <TextInput label="Payment method" value={method} onChange={(event) => setMethod(event.target.value)} />
        <TextInput label="Failure or reversal reason" value={failureReason} onChange={(event) => setFailureReason(event.target.value)} />
        {queue.map((row) => {
          const decisions = Array.isArray(row.committeeDecisions)
            ? (row.committeeDecisions as Array<Record<string, unknown>>)
            : [];
          const approvedAmount = decisions[0]?.approvedAmount;
          return (
            <section key={String(row.id)} className={`${panel} space-y-2 p-5`}>
              <p className="font-semibold text-navy">{String(row.referenceNumber)}</p>
              <p className="text-sm text-navy/70">Status: {String(row.status)}</p>
              <p className="text-sm text-navy/70">Approved amount: {String(approvedAmount ?? "Recorded with the committee decision")}</p>
              <Button
                onClick={() =>
                  recordRsifsPayment(String(row.id), {
                    paymentReference: reference,
                    paymentMethod: method,
                    idempotencyKey: `${row.id}-${reference}`,
                  })
                    .then(reload)
                    .catch((caught) => setError(nestErrorMessage(caught)))
                }
              >
                Record payment instruction
              </Button>
            </section>
          );
        })}
        <section className={`${panel} space-y-3 p-5`}>
          <h2 className="text-sm font-semibold text-navy">Payment history</h2>
          {payments.map((payment) => (
            <div key={String(payment.id)} className="flex flex-wrap items-center gap-2 text-sm">
              <span>{String(payment.paymentReference)} · {String(payment.status)} · {String(payment.approvedAmount)}</span>
              <Button size="sm" variant="outline" onClick={() => updateRsifsPayment(String(payment.id), { status: "PROCESSING" }).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Processing</Button>
              <Button size="sm" onClick={() => updateRsifsPayment(String(payment.id), { status: "PAID", paymentDate: new Date().toISOString().slice(0, 10) }).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Mark paid</Button>
              <Button size="sm" variant="outline" onClick={() => updateRsifsPayment(String(payment.id), { status: "FAILED", failureReason: failureReason || "Recorded failure" }).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Failed</Button>
              <Button size="sm" variant="outline" onClick={() => updateRsifsPayment(String(payment.id), { status: "REVERSED", failureReason: failureReason || "Recorded reversal" }).then(reload).catch((caught) => setError(nestErrorMessage(caught)))}>Reversed</Button>
            </div>
          ))}
        </section>
      </div>
    </RsifsGuard>
  );
}
