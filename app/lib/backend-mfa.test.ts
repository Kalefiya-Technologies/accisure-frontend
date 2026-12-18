import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const API = "https://localhost";

async function loadModule() {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", API);
  return import("./backend-mfa");
}

function jsonResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("passkey sign-in client", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("requests usernameless options without sending an email", async () => {
    const { nestPasskeyAuthenticateOptions } = await loadModule();
    fetchMock.mockResolvedValue(
      jsonResponse(201, {
        challengeId: "c-1",
        options: { challenge: "abc", userVerification: "required" },
      })
    );

    await expect(nestPasskeyAuthenticateOptions()).resolves.toEqual({
      challengeId: "c-1",
      options: { challenge: "abc", userVerification: "required" },
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API}/api/v1/auth/webauthn/authenticate/options`);
    expect(init.body).toBeUndefined();
  });

  it("returns the tokens and the account email after verification", async () => {
    const { nestPasskeyAuthenticateVerify } = await loadModule();
    fetchMock.mockResolvedValue(
      jsonResponse(201, {
        accessToken: "a",
        refreshToken: "r",
        expiresIn: 900,
        tokenType: "Bearer",
        email: "owner@example.com",
      })
    );

    const result = await nestPasskeyAuthenticateVerify({
      challengeId: "c-1",
      portal: "COMPANY",
      response: { id: "cred" },
    });

    expect(result).toEqual({
      email: "owner@example.com",
      tokens: {
        accessToken: "a",
        refreshToken: "r",
        expiresIn: 900,
        tokenType: "Bearer",
      },
    });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      challengeId: "c-1",
      portal: "COMPANY",
      response: { id: "cred" },
    });
  });

  it("surfaces the backend error envelope", async () => {
    const { nestPasskeyAuthenticateVerify } = await loadModule();
    fetchMock.mockResolvedValue(
      jsonResponse(400, {
        code: "AUTH_WEBAUTHN_INVALID",
        message: "This passkey is not registered with AcciSure",
      })
    );

    await expect(
      nestPasskeyAuthenticateVerify({
        challengeId: "c-1",
        portal: "PLATFORM",
        response: {},
      })
    ).rejects.toMatchObject({
      code: "AUTH_WEBAUTHN_INVALID",
      message: "This passkey is not registered with AcciSure",
      status: 400,
    });
  });
});
