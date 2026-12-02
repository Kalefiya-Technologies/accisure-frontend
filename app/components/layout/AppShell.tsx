"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  ChevronDown,
  ChevronRight,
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
  ShieldCheck,
  UserCheck,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { Permission, UserRole, useAuth } from "@/app/context/AuthContext";
import { ConfirmDialog, StatusBadge, useToast } from "@/app/components/ui";
import { BrandLogo } from "./BrandLogo";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface SidebarNavItem {
  href: string;
  label: string;
  permission: Permission;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const SIDEBAR_ITEMS: SidebarNavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    permission: "view:dashboard",
    icon: LayoutDashboard,
  },
  {
    href: "/claims",
    label: "Claims Queue",
    permission: "view:claims",
    icon: FileText,
  },
  {
    href: "/claims/new",
    label: "File New Claim",
    permission: "create:claim",
    icon: FilePlus2,
  },
  {
    href: "/repairs",
    label: "Garage Repairs",
    permission: "manage:repairs",
    icon: Wrench,
  },
  {
    href: "/admin/users",
    label: "User Management",
    permission: "manage:users",
    icon: Users,
  },
  {
    href: "/profile",
    label: "Profile & Security",
    permission: "change:password",
    icon: KeyRound,
  },
];

interface PortalNotification {
  id: string;
  title: string;
  detail: string;
  time: string;
  status: "Approved" | "AI Assessed" | "Action Required" | "In Review";
  unread: boolean;
}

function getInitialNotifications(role: UserRole): PortalNotification[] {
  const base: PortalNotification[] = [
    {
      id: "NTF-1",
      title: "Claim CLM-9482 Approved",
      detail: "AI damage verification matched partner repair invoice ($3,450).",
      time: "12m ago",
      status: "Approved",
      unread: true,
    },
    {
      id: "NTF-2",
      title: "Action Required on CLM-9471",
      detail: "Police report PDF requires page 2 signature upload.",
      time: "45m ago",
      status: "Action Required",
      unread: true,
    },
  ];
  if (role === "Garage Manager") {
    return [
      {
        id: "NTF-G1",
        title: "New Repair Estimate Assigned",
        detail: "2024 Polestar 2 rear bumper calibration queued in Bay 2.",
        time: "8m ago",
        status: "In Review",
        unread: true,
      },
      ...base,
    ];
  }
  if (role === "System Administrator") {
    return [
      {
        id: "NTF-A1",
        title: "Account Audit Summary",
        detail: "1 pending customer account awaiting verification review.",
        time: "5m ago",
        status: "AI Assessed",
        unread: true,
      },
      ...base,
    ];
  }
  return base;
}

export interface AppShellProps {
  breadcrumbs?: BreadcrumbItem[];
  children: React.ReactNode;
}

/**
 * Module 1 Common Application Layout (`ACC-MOD-01`):
 * Sidebar navigation (permission-filtered), top bar, breadcrumbs,
 * notification area, user profile menu, main content area, and footer.
 */
export function AppShell({ breadcrumbs, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, hasPermission, logout } = useAuth();
  const { showToast } = useToast();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  const [notifications, setNotifications] = useState<PortalNotification[]>(() =>
    getInitialNotifications(currentUser?.role ?? "Vehicle Owner")
  );

  // ACC-FND-FR-002: Only display navigation items the user has permission to access.
  const authorizedNavItems = useMemo(
    () => SIDEBAR_ITEMS.filter((item) => hasPermission(item.permission)),
    [hasPermission]
  );

  const unreadCount = notifications.filter((n) => n.unread).length;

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
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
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
      <div>
        {/* Brand Header */}
        <div className="flex h-16 items-center justify-between border-b border-card/10 px-4">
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

        {/* Role Context Badge */}
        {(isMobile || !sidebarCollapsed) && currentUser && (
          <div className="mx-3 mt-4 rounded-xl border border-card/10 bg-card/6 px-3 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-card/55">
              Active Workspace Role
            </p>
            <div className="mt-1 flex items-center gap-2">
              <UserCheck className="h-3.5 w-3.5 shrink-0 text-success" />
              <span className="truncate text-xs font-semibold text-card">
                {currentUser.role}
              </span>
            </div>
          </div>
        )}

        {/* Navigation Links */}
        <nav aria-label="Portal Sidebar" className="mt-4 space-y-1 px-2.5">
          {authorizedNavItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/claims"
                ? pathname === "/claims"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => isMobile && setMobileDrawerOpen(false)}
                title={!isMobile && sidebarCollapsed ? item.label : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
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
        </nav>
      </div>

      {/* Bottom Links */}
      <div className="space-y-1 border-t border-card/10 p-2.5">
        <Link
          href="/"
          onClick={() => isMobile && setMobileDrawerOpen(false)}
          title={!isMobile && sidebarCollapsed ? "Public Website" : undefined}
          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium text-card/70 transition hover:bg-card/10 hover:text-card ${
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
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-xs font-medium text-error/90 transition hover:bg-error/15 hover:text-card ${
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
          sidebarCollapsed ? "w-20" : "w-64"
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
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-navy/15 bg-page text-navy hover:bg-navy/5 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="hidden items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3 py-1 text-xs font-semibold text-success sm:inline-flex">
                <span className="h-2 w-2 rounded-full bg-success" />
                Assurance Portal Online
              </div>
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
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-navy/12 bg-page text-navy transition hover:border-primary/40 hover:bg-card"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-card">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-navy/12 bg-card p-3 shadow-xl">
                    <div className="flex items-center justify-between border-b border-navy/10 pb-2.5">
                      <span className="text-xs font-semibold text-navy">
                        Notifications ({unreadCount} unread)
                      </span>
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        Mark all read
                      </button>
                    </div>
                    <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                      {notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-xl border p-2.5 text-xs ${
                            n.unread
                              ? "border-primary/25 bg-primary/5"
                              : "border-navy/8 bg-page/50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <StatusBadge status={n.status} showIcon={false} />
                            <span className="text-[10px] text-navy/50">
                              {n.time}
                            </span>
                          </div>
                          <p className="mt-1.5 font-semibold text-navy">
                            {n.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-navy/70">
                            {n.detail}
                          </p>
                        </div>
                      ))}
                    </div>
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
                  className="inline-flex items-center gap-2.5 rounded-xl border border-navy/12 bg-page py-1.5 pl-1.5 pr-3 text-left transition hover:border-primary/40 hover:bg-card"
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
                      {currentUser?.role ?? "Visitor"}
                    </p>
                  </div>
                  <ChevronDown className="h-3.5 w-3.5 text-navy/55" />
                </button>

                {profileOpen && currentUser && (
                  <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-navy/12 bg-card p-2 shadow-xl">
                    <div className="border-b border-navy/10 px-3 py-2.5">
                      <p className="text-xs font-semibold text-navy">
                        {currentUser.firstName} {currentUser.lastName}
                      </p>
                      <p className="truncate text-[11px] text-navy/60">
                        {currentUser.email}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <StatusBadge status={currentUser.status} showDot />
                        <span className="text-[11px] font-medium text-navy/65">
                          {currentUser.role}
                        </span>
                      </div>
                    </div>

                    <div className="mt-1 space-y-0.5">
                      <Link
                        href="/profile"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-navy transition hover:bg-page"
                      >
                        <KeyRound className="h-3.5 w-3.5 text-primary" />
                        Profile &amp; Change Password
                      </Link>
                      <Link
                        href="/"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-navy transition hover:bg-page"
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
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-error transition hover:bg-error/10"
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

          {/* Breadcrumb Navigation (ACC-FND-FR-004) */}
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
              <span>&middot; Role-Protected Application Foundation</span>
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

      {/* Secure Logout Confirmation Dialog (ACC-FND-FR-008 + ACC-AUTH-FR-007) */}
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
