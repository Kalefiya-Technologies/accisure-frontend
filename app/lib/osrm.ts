import type { MapPoint } from "./openstreet-map";

export const OSRM_DEFAULT_BASE_URL = "https://routing.openstreetmap.de";

export type TravelMode = "car" | "walking" | "bicycle" | "transit";

export const TRAVEL_MODES: Array<{
  id: TravelMode;
  label: string;
  configured: boolean;
}> = [
  { id: "car", label: "Car", configured: true },
  { id: "walking", label: "Walking", configured: true },
  { id: "bicycle", label: "Bicycle", configured: true },
  { id: "transit", label: "Transit", configured: false },
];

export type RouteManeuverType =
  | "depart"
  | "arrive"
  | "turn"
  | "new name"
  | "merge"
  | "on ramp"
  | "off ramp"
  | "fork"
  | "end of road"
  | "continue"
  | "roundabout"
  | "rotary"
  | "roundabout turn"
  | "exit roundabout"
  | "exit rotary"
  | "notification"
  | string;

export type DrivingRouteStep = {
  instruction: string;
  roadName: string;
  maneuverType: RouteManeuverType;
  modifier: string;
  distanceMeters: number;
  durationSeconds: number;
  location: [number, number];
};

export type DrivingRouteResult = {
  summary: string;
  distanceMeters: number;
  durationSeconds: number;
  distanceKm: number;
  durationMinutes: number;
  /** Polyline coordinates in Leaflet order: [latitude, longitude]. */
  geometry: Array<[number, number]>;
  steps: DrivingRouteStep[];
};

export type DrivingRoutesResponse = {
  routes: DrivingRouteResult[];
};

export function osrmRouteUrl(
  from: MapPoint,
  to: MapPoint,
  baseUrl = OSRM_DEFAULT_BASE_URL,
  mode: Exclude<TravelMode, "transit"> = "car",
): string {
  const cleanBase = baseUrl.replace(/\/$/, "");
  const profile =
    mode === "walking" ? "foot" : mode === "bicycle" ? "bike" : "driving";
  const routerPath =
    cleanBase.includes("routing.openstreetmap.de")
      ? mode === "walking"
        ? "/routed-foot"
        : mode === "bicycle"
          ? "/routed-bike"
          : "/routed-car"
      : "";
  return `${cleanBase}${routerPath}/route/v1/${profile}/${from.longitude},${from.latitude};${to.longitude},${to.latitude}?overview=full&geometries=geojson&steps=true&alternatives=true`;
}

function formatModifier(modifier: string): string {
  switch (modifier) {
    case "left":
      return "left";
    case "right":
      return "right";
    case "slight left":
      return "slight left";
    case "slight right":
      return "slight right";
    case "sharp left":
      return "sharp left";
    case "sharp right":
      return "sharp right";
    case "uturn":
      return "U-turn";
    case "straight":
      return "straight";
    default:
      return modifier;
  }
}

function buildStepInstruction(
  type: string,
  modifier: string,
  roadName: string,
  exit?: number,
): string {
  const onto = roadName ? ` onto ${roadName}` : "";
  const mod = formatModifier(modifier);
  switch (type) {
    case "depart":
      return roadName ? `Head ${mod || "forward"} on ${roadName}` : "Start driving";
    case "arrive":
      return "Arrive at your destination";
    case "roundabout":
    case "rotary":
    case "roundabout turn":
      return exit
        ? `At the roundabout, take exit ${exit}${onto}`
        : `Enter the roundabout${onto}`;
    case "exit roundabout":
    case "exit rotary":
      return `Exit the roundabout${onto}`;
    case "fork":
      return `Keep ${mod || "straight"} at the fork${onto}`;
    case "merge":
      return `Merge ${mod || ""}${onto}`.replace(/\s+/g, " ").trim();
    case "on ramp":
    case "off ramp":
      return `Take the ramp${mod ? ` (${mod})` : ""}${onto}`;
    case "end of road":
      return `At the end of the road, turn ${mod || "left"}${onto}`;
    case "new name":
    case "continue":
      return roadName ? `Continue onto ${roadName}` : "Continue straight";
    case "turn":
      if (mod === "U-turn") return `Make a U-turn${onto}`;
      return `Turn ${mod || "ahead"}${onto}`;
    default:
      return roadName ? `Continue onto ${roadName}` : "Continue";
  }
}

function parseCoords(raw: unknown): Array<[number, number]> {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (pt): pt is [number, number] =>
        Array.isArray(pt) &&
        pt.length >= 2 &&
        typeof pt[0] === "number" &&
        typeof pt[1] === "number" &&
        Number.isFinite(pt[0]) &&
        Number.isFinite(pt[1]),
    )
    .map(([lng, lat]) => [lat, lng]);
}

export function parseOsrmRoutes(payload: unknown): DrivingRouteResult[] {
  if (!payload || typeof payload !== "object") return [];
  const record = payload as {
    code?: unknown;
    routes?: Array<{
      distance?: unknown;
      duration?: unknown;
      geometry?: { coordinates?: unknown };
      legs?: Array<{
        summary?: unknown;
        steps?: Array<{
          name?: unknown;
          distance?: unknown;
          duration?: unknown;
          maneuver?: {
            type?: unknown;
            modifier?: unknown;
            exit?: unknown;
            location?: unknown;
          };
        }>;
      }>;
    }>;
  };
  if (record.code !== "Ok" || !Array.isArray(record.routes)) return [];

  const results: DrivingRouteResult[] = [];
  for (const route of record.routes.slice(0, 3)) {
    const distanceMeters = typeof route.distance === "number" ? route.distance : NaN;
    const durationSeconds = typeof route.duration === "number" ? route.duration : NaN;
    const geometry = parseCoords(route.geometry?.coordinates);
    if (
      !Number.isFinite(distanceMeters) ||
      !Number.isFinite(durationSeconds) ||
      geometry.length < 2
    ) {
      continue;
    }

    const steps: DrivingRouteStep[] = [];
    const legs = Array.isArray(route.legs) ? route.legs : [];
    const legSummary =
      typeof legs[0]?.summary === "string" && legs[0].summary.trim()
        ? legs[0].summary.trim()
        : "";

    for (const leg of legs) {
      const rawSteps = Array.isArray(leg.steps) ? leg.steps : [];
      for (const step of rawSteps) {
        const type =
          typeof step.maneuver?.type === "string" ? step.maneuver.type : "continue";
        const modifier =
          typeof step.maneuver?.modifier === "string" ? step.maneuver.modifier : "";
        const exit =
          typeof step.maneuver?.exit === "number" ? step.maneuver.exit : undefined;
        const roadName = typeof step.name === "string" ? step.name.trim() : "";
        const loc = step.maneuver?.location;
        const stepLoc: [number, number] =
          Array.isArray(loc) &&
          loc.length >= 2 &&
          typeof loc[0] === "number" &&
          typeof loc[1] === "number"
            ? [loc[1], loc[0]]
            : geometry[0]!;
        steps.push({
          instruction: buildStepInstruction(type, modifier, roadName, exit),
          roadName,
          maneuverType: type,
          modifier,
          distanceMeters:
            typeof step.distance === "number" && Number.isFinite(step.distance)
              ? step.distance
              : 0,
          durationSeconds:
            typeof step.duration === "number" && Number.isFinite(step.duration)
              ? step.duration
              : 0,
          location: stepLoc,
        });
      }
    }

    results.push({
      summary: legSummary || (results.length === 0 ? "Fastest route" : `Alternative ${results.length}`),
      distanceMeters,
      durationSeconds,
      distanceKm: Number((distanceMeters / 1000).toFixed(2)),
      durationMinutes: Math.max(1, Math.round(durationSeconds / 60)),
      geometry,
      steps,
    });
  }
  return results;
}

export function formatRouteDistance(distanceMeters: number): string {
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) return "0 m";
  const roundedMeters = Math.round(distanceMeters);
  if (distanceMeters < 1000) return `${roundedMeters.toLocaleString()} m`;
  return `${(distanceMeters / 1000).toFixed(3)} km (${roundedMeters.toLocaleString()} m)`;
}

export function formatRouteDistanceCompact(distanceMeters: number): string {
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) return "0 m";
  if (distanceMeters < 1000) return `${Math.round(distanceMeters).toLocaleString()} m`;
  return `${(distanceMeters / 1000).toFixed(2)} km`;
}

export function formatRouteDuration(durationSeconds: number): string {
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return "0 min";
  const rounded = Math.round(durationSeconds);
  if (rounded < 60) return `${rounded} sec`;
  const hours = Math.floor(rounded / 3600);
  const mins = Math.floor((rounded % 3600) / 60);
  const secs = rounded % 60;
  if (hours > 0) {
    return mins > 0 ? `${hours} hr ${mins} min` : `${hours} hr`;
  }
  return secs > 0 ? `${mins} min ${secs} sec` : `${mins} min`;
}

export function haversineMeters(a: MapPoint, b: MapPoint): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * sinLng * sinLng;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export async function fetchDrivingRoutes(
  from: MapPoint,
  to: MapPoint,
  mode: TravelMode = "car",
): Promise<DrivingRouteResult[]> {
  const params = new URLSearchParams({
    fromLat: String(from.latitude),
    fromLng: String(from.longitude),
    toLat: String(to.latitude),
    toLng: String(to.longitude),
    mode,
  });
  const response = await fetch(`/api/osrm/route?${params.toString()}`, {
    cache: "no-store",
  });
  const body = (await response.json().catch(() => null)) as
    | (DrivingRoutesResponse & { message?: string })
    | null;
  if (!response.ok || !body || !Array.isArray(body.routes) || body.routes.length === 0) {
    throw new Error(body?.message || "Unable to calculate route via OSRM.");
  }
  return body.routes;
}
