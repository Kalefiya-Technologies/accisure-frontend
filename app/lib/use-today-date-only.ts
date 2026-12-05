"use client";

import { useSyncExternalStore } from "react";
import { todayDateOnly } from "@/app/lib/insurance-ops-core";

const emptySubscribe = () => () => {};

/** Client-safe "today" for Cache Components / prerender (avoids `new Date()` during SSR). */
export function useTodayDateOnly(): string {
  return useSyncExternalStore(
    emptySubscribe,
    todayDateOnly,
    () => "1970-01-01"
  );
}
