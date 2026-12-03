"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { panel } from "./styles";

/** Inline or centered spinner with optional label. */
export function LoadingSpinner({
  label = "Loading...",
  size = "md",
  className = "",
}: {
  label?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const iconSize =
    size === "sm" ? "h-4 w-4" : size === "lg" ? "h-7 w-7" : "h-5 w-5";

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 text-sm font-medium text-slate-700 ${className}`}
    >
      <Loader2 className={`${iconSize} motion-safe:animate-spin text-slate-600`} />
      {label ? <span>{label}</span> : <span className="sr-only">Loading</span>}
    </div>
  );
}

/** Full-area loading card for protected routes and async sections. */
export function PageLoader({
  label = "Loading AcciSure workspace...",
}: {
  label?: string;
}) {
  return (
    <div role="status" className={`flex min-h-[320px] w-full flex-col items-center justify-center p-8 text-center ${panel}`}>
      <Loader2 className="size-6 text-slate-600 motion-safe:animate-spin" />
      <p className="mt-3 text-sm font-semibold text-slate-900">{label}</p>
      <p className="mt-1 text-xs text-slate-600">
        Verifying session permissions and fetching records.
      </p>
    </div>
  );
}

/** Placeholder rows for DataTable loading states. */
export function TableSkeleton({
  rows = 4,
  columns = 5,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div role="status" className="space-y-3 p-4">
      <span className="sr-only">Loading table</span>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} aria-hidden="true" className="grid gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }).map((_, cIdx) => (
            <div
              key={cIdx}
              className="h-4 rounded-sm bg-slate-200 motion-safe:animate-pulse"
            />
          ))}
        </div>
      ))}
    </div>
  );
}
