import {
  isBackendAuthConfigured,
  isTokenPair,
  nestApiUrl,
  portalPath,
  type NestAuthError,
  type TokenPair,
} from "@/app/lib/backend-auth";
import {
  backendTokensRemembered,
  decodeAccessToken,
  loadBackendTokens,
  saveBackendTokens,
} from "@/app/lib/backend-session";

export class NestApiError extends Error implements NestAuthError {
  readonly code: string;
  readonly status: number;
  readonly details?: Record<string, unknown>;

  constructor(error: NestAuthError) {
    super(error.message);
    this.name = "NestApiError";
    this.code = error.code;
    this.status = error.status;
    this.details = error.details;
  }
}

export function isNestApiError(error: unknown): error is NestApiError {
  return error instanceof NestApiError;
}

export function nestErrorMessage(error: unknown): string {
  if (error instanceof TypeError) {
    return "Cannot reach the AcciSure server. Check the connection and try again.";
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return "Something went wrong. Try again.";
}

/** A company user signed in through Nest: CRM data lives on the server. */
export function isCompanyApiSession(): boolean {
  return isBackendAuthConfigured() && loadBackendTokens()?.portal === "COMPANY";
}

/** A garage manager signed in through Nest: garage portal data lives on the server. */
export function isGarageApiSession(): boolean {
  return isBackendAuthConfigured() && loadBackendTokens()?.portal === "GARAGE";
}

/** A centrally registered garage supplier signed in on the Nest garage portal. */
export function isGarageSupplierSession(): boolean {
  if (!isGarageApiSession()) return false;
  const session = loadBackendTokens();
  if (!session) return false;
  return Boolean(decodeAccessToken(session.accessToken)?.garageSupplierId);
}

/** A salvage buyer signed in through Nest: salvage lots and bids live on the server. */
export function isBuyerApiSession(): boolean {
  return isBackendAuthConfigured() && loadBackendTokens()?.portal === "BUYER";
}

/** A vehicle owner signed in through Nest: portal data lives on the server. */
export function isCustomerApiSession(): boolean {
  return isBackendAuthConfigured() && loadBackendTokens()?.portal === "CUSTOMER";
}

export function isRsifsApiSession(): boolean {
  return isBackendAuthConfigured() && loadBackendTokens()?.portal === "RSIFS";
}

export function isPoliceApiSession(): boolean {
  return isBackendAuthConfigured() && loadBackendTokens()?.portal === "POLICE";
}

export function isAssessorApiSession(): boolean {
  return isBackendAuthConfigured() && loadBackendTokens()?.portal === "ASSESSOR";
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function toApiError(status: number, body: unknown): NestApiError {
  const record =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  return new NestApiError({
    code: typeof record.code === "string" ? record.code : "HTTP_ERROR",
    message:
      typeof record.message === "string"
        ? record.message
        : Array.isArray(record.message)
          ? record.message.join(", ")
          : `Request failed (${status})`,
    status,
    details:
      record.details && typeof record.details === "object"
        ? (record.details as Record<string, unknown>)
        : undefined,
  });
}

let refreshing: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  const session = loadBackendTokens();
  if (!session) return null;
  const portal = portalPath(session.portal);
  const response = await fetch(
    nestApiUrl(`/api/v1/auth/${portal}/refresh`),
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken: session.refreshToken }),
    }
  );
  const body = await readBody(response);
  if (!response.ok || !isTokenPair(body)) return null;
  saveBackendTokens(body, session.portal, backendTokensRemembered());
  return body.accessToken;
}

/** Refresh tokens rotate, so parallel 401s must share one refresh call. */
function refreshOnce(): Promise<string | null> {
  refreshing ??= refreshAccessToken()
    .catch(() => null)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

/** Rotate the stored Nest session. Used to pick up new JWT claims without signing in again. */
export function refreshBackendSession(): Promise<string | null> {
  return refreshOnce();
}

function send(path: string, init: RequestInit, accessToken: string) {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);
  if (typeof init.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return fetch(nestApiUrl(path), { ...init, headers });
}

async function authorizedFetch(path: string, init: RequestInit): Promise<Response> {
  const session = isBackendAuthConfigured() ? loadBackendTokens() : null;
  if (!session) {
    throw new NestApiError({
      code: "AUTH_NO_SESSION",
      message: "Sign in to continue.",
      status: 401,
    });
  }
  const response = await send(path, init, session.accessToken);
  if (response.status !== 401) return response;

  const stored = loadBackendTokens()?.accessToken;
  const fresh =
    stored && stored !== session.accessToken ? stored : await refreshOnce();
  if (!fresh) {
    throw new NestApiError({
      code: "AUTH_SESSION_EXPIRED",
      message: "Your session has expired. Sign in again.",
      status: 401,
    });
  }
  return send(path, init, fresh);
}

export async function nestFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await authorizedFetch(path, init);
  } catch (error) {
    if (error instanceof TypeError) {
      throw new NestApiError({
        code: "NETWORK",
        message: nestErrorMessage(error),
        status: 0,
      });
    }
    throw error;
  }
  const body = await readBody(response);
  if (!response.ok) throw toApiError(response.status, body);
  return body as T;
}

export async function nestFetchBlob(path: string): Promise<Blob> {
  const response = await authorizedFetch(path, {});
  if (!response.ok) throw toApiError(response.status, await readBody(response));
  return response.blob();
}

export function nestChangePassword(
  currentPassword: string,
  newPassword: string,
): Promise<TokenPair> {
  return nestFetch<TokenPair>("/api/v1/auth/password/change", {
    method: "POST",
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}
