import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function text(status: number, body: string) {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/plain" },
  });
}

async function loadAuth(useNestApi = "true") {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_USE_NEST_API", useNestApi);
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
  return import("./backend-auth");
}

describe("nestLogin availability", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("uses the same-origin Nest proxy when the feature flag is unset", async () => {
    const auth = await loadAuth("");

    expect(auth.isBackendAuthConfigured()).toBe(true);
    expect(auth.nestApiUrl("/api/v1/auth/platform/login")).toBe(
      "/api/v1/auth/platform/login"
    );
  });

  it("stays on the demo sign-in only when Nest is explicitly disabled", async () => {
    const auth = await loadAuth("false");

    expect(auth.isBackendAuthConfigured()).toBe(false);
    await expect(
      auth.nestLogin("PLATFORM", "admin@example.com", "secret")
    ).rejects.toMatchObject({
      code: "CONFIG",
      status: 0,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns tokens when Nest accepts the credentials", async () => {
    const auth = await loadAuth();
    fetchMock.mockResolvedValue(
      json(201, {
        accessToken: "access",
        refreshToken: "refresh",
        expiresIn: 900,
        tokenType: "Bearer",
      })
    );

    await expect(
      auth.nestLogin("COMPANY", "officer@example.com", "secret")
    ).resolves.toEqual({
      kind: "tokens",
      tokens: {
        accessToken: "access",
        refreshToken: "refresh",
        expiresIn: 900,
        tokenType: "Bearer",
      },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not retry a real credential rejection", async () => {
    const auth = await loadAuth();
    fetchMock.mockResolvedValue(
      json(401, { statusCode: 401, message: "Invalid email or password." })
    );

    await expect(
      auth.nestLogin("COMPANY", "officer@example.com", "wrong")
    ).rejects.toMatchObject({
      status: 401,
      message: "Invalid email or password.",
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("retries while the proxy cannot reach Nest, then signs in", async () => {
    const auth = await loadAuth();
    fetchMock
      .mockResolvedValueOnce(text(500, "Internal Server Error"))
      .mockResolvedValueOnce(text(502, "Bad Gateway"))
      .mockResolvedValueOnce(
        json(201, {
          accessToken: "access",
          refreshToken: "refresh",
          expiresIn: 900,
          tokenType: "Bearer",
        })
      );

    const pending = auth.nestLogin("COMPANY", "officer@example.com", "secret");
    await vi.runAllTimersAsync();
    await expect(pending).resolves.toMatchObject({ kind: "tokens" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("explains that sign-in is starting when Nest stays unreachable", async () => {
    const auth = await loadAuth();
    fetchMock.mockResolvedValue(text(500, "Internal Server Error"));

    const pending = auth.nestLogin("COMPANY", "officer@example.com", "secret");
    const expectation = expect(pending).rejects.toMatchObject({
      code: "AUTH_SERVICE_UNAVAILABLE",
      message: auth.AUTH_SERVICE_UNAVAILABLE_MESSAGE,
    });
    await vi.runAllTimersAsync();
    await expectation;
    expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
  });

  it("retries a network failure and then reports the starting service", async () => {
    const auth = await loadAuth();
    fetchMock.mockRejectedValue(new TypeError("Failed to fetch"));

    const pending = auth.nestLogin("COMPANY", "officer@example.com", "secret");
    const expectation = expect(pending).rejects.toMatchObject({
      code: "NETWORK",
      message: auth.AUTH_SERVICE_UNAVAILABLE_MESSAGE,
    });
    await vi.runAllTimersAsync();
    await expectation;
    expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
  });
});
