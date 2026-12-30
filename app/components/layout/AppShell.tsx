"use client";

import React, { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle, BarChart3, Bell, Building2, CarFront, CheckCheck, ChevronDown,
  ChevronRight, ClipboardCheck, DollarSign, FilePlus2, FileText, Gavel, KeyRound,
  LayoutDashboard, LifeBuoy, LogOut, MailCheck, MapPin, Menu, Package, PanelLeftClose, PanelLeftOpen, Plug, Scale, SearchCheck,
  ShieldAlert, ShieldCheck, SlidersHorizontal, UserRound, Users, Wrench, X, type LucideIcon,
} from "lucide-react";
import { ActionButton, Button, ConfirmDialog, DemoModeBanner, StatusBadge, useToast } from "@/app/components/ui";
import { focusRing, panel } from "@/app/components/ui/styles";
import { useAuth } from "@/app/context/AuthContext";
import { useNotifications } from "@/app/context/NotificationContext";
import { fetchAuthorizedDashboard } from "@/app/lib/api-client";
import { homePathForRoles, normalizePermission } from "@/app/lib/auth-core";
import { isBackendAuthConfigured } from "@/app/lib/backend-auth";
import {
  BACKEND_SESSION_EVENT,
  decodeAccessToken,
  loadBackendTokens,
} from "@/app/lib/backend-session";
import {
  companyWorkspaceTitle,
  signedInDisplayName,
} from "@/app/lib/company-workspace-display";
import type { Permission } from "@/app/lib/auth-types";
import type { DashboardNotification, NavigationGroupConfig } from "@/app/lib/dashboard-types";
import {
  filterPlatformDemoNavigation,
  PLATFORM_NAVIGATION_GROUPS,
} from "@/app/lib/platform-nav";
import { SubscriptionAccessBanner } from "@/app/components/layout/SubscriptionAccessBanner";
import { useCompanyApiSession } from "@/app/lib/use-company-api-session";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface AppShellProps {
  breadcrumbs?: BreadcrumbItem[];
  navigationGroupsOverride?: NavigationGroupConfig[];
  notificationsOverride?: DashboardNotification[];
  /** Widen the main content column (e.g. company dashboard KPIs). */
  wideContent?: boolean;
  children: ReactNode;
}

const NAV_ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard, customers: Users, policies: ShieldCheck, accidents: CarFront,
  claims: FileText, "claim-new": FilePlus2, assessments: ClipboardCheck,
  investigations: SearchCheck, police: ShieldAlert, garages: Building2, repairs: Wrench, finance: DollarSign,
  tenders: Gavel, recovery: Scale, "premium-rules": SlidersHorizontal,
  settlements: CheckCheck, audit: FileText, analytics: BarChart3,
  notifications: Bell, reports: BarChart3, users: Users, insurers: Building2,
  invitations: MailCheck, security: KeyRound, alert: AlertTriangle,
  support: LifeBuoy, control: SlidersHorizontal, packages: Package, integrations: Plug, locations: MapPin,
};

const iconButton = `relative inline-flex size-10 shrink-0 items-center justify-center rounded-md text-navy hover:bg-mist ${focusRing}`;
const sidebarIconButton = `relative inline-flex size-10 shrink-0 items-center justify-center rounded-md text-white hover:bg-white/10 ${focusRing}`;
const navLink = `flex min-h-10 items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-navy hover:bg-mist ${focusRing}`;
const sidebarNavLink = `flex min-h-10 items-center gap-3 rounded-md border-l-2 px-3 py-2 text-sm font-medium !text-white hover:bg-white/10 ${focusRing}`;
const textLink = `rounded-sm font-medium text-navy underline-offset-4 hover:underline ${focusRing}`;

function Sidebar({
  groups, pathname, collapsed = false, onNavigate, control, homeHref,
}: {
  groups: NavigationGroupConfig[];
  pathname: string;
  collapsed?: boolean;
  onNavigate?: () => void;
  control: ReactNode;
  homeHref: string;
}) {
  const activeHref = groups.flatMap(({ items }) => items)
    .reduce<string | undefined>((best, { href }) => {
      const matches =
        pathname === href ||
        (href === "/claims/list" &&
          pathname.startsWith("/claims/") &&
          !pathname.startsWith("/claims/new")) ||
        (href !== "/claims" &&
          href !== "/claims/list" &&
          pathname.startsWith(`${href}/`));
      return matches && (!best || href.length > best.length) ? href : best;
    }, undefined);

  return (
    <div
      className="accisure-staff-sidebar flex h-full flex-col bg-midnight"
      style={{ color: "#ffffff", backgroundColor: "#041322" }}
    >
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/15 px-4">
        <Link
          href={homeHref}
          onNavigate={onNavigate}
          aria-label="AcciSure platform"
          className={`inline-flex items-center rounded-sm ${focusRing}`}
          title="AcciSure"
        >
          <span className="inline-flex size-11 items-center justify-center rounded-md bg-[#041322] text-white ring-1 ring-gold/80">
            <ShieldCheck className="size-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
        </Link>
        {control}
      </div>
      <nav aria-label="Portal navigation" className="min-h-0 flex-1 space-y-5 overflow-y-auto p-3">
        {groups.map((group) => (
          <section key={group.id} aria-label={group.label}>
            {!collapsed && (
              <h2 className="accisure-sidebar-group-label mb-1 px-3 text-xs font-semibold tracking-wide">
                {group.label}
              </h2>
            )}
            <ul className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = NAV_ICONS[item.iconKey] ?? FileText;
                const active = item.href === activeHref;
                return (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      onNavigate={onNavigate}
                      aria-current={active ? (item.href === pathname ? "page" : "location") : undefined}
                      title={collapsed ? item.label : undefined}
                      style={{ color: "#ffffff" }}
                      className={`${sidebarNavLink} ${collapsed ? "justify-center" : ""} ${
                        active
                          ? "border-l-cyan bg-navy pl-[10px] font-semibold hover:bg-navy"
                          : "border-l-transparent"
                      }`}
                    >
                      <Icon aria-hidden="true" className="size-4 shrink-0" style={{ color: "#ffffff" }} />
                      <span className={collapsed ? "sr-only" : "min-w-0 flex-1 truncate"} style={{ color: "#ffffff" }}>
                        {item.label}
                      </span>
                      {!collapsed && item.badge ? (
                        <span className="rounded bg-cyan/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-cyan">
                          {item.badge}
                        </span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>
    </div>
  );
}

function Breadcrumbs({ trail }: { trail: BreadcrumbItem[] }) {
  if (!trail.length) return null;

  return (
    <nav aria-label="Breadcrumb" className="border-b border-border bg-card px-4 py-2.5 sm:px-6 lg:px-8">
      <ol className="flex flex-wrap items-center gap-2 text-sm">
        {trail.map(({ label, href }, index) => {
          const current = index === trail.length - 1;
          return (
            <li key={index} className="flex min-w-0 items-center gap-2" aria-current={current ? "page" : undefined}>
              {index > 0 && <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-navy/40" />}
              {href ? (
                <Link href={href} className={`${textLink} wrap-anywhere`}>{label}</Link>
              ) : (
                <span className={`wrap-anywhere ${current ? "font-semibold text-midnight" : "text-navy/70"}`}>{label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function AppShell(props: AppShellProps) {
  const auth = useAuth();
  // Reset shell UI and pending data when the signed-in account changes.
  return <AppWorkspace key={auth.currentUser?.id} auth={auth} {...props} />;
}

function AppWorkspace({
  auth,
  breadcrumbs,
  navigationGroupsOverride,
  notificationsOverride,
  wideContent = false,
  children,
}: AppShellProps & { auth: ReturnType<typeof useAuth> }) {
  const pathname = usePathname();
  const router = useRouter();
  const nestOn = useCompanyApiSession();
  const { currentUser, effectivePermissions, logout } = auth;

  useEffect(() => {
    if (pathname === "/change-password") return;
    const redirectIfPasswordChangeRequired = () => {
      const session = loadBackendTokens();
      if (!session) return;
      const claims = decodeAccessToken(session.accessToken);
      if (claims?.mustChangePassword) {
        router.replace("/change-password");
      }
    };
    redirectIfPasswordChangeRequired();
    window.addEventListener(BACKEND_SESSION_EVENT, redirectIfPasswordChangeRequired);
    return () =>
      window.removeEventListener(BACKEND_SESSION_EVENT, redirectIfPasswordChangeRequired);
  }, [pathname, router]);
  const { notifications: liveNotifications, markAsRead, markAllAsRead } = useNotifications();
  const { showToast } = useToast();
  const id = useId();
  const drawer = useRef<HTMLDialogElement>(null);
  const mobileTrigger = useRef<HTMLButtonElement>(null);
  const desktopToggle = useRef<HTMLButtonElement>(null);
  const topControls = useRef<HTMLDivElement>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const profile = useRef<HTMLButtonElement>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [popover, setPopover] = useState<"notifications" | "profile" | null>(null);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [readOverrides, setReadOverrides] = useState<ReadonlySet<string>>(() => new Set());

  const homeHref = currentUser
    ? homePathForRoles(currentUser.roles?.length ? currentUser.roles : [])
    : "/login";

  const request = useMemo(() => currentUser && navigationGroupsOverride === undefined ? {
    userId: currentUser.id,
    fullName: signedInDisplayName({
      firstName: currentUser.firstName,
      middleName: currentUser.middleName,
      lastName: currentUser.lastName,
      email: currentUser.email,
      companyLegalName: currentUser.companyLegalName,
    }),
    roles: currentUser.roles,
    permissions: effectivePermissions,
  } : null, [currentUser, effectivePermissions, navigationGroupsOverride]);
  const [fetchedGroups, setFetchedGroups] = useState<NavigationGroupConfig[]>([]);

  useEffect(() => {
    if (!request) return;
    let cancelled = false;
    fetchAuthorizedDashboard(request)
      .then(({ navigationGroups }) => {
        if (!cancelled) setFetchedGroups(navigationGroups);
      })
      .catch(() => {
        // Keep the last successful groups for this account on refresh failure.
      });
    return () => {
      cancelled = true;
    };
  }, [request]);

  const permissions = new Set(effectivePermissions);
  const can = (permission: string) => permissions.has(normalizePermission(permission as Permission));
  // Nest company dashboard omits platform groups; use the local platform catalog on /platform.
  const platformHome = homeHref === "/platform";
  const navSource =
    navigationGroupsOverride ??
    (platformHome ? PLATFORM_NAVIGATION_GROUPS : fetchedGroups);
  const groups = filterPlatformDemoNavigation(
    navSource
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => can(item.requiredPermission)),
      }))
      .filter(({ items }) => items.length > 0)
  );

  // Preserve the dashboard's fallback to live notifications for an empty override.
  const override = notificationsOverride?.length ? notificationsOverride : undefined;
  const notifications = (override ?? liveNotifications)
    .filter(({ requiredPermission }) => can(requiredPermission));
  const liveReadIds = new Set(liveNotifications.filter(({ read }) => read).map(({ id }) => id));
  const isRead = (notification: DashboardNotification) => notification.read ||
    Boolean(override && (readOverrides.has(notification.id) || liveReadIds.has(notification.id)));
  const unread = notifications.filter((notification) => !isRead(notification));

  useEffect(() => {
    const dialog = drawer.current;
    if (!drawerOpen || !dialog?.open) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    if (desktop.matches) {
      dialog.close();
      return;
    }
    function closeAtDesktop(event: MediaQueryListEvent) {
      if (event.matches) dialog?.close();
    }
    desktop.addEventListener("change", closeAtDesktop);
    return () => desktop.removeEventListener("change", closeAtDesktop);
  }, [drawerOpen]);

  useEffect(() => {
    if (!popover) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !topControls.current?.contains(event.target)) setPopover(null);
    }
    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      (popover === "notifications" ? bell : profile).current?.focus();
      setPopover(null);
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [popover]);

  function rememberOverrideReads(ids: string[]) {
    if (override) setReadOverrides((read) => new Set([...read, ...ids]));
  }

  function readOne(notification: DashboardNotification) {
    if (isRead(notification)) return;
    markAsRead(notification.id);
    rememberOverrideReads([notification.id]);
  }

  function readAll() {
    if (override) {
      const ids = unread.map(({ id }) => id);
      ids.forEach(markAsRead);
      rememberOverrideReads(ids);
    } else {
      markAllAsRead();
    }
    bell.current?.focus();
  }

  function finishLogout() {
    const nextLogin =
      homeHref === "/platform"
        ? "/platform/login"
        : homeHref === "/rsifs"
          ? "/rsifs/login"
          : homeHref === "/garage"
            ? "/garage/login"
            : "/login";
    setConfirmLogout(false);
    logout();
    showToast({ type: "info", title: "Signed out of AcciSure" });
    router.replace(nextLogin);
  }

  const garageHome = homeHref === "/garage";
  const rsifsHome = homeHref === "/rsifs";
  const surveyorHome = homeHref === "/operations/assessments";
  const fraudInvestigatorHome = homeHref === "/operations/investigations";
  const paymentAdminHome = homeHref === "/operations/finance";
  const underwriterHome = homeHref === "/operations/premium-rules";
  const shellTitle = platformHome
    ? "AcciSure Platform"
      : garageHome
      ? "Garage workspace"
      : rsifsHome
        ? "RSIFS workspace"
      : surveyorHome
        ? "Surveyor Workspace"
        : fraudInvestigatorHome
          ? "Claims Fraud Investigator Workspace"
          : paymentAdminHome
            ? "Payment Administrator Workspace"
            : underwriterHome
              ? "Underwriter Workspace"
              : homeHref === "/insurer-application"
                ? "Insurer application"
                : companyWorkspaceTitle(currentUser?.companyLegalName);
  const fullName = currentUser
    ? signedInDisplayName({
        firstName: currentUser.firstName,
        middleName: currentUser.middleName,
        lastName: currentUser.lastName,
        email: currentUser.email,
        companyLegalName: currentUser.companyLegalName,
      })
    : "Guest";
  const initials = currentUser
    ? (
        `${currentUser.firstName?.[0] ?? ""}${currentUser.lastName?.[0] ?? ""}`.toUpperCase() ||
        fullName
          .split(/\s+|@/)
          .filter(Boolean)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase() ?? "")
          .join("")
      ) || "AS"
    : "AS";
  const segments = pathname.split("/").filter(Boolean);
  const onHome = pathname === homeHref;
  const trail = [
    { label: platformHome ? "Platform Dashboard" : shellTitle, href: onHome ? undefined : homeHref },
    ...(onHome ? [] : breadcrumbs?.length ? breadcrumbs : segments.map((segment, index) => ({
      label: segment.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase()),
      href: index < segments.length - 1 ? `/${segments.slice(0, index + 1).join("/")}` : undefined,
    }))),
  ];

  return (
    <div className="flex min-h-dvh bg-page text-midnight">
      <a href={`#${id}-main`} className={`sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:p-3 ${focusRing}`}>
        Skip to content
      </a>
      <aside className={`hidden shrink-0 border-r border-border lg:block ${sidebarCollapsed ? "w-[4.5rem]" : "w-64"}`}>
        <div className="sticky top-0 h-dvh">
          <Sidebar groups={groups} pathname={pathname} homeHref={homeHref} collapsed={sidebarCollapsed} control={
            <button type="button" ref={desktopToggle} className={sidebarIconButton}
              aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!sidebarCollapsed}
              onClick={() => setSidebarCollapsed((value) => !value)}>
              {sidebarCollapsed ? <PanelLeftOpen aria-hidden="true" className="size-5" /> : <PanelLeftClose aria-hidden="true" className="size-5" />}
            </button>
          } />
        </div>
      </aside>

      <dialog ref={drawer} id={`${id}-drawer`} aria-label="Portal navigation"
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(20rem,85vw)] max-w-[85vw] overflow-visible bg-transparent p-0 backdrop:bg-midnight/55"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        onClose={() => {
          setDrawerOpen(false);
          if (desktopToggle.current?.offsetWidth) desktopToggle.current.focus();
          else mobileTrigger.current?.focus();
        }}>
        <Sidebar groups={groups} pathname={pathname} homeHref={homeHref} onNavigate={() => drawer.current?.close()} control={
          <button type="button" className={sidebarIconButton} aria-label="Close navigation" onClick={() => drawer.current?.close()}>
            <X aria-hidden="true" className="size-5" />
          </button>
        } />
      </dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-card">
          <div className="relative flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <button type="button" ref={mobileTrigger} className={`${iconButton} lg:hidden`}
                aria-label="Open navigation" aria-haspopup="dialog" aria-controls={`${id}-drawer`} aria-expanded={drawerOpen}
                onClick={() => {
                  if (!drawer.current || drawer.current.open) return;
                  setPopover(null);
                  drawer.current.showModal();
                  setDrawerOpen(true);
                }}>
                <Menu aria-hidden="true" className="size-5" />
              </button>
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="truncate text-sm font-semibold text-navy">{shellTitle}</span>
                {currentUser && (
                  <span className="truncate text-xs font-medium text-navy/60">
                    {currentUser.roles.join(" · ")}
                  </span>
                )}
              </span>
            </div>

            <div ref={topControls} className="flex shrink-0 items-center gap-2">
              <button type="button" ref={bell} className={iconButton}
                aria-label={unread.length ? `Notifications (${unread.length} unread)` : "Notifications"}
                aria-expanded={popover === "notifications"} aria-controls={popover === "notifications" ? `${id}-notifications` : undefined}
                onClick={() => setPopover(popover === "notifications" ? null : "notifications")}>
                <Bell aria-hidden="true" className="size-5" />
                {unread.length > 0 && (
                  <span aria-hidden="true" className="absolute -top-0.5 -right-0.5 rounded-full bg-error px-1.5 py-0.5 text-[10px] font-semibold text-card">
                    {unread.length > 99 ? "99+" : unread.length}
                  </span>
                )}
              </button>

              {popover === "notifications" && (
                <section id={`${id}-notifications`} aria-labelledby={`${id}-notifications-title`}
                  className={`absolute inset-x-4 top-full mt-2 max-h-[min(70dvh,32rem)] overflow-y-auto p-3 shadow-lg sm:right-6 sm:left-auto sm:w-96 lg:right-8 ${panel}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
                    <h2 id={`${id}-notifications-title`} className="text-sm font-semibold text-midnight">Notifications</h2>
                    {unread.length > 0 && (
                      <Button variant="ghost" size="xs" onClick={readAll} leftIcon={<CheckCheck aria-hidden="true" className="size-4" />}>
                        Mark all as read
                      </Button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <p className="py-5 text-center text-sm text-navy/70">No notifications.</p>
                  ) : (
                    <ul className="divide-y divide-border">
                      {notifications.map((notification) => {
                        const {
                          id: notificationId, type, title, createdAt, message, href,
                          relatedModule, relatedRecord, requiredPermission, targetPermission,
                        } = notification;
                        const read = isRead(notification);
                        return (
                          <li key={notificationId} className="space-y-2 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <StatusBadge status={type} showIcon={false} />
                              <StatusBadge status={read ? "Read" : "Unread"} showIcon={false} />
                              <span className="text-xs text-navy/70">{createdAt}</span>
                            </div>
                            <h3 className="text-sm font-semibold text-midnight">{title}</h3>
                            <p className="wrap-anywhere text-sm text-navy">{message}</p>
                            {(relatedModule || relatedRecord) && (
                              <p className="wrap-anywhere text-xs text-navy/70">
                                {[relatedModule, relatedRecord].filter(Boolean).join(" · ")}
                              </p>
                            )}
                            <div className="flex flex-wrap items-center gap-2">
                              {href && can(targetPermission ?? requiredPermission) && (
                                <Link href={href} aria-label={`Open related record for ${title}`} className={`${textLink} text-xs`}
                                  onClick={() => readOne(notification)} onNavigate={() => setPopover(null)}>
                                  Open related record
                                </Link>
                              )}
                              {!read && (
                                <ActionButton intent="view" size="xs" aria-label={`Mark ${title} as read`}
                                  onClick={() => { readOne(notification); bell.current?.focus(); }}>
                                  Mark as read
                                </ActionButton>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {can("notification:view") && (
                    <div className="border-t border-border pt-2">
                      <Link href="/operations/communication" onNavigate={() => setPopover(null)} className={`${textLink} text-sm`}>
                        View notification history
                      </Link>
                    </div>
                  )}
                </section>
              )}

              {currentUser && (
                <button type="button" ref={profile}
                  aria-label={`Profile menu for ${fullName}`} aria-expanded={popover === "profile"}
                  aria-controls={popover === "profile" ? `${id}-profile` : undefined}
                  className={`flex h-10 items-center gap-1.5 rounded-md px-1.5 text-sm font-medium text-navy hover:bg-mist ${focusRing}`}
                  onClick={() => setPopover(popover === "profile" ? null : "profile")}>
                  <span aria-hidden="true" className="inline-flex size-8 items-center justify-center rounded-full bg-navy text-xs font-bold text-card">{initials}</span>
                  <span className="hidden max-w-[9rem] truncate sm:inline">{fullName}</span>
                  <ChevronDown aria-hidden="true" className="size-4 text-navy/70" />
                </button>
              )}

              {popover === "profile" && currentUser && (
                <div id={`${id}-profile`} className={`absolute top-full right-4 mt-2 w-64 max-w-[calc(100vw-2rem)] p-2 shadow-lg sm:right-6 lg:right-8 ${panel}`}>
                  <div className="border-b border-border px-3 py-2">
                    <p className="wrap-anywhere text-sm font-semibold text-midnight">{fullName}</p>
                    {currentUser.email && fullName !== currentUser.email && (
                      <p className="wrap-anywhere mt-1 text-xs text-navy/70">{currentUser.email}</p>
                    )}
                    <p className="mt-1 text-xs text-navy/70">{currentUser.roles.join(" · ")}</p>
                  </div>
                  <Link href="/profile" onNavigate={() => setPopover(null)} className={navLink}>
                    <UserRound aria-hidden="true" className="size-4" /> Profile
                  </Link>
                  <Link href="/profile#password" onNavigate={() => setPopover(null)} className={navLink}>
                    <KeyRound aria-hidden="true" className="size-4" /> Change password
                  </Link>
                  <button type="button" className={`${navLink} w-full text-error hover:bg-mist`}
                    onClick={() => { profile.current?.focus(); setPopover(null); setConfirmLogout(true); }}>
                    <LogOut aria-hidden="true" className="size-4" /> Logout
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <Breadcrumbs trail={trail} />
        <main
          id={`${id}-main`}
          tabIndex={-1}
          className={`mx-auto w-full flex-1 px-4 py-6 sm:px-6 lg:px-8 ${
            wideContent ? "max-w-[90rem]" : "max-w-7xl"
          }`}
        >
          {platformHome && !isBackendAuthConfigured() ? (
            <DemoModeBanner className="mb-4" />
          ) : null}
          {nestOn ? <SubscriptionAccessBanner /> : null}
          {children}
        </main>
        <footer className="border-t border-border bg-card px-4 py-4 text-xs text-navy/70 sm:px-6 lg:px-8">
          <div
            className={`mx-auto flex flex-wrap items-center justify-between gap-3 ${
              wideContent ? "max-w-[90rem]" : "max-w-7xl"
            }`}
          >
            <span>
              {platformHome
                ? "AcciSure manages insurance companies. This account does not run their insurance business."
                : "This workspace is one insurance company's own business."}
            </span>
            <div className="flex flex-wrap gap-4">
              <Link href="/privacy-policy" className={textLink}>Privacy policy</Link>
              <Link href="/terms" className={textLink}>Terms &amp; conditions</Link>
            </div>
          </div>
        </footer>
      </div>

      <ConfirmDialog open={confirmLogout} title="Log out of AcciSure?"
        description="This will end your current session." confirmLabel="Logout"
        intent="danger" onConfirm={finishLogout} onCancel={() => setConfirmLogout(false)} />
    </div>
  );
}
