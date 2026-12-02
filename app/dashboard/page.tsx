"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FilePlus2,
  ShieldCheck,
  Sparkles,
  Users,
  Wrench,
} from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  DataTable,
  DataTableColumn,
  PageHeader,
  Pagination,
  SearchInput,
  StatusBadge,
} from "@/app/components/ui";

interface DashboardClaimRow {
  id: string;
  vehicle: string;
  owner: string;
  incidentType: string;
  date: string;
  estimate: string;
  aiConfidence: number;
  status: "Approved" | "AI Assessed" | "In Review" | "Action Required";
}

const RECENT_CLAIMS: DashboardClaimRow[] = [
  {
    id: "CLM-9482",
    vehicle: "2024 Polestar 2",
    owner: "Maya Lin",
    incidentType: "Rear-End Collision",
    date: "2026-12-01",
    estimate: "$3,450",
    aiConfidence: 96,
    status: "Approved",
  },
  {
    id: "CLM-9479",
    vehicle: "2023 Volvo XC40 Recharge",
    owner: "Marcus Vance",
    incidentType: "Side Mirror & Door Dent",
    date: "2026-12-01",
    estimate: "$1,820",
    aiConfidence: 88,
    status: "AI Assessed",
  },
  {
    id: "CLM-9475",
    vehicle: "2025 Hyundai Ioniq 5",
    owner: "Elena Rostova",
    incidentType: "Windshield & ADAS Sensor",
    date: "2026-11-30",
    estimate: "$1,140",
    aiConfidence: 79,
    status: "In Review",
  },
  {
    id: "CLM-9471",
    vehicle: "2022 Tesla Model 3",
    owner: "Devon Brooks",
    incidentType: "Parking Side-Impact",
    date: "2026-11-29",
    estimate: "$4,690",
    aiConfidence: 64,
    status: "Action Required",
  },
  {
    id: "CLM-9468",
    vehicle: "2024 Kia EV6",
    owner: "Maya Lin",
    incidentType: "Front Bumper Scrape",
    date: "2026-11-27",
    estimate: "$980",
    aiConfidence: 93,
    status: "Approved",
  },
];

export default function DashboardPage() {
  const { currentUser, hasPermission, accounts } = useAuth();
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return RECENT_CLAIMS.filter((row) => {
      if (!q) return true;
      return (
        row.id.toLowerCase().includes(q) ||
        row.vehicle.toLowerCase().includes(q) ||
        row.owner.toLowerCase().includes(q) ||
        row.incidentType.toLowerCase().includes(q)
      );
    });
  }, [query]);

  const pageSize = 4;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const columns: DataTableColumn<DashboardClaimRow>[] = [
    {
      key: "id",
      header: "Claim ID",
      sortable: true,
      sortValue: (r) => r.id,
      render: (r) => (
        <span className="font-mono text-xs font-semibold text-primary">
          {r.id}
        </span>
      ),
    },
    {
      key: "vehicle",
      header: "Vehicle & Incident",
      sortable: true,
      sortValue: (r) => r.vehicle,
      render: (r) => (
        <div>
          <p className="font-semibold text-navy">{r.incidentType}</p>
          <p className="text-xs text-navy/60">
            {r.vehicle} &middot; {r.owner}
          </p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Reported",
      sortable: true,
      sortValue: (r) => r.date,
      render: (r) => <span className="text-xs text-navy/75">{r.date}</span>,
    },
    {
      key: "estimate",
      header: "Est. Payout",
      align: "right",
      render: (r) => (
        <span className="font-mono text-xs font-bold text-navy">
          {r.estimate}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: "actions",
      header: "Action",
      align: "right",
      render: () => (
        <Link href="/claims">
          <ActionButton intent="view" size="xs" />
        </Link>
      ),
    },
  ];

  const kpis = [
    {
      label: "Active Motor Claims",
      value: String(RECENT_CLAIMS.length),
      hint: "2 settled this week",
      icon: CheckCircle2,
      tone: "bg-success/12 text-success",
    },
    {
      label: "AI Triage Confidence",
      value: "94.2%",
      hint: "Automated pre-scoring",
      icon: Sparkles,
      tone: "bg-accent/15 text-accent",
    },
    {
      label: "Pending Review SLA",
      value: "3.4 hrs",
      hint: "Within 4h target",
      icon: Clock,
      tone: "bg-warning/20 text-navy",
    },
    {
      label: hasPermission("manage:users")
        ? "Registered Accounts"
        : "Action Alerts",
      value: hasPermission("manage:users")
        ? String(accounts.length)
        : "1",
      hint: hasPermission("manage:users")
        ? `${accounts.filter((a) => a.status === "Pending").length} pending`
        : "Missing PDF page",
      icon: hasPermission("manage:users") ? Users : AlertTriangle,
      tone: hasPermission("manage:users")
        ? "bg-primary/12 text-primary"
        : "bg-error/12 text-error",
    },
  ];

  return (
    <RoleGuard requiredPermission="view:dashboard">
      <AppShell breadcrumbs={[{ label: "Dashboard" }]}>
        <div className="space-y-6">
          <PageHeader
            title={`Welcome back, ${currentUser?.firstName ?? "Member"}`}
            description={`You are signed in as ${currentUser?.role}. Navigation and actions below reflect your authorized permissions.`}
            badge={
              currentUser ? (
                <StatusBadge status={currentUser.status} showDot />
              ) : null
            }
            actions={
              <div className="flex flex-wrap gap-2.5">
                {hasPermission("create:claim") && (
                  <Link
                    href="/claims/new"
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-card shadow-xs transition hover:bg-primary/90"
                  >
                    <FilePlus2 className="h-4 w-4" />
                    File New Claim
                  </Link>
                )}
                {hasPermission("manage:repairs") && (
                  <Link
                    href="/repairs"
                    className="inline-flex items-center gap-2 rounded-xl border border-navy/15 bg-card px-4 py-2.5 text-xs font-semibold text-navy transition hover:bg-page"
                  >
                    <Wrench className="h-4 w-4 text-primary" />
                    Repair Queue
                  </Link>
                )}
                {hasPermission("manage:users") && (
                  <Link
                    href="/admin/users"
                    className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-card transition hover:bg-navy/90"
                  >
                    <Users className="h-4 w-4 text-primary" />
                    Manage Users
                  </Link>
                )}
              </div>
            }
          />

          {/* KPI Grid */}
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {kpis.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="rounded-2xl border border-navy/10 bg-card p-5 shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${kpi.tone}`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-[11px] font-medium text-navy/60">
                      {kpi.hint}
                    </span>
                  </div>
                  <p className="mt-4 text-2xl font-bold tracking-tight text-navy">
                    {kpi.value}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-navy/70">
                    {kpi.label}
                  </p>
                </div>
              );
            })}
          </section>

          {/* Role Permission Overview Card */}
          <section className="rounded-2xl border border-navy/10 bg-card p-5 shadow-2xs">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-sm font-bold text-navy">
                    Active Role Capabilities ({currentUser?.role})
                  </h2>
                  <p className="text-xs text-navy/65">
                    Unauthorized routes and navigation links remain hidden and
                    protected by RoleGuard.
                  </p>
                </div>
              </div>
              <Link
                href="/claims"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
              >
                Open Full Claims Workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </section>

          {/* Recent Claims Table */}
          <section className="space-y-3">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <h2 className="text-base font-bold text-navy">
                Recent Motor Claims Activity
              </h2>
              <SearchInput
                value={query}
                onChange={(val) => {
                  setQuery(val);
                  setPage(1);
                }}
                placeholder="Search claim ID, vehicle, owner..."
                className="w-full sm:w-72"
              />
            </div>

            <DataTable
              data={paged}
              columns={columns}
              keyExtractor={(r) => r.id}
              emptyTitle="No matching claims"
              emptyDescription="Reset your search query to view recent claim activity."
            />

            <Pagination
              currentPage={page}
              totalItems={filtered.length}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          </section>
        </div>
      </AppShell>
    </RoleGuard>
  );
}
