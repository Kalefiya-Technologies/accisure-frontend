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
  requireAccidentPoint,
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

  it("treats blank GPS fields as missing so the map stays on Addis Ababa", () => {
    expect(pointFromStrings("", "")).toBeNull();
    expect(pointFromStrings("  ", "38.74")).toBeNull();
    expect(pointFromStrings("9.03", "")).toBeNull();
  });

  it("requires a pinned latitude and longitude before a report is saved", () => {
    expect(requireAccidentPoint("", "")).toBe(
      "Pin the accident location on the map so latitude and longitude are saved."
    );
    expect(requireAccidentPoint("9.03", "38.74")).toEqual({
      latitude: 9.03,
      longitude: 38.74,
    });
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
    expect(Math.floor(x)).toBe(9955);
    expect(Math.floor(y)).toBe(7779);
    expect(osmTileUrl(14, 9955, 7779)).toBe(
      "https://tile.openstreetmap.org/14/9955/7779.png"
    );
  });
});
