import { describe, expect, it, vi } from "vitest";
import {
  nominatimQueries,
  nominatimSearchUrl,
  parseNominatimResults,
  searchOsmPlaces,
} from "./nominatim";

describe("OpenStreetMap Nominatim search", () => {
  it("builds an Ethiopia-biased search URL for a typed accident location", () => {
    const url = nominatimSearchUrl("Bole Road near Atlas Junction");
    expect(url).toContain("https://nominatim.openstreetmap.org/search?");
    expect(url).toContain("q=Bole+Road+near+Atlas+Junction");
    expect(url).toContain("countrycodes=et");
    expect(url).toContain("format=jsonv2");
  });

  it("maps Nominatim hits to labelled coordinates", () => {
    expect(
      parseNominatimResults([
        {
          place_id: 101,
          display_name: "Bole Road, Addis Ababa, Ethiopia",
          lat: "8.9942",
          lon: "38.7891",
        },
        { display_name: "broken", lat: "nope", lon: "38" },
      ])
    ).toEqual([
      {
        id: "101",
        label: "Bole Road, Addis Ababa, Ethiopia",
        latitude: 8.9942,
        longitude: 38.7891,
      },
    ]);
  });

  it("falls back to a simpler Addis Ababa query when the typed phrase is too specific", () => {
    expect(nominatimQueries("Bole Road near Atlas Junction")).toEqual([
      "Bole Road near Atlas Junction",
      "Bole Road",
      "Bole Road, Addis Ababa",
    ]);
  });

  it("returns no matches for a short query without calling Nominatim", async () => {
    const fetchMock = vi.fn();
    await expect(searchOsmPlaces("Bo", fetchMock)).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("loads matching places through the AcciSure OpenStreetMap search proxy", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          place_id: 7,
          display_name: "Atlas Junction, Bole, Addis Ababa",
          lat: "8.997",
          lon: "38.787",
        },
      ],
    });
    await expect(
      searchOsmPlaces("Bole Road near Atlas Junction", fetchMock)
    ).resolves.toEqual([
      {
        id: "7",
        label: "Atlas Junction, Bole, Addis Ababa",
        latitude: 8.997,
        longitude: 38.787,
      },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain("/api/osm/search?");
  });
});
