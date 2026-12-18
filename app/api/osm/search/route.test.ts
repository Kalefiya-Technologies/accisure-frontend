import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

describe("GET /api/osm/search", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns Nominatim matches for an accident location search", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          place_id: 9,
          display_name: "Africa Avenue / Bole Road, Addis Ababa",
          lat: "8.9901",
          lon: "38.7859",
        },
      ],
    });
    vi.stubGlobal("fetch", fetchMock);

    const response = await GET(
      new Request(
        "http://localhost:3000/api/osm/search?q=Bole%20Road%20near%20Atlas%20Junction"
      )
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual([
      {
        place_id: 9,
        display_name: "Africa Avenue / Bole Road, Addis Ababa",
        lat: "8.9901",
        lon: "38.7859",
      },
    ]);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain(
      "nominatim.openstreetmap.org/search"
    );
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      headers: expect.objectContaining({
        "User-Agent": expect.stringContaining("AcciSure"),
      }),
    });
  });
});
