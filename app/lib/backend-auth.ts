/** NestJS Identity & Access client (platform / company login + TOTP MFA). */

export type AuthPortal =
  | "PLATFORM"
  | "COMPANY"
  | "GARAGE"
  | "CUSTOMER"
  | "BUYER"
  | "RSIFS"
  | "POLICE"
  | "ASSESSOR";

export type TokenPair = {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: "Bearer";
};

export type MfaRequired = {
  requiresTotp: true;
  mfaToken: string;
  code: string;
};

export type NestAuthError = {
  code: string;
  message: string;
  status: number;
  details?: Record<string, unknown>;
};

export type NestLoginSuccess =
  | { kind: "tokens"; tokens: TokenPair }
  | { kind: "mfa"; mfaToken: string };

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");

export const AUTH_SERVICE_UNAVAILABLE_MESSAGE =
  "The sign-in service is starting. Wait a moment and try again.";

const LOGIN_TRANSIENT_ATTEMPTS = 6;

export function isBackendAuthConfigured(): boolean {
  // Nest is the default auth provider and can be reached through the same-origin
  // /api/v1 proxy. Only an explicit false disables backend auth (demo mode).
  return Boolean(API_BASE) || process.env.NEXT_PUBLIC_USE_NEST_API !== "false";
}

export function backendAuthBaseUrl(): string {
  return API_BASE;
}

/** Absolute Nest URL, or a same-origin path when API_BASE is empty. */
export function nestApiUrl(path: string): string {
  const suffix = path.startsWith("/") ? path : `/${path}`;
  return `${API_BASE}${suffix}`;
}

export function portalPath(portal: AuthPortal): string {
  switch (portal) {
    case "PLATFORM":
      return "platform";
    case "GARAGE":
      return "garage";
    case "BUYER":
      return "buyer";
    case "CUSTOMER":
      return "customer";
    case "RSIFS":
      return "rsifs";
    case "POLICE":
      return "police";
    case "ASSESSOR":
      return "assessor";
    default:
      return "company";
  }
}

async function parseJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

function asError(
  status: number,
  body: unknown,
  fallback: string
): NestAuthError {
  const record = body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  return {
    code: typeof record.code === "string" ? record.code : "HTTP_ERROR",
    message:
      typeof record.message === "string"
        ? record.message
        : Array.isArray(record.message)
          ? record.message.join(", ")
          : fallback,
    status,
    details:
      record.details && typeof record.details === "object"
        ? (record.details as Record<string, unknown>)
        : undefined,
  };
}

export function isTokenPair(body: unknown): body is TokenPair {
  if (!body || typeof body !== "object") return false;
  const o = body as Record<string, unknown>;
  return (
    typeof o.accessToken === "string" &&
    typeof o.refreshToken === "string" &&
    typeof o.expiresIn === "number"
  );
}

function isMfaRequired(body: unknown): body is MfaRequired {
  if (!body || typeof body !== "object") return false;
  const o = body as Record<string, unknown>;
  return o.requiresTotp === true && typeof o.mfaToken === "string";
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function bodyMessage(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;
  if (typeof record.message === "string" && record.message.trim()) {
    return record.message;
  }
  if (Array.isArray(record.message)) {
    const joined = record.message
      .filter((item): item is string => typeof item === "string")
      .join(", ");
    return joined || null;
  }
  return null;
}

function isTransientLoginFailure(status: number, body: unknown): boolean {
  if (status === 502 || status === 503 || status === 504) return true;
  if (status !== 500) return false;
  return bodyMessage(body) === null;
}

function unavailableLoginError(status: number, body: unknown): NestAuthError {
  return {
    code: status === 0 ? "NETWORK" : "AUTH_SERVICE_UNAVAILABLE",
    message: bodyMessage(body) ?? AUTH_SERVICE_UNAVAILABLE_MESSAGE,
    status,
  };
}

export async function nestLogin(
  portal: AuthPortal,
  email: string,
  password: string
): Promise<NestLoginSuccess> {
  if (!isBackendAuthConfigured()) {
    throw {
      code: "CONFIG",
      message: "Backend API URL is not configured.",
      status: 0,
    } satisfies NestAuthError;
  }

  for (let attempt = 1; attempt <= LOGIN_TRANSIENT_ATTEMPTS; attempt += 1) {
    let response: Response;
    try {
      response = await fetch(
        nestApiUrl(`/api/v1/auth/${portalPath(portal)}/login`),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
          cache: "no-store",
        }
      );
    } catch (error) {
      if (!(error instanceof TypeError)) throw error;
      if (attempt < LOGIN_TRANSIENT_ATTEMPTS) {
        await delay(attempt * 1000);
        continue;
      }
      throw unavailableLoginError(0, null);
    }

    const body = await parseJson(response);

    if (response.ok) {
      if (isMfaRequired(body)) {
        return { kind: "mfa", mfaToken: body.mfaToken };
      }
      if (isTokenPair(body)) {
        return { kind: "tokens", tokens: body };
      }
      throw {
        code: "HTTP_ERROR",
        message: "Unexpected login response from server.",
        status: response.status,
      } satisfies NestAuthError;
    }

    if (isTransientLoginFailure(response.status, body)) {
      if (attempt < LOGIN_TRANSIENT_ATTEMPTS) {
        await delay(attempt * 1000);
        continue;
      }
      throw unavailableLoginError(response.status, body);
    }

    throw asError(response.status, body, "Unable to sign in.");
  }

  throw unavailableLoginError(0, null);
}

export async function nestForgotPassword(email: string): Promise<{ ok: true }> {
  if (!isBackendAuthConfigured()) {
    throw {
      code: "CONFIG",
      message: "Backend API URL is not configured.",
      status: 0,
    } satisfies NestAuthError;
  }

  let response: Response;
  try {
    response = await fetch(nestApiUrl("/api/v1/auth/password/forgot"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw {
        code: "NETWORK",
        message: "Unable to reach the authentication service.",
        status: 0,
      } satisfies NestAuthError;
    }
    throw error;
  }

  const body = await parseJson(response);
  if (response.ok) {
    return { ok: true };
  }
  throw asError(response.status, body, "Unable to start password recovery.");
}

export async function nestResetPassword(input: {
  email: string;
  otpCode: string;
  newPassword: string;
}): Promise<{ ok: true }> {
  if (!isBackendAuthConfigured()) {
    throw {
      code: "CONFIG",
      message: "Backend API URL is not configured.",
      status: 0,
    } satisfies NestAuthError;
  }

  let response: Response;
  try {
    response = await fetch(nestApiUrl("/api/v1/auth/password/reset"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw {
        code: "NETWORK",
        message: "Unable to reach the authentication service.",
        status: 0,
      } satisfies NestAuthError;
    }
    throw error;
  }

  const body = await parseJson(response);
  if (response.ok) {
    return { ok: true };
  }
  throw asError(response.status, body, "Unable to reset password.");
}

export async function nestCompleteTotp(
  portal: AuthPortal,
  mfaToken: string,
  code: string
): Promise<TokenPair> {
  if (!isBackendAuthConfigured()) {
    throw {
      code: "CONFIG",
      message: "Backend API URL is not configured.",
      status: 0,
    } satisfies NestAuthError;
  }

  let response: Response;
  try {
    response = await fetch(
      nestApiUrl(`/api/v1/auth/${portalPath(portal)}/mfa/totp`),
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mfaToken, code }),
        cache: "no-store",
      }
    );
  } catch (error) {
    if (error instanceof TypeError) {
      throw {
        code: "NETWORK",
        message: "Unable to reach the authentication service.",
        status: 0,
      } satisfies NestAuthError;
    }
    throw error;
  }

  const body = await parseJson(response);

  if (response.ok && isTokenPair(body)) {
    return body;
  }

  throw asError(response.status, body, "Unable to verify authenticator code.");
}

export function isNestAuthError(error: unknown): error is NestAuthError {
  return (
    Boolean(error) &&
    typeof error === "object" &&
    typeof (error as NestAuthError).code === "string" &&
    typeof (error as NestAuthError).message === "string" &&
    typeof (error as NestAuthError).status === "number"
  );
}
