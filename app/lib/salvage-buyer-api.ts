import { nestApiUrl } from "@/app/lib/backend-auth";
import { nestFetch } from "@/app/lib/nest-fetch";

export type SalvageBuyerStatus = "PENDING" | "APPROVED" | "SUSPENDED";

export type SalvageBuyerRow = {
  id: string;
  insurerId: string;
  name: string;
  phone: string;
  contactEmail: string;
  status: SalvageBuyerStatus;
  managerUserId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BuyerTenderRow = {
  id: string;
  title: string;
  salvageItemDescription: string;
  vehicleRegistration: string | null;
  currency: string;
  status: string;
  closingDate: string | null;
  ownBidAmount: string | null;
  ownBidNote: string | null;
};

export type CompanySalvageBid = {
  id: string;
  buyerId: string;
  buyerName: string;
  amount: string;
  note: string;
  submittedAt: string;
};

export function listCompanySalvageBuyers() {
  return nestFetch<SalvageBuyerRow[]>("/api/v1/company/salvage-buyers");
}

export function registerCompanySalvageBuyer(input: {
  name: string;
  phone: string;
  contactEmail: string;
}) {
  return nestFetch<SalvageBuyerRow>("/api/v1/company/salvage-buyers", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export function approveCompanySalvageBuyer(id: string) {
  return nestFetch<SalvageBuyerRow>(`/api/v1/company/salvage-buyers/${id}/approve`, {
    method: "POST",
  });
}

export function listCompanySalvageBids(tenderId: string) {
  return nestFetch<CompanySalvageBid[]>(`/api/v1/salvage/tenders/${tenderId}/bids`);
}

export function getOwnSalvageBuyer() {
  return nestFetch<SalvageBuyerRow>("/api/v1/buyer/me");
}

export function listBuyerTenders() {
  return nestFetch<BuyerTenderRow[]>("/api/v1/buyer/tenders");
}

export function submitBuyerBid(
  tenderId: string,
  input: { amount: number; note?: string }
) {
  return nestFetch<BuyerTenderRow>(`/api/v1/buyer/tenders/${tenderId}/bids`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function claimSalvageBuyerAccount(input: {
  buyerId: string;
  email: string;
  password: string;
  phone: string;
}) {
  const response = await fetch(nestApiUrl("/api/v1/auth/buyer/register"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      body && typeof body === "object" && typeof (body as { message?: unknown }).message === "string"
        ? (body as { message: string }).message
        : "Could not claim the salvage buyer account.";
    throw new Error(message);
  }
  return body as SalvageBuyerRow;
}
