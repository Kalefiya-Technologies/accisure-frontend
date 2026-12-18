import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const API = "https://localhost";

function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => void values.set(key, String(value)),
    removeItem: (key) => void values.delete(key),
    clear: () => values.clear(),
    key: (index) => [...values.keys()][index] ?? null,
    get length() {
      return values.size;
    },
  };
}

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function loadClient(options: { companySession?: boolean } = {}) {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", API);
  vi.stubGlobal("window", {
    localStorage: memoryStorage(),
    sessionStorage: memoryStorage(),
    dispatchEvent: vi.fn(),
  });
  if (options.companySession) {
    const session = await import("./backend-session");
    session.saveBackendTokens(
      {
        accessToken: "token-a",
        refreshToken: "refresh-1",
        expiresIn: 900,
        tokenType: "Bearer",
      },
      "COMPANY",
      true
    );
  }
  return import("./api-client");
}

describe("fetchAuthorizedDashboard", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("loads a company Nest session from GET /api/v1/dashboard with the bearer token", async () => {
    const { fetchAuthorizedDashboard } = await loadClient({ companySession: true });
    fetchMock.mockResolvedValue(
      json(200, { navigationGroups: [{ id: "main-dashboard", items: [] }] })
    );

    await expect(
      fetchAuthorizedDashboard({
        userId: "user-1",
        fullName: "Officer",
        roles: ["Insurance Officer"],
        permissions: ["dashboard:view"],
        from: "2026-12-01",
        to: "2026-12-17",
        timezone: "Africa/Addis_Ababa",
      })
    ).resolves.toEqual({
      navigationGroups: [{ id: "main-dashboard", items: [] }],
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      `${API}/api/v1/dashboard?from=2026-12-01&to=2026-12-17&timezone=Africa%2FAddis_Ababa`
    );
    expect(init.method ?? "GET").toBe("GET");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer token-a");
  });

  it("keeps the Next BFF POST when there is no company Nest session", async () => {
    const { fetchAuthorizedDashboard } = await loadClient();
    fetchMock.mockResolvedValue(json(200, { navigationGroups: [] }));

    await fetchAuthorizedDashboard({
      userId: "user-1",
      fullName: "Officer",
      roles: [],
      permissions: ["dashboard:view"],
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API}/api/dashboard`);
    expect(init.method).toBe("POST");
  });

  it("shares one company GET among overlapping nav, KPI, and inbox loads", async () => {
    const { fetchAuthorizedDashboard } = await loadClient({
      companySession: true,
    });
    const { fetchNestNotifications } = await import("./notifications-api");
    const payload = {
      navigationGroups: [{ id: "main-dashboard", items: [] }],
      notifications: [{ id: "act-1", title: "Customer created" }],
    };
    let release: ((response: Response) => void) | undefined;
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        })
    );

    const nav = fetchAuthorizedDashboard({
      userId: "user-1",
      fullName: "Officer",
      roles: ["Insurance Officer"],
      permissions: ["dashboard:view"],
    });
    const kpis = fetchAuthorizedDashboard({
      userId: "user-1",
      fullName: "Officer",
      roles: ["Insurance Officer"],
      permissions: ["dashboard:view"],
    });
    const inbox = fetchNestNotifications();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${API}/api/v1/dashboard`);

    release?.(json(200, payload));
    await expect(nav).resolves.toEqual(payload);
    await expect(kpis).resolves.toEqual(payload);
    await expect(inbox).resolves.toEqual(payload.notifications);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not abort a shared company GET when only one caller cancels", async () => {
    const { fetchAuthorizedDashboard } = await loadClient({
      companySession: true,
    });
    const payload = { navigationGroups: [] };
    let release: ((response: Response) => void) | undefined;
    fetchMock.mockImplementation(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        })
    );
    const controller = new AbortController();

    const cancelled = fetchAuthorizedDashboard(
      {
        userId: "user-1",
        fullName: "Officer",
        roles: [],
        permissions: ["dashboard:view"],
      },
      controller.signal
    );
    const kept = fetchAuthorizedDashboard({
      userId: "user-1",
      fullName: "Officer",
      roles: [],
      permissions: ["dashboard:view"],
    });
    controller.abort();
    release?.(json(200, payload));

    await expect(cancelled).rejects.toMatchObject({ name: "AbortError" });
    await expect(kept).resolves.toEqual(payload);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not fail the demo dashboard POST when the caller aborts", async () => {
    const { fetchAuthorizedDashboard } = await loadClient();
    fetchMock.mockImplementation(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((resolve, reject) => {
          const timer = setTimeout(() => resolve(json(200, { navigationGroups: [] })), 20);
          init?.signal?.addEventListener("abort", () => {
            clearTimeout(timer);
            reject(new DOMException("Aborted", "AbortError"));
          });
        })
    );
    const controller = new AbortController();
    const pending = fetchAuthorizedDashboard(
      {
        userId: "user-1",
        fullName: "Officer",
        roles: [],
        permissions: ["dashboard:view"],
      },
      controller.signal
    );
    controller.abort();

    await expect(pending).resolves.toEqual({ navigationGroups: [] });
    expect(fetchMock.mock.calls[0]?.[1]?.signal).toBeUndefined();
  });

  it("keeps a date-filtered company dashboard GET distinct from the default load", async () => {
    const { fetchAuthorizedDashboard } = await loadClient({
      companySession: true,
    });
    fetchMock.mockImplementation(() => json(200, { navigationGroups: [] }));
    const params = {
      userId: "user-1",
      fullName: "Officer",
      roles: [] as string[],
      permissions: ["dashboard:view"],
    };

    await Promise.all([
      fetchAuthorizedDashboard(params),
      fetchAuthorizedDashboard({
        ...params,
        from: "2026-12-01",
        to: "2026-12-17",
        timezone: "Africa/Addis_Ababa",
      }),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const urls = fetchMock.mock.calls.map(([url]) => url);
    expect(urls).toContain(`${API}/api/v1/dashboard`);
    expect(urls).toContain(
      `${API}/api/v1/dashboard?from=2026-12-01&to=2026-12-17&timezone=Africa%2FAddis_Ababa`
    );
  });
});
