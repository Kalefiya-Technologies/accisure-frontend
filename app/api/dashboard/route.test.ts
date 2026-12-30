import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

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
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("returns the local dashboard shell without calling the missing Nest /api/dashboard route", async () => {
    const { POST } = await import("./route");
    const response = await POST(dashboardRequest());
    const body = (await response.json()) as {
      navigationGroups?: unknown;
      error?: string;
    };

    expect(fetchMock).not.toHaveBeenCalled();
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toMatch(/application\/json/);
    expect(Array.isArray(body.navigationGroups)).toBe(true);
    expect(body.error).toBeUndefined();
  });
});
