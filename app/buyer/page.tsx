"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  Button,
  DataTable,
  type DataTableColumn,
  PageHeader,
  TextArea,
  TextInput,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { nestErrorMessage } from "@/app/lib/nest-fetch";
import {
  getOwnSalvageBuyer,
  listBuyerTenders,
  submitBuyerBid,
  type BuyerTenderRow,
  type SalvageBuyerRow,
} from "@/app/lib/salvage-buyer-api";
import { BuyerGuard } from "./_components/BuyerGuard";

export default function BuyerTendersPage() {
  const { showToast } = useToast();
  const [buyer, setBuyer] = useState<SalvageBuyerRow | null>(null);
  const [rows, setRows] = useState<BuyerTenderRow[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const selected = rows.find((row) => row.id === selectedId) ?? rows[0];

  async function load() {
    try {
      const [profile, tenders] = await Promise.all([getOwnSalvageBuyer(), listBuyerTenders()]);
      setBuyer(profile);
      setRows(tenders);
      setError("");
    } catch (caught) {
      setError(nestErrorMessage(caught));
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const columns: DataTableColumn<BuyerTenderRow>[] = [
    {
      key: "title",
      header: "Salvage lot",
      render: (row) => (
        <button type="button" className="text-left" onClick={() => setSelectedId(row.id)}>
          <p className="font-semibold text-navy">{row.title}</p>
          <p className="text-xs text-navy/55">{row.salvageItemDescription}</p>
        </button>
      ),
    },
    {
      key: "vehicle",
      header: "Vehicle",
      render: (row) => <span className="text-xs text-navy/65">{row.vehicleRegistration ?? "—"}</span>,
    },
    {
      key: "closing",
      header: "Closes",
      render: (row) => (
        <span className="text-xs text-navy/65">
          {row.closingDate ? row.closingDate.slice(0, 10) : "—"}
        </span>
      ),
    },
    {
      key: "bid",
      header: "Your bid",
      render: (row) => (
        <span className="text-xs font-semibold text-navy">
          {row.ownBidAmount ? `${row.currency} ${row.ownBidAmount}` : "No bid yet"}
        </span>
      ),
    },
  ];

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!selected || busy) return;
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      showToast({ type: "error", title: "Check the bid", message: "Enter an amount greater than zero." });
      return;
    }
    setBusy(true);
    try {
      await submitBuyerBid(selected.id, { amount: value, note: note.trim() || undefined });
      showToast({ type: "success", title: "Bid submitted", message: selected.title });
      setAmount("");
      setNote("");
      await load();
    } catch (caught) {
      showToast({ type: "error", title: "Bid not submitted", message: nestErrorMessage(caught) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <BuyerGuard breadcrumbs={[{ label: "Salvage lots" }]}>
      <div className="space-y-5">
        <PageHeader
          title="Open salvage lots"
          description="Bid on total-loss vehicles published by the insurance company. Other buyers cannot see your amount."
        />
        {error ? <p className={`${panel} p-4 text-sm text-navy`}>{error}</p> : null}
        {buyer ? (
          <p className="text-sm text-navy/70">
            Signed in as {buyer.name}. Status: {buyer.status}.
          </p>
        ) : null}
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(row) => row.id}
          emptyTitle="No open salvage lots"
          emptyDescription="Open lots from your insurance company appear here."
        />
        {selected ? (
          <form onSubmit={onSubmit} className={`${panel} grid gap-3 p-5 sm:grid-cols-2`}>
            <div className="sm:col-span-2">
              <h2 className="text-sm font-semibold text-navy">Bid on {selected.title}</h2>
            </div>
            <TextInput
              label="Bid amount (ETB)"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
            />
            <div className="sm:col-span-2">
              <TextArea
                label="Note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                rows={3}
              />
            </div>
            <div>
              <Button type="submit" loading={busy}>
                Submit bid
              </Button>
            </div>
          </form>
        ) : null}
      </div>
    </BuyerGuard>
  );
}
