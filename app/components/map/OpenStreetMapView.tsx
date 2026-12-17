"use client";

import { useMemo, type MouseEvent } from "react";
import {
  ADDIS_CENTER,
  OSM_ATTRIBUTION,
  OSM_DEFAULT_ZOOM,
  OSM_TILE_SIZE,
  latToTileY,
  lngToTileX,
  osmTileUrl,
  tileXToLng,
  tileYToLat,
  wrapTileX,
  type MapPoint,
} from "@/app/lib/openstreet-map";

const COLS = 4;
const ROWS = 3;

type Props = {
  point: MapPoint | null;
  interactive?: boolean;
  onPick?: (point: MapPoint) => void;
};

export function OpenStreetMapView({
  point,
  interactive = false,
  onPick,
}: Props) {
  const center = point ?? ADDIS_CENTER;
  const zoom = OSM_DEFAULT_ZOOM;
  const grid = useMemo(() => {
    const centerX = lngToTileX(center.longitude, zoom);
    const centerY = latToTileY(center.latitude, zoom);
    const originX = Math.floor(centerX - COLS / 2);
    const originY = Math.floor(centerY - ROWS / 2);
    const tiles: { key: string; src: string; left: number; top: number }[] = [];
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        const tileX = wrapTileX(originX + col, zoom);
        const tileY = originY + row;
        tiles.push({
          key: `${zoom}-${tileX}-${tileY}`,
          src: osmTileUrl(zoom, tileX, tileY),
          left: col * OSM_TILE_SIZE,
          top: row * OSM_TILE_SIZE,
        });
      }
    }
    return {
      originX,
      originY,
      tiles,
      pinLeft: (centerX - originX) * OSM_TILE_SIZE,
      pinTop: (centerY - originY) * OSM_TILE_SIZE,
      layerWidth: COLS * OSM_TILE_SIZE,
      layerHeight: ROWS * OSM_TILE_SIZE,
    };
  }, [center.latitude, center.longitude, zoom]);

  function handleClick(event: MouseEvent<HTMLDivElement>) {
    if (!interactive || !onPick) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const offsetLeft = rect.width / 2 - grid.pinLeft;
    const offsetTop = rect.height / 2 - grid.pinTop;
    const pixelX = event.clientX - rect.left - offsetLeft;
    const pixelY = event.clientY - rect.top - offsetTop;
    onPick({
      latitude: tileYToLat(grid.originY + pixelY / OSM_TILE_SIZE, zoom),
      longitude: tileXToLng(grid.originX + pixelX / OSM_TILE_SIZE, zoom),
    });
  }

  return (
    <div className="space-y-1">
      <div
        className={`accisure-map relative overflow-hidden bg-mist ${interactive ? "cursor-crosshair" : ""}`}
        role="application"
        aria-label={
          interactive
            ? "OpenStreetMap: click to pin the accident location"
            : "OpenStreetMap accident location"
        }
        onClick={handleClick}
      >
        <div
          className="absolute"
          style={{
            left: `calc(50% - ${grid.pinLeft}px)`,
            top: `calc(50% - ${grid.pinTop}px)`,
            width: grid.layerWidth,
            height: grid.layerHeight,
          }}
        >
          {grid.tiles.map((tile) => (
            <img
              key={tile.key}
              src={tile.src}
              alt=""
              draggable={false}
              className="absolute max-w-none"
              style={{
                left: tile.left,
                top: tile.top,
                width: OSM_TILE_SIZE,
                height: OSM_TILE_SIZE,
              }}
            />
          ))}
          {point ? (
            <span
              className="accisure-map-pin absolute"
              style={{
                left: grid.pinLeft,
                top: grid.pinTop,
                transform: "translate(-50%, -50%)",
              }}
            />
          ) : null}
        </div>
      </div>
      <p className="text-[11px] text-navy/50">{OSM_ATTRIBUTION}</p>
    </div>
  );
}
