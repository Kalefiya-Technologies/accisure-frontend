"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MailPlus, RefreshCw } from "lucide-react";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  AlertBanner,
  Button,
  DataTable,
  type DataTableColumn,
  PageHeader,
  PageLoader,
  Pagination,
  SearchInput,
  SelectDropdown,
  StatusBadge,
  useToast,
} from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { loadBackendTokens } from "@/app/lib/backend-session";
import {
  nestInviteApprovedApplication,
  nestListInvitations,
  tenantErrorMessage,
  type PlatformInvitationRow,
} from "@/app/lib/tenants-api";

const STATUS_OPTIONS = [
  { value: "All", label: "All Invitation Statuses" },
  { value: "Pending", label: "Pending" },
  { value: "Accepted", label: "Activated" },
  { value: "Expired", label: "Expired" },
];

export function NestInvitationsAudit() {
  const { showToast } = useToast();
  const [rows, setRows] = useState<PlatformInvitationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [resendingId, setResendingId] = useState<string | null>(null);

  async function refresh() {
    setError(null);
    const next = await nestListInvitations();
    setRows(next);
  }

  useEffect(() => {
    let cancelled = false;
    async function load() {
      for (let attempt = 0; attempt < 20; attempt += 1) {
        if (loadBackendTokens()?.portal === "PLATFORM") break;
        await new Promise((resolve) => window.setTimeout(resolve, 100));
      }
      if (cancelled) return;
      if (loadBackendTokens()?.portal !== "PLATFORM") {
        setError("Sign in on the platform login page to load emailed invitations.");
        setLoading(false);
        return;
      }
      try {
        const next = await nestListInvitations();
        if (!cancelled) setRows(next);
      } catch (loadError) {
        if (!cancelled) {
          setError(tenantErrorMessage(loadError, "Unable to load invitations."));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const counts = useMemo(() => {
    return {
      pending: rows.filter((row) => row.status === "Pending").length,
      accepted: rows.filter((row) => row.status === "Accepted").length,
      expired: rows.filter((row) => row.status === "Expired").length,
    };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesStatus = statusFilter === "All" || row.status === statusFilter;
      const matchesQuery =
        !q ||
        row.email.toLowerCase().includes(q) ||
        row.recipientName.toLowerCase().includes(q) ||
        row.companyName.toLowerCase().includes(q) ||
        (row.applicationReference ?? "").toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [query, rows, statusFilter]);

  const pageSize = 8;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  async function handleResend(row: PlatformInvitationRow) {
    if (!row.applicationReference) {
      showToast({
        type: "error",
        title: "Invitation not sent",
        message: "This invitation is not linked to an approved application.",
      });
      return;
    }
    setResendingId(row.id);
    try {
      await nestInviteApprovedApplication(row.applicationReference);
      await refresh();
      showToast({
        type: "success",
        title: "Invitation emailed",
        message: `A new invitation and OTP were sent to ${row.email}.`,
      });
    } catch (resendError) {
      showToast({
        type: "error",
        title: "Invitation not sent",
        message: tenantErrorMessage(resendError, "Unable to send the company invitation."),
      });
    } finally {
      setResendingId(null);
    }
  }

  const columns: DataTableColumn<PlatformInvitationRow>[] = [
    {
      key: "recipient",
      header: "Invitee & Company",
      render: (row) => (
        <div>
          <p className="font-semibold text-navy">{row.recipientName}</p>
          <p className="text-xs text-navy/65">{row.email}</p>
          <p className="text-[11px] font-medium text-navy/55">{row.companyName}</p>
        </div>
      ),
    },
    {
      key: "application",
      header: "Application",
      render: (row) =>
        row.applicationReference ? (
          <Link
            href={`/admin/insurer-applications/${encodeURIComponent(row.applicationReference)}`}
            className="font-mono text-xs font-bold text-primary hover:underline"
          >
            {row.applicationReference}
          </Link>
        ) : (
          <span className="text-xs text-navy/55">—</span>
        ),
    },
    {
      key: "role",
      header: "Role",
      render: (row) => (
        <span className="inline-flex rounded-lg bg-page px-2 py-0.5 text-xs font-semibold text-navy">
          {row.role}
        </span>
      ),
    },
    {
      key: "lifecycle",
      header: "Email lifecycle",
      render: (row) => (
        <div className="space-y-0.5 text-xs text-navy/75">
          <p>Sent {row.createdAt.replace("T", " ").slice(0, 16)} UTC</p>
          <p className="font-mono text-[11px]">
            Expires {row.expiresAt.replace("T", " ").slice(0, 16)} UTC
          </p>
          {row.consumedAt ? (
            <p className="font-mono text-[11px] text-success">
              Activated {row.consumedAt.replace("T", " ").slice(0, 16)} UTC
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (row) => (
        <StatusBadge status={row.status === "Accepted" ? "Activated" : row.status} showDot />
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "right",
      render: (row) =>
        row.status === "Accepted" ? null : (
          <Button
            variant="secondary"
            size="xs"
            leftIcon={<RefreshCw className="h-3 w-3" />}
            disabled={resendingId === row.id}
            onClick={() => {
              void handleResend(row);
            }}
          >
            Resend email
          </Button>
        ),
    },
  ];

  return (
    <RoleGuard requiredPermission="user:manage" signInPath="/platform/login">
      <AppShell
        breadcrumbs={[
          { label: "Onboarding", href: "/platform/onboarding" },
          { label: "Onboarding Invitations" },
        ]}
      >
        <div className="space-y-5">
          <PageHeader
            title="Onboarding Invitations"
            description="Company administrator invitations are emailed to the register address after approval. The applicant activates from that email, then signs in."
            actions={
              <Link href="/admin/insurer-applications">
                <Button variant="primary" size="sm" leftIcon={<MailPlus className="h-4 w-4" />}>
                  Review applications
                </Button>
              </Link>
            }
          />

          {error ? <AlertBanner type="error" message={error} /> : null}

          {loading ? (
            <PageLoader label="Loading emailed invitations…" />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className={`${panel} p-4`}>
                  <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                    Pending activation
                  </p>
                  <p className="mt-1 text-2xl font-bold text-navy">{counts.pending}</p>
                </div>
                <div className={`${panel} p-4`}>
                  <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                    Activated
                  </p>
                  <p className="mt-1 text-2xl font-bold text-success">{counts.accepted}</p>
                </div>
                <div className={`${panel} p-4`}>
                  <p className="text-xs font-semibold tracking-wide text-navy/60 uppercase">
                    Expired
                  </p>
                  <p className="mt-1 text-2xl font-bold text-navy/70">{counts.expired}</p>
                </div>
              </div>

              <div className="grid gap-3 rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs md:grid-cols-12 md:items-end">
                <div className="md:col-span-8">
                  <SearchInput
                    value={query}
                    onChange={(value) => {
                      setQuery(value);
                      setPage(1);
                    }}
                    placeholder="Search email, name, company, or application..."
                  />
                </div>
                <div className="md:col-span-4">
                  <SelectDropdown
                    label="Status"
                    value={statusFilter}
                    onChange={(event) => {
                      setStatusFilter(event.target.value);
                      setPage(1);
                    }}
                    options={STATUS_OPTIONS}
                  />
                </div>
              </div>

              <DataTable
                data={paged}
                columns={columns}
                keyExtractor={(row) => row.id}
                emptyTitle="No emailed invitations yet"
                emptyDescription="Approve an insurer application to email the invitation to the register address."
              />

              <Pagination
                currentPage={page}
                totalItems={filtered.length}
                pageSize={pageSize}
                onPageChange={setPage}
              />
            </>
          )}
        </div>
      </AppShell>
    </RoleGuard>
  );
}
