"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ClipboardCheck, ExternalLink, MailCheck, ShieldCheck } from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  DataTable,
  DataTableColumn,
  PageHeader,
  PageLoader,
  Pagination,
  SearchInput,
  SelectDropdown,
  StatusBadge,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { usePlatformOnboarding } from "@/app/context/PlatformOnboardingContext";
import { getLatestLicenceVerification } from "@/app/lib/platform-onboarding-core";
import type { InsurerApplication, InsurerApplicationStatus } from "@/app/lib/platform-onboarding-types";

const STATUS_OPTIONS = [
  { value: "All", label: "All Application Statuses" },
  { value: "Submitted", label: "Submitted" },
  { value: "Under Review", label: "Under Review" },
  { value: "Additional Documents Requested", label: "Additional Documents Requested" },
  { value: "Approved", label: "Approved" },
  { value: "Rejected", label: "Rejected" },
];

function AdminInsurerApplicationsContent() {
  const searchParams = useSearchParams();
  const { state } = usePlatformOnboarding();
  const [query, setQuery] = useState(() => searchParams.get("q") ?? "");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);

  useEffect(() => {
    setQuery(searchParams.get("q") ?? "");
  }, [searchParams]);

  const counts = useMemo(() => {
    const map: Record<InsurerApplicationStatus, number> = {
      Submitted: 0,
      "Under Review": 0,
      "Additional Documents Requested": 0,
      Approved: 0,
      Rejected: 0,
    };
    for (const app of state.applications) {
      map[app.status] += 1;
    }
    return map;
  }, [state.applications]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.applications.filter((app) => {
      const matchesStatus = statusFilter === "All" || app.status === statusFilter;
      const matchesQuery =
        !q ||
        app.id.toLowerCase().includes(q) ||
        app.companyName.toLowerCase().includes(q) ||
        app.registrationNumber.toLowerCase().includes(q) ||
        app.licenceNumber.toLowerCase().includes(q) ||
        app.contactEmail.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [state.applications, query, statusFilter]);

  const pageSize = 8;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const columns: DataTableColumn<InsurerApplication>[] = [
    {
      key: "id",
      header: "Application",
      sortable: true,
      sortValue: (a) => a.id,
      render: (a) => (
        <div>
          <p className="font-mono text-xs font-bold text-primary">{a.id}</p>
          <p className="text-xs text-navy/60">{a.submittedAt.slice(0, 10)}</p>
        </div>
      ),
    },
    {
      key: "company",
      header: "Insurance Company",
      sortable: true,
      sortValue: (a) => a.companyName,
      render: (a) => (
        <div>
          <p className="font-semibold text-navy">{a.companyName}</p>
          <p className="text-xs text-navy/65">
            Reg: {a.registrationNumber} · {a.city}, {a.region}
          </p>
        </div>
      ),
    },
    {
      key: "licence",
      header: "Submitted Licence",
      render: (a) => {
        const latestVer = getLatestLicenceVerification(state, a.id);
        return (
          <div className="space-y-1">
            <p className="font-mono text-xs font-semibold text-midnight">{a.licenceNumber}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              {latestVer ? (
                <StatusBadge status={latestVer.result} showDot />
              ) : (
                <span className="text-xs text-navy/60">Unverified (Manual Check Pending)</span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      key: "contact",
      header: "Contact",
      render: (a) => (
        <div>
          <p className="text-xs font-medium text-navy">{a.contactPersonName}</p>
          <p className="text-xs text-navy/65">{a.contactEmail}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Review Status",
      render: (a) => <StatusBadge status={a.status} showDot />,
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (a) => (
        <Link
          href={`/admin/insurer-applications/${a.id}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-navy/20 bg-card px-3 py-1.5 text-xs font-semibold text-navy transition hover:bg-mist"
        >
          <ClipboardCheck className="h-3.5 w-3.5 text-primary" />
          Review &amp; Verify
        </Link>
      ),
    },
  ];

  return (
    <RoleGuard requiredPermission="user:manage">
      <AppShell
        breadcrumbs={[
          { label: "Administration", href: "/admin/users" },
          { label: "Insurer Applications" },
        ]}
      >
        <div className="space-y-5">
          <PageHeader
            title="Insurer Application Review & Licensing Verification"
            description="Verify company registration, authorization documents, and insurance licences before onboarding an insurance tenant (ACC-PLAT-03)."
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-card">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                ACC-PLAT-03
              </span>
            }
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <Link href="/insurer-apply" target="_blank">
                  <Button variant="outline" size="sm" leftIcon={<ExternalLink className="h-3.5 w-3.5" />}>
                    Public Application Form
                  </Button>
                </Link>
                <Link href="/admin/invitations">
                  <Button variant="primary" size="sm" leftIcon={<MailCheck className="h-3.5 w-3.5" />}>
                    Invitations Console
                  </Button>
                </Link>
              </div>
            }
          />

          <AlertBanner
            type="info"
            title="Manual Licence Verification Mode (MVP)"
            message="Automated regulator licence verification is not enabled in this MVP. AcciSure uses document review and manual verification only and never claims automatic verification unless a real external integration is connected."
          />

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className={`${panel} p-4`}>
              <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">Pending / Under Review</p>
              <p className="mt-1 text-2xl font-bold text-navy">{counts.Submitted + counts["Under Review"]}</p>
            </div>
            <div className={`${panel} p-4`}>
              <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">Docs Requested</p>
              <p className="mt-1 text-2xl font-bold text-warning">{counts["Additional Documents Requested"]}</p>
            </div>
            <div className={`${panel} p-4`}>
              <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">Approved Insurers</p>
              <p className="mt-1 text-2xl font-bold text-success">{counts.Approved}</p>
            </div>
            <div className={`${panel} p-4`}>
              <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">Rejected</p>
              <p className="mt-1 text-2xl font-bold text-error">{counts.Rejected}</p>
            </div>
          </div>

          <div className="grid gap-3 rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs md:grid-cols-12 md:items-end">
            <div className="md:col-span-8">
              <label className="mb-1.5 block text-xs font-semibold text-navy">
                Search Applications
              </label>
              <SearchInput
                value={query}
                onChange={(v) => {
                  setQuery(v);
                  setPage(1);
                }}
                placeholder="Search application ID, company name, registration #, licence #, or email..."
              />
            </div>
            <div className="md:col-span-4">
              <SelectDropdown
                label="Application Status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                options={STATUS_OPTIONS}
              />
            </div>
          </div>

          <DataTable
            data={paged}
            columns={columns}
            keyExtractor={(a) => a.id}
            emptyTitle="No insurer applications match your filter"
            emptyDescription="Applications submitted via the insurer onboarding portal will appear here for review."
          />

          <Pagination
            currentPage={page}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>
      </AppShell>
    </RoleGuard>
  );
}

export default function AdminInsurerApplicationsPage() {
  return (
    <Suspense fallback={<PageLoader label="Loading applications…" />}>
      <AdminInsurerApplicationsContent />
    </Suspense>
  );
}
