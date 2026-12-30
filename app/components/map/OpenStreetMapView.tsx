"use client";

import { useEffect, useRef, useState } from "react";
import type {
  Map as LeafletMap,
  Marker as LeafletMarker,
  Polyline as LeafletPolyline,
} from "leaflet";
import { Button } from "@/app/components/ui";
import {
  ADDIS_CENTER,
  OSM_ATTRIBUTION,
  OSM_DEFAULT_ZOOM,
  OSM_TILE_URL,
  formatCoord,
  type MapPoint,
} from "@/app/lib/openstreet-map";
import { searchOsmPlaces, type PlaceMatch } from "@/app/lib/nominatim";
import "leaflet/dist/leaflet.css";

type Props = {
  point: MapPoint | null;
  destinationPoint?: MapPoint | null;
  route?: Array<[number, number]> | null;
  alternativeRoutes?: Array<Array<[number, number]>>;
  onSelectAlternativeRoute?: (index: number) => void;
  focusPoint?: MapPoint | null;
  livePosition?: MapPoint | null;
  tall?: boolean;
  showSearchBar?: boolean;
  interactive?: boolean;
  onPick?: (point: MapPoint) => void;
  searchSeed?: string;
  onPlaceLabel?: (label: string) => void;
};

export function OpenStreetMapView({
  point,
  destinationPoint = null,
  route = null,
  alternativeRoutes = [],
  onSelectAlternativeRoute,
  focusPoint = null,
  livePosition = null,
  tall = false,
  showSearchBar = true,
  interactive = false,
  onPick,
  searchSeed = "",
  onPlaceLabel,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);
  const destMarkerRef = useRef<LeafletMarker | null>(null);
  const focusMarkerRef = useRef<LeafletMarker | null>(null);
  const liveMarkerRef = useRef<LeafletMarker | null>(null);
  const routeCasingRef = useRef<LeafletPolyline | null>(null);
  const routeLayerRef = useRef<LeafletPolyline | null>(null);
  const altLayersRef = useRef<LeafletPolyline[]>([]);
  const leafletRef = useRef<typeof import("leaflet") | null>(null);
  const onSelectAltRef = useRef(onSelectAlternativeRoute);
  onSelectAltRef.current = onSelectAlternativeRoute;
  const onPickRef = useRef(onPick);
  const pointRef = useRef(point);
  const [query, setQuery] = useState(searchSeed);
  const [matches, setMatches] = useState<PlaceMatch[]>([]);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapReady, setMapReady] = useState(false);

  onPickRef.current = onPick;
  pointRef.current = point;

  useEffect(() => {
    setQuery(searchSeed);
  }, [searchSeed]);

  useEffect(() => {
    let disposed = false;
    const container = containerRef.current;
    if (!container) return;

    void (async () => {
      const leaflet = await import("leaflet");
      const L = leaflet.default;
      if (disposed || !containerRef.current) return;

      const start = pointRef.current ?? ADDIS_CENTER;
      const map = L.map(containerRef.current, {
        zoomControl: true,
        attributionControl: true,
      }).setView([start.latitude, start.longitude], OSM_DEFAULT_ZOOM);
      if (disposed) {
        try {
          map.remove();
        } catch {
          containerRef.current?.replaceChildren();
        }
        return;
      }

      L.tileLayer(OSM_TILE_URL, {
        attribution: OSM_ATTRIBUTION,
        maxZoom: 19,
      }).addTo(map);

      const pinIcon = L.divIcon({
        className: "accisure-map-pin",
        html: '<svg width="26" height="36" viewBox="0 0 26 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,0.35));"><path d="M13 0C5.82 0 0 5.82 0 13c0 9.75 13 23 13 23s13-13.25 13-23C26 5.82 20.18 0 13 0z" fill="#22C55E"/><circle cx="13" cy="13" r="5" fill="#fff"/></svg>',
        iconSize: [26, 36],
        iconAnchor: [13, 36],
      });

      function placeMarker(next: MapPoint, fly: boolean) {
        if (!map) return;
        if (markerRef.current) {
          markerRef.current.setLatLng([next.latitude, next.longitude]);
        } else {
          const marker = L.marker([next.latitude, next.longitude], {
            draggable: interactive,
            icon: pinIcon,
            autoPan: true,
          }).addTo(map);
          if (interactive) {
            marker.on("dragend", () => {
              const latLng = marker.getLatLng();
              onPickRef.current?.({
                latitude: latLng.lat,
                longitude: latLng.lng,
              });
            });
          }
          markerRef.current = marker;
        }
        if (fly) {
          map.setView([next.latitude, next.longitude], Math.max(map.getZoom(), 16));
        }
      }

      if (pointRef.current) placeMarker(pointRef.current, false);

      if (interactive) {
        map.on("click", (event) => {
          const next = {
            latitude: event.latlng.lat,
            longitude: event.latlng.lng,
          };
          placeMarker(next, false);
          onPickRef.current?.(next);
        });
      }

      mapRef.current = map;
      leafletRef.current = L;
      (
        map as LeafletMap & {
          accisurePlaceMarker?: (next: MapPoint, fly: boolean) => void;
        }
      ).accisurePlaceMarker = placeMarker;

      window.setTimeout(() => map.invalidateSize(), 50);
      if (!disposed) setMapReady(true);
    })();

    return () => {
      disposed = true;
      markerRef.current = null;
      destMarkerRef.current = null;
      focusMarkerRef.current = null;
      liveMarkerRef.current = null;
      routeCasingRef.current = null;
      routeLayerRef.current = null;
      altLayersRef.current = [];
      leafletRef.current = null;
      const map = mapRef.current;
      mapRef.current = null;
      if (!map) return;
      try {
        map.stop();
        map.off();
        map.remove();
      } catch {
        // Leaflet can throw if the SVG pane is already detached during unmount.
        container.replaceChildren();
      }
    };
  }, [interactive]);

  useEffect(() => {
    const map = mapRef.current as
      | (LeafletMap & {
          accisurePlaceMarker?: (next: MapPoint, fly: boolean) => void;
        })
      | null;
    if (!mapReady || !map || !point) return;
    map.accisurePlaceMarker?.(point, !route || route.length < 2);
  }, [mapReady, point?.latitude, point?.longitude]);

  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!mapReady || !map || !L) return;

    if (destMarkerRef.current) {
      destMarkerRef.current.remove();
      destMarkerRef.current = null;
    }
    if (destinationPoint) {
      const destIcon = L.divIcon({
        className: "accisure-map-pin",
        html: '<svg width="26" height="36" viewBox="0 0 26 36" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,0.35));"><path d="M13 0C5.82 0 0 5.82 0 13c0 9.75 13 23 13 23s13-13.25 13-23C26 5.82 20.18 0 13 0z" fill="#EF4444"/><circle cx="13" cy="13" r="5" fill="#fff"/></svg>',
        iconSize: [26, 36],
        iconAnchor: [13, 36],
      });
      destMarkerRef.current = L.marker(
        [destinationPoint.latitude, destinationPoint.longitude],
        { icon: destIcon },
      ).addTo(map);
    }

    for (const altLayer of altLayersRef.current) {
      altLayer.remove();
    }
    altLayersRef.current = [];
    for (let i = 0; i < alternativeRoutes.length; i += 1) {
      const coords = alternativeRoutes[i];
      if (!coords || coords.length < 2) continue;
      const altPoly = L.polyline(coords, {
        color: "#64748B",
        weight: 4,
        opacity: 0.55,
        dashArray: "6 6",
      }).addTo(map);
      altPoly.on("click", () => {
        onSelectAltRef.current?.(i);
      });
      altLayersRef.current.push(altPoly);
    }

    if (routeCasingRef.current) {
      routeCasingRef.current.remove();
      routeCasingRef.current = null;
    }
    if (routeLayerRef.current) {
      routeLayerRef.current.remove();
      routeLayerRef.current = null;
    }
    if (route && route.length >= 2) {
      routeCasingRef.current = L.polyline(route, {
        color: "#0F2C4C",
        weight: 7,
        opacity: 0.35,
      }).addTo(map);
      const polyline = L.polyline(route, {
        color: "#0098B9",
        weight: 4.5,
        opacity: 0.95,
      }).addTo(map);
      routeLayerRef.current = polyline;
      map.fitBounds(polyline.getBounds(), { padding: [40, 40] });
    }
  }, [mapReady, destinationPoint, route, alternativeRoutes]);

  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!mapReady || !map || !L) return;

    if (focusMarkerRef.current) {
      focusMarkerRef.current.remove();
      focusMarkerRef.current = null;
    }
    if (focusPoint) {
      const stepIcon = L.divIcon({
        className: "accisure-map-pin",
        html: '<div style="width:14px;height:14px;border-radius:9999px;background:#F59E0B;border:2.5px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,0.45);"></div>',
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });
      focusMarkerRef.current = L.marker(
        [focusPoint.latitude, focusPoint.longitude],
        { icon: stepIcon },
      ).addTo(map);
      map.flyTo([focusPoint.latitude, focusPoint.longitude], Math.max(map.getZoom(), 16), {
        duration: 0.45,
      });
    }
  }, [mapReady, focusPoint]);

  useEffect(() => {
    const map = mapRef.current;
    const L = leafletRef.current;
    if (!mapReady || !map || !L) return;

    if (liveMarkerRef.current) {
      liveMarkerRef.current.remove();
      liveMarkerRef.current = null;
    }
    if (livePosition) {
      const gpsIcon = L.divIcon({
        className: "accisure-map-pin",
        html: '<div style="width:18px;height:18px;border-radius:9999px;background:#2563EB;border:3px solid #fff;box-shadow:0 0 0 5px rgba(37,99,235,0.28);"></div>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });
      liveMarkerRef.current = L.marker(
        [livePosition.latitude, livePosition.longitude],
        { icon: gpsIcon },
      ).addTo(map);
      map.panTo([livePosition.latitude, livePosition.longitude], { animate: true });
    }
  }, [mapReady, livePosition]);

  async function runSearch(text = query) {
    if (!interactive) return;
    setMapError(null);
    setSearching(true);
    try {
      const found = await searchOsmPlaces(text);
      setMatches(found);
      if (found.length === 0) {
        setMapError("No matching OpenStreetMap places found. Try a nearby road or landmark.");
      }
    } catch (cause) {
      setMatches([]);
      setMapError(
        cause instanceof Error
          ? cause.message
          : "Unable to search OpenStreetMap for that location."
      );
    } finally {
      setSearching(false);
    }
  }

  function chooseMatch(match: PlaceMatch) {
    const next = { latitude: match.latitude, longitude: match.longitude };
    const map = mapRef.current as
      | (LeafletMap & {
          accisurePlaceMarker?: (pt: MapPoint, fly: boolean) => void;
        })
      | null;
    setMatches([]);
    setQuery(match.label);
    setMapError(null);
    if (map) {
      map.accisurePlaceMarker?.(next, true);
    }
    onPlaceLabel?.(match.label);
    onPick?.(next);
  }

  function useCurrentLocation() {
    if (!interactive) return;
    if (!navigator.geolocation) {
      setMapError("This browser cannot share a GPS location.");
      return;
    }
    setLocating(true);
    setMapError(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        onPick?.({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setLocating(false);
      },
      () => {
        setMapError("Allow location access to use My Current Location.");
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 12_000 }
    );
  }

  return (
    <div className="space-y-2">
      {interactive && showSearchBar ? (
        <div className="space-y-2">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void runSearch();
                }
              }}
              placeholder="Search Bole Road near Atlas Junction"
              aria-label="Search accident location on OpenStreetMap"
              className="min-h-10 w-full rounded-lg border border-border bg-card px-3 text-sm text-navy outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan"
            />
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={searching}
                onClick={() => void runSearch()}
              >
                Search
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                loading={locating}
                onClick={useCurrentLocation}
              >
                My Current Location
              </Button>
            </div>
          </div>
          {matches.length > 0 ? (
            <ul className="max-h-36 overflow-auto rounded-lg border border-border bg-card">
              {matches.map((match) => (
                <li key={match.id}>
                  <button
                    type="button"
                    className="block w-full px-3 py-2 text-left text-sm text-navy hover:bg-mist"
                    onClick={() => chooseMatch(match)}
                  >
                    {match.label}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {mapError ? <p className="text-xs text-error">{mapError}</p> : null}
        </div>
      ) : null}
      <div
        ref={containerRef}
        className={tall ? "accisure-map h-[560px] w-full lg:h-[calc(100vh-180px)] lg:min-h-[560px]" : "accisure-map"}
        role="application"
        aria-label={
          interactive
            ? "OpenStreetMap: search, click, or drag the pin to set the accident location"
            : "OpenStreetMap accident location"
        }
      />
      <p className="text-[11px] text-navy/50">{OSM_ATTRIBUTION}</p>
      {point ? (
        <p className="font-mono text-xs text-navy/70">
          Latitude {formatCoord(point.latitude)}, longitude{" "}
          {formatCoord(point.longitude)}
        </p>
      ) : interactive ? (
        <p className="text-xs text-navy/60">
          Search, use My Current Location, or click the map to save GPS
          coordinates with this report.
        </p>
      ) : null}
    </div>
  );
}
