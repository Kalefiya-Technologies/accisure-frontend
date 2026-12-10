"use client";

import React, { useMemo, useState, useSyncExternalStore } from "react";
import { Gavel, Plus, X } from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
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
import { isRealInsurerScope } from "@/app/lib/insurer-scope";
import { useStaffInsurerScope } from "@/app/lib/use-staff-insurer";

type TenderStatus = "Open" | "Under Evaluation" | "Awarded" | "Closed";

interface SalvageTender {
  id: string;
  insurerId?: string;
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
  const canManage = hasPermission("tender:manage");

  const allTenders = useSyncExternalStore(
    subscribeTenders,
    readStoredTenders,
    () => EMPTY_TENDERS
  );
  const tenders = useMemo(() => {
    if (!insurerScope) return allTenders;
    if (!isRealInsurerScope(insurerScope)) return EMPTY_TENDERS;
    return allTenders.filter((item) => item.insurerId === insurerScope);
  }, [allTenders, insurerScope]);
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
    if (!canManage) return;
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
    if (!canManage || !bidTarget) return;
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
      header: "Leading Bid",
      render: (t) => (
        <div>
          <p className="text-xs font-semibold text-navy">{t.topBidder}</p>
          <p className="text-xs text-navy/60">
            {t.topBidAmount} ({t.bidCount} {t.bidCount === 1 ? "bid" : "bids"})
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
            {t.status !== "Awarded" && t.status !== "Closed" && (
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
            {t.bidCount > 0 &&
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
          <PageHeader
            title="Salvage Tenders"
            description="Publish total-loss salvage vehicles, collect buyer bids, and award salvage lots."
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                <Gavel className="h-3.5 w-3.5" />
                Salvage operations
              </span>
            }
            actions={
              canManage ? (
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
                options={TENDER_STATUS_OPTIONS}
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
                    Record Bid for {bidTarget.id}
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
              <TextInput
                label="Buyer / Bidder Name"
                required
                placeholder="Addis Auto Salvage Ltd."
                value={bidderName}
                onChange={(e) => setBidderName(e.target.value)}
              />
              <TextInput
                label="Bid Amount"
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
                  Save Bid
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
      </AppShell>
    </RoleGuard>
  );
}
