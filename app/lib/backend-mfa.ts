/** Nest TOTP + WebAuthn (passkey) client using stored JWT. */

import {
  isNestAuthError,
  isTokenPair,
  type AuthPortal,
  type NestAuthError,
  type TokenPair,
} from "@/app/lib/backend-auth";
import { loadBackendTokens } from "@/app/lib/backend-session";
import type {
  PublicKeyCreationOptionsJSON,
  PublicKeyRequestOptionsJSON,
} from "@/app/lib/webauthn-browser";

const API_BASE = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "").replace(/\/$/, "");

export function hasBackendSession(): boolean {
  return Boolean(loadBackendTokens()?.accessToken);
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
  const record =
    body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  return {
    code: typeof record.code === "string" ? record.code : "HTTP_ERROR",
    message:
      typeof record.message === "string"
        ? record.message
        : Array.isArray(record.message)
          ? record.message.join(", ")
          : fallback,
    status,
  };
}

function ensureApiBase(): string {
  if (!API_BASE) {
    throw {
      code: "CONFIG",
      message: "Backend API URL is not configured.",
      status: 0,
    } satisfies NestAuthError;
  }
  return API_BASE;
}

function authHeaders(): HeadersInit {
  ensureApiBase();
  const session = loadBackendTokens();
  if (!session?.accessToken) {
    throw {
      code: "AUTH_REQUIRED",
      message: "Sign in again to manage security settings.",
      status: 401,
    } satisfies NestAuthError;
  }
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${session.accessToken}`,
  };
}

export function extractTotpSecretFromUri(otpauthUrl: string): string | null {
  try {
    const parsed = new URL(otpauthUrl);
    return parsed.searchParams.get("secret");
  } catch {
    return null;
  }
}

export async function nestTotpStatus(): Promise<{ enabled: boolean }> {
  const response = await fetch(`${ensureApiBase()}/api/v1/auth/totp/status`, {
    headers: authHeaders(),
    cache: "no-store",
  });
  const body = await parseJson(response);
  if (response.ok && body && typeof body === "object") {
    return { enabled: Boolean((body as { enabled?: boolean }).enabled) };
  }
  throw asError(response.status, body, "Unable to load TOTP status.");
}

export async function nestTotpSetup(): Promise<{
  otpauthUrl: string;
  qrCodeDataUrl: string;
}> {
  const response = await fetch(`${ensureApiBase()}/api/v1/auth/totp/setup`, {
    method: "POST",
    headers: authHeaders(),
    cache: "no-store",
  });
  const body = await parseJson(response);
  if (
    response.ok &&
    body &&
    typeof body === "object" &&
    typeof (body as { otpauthUrl?: string }).otpauthUrl === "string" &&
    typeof (body as { qrCodeDataUrl?: string }).qrCodeDataUrl === "string"
  ) {
    return body as { otpauthUrl: string; qrCodeDataUrl: string };
  }
  throw asError(response.status, body, "Unable to start authenticator setup.");
}

export async function nestTotpEnable(code: string): Promise<void> {
  const response = await fetch(`${ensureApiBase()}/api/v1/auth/totp/enable`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ code }),
    cache: "no-store",
  });
  if (response.ok) return;
  throw asError(
    response.status,
    await parseJson(response),
    "Unable to enable authenticator."
  );
}

export async function nestTotpDisable(code: string): Promise<void> {
  const response = await fetch(`${ensureApiBase()}/api/v1/auth/totp/disable`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({ code }),
    cache: "no-store",
  });
  if (response.ok) return;
  throw asError(
    response.status,
    await parseJson(response),
    "Unable to disable authenticator."
  );
}

export type PasskeyCredentialSummary = {
  id: string;
  credentialId: string;
  deviceType: string | null;
  backedUp: boolean;
  transports?: string[];
  createdAt: string;
};

export async function nestListPasskeys(): Promise<PasskeyCredentialSummary[]> {
  const response = await fetch(
    `${ensureApiBase()}/api/v1/auth/webauthn/credentials`,
    {
      headers: authHeaders(),
      cache: "no-store",
    }
  );
  const body = await parseJson(response);
  if (response.ok && Array.isArray(body)) {
    return body as PasskeyCredentialSummary[];
  }
  throw asError(response.status, body, "Unable to list passkeys.");
}

export async function nestDeletePasskey(id: string): Promise<void> {
  const response = await fetch(
    `${ensureApiBase()}/api/v1/auth/webauthn/credentials/${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      headers: authHeaders(),
      cache: "no-store",
    }
  );
  if (response.ok) return;
  throw asError(
    response.status,
    await parseJson(response),
    "Unable to remove passkey."
  );
}

export async function nestPasskeyRegisterOptions(): Promise<PublicKeyCreationOptionsJSON> {
  const response = await fetch(
    `${ensureApiBase()}/api/v1/auth/webauthn/register/options`,
    {
      method: "POST",
      headers: authHeaders(),
      cache: "no-store",
    }
  );
  const body = await parseJson(response);
  if (response.ok && body && typeof body === "object") {
    return body as PublicKeyCreationOptionsJSON;
  }
  throw asError(response.status, body, "Unable to start passkey registration.");
}

export async function nestPasskeyRegisterVerify(
  responsePayload: Record<string, unknown>
): Promise<void> {
  const response = await fetch(
    `${ensureApiBase()}/api/v1/auth/webauthn/register/verify`,
    {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({ response: responsePayload }),
      cache: "no-store",
    }
  );
  if (response.ok) return;
  throw asError(
    response.status,
    await parseJson(response),
    "Unable to save passkey."
  );
}

export async function nestPasskeyAuthenticateOptions(): Promise<{
  options: PublicKeyRequestOptionsJSON;
  challengeId: string;
}> {
  const response = await fetch(
    `${ensureApiBase()}/api/v1/auth/webauthn/authenticate/options`,
    {
      method: "POST",
      cache: "no-store",
    }
  );
  const body = await parseJson(response);
  if (
    response.ok &&
    body &&
    typeof body === "object" &&
    typeof (body as { challengeId?: unknown }).challengeId === "string" &&
    (body as { options?: unknown }).options &&
    typeof (body as { options?: unknown }).options === "object"
  ) {
    return body as { options: PublicKeyRequestOptionsJSON; challengeId: string };
  }
  throw asError(
    response.status,
    body,
    "Unable to start passkey sign-in."
  );
}

export async function nestPasskeyAuthenticateVerify(input: {
  challengeId: string;
  portal: AuthPortal;
  response: Record<string, unknown>;
}): Promise<{ tokens: TokenPair; email: string }> {
  const response = await fetch(
    `${ensureApiBase()}/api/v1/auth/webauthn/authenticate/verify`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      cache: "no-store",
    }
  );
  const body = await parseJson(response);
  if (response.ok && isTokenPair(body)) {
    const { email, ...tokens } = body as TokenPair & { email?: unknown };
    if (typeof email === "string") {
      return { tokens: tokens as TokenPair, email };
    }
  }
  throw asError(
    response.status,
    body,
    "Unable to verify passkey sign-in."
  );
}

export { isNestAuthError };
