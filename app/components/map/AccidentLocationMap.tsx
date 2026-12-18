"use client";

import { OpenStreetMapView } from "./OpenStreetMapView";
import type { MapPoint } from "@/app/lib/openstreet-map";

export function AccidentLocationMap({
  point,
  interactive = false,
  onPick,
}: {
  point: MapPoint | null;
  interactive?: boolean;
  onPick?: (point: MapPoint) => void;
}) {
  return (
    <OpenStreetMapView point={point} interactive={interactive} onPick={onPick} />
  );
}
