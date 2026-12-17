export type DatePresetKey =
  | "all"
  | "today"
  | "yesterday"
  | "last_7_days"
  | "last_14_days"
  | "last_30_days"
  | "last_90_days"
  | "this_month"
  | "last_month"
  | "custom";

export interface DateRangeValue {
  preset: DatePresetKey;
  from: string;
  to: string;
  timezone: string;
}

export interface DatePresetOption {
  key: Exclude<DatePresetKey, "custom">;
  label: string;
}

export const DATE_PRESETS: DatePresetOption[] = [
  { key: "all", label: "All Dates (Default)" },
  { key: "today", label: "Today" },
  { key: "yesterday", label: "Yesterday" },
  { key: "last_7_days", label: "Last 7 Days" },
  { key: "last_14_days", label: "Last 14 Days" },
  { key: "last_30_days", label: "Last 30 Days" },
  { key: "last_90_days", label: "Last 90 Days" },
  { key: "this_month", label: "This Month" },
  { key: "last_month", label: "Last Month" },
];

/** Operational timezone for Ethiopian insurer workspaces. */
export const BUSINESS_TIMEZONE = "Africa/Addis_Ababa";

/** Returns the browser IANA timezone, falling back to UTC on SSR. */
export function getLocalTimeZone(): string {
  if (typeof Intl === "undefined") return "UTC";
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

/** Company operational timezone used by insurer dashboards and date filters. */
export function getBusinessTimeZone(): string {
  return BUSINESS_TIMEZONE;
}

/** Formats a Date object as YYYY-MM-DD in the specified IANA timezone. */
export function formatIsoDateInTimeZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/** Computes a timezone-consistent YYYY-MM-DD range for a predefined preset. */
export function computePresetDateRange(
  preset: Exclude<DatePresetKey, "custom">,
  timeZone = getLocalTimeZone()
): DateRangeValue {
  if (preset === "all") {
    return { preset: "all", from: "", to: "", timezone: timeZone };
  }

  const todayIso = formatIsoDateInTimeZone(new Date(), timeZone);
  const [year, month] = todayIso.split("-").map(Number);

  switch (preset) {
    case "today":
      return { preset, from: todayIso, to: todayIso, timezone: timeZone };
    case "yesterday": {
      const yest = addDaysIso(todayIso, -1);
      return { preset, from: yest, to: yest, timezone: timeZone };
    }
    case "last_7_days":
      return {
        preset,
        from: addDaysIso(todayIso, -6),
        to: todayIso,
        timezone: timeZone,
      };
    case "last_14_days":
      return {
        preset,
        from: addDaysIso(todayIso, -13),
        to: todayIso,
        timezone: timeZone,
      };
    case "last_30_days":
      return {
        preset,
        from: addDaysIso(todayIso, -29),
        to: todayIso,
        timezone: timeZone,
      };
    case "last_90_days":
      return {
        preset,
        from: addDaysIso(todayIso, -89),
        to: todayIso,
        timezone: timeZone,
      };
    case "this_month": {
      const firstDay = `${year}-${String(month).padStart(2, "0")}-01`;
      return { preset, from: firstDay, to: todayIso, timezone: timeZone };
    }
    case "last_month": {
      const firstOfLastMonth = new Date(Date.UTC(year, month - 2, 1));
      const lastOfLastMonth = new Date(Date.UTC(year, month - 1, 0));
      return {
        preset,
        from: firstOfLastMonth.toISOString().slice(0, 10),
        to: lastOfLastMonth.toISOString().slice(0, 10),
        timezone: timeZone,
      };
    }
  }
}

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/** Validates a custom or preset date range, ensuring valid ISO dates and from <= to. */
export function validateDateRange(
  from: string,
  to: string
): { valid: boolean; error?: string } {
  if (from && !ISO_DATE_REGEX.test(from)) {
    return { valid: false, error: "Start date must be a valid date." };
  }
  if (to && !ISO_DATE_REGEX.test(to)) {
    return { valid: false, error: "End date must be a valid date." };
  }
  if (from && to && from > to) {
    return {
      valid: false,
      error: "Start date cannot be later than the end date.",
    };
  }
  return { valid: true };
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate || !ISO_DATE_REGEX.test(isoDate)) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "short",
    day: "2-digit",
    year: "numeric",
  }).format(dt);
}
