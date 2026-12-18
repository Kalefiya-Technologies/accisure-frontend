import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const BACKEND = "http://backend:3001";

function dashboardRequest() {
  return new NextRequest("http://localhost:3000/api/dashboard", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-User-Id": "user-1" },
    body: JSON.stringify({
      userId: "user-1",
      fullName: "Officer",
      roles: ["Insurance Officer"],
      permissions: ["dashboard:view"],
      from: "",
      to: "",
      timezone: "UTC",
    }),
  });
}

describe("POST /api/dashboard", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("BACKEND_API_URL", BACKEND);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("returns the local dashboard shell when Nest has no legacy /api/dashboard route", async () => {
    fetchMock.mockResolvedValue(
      new Response("<pre>Cannot POST /api/dashboard</pre>", {
        status: 404,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      })
    );

    const { POST } = await import("./route");
    const response = await POST(dashboardRequest());
    const body = (await response.json()) as {
      navigationGroups?: unknown;
      error?: string;
    };

    expect(fetchMock).toHaveBeenCalled();
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(`${BACKEND}/api/dashboard`);
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toMatch(/application\/json/);
    expect(Array.isArray(body.navigationGroups)).toBe(true);
    expect(body.error).toBeUndefined();
  });
});
