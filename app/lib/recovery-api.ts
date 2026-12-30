import { nestFetch, nestFetchBlob } from "@/app/lib/nest-fetch";
import type {
  RecoveryCase,
  RecoveryStatus,
} from "@/app/lib/staff-workflow-core";

const CASES = "/api/v1/recovery/cases";
const TENDERS = "/api/v1/salvage/tenders";

const STATUS: Record<string, RecoveryStatus> = {
  OPEN: "Open",
  NOTICE: "Notice sent",
  PARTIAL: "Partial",
  COLLECTED: "Collected",
  WRITTEN_OFF: "Written off",
  CLOSED: "Closed",
};

export type NestRecoveryCase = {
  id: string;
  insurerId: string;
  claimReference: string;
  settlementReference: string | null;
  liablePartyName: string;
  liablePartyContact: string | null;
  amountToRecover: string;
  collectedAmount: string;
  currency: string;
  status: string;
  notes: string | null;
  noticeReference: string | null;
  writeOffReason: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
};

type RecoveryList = { items: NestRecoveryCase[] };
type RecordedCollection = { recoveryCase: NestRecoveryCase };

export type RecoveryDraftInput = {
  claimId: string;
  thirdParty: string;
  amountToRecover: number;
  correspondence?: string;
  counterpartyKind?: "ACCISURE" | "EXTERNAL";
  counterpartyCompanyId?: string;
  officialEmail?: string;
};

export type RecoveryCounterparty = {
  id: string;
  legalName: string;
  tradeName: string | null;
};

export type IncomingRecoveryDemand = {
  id: string;
  senderCompanyId: string;
  senderCompanyName: string;
  claimReference: string;
  amountToRecover: string;
  currency: string;
  status: string;
  notes: string | null;
  noticeReference: string | null;
  demandDeliveredAt: string | null;
};

function idempotent(init: RequestInit = {}): RequestInit {
  const headers = new Headers(init.headers);
  headers.set("Idempotency-Key", crypto.randomUUID());
  return { ...init, headers };
}

function text(value?: string | null): string {
  return value?.trim() ?? "";
}

function optional(value?: string | null): string | undefined {
  const trimmed = text(value);
  return trimmed ? trimmed : undefined;
}

export function mapRecoveryCase(row: NestRecoveryCase): RecoveryCase {
  const correspondence = [
    text(row.notes),
    row.noticeReference ? `Notice ${row.noticeReference}` : "",
    row.writeOffReason ? `Written off: ${row.writeOffReason}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    id: row.id,
    insurerId: row.insurerId,
    claimId: row.claimReference,
    thirdParty: row.liablePartyName,
    amountToRecover: Number(row.amountToRecover),
    amountReceived: Number(row.collectedAmount),
    correspondence,
    status: STATUS[row.status] ?? "Open",
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    createdBy: row.createdById,
  };
}

export async function listRecoveryCases(): Promise<RecoveryCase[]> {
  const page = await nestFetch<RecoveryList>(`${CASES}?limit=100`);
  return page.items.map(mapRecoveryCase);
}

export async function createRecoveryCase(
  input: RecoveryDraftInput
): Promise<RecoveryCase> {
  const created = await nestFetch<NestRecoveryCase>(
    CASES,
    idempotent({
      method: "POST",
      body: JSON.stringify({
        claimReference: input.claimId.trim(),
        counterpartyKind: input.counterpartyKind ?? "EXTERNAL",
        amountToRecover: input.amountToRecover,
        ...(input.counterpartyKind === "ACCISURE"
          ? { counterpartyCompanyId: input.counterpartyCompanyId }
          : {
              liablePartyName: input.thirdParty.trim(),
              liablePartyContact: (input.officialEmail ?? "").trim(),
            }),
        ...(optional(input.correspondence)
          ? { notes: optional(input.correspondence) }
          : {}),
      }),
    })
  );
  return mapRecoveryCase(created);
}

async function act(id: string, action: string, body: Record<string, unknown>) {
  return nestFetch<NestRecoveryCase>(
    `${CASES}/${id}/${action}`,
    idempotent({ method: "POST", body: JSON.stringify(body) })
  );
}

export async function issueRecoveryNotice(id: string, note?: string) {
  const reason = optional(note);
  await act(id, "notice", reason ? { note: reason } : {});
}

export async function listRecoveryCounterparties(): Promise<RecoveryCounterparty[]> {
  return nestFetch<RecoveryCounterparty[]>("/api/v1/recovery/counterparties");
}

export async function listIncomingRecoveryDemands(): Promise<IncomingRecoveryDemand[]> {
  return nestFetch<IncomingRecoveryDemand[]>("/api/v1/recovery/incoming");
}

export async function getIncomingRecoveryDemand(
  id: string
): Promise<IncomingRecoveryDemand> {
  return nestFetch<IncomingRecoveryDemand>(`/api/v1/recovery/incoming/${id}`);
}

export function downloadRecoveryDemandPdf(
  id: string,
  scope: "sender" | "incoming" = "sender"
): Promise<Blob> {
  const path =
    scope === "incoming"
      ? `/api/v1/recovery/incoming/${id}/pdf`
      : `${CASES}/${id}/pdf`;
  return nestFetchBlob(path);
}

export async function recordRecoveryCollection(
  id: string,
  input: { amount: number; reference: string; note?: string }
): Promise<RecoveryCase> {
  const note = optional(input.note);
  const result = await nestFetch<RecordedCollection>(
    `${CASES}/${id}/collections`,
    idempotent({
      method: "POST",
      body: JSON.stringify({
        amount: input.amount,
        reference: input.reference.trim(),
        ...(note ? { note } : {}),
      }),
    })
  );
  return mapRecoveryCase(result.recoveryCase);
}

export async function writeOffRecoveryCase(id: string, reason: string) {
  await act(id, "write-off", { reason: reason.trim() });
}

export async function closeRecoveryCase(id: string, note?: string) {
  const reason = optional(note);
  await act(id, "close", reason ? { note: reason } : {});
}

/* ------------------------------ Salvage tenders ------------------------------ */

export type SalvageTenderStatus = "Open" | "Awarded" | "Closed";

export type SalvageTenderRow = {
  id: string;
  insurerId: string;
  claimRef: string;
  title: string;
  vehicleSummary: string;
  reservePrice: string;
  closingDate: string;
  awardedTo: string;
  awardedAmount: string;
  status: SalvageTenderStatus;
};

export type NestSalvageTender = {
  id: string;
  insurerId: string;
  claimReference: string | null;
  title: string;
  salvageItemDescription: string;
  vehicleRegistration: string | null;
  reservePrice: string | null;
  currency: string;
  status: string;
  closingDate: string | null;
  awardedTo: string | null;
  awardedAmount: string | null;
};

type TenderList = { items: NestSalvageTender[] };

const TENDER_STATUS: Record<string, SalvageTenderStatus> = {
  OPEN: "Open",
  AWARDED: "Awarded",
  CLOSED: "Closed",
};

function money(amount: string | null, currency: string): string {
  return amount ? `${currency} ${amount}` : "—";
}

export function mapSalvageTender(row: NestSalvageTender): SalvageTenderRow {
  return {
    id: row.id,
    insurerId: row.insurerId,
    claimRef: row.claimReference ?? "—",
    title: row.title,
    vehicleSummary: row.vehicleRegistration
      ? `${row.title} (${row.vehicleRegistration})`
      : row.title,
    reservePrice: money(row.reservePrice, row.currency),
    closingDate: row.closingDate ? row.closingDate.slice(0, 10) : "—",
    awardedTo: row.awardedTo ?? "",
    awardedAmount: row.awardedAmount ? money(row.awardedAmount, row.currency) : "",
    status: TENDER_STATUS[row.status] ?? "Open",
  };
}

export async function listSalvageTenders(): Promise<SalvageTenderRow[]> {
  const page = await nestFetch<TenderList>(`${TENDERS}?limit=100`);
  return page.items.map(mapSalvageTender);
}

export type SalvageTenderDraftInput = {
  claimRef: string;
  vehicleSummary: string;
  reservePrice: string;
  closingDate: string;
};

/** "ETB 450,000" or "450000.50" -> 450000.5; null when there is no positive number. */
export function parseTenderAmount(raw: string): number | null {
  const match = raw.replace(/,/g, "").match(/\d+(?:\.\d+)?/);
  if (!match) return null;
  const amount = Number(match[0]);
  return Number.isFinite(amount) && amount > 0
    ? Math.round(amount * 100) / 100
    : null;
}

export async function createSalvageTender(
  input: SalvageTenderDraftInput
): Promise<SalvageTenderRow> {
  const summary = input.vehicleSummary.trim();
  const reserve = parseTenderAmount(input.reservePrice);
  const closing = input.closingDate.trim();
  const created = await nestFetch<NestSalvageTender>(
    TENDERS,
    idempotent({
      method: "POST",
      body: JSON.stringify({
        title: summary.slice(0, 200),
        salvageItemDescription: summary,
        ...(optional(input.claimRef)
          ? { claimReference: optional(input.claimRef) }
          : {}),
        ...(reserve !== null ? { reservePrice: reserve } : {}),
        ...(closing ? { closingDate: closing } : {}),
      }),
    })
  );
  return mapSalvageTender(created);
}

export async function closeSalvageTender(id: string, note?: string) {
  const reason = optional(note);
  await nestFetch<NestSalvageTender>(
    `${TENDERS}/${id}/close`,
    idempotent({
      method: "POST",
      body: JSON.stringify(reason ? { note: reason } : {}),
    })
  );
}

export async function awardSalvageTender(
  id: string,
  input: { awardedTo: string; awardedAmount: number; note?: string }
) {
  const note = optional(input.note);
  await nestFetch<NestSalvageTender>(
    `${TENDERS}/${id}/award`,
    idempotent({
      method: "POST",
      body: JSON.stringify({
        awardedTo: input.awardedTo.trim(),
        awardedAmount: input.awardedAmount,
        ...(note ? { note } : {}),
      }),
    })
  );
}
