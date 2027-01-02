import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "./route";

const context = (path: string[]): { params: Promise<{ path: string[] }> } => ({
  params: Promise.resolve({ path }),
});

describe("Nest API proxy route", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("returns a clear 503 when the backend URL is not configured", async () => {
    vi.stubEnv("BACKEND_API_URL", "");

    const response = await GET(
      new Request("https://frontend.example/api/v1/health"),
      context(["health"]),
    );

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      code: "BACKEND_UNAVAILABLE",
    });
  });

  it("forwards the API path, query, authorization header, and POST body", async () => {
    vi.stubEnv("BACKEND_API_URL", "https://backend.example/");
    const fetchMock = vi.fn().mockResolvedValue(
      Response.json({ organization: { id: "org-1" } }, { status: 201 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const body = JSON.stringify({ name: "Traffic Police" });

    const response = await POST(
      new Request(
        "https://frontend.example/api/v1/public/police/register?source=form",
        {
          method: "POST",
          headers: {
            authorization: "Bearer test-token",
            "content-type": "application/json",
          },
          body,
        },
      ),
      context(["public", "police", "register"]),
    );

    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://backend.example/api/v1/public/police/register?source=form",
    );
    expect(new Headers(init.headers).get("authorization")).toBe(
      "Bearer test-token",
    );
    expect(init.body).toBeInstanceOf(ArrayBuffer);
    expect(new TextDecoder().decode(init.body as ArrayBuffer)).toBe(body);
    expect(response.status).toBe(201);
    await expect(response.json()).resolves.toEqual({
      organization: { id: "org-1" },
    });
  });

  it("returns 503 when the backend cannot be reached", async () => {
    vi.stubEnv("BACKEND_API_URL", "https://backend.example");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    const response = await GET(
      new Request("https://frontend.example/api/v1/health"),
      context(["health"]),
    );

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      code: "BACKEND_UNAVAILABLE",
    });
  });

  it("converts Render's no-server response into a backend-unavailable error", async () => {
    vi.stubEnv("BACKEND_API_URL", "https://backend.example");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("Not Found", {
          status: 404,
          headers: { "x-render-routing": "no-server" },
        }),
      ),
    );

    const response = await GET(
      new Request("https://frontend.example/api/v1/health"),
      context(["health"]),
    );

    expect(response.status).toBe(503);
    await expect(response.json()).resolves.toMatchObject({
      code: "BACKEND_UNAVAILABLE",
      message: "Backend service is not running.",
    });
  });
});