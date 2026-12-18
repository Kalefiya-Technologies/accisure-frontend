"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { Gavel, Plus, X } from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  AlertBanner,
  Button,
  ConfirmDialog,
  DataTable,
  DataTableColumn,
  PageHeader,
  Pagination,
  SearchInput,
  SelectDropdown,
  StatusBadge,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { useAuth } from "@/app/context/AuthContext";
import { useInsuranceOps } from "@/app/context/InsuranceOpsContext";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import * as recoveryApi from "@/app/lib/recovery-api";
import type { SalvageTenderRow } from "@/app/lib/recovery-api";
import {
  approveCompanySalvageBuyer,
  listCompanySalvageBids,
  listCompanySalvageBuyers,
  registerCompanySalvageBuyer,
  type CompanySalvageBid,
  type SalvageBuyerRow,
} from "@/app/lib/salvage-buyer-api";
import { isRealInsurerScope } from "@/app/lib/insurer-scope";
import { useStaffInsurerScope } from "@/app/lib/use-staff-insurer";

type TenderStatus = "Open" | "Under Evaluation" | "Awarded" | "Closed";

interface SalvageTender {
  id: string;
  insurerId?: string;
  /** Set for server tenders, which record an award instead of bids. */
  awardedTo?: string;
  claimRef: string;
  vehicleSummary: string;
  reservePrice: string;
  closingDate: string;
  topBidder: string;
  topBidAmount: string;
  bidCount: number;
  status: TenderStatus;
}

const STORAGE_KEY = "accisure_salvage_tenders_v1";
const EMPTY_TENDERS: SalvageTender[] = [];
const tenderListeners = new Set<() => void>();
let cachedTendersRaw: string | null = null;
let cachedTendersList: SalvageTender[] = EMPTY_TENDERS;

const REMOTE_STATUS_OPTIONS = [
  { value: "All", label: "All Tender Statuses" },
  { value: "Open", label: "Open" },
  { value: "Awarded", label: "Awarded" },
  { value: "Closed", label: "Closed" },
];

function fromServer(row: SalvageTenderRow): SalvageTender {
  return {
    id: row.id,
    insurerId: row.insurerId,
    awardedTo: row.awardedTo,
    claimRef: row.claimRef,
    vehicleSummary: row.vehicleSummary,
    reservePrice: row.reservePrice,
    closingDate: row.closingDate,
    topBidder: row.awardedTo || "Not awarded",
    topBidAmount: row.awardedAmount || "—",
    bidCount: 0,
    status: row.status,
  };
}

const TENDER_STATUS_OPTIONS = [
  { value: "All", label: "All Tender Statuses" },
  { value: "Open", label: "Open" },
  { value: "Under Evaluation", label: "Under Evaluation" },
  { value: "Awarded", label: "Awarded" },
  { value: "Closed", label: "Closed" },
];

function readStoredTenders(): SalvageTender[] {
  if (typeof window === "undefined") return EMPTY_TENDERS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_TENDERS;
    if (raw === cachedTendersRaw) return cachedTendersList;
    const parsed = JSON.parse(raw);
    cachedTendersRaw = raw;
    cachedTendersList = Array.isArray(parsed)
      ? (parsed as SalvageTender[])
      : EMPTY_TENDERS;
    return cachedTendersList;
  } catch {
    return EMPTY_TENDERS;
  }
}

function subscribeTenders(listener: () => void) {
  tenderListeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    tenderListeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

export default function SalvageTendersPage() {
  const { hasPermission } = useAuth();
  const insurerScope = useStaffInsurerScope();
  const { showToast } = useToast();
  const { apiMode } = useInsuranceOps();
  const canManage = hasPermission("tender:manage");
  const canCreate = apiMode ? hasPermission("tender:create") : canManage;

  const storedTenders = useSyncExternalStore(
    subscribeTenders,
    readStoredTenders,
    () => EMPTY_TENDERS
  );
  /** Server tenders for a Nest company session; never written to browser storage. */
  const [serverTenders, setServerTenders] = useState<SalvageTender[]>(EMPTY_TENDERS);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const allTenders = apiMode ? serverTenders : storedTenders;

  const loadServerTenders = useCallback(async () => {
    try {
      const rows = await recoveryApi.listSalvageTenders();
      setServerTenders(rows.map(fromServer));
      setLoadError("");
    } catch (error) {
      setLoadError(nestErrorMessage(error));
    }
  }, []);

  useEffect(() => {
    if (!apiMode) return;
    void loadServerTenders();
    void listCompanySalvageBuyers()
      .then(setBuyers)
      .catch((error) => setLoadError(nestErrorMessage(error)));
  }, [apiMode, loadServerTenders]);

  const tenders = useMemo(() => {
    if (apiMode) return allTenders;
    if (!insurerScope) return allTenders;
    if (!isRealInsurerScope(insurerScope)) return EMPTY_TENDERS;
    return allTenders.filter((item) => item.insurerId === insurerScope);
  }, [allTenders, apiMode, insurerScope]);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [claimRef, setClaimRef] = useState("");
  const [vehicleSummary, setVehicleSummary] = useState("");
  const [reservePrice, setReservePrice] = useState("");
  const [closingDate, setClosingDate] = useState("");

  const [bidTarget, setBidTarget] = useState<SalvageTender | null>(null);
  const [bidderName, setBidderName] = useState("");
  const [bidAmount, setBidAmount] = useState("");

  const [awardTarget, setAwardTarget] = useState<SalvageTender | null>(null);
  const [closeTarget, setCloseTarget] = useState<SalvageTender | null>(null);
  const [buyers, setBuyers] = useState<SalvageBuyerRow[]>([]);
  const [buyerName, setBuyerName] = useState("");
  const [buyerPhone, setBuyerPhone] = useState("");
  const [buyerEmail, setBuyerEmail] = useState("");
  const [bidTenderId, setBidTenderId] = useState("");
  const [companyBids, setCompanyBids] = useState<CompanySalvageBid[]>([]);

  async function runServerAction(
    action: () => Promise<unknown>,
    success: { title: string; message: string },
    onDone: () => void
  ) {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      showToast({
        type: "error",
        title: "Salvage tender not saved",
        message: nestErrorMessage(error),
      });
      return;
    } finally {
      setBusy(false);
    }
    showToast({ type: "success", ...success });
    onDone();
    await loadServerTenders();
  }

  function persistTenders(next: SalvageTender[]) {
    if (typeof window !== "undefined") {
      const raw = JSON.stringify(next);
      cachedTendersRaw = raw;
      cachedTendersList = next;
      window.localStorage.setItem(STORAGE_KEY, raw);
    }
    tenderListeners.forEach((listener) => listener());
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tenders.filter((item) => {
      const matchesStatus =
        statusFilter === "All" || item.status === statusFilter;
      const matchesQuery =
        !q ||
        item.id.toLowerCase().includes(q) ||
        item.claimRef.toLowerCase().includes(q) ||
        item.vehicleSummary.toLowerCase().includes(q) ||
        item.topBidder.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [tenders, query, statusFilter]);

  const pageSize = 6;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  function handleCreateTender(e: React.FormEvent) {
    e.preventDefault();
    if (!canCreate || busy) return;
    if (apiMode) {
      if (reservePrice.trim() && recoveryApi.parseTenderAmount(reservePrice) === null) {
        showToast({
          type: "error",
          title: "Check the reserve price",
          message: "Enter the reserve price as a number greater than zero.",
        });
        return;
      }
      void runServerAction(
        () =>
          recoveryApi.createSalvageTender({
            claimRef,
            vehicleSummary,
            reservePrice,
            closingDate,
          }),
        {
          title: "Salvage tender published",
          message: "The tender is open for the award decision.",
        },
        () => {
          setClaimRef("");
          setVehicleSummary("");
          setReservePrice("");
          setClosingDate("");
          setCreateOpen(false);
        }
      );
      return;
    }
    if (insurerScope && !isRealInsurerScope(insurerScope)) return;
    const nextItem: SalvageTender = {
      id: `TND-${String(allTenders.length + 101)}`,
      ...(isRealInsurerScope(insurerScope) ? { insurerId: insurerScope } : {}),
      claimRef: claimRef.trim(),
      vehicleSummary: vehicleSummary.trim(),
      reservePrice: reservePrice.trim(),
      closingDate: closingDate.trim(),
      topBidder: "No bids yet",
      topBidAmount: "—",
      bidCount: 0,
      status: "Open",
    };
    persistTenders([nextItem, ...allTenders]);
    showToast({
      type: "success",
      title: `Salvage tender ${nextItem.id} published`,
      message: "Approved salvage buyers can now submit bids.",
    });
    setClaimRef("");
    setVehicleSummary("");
    setReservePrice("");
    setClosingDate("");
    setCreateOpen(false);
  }

  function handleRecordBid(e: React.FormEvent) {
    e.preventDefault();
    if (!canManage || !bidTarget || busy) return;
    if (apiMode) {
      const amount = recoveryApi.parseTenderAmount(bidAmount);
      if (amount === null) {
        showToast({
          type: "error",
          title: "Check the award amount",
          message: "Enter the winning amount as a number greater than zero.",
        });
        return;
      }
      const target = bidTarget;
      void runServerAction(
        () =>
          recoveryApi.awardSalvageTender(target.id, {
            awardedTo: bidderName,
            awardedAmount: amount,
          }),
        {
          title: "Salvage tender awarded",
          message: `Awarded to ${bidderName.trim()}.`,
        },
        () => {
          setBidderName("");
          setBidAmount("");
          setBidTarget(null);
        }
      );
      return;
    }
    const next = allTenders.map((item) =>
      item.id === bidTarget.id
        ? {
            ...item,
            topBidder: bidderName.trim(),
            topBidAmount: bidAmount.trim(),
            bidCount: item.bidCount + 1,
            status:
              item.status === "Open"
                ? ("Under Evaluation" as TenderStatus)
                : item.status,
          }
        : item
    );
    persistTenders(next);
    showToast({
      type: "success",
      title: `Bid recorded on ${bidTarget.id}`,
      message: `Leading offer from ${bidderName.trim()} (${bidAmount.trim()}).`,
    });
    setBidderName("");
    setBidAmount("");
    setBidTarget(null);
  }

  function handleConfirmAward() {
    if (!canManage || !awardTarget) return;
    const next = allTenders.map((item) =>
      item.id === awardTarget.id
        ? { ...item, status: "Awarded" as TenderStatus }
        : item
    );
    persistTenders(next);
    showToast({
      type: "success",
      title: `Tender ${awardTarget.id} awarded`,
      message: `Salvage lot awarded to ${awardTarget.topBidder}.`,
    });
    setAwardTarget(null);
  }

  const columns: DataTableColumn<SalvageTender>[] = [
    {
      key: "id",
      header: "Tender ID",
      sortable: true,
      sortValue: (t) => t.id,
      render: (t) => (
        <span className="font-mono text-xs font-bold text-primary">{t.id}</span>
      ),
    },
    {
      key: "vehicleSummary",
      header: "Salvage Lot & Claim",
      sortable: true,
      sortValue: (t) => t.vehicleSummary,
      render: (t) => (
        <div>
          <p className="font-semibold text-navy">{t.vehicleSummary}</p>
          <p className="font-mono text-xs text-navy/60">Claim: {t.claimRef}</p>
        </div>
      ),
    },
    {
      key: "topBidder",
      header: apiMode ? "Awarded To" : "Leading Bid",
      render: (t) => (
        <div>
          <p className="text-xs font-semibold text-navy">{t.topBidder}</p>
          <p className="text-xs text-navy/60">
            {apiMode
              ? t.topBidAmount
              : `${t.topBidAmount} (${t.bidCount} ${t.bidCount === 1 ? "bid" : "bids"})`}
          </p>
        </div>
      ),
    },
    {
      key: "closingDate",
      header: "Closing Date",
      sortable: true,
      sortValue: (t) => t.closingDate,
      render: (t) => (
        <span className="font-mono text-xs text-navy/75">{t.closingDate}</span>
      ),
    },
    {
      key: "reservePrice",
      header: "Reserve",
      align: "right",
      render: (t) => (
        <span className="font-mono text-xs font-bold text-navy">
          {t.reservePrice}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (t) => <StatusBadge status={t.status} />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (t) =>
        canManage ? (
          <div className="flex items-center justify-end gap-1.5">
            {!apiMode && t.status !== "Awarded" && t.status !== "Closed" && (
              <ActionButton
                intent="edit"
                size="xs"
                onClick={() => {
                  setBidTarget(t);
                  setBidderName("");
                  setBidAmount("");
                }}
              >
                Record Bid
              </ActionButton>
            )}
            {apiMode && t.status === "Open" && (
              <ActionButton
                intent="cancel"
                size="xs"
                onClick={() => setCloseTarget(t)}
              >
                Close
              </ActionButton>
            )}
            {apiMode && t.status === "Closed" && (
              <ActionButton
                intent="edit"
                size="xs"
                onClick={() => {
                  setBidTarget(t);
                  setBidderName("");
                  setBidAmount("");
                  void listCompanySalvageBids(t.id)
                    .then((bids) => {
                      setCompanyBids(bids);
                      setBidTenderId(t.id);
                      const top = bids[0];
                      if (top) {
                        setBidderName(top.buyerName);
                        setBidAmount(top.amount);
                      }
                    })
                    .catch((error) => setLoadError(nestErrorMessage(error)));
                }}
              >
                Award
              </ActionButton>
            )}
            {!apiMode &&
              t.bidCount > 0 &&
              t.status !== "Awarded" &&
              t.status !== "Closed" && (
                <ActionButton
                  intent="approve"
                  size="xs"
                  onClick={() => setAwardTarget(t)}
                >
                  Award
                </ActionButton>
              )}
          </div>
        ) : (
          <span className="text-xs text-navy/50">Read-only</span>
        ),
    },
  ];

  return (
    <RoleGuard requiredPermission="tender:view">
      <AppShell breadcrumbs={[{ label: "Salvage Tenders" }]}>
        <div className="space-y-5">
          {loadError ? <AlertBanner type="error" message={loadError} /> : null}
          <PageHeader
            title="Salvage Tenders"
            description={
              apiMode
                ? "Publish total-loss salvage vehicles, approve buyers, review bids, and award each salvage lot."
                : "Publish total-loss salvage vehicles, collect buyer bids, and award salvage lots."
            }
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                <Gavel className="h-3.5 w-3.5" />
                Salvage operations
              </span>
            }
            actions={
              canCreate ? (
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={() => setCreateOpen(true)}
                >
                  New Salvage Tender
                </Button>
              ) : null
            }
          />

          <div className="grid gap-3 rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs md:grid-cols-12 md:items-end">
            <div className="md:col-span-7">
              <label className="mb-1.5 block text-xs font-semibold text-navy">
                Search Salvage Tenders
              </label>
              <SearchInput
                value={query}
                onChange={(v) => {
                  setQuery(v);
                  setPage(1);
                }}
                placeholder="Search tender ID, claim ref, vehicle, or bidder..."
              />
            </div>
            <div className="md:col-span-5">
              <SelectDropdown
                label="Filter by Tender Status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                options={apiMode ? REMOTE_STATUS_OPTIONS : TENDER_STATUS_OPTIONS}
              />
            </div>
          </div>

          <DataTable
            data={paged}
            columns={columns}
            keyExtractor={(t) => t.id}
            emptyTitle="No salvage tenders found"
            emptyDescription={
              canManage
                ? "Create a new salvage tender to invite bids on total-loss vehicles."
                : "Salvage tenders published by the Tender Officer will appear here."
            }
          />

          <Pagination
            currentPage={page}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />

          {apiMode ? (
            <div className="grid gap-4 lg:grid-cols-2">
              <form
                className="space-y-3 rounded-2xl border border-navy/10 bg-card p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!canManage || busy) return;
                  setBusy(true);
                  void registerCompanySalvageBuyer({
                    name: buyerName.trim(),
                    phone: buyerPhone.trim(),
                    contactEmail: buyerEmail.trim(),
                  })
                    .then(async () => {
                      setBuyers(await listCompanySalvageBuyers());
                      setBuyerName("");
                      setBuyerPhone("");
                      setBuyerEmail("");
                      showToast({
                        type: "success",
                        title: "Salvage buyer registered",
                        message: "Approve the buyer so they can claim the portal account.",
                      });
                    })
                    .catch((error) =>
                      showToast({
                        type: "error",
                        title: "Buyer not registered",
                        message: nestErrorMessage(error),
                      })
                    )
                    .finally(() => setBusy(false));
                }}
              >
                <h2 className="text-sm font-semibold text-navy">Salvage buyers</h2>
                <TextInput label="Buyer name" value={buyerName} onChange={(e) => setBuyerName(e.target.value)} required />
                <TextInput label="Phone (+251...)" value={buyerPhone} onChange={(e) => setBuyerPhone(e.target.value)} required />
                <TextInput label="Contact email" type="email" value={buyerEmail} onChange={(e) => setBuyerEmail(e.target.value)} required />
                {canManage ? <Button type="submit" size="sm">Register buyer</Button> : null}
                <ul className="space-y-2 text-xs text-navy/75">
                  {buyers.map((buyer) => (
                    <li key={buyer.id} className="flex items-center justify-between gap-2">
                      <span>
                        {buyer.name} · {buyer.status} · {buyer.contactEmail}
                        <span className="block font-mono text-[10px] text-navy/45">{buyer.id}</span>
                      </span>
                      {canManage && buyer.status !== "APPROVED" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            void approveCompanySalvageBuyer(buyer.id)
                              .then(async () => setBuyers(await listCompanySalvageBuyers()))
                              .catch((error) =>
                                showToast({
                                  type: "error",
                                  title: "Buyer not approved",
                                  message: nestErrorMessage(error),
                                })
                              );
                          }}
                        >
                          Approve
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </form>
              <div className="space-y-3 rounded-2xl border border-navy/10 bg-card p-4">
                <h2 className="text-sm font-semibold text-navy">Buyer bids</h2>
                <SelectDropdown
                  label="Tender"
                  value={bidTenderId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setBidTenderId(id);
                    if (!id) {
                      setCompanyBids([]);
                      return;
                    }
                    void listCompanySalvageBids(id)
                      .then(setCompanyBids)
                      .catch((error) => setLoadError(nestErrorMessage(error)));
                  }}
                  options={[
                    { value: "", label: "Select a tender" },
                    ...allTenders.map((tender) => ({
                      value: tender.id,
                      label: `${tender.vehicleSummary} · ${tender.status}`,
                    })),
                  ]}
                />
                {companyBids.length === 0 ? (
                  <p className="text-xs text-navy/55">No bids recorded for this lot yet.</p>
                ) : (
                  <ul className="space-y-1 text-xs text-navy/75">
                    {companyBids.map((bid) => (
                      <li key={bid.id}>
                        {bid.buyerName}: ETB {bid.amount}
                        {bid.note ? ` · ${bid.note}` : ""}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ) : null}
        </div>

        {createOpen && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
            onClick={() => setCreateOpen(false)}
          >
            <form
              onSubmit={handleCreateTender}
              className="w-full max-w-md space-y-4 rounded-3xl border border-navy/12 bg-card p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                <h2 className="text-base font-bold text-navy">
                  Publish Salvage Tender
                </h2>
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg p-1.5 text-navy/55 hover:bg-page"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <TextInput
                label="Claim Reference"
                required
                placeholder="CLM-2026-001"
                value={claimRef}
                onChange={(e) => setClaimRef(e.target.value)}
              />
              <TextInput
                label="Salvage Vehicle Summary"
                required
                placeholder="2022 Toyota Corolla (Front Total Loss)"
                value={vehicleSummary}
                onChange={(e) => setVehicleSummary(e.target.value)}
              />
              <TextInput
                label="Reserve Price"
                required
                placeholder="ETB 450,000"
                value={reservePrice}
                onChange={(e) => setReservePrice(e.target.value)}
              />
              <TextInput
                label="Closing Date"
                type="date"
                required
                value={closingDate}
                onChange={(e) => setClosingDate(e.target.value)}
              />
              <div className="flex justify-end gap-2 pt-2">
                <ActionButton
                  intent="cancel"
                  onClick={() => setCreateOpen(false)}
                />
                <ActionButton intent="save" type="submit">
                  Publish Tender
                </ActionButton>
              </div>
            </form>
          </div>
        )}

        {bidTarget && (
          <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
            onClick={() => setBidTarget(null)}
          >
            <form
              onSubmit={handleRecordBid}
              className="w-full max-w-md space-y-4 rounded-3xl border border-navy/12 bg-card p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-navy/10 pb-3">
                <div>
                  <h2 className="text-base font-bold text-navy">
                    {apiMode ? "Award" : "Record Bid for"} {bidTarget.id}
                  </h2>
                  <p className="text-xs text-navy/65">
                    {bidTarget.vehicleSummary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setBidTarget(null)}
                  className="rounded-lg p-1.5 text-navy/55 hover:bg-page"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {apiMode && companyBids.length > 0 ? (
                <SelectDropdown
                  label="Winning bid"
                  value={
                    companyBids.find(
                      (bid) => bid.buyerName === bidderName && bid.amount === bidAmount
                    )?.id ?? ""
                  }
                  onChange={(e) => {
                    const bid = companyBids.find((row) => row.id === e.target.value);
                    if (!bid) return;
                    setBidderName(bid.buyerName);
                    setBidAmount(bid.amount);
                  }}
                  options={[
                    { value: "", label: "Select a recorded bid" },
                    ...companyBids.map((bid) => ({
                      value: bid.id,
                      label: `${bid.buyerName} · ETB ${bid.amount}`,
                    })),
                  ]}
                />
              ) : null}
              <TextInput
                label="Buyer / Bidder Name"
                required
                placeholder="Addis Auto Salvage Ltd."
                value={bidderName}
                onChange={(e) => setBidderName(e.target.value)}
              />
              <TextInput
                label={apiMode ? "Winning Amount" : "Bid Amount"}
                required
                placeholder="ETB 485,000"
                value={bidAmount}
                onChange={(e) => setBidAmount(e.target.value)}
              />
              <div className="flex justify-end gap-2 pt-2">
                <ActionButton
                  intent="cancel"
                  onClick={() => setBidTarget(null)}
                />
                <ActionButton intent="save" type="submit">
                  {apiMode ? "Award Tender" : "Save Bid"}
                </ActionButton>
              </div>
            </form>
          </div>
        )}

        <ConfirmDialog
          open={Boolean(awardTarget)}
          title={`Award tender ${awardTarget?.id ?? ""}?`}
          description={`Confirm awarding this salvage lot to ${awardTarget?.topBidder ?? ""} for ${awardTarget?.topBidAmount ?? ""}.`}
          confirmLabel="Confirm Award"
          intent="success"
          onConfirm={handleConfirmAward}
          onCancel={() => setAwardTarget(null)}
        />

        <ConfirmDialog
          open={Boolean(closeTarget)}
          title={`Close tender ${closeTarget?.id ?? ""}?`}
          description="Closing ends the tender without an award. This cannot be undone."
          confirmLabel="Close Tender"
          intent="danger"
          onConfirm={() => {
            const target = closeTarget;
            if (!target || busy) return;
            void runServerAction(
              () => recoveryApi.closeSalvageTender(target.id),
              {
                title: `Tender ${target.id} closed`,
                message: "The salvage tender is closed without an award.",
              },
              () => setCloseTarget(null)
            );
          }}
          onCancel={() => setCloseTarget(null)}
        />
      </AppShell>
    </RoleGuard>
  );
}
