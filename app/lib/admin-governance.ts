"use client";

export interface SystemSecuritySettings {
  minPasswordLength: number;
  requireEmailVerification: boolean;
  allowSelfRegistration: boolean;
  sessionIdleTimeoutMinutes: number;
  auditLoggingEnabled: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface CommunicationSettings {
  inAppAlertsEnabled: boolean;
  emailNotificationsEnabled: boolean;
  smsAlertsEnabled: boolean;
  overdueReminderDays: number;
  customerVerificationAlerts: boolean;
  claimStatusAlerts: boolean;
  securityAuditAlerts: boolean;
  updatedAt: string;
  updatedBy: string;
}

export type AdminAuditCategory =
  | "Account"
  | "Access"
  | "Security"
  | "Communication"
  | "System";

export interface AdminAuditRecord {
  id: string;
  category: AdminAuditCategory;
  action: string;
  actorName: string;
  actorId: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface AdminGovernanceState {
  securitySettings: SystemSecuritySettings;
  communicationSettings: CommunicationSettings;
  auditRecords: AdminAuditRecord[];
}

const GOVERNANCE_STORAGE_KEY = "accisure_admin_governance_v1";
const MAX_AUDIT_RECORDS = 200;

export const DEFAULT_SECURITY_SETTINGS: SystemSecuritySettings = {
  minPasswordLength: 8,
  requireEmailVerification: true,
  allowSelfRegistration: false,
  sessionIdleTimeoutMinutes: 60,
  auditLoggingEnabled: true,
  updatedAt: "2026-12-01T00:00:00.000Z",
  updatedBy: "System Default",
};

export const DEFAULT_COMMUNICATION_SETTINGS: CommunicationSettings = {
  inAppAlertsEnabled: true,
  emailNotificationsEnabled: true,
  smsAlertsEnabled: false,
  overdueReminderDays: 7,
  customerVerificationAlerts: true,
  claimStatusAlerts: true,
  securityAuditAlerts: true,
  updatedAt: "2026-12-01T00:00:00.000Z",
  updatedBy: "System Default",
};

export const DEFAULT_ADMIN_GOVERNANCE_STATE: AdminGovernanceState = {
  securitySettings: DEFAULT_SECURITY_SETTINGS,
  communicationSettings: DEFAULT_COMMUNICATION_SETTINGS,
  auditRecords: [],
};

const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cachedState: AdminGovernanceState = DEFAULT_ADMIN_GOVERNANCE_STATE;

function emitChange() {
  for (const listener of listeners) listener();
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function normalizeGovernanceState(
  raw: Partial<AdminGovernanceState> | null | undefined
): AdminGovernanceState {
  const sec = raw?.securitySettings;
  const comm = raw?.communicationSettings;
  return {
    securitySettings: {
      minPasswordLength: clampNumber(
        sec?.minPasswordLength,
        DEFAULT_SECURITY_SETTINGS.minPasswordLength,
        8,
        32
      ),
      requireEmailVerification:
        typeof sec?.requireEmailVerification === "boolean"
          ? sec.requireEmailVerification
          : DEFAULT_SECURITY_SETTINGS.requireEmailVerification,
      allowSelfRegistration:
        typeof sec?.allowSelfRegistration === "boolean"
          ? sec.allowSelfRegistration
          : DEFAULT_SECURITY_SETTINGS.allowSelfRegistration,
      sessionIdleTimeoutMinutes: clampNumber(
        sec?.sessionIdleTimeoutMinutes,
        DEFAULT_SECURITY_SETTINGS.sessionIdleTimeoutMinutes,
        5,
        480
      ),
      auditLoggingEnabled:
        typeof sec?.auditLoggingEnabled === "boolean"
          ? sec.auditLoggingEnabled
          : DEFAULT_SECURITY_SETTINGS.auditLoggingEnabled,
      updatedAt:
        typeof sec?.updatedAt === "string"
          ? sec.updatedAt
          : DEFAULT_SECURITY_SETTINGS.updatedAt,
      updatedBy:
        typeof sec?.updatedBy === "string"
          ? sec.updatedBy
          : DEFAULT_SECURITY_SETTINGS.updatedBy,
    },
    communicationSettings: {
      inAppAlertsEnabled:
        typeof comm?.inAppAlertsEnabled === "boolean"
          ? comm.inAppAlertsEnabled
          : DEFAULT_COMMUNICATION_SETTINGS.inAppAlertsEnabled,
      emailNotificationsEnabled:
        typeof comm?.emailNotificationsEnabled === "boolean"
          ? comm.emailNotificationsEnabled
          : DEFAULT_COMMUNICATION_SETTINGS.emailNotificationsEnabled,
      smsAlertsEnabled:
        typeof comm?.smsAlertsEnabled === "boolean"
          ? comm.smsAlertsEnabled
          : DEFAULT_COMMUNICATION_SETTINGS.smsAlertsEnabled,
      overdueReminderDays: clampNumber(
        comm?.overdueReminderDays,
        DEFAULT_COMMUNICATION_SETTINGS.overdueReminderDays,
        1,
        60
      ),
      customerVerificationAlerts:
        typeof comm?.customerVerificationAlerts === "boolean"
          ? comm.customerVerificationAlerts
          : DEFAULT_COMMUNICATION_SETTINGS.customerVerificationAlerts,
      claimStatusAlerts:
        typeof comm?.claimStatusAlerts === "boolean"
          ? comm.claimStatusAlerts
          : DEFAULT_COMMUNICATION_SETTINGS.claimStatusAlerts,
      securityAuditAlerts:
        typeof comm?.securityAuditAlerts === "boolean"
          ? comm.securityAuditAlerts
          : DEFAULT_COMMUNICATION_SETTINGS.securityAuditAlerts,
      updatedAt:
        typeof comm?.updatedAt === "string"
          ? comm.updatedAt
          : DEFAULT_COMMUNICATION_SETTINGS.updatedAt,
      updatedBy:
        typeof comm?.updatedBy === "string"
          ? comm.updatedBy
          : DEFAULT_COMMUNICATION_SETTINGS.updatedBy,
    },
    auditRecords: Array.isArray(raw?.auditRecords)
      ? raw.auditRecords.slice(0, MAX_AUDIT_RECORDS)
      : [],
  };
}

export function readAdminGovernance(): AdminGovernanceState {
  if (typeof window === "undefined" || !window.localStorage) {
    return DEFAULT_ADMIN_GOVERNANCE_STATE;
  }
  try {
    const raw = window.localStorage.getItem(GOVERNANCE_STORAGE_KEY);
    if (!raw) return DEFAULT_ADMIN_GOVERNANCE_STATE;
    if (raw === cachedRaw) return cachedState;
    const parsed = JSON.parse(raw) as Partial<AdminGovernanceState>;
    const normalized = normalizeGovernanceState(parsed);
    cachedRaw = raw;
    cachedState = normalized;
    return normalized;
  } catch {
    return DEFAULT_ADMIN_GOVERNANCE_STATE;
  }
}

export function subscribeAdminGovernance(listener: () => void) {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === GOVERNANCE_STORAGE_KEY || event.key === null) listener();
  };
  if (typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function writeGovernanceState(next: AdminGovernanceState): AdminGovernanceState {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      const serialized = JSON.stringify(next);
      cachedRaw = serialized;
      cachedState = next;
      window.localStorage.setItem(GOVERNANCE_STORAGE_KEY, serialized);
      emitChange();
    }
  } catch {
    // Ignore storage failures
  }
  return next;
}

export function appendAdminAuditRecord(
  entry: Omit<AdminAuditRecord, "id" | "createdAt">
): AdminGovernanceState {
  const current = readAdminGovernance();
  if (!current.securitySettings.auditLoggingEnabled && entry.category !== "Security") {
    return current;
  }
  const record: AdminAuditRecord = {
    ...entry,
    id: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    createdAt: new Date().toISOString(),
  };
  return writeGovernanceState({
    ...current,
    auditRecords: [record, ...current.auditRecords].slice(0, MAX_AUDIT_RECORDS),
  });
}

export function updateSecuritySettings(
  patch: Partial<Omit<SystemSecuritySettings, "updatedAt" | "updatedBy">>,
  actorName: string
): AdminGovernanceState {
  const current = readAdminGovernance();
  const securitySettings = normalizeGovernanceState({
    ...current,
    securitySettings: {
      ...current.securitySettings,
      ...patch,
      updatedAt: new Date().toISOString(),
      updatedBy: actorName,
    },
  }).securitySettings;
  writeGovernanceState({ ...current, securitySettings });
  return appendAdminAuditRecord({
    category: "Security",
    action: "Updated platform security settings",
    actorName,
    actorId: actorName,
    target: "Platform Settings",
    details: "Security preferences saved.",
  });
}

export function updateCommunicationSettings(
  patch: Partial<Omit<CommunicationSettings, "updatedAt" | "updatedBy">>,
  actorName: string
): AdminGovernanceState {
  const current = readAdminGovernance();
  const communicationSettings = normalizeGovernanceState({
    ...current,
    communicationSettings: {
      ...current.communicationSettings,
      ...patch,
      updatedAt: new Date().toISOString(),
      updatedBy: actorName,
    },
  }).communicationSettings;
  writeGovernanceState({ ...current, communicationSettings });
  return appendAdminAuditRecord({
    category: "Communication",
    action: "Updated platform communication settings",
    actorName,
    actorId: actorName,
    target: "Platform Settings",
    details: "Communication preferences saved.",
  });
}
