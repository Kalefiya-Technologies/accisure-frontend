import { NextResponse } from "next/server";
import { isValidLatitude, isValidLongitude } from "@/app/lib/openstreet-map";
import {
  OSRM_DEFAULT_BASE_URL,
  osrmRouteUrl,
  parseOsrmRoutes,
  type TravelMode,
} from "@/app/lib/osrm";

const cache = new Map<string, { expires: number; body: unknown }>();
const CACHE_MS = 5 * 60 * 1000;

function parseCoord(raw: string | null): number | null {
  if (!raw || !raw.trim()) return null;
  const num = Number(raw.trim());
  return Number.isFinite(num) ? num : null;
}

function parseMode(raw: string | null): TravelMode {
  const val = raw?.trim().toLowerCase();
  if (val === "walking" || val === "foot") return "walking";
  if (val === "bicycle" || val === "bike" || val === "cycling") return "bicycle";
  if (val === "transit") return "transit";
  return "car";
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const mode = parseMode(params.get("mode"));

  if (mode === "transit") {
    return NextResponse.json(
      {
        message:
          "Live public transit routing is not configured. Select Car, Walking, or Bicycle for real OpenStreetMap routes.",
      },
      { status: 501 },
    );
  }

  const fromLat = parseCoord(params.get("fromLat"));
  const fromLng = parseCoord(params.get("fromLng"));
  const toLat = parseCoord(params.get("toLat"));
  const toLng = parseCoord(params.get("toLng"));

  if (
    fromLat === null ||
    fromLng === null ||
    toLat === null ||
    toLng === null ||
    !isValidLatitude(fromLat) ||
    !isValidLongitude(fromLng) ||
    !isValidLatitude(toLat) ||
    !isValidLongitude(toLng)
  ) {
    return NextResponse.json(
      { message: "Valid origin and destination coordinates are required." },
      { status: 400 },
    );
  }

  const key = `${mode}:${fromLat.toFixed(5)},${fromLng.toFixed(5)}->${toLat.toFixed(5)},${toLng.toFixed(5)}`;
  const cached = cache.get(key);
  if (cached && cached.expires > Date.now()) {
    return NextResponse.json(cached.body);
  }

  const baseUrl = (process.env.OSRM_BASE_URL || OSRM_DEFAULT_BASE_URL).trim();
  const url = osrmRouteUrl(
    { latitude: fromLat, longitude: fromLng },
    { latitude: toLat, longitude: toLng },
    baseUrl,
    mode,
  );

  try {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        "User-Agent": "AcciSure/1.0 (route planner; contact=ops@accisure.local)",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      return NextResponse.json(
        { message: `Routing service returned HTTP ${response.status}.` },
        { status: 502 },
      );
    }
    const payload = await response.json();
    const routes = parseOsrmRoutes(payload);
    if (routes.length === 0) {
      return NextResponse.json(
        { message: `No ${mode} route found between the selected points.` },
        { status: 404 },
      );
    }
    const primary = routes[0]!;
    const body = {
      ...primary,
      mode,
      routes,
    };
    cache.set(key, { expires: Date.now() + CACHE_MS, body });
    return NextResponse.json(body);
  } catch {
    return NextResponse.json(
      { message: "Unable to reach the OSRM routing service. Try again shortly." },
      { status: 502 },
    );
  }
}
