"use client";

import { BACKEND_SESSION_EVENT } from "@/app/lib/backend-session";
import {
  isCompanyApiSession,
  isPoliceApiSession,
  nestErrorMessage,
} from "@/app/lib/nest-fetch";
import * as policeApi from "@/app/lib/police-api";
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
/** Server records for a Nest company or police session; never written to browser storage. */
let remote: PoliceState | null = null;
let remoteLoad = 0;

function isRemotePoliceSession(): boolean {
  return isPoliceApiSession() || isCompanyApiSession();
}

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

function notify() {
  listeners.forEach((listener) => listener());
}

function write(next: PoliceState) {
  if (typeof window === "undefined") return;
  cached = JSON.stringify(next);
  state = next;
  window.localStorage.setItem(KEY, cached);
  notify();
}

if (typeof window !== "undefined") {
  window.addEventListener(BACKEND_SESSION_EVENT, () => {
    remote = null;
    remoteLoad += 1;
    notify();
  });
}

export function subscribePolice(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Stable references matter: `useSyncExternalStore` compares snapshots by identity. */
export function readPolice() {
  if (isRemotePoliceSession()) return remote ?? EMPTY_POLICE;
  return read();
}

export type PoliceSyncResult = { ok: true } | { ok: false; error: string };

/** Loads the investigations this user may see; a no-op outside a Nest company/police session. */
export async function syncPoliceFromServer(): Promise<PoliceSyncResult> {
  if (!isRemotePoliceSession()) return { ok: true };
  const load = ++remoteLoad;
  try {
    const investigations = isPoliceApiSession()
      ? await policeApi.listPolicePortalInvestigations()
      : await policeApi.listCompanyPoliceInvestigations();
    if (load === remoteLoad) {
      remote = { investigations };
      notify();
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: nestErrorMessage(error) };
  }
}

/** Runs a server call, reloads the list, and returns an error message when it fails. */
async function changeRemote(
  call: () => Promise<unknown>
): Promise<string | undefined> {
  try {
    await call();
  } catch (error) {
    return nestErrorMessage(error);
  }
  await syncPoliceFromServer();
  return undefined;
}

export async function savePoliceInvestigation(
  actor: PoliceActor,
  input: PoliceCreateInput
): Promise<{ id?: string; error?: string }> {
  if (!isCompanyApiSession()) {
    const result = createPoliceInvestigation(
      read(),
      actor,
      input,
      new Date().toISOString()
    );
    if (!result.error) write(result.state);
    return { id: result.id, error: result.error };
  }
  const checked = createPoliceInvestigation(
    EMPTY_POLICE,
    actor,
    input,
    new Date().toISOString()
  );
  if (checked.error) return { error: checked.error };
  if (!input.policeOrganizationId?.trim()) {
    return { error: "Select a Traffic Police station before referring." };
  }
  try {
    const created = await policeApi.referInvestigation({
      accidentId: input.accidentId,
      policeOrganizationId: input.policeOrganizationId,
      summary: input.summary,
    });
    await syncPoliceFromServer();
    return { id: created.id };
  } catch (error) {
    return { error: nestErrorMessage(error) };
  }
}

export async function openDirectPoliceCase(input: {
  location?: string;
  summary: string;
  plateNumbers?: string[];
}): Promise<{ id?: string; error?: string }> {
  if (input.summary.trim().length < 10) {
    return { error: "Summary must be at least 10 characters." };
  }
  try {
    const created = await policeApi.openDirectInvestigation(input);
    await syncPoliceFromServer();
    return { id: created.id };
  } catch (error) {
    return { error: nestErrorMessage(error) };
  }
}

export async function openPoliceCaseFromGuestReport(
  guestReportId: string,
  input?: { summary?: string; plateNumbers?: string[] }
): Promise<{ id?: string; error?: string }> {
  try {
    const created = await policeApi.openInvestigationFromGuestReport(
      guestReportId,
      input
    );
    await syncPoliceFromServer();
    return { id: created.id };
  } catch (error) {
    return { error: nestErrorMessage(error) };
  }
}

export async function setPoliceAssignment(
  actor: PoliceActor,
  id: string,
  assignment: { officerAccountId: string; officerName: string }
): Promise<string | undefined> {
  if (isRemotePoliceSession()) {
    const officerId = assignment.officerAccountId.trim();
    if (!officerId) return "Assigned officer is required.";
    return changeRemote(() => policeApi.assignInvestigationOfficer(id, officerId));
  }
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

export async function setPoliceStatus(
  actor: PoliceActor,
  id: string,
  status: PoliceInvestigationStatus
): Promise<string | undefined> {
  if (isRemotePoliceSession()) {
    return changeRemote(() => policeApi.changeInvestigationStatus(id, status));
  }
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

export async function setPoliceFindings(
  actor: PoliceActor,
  id: string,
  findings: string,
  plateNumbers?: string[]
): Promise<string | undefined> {
  if (isRemotePoliceSession()) {
    if (findings.trim().length < 10) {
      return "Findings must be at least 10 characters.";
    }
    return changeRemote(() =>
      policeApi.saveInvestigationFindings(id, findings, plateNumbers)
    );
  }
  const result = updatePoliceFindings(
    read(),
    actor,
    id,
    findings,
    new Date().toISOString()
  );
  if (!result.error) write(result.state);
  return result.error;
}

export async function saveOfficialPoliceReport(
  actor: PoliceActor,
  id: string,
  input: {
    reportNumber: string;
    issuingAuthority: string;
    issueDate: string;
    documentRef: string;
  }
): Promise<string | undefined> {
  if (isRemotePoliceSession()) {
    if (
      !input.reportNumber.trim() ||
      !input.issuingAuthority.trim() ||
      !input.issueDate.trim() ||
      !input.documentRef.trim()
    ) {
      return "Official report number, issuing authority, issue date, and document are required.";
    }
    return changeRemote(() => policeApi.saveInvestigationReport(id, input));
  }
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

export async function permitPoliceRelease(
  actor: PoliceActor,
  id: string,
  input: { findings?: boolean; report?: boolean }
): Promise<string | undefined> {
  if (isRemotePoliceSession()) {
    if (!input.findings && !input.report) {
      return "Choose findings or the official report to permit.";
    }
    return changeRemote(() => policeApi.permitInvestigationMaterials(id, input));
  }
  const result = permitPoliceMaterials(
    read(),
    actor,
    id,
    input,
    new Date().toISOString()
  );
  if (!result.error) write(result.state);
  return result.error;
}

export async function closePoliceCase(
  actor: PoliceActor,
  id: string
): Promise<string | undefined> {
  if (isRemotePoliceSession()) {
    return changeRemote(() => policeApi.changeInvestigationStatus(id, "Closed"));
  }
  const result = closePoliceInvestigation(
    read(),
    actor,
    id,
    new Date().toISOString()
  );
  if (!result.error) write(result.state);
  return result.error;
}
