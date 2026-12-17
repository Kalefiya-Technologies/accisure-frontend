"use client";

import { useSyncExternalStore } from "react";
import {
  formatIsoDateInTimeZone,
  getBusinessTimeZone,
} from "@/app/lib/date-utils";

const emptySubscribe = () => () => {};

function businessTodayDateOnly(): string {
  return formatIsoDateInTimeZone(new Date(), getBusinessTimeZone());
}

/** Client-safe "today" for Cache Components / prerender (avoids `new Date()` during SSR). */
export function useTodayDateOnly(): string {
  return useSyncExternalStore(
    emptySubscribe,
    businessTodayDateOnly,
    () => "1970-01-01"
  );
}
