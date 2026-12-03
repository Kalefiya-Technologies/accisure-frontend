"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, RefreshCw, X } from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useNotifications } from "@/app/context/NotificationContext";
import type { DashboardNotification } from "@/app/lib/dashboard-types";
import { RoleGuard } from "@/app/components/auth/RoleGuard";
import { AppShell } from "@/app/components/layout/AppShell";
import {
  ActionButton,
  Button,
  DataTable,
  DataTableColumn,
  PageHeader,
  Pagination,
  SearchInput,
  SelectDropdown,
  StatusBadge,
} from "@/app/components/ui";

const READ_FILTER_OPTIONS = [
  { value: "All", label: "All Notifications" },
  { value: "Unread", label: "Unread Only" },
  { value: "Read", label: "Read Only" },
];

export default function NotificationHistoryPage() {
  const { effectivePermissions } = useAuth();
  const {
    notifications,
    unreadCount,
    wsStatus,
    markAsRead,
    markAllAsRead,
    refreshNotifications,
  } = useNotifications();

  const [query, setQuery] = useState("");
  const [readFilter, setReadFilter] = useState("All");
  const [page, setPage] = useState(1);
  const [selectedNotif, setSelectedNotif] =
    useState<DashboardNotification | null>(null);

  const permSet = useMemo(
    () => new Set<string>(effectivePermissions),
    [effectivePermissions]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notifications.filter((n) => {
      const matchesRead =
        readFilter === "All" ||
        (readFilter === "Unread" && !n.read) ||
        (readFilter === "Read" && n.read);
      const matchesQuery =
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.message.toLowerCase().includes(q) ||
        n.relatedModule.toLowerCase().includes(q) ||
        n.relatedRecord.toLowerCase().includes(q);
      return matchesRead && matchesQuery;
    });
  }, [notifications, query, readFilter]);

  const pageSize = 8;
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  const columns: DataTableColumn<DashboardNotification>[] = [
    {
      key: "title",
      header: "Notification Title",
      sortable: true,
      sortValue: (n) => n.title,
      render: (n) => (
        <div>
          <p className="font-semibold text-navy">{n.title}</p>
          <p className="line-clamp-1 text-xs text-navy/65">{n.message}</p>
        </div>
      ),
    },
    {
      key: "type",
      header: "Notification Type",
      sortable: true,
      sortValue: (n) => n.type,
      render: (n) => <StatusBadge status={n.type} showIcon={false} />,
    },
    {
      key: "relatedModule",
      header: "Related Module",
      sortable: true,
      sortValue: (n) => n.relatedModule,
      render: (n) => (
        <span className="rounded-md bg-page px-2 py-0.5 text-xs font-semibold text-navy/75">
          {n.relatedModule}
        </span>
      ),
    },
    {
      key: "relatedRecord",
      header: "Related Record",
      sortable: true,
      sortValue: (n) => n.relatedRecord,
      render: (n) => (
        <span className="font-mono text-xs font-semibold text-primary">
          {n.relatedRecord}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Date and Time",
      sortable: true,
      sortValue: (n) => n.createdAt,
      render: (n) => (
        <span className="font-mono text-xs text-navy/75">{n.createdAt}</span>
      ),
    },
    {
      key: "read",
      header: "Read Status",
      sortable: true,
      sortValue: (n) => (n.read ? "Read" : "Unread"),
      render: (n) => (
        <StatusBadge status={n.read ? "Read" : "Unread"} showDot />
      ),
    },
    {
      key: "action",
      header: "Action",
      align: "right",
      render: (n) => {
        const canOpen =
          Boolean(n.href) &&
          permSet.has(n.targetPermission ?? n.requiredPermission);
        return (
          <div className="flex items-center justify-end gap-1.5">
            <ActionButton
              intent="view"
              size="xs"
              onClick={() => {
                markAsRead(n.id);
                setSelectedNotif({ ...n, read: true });
              }}
            />
            {!n.read && (
              <Button
                variant="outline"
                size="xs"
                onClick={() => markAsRead(n.id)}
              >
                Mark Read
              </Button>
            )}
            {canOpen && n.href && (
              <Link href={n.href}>
                <Button variant="primary" size="xs">
                  Open
                </Button>
              </Link>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <RoleGuard requiredPermission="notification:view">
      <AppShell breadcrumbs={[{ label: "Notification History" }]}>
        <div className="space-y-5">
          <PageHeader
            title="Notification History"
            description="Review real-time alerts, assignments, approvals, and system event history relevant to your permissions."
            badge={
              <span className="inline-flex items-center gap-1.5 rounded-md bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                <Bell className="h-3.5 w-3.5" />
                {unreadCount} unread
                {wsStatus === "connected" && " · Live updates"}
              </span>
            }
            actions={
              <div className="flex flex-wrap gap-2">
                {unreadCount > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={markAllAsRead}
                    leftIcon={<CheckCheck className="h-4 w-4" />}
                  >
                    Mark All as Read
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => refreshNotifications()}
                  leftIcon={<RefreshCw className="h-4 w-4" />}
                >
                  Refresh
                </Button>
              </div>
            }
          />

          <div className="grid gap-3 rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs md:grid-cols-12 md:items-end">
            <div className="md:col-span-8">
              <label className="mb-1.5 block text-xs font-semibold text-navy">
                Search Notifications
              </label>
              <SearchInput
                value={query}
                onChange={(v) => {
                  setQuery(v);
                  setPage(1);
                }}
                placeholder="Search title, message, module, or record..."
              />
            </div>
            <div className="md:col-span-4">
              <SelectDropdown
                label="Read Status"
                value={readFilter}
                onChange={(e) => {
                  setReadFilter(e.target.value);
                  setPage(1);
                }}
                options={READ_FILTER_OPTIONS}
              />
            </div>
          </div>

          <DataTable
            data={paged}
            columns={columns}
            keyExtractor={(n) => n.id}
            emptyTitle="No notifications in history"
            emptyDescription="Real-time notifications from configured system events or WebSocket updates will appear here."
          />

          {filtered.length > pageSize && (
            <Pagination
              currentPage={page}
              totalItems={filtered.length}
              pageSize={pageSize}
              onPageChange={setPage}
            />
          )}
        </div>

        {selectedNotif && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-navy/45 p-4 backdrop-blur-xs"
            onClick={() => setSelectedNotif(null)}
          >
            <div
              className="w-full max-w-md space-y-4 rounded-3xl border border-navy/12 bg-card p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3 border-b border-navy/10 pb-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap gap-1.5">
                    <StatusBadge status={selectedNotif.type} showIcon={false} />
                    <StatusBadge
                      status={selectedNotif.read ? "Read" : "Unread"}
                      showDot
                    />
                  </div>
                  <h2 className="text-base font-bold text-navy">
                    {selectedNotif.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNotif(null)}
                  className="rounded-lg p-1.5 text-navy/55 hover:bg-page"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-sm leading-relaxed text-navy/80">
                {selectedNotif.message}
              </p>

              <dl className="grid grid-cols-2 gap-3 rounded-2xl bg-page p-3.5 text-xs">
                <div>
                  <dt className="text-navy/55">Related Module</dt>
                  <dd className="mt-0.5 font-semibold text-navy">
                    {selectedNotif.relatedModule}
                  </dd>
                </div>
                <div>
                  <dt className="text-navy/55">Related Record</dt>
                  <dd className="mt-0.5 font-mono font-semibold text-primary">
                    {selectedNotif.relatedRecord}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-navy/55">Date and Time</dt>
                  <dd className="mt-0.5 font-mono text-navy/80">
                    {selectedNotif.createdAt}
                  </dd>
                </div>
              </dl>

              <div className="flex flex-wrap justify-end gap-2">
                {selectedNotif.href &&
                  permSet.has(
                    selectedNotif.targetPermission ??
                      selectedNotif.requiredPermission
                  ) && (
                    <Link
                      href={selectedNotif.href}
                      onClick={() => setSelectedNotif(null)}
                    >
                      <ActionButton intent="view" size="sm">
                        Open Related Record
                      </ActionButton>
                    </Link>
                  )}
                <ActionButton
                  intent="cancel"
                  size="sm"
                  onClick={() => setSelectedNotif(null)}
                >
                  Close
                </ActionButton>
              </div>
            </div>
          </div>
        )}
      </AppShell>
    </RoleGuard>
  );
}
