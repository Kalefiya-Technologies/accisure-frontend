"use client";

export type IntegrationStatus = "Operational" | "Degraded" | "Down" | "Not configured";

export type IntegrationCategory =
  | "Payments"
  | "Email"
  | "SMS"
  | "AI"
  | "API"
  | "Identity";

export interface PlatformIntegration {
  id: string;
  name: string;
  category: IntegrationCategory;
  provider: string;
  status: IntegrationStatus;
  endpoint: string;
  lastCheckedAt: string;
  notes: string;
}

const STORAGE_KEY = "accisure.platformIntegrations.v2";

const STATUS_CYCLE: IntegrationStatus[] = [
  "Operational",
  "Degraded",
  "Down",
  "Not configured",
];

function writeAll(rows: PlatformIntegration[]) {
  if (typeof window === "undefined" || !window.localStorage) return rows;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(rows));
  } catch {
    // ignore
  }
  return rows;
}

export function readPlatformIntegrations(): PlatformIntegration[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return writeAll([]);
    const parsed = JSON.parse(raw) as PlatformIntegration[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addPlatformIntegration(
  input: Omit<PlatformIntegration, "id" | "lastCheckedAt">
): PlatformIntegration[] {
  const rows = readPlatformIntegrations();
  const id = `INT-${Date.now().toString(36).toUpperCase()}`;
  return writeAll([
    {
      id,
      name: input.name.trim(),
      category: input.category,
      provider: input.provider.trim(),
      status: input.status,
      endpoint: input.endpoint.trim(),
      notes: input.notes.trim(),
      lastCheckedAt: new Date().toISOString(),
    },
    ...rows,
  ]);
}

export function updateIntegrationStatus(
  id: string,
  status: IntegrationStatus
): PlatformIntegration[] {
  const next = readPlatformIntegrations().map((row) =>
    row.id === id
      ? { ...row, status, lastCheckedAt: new Date().toISOString() }
      : row
  );
  return writeAll(next);
}

export function cycleIntegrationStatus(id: string): PlatformIntegration[] {
  const rows = readPlatformIntegrations();
  const current = rows.find((row) => row.id === id);
  if (!current) return rows;
  const index = STATUS_CYCLE.indexOf(current.status);
  const status = STATUS_CYCLE[(index + 1) % STATUS_CYCLE.length] ?? "Not configured";
  return updateIntegrationStatus(id, status);
}

export function refreshIntegrationCheck(id: string): PlatformIntegration[] {
  const next = readPlatformIntegrations().map((row) =>
    row.id === id ? { ...row, lastCheckedAt: new Date().toISOString() } : row
  );
  return writeAll(next);
}

export function saveIntegrationNotes(
  id: string,
  notes: string
): PlatformIntegration[] {
  const next = readPlatformIntegrations().map((row) =>
    row.id === id ? { ...row, notes: notes.trim() } : row
  );
  return writeAll(next);
}

export function deletePlatformIntegration(id: string): PlatformIntegration[] {
  return writeAll(readPlatformIntegrations().filter((row) => row.id !== id));
}
