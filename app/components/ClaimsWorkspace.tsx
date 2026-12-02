"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FilePlus2,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";

export type ClaimStatus =
  | "Approved"
  | "In Review"
  | "AI Assessed"
  | "Action Required";

export interface ClaimRecord {
  id: string;
  policyholder: string;
  policyNumber: string;
  incidentType: string;
  submittedAt: string;
  estimatedPayout: string;
  aiConfidence: number;
  status: ClaimStatus;
  summary: string;
  nextStep: string;
}

const INITIAL_CLAIMS: ClaimRecord[] = [
  {
    id: "CLM-9482",
    policyholder: "Maya Lin",
    policyNumber: "ACS-88412",
    incidentType: "Rear-End Collision",
    submittedAt: "Today, 09:40 AM",
    estimatedPayout: "$3,450",
    aiConfidence: 96,
    status: "Approved",
    summary:
      "Repair estimate verified against partner body shop invoice and telemetry impact log.",
    nextStep: "Instant ACH disbursement scheduled for today.",
  },
  {
    id: "CLM-9479",
    policyholder: "Marcus Vance",
    policyNumber: "ACS-63019",
    incidentType: "Workplace Slip & Fall",
    submittedAt: "Today, 08:15 AM",
    estimatedPayout: "$1,820",
    aiConfidence: 88,
    status: "AI Assessed",
    summary:
      "AI triage extracted medical receipt totals and matched policy tier coverage automatically.",
    nextStep: "Ready for one-click adjuster sign-off.",
  },
  {
    id: "CLM-9475",
    policyholder: "Elena Rostova",
    policyNumber: "ACS-51904",
    incidentType: "Windshield & Sensor Damage",
    submittedAt: "Yesterday, 04:50 PM",
    estimatedPayout: "$1,140",
    aiConfidence: 79,
    status: "In Review",
    summary:
      "ADAS calibration quote requires manual verification against regional labor rates.",
    nextStep: "Assigned to senior claims specialist (SLA: 4h remaining).",
  },
  {
    id: "CLM-9471",
    policyholder: "Devon Brooks",
    policyNumber: "ACS-40277",
    incidentType: "Side-Impact Parking Incident",
    submittedAt: "Yesterday, 11:20 AM",
    estimatedPayout: "$4,690",
    aiConfidence: 64,
    status: "Action Required",
    summary:
      "Uploaded police report PDF is missing page 2 and driver signature verification.",
    nextStep: "Notify policyholder to re-upload missing document page.",
  },
];

const STATUS_META: Record<
  ClaimStatus,
  {
    badgeClass: string;
    dotClass: string;
    icon: typeof CheckCircle2;
  }
> = {
  Approved: {
    badgeClass: "bg-success/12 text-success border border-success/30",
    dotClass: "bg-success",
    icon: CheckCircle2,
  },
  "In Review": {
    badgeClass: "bg-warning/15 text-navy border border-warning/45",
    dotClass: "bg-warning",
    icon: Clock,
  },
  "AI Assessed": {
    badgeClass: "bg-accent/15 text-navy border border-accent/40",
    dotClass: "bg-accent",
    icon: Sparkles,
  },
  "Action Required": {
    badgeClass: "bg-error/12 text-error border border-error/35",
    dotClass: "bg-error",
    icon: AlertCircle,
  },
};

const FILTER_TABS: Array<"All" | ClaimStatus> = [
  "All",
  "Approved",
  "AI Assessed",
  "In Review",
  "Action Required",
];

/** Interactive claims queue, live AI triage inspector, and quick claim submission drawer. */
export default function ClaimsWorkspace() {
  const [claims, setClaims] = useState<ClaimRecord[]>(INITIAL_CLAIMS);
  const [activeFilter, setActiveFilter] = useState<"All" | ClaimStatus>("All");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string>(INITIAL_CLAIMS[0].id);
  const [isFormOpen, setIsFormOpen] = useState(false);

  const [newHolder, setNewHolder] = useState("");
  const [newIncident, setNewIncident] = useState("");
  const [newPayout, setNewPayout] = useState("");

  const filteredClaims = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return claims.filter((claim) => {
      const matchesStatus =
        activeFilter === "All" || claim.status === activeFilter;
      const matchesQuery =
        normalized.length === 0 ||
        claim.id.toLowerCase().includes(normalized) ||
        claim.policyholder.toLowerCase().includes(normalized) ||
        claim.incidentType.toLowerCase().includes(normalized);
      return matchesStatus && matchesQuery;
    });
  }, [claims, activeFilter, query]);

  const selectedClaim =
    claims.find((c) => c.id === selectedId) ?? filteredClaims[0] ?? claims[0];

  function updateClaimStatus(id: string, status: ClaimStatus, nextStep: string) {
    setClaims((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status, nextStep } : item
      )
    );
  }

  function handleCreateClaim(e: React.FormEvent) {
    e.preventDefault();
    if (!newHolder.trim() || !newIncident.trim()) return;

    const nextNum = 9483 + claims.length - INITIAL_CLAIMS.length;
    const formattedPayout = newPayout.trim()
      ? newPayout.trim().startsWith("$")
        ? newPayout.trim()
        : `$${newPayout.trim()}`
      : "$1,500";

    const created: ClaimRecord = {
      id: `CLM-${nextNum}`,
      policyholder: newHolder.trim(),
      policyNumber: `ACS-${71000 + nextNum}`,
      incidentType: newIncident.trim(),
      submittedAt: "Just now",
      estimatedPayout: formattedPayout,
      aiConfidence: 91,
      status: "AI Assessed",
      summary:
        "Submitted through AcciSure instant portal. AI coverage verification completed.",
      nextStep: "Awaiting final confirmation or instant payout approval.",
    };

    setClaims((prev) => [created, ...prev]);
    setSelectedId(created.id);
    setActiveFilter("All");
    setNewHolder("");
    setNewIncident("");
    setNewPayout("");
    setIsFormOpen(false);
  }

  return (
    <section id="claims" className="space-y-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-navy">
            Live Claims &amp; Triage Queue
          </h2>
          <p className="text-sm text-navy/70">
            Filter active incidents, review AI confidence scores, and resolve
            flagged items.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsFormOpen((open) => !open)}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-card shadow-sm transition hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-primary/40"
        >
          <FilePlus2 className="h-4 w-4" />
          {isFormOpen ? "Close Claim Form" : "File Instant Claim"}
        </button>
      </div>

      {isFormOpen && (
        <form
          onSubmit={handleCreateClaim}
          className="rounded-2xl border border-primary/25 bg-card p-5 shadow-sm"
        >
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary/12 text-primary">
                <FilePlus2 className="h-4 w-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-navy">
                  New Accident Claim Intake
                </h3>
                <p className="text-xs text-navy/65">
                  Automatically scored by AcciSure AI Triage upon submission.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              aria-label="Close form"
              className="rounded-lg p-1.5 text-navy/60 transition hover:bg-page hover:text-navy"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1 text-xs font-medium text-navy">
              <span>Policyholder Name</span>
              <input
                type="text"
                required
                value={newHolder}
                onChange={(e) => setNewHolder(e.target.value)}
                placeholder="e.g. Jordan Patel"
                className="w-full rounded-xl border border-navy/15 bg-page px-3 py-2 text-sm text-navy placeholder:text-navy/45 focus:border-primary focus:bg-card focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-navy">
              <span>Incident Type</span>
              <input
                type="text"
                required
                value={newIncident}
                onChange={(e) => setNewIncident(e.target.value)}
                placeholder="e.g. Minor Bumper Collision"
                className="w-full rounded-xl border border-navy/15 bg-page px-3 py-2 text-sm text-navy placeholder:text-navy/45 focus:border-primary focus:bg-card focus:outline-none"
              />
            </label>
            <label className="block space-y-1 text-xs font-medium text-navy">
              <span>Estimated Payout</span>
              <input
                type="text"
                value={newPayout}
                onChange={(e) => setNewPayout(e.target.value)}
                placeholder="e.g. $2,200"
                className="w-full rounded-xl border border-navy/15 bg-page px-3 py-2 text-sm text-navy placeholder:text-navy/45 focus:border-primary focus:bg-card focus:outline-none"
              />
            </label>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="rounded-xl border border-navy/15 bg-card px-4 py-2 text-xs font-semibold text-navy transition hover:bg-page"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-card transition hover:bg-primary/90"
            >
              Submit &amp; Run AI Triage
            </button>
          </div>
        </form>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-navy/10 bg-card p-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {FILTER_TABS.map((tab) => {
            const active = activeFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveFilter(tab)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-navy text-card shadow-xs"
                    : "bg-page text-navy/75 hover:text-navy"
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy/45" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ID, holder, incident..."
            className="w-full rounded-xl border border-navy/12 bg-page py-1.5 pl-9 pr-3 text-sm text-navy placeholder:text-navy/45 focus:border-primary focus:bg-card focus:outline-none"
          />
        </div>
      </div>

      {/* Claims Grid + Inspector */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          {filteredClaims.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-navy/20 bg-card p-8 text-center">
              <p className="text-sm font-medium text-navy">
                No claims match your current filter.
              </p>
              <p className="mt-1 text-xs text-navy/65">
                Reset the search query or switch back to All claims.
              </p>
            </div>
          ) : (
            filteredClaims.map((claim) => {
              const meta = STATUS_META[claim.status];
              const StatusIcon = meta.icon;
              const isSelected = selectedClaim?.id === claim.id;

              return (
                <button
                  key={claim.id}
                  type="button"
                  onClick={() => setSelectedId(claim.id)}
                  className={`w-full rounded-2xl border bg-card p-4 text-left transition ${
                    isSelected
                      ? "border-primary ring-2 ring-primary/15 shadow-sm"
                      : "border-navy/10 hover:border-primary/40"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-primary">
                          {claim.id}
                        </span>
                        <span className="text-xs text-navy/45">&bull;</span>
                        <span className="text-xs text-navy/65">
                          {claim.policyNumber}
                        </span>
                      </div>
                      <h3 className="mt-1 text-base font-semibold text-navy">
                        {claim.incidentType}
                      </h3>
                      <p className="text-xs text-navy/70">
                        {claim.policyholder} &middot; {claim.submittedAt}
                      </p>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${meta.badgeClass}`}
                    >
                      <StatusIcon className="h-3.5 w-3.5" />
                      {claim.status}
                    </span>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-4 border-t border-navy/8 pt-3">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-medium text-navy/70">
                        AI Confidence
                      </span>
                      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-page">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${claim.aiConfidence}%` }}
                        />
                      </div>
                      <span className="font-mono font-semibold text-navy">
                        {claim.aiConfidence}%
                      </span>
                    </div>

                    <div className="text-right">
                      <span className="text-xs text-navy/60">Est. Payout </span>
                      <span className="font-mono text-sm font-bold text-navy">
                        {claim.estimatedPayout}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Selected Claim Inspector */}
        {selectedClaim && (
          <aside className="rounded-2xl border border-navy/10 bg-card p-5 shadow-xs lg:col-span-5 lg:sticky lg:top-6 lg:self-start">
            <div className="flex items-start justify-between gap-3 border-b border-navy/10 pb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-md bg-navy px-2 py-0.5 font-mono text-xs font-semibold text-card">
                  <ShieldCheck className="h-3.5 w-3.5 text-success" />
                  {selectedClaim.id}
                </span>
                <h3 className="mt-2 text-lg font-semibold text-navy">
                  {selectedClaim.incidentType}
                </h3>
                <p className="text-xs text-navy/70">
                  Policyholder: {selectedClaim.policyholder} (
                  {selectedClaim.policyNumber})
                </p>
              </div>
              <div className="text-right">
                <p className="text-xs text-navy/60">Estimated Payout</p>
                <p className="font-mono text-xl font-bold text-primary">
                  {selectedClaim.estimatedPayout}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-accent/30 bg-accent/10 p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-navy">
                  <Sparkles className="h-4 w-4 text-accent" />
                  AcciSure AI Assessment ({selectedClaim.aiConfidence}% match)
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-navy/85">
                  {selectedClaim.summary}
                </p>
              </div>

              <div className="rounded-xl bg-page p-3.5">
                <p className="text-xs font-semibold uppercase tracking-wide text-navy/60">
                  Recommended Next Step
                </p>
                <p className="mt-1 text-sm font-medium text-navy">
                  {selectedClaim.nextStep}
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <p className="text-xs font-semibold text-navy/70">
                  Update Claim Decision
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() =>
                      updateClaimStatus(
                        selectedClaim.id,
                        "Approved",
                        "Approved for instant payout via AcciSure Express."
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-success px-3 py-2 text-xs font-semibold text-card transition hover:bg-success/90"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateClaimStatus(
                        selectedClaim.id,
                        "In Review",
                        "Queued for manual adjuster verification."
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-warning px-3 py-2 text-xs font-semibold text-navy transition hover:bg-warning/90"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    Hold Review
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      updateClaimStatus(
                        selectedClaim.id,
                        "Action Required",
                        "Flagged for missing claimant documentation."
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-error px-3 py-2 text-xs font-semibold text-card transition hover:bg-error/90"
                  >
                    <AlertCircle className="h-3.5 w-3.5" />
                    Flag Issue
                  </button>
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>
    </section>
  );
}
