export type AuthorityReferralStatus =
  | "Referred"
  | "Under Review"
  | "Additional Information Required"
  | "Action Recorded"
  | "Closed";

export interface AuthorityReferral {
  id: string;
  referenceNumber: string;
  accidentId: string;
  accidentReference: string;
  location: string;
  authorityName: string;
  reason: string;
  status: AuthorityReferralStatus;
  outcome?: string;
  outcomeAuthorAccountId?: string;
  outcomeAuthorName?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  history: {
    id: string;
    action: string;
    note: string;
    actorAccountId: string;
    actorName: string;
    createdAt: string;
  }[];
}

export interface AuthorityState {
  referrals: AuthorityReferral[];
}

export const EMPTY_AUTHORITY: AuthorityState = { referrals: [] };

export interface AuthorityCreateInput {
  accidentId: string;
  accidentReference: string;
  location: string;
  authorityName: string;
  reason: string;
}

export type AuthorityActor = {
  accountId: string;
  name?: string;
  permissions?: string[];
};

function hasPermission(actor: AuthorityActor, permission: string) {
  return Boolean(actor.permissions?.includes(permission));
}

function historyEntry(
  actor: AuthorityActor,
  action: string,
  note: string,
  now: string
) {
  return {
    id: `ah-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    action,
    note,
    actorAccountId: actor.accountId,
    actorName: actor.name?.trim() || actor.accountId,
    createdAt: now,
  };
}

export function createAuthorityReferral(
  state: AuthorityState,
  actor: AuthorityActor,
  input: AuthorityCreateInput,
  now: string
): { state: AuthorityState; id?: string; error?: string } {
  if (!hasPermission(actor, "authority:refer")) {
    return { state, error: "Missing permission: authority:refer" };
  }
  if (!input.accidentId.trim() || !input.accidentReference.trim()) {
    return { state, error: "Accident reference is required." };
  }
  if (!input.authorityName.trim()) return { state, error: "Authority name is required." };
  if (input.reason.trim().length < 10) {
    return { state, error: "Referral reason must be at least 10 characters." };
  }
  const accidentId = input.accidentId.trim();
  const authorityName = input.authorityName.trim();
  if (
    state.referrals.some(
      (entry) =>
        entry.accidentId === accidentId &&
        entry.authorityName.toLowerCase() === authorityName.toLowerCase() &&
        entry.status !== "Closed"
    )
  ) {
    return { state, error: "This accident already has an open referral to that authority." };
  }
  const sequence = state.referrals.length + 1;
  const referral: AuthorityReferral = {
    id: `authority-${sequence}`,
    referenceNumber: `ATH-${String(sequence).padStart(3, "0")}`,
    accidentId,
    accidentReference: input.accidentReference.trim(),
    location: input.location.trim(),
    authorityName,
    reason: input.reason.trim(),
    status: "Referred",
    createdBy: actor.accountId,
    createdAt: now,
    updatedAt: now,
    history: [
      historyEntry(actor, "referred", "Authority referral opened. The accident record is unchanged.", now),
    ],
  };
  return {
    id: referral.id,
    state: { referrals: [referral, ...state.referrals] },
  };
}

export function listAuthorityReferrals(state: AuthorityState, actor: AuthorityActor) {
  if (!hasPermission(actor, "authority:view")) return [];
  return state.referrals;
}

export function updateAuthorityReferralStatus(
  state: AuthorityState,
  actor: AuthorityActor,
  id: string,
  status: AuthorityReferralStatus,
  now: string
): { state: AuthorityState; error?: string } {
  if (!hasPermission(actor, "authority:close")) {
    return { state, error: "Missing permission: authority:close" };
  }
  if (status === "Closed") {
    return {
      state,
      error: "Close the referral with an outcome. Changing status alone does not close it.",
    };
  }
  if (!state.referrals.some((entry) => entry.id === id)) {
    return { state, error: "Referral not found." };
  }
  return {
    state: {
      referrals: state.referrals.map((entry) =>
        entry.id === id
          ? {
              ...entry,
              status,
              updatedAt: now,
              history: [
                historyEntry(actor, "status", `Status changed to ${status}.`, now),
                ...entry.history,
              ],
            }
          : entry
      ),
    },
  };
}

export function closeAuthorityReferral(
  state: AuthorityState,
  actor: AuthorityActor,
  id: string,
  outcome: string,
  now: string
): { state: AuthorityState; error?: string } {
  if (!hasPermission(actor, "authority:close")) {
    return { state, error: "Missing permission: authority:close" };
  }
  if (outcome.trim().length < 10) {
    return { state, error: "Closure outcome must be at least 10 characters." };
  }
  const current = state.referrals.find((entry) => entry.id === id);
  if (!current) return { state, error: "Referral not found." };
  if (current.status === "Referred") {
    return { state, error: "Review the referral before closing it." };
  }
  if (current.status === "Closed") {
    return { state, error: "Referral is already closed." };
  }
  return {
    state: {
      referrals: state.referrals.map((entry) =>
        entry.id === id
          ? {
              ...entry,
              status: "Closed" as const,
              outcome: outcome.trim(),
              outcomeAuthorAccountId: actor.accountId,
              outcomeAuthorName: actor.name?.trim() || actor.accountId,
              updatedAt: now,
              history: [
                historyEntry(actor, "closed", outcome.trim(), now),
                ...entry.history,
              ],
            }
          : entry
      ),
    },
  };
}
