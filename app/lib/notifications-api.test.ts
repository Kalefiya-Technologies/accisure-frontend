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

async function loadApi(portal?: "PLATFORM" | "COMPANY") {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", API);
  vi.stubGlobal("window", {
    localStorage: memoryStorage(),
    sessionStorage: memoryStorage(),
    dispatchEvent: vi.fn(),
  });
  if (portal) {
    const session = await import("./backend-session");
    session.saveBackendTokens(
      {
        accessToken: "token-a",
        refreshToken: "refresh-1",
        expiresIn: 900,
        tokenType: "Bearer",
      },
      portal,
      true
    );
  }
  return import("./notifications-api");
}

describe("fetchNestNotifications", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("loads platform notifications from GET /api/v1/notifications", async () => {
    const { fetchNestNotifications } = await loadApi("PLATFORM");
    fetchMock.mockResolvedValue(
      json(200, { notifications: [{ id: "NTF-1", title: "New company application" }] })
    );

    await expect(fetchNestNotifications()).resolves.toEqual([
      { id: "NTF-1", title: "New company application" },
    ]);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${API}/api/v1/notifications`);
  });

  it("loads company notifications from GET /api/v1/dashboard", async () => {
    const { fetchNestNotifications } = await loadApi("COMPANY");
    fetchMock.mockResolvedValue(
      json(200, { notifications: [{ id: "act-1", title: "Customer created" }] })
    );

    await expect(fetchNestNotifications()).resolves.toEqual([
      { id: "act-1", title: "Customer created" },
    ]);
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${API}/api/v1/dashboard`);
  });

  it("returns null when Nest auth is not a signed-in session", async () => {
    const { fetchNestNotifications } = await loadApi();
    await expect(fetchNestNotifications()).resolves.toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
