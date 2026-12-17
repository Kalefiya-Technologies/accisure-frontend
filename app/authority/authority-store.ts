"use client";

import {
  EMPTY_AUTHORITY,
  closeAuthorityReferral,
  createAuthorityReferral,
  updateAuthorityReferralStatus,
  type AuthorityActor,
  type AuthorityCreateInput,
  type AuthorityReferralStatus,
  type AuthorityState,
} from "./authority-core";

export { EMPTY_AUTHORITY };

const KEY = "accisure_authority_v1";
const listeners = new Set<() => void>();
let cached = "";
let state = EMPTY_AUTHORITY;

function normalize(raw: unknown): AuthorityState {
  const value = raw as Partial<AuthorityState> | null;
  return {
    referrals: Array.isArray(value?.referrals) ? value.referrals : [],
  };
}

function read(): AuthorityState {
  if (typeof window === "undefined") return EMPTY_AUTHORITY;
  const raw = window.localStorage.getItem(KEY);
  if (!raw) return EMPTY_AUTHORITY;
  if (raw === cached) return state;
  try {
    state = normalize(JSON.parse(raw));
    cached = raw;
    return state;
  } catch {
    return EMPTY_AUTHORITY;
  }
}

function write(next: AuthorityState) {
  if (typeof window === "undefined") return;
  cached = JSON.stringify(next);
  state = next;
  window.localStorage.setItem(KEY, cached);
  listeners.forEach((listener) => listener());
}

export function subscribeAuthority(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function readAuthority() {
  return read();
}

export function saveAuthorityReferral(actor: AuthorityActor, input: AuthorityCreateInput) {
  const result = createAuthorityReferral(read(), actor, input, new Date().toISOString());
  if (!result.error) write(result.state);
  return result;
}

export function setAuthorityStatus(
  actor: AuthorityActor,
  id: string,
  status: AuthorityReferralStatus
) {
  const result = updateAuthorityReferralStatus(
    read(),
    actor,
    id,
    status,
    new Date().toISOString()
  );
  if (!result.error) write(result.state);
  return result.error;
}

export function closeAuthorityCase(actor: AuthorityActor, id: string, outcome: string) {
  const result = closeAuthorityReferral(
    read(),
    actor,
    id,
    outcome,
    new Date().toISOString()
  );
  if (!result.error) write(result.state);
  return result.error;
}
