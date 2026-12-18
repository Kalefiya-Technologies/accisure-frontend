"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker as LeafletMarker } from "leaflet";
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
  interactive?: boolean;
  onPick?: (point: MapPoint) => void;
  searchSeed?: string;
  onPlaceLabel?: (label: string) => void;
};

export function OpenStreetMapView({
  point,
  interactive = false,
  onPick,
  searchSeed = "",
  onPlaceLabel,
}: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);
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
        iconSize: [16, 16],
        iconAnchor: [8, 8],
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
    map.accisurePlaceMarker?.(point, true);
  }, [mapReady, point?.latitude, point?.longitude]);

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
    onPlaceLabel?.(match.label);
    onPick?.({ latitude: match.latitude, longitude: match.longitude });
    setMatches([]);
    setQuery(match.label);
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
      {interactive ? (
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
        className="accisure-map"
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
