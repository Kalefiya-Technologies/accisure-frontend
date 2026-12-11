"use client";

import React, { useId, useMemo, useState } from "react";
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  DATE_PRESETS,
  DatePresetKey,
  DateRangeValue,
  computePresetDateRange,
  formatDisplayDate,
  getLocalTimeZone,
  validateDateRange,
} from "@/app/lib/date-utils";
import { Button } from "./Button";
import { DatePicker } from "./FormControls";
import { focusRing, panel } from "./styles";

export interface DateRangeFilterProps {
  value: DateRangeValue;
  onApply: (next: DateRangeValue) => void;
  /** Anchor the desktop popover to the start or end of the trigger. */
  align?: "start" | "end";
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function buildMonthGrid(year: number, monthIndex: number) {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells: Array<{ iso: string; day: number } | null> = [];

  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(
      d
    ).padStart(2, "0")}`;
    cells.push({ iso, day: d });
  }
  return cells;
}

/**
 * Interactive Dashboard Date Range Picker with predefined presets, custom range inputs,
 * calendar day selection, validation, and timezone indicator.
 */
export function DateRangeFilter({
  value,
  onApply,
  align = "start",
}: DateRangeFilterProps) {
  const popoverId = useId();
  const [open, setOpen] = useState(false);
  const [draftPreset, setDraftPreset] = useState<DatePresetKey>(value.preset);
  const [draftFrom, setDraftFrom] = useState(value.from);
  const [draftTo, setDraftTo] = useState(value.to);
  const [validationError, setValidationError] = useState<string | null>(null);

  const initialCal = useMemo(() => {
    const seed = value.to || value.from;
    if (seed && /^\d{4}-\d{2}-\d{2}$/.test(seed)) {
      const [y, m] = seed.split("-").map(Number);
      return { year: y, month: m - 1 };
    }
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  }, [value.from, value.to]);

  const [calYear, setCalYear] = useState(initialCal.year);
  const [calMonth, setCalMonth] = useState(initialCal.month);

  function openPopover() {
    setDraftPreset(value.preset);
    setDraftFrom(value.from);
    setDraftTo(value.to);
    setValidationError(null);
    setOpen((o) => !o);
  }

  function handlePresetClick(preset: Exclude<DatePresetKey, "custom">) {
    const next = computePresetDateRange(preset, value.timezone || getLocalTimeZone());
    setDraftPreset(next.preset);
    setDraftFrom(next.from);
    setDraftTo(next.to);
    setValidationError(null);
    if (next.to) {
      const [y, m] = next.to.split("-").map(Number);
      setCalYear(y);
      setCalMonth(m - 1);
    }
  }

  function handleDayClick(iso: string) {
    setDraftPreset("custom");
    setValidationError(null);

    if (!draftFrom || (draftFrom && draftTo)) {
      setDraftFrom(iso);
      setDraftTo("");
    } else if (iso < draftFrom) {
      setDraftTo(draftFrom);
      setDraftFrom(iso);
    } else {
      setDraftTo(iso);
    }
  }

  function handleApply() {
    const check = validateDateRange(draftFrom, draftTo);
    if (!check.valid) {
      setValidationError(check.error ?? "Invalid date range.");
      return;
    }

    onApply({
      preset: draftPreset,
      from: draftFrom,
      to: draftTo,
      timezone: value.timezone || getLocalTimeZone(),
    });
    setOpen(false);
  }

  const monthCells = useMemo(
    () => buildMonthGrid(calYear, calMonth),
    [calYear, calMonth]
  );

  const monthLabel = useMemo(() => {
    const dt = new Date(Date.UTC(calYear, calMonth, 1));
    return new Intl.DateTimeFormat("en-US", {
      timeZone: "UTC",
      month: "long",
      year: "numeric",
    }).format(dt);
  }, [calYear, calMonth]);

  const triggerLabel = useMemo(() => {
    if (value.preset !== "custom" && value.preset !== "all") {
      const presetObj = DATE_PRESETS.find((p) => p.key === value.preset);
      if (presetObj && value.from && value.to) {
        return `${presetObj.label} (${formatDisplayDate(
          value.from
        )} – ${formatDisplayDate(value.to)})`;
      }
      return presetObj?.label ?? "Date Range";
    }
    if (value.from && value.to) {
      return `${formatDisplayDate(value.from)} – ${formatDisplayDate(
        value.to
      )}`;
    }
    if (value.from) return `From ${formatDisplayDate(value.from)}`;
    if (value.to) return `Until ${formatDisplayDate(value.to)}`;
    return "All Dates (Default)";
  }, [value]);

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={openPopover}
          aria-expanded={open}
          aria-controls={open ? popoverId : undefined}
          className={`inline-flex min-h-9 items-center gap-2 rounded-md border border-navy/55 bg-card px-3 py-1.5 text-left text-xs font-semibold text-midnight hover:bg-page ${focusRing}`}
        >
          <Calendar className="size-4 shrink-0 text-navy/70" />
          <span>{triggerLabel}</span>
          <ChevronDown className="size-3.5 shrink-0 text-navy/70" />
        </button>

        {(value.from || value.to) && (
          <button
            type="button"
            onClick={() =>
              onApply(
                computePresetDateRange(
                  "all",
                  value.timezone || getLocalTimeZone()
                )
              )
            }
            aria-label="Reset date filter"
            className={`inline-flex min-h-9 items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-navy hover:bg-mist ${focusRing}`}
          >
            <X className="h-3.5 w-3.5" />
            Reset
          </button>
        )}

        <span className="text-xs text-navy/70">
          Timezone: {value.timezone}
        </span>
      </div>

      {open && (
        <div
          id={popoverId}
          className={`relative z-40 mt-2 w-full p-4 shadow-sm md:absolute md:w-[min(80vw,660px)] ${
            align === "end" ? "md:right-0 md:left-auto" : "md:left-0"
          } ${panel}`}
        >
          <div className="grid gap-4 md:grid-cols-12">
            {/* Left Sidebar: Predefined Ranges */}
            <div className="space-y-1 border-b border-border pb-3 md:col-span-4 md:border-b-0 md:border-r md:pb-0 md:pr-3">
              <p className="px-2 pb-1 text-xs font-semibold text-navy">
                Predefined Ranges
              </p>
              {DATE_PRESETS.map((preset) => {
                const active = draftPreset === preset.key;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => handlePresetClick(preset.key)}
                    aria-pressed={active}
                    className={`w-full rounded-md px-2.5 py-1.5 text-left text-xs font-medium ${focusRing} ${
                      active
                        ? "bg-primary text-white"
                        : "text-navy hover:bg-mist"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Right Panel: Custom Date Inputs + Calendar */}
            <div className="space-y-3 md:col-span-8">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <DatePicker
                  label="Start Date"
                  value={draftFrom}
                  onChange={(e) => {
                    setDraftPreset("custom");
                    setDraftFrom(e.target.value);
                    setValidationError(null);
                  }}
                />
                <DatePicker
                  label="End Date"
                  value={draftTo}
                  onChange={(e) => {
                    setDraftPreset("custom");
                    setDraftTo(e.target.value);
                    setValidationError(null);
                  }}
                />
              </div>

              {/* Calendar Grid */}
              <div className="rounded-md border border-border bg-page p-3">
                <div className="mb-2 flex items-center justify-between">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => {
                      if (calMonth === 0) {
                        setCalMonth(11);
                        setCalYear((y) => y - 1);
                      } else {
                        setCalMonth((m) => m - 1);
                      }
                    }}
                    className={`rounded-md p-1.5 text-navy hover:bg-mist ${focusRing}`}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <span className="text-xs font-semibold text-midnight">
                    {monthLabel}
                  </span>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() => {
                      if (calMonth === 11) {
                        setCalMonth(0);
                        setCalYear((y) => y + 1);
                      } else {
                        setCalMonth((m) => m + 1);
                      }
                    }}
                    className={`rounded-md p-1.5 text-navy hover:bg-mist ${focusRing}`}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-navy/70">
                  {WEEKDAYS.map((wd) => (
                    <span key={wd} className="py-1">
                      {wd}
                    </span>
                  ))}
                </div>

                <div className="mt-1 grid grid-cols-7 gap-1 text-center text-xs">
                  {monthCells.map((cell, idx) => {
                    if (!cell) {
                      return <span key={`empty-${idx}`} className="h-7" />;
                    }
                    const isEdge =
                      cell.iso === draftFrom || cell.iso === draftTo;
                    const inRange =
                      Boolean(draftFrom && draftTo) &&
                      cell.iso > draftFrom &&
                      cell.iso < draftTo;

                    return (
                      <button
                        key={cell.iso}
                        type="button"
                        aria-label={formatDisplayDate(cell.iso)}
                        aria-pressed={isEdge || inRange}
                        onClick={() => handleDayClick(cell.iso)}
                        className={`h-7 rounded-md font-medium ${focusRing} ${
                          isEdge
                            ? "bg-primary text-white"
                            : inRange
                            ? "bg-accent/15 text-navy"
                            : "text-midnight hover:bg-mist"
                        }`}
                      >
                        {cell.day}
                      </button>
                    );
                  })}
                </div>
              </div>

              {validationError && (
                <p role="alert" className="text-xs font-medium text-error">
                  {validationError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </Button>
                <Button variant="primary" size="sm" onClick={handleApply}>
                  Apply
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
