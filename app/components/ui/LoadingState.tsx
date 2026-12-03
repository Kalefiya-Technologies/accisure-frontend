"use client";

import React from "react";
import { Loader2 } from "lucide-react";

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
      className={`inline-flex items-center gap-2 text-sm font-medium text-navy/75 ${className}`}
    >
      <Loader2 className={`${iconSize} animate-spin text-primary`} />
      {label && <span>{label}</span>}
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
    <div className="flex min-h-[320px] w-full flex-col items-center justify-center rounded-2xl border border-navy/10 bg-card p-8 text-center shadow-2xs">
      <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
      <p className="mt-3 text-sm font-semibold text-navy">{label}</p>
      <p className="mt-1 text-xs text-navy/60">
        Verifying session permissions and fetching records.
      </p>
    </div>
  );
}

/** Shimmering skeleton rows for DataTable loading states. */
export function TableSkeleton({
  rows = 4,
  columns = 5,
}: {
  rows?: number;
  columns?: number;
}) {
  return (
    <div className="space-y-3 p-4">
      {Array.from({ length: rows }).map((_, rIdx) => (
        <div key={rIdx} className="grid gap-3" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
          {Array.from({ length: columns }).map((_, cIdx) => (
            <div
              key={cIdx}
              className="h-4 animate-pulse rounded-md bg-navy/8"
            />
          ))}
        </div>
      ))}
    </div>
  );
}
