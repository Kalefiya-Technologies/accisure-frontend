"use client";

import React from "react";
import { BarChart3 } from "lucide-react";
import type { DashboardChartConfig, StatusTone } from "@/app/lib/dashboard-types";
import { panel } from "./styles";

const TONE_HEX: Record<StatusTone, string> = {
  success: "var(--color-success)",
  warning: "var(--color-warning)",
  error: "var(--color-error)",
  info: "var(--color-accent)",
  accent: "var(--color-navy)",
  neutral: "var(--color-midnight)",
};

const TONE_BG_CLASS: Record<StatusTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  error: "bg-error",
  info: "bg-accent",
  accent: "bg-navy",
  neutral: "bg-midnight",
};

const CHART_TYPE_LABELS: Record<DashboardChartConfig["type"], string> = {
  bar: "Bar Chart",
  "bar-horizontal": "Horizontal bar",
  line: "Line Chart",
  donut: "Doughnut Chart",
  area: "Area Chart",
};

/**
 * Reusable Dashboard Chart Widget supporting Bar, Line, Doughnut, and Area visualizations
 * with readable axis ticks, legends, and an empty state when no backend data is available.
 */
export function DashboardChartCard({
  chart,
  emptyMessage = "No operational data available for the selected date range.",
}: {
  chart: DashboardChartConfig;
  emptyMessage?: string;
}) {
  const points = chart.points ?? [];
  const series = chart.series?.length
    ? chart.series
    : points.length
      ? [{ id: chart.id, label: chart.title, tone: "info" as const, points }]
      : [];
  const plotted = series.flatMap((entry) => entry.points);
  const hasData = plotted.some((pt) => pt.value > 0) || points.some((pt) => pt.value > 0);
  const total = points.reduce((acc, p) => acc + p.value, 0);
  const maxVal = Math.max(1, ...plotted.map((p) => p.value), ...points.map((p) => p.value));

  return (
    <article className={`flex min-w-0 flex-col justify-between p-4 ${panel}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-midnight">{chart.title}</h3>
          <p className="text-xs text-navy/70">{chart.subtitle}</p>
        </div>
        <span className="shrink-0 rounded-md border border-border bg-page px-2 py-0.5 text-xs text-navy">
          {CHART_TYPE_LABELS[chart.type]}
        </span>
      </div>

      {!hasData ? (
        <div className="flex min-h-[180px] flex-col items-center justify-center rounded-md border border-border bg-page px-4 py-6 text-center">
          <BarChart3 className="size-5 text-navy/70" />
          <p className="mt-2 text-sm font-medium text-midnight">
            No data available
          </p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-navy/70">
            {emptyMessage}
          </p>
        </div>
      ) : chart.type === "bar-horizontal" ? (
        <div className="space-y-3">
          {points.map((pt) => {
            const widthPct = Math.max(4, Math.round((pt.value / maxVal) * 100));
            return (
              <div key={pt.label} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-navy">{pt.label}</span>
                  <span className="font-mono font-semibold text-midnight">
                    {pt.formattedValue ?? pt.value.toLocaleString()}
                  </span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-page">
                  <div
                    className={`h-full rounded-full ${TONE_BG_CLASS[pt.tone]}`}
                    style={{ width: `${widthPct}%` }}
                    title={`${pt.label}: ${pt.formattedValue ?? pt.value}`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ) : chart.type === "bar" ? (
        <div className="space-y-2">
          <div className="flex h-44 items-end gap-3 border-b border-l border-border px-3 pb-2 pt-4">
            {points.map((pt) => {
              const heightPct = Math.max(6, Math.round((pt.value / maxVal) * 100));
              return (
                <div
                  key={pt.label}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <span className="font-mono text-[10px] font-semibold text-midnight">
                    {pt.formattedValue ?? pt.value.toLocaleString()}
                  </span>
                  <div
                    className={`w-full max-w-10 rounded-t-sm ${TONE_BG_CLASS[pt.tone]}`}
                    style={{ height: `${heightPct}%` }}
                    title={`${pt.label}: ${pt.formattedValue ?? pt.value}`}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-2 px-2 pt-1 text-xs text-navy">
            {points.map((pt) => (
              <span key={pt.label} className="flex-1 truncate text-center">
                {pt.label}
              </span>
            ))}
          </div>
          {chart.xAxisLabel && (
            <p className="text-center text-xs text-navy/70">
              {chart.xAxisLabel}
            </p>
          )}
        </div>
      ) : chart.type === "line" || chart.type === "area" ? (
        <div className="space-y-2">
          <svg
            viewBox="0 0 380 150"
            className="h-44 w-full overflow-visible"
            role="img"
            aria-label={chart.title}
          >
            {(() => {
              const padLeft = 36;
              const padRight = 14;
              const padTop = 14;
              const padBottom = 18;
              const width = 380 - padLeft - padRight;
              const height = 150 - padTop - padBottom;
              const labels = series[0]?.points.map((pt) => pt.label) ?? [];
              const baselineY = padTop + height;
              const yTicks = [0, 0.5, 1];

              const coordsFor = (entryPoints: typeof points) =>
                entryPoints.map((pt, idx) => {
                  const x =
                    entryPoints.length === 1
                      ? padLeft + width / 2
                      : padLeft + (idx / (entryPoints.length - 1)) * width;
                  const y = padTop + height - (pt.value / maxVal) * height;
                  return { x, y, pt };
                });

              return (
                <>
                  {yTicks.map((ratio) => {
                    const y = padTop + height - ratio * height;
                    const tickVal = Math.round(ratio * maxVal);
                    return (
                      <g key={ratio}>
                        <line
                          x1={padLeft}
                          y1={y}
                          x2={padLeft + width}
                          y2={y}
                          className="stroke-border"
                          strokeDasharray={ratio === 0 ? undefined : "3 3"}
                        />
                        <text
                          x={padLeft - 6}
                          y={y + 3}
                          textAnchor="end"
                          fontSize="9"
                          className="fill-navy/70"
                        >
                          {tickVal}
                        </text>
                      </g>
                    );
                  })}

                  {series.map((entry) => {
                    const coords = coordsFor(entry.points);
                    const linePath = coords
                      .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x} ${c.y}`)
                      .join(" ");
                    const areaPath =
                      coords.length > 0
                        ? `${linePath} L ${coords[coords.length - 1].x} ${baselineY} L ${coords[0].x} ${baselineY} Z`
                        : "";
                    return (
                      <g key={entry.id}>
                        {chart.type === "area" && areaPath && (
                          <path
                            d={areaPath}
                            fill={TONE_HEX[entry.tone]}
                            opacity="0.16"
                          />
                        )}
                        <path
                          d={linePath}
                          fill="none"
                          stroke={TONE_HEX[entry.tone]}
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                        {coords.map((c) => (
                          <circle
                            key={`${entry.id}-${c.pt.label}`}
                            cx={c.x}
                            cy={c.y}
                            r="4"
                            className="fill-card"
                            stroke={TONE_HEX[entry.tone]}
                            strokeWidth="2.5"
                          />
                        ))}
                      </g>
                    );
                  })}

                  {labels.map((label, idx) => {
                    const x =
                      labels.length === 1
                        ? padLeft + width / 2
                        : padLeft + (idx / (labels.length - 1)) * width;
                    return (
                      <text
                        key={label}
                        x={x}
                        y={baselineY + 13}
                        textAnchor="middle"
                        fontSize="9"
                        className="fill-navy"
                      >
                        {label}
                      </text>
                    );
                  })}
                </>
              );
            })()}
          </svg>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md bg-page px-3 py-2 text-xs">
            {series.map((entry) => (
              <span key={entry.id} className="flex items-center gap-2 text-navy">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${TONE_BG_CLASS[entry.tone]}`}
                />
                {entry.label}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-5 sm:flex-row">
          <div className="relative h-36 w-36 shrink-0">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
              {(() => {
                const radius = 38;
                const circumference = 2 * Math.PI * radius;
                let offset = 0;

                return points.map((pt) => {
                  const ratio = total > 0 ? pt.value / total : 0;
                  const dash = ratio * circumference;
                  const seg = (
                    <circle
                      key={pt.label}
                      cx="50"
                      cy="50"
                      r={radius}
                      fill="transparent"
                      stroke={TONE_HEX[pt.tone]}
                      strokeWidth="14"
                      strokeDasharray={`${dash} ${circumference - dash}`}
                      strokeDashoffset={-offset}
                    />
                  );
                  offset += dash;
                  return seg;
                });
              })()}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-lg font-semibold text-midnight">
                {total.toLocaleString()}
              </span>
              <span className="text-xs text-navy/70">
                Total
              </span>
            </div>
          </div>

          <ul className="w-full flex-1 space-y-2 text-xs">
            {points.map((pt) => {
              const pct = total > 0 ? Math.round((pt.value / total) * 100) : 0;
              return (
                <li
                  key={pt.label}
                  className="flex items-center justify-between gap-2 rounded-md bg-page px-3 py-1.5"
                >
                  <span className="flex items-center gap-2 font-medium text-navy">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${TONE_BG_CLASS[pt.tone]}`}
                    />
                    {pt.label}
                  </span>
                  <span className="font-mono font-semibold text-midnight">
                    {pt.formattedValue ?? pt.value.toLocaleString()} ({pct}%)
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </article>
  );
}
