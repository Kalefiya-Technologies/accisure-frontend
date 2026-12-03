"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import type { OperationsSectionPayload } from "@/app/api/operations/route";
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
  StatusBadge,
} from "@/app/components/ui";

export function OperationsSectionClient({ section }: { section: string }) {
  const router = useRouter();
  const { currentUser, effectivePermissions, isHydrated } = useAuth();

  const [data, setData] = useState<OperationsSectionPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    if (!isHydrated || !currentUser) return;
    const controller = new AbortController();

    fetch("/api/operations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        section,
        permissions: effectivePermissions,
      }),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (res.status === 403) {
          router.replace("/403");
          return null;
        }
        if (!res.ok) {
          throw new Error(`Request failed (${res.status})`);
        }
        return (await res.json()) as OperationsSectionPayload;
      })
      .then((payload) => {
        if (payload) setData(payload);
      })
      .catch((err) => {
        if ((err as Error).name !== "AbortError") {
          setError("Unable to load operational module data.");
        }
      })
      .finally(() => {
        setLoading(false);
      });

    return () => controller.abort();
  }, [section, currentUser, effectivePermissions, isHydrated, refreshTick, router]);

  const filtered = useMemo(() => {
    const records = data?.records ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.id.toLowerCase().includes(q) ||
        r.primary.toLowerCase().includes(q) ||
        r.secondary.toLowerCase().includes(q) ||
        r.ownerOrActor.toLowerCase().includes(q)
    );
  }, [data, query]);

  const pageSize = 6;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const columns: DataTableColumn<OperationsSectionPayload["records"][number]>[] =
    [
      {
        key: "id",
        header: data?.columns.idLabel ?? "ID",
        sortable: true,
        sortValue: (r) => r.id,
        render: (r) => (
          <span className="font-mono text-xs font-bold text-primary">
            {r.id}
          </span>
        ),
      },
      {
        key: "primary",
        header: data?.columns.primaryLabel ?? "Item",
        sortable: true,
        sortValue: (r) => r.primary,
        render: (r) => (
          <div>
            <p className="font-semibold text-navy">{r.primary}</p>
            <p className="text-xs text-navy/60">{r.secondary}</p>
          </div>
        ),
      },
      {
        key: "actor",
        header: data?.columns.actorLabel ?? "Assigned",
        render: (r) => (
          <span className="text-xs text-navy/80">{r.ownerOrActor}</span>
        ),
      },
      {
        key: "date",
        header: data?.columns.dateLabel ?? "Date",
        sortable: true,
        sortValue: (r) => r.date,
        render: (r) => (
          <span className="font-mono text-xs text-navy/75">{r.date}</span>
        ),
      },
      {
        key: "metric",
        header: data?.columns.metricLabel ?? "Value",
        align: "right",
        render: (r) => (
          <span className="font-mono text-xs font-bold text-navy">
            {r.metric}
          </span>
        ),
      },
      {
        key: "status",
        header: "Status",
        render: (r) => <StatusBadge status={r.status} />,
      },
    ];

  return (
    <RoleGuard requiredPermission="dashboard:view">
      <AppShell breadcrumbs={[{ label: data?.breadcrumb ?? section }]}>
        {loading && !data ? (
          <PageLoader label="Loading operational module..." />
        ) : error ? (
          <AlertBanner type="error" message={error} />
        ) : data ? (
          <div className="space-y-5">
            <PageHeader
              title={data.title}
              description={data.description}
              actions={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setLoading(true);
                    setRefreshTick((t) => t + 1);
                  }}
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                >
                  Refresh
                </Button>
              }
            />

            <div className="rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs">
              <SearchInput
                value={query}
                onChange={(v) => {
                  setQuery(v);
                  setPage(1);
                }}
                placeholder="Filter operational records..."
                className="max-w-md"
              />
            </div>

            <DataTable
              data={paged}
              columns={columns}
              keyExtractor={(r) => r.id}
            />

            <Pagination
              currentPage={page}
              totalItems={filtered.length}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          </div>
        ) : null}
      </AppShell>
    </RoleGuard>
  );
}
