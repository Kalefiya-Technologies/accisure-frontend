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

async function setup() {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", API);
  vi.stubGlobal("window", {
    localStorage: memoryStorage(),
    sessionStorage: memoryStorage(),
    dispatchEvent: vi.fn(),
  });
  const session = await import("./backend-session");
  session.saveBackendTokens(
    { accessToken: "token-a", refreshToken: "refresh-1", expiresIn: 900, tokenType: "Bearer" },
    "CUSTOMER",
    true
  );
  return import("./portal-api");
}

describe("portal-api", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("posts a customer accident report", async () => {
    const api = await setup();
    fetchMock.mockResolvedValue(
      json(201, {
        access: "OWNER",
        id: "acc-1",
        referenceNumber: "ACC-2026-00001",
        attachments: [],
      })
    );
    await expect(
      api.reportPortalAccident({
        customerId: "cust-1",
        accidentDate: "2026-12-01",
        accidentTime: "09:30",
        location: "Bole Road",
        region: "Addis Ababa",
        city: "Addis Ababa",
        categoryName: "Rear-End Collision",
        description: "Two vehicles collided at the junction.",
        driverName: "Amina Bekele",
        vehicleId: "veh-1",
        latitude: 9.0054,
        longitude: 38.7636,
      })
    ).resolves.toMatchObject({ referenceNumber: "ACC-2026-00001" });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${API}/api/v1/portal/accidents`);
  });

  it("posts a claim appeal", async () => {
    const api = await setup();
    fetchMock.mockResolvedValue(
      json(201, {
        id: "clm-1",
        status: "UNDER_REVIEW",
        appealCount: 1,
        attachments: [],
        decisions: [],
      })
    );
    await expect(
      api.appealPortalClaim(
        "clm-1",
        "The exclusion does not apply here.",
        "2026-12-18T09:00:00.000Z"
      )
    ).resolves.toMatchObject({ appealCount: 1 });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`${API}/api/v1/portal/claims/clm-1/appeal`);
  });
});
