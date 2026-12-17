"use client";

import {
  EMPTY_POLICE,
  assignPoliceInvestigation,
  closePoliceInvestigation,
  createPoliceInvestigation,
  permitPoliceMaterials,
  recordOfficialPoliceReport,
  updatePoliceFindings,
  updatePoliceInvestigationStatus,
  type PoliceActor,
  type PoliceCreateInput,
  type PoliceInvestigationStatus,
  type PoliceState,
} from "./police-core";

export { EMPTY_POLICE };

const KEY = "accisure_police_v1";
const listeners = new Set<() => void>();
let cached = "";
let state = EMPTY_POLICE;

function normalize(raw: unknown): PoliceState {
  const value = raw as Partial<PoliceState> | null;
  return {
    investigations: Array.isArray(value?.investigations) ? value.investigations : [],
  };
}

function read(): PoliceState {
  if (typeof window === "undefined") return EMPTY_POLICE;
  const raw = window.localStorage.getItem(KEY);
  if (!raw) return EMPTY_POLICE;
  if (raw === cached) return state;
  try {
    state = normalize(JSON.parse(raw));
    cached = raw;
    return state;
  } catch {
    return EMPTY_POLICE;
  }
}

function write(next: PoliceState) {
  if (typeof window === "undefined") return;
  cached = JSON.stringify(next);
  state = next;
  window.localStorage.setItem(KEY, cached);
  listeners.forEach((listener) => listener());
}

export function subscribePolice(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function readPolice() {
  return read();
}

export function savePoliceInvestigation(actor: PoliceActor, input: PoliceCreateInput) {
  const result = createPoliceInvestigation(read(), actor, input, new Date().toISOString());
  if (!result.error) write(result.state);
  return result;
}

export function setPoliceAssignment(
  actor: PoliceActor,
  id: string,
  assignment: { officerAccountId: string; officerName: string }
) {
  const result = assignPoliceInvestigation(
    read(),
    actor,
    id,
    assignment,
    new Date().toISOString()
  );
  if (!result.error) write(result.state);
  return result.error;
}

export function setPoliceStatus(
  actor: PoliceActor,
  id: string,
  status: PoliceInvestigationStatus
) {
  const result = updatePoliceInvestigationStatus(
    read(),
    actor,
    id,
    status,
    new Date().toISOString()
  );
  if (!result.error) write(result.state);
  return result.error;
}

export function setPoliceFindings(actor: PoliceActor, id: string, findings: string) {
  const result = updatePoliceFindings(read(), actor, id, findings, new Date().toISOString());
  if (!result.error) write(result.state);
  return result.error;
}

export function saveOfficialPoliceReport(
  actor: PoliceActor,
  id: string,
  input: {
    reportNumber: string;
    issuingAuthority: string;
    issueDate: string;
    documentRef: string;
  }
) {
  const result = recordOfficialPoliceReport(
    read(),
    actor,
    id,
    input,
    new Date().toISOString()
  );
  if (!result.error) write(result.state);
  return result.error;
}

export function permitPoliceRelease(
  actor: PoliceActor,
  id: string,
  input: { findings?: boolean; report?: boolean }
) {
  const result = permitPoliceMaterials(read(), actor, id, input, new Date().toISOString());
  if (!result.error) write(result.state);
  return result.error;
}

export function closePoliceCase(actor: PoliceActor, id: string) {
  const result = closePoliceInvestigation(read(), actor, id, new Date().toISOString());
  if (!result.error) write(result.state);
  return result.error;
}
