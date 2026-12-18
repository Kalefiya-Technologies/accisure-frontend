export const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_ATTRIBUTION = "© OpenStreetMap contributors";
export const OSM_TILE_SIZE = 256;
export const OSM_DEFAULT_ZOOM = 14;

/** Default map centre: Addis Ababa. */
export const ADDIS_CENTER = { latitude: 9.03, longitude: 38.74 };

export type MapPoint = {
  latitude: number;
  longitude: number;
};

export function formatCoord(value: number): string {
  return Number(value.toFixed(6)).toString();
}

export function isValidLatitude(value: number): boolean {
  return Number.isFinite(value) && value >= -90 && value <= 90;
}

export function isValidLongitude(value: number): boolean {
  return Number.isFinite(value) && value >= -180 && value <= 180;
}

export function pointFromStrings(
  latitude: string,
  longitude: string
): MapPoint | null {
  const latText = latitude.trim();
  const lngText = longitude.trim();
  if (!latText || !lngText) return null;
  const lat = Number(latText);
  const lng = Number(lngText);
  if (!isValidLatitude(lat) || !isValidLongitude(lng)) return null;
  return { latitude: lat, longitude: lng };
}

export const ACCIDENT_POINT_REQUIRED =
  "Pin the accident location on the map so latitude and longitude are saved.";

export function requireAccidentPoint(
  latitude: string,
  longitude: string
): MapPoint | string {
  return pointFromStrings(latitude, longitude) ?? ACCIDENT_POINT_REQUIRED;
}

export function osmTileUrl(zoom: number, x: number, y: number): string {
  return OSM_TILE_URL.replace("{z}", String(zoom))
    .replace("{x}", String(x))
    .replace("{y}", String(y));
}

export function lngToTileX(lng: number, zoom: number): number {
  return ((lng + 180) / 360) * 2 ** zoom;
}

export function latToTileY(lat: number, zoom: number): number {
  const clamped = Math.min(85.05112878, Math.max(-85.05112878, lat));
  const rad = (clamped * Math.PI) / 180;
  return (
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
    2 ** zoom
  );
}

export function tileXToLng(x: number, zoom: number): number {
  return (x / 2 ** zoom) * 360 - 180;
}

export function tileYToLat(y: number, zoom: number): number {
  const n = Math.PI - (2 * Math.PI * y) / 2 ** zoom;
  return (180 / Math.PI) * Math.atan(Math.sinh(n));
}

export function wrapTileX(x: number, zoom: number): number {
  const count = 2 ** zoom;
  return ((Math.floor(x) % count) + count) % count;
}
