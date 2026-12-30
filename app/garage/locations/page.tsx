"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  CornerDownRight,
  CornerUpLeft,
  CornerUpRight,
  Flag,
  LocateFixed,
  MapPin,
  Navigation,
  RotateCw,
  Search,
  Square,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/app/components/ui";
import { panel } from "@/app/components/ui/styles";
import { OpenStreetMapView } from "@/app/components/map/OpenStreetMapView";
import { useAuth } from "@/app/context/AuthContext";
import { GarageGuard } from "@/app/garage/_components/GarageGuard";
import { type RepairWithBackendMeta } from "@/app/lib/garages-api";
import { linkedGarage } from "@/app/lib/garage-portal";
import { isGarageSupplierSession } from "@/app/lib/nest-fetch";
import { searchOsmPlaces, type PlaceMatch } from "@/app/lib/nominatim";
import {
  type MapPoint,
  formatCoord,
  isValidLatitude,
  isValidLongitude,
} from "@/app/lib/openstreet-map";
import {
  fetchDrivingRoutes,
  formatRouteDistance,
  formatRouteDistanceCompact,
  formatRouteDuration,
  haversineMeters,
  TRAVEL_MODES,
  type DrivingRouteResult,
  type DrivingRouteStep,
  type TravelMode,
} from "@/app/lib/osrm";
import {
  EMPTY_WORKFLOW,
  readGarageSupplier,
  readWorkflow,
  subscribeWorkflow,
} from "@/app/lib/staff-workflow-store";

function useWorkflow() {
  return useSyncExternalStore(subscribeWorkflow, readWorkflow, () => EMPTY_WORKFLOW);
}

function useSupplier() {
  return useSyncExternalStore(subscribeWorkflow, readGarageSupplier, () => null);
}

function parseCoordPair(raw: string): MapPoint | null {
  const match = raw.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!isValidLatitude(lat) || !isValidLongitude(lng)) return null;
  return { latitude: lat, longitude: lng };
}

function StepIcon({ type, modifier }: { type: string; modifier: string }) {
  if (type === "arrive") return <Flag className="size-4 shrink-0 text-error" />;
  if (type === "depart") return <Navigation className="size-4 shrink-0 text-navy" />;
  if (type.includes("roundabout") || type.includes("rotary")) {
    return <RotateCw className="size-4 shrink-0 text-navy" />;
  }
  if (modifier.includes("left")) {
    return <CornerUpLeft className="size-4 shrink-0 text-navy" />;
  }
  if (modifier.includes("right")) {
    return <CornerUpRight className="size-4 shrink-0 text-navy" />;
  }
  if (type === "fork" || type === "merge") {
    return <CornerDownRight className="size-4 shrink-0 text-navy" />;
  }
  return <TrendingUp className="size-4 shrink-0 text-navy" />;
}

export default function GarageLocationsMapPage() {
  const { currentUser } = useAuth();
  const workflow = useWorkflow();
  const supplier = useSupplier();
  const isSupplier = isGarageSupplierSession();
  const garage = linkedGarage(workflow, currentUser?.id);

  const [pickMode, setPickMode] = useState<"origin" | "destination">("origin");

  // Origin resolved coordinate + search state
  const [point, setPoint] = useState<MapPoint | null>(null);
  const [originInput, setOriginInput] = useState<string>("");
  const [originMatches, setOriginMatches] = useState<PlaceMatch[]>([]);
  const [originSearching, setOriginSearching] = useState(false);
  const [originSearchError, setOriginSearchError] = useState<string | null>(null);

  // Destination resolved coordinate + search state
  const [destPoint, setDestPoint] = useState<MapPoint | null>(null);
  const [destInput, setDestInput] = useState<string>("");
  const [destMatches, setDestMatches] = useState<PlaceMatch[]>([]);
  const [destSearching, setDestSearching] = useState(false);
  const [destSearchError, setDestSearchError] = useState<string | null>(null);

  const [travelMode, setTravelMode] = useState<TravelMode>("car");
  const [routes, setRoutes] = useState<DrivingRouteResult[]>([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState<number>(0);
  const [activeStepIndex, setActiveStepIndex] = useState<number | null>(null);
  const [focusPoint, setFocusPoint] = useState<MapPoint | null>(null);
  const [routing, setRouting] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  const [navigating, setNavigating] = useState(false);
  const [livePos, setLivePos] = useState<MapPoint | null>(null);
  const watchIdRef = useRef<number | null>(null);

  const bothLocationsResolved = Boolean(point && destPoint);
  const activeRoute = routes[selectedRouteIndex] ?? null;
  const alternativeRoutes = useMemo(
    () =>
      routes
        .map((r, idx) => ({ idx, geometry: r.geometry }))
        .filter((entry) => entry.idx !== selectedRouteIndex)
        .map((entry) => entry.geometry),
    [routes, selectedRouteIndex],
  );

  const straightLineMeters = useMemo(() => {
    if (!point || !destPoint) return null;
    return haversineMeters(point, destPoint);
  }, [point, destPoint]);

  const nextNavStep = useMemo<{
    step: DrivingRouteStep;
    distanceToTurnMeters: number;
  } | null>(() => {
    if (!navigating || !activeRoute || activeRoute.steps.length === 0) return null;
    if (!livePos) {
      const first = activeRoute.steps[0]!;
      return { step: first, distanceToTurnMeters: first.distanceMeters };
    }
    let bestStep = activeRoute.steps[activeRoute.steps.length - 1]!;
    let bestDist = Infinity;
    for (const step of activeRoute.steps) {
      const d = haversineMeters(livePos, {
        latitude: step.location[0],
        longitude: step.location[1],
      });
      if (d < bestDist) {
        bestDist = d;
        bestStep = step;
      }
    }
    return { step: bestStep, distanceToTurnMeters: bestDist };
  }, [navigating, activeRoute, livePos]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, []);

  const garageAddress = useMemo(() => {
    if (isSupplier && supplier) {
      return [
        supplier.address,
        supplier.woreda ? `Woreda ${supplier.woreda}` : "",
        supplier.city,
        supplier.region,
      ]
        .filter((part) => part && part.trim().length > 0)
        .join(", ");
    }
    return garage ? [garage.city].filter(Boolean).join(", ") : "";
  }, [isSupplier, supplier, garage]);

  const activeRepairLocations = useMemo(() => {
    const ownedGarageIds = new Set<string>(
      isSupplier
        ? (supplier?.partnerships ?? []).map((p) => p.garageId)
        : garage
          ? [garage.id]
          : [],
    );
    return (workflow.repairs as RepairWithBackendMeta[])
      .filter((r) => !r.garageId || ownedGarageIds.has(r.garageId))
      .map((r) => ({
        id: r.id,
        label: r.vehicle || r.claimReference || "Repair job",
        location: r.repairLocation?.trim() || "",
      }))
      .filter((item) => item.location.length > 0);
  }, [isSupplier, supplier, garage, workflow.repairs]);

  function stopNavigation() {
    if (watchIdRef.current !== null && typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setNavigating(false);
    setLivePos(null);
  }

  function startNavigation() {
    if (!activeRoute) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setRouteError("Live GPS tracking is not supported by this browser.");
      return;
    }
    setRouteError(null);
    setNavigating(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        setLivePos({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      () => {
        setRouteError("Allow location permission to follow live GPS navigation.");
        stopNavigation();
      },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15_000 },
    );
  }

  function resetRoutes() {
    stopNavigation();
    setRoutes([]);
    setSelectedRouteIndex(0);
    setActiveStepIndex(null);
    setFocusPoint(null);
    setRouteError(null);
  }

  function handleMapPick(next: MapPoint) {
    resetRoutes();
    const text = `${formatCoord(next.latitude)}, ${formatCoord(next.longitude)}`;
    if (pickMode === "destination") {
      setDestPoint(next);
      setDestInput(text);
      setDestMatches([]);
      setDestSearchError(null);
    } else {
      setPoint(next);
      setOriginInput(text);
      setOriginMatches([]);
      setOriginSearchError(null);
    }
  }

  async function searchLocation(target: "origin" | "destination", query: string) {
    const trimmed = query.trim();
    const direct = parseCoordPair(trimmed);
    if (direct) {
      resetRoutes();
      if (target === "origin") {
        setPoint(direct);
        setOriginMatches([]);
        setOriginSearchError(null);
      } else {
        setDestPoint(direct);
        setDestMatches([]);
        setDestSearchError(null);
      }
      return;
    }
    if (trimmed.length < 3) {
      if (target === "origin") {
        setOriginMatches([]);
        setOriginSearchError("Type at least 3 characters to search real places.");
      } else {
        setDestMatches([]);
        setDestSearchError("Type at least 3 characters to search real places.");
      }
      return;
    }

    if (target === "origin") {
      setOriginSearching(true);
      setOriginSearchError(null);
      setPoint(null);
    } else {
      setDestSearching(true);
      setDestSearchError(null);
      setDestPoint(null);
    }
    resetRoutes();

    try {
      const found = await searchOsmPlaces(trimmed);
      if (target === "origin") {
        setOriginMatches(found);
        if (found.length === 0) {
          setOriginSearchError("No matching places found. Try a more specific name or lat, lng.");
        }
      } else {
        setDestMatches(found);
        if (found.length === 0) {
          setDestSearchError("No matching places found. Try a more specific name or lat, lng.");
        }
      }
    } catch (cause) {
      const msg =
        cause instanceof Error ? cause.message : "Unable to search OpenStreetMap places.";
      if (target === "origin") {
        setOriginMatches([]);
        setOriginSearchError(msg);
      } else {
        setDestMatches([]);
        setDestSearchError(msg);
      }
    } finally {
      if (target === "origin") setOriginSearching(false);
      else setDestSearching(false);
    }
  }

  function selectPlace(target: "origin" | "destination", match: PlaceMatch) {
    const resolved: MapPoint = { latitude: match.latitude, longitude: match.longitude };
    resetRoutes();
    if (target === "origin") {
      setPoint(resolved);
      setOriginInput(match.label);
      setOriginMatches([]);
      setOriginSearchError(null);
      setPickMode("destination");
    } else {
      setDestPoint(resolved);
      setDestInput(match.label);
      setDestMatches([]);
      setDestSearchError(null);
    }
  }

  async function runGo(modeOverride: TravelMode = travelMode) {
    if (!point || !destPoint) {
      setRouteError(
        "Search and select real places from the list (or enter lat, lng / click the map) for both origin and destination before pressing Go.",
      );
      return;
    }
    if (modeOverride === "transit") {
      resetRoutes();
      setRouteError(
        "Live public transit routing is not configured. Select Car, Walking, or Bicycle.",
      );
      return;
    }
    setRouting(true);
    setRouteError(null);
    stopNavigation();
    try {
      const foundRoutes = await fetchDrivingRoutes(point, destPoint, modeOverride);
      setRoutes(foundRoutes);
      setSelectedRouteIndex(0);
      setActiveStepIndex(null);
      setFocusPoint(null);
    } catch (cause) {
      setRoutes([]);
      setRouteError(
        cause instanceof Error ? cause.message : "Unable to calculate route.",
      );
    } finally {
      setRouting(false);
    }
  }

  function reverseDirections() {
    const prevPt = point;
    const prevText = originInput;
    setPoint(destPoint);
    setOriginInput(destInput);
    setDestPoint(prevPt);
    setDestInput(prevText);
    setOriginMatches([]);
    setDestMatches([]);
    setOriginSearchError(null);
    setDestSearchError(null);
    resetRoutes();
  }

  return (
    <GarageGuard
      breadcrumbs={[
        { label: "Garage Portal", href: "/garage" },
        { label: "Locations Map" },
      ]}
    >
      <div className={`${panel} overflow-hidden`}>
        <div className="grid lg:grid-cols-[360px_minmax(0,1fr)]">
          {/* Left OpenStreetMap Directions Sidebar */}
          <aside className="flex flex-col border-b border-navy/10 bg-card lg:max-h-[calc(100vh-140px)] lg:border-b-0 lg:border-r">
            <div className="space-y-3 border-b border-navy/10 p-3.5">
              {/* Green Origin Input */}
              <div className="space-y-1">
                <div className="relative flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPickMode("origin")}
                    title="Click map to set green origin pin"
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full border ${
                      pickMode === "origin"
                        ? "border-emerald-600 bg-emerald-50"
                        : "border-transparent hover:bg-mist"
                    }`}
                  >
                    <MapPin className="size-4 text-emerald-600" />
                  </button>
                  <input
                    value={originInput}
                    onFocus={() => setPickMode("origin")}
                    onChange={(e) => {
                      const val = e.target.value;
                      setOriginInput(val);
                      setOriginSearchError(null);
                      const direct = parseCoordPair(val);
                      setPoint(direct);
                      if (!direct) resetRoutes();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void searchLocation("origin", originInput);
                      }
                    }}
                    placeholder="Origin place or lat, lng"
                    aria-label="Origin location"
                    className="min-h-9 w-full rounded border border-border bg-white px-2.5 text-xs text-navy outline-none focus:border-cyan"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={originSearching}
                    onClick={() => void searchLocation("origin", originInput)}
                    aria-label="Search origin"
                  >
                    <Search className="size-3.5" />
                  </Button>
                </div>
                {point ? (
                  <p className="pl-8 font-mono text-[10px] text-emerald-700">
                    Pinned: {formatCoord(point.latitude)}, {formatCoord(point.longitude)}
                  </p>
                ) : originInput.trim().length > 0 && !originSearching && originMatches.length === 0 && !originSearchError ? (
                  <p className="pl-8 text-[10px] text-warning">
                    Press Search (or Enter) and select a real place to save coordinates.
                  </p>
                ) : null}
                {originSearchError ? (
                  <p className="pl-8 text-[11px] text-error">{originSearchError}</p>
                ) : null}
                {originMatches.length > 0 ? (
                  <div className="ml-8 rounded border border-cyan/40 bg-card shadow-sm">
                    <p className="border-b border-navy/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-navy/60">
                      Select origin ({originMatches.length})
                    </p>
                    <ul className="max-h-40 overflow-auto divide-y divide-navy/5">
                      {originMatches.map((m) => (
                        <li key={m.id}>
                          <button
                            type="button"
                            className="block w-full px-2.5 py-1.5 text-left text-xs text-navy hover:bg-cyan/10"
                            onClick={() => selectPlace("origin", m)}
                          >
                            <span className="block">{m.label}</span>
                            <span className="font-mono text-[10px] text-navy/50">
                              {formatCoord(m.latitude)}, {formatCoord(m.longitude)}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>

              {/* Red Destination Input */}
              <div className="space-y-1">
                <div className="relative flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPickMode("destination")}
                    title="Click map to set red destination pin"
                    className={`flex size-7 shrink-0 items-center justify-center rounded-full border ${
                      pickMode === "destination"
                        ? "border-red-600 bg-red-50"
                        : "border-transparent hover:bg-mist"
                    }`}
                  >
                    <MapPin className="size-4 text-red-600" />
                  </button>
                  <input
                    value={destInput}
                    onFocus={() => setPickMode("destination")}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDestInput(val);
                      setDestSearchError(null);
                      const direct = parseCoordPair(val);
                      setDestPoint(direct);
                      if (!direct) resetRoutes();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void searchLocation("destination", destInput);
                      }
                    }}
                    placeholder="Destination place or lat, lng"
                    aria-label="Destination location"
                    className="min-h-9 w-full rounded border border-border bg-white px-2.5 text-xs text-navy outline-none focus:border-cyan"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={destSearching}
                    onClick={() => void searchLocation("destination", destInput)}
                    aria-label="Search destination"
                  >
                    <Search className="size-3.5" />
                  </Button>
                </div>
                {destPoint ? (
                  <p className="pl-8 font-mono text-[10px] text-red-700">
                    Pinned: {formatCoord(destPoint.latitude)}, {formatCoord(destPoint.longitude)}
                  </p>
                ) : destInput.trim().length > 0 && !destSearching && destMatches.length === 0 && !destSearchError ? (
                  <p className="pl-8 text-[10px] text-warning">
                    Press Search (or Enter) and select a real place to save coordinates.
                  </p>
                ) : null}
                {destSearchError ? (
                  <p className="pl-8 text-[11px] text-error">{destSearchError}</p>
                ) : null}
                {destMatches.length > 0 ? (
                  <div className="ml-8 rounded border border-cyan/40 bg-card shadow-sm">
                    <p className="border-b border-navy/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-navy/60">
                      Select destination ({destMatches.length})
                    </p>
                    <ul className="max-h-40 overflow-auto divide-y divide-navy/5">
                      {destMatches.map((m) => (
                        <li key={m.id}>
                          <button
                            type="button"
                            className="block w-full px-2.5 py-1.5 text-left text-xs text-navy hover:bg-cyan/10"
                            onClick={() => selectPlace("destination", m)}
                          >
                            <span className="block">{m.label}</span>
                            <span className="font-mono text-[10px] text-navy/50">
                              {formatCoord(m.latitude)}, {formatCoord(m.longitude)}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>

              {/* Four Travel Modes + Go (disabled until both coordinates resolved) */}
              <div className="flex items-center gap-2 pl-8">
                <select
                  value={travelMode}
                  onChange={(e) => {
                    const next = e.target.value as TravelMode;
                    setTravelMode(next);
                    if (next === "transit") {
                      resetRoutes();
                      setRouteError(
                        "Live public transit routing is not configured. Select Car, Walking, or Bicycle.",
                      );
                    } else if (point && destPoint) {
                      void runGo(next);
                    } else {
                      setRouteError(null);
                    }
                  }}
                  aria-label="Travel mode"
                  className="min-h-9 flex-1 rounded border border-border bg-white px-2 text-xs text-navy outline-none focus:border-cyan"
                >
                  {TRAVEL_MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.configured ? `${m.label} (OSRM)` : `${m.label} (Not configured)`}
                    </option>
                  ))}
                </select>
                <Button
                  type="button"
                  size="sm"
                  loading={routing}
                  disabled={!bothLocationsResolved || travelMode === "transit"}
                  onClick={() => void runGo()}
                >
                  Go
                </Button>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pl-8 text-xs">
                <button
                  type="button"
                  onClick={reverseDirections}
                  disabled={!point && !destPoint && !originInput && !destInput}
                  className="font-medium text-cyan hover:underline disabled:opacity-40"
                >
                  Reverse Directions
                </button>
                {garageAddress ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPickMode("origin");
                      setOriginInput(garageAddress);
                      void searchLocation("origin", garageAddress);
                    }}
                    className="font-medium text-navy/70 hover:text-navy hover:underline"
                  >
                    Use Workshop Address
                  </button>
                ) : null}
              </div>

              {routeError ? (
                <p className="pl-8 text-xs text-error">{routeError}</p>
              ) : null}
            </div>

            {/* Directions Summary & Turn-by-Turn Steps */}
            <div className="flex-1 overflow-y-auto p-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-semibold text-navy">Directions</h2>
                {activeRoute ? (
                  navigating ? (
                    <button
                      type="button"
                      onClick={stopNavigation}
                      className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] font-medium text-error hover:bg-mist"
                    >
                      <Square className="size-3" /> Stop
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startNavigation}
                      className="inline-flex items-center gap-1 rounded bg-navy px-2 py-1 text-[11px] font-medium text-white hover:opacity-90"
                    >
                      <LocateFixed className="size-3" /> Start
                    </button>
                  )
                ) : null}
              </div>

              {activeRoute ? (
                <div className="mt-2 space-y-2">
                  <p className="text-xs text-navy/80">
                    <span className="font-medium text-navy">Distance:</span>{" "}
                    {formatRouteDistance(activeRoute.distanceMeters)}.{" "}
                    <span className="font-medium text-navy">Time:</span>{" "}
                    {formatRouteDuration(activeRoute.durationSeconds)}.
                  </p>
                  {straightLineMeters !== null ? (
                    <p className="text-[11px] text-navy/55">
                      Straight-line: {formatRouteDistance(straightLineMeters)}
                    </p>
                  ) : null}

                  {routes.length > 1 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {routes.map((r, idx) => (
                        <button
                          key={`${r.summary}-${idx}`}
                          type="button"
                          onClick={() => {
                            setSelectedRouteIndex(idx);
                            setActiveStepIndex(null);
                            setFocusPoint(null);
                          }}
                          className={`rounded border px-2 py-1 text-[11px] ${
                            idx === selectedRouteIndex
                              ? "border-cyan bg-cyan/10 font-medium text-navy"
                              : "border-border text-navy/65 hover:bg-mist"
                          }`}
                        >
                          Alt {idx + 1}: {formatRouteDistanceCompact(r.distanceMeters)}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  <ol className="mt-2 divide-y divide-navy/10 border-t border-navy/10 text-xs">
                    {activeRoute.steps.map((step, idx) => {
                      const selected = idx === activeStepIndex;
                      return (
                        <li key={`${step.instruction}-${idx}`}>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveStepIndex(idx);
                              setFocusPoint({
                                latitude: step.location[0],
                                longitude: step.location[1],
                              });
                            }}
                            className={`flex w-full items-start justify-between gap-2.5 py-2.5 text-left transition ${
                              selected ? "bg-cyan/10 px-1.5" : "hover:bg-mist/60"
                            }`}
                          >
                            <div className="flex items-start gap-2">
                              <StepIcon type={step.maneuverType} modifier={step.modifier} />
                              <span className="text-navy">
                                <span className="font-semibold">{idx + 1}.</span>{" "}
                                {step.instruction}
                              </span>
                            </div>
                            <span className="shrink-0 text-[11px] text-navy/55">
                              {step.distanceMeters > 0
                                ? formatRouteDistanceCompact(step.distanceMeters)
                                : ""}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ) : (
                <div className="mt-2 space-y-3 text-xs text-navy/65">
                  <p>
                    Search and select both a <strong>green origin pin</strong> and a{" "}
                    <strong>red destination pin</strong> (or click the map / enter{" "}
                    <code>lat, lng</code>) to enable <strong>Go</strong>.
                  </p>
                  {activeRepairLocations.length > 0 ? (
                    <div className="space-y-1.5 border-t border-navy/10 pt-2">
                      <p className="font-semibold text-navy">Repair locations</p>
                      {activeRepairLocations.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setDestInput(item.location);
                            setPickMode("destination");
                            void searchLocation("destination", item.location);
                          }}
                          className="block w-full rounded border border-navy/10 px-2.5 py-1.5 text-left hover:bg-mist"
                        >
                          <p className="font-medium text-navy">{item.label}</p>
                          <p className="text-[11px] text-navy/60">{item.location}</p>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </aside>

          {/* Right Full-Height OpenStreetMap Canvas */}
          <div className="relative p-2.5">
            {nextNavStep ? (
              <div className="absolute left-5 right-5 top-5 z-[500] flex items-center justify-between gap-3 rounded-lg bg-navy/95 px-4 py-2.5 text-white shadow-lg">
                <div className="flex items-center gap-2.5">
                  <Navigation className="size-4 text-cyan" />
                  <div>
                    <p className="text-xs font-semibold">{nextNavStep.step.instruction}</p>
                    <p className="text-[11px] text-white/75">
                      {formatRouteDistanceCompact(nextNavStep.distanceToTurnMeters)} ahead
                    </p>
                  </div>
                </div>
                {activeRoute ? (
                  <p className="text-xs font-semibold text-cyan">
                    {formatRouteDuration(activeRoute.durationSeconds)}
                  </p>
                ) : null}
              </div>
            ) : null}

            <OpenStreetMapView
              point={point}
              destinationPoint={destPoint}
              route={activeRoute?.geometry ?? null}
              alternativeRoutes={alternativeRoutes}
              onSelectAlternativeRoute={(altIdx) => {
                const actualIdx = routes.findIndex(
                  (_, i) =>
                    i !== selectedRouteIndex &&
                    routes
                      .map((__, j) => j)
                      .filter((j) => j !== selectedRouteIndex)
                      .indexOf(i) === altIdx,
                );
                if (actualIdx >= 0) {
                  setSelectedRouteIndex(actualIdx);
                  setActiveStepIndex(null);
                  setFocusPoint(null);
                }
              }}
              focusPoint={focusPoint}
              livePosition={livePos}
              tall
              interactive
              showSearchBar={false}
              onPick={handleMapPick}
            />
          </div>
        </div>
      </div>
    </GarageGuard>
  );
}
