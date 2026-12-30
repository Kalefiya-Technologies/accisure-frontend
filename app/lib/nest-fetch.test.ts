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

async function setup(accessToken = "token-a") {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", API);
  vi.stubGlobal("window", {
    localStorage: memoryStorage(),
    sessionStorage: memoryStorage(),
    dispatchEvent: vi.fn(),
  });
  const session = await import("./backend-session");
  session.saveBackendTokens(
    { accessToken, refreshToken: "refresh-1", expiresIn: 900, tokenType: "Bearer" },
    "COMPANY",
    true
  );
  const client = await import("./nest-fetch");
  return { session, client };
}

describe("nestFetch", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("sends the bearer token and returns the JSON body", async () => {
    const { client } = await setup();
    fetchMock.mockResolvedValue(json(200, [{ id: "c-1" }]));

    await expect(client.nestFetch("/api/v1/company/customers")).resolves.toEqual([
      { id: "c-1" },
    ]);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${API}/api/v1/company/customers`);
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer token-a");
  });

  it("refreshes once for parallel 401 answers and retries with the new token", async () => {
    const { client, session } = await setup("old");
    let refreshCalls = 0;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      if (url === `${API}/api/v1/auth/company/refresh`) {
        refreshCalls += 1;
        expect(JSON.parse(String(init.body))).toEqual({ refreshToken: "refresh-1" });
        return json(201, {
          accessToken: "new",
          refreshToken: "refresh-2",
          expiresIn: 900,
          tokenType: "Bearer",
        });
      }
      return new Headers(init.headers).get("Authorization") === "Bearer new"
        ? json(200, { url })
        : json(401, { code: "AUTH_UNAUTHORIZED", message: "Unauthorized" });
    });

    await expect(
      Promise.all([client.nestFetch("/api/v1/a"), client.nestFetch("/api/v1/b")])
    ).resolves.toEqual([{ url: `${API}/api/v1/a` }, { url: `${API}/api/v1/b` }]);
    expect(refreshCalls).toBe(1);
    expect(session.loadBackendTokens()).toMatchObject({
      accessToken: "new",
      refreshToken: "refresh-2",
      portal: "COMPANY",
    });
    expect(session.backendTokensRemembered()).toBe(true);
  });

  it("reports an expired session when the refresh is rejected", async () => {
    const { client } = await setup();
    fetchMock.mockResolvedValue(json(401, { code: "AUTH_UNAUTHORIZED", message: "Unauthorized" }));

    await expect(client.nestFetch("/api/v1/company/customers")).rejects.toMatchObject({
      code: "AUTH_SESSION_EXPIRED",
      status: 401,
    });
  });

  it("throws the backend error envelope and sends JSON bodies as JSON", async () => {
    const { client } = await setup();
    fetchMock.mockResolvedValue(
      json(409, {
        code: "CRM_DUPLICATE_CUSTOMER",
        message: "Possible duplicate customer",
        details: { duplicates: [] },
      })
    );

    const failure = client.nestFetch("/api/v1/company/customers", {
      method: "POST",
      body: JSON.stringify({ firstName: "Abel" }),
    });
    await expect(failure).rejects.toMatchObject({
      code: "CRM_DUPLICATE_CUSTOMER",
      message: "Possible duplicate customer",
      status: 409,
      details: { duplicates: [] },
    });
    await expect(failure).rejects.toBeInstanceOf(client.NestApiError);
    expect(new Headers(fetchMock.mock.calls[0][1].headers).get("Content-Type")).toBe(
      "application/json"
    );
  });

  it("leaves multipart bodies to the browser", async () => {
    const { client } = await setup();
    fetchMock.mockResolvedValue(json(201, { id: "d-1" }));
    const form = new FormData();
    form.append("purpose", "National ID");

    await client.nestFetch("/api/v1/company/customers/c-1/documents", {
      method: "POST",
      body: form,
    });
    expect(new Headers(fetchMock.mock.calls[0][1].headers).has("Content-Type")).toBe(false);
  });

  it("maps a failed fetch to a network NestApiError", async () => {
    const { client } = await setup();
    fetchMock.mockRejectedValue(new TypeError("NetworkError when attempting to fetch resource."));

    await expect(client.nestFetch("/api/v1/dashboard")).rejects.toMatchObject({
      name: "NestApiError",
      code: "NETWORK",
      status: 0,
    });
  });

  it("shows the real Error message instead of a generic fallback", async () => {
    const { client } = await setup();
    expect(
      client.nestErrorMessage(
        new Error("Select a claim first so NVIDIA can read the accident and photos.")
      )
    ).toBe("Select a claim first so NVIDIA can read the accident and photos.");
  });

  it("keeps the generic fallback for unknown thrown values", async () => {
    const { client } = await setup();
    expect(client.nestErrorMessage("not-an-error")).toBe(
      "Something went wrong. Try again."
    );
  });

  it("is a company API session only for company tokens", async () => {
    const { client, session } = await setup();
    expect(client.isCompanyApiSession()).toBe(true);
    session.saveBackendTokens(
      { accessToken: "p", refreshToken: "r", expiresIn: 900, tokenType: "Bearer" },
      "PLATFORM",
      true
    );
    expect(client.isCompanyApiSession()).toBe(false);
  });
});
