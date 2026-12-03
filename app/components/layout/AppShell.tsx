"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  CarFront,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  DollarSign,
  FilePlus2,
  FileText,
  Globe,
  Home,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  SearchCheck,
  ShieldCheck,
  UserCheck,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "@/app/context/AuthContext";
import { useNotifications } from "@/app/context/NotificationContext";
import { fetchAuthorizedDashboard } from "@/app/lib/api-client";
import type {
  DashboardNotification,
  NavigationGroupConfig,
} from "@/app/lib/dashboard-types";
import {
  ActionButton,
  ConfirmDialog,
  StatusBadge,
  useToast,
} from "@/app/components/ui";
import { BrandLogo } from "./BrandLogo";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

const NAV_ICON_MAP: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  dashboard: LayoutDashboard,
  customers: Users,
  policies: ShieldCheck,
  accidents: CarFront,
  claims: FileText,
  "claim-new": FilePlus2,
  assessments: ClipboardCheck,
  investigations: SearchCheck,
  garages: Building2,
  repairs: Wrench,
  finance: DollarSign,
  notifications: Bell,
  reports: BarChart3,
  users: Users,
  security: KeyRound,
  alert: AlertTriangle,
};

export interface AppShellProps {
  breadcrumbs?: BreadcrumbItem[];
  navigationGroupsOverride?: NavigationGroupConfig[];
  notificationsOverride?: DashboardNotification[];
  children: React.ReactNode;
}

/**
 * Common Application Layout (`ACC-MOD-01` & `ACC-MOD-03`):
 * Renders navigation groups and notifications dynamically from the backend's
 * authorized configuration response based on the user's roles and permissions.
 */
export function AppShell({
  breadcrumbs,
  navigationGroupsOverride,
  notificationsOverride,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, effectivePermissions, logout } = useAuth();
  const {
    notifications: liveNotifications,
    unreadCount: liveUnreadCount,
    markAsRead,
    markAllAsRead,
  } = useNotifications();
  const { showToast } = useToast();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [selectedNotif, setSelectedNotif] =
    useState<DashboardNotification | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  const [fetchedNavGroups, setFetchedNavGroups] = useState<
    NavigationGroupConfig[]
  >([]);

  useEffect(() => {
    if (navigationGroupsOverride) return;
    if (!currentUser) return;

    const controller = new AbortController();
    fetchAuthorizedDashboard(
      {
        userId: currentUser.id,
        fullName: `${currentUser.firstName} ${currentUser.lastName}`,
        roles: currentUser.roles,
        permissions: effectivePermissions,
      },
      controller.signal
    )
      .then((res) => {
        setFetchedNavGroups(res.navigationGroups);
      })
      .catch(() => {
        // Ignore aborted requests on unmount/navigation
      });

    return () => controller.abort();
  }, [currentUser, effectivePermissions, navigationGroupsOverride]);

  const navigationGroups = navigationGroupsOverride ?? fetchedNavGroups;
  const notifications =
    notificationsOverride && notificationsOverride.length > 0
      ? notificationsOverride
      : liveNotifications;
  const unreadCount =
    notificationsOverride && notificationsOverride.length > 0
      ? notificationsOverride.filter((n) => !n.read).length
      : liveUnreadCount;

  const permSet = useMemo(
    () => new Set<string>(effectivePermissions),
    [effectivePermissions]
  );

  const derivedBreadcrumbs = useMemo<BreadcrumbItem[]>(() => {
    if (breadcrumbs && breadcrumbs.length > 0) return breadcrumbs;
    const segments = pathname.split("/").filter(Boolean);
    return segments.map((seg, idx) => {
      const href = "/" + segments.slice(0, idx + 1).join("/");
      const label = seg
        .replaceAll("-", " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
      return {
        label,
        href: idx < segments.length - 1 ? href : undefined,
      };
    });
  }, [breadcrumbs, pathname]);

  const initials = currentUser
    ? `${currentUser.firstName[0] ?? ""}${currentUser.lastName[0] ?? ""}`.toUpperCase()
    : "AS";

  function handleMarkAllRead() {
    markAllAsRead();
  }

  function handleConfirmLogout() {
    setLogoutDialogOpen(false);
    setProfileOpen(false);
    logout();
    showToast({
      type: "info",
      title: "Signed out securely",
      message: "Your AcciSure portal session has ended.",
    });
    router.push("/login");
  }

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col justify-between bg-navy text-card">
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Brand Header */}
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-card/10 px-4">
          <BrandLogo
            href="/dashboard"
            variant="light"
            compact={!isMobile && sidebarCollapsed}
          />
          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              aria-label="Close sidebar"
              className="rounded-lg p-1.5 text-card/70 hover:bg-card/10 hover:text-card"
            >
              <X className="h-5 w-5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSidebarCollapsed((c) => !c)}
              aria-label={
                sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
              }
              className="hidden rounded-lg p-1.5 text-card/65 transition hover:bg-card/10 hover:text-card lg:inline-flex"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          )}
        </div>

        {/* Active Roles Summary */}
        {(isMobile || !sidebarCollapsed) && currentUser && (
          <div className="mx-3 mt-4 shrink-0 rounded-lg border border-card/10 bg-card/6 px-3 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-card/55">
              Assigned Roles ({currentUser.roles.length})
            </p>
            <div className="mt-1 flex items-start gap-2">
              <UserCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
              <span className="text-xs font-semibold leading-snug text-card">
                {currentUser.roles.join(" · ")}
              </span>
            </div>
          </div>
        )}

        {/* Dynamic Backend-Driven Navigation Groups */}
        <nav
          aria-label="Authorized Navigation"
          className="mt-4 flex-1 space-y-4 overflow-y-auto px-2.5 pb-4"
        >
          {navigationGroups.map((group) => (
            <div key={group.id} className="space-y-1">
              {(isMobile || !sidebarCollapsed) && (
                <p className="px-3 text-[10px] font-semibold uppercase tracking-wider text-card/45">
                  {group.label}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = NAV_ICON_MAP[item.iconKey] ?? FileText;
                const active =
                  item.href === "/claims"
                    ? pathname === "/claims"
                    : pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => isMobile && setMobileDrawerOpen(false)}
                    title={
                      !isMobile && sidebarCollapsed ? item.label : undefined
                    }
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium transition ${
                      active
                        ? "bg-primary text-card shadow-xs"
                        : "text-card/75 hover:bg-card/10 hover:text-card"
                    } ${!isMobile && sidebarCollapsed ? "justify-center" : ""}`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {(isMobile || !sidebarCollapsed) && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Links */}
      <div className="shrink-0 space-y-1 border-t border-card/10 p-2.5">
        <Link
          href="/"
          onClick={() => isMobile && setMobileDrawerOpen(false)}
          title={!isMobile && sidebarCollapsed ? "Public Website" : undefined}
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-card/70 transition hover:bg-card/10 hover:text-card ${
            !isMobile && sidebarCollapsed ? "justify-center" : ""
          }`}
        >
          <Globe className="h-4 w-4 shrink-0" />
          {(isMobile || !sidebarCollapsed) && <span>Public Website</span>}
        </Link>
        <button
          type="button"
          onClick={() => setLogoutDialogOpen(true)}
          title={!isMobile && sidebarCollapsed ? "Sign Out" : undefined}
          className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-error/90 transition hover:bg-error/15 hover:text-card ${
            !isMobile && sidebarCollapsed ? "justify-center" : ""
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {(isMobile || !sidebarCollapsed) && <span>Sign Out</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-page text-navy">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:block ${
          sidebarCollapsed ? "w-20" : "w-68"
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-navy/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
            {sidebarContent(true)}
          </div>
        </div>
      )}

      {/* Right Workspace Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 border-b border-navy/10 bg-card/95 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open navigation sidebar"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-navy/15 bg-page text-navy hover:bg-navy/5 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              <p className="hidden text-sm font-medium text-navy/55 sm:block">
                Assurance Portal
              </p>
            </div>

            {/* Notification Area + User Profile Menu */}
            <div className="flex items-center gap-2.5">
              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setNotifOpen((o) => !o);
                    setProfileOpen(false);
                  }}
                  aria-label="Notifications"
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-navy/12 bg-page text-navy transition hover:border-primary/40 hover:bg-card"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-card">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-84 max-w-[calc(100vw-2rem)] rounded-xl border border-navy/12 bg-card p-3 shadow-xl">
                    <div className="flex items-center justify-between border-b border-navy/10 pb-2.5">
                      <span className="text-xs font-semibold text-navy">
                        Notifications ({unreadCount} unread)
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="py-5 text-center text-xs text-navy/60">
                          No notifications available.
                        </p>
                      ) : (
                        notifications.slice(0, 8).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              markAsRead(n.id);
                              setSelectedNotif({ ...n, read: true });
                              setNotifOpen(false);
                            }}
                            className={`w-full rounded-lg border p-2.5 text-left text-xs transition ${
                              !n.read
                                ? "border-primary/25 bg-primary/5 hover:border-primary/45"
                                : "border-navy/8 bg-page/50 hover:bg-page"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                <StatusBadge status={n.type} showIcon={false} />
                                <StatusBadge
                                  status={n.read ? "Read" : "Unread"}
                                  showIcon={false}
                                />
                              </div>
                              <span className="text-[10px] text-navy/50">
                                {n.createdAt}
                              </span>
                            </div>
                            <p className="mt-1.5 font-semibold text-navy">
                              {n.title}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-navy/70">
                              {n.message}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                    {permSet.has("notification:view") && (
                      <div className="mt-2 border-t border-navy/10 pt-2 text-center">
                        <Link
                          href="/operations/communication"
                          onClick={() => setNotifOpen(false)}
                          className="text-[11px] font-semibold text-primary hover:underline"
                        >
                          View notification history
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* User Profile Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setProfileOpen((o) => !o);
                    setNotifOpen(false);
                  }}
                  className="inline-flex items-center gap-2.5 rounded-lg border border-navy/12 bg-page py-1.5 pl-1.5 pr-3 text-left transition hover:border-primary/40 hover:bg-card"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-navy text-xs font-bold text-card">
                    {initials}
                  </span>
                  <div className="hidden sm:block">
                    <p className="text-xs font-semibold leading-tight text-navy">
                      {currentUser
                        ? `${currentUser.firstName} ${currentUser.lastName}`
                        : "Guest"}
                    </p>
                    <p className="text-[11px] leading-tight text-navy/60">
                      {currentUser?.roles.join(", ") ?? "Visitor"}
                    </p>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 text-navy/55" />
                </button>

                {profileOpen && currentUser && (
                  <div className="absolute right-0 mt-2 w-68 rounded-xl border border-navy/12 bg-card p-2 shadow-xl">
                    <div className="border-b border-navy/10 px-3 py-2.5">
                      <p className="text-xs font-semibold text-navy">
                        {currentUser.firstName} {currentUser.lastName}
                      </p>
                      <p className="truncate text-[11px] text-navy/60">
                        {currentUser.email}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={currentUser.status} showDot />
                        {currentUser.roles.map((r) => (
                          <span
                            key={r}
                            className="rounded-md bg-page px-2 py-0.5 text-[10px] font-semibold text-navy/75"
                          >
                            {r}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="mt-1 space-y-0.5">
                      <Link
                        href="/profile"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-navy transition hover:bg-page"
                      >
                        <KeyRound className="h-3.5 w-3.5 text-primary" />
                        Profile &amp; Change Password
                      </Link>
                      <Link
                        href="/"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-navy transition hover:bg-page"
                      >
                        <Globe className="h-3.5 w-3.5 text-primary" />
                        Public Website
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setProfileOpen(false);
                          setLogoutDialogOpen(true);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-semibold text-error transition hover:bg-error/10"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Breadcrumb Navigation */}
          <div className="border-t border-navy/8 bg-page/70 px-4 py-2 sm:px-6">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1 font-medium text-navy/60 transition hover:text-primary"
              >
                <Home className="h-3.5 w-3.5" />
                <span>Portal</span>
              </Link>
              {derivedBreadcrumbs.map((crumb, idx) => (
                <React.Fragment key={`${crumb.label}-${idx}`}>
                  <ChevronRight className="h-3.5 w-3.5 text-navy/35" />
                  {crumb.href ? (
                    <Link
                      href={crumb.href}
                      className="font-medium text-navy/65 transition hover:text-primary"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="font-semibold text-navy">
                      {crumb.label}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>

        {/* Compact Portal Footer */}
        <footer className="border-t border-navy/10 bg-card px-4 py-4 text-xs text-navy/60 sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <span className="font-semibold text-navy">
                AcciSure Assurance Workspace
              </span>
              <span>&middot; Encrypted Motor Assurance Portal</span>
            </div>
            <div className="flex items-center gap-4">
              <Link
                href="/privacy-policy"
                className="transition hover:text-primary"
              >
                Privacy Policy
              </Link>
              <Link href="/terms" className="transition hover:text-primary">
                Terms &amp; Conditions
              </Link>
            </div>
          </div>
        </footer>
      </div>

      {/* View Notification Detail Modal */}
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
                <div className="flex flex-wrap items-center gap-1.5">
                  <StatusBadge status={selectedNotif.type} showIcon={false} />
                  <StatusBadge
                    status={selectedNotif.read ? "Read" : "Unread"}
                    showIcon={false}
                  />
                </div>
                <h2 className="text-base font-bold text-navy">
                  {selectedNotif.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNotif(null)}
                aria-label="Close notification"
                className="rounded-lg p-1.5 text-navy/55 hover:bg-page"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-sm leading-relaxed text-navy/80">
              {selectedNotif.message}
            </p>

            <dl className="grid grid-cols-2 gap-3 rounded-xl bg-page p-3.5 text-xs">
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
                <dt className="text-navy/55">Date &amp; Time</dt>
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

      {/* Secure Logout Confirmation Dialog */}
      <ConfirmDialog
        open={logoutDialogOpen}
        title="Sign out of AcciSure?"
        description="Your active portal session will be closed. You can sign back in at any time with your verified credentials."
        confirmLabel="Sign Out"
        intent="danger"
        onConfirm={handleConfirmLogout}
        onCancel={() => setLogoutDialogOpen(false)}
      />
    </div>
  );
}
