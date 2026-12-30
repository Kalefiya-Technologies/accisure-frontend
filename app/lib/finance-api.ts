import { nestFetch } from "@/app/lib/nest-fetch";
import type { Settlement, SettlementKind, SettlementStatus } from "@/app/lib/staff-workflow-core";

const SETTLEMENTS = "/api/v1/finance/settlements";
const PAYABLE_CLAIMS = "/api/v1/finance/payable-claims";

const PAYABLE_STATUS_LABEL: Record<string, string> = {
  APPROVED: "Approved",
  PARTIALLY_APPROVED: "Partially Approved",
  SETTLEMENT_PENDING: "Settlement Pending",
};

export type PayableClaim = {
  id: string;
  referenceNumber: string;
  customerName: string;
  status: string;
  approvedAmount: string | null;
  currency: string;
};

const STATUS: Record<string, SettlementStatus> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  APPROVED: "Approved",
  RETURNED: "Returned",
  PROCESSING: "Processing",
  PAID: "Paid",
  FAILED: "Failed",
  REVERSED: "Reversed",
};

export type NestSettlement = {
  id: string;
  insurerId: string;
  claimReference: string;
  payeeName: string;
  payeeType: string;
  payeeAccount: string | null;
  paymentMethod: string | null;
  amount: string;
  currency: string;
  status: string;
  notes: string | null;
  createdById: string;
  submittedById?: string | null;
  submittedAt?: string | null;
  approvedById?: string | null;
  approvedAt?: string | null;
  processedById?: string | null;
  paidAt?: string | null;
  failedAt?: string | null;
  failureReason?: string | null;
  reversedAt?: string | null;
  reversalReason?: string | null;
  createdAt: string;
  updatedAt: string;
};

type SettlementList = { items: NestSettlement[] };
type PaymentAttempt = { settlement: NestSettlement };

export type SettlementDraftInput = {
  claimId: string;
  kind: SettlementKind;
  amount: string;
  breakdown: string;
  payee: string;
  paymentMethod?: string;
};

function text(value?: string | null): string {
  return value?.trim() ?? "";
}

function payeeType(kind: SettlementKind): string {
  return kind === "Repair-based" ? "GARAGE" : "CUSTOMER";
}

export function parseSettlementAmount(raw: string): number | null {
  const match = raw.replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const amount = Number(match[0]);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount * 100) / 100 : null;
}

function idempotent(init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Idempotency-Key", crypto.randomUUID());
  return { ...init, headers };
}

function unwrap(body: NestSettlement | PaymentAttempt): NestSettlement {
  return "settlement" in body ? body.settlement : body;
}

async function post(path: string, body?: unknown, withKey = false) {
  const init: RequestInit = { method: "POST" };
  if (body !== undefined) init.body = JSON.stringify(body);
  return unwrap(await nestFetch<NestSettlement | PaymentAttempt>(path, withKey ? idempotent(init) : init));
}

export function mapSettlement(row: NestSettlement): Settlement {
  const notes = [text(row.notes), text(row.failureReason), text(row.reversalReason)]
    .filter(Boolean)
    .join(" · ");
  const processedAt = row.paidAt ?? row.failedAt ?? row.reversedAt ?? "";
  return {
    id: row.id,
    insurerId: row.insurerId,
    claimId: row.claimReference,
    kind: row.payeeType.toUpperCase() === "GARAGE" ? "Repair-based" : "Cash in lieu",
    amount: `${row.amount} ${row.currency}`.trim(),
    breakdown: notes,
    preparedBy: row.createdById,
    ...(row.approvedById ? { approvedBy: row.approvedById } : {}),
    payee: row.payeeName,
    status: STATUS[row.status] ?? "Draft",
    paymentMethod: text(row.paymentMethod),
    paymentReference: "",
    paymentProcessedAt: processedAt,
    paymentAuthorizedBy: row.approvedById ?? "",
    lastPaymentAttemptAt: processedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listPayableClaims(): Promise<PayableClaim[]> {
  const body = await nestFetch<{ items: PayableClaim[] }>(PAYABLE_CLAIMS);
  return body.items;
}

export function payableClaimSelectOptions(
  claims: PayableClaim[]
): Array<{ value: string; label: string }> {
  return [
    { value: "", label: "Select claim" },
    ...claims.map((claim) => ({
      value: claim.id,
      label: `${claim.referenceNumber} · ${claim.customerName} · ${
        PAYABLE_STATUS_LABEL[claim.status] ?? claim.status
      }`,
    })),
  ];
}

export function settlementDraftFromPayableClaim(claim: PayableClaim): {
  payee: string;
  amount: string;
} {
  return {
    payee: claim.customerName,
    amount: claim.approvedAmount ?? "",
  };
}

export async function listSettlements(): Promise<Settlement[]> {
  const page = await nestFetch<SettlementList>(`${SETTLEMENTS}?limit=100`);
  return page.items.map(mapSettlement);
}

export async function getSettlement(id: string): Promise<Settlement> {
  return mapSettlement(await nestFetch<NestSettlement>(`${SETTLEMENTS}/${id}`));
}

export async function createSettlement(input: SettlementDraftInput): Promise<Settlement> {
  const amount = parseSettlementAmount(input.amount);
  if (amount === null) throw new Error("Enter an amount greater than zero.");
  const notes = text(input.breakdown);
  const paymentMethod = text(input.paymentMethod);
  const created = await nestFetch<NestSettlement>(SETTLEMENTS, idempotent({
    method: "POST",
    body: JSON.stringify({
      claimReference: input.claimId.trim(),
      payeeName: input.payee.trim(),
      payeeType: payeeType(input.kind),
      ...(paymentMethod ? { paymentMethod } : {}),
      amount,
      ...(notes ? { notes } : {}),
    }),
  }));
  return mapSettlement(created);
}

export async function submitSettlement(id: string, note?: string): Promise<Settlement> {
  const trimmed = text(note);
  return mapSettlement(await post(`${SETTLEMENTS}/${id}/submit`, trimmed ? { note: trimmed } : {}));
}

export async function approveSettlement(id: string, note?: string): Promise<Settlement> {
  const trimmed = text(note);
  return mapSettlement(
    await post(`${SETTLEMENTS}/${id}/approve`, trimmed ? { note: trimmed } : {}, true)
  );
}

export async function returnSettlement(id: string, reason: string): Promise<Settlement> {
  return mapSettlement(await post(`${SETTLEMENTS}/${id}/return`, { reason: reason.trim() }));
}

export async function processSettlementPayment(id: string): Promise<Settlement> {
  return mapSettlement(await post(`${SETTLEMENTS}/${id}/process`, undefined, true));
}

export async function retrySettlementPayment(id: string): Promise<Settlement> {
  return mapSettlement(await post(`${SETTLEMENTS}/${id}/retry`, undefined, true));
}

export async function reverseSettlement(id: string, reason: string): Promise<Settlement> {
  return mapSettlement(await post(`${SETTLEMENTS}/${id}/reverse`, { reason: reason.trim() }, true));
}
