import {
  isValidLatitude,
  isValidLongitude,
  type MapPoint,
} from "./openstreet-map";

export const NOMINATIM_SEARCH_URL = "https://nominatim.openstreetmap.org/search";

export type PlaceMatch = MapPoint & {
  id: string;
  label: string;
};

type NominatimHit = {
  place_id?: number | string;
  display_name?: string;
  lat?: string;
  lon?: string;
};

export function nominatimSearchUrl(query: string): string {
  const params = new URLSearchParams({
    q: query.trim(),
    format: "jsonv2",
    addressdetails: "0",
    limit: "6",
    countrycodes: "et",
  });
  return `${NOMINATIM_SEARCH_URL}?${params.toString()}`;
}

export function nominatimQueries(query: string): string[] {
  const text = query.trim();
  if (!text) return [];
  const queries = [text];
  const withoutNear = text.replace(/\s+near\s+.+$/i, "").trim();
  if (withoutNear && withoutNear.toLowerCase() !== text.toLowerCase()) {
    queries.push(withoutNear);
  }
  const base = withoutNear || text;
  if (!/addis/i.test(text)) {
    queries.push(`${base}, Addis Ababa`);
  }
  return [...new Set(queries)];
}

export function osmSearchProxyUrl(query: string): string {
  return `/api/osm/search?q=${encodeURIComponent(query.trim())}`;
}

export function parseNominatimResults(data: unknown): PlaceMatch[] {
  if (!Array.isArray(data)) return [];
  const matches: PlaceMatch[] = [];
  for (const row of data) {
    if (!row || typeof row !== "object") continue;
    const hit = row as NominatimHit;
    const latitude = Number(hit.lat);
    const longitude = Number(hit.lon);
    const label = hit.display_name?.trim();
    if (!label || !isValidLatitude(latitude) || !isValidLongitude(longitude)) {
      continue;
    }
    matches.push({
      id: String(hit.place_id ?? `${latitude},${longitude}`),
      label,
      latitude,
      longitude,
    });
  }
  return matches;
}

export async function searchOsmPlaces(
  query: string,
  fetchImpl: typeof fetch = fetch
): Promise<PlaceMatch[]> {
  const text = query.trim();
  if (text.length < 3) return [];
  const response = await fetchImpl(osmSearchProxyUrl(text), {
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error("Unable to search OpenStreetMap for that location.");
  }
  return parseNominatimResults(await response.json());
}
