import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const BACKEND = "http://backend:3001";

function operationsRequest(section: string, permissions: string[]) {
  return new NextRequest("http://localhost:3000/api/operations", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ section, permissions }),
  });
}

describe("POST /api/operations", () => {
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

  it("returns the local finance module when Nest has no /api/operations route", async () => {
    fetchMock.mockResolvedValue(
      new Response("<pre>Cannot POST /api/operations</pre>", {
        status: 404,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      })
    );

    const { POST } = await import("./route");
    const response = await POST(
      operationsRequest("finance", ["payment:view"])
    );
    const body = (await response.json()) as {
      section?: string;
      title?: string;
      requiredPermission?: string;
      error?: string;
    };

    expect(fetchMock).toHaveBeenCalled();
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      `${BACKEND}/api/operations`
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toMatch(/application\/json/);
    expect(body.section).toBe("finance");
    expect(body.requiredPermission).toBe("payment:view");
    expect(body.error).toBeUndefined();
  });
});
