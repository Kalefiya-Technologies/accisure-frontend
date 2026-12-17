import { describe, expect, it } from "vitest";
import {
  ADDIS_CENTER,
  formatCoord,
  isValidLatitude,
  isValidLongitude,
  latToTileY,
  lngToTileX,
  osmTileUrl,
  pointFromStrings,
  tileXToLng,
  tileYToLat,
} from "./openstreet-map";

describe("openstreet-map helpers", () => {
  it("accepts Addis Ababa coordinates", () => {
    expect(isValidLatitude(ADDIS_CENTER.latitude)).toBe(true);
    expect(isValidLongitude(ADDIS_CENTER.longitude)).toBe(true);
    expect(pointFromStrings("9.03", "38.74")).toEqual({
      latitude: 9.03,
      longitude: 38.74,
    });
  });

  it("rejects out-of-range GPS", () => {
    expect(isValidLatitude(91)).toBe(false);
    expect(isValidLongitude(-181)).toBe(false);
    expect(pointFromStrings("east", "38")).toBeNull();
  });

  it("formats coordinates for the accident form", () => {
    expect(formatCoord(9.03)).toBe("9.03");
    expect(formatCoord(38.74215)).toBe("38.74215");
  });

  it("round-trips Addis Ababa through Web Mercator tiles", () => {
    const zoom = 14;
    const x = lngToTileX(ADDIS_CENTER.longitude, zoom);
    const y = latToTileY(ADDIS_CENTER.latitude, zoom);
    expect(tileXToLng(x, zoom)).toBeCloseTo(ADDIS_CENTER.longitude, 5);
    expect(tileYToLat(y, zoom)).toBeCloseTo(ADDIS_CENTER.latitude, 5);
    expect(osmTileUrl(14, 9630, 7732)).toBe(
      "https://tile.openstreetmap.org/14/9630/7732.png"
    );
  });
});
