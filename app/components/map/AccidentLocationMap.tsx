"use client";

import { OpenStreetMapView } from "./OpenStreetMapView";
import type { MapPoint } from "@/app/lib/openstreet-map";

export function AccidentLocationMap({
  point,
  interactive = false,
  onPick,
  searchSeed,
  onPlaceLabel,
}: {
  point: MapPoint | null;
  interactive?: boolean;
  onPick?: (point: MapPoint) => void;
  searchSeed?: string;
  onPlaceLabel?: (label: string) => void;
}) {
  return (
    <OpenStreetMapView
      point={point}
      interactive={interactive}
      onPick={onPick}
      searchSeed={searchSeed}
      onPlaceLabel={onPlaceLabel}
    />
  );
}
