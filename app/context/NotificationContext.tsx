"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { useAuth } from "@/app/context/AuthContext";
import type { DashboardNotification } from "@/app/lib/dashboard-types";
import {
  isRealInsurerScope,
  staffInsurerId,
} from "@/app/lib/insurer-scope";
import { useToast } from "@/app/components/ui";

const STORAGE_KEY = "accisure_notifications_v1";
const EMPTY_LIST: DashboardNotification[] = [];

let cachedRaw: string | null = null;
let cachedParsed: DashboardNotification[] = EMPTY_LIST;
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

function readStoredNotifications(): DashboardNotification[] {
  if (typeof window === "undefined") return EMPTY_LIST;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_LIST;
    if (raw === cachedRaw) return cachedParsed;
    const parsed = JSON.parse(raw) as DashboardNotification[];
    cachedRaw = raw;
    cachedParsed = Array.isArray(parsed) ? parsed : EMPTY_LIST;
    return cachedParsed;
  } catch {
    return EMPTY_LIST;
  }
}

function writeStoredNotifications(next: DashboardNotification[]) {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(next);
  cachedRaw = serialized;
  cachedParsed = next;
  window.localStorage.setItem(STORAGE_KEY, serialized);
  emitChange();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) listener();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", handleStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

export type NewSystemNotification = Omit<
  DashboardNotification,
  "id" | "createdAt" | "read"
>;

interface NotificationContextValue {
  notifications: DashboardNotification[];
  unreadCount: number;
  wsStatus: "disabled" | "connected" | "disconnected";
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  emitSystemNotification: (event: NewSystemNotification) => void;
  refreshNotifications: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue | null>(
  null
);

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { currentUser, effectivePermissions } = useAuth();
  const { showToast } = useToast();

  const stored = useSyncExternalStore(
    subscribe,
    readStoredNotifications,
    () => EMPTY_LIST
  );

  const [remoteNotifications, setRemoteNotifications] =
    useState<DashboardNotification[]>(EMPTY_LIST);
  const wsConfigured = Boolean(
    (process.env.NEXT_PUBLIC_WS_URL ?? "").trim()
  );
  const [wsConnected, setWsConnected] = useState(false);

  const refreshNotifications = useCallback(async () => {
    if (!currentUser) return;
    const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(
      /\/$/,
      ""
    );
    try {
      const res = await fetch(`${apiBase}/api/notifications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: currentUser.id,
          permissions: effectivePermissions,
        }),
        cache: "no-store",
      });
      if (!res.ok) return;
      const payload = (await res.json()) as {
        notifications?: DashboardNotification[];
      };
      if (Array.isArray(payload.notifications)) {
        setRemoteNotifications(payload.notifications);
      }
    } catch {
      // Preserve existing state if network request fails
    }
  }, [currentUser, effectivePermissions]);

  useEffect(() => {
    if (!currentUser) return;
    const controller = new AbortController();
    const apiBase = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(
      /\/$/,
      ""
    );

    fetch(`${apiBase}/api/notifications`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        userId: currentUser.id,
        permissions: effectivePermissions,
      }),
      cache: "no-store",
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { notifications?: DashboardNotification[] } | null) => {
        if (payload && Array.isArray(payload.notifications)) {
          setRemoteNotifications(payload.notifications);
        }
      })
      .catch(() => {
        // Ignore aborted requests
      });

    return () => controller.abort();
  }, [currentUser, effectivePermissions]);

  // Real-time WebSocket subscription when NEXT_PUBLIC_WS_URL is configured
  useEffect(() => {
    const wsUrl = (process.env.NEXT_PUBLIC_WS_URL ?? "").trim();
    if (!wsUrl || !currentUser) return;

    let socket: WebSocket | null = null;
    try {
      socket = new WebSocket(`${wsUrl}?userId=${encodeURIComponent(currentUser.id)}`);
      socket.onopen = () => setWsConnected(true);
      socket.onclose = () => setWsConnected(false);
      socket.onerror = () => setWsConnected(false);
      socket.onmessage = (msg) => {
        try {
          const incoming = JSON.parse(String(msg.data)) as DashboardNotification;
          if (!incoming?.id || !incoming?.title) return;
          const current = readStoredNotifications();
          if (current.some((n) => n.id === incoming.id)) return;
          writeStoredNotifications([{ ...incoming, read: false }, ...current]);
          showToast({
            type: "info",
            title: incoming.title,
            message: incoming.message,
          });
        } catch {
          // Ignore malformed frames
        }
      };
    } catch {
      // WebSocket connection unavailable
    }

    return () => {
      if (socket) socket.close();
      setWsConnected(false);
    };
  }, [currentUser, showToast]);

  const wsStatus: NotificationContextValue["wsStatus"] = !wsConfigured
    ? "disabled"
    : wsConnected
    ? "connected"
    : "disconnected";

  const insurerScope = useMemo(() => {
    if (!currentUser) return undefined;
    return staffInsurerId({
      accountId: currentUser.id,
      insurerId: currentUser.insurerId,
      roles: currentUser.roles,
    });
  }, [currentUser]);

  const authorizedNotifications = useMemo(() => {
    if (!currentUser) return EMPTY_LIST;
    const permSet = new Set<string>(effectivePermissions);
    const mergedMap = new Map<string, DashboardNotification>();

    for (const item of remoteNotifications) {
      mergedMap.set(item.id, item);
    }
    for (const item of stored) {
      mergedMap.set(item.id, item);
    }

    return Array.from(mergedMap.values())
      .filter((n) => {
        if (!permSet.has(n.requiredPermission)) return false;
        if (!insurerScope) return true;
        if (!isRealInsurerScope(insurerScope)) return !n.insurerId;
        return !n.insurerId || n.insurerId === insurerScope;
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [currentUser, effectivePermissions, insurerScope, remoteNotifications, stored]);

  const unreadCount = useMemo(
    () => authorizedNotifications.filter((n) => !n.read).length,
    [authorizedNotifications]
  );

  const markAsRead = useCallback((id: string) => {
    const current = readStoredNotifications();
    const existsInStored = current.some((n) => n.id === id);
    if (existsInStored) {
      writeStoredNotifications(
        current.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    }
    setRemoteNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  }, []);

  const markAllAsRead = useCallback(() => {
    const current = readStoredNotifications();
    if (current.length > 0) {
      writeStoredNotifications(current.map((n) => ({ ...n, read: true })));
    }
    setRemoteNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const emitSystemNotification = useCallback(
    (event: NewSystemNotification) => {
      const scopedInsurer = isRealInsurerScope(insurerScope)
        ? insurerScope
        : undefined;
      const next: DashboardNotification = {
        ...event,
        ...(event.insurerId ?? scopedInsurer
          ? { insurerId: event.insurerId ?? scopedInsurer }
          : {}),
        id: `NTF-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        createdAt: new Date().toISOString().replace("T", " ").slice(0, 19),
        read: false,
      };
      const current = readStoredNotifications();
      writeStoredNotifications([next, ...current]);
    },
    [insurerScope]
  );

  const value = useMemo<NotificationContextValue>(
    () => ({
      notifications: authorizedNotifications,
      unreadCount,
      wsStatus,
      markAsRead,
      markAllAsRead,
      emitSystemNotification,
      refreshNotifications,
    }),
    [
      authorizedNotifications,
      unreadCount,
      wsStatus,
      markAsRead,
      markAllAsRead,
      emitSystemNotification,
      refreshNotifications,
    ]
  );

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) {
    throw new Error(
      "useNotifications must be used inside NotificationProvider"
    );
  }
  return ctx;
}
