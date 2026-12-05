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
  const hasData = points.length > 0;
  const total = points.reduce((acc, p) => acc + p.value, 0);
  const maxVal = Math.max(1, ...points.map((p) => p.value));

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

              const coords = points.map((pt, idx) => {
                const x =
                  points.length === 1
                    ? padLeft + width / 2
                    : padLeft + (idx / (points.length - 1)) * width;
                const y = padTop + height - (pt.value / maxVal) * height;
                return { x, y, pt };
              });

              const linePath = coords
                .map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x} ${c.y}`)
                .join(" ");

              const baselineY = padTop + height;
              const areaPath =
                coords.length > 0
                  ? `${linePath} L ${coords[coords.length - 1].x} ${baselineY} L ${coords[0].x} ${baselineY} Z`
                  : "";

              const yTicks = [0, 0.5, 1];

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

                  {chart.type === "area" && areaPath && (
                    <path
                      d={areaPath}
                      className="fill-accent/15"
                    />
                  )}

                  <path
                    d={linePath}
                    fill="none"
                    className="stroke-accent"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />

                  {coords.map((c) => (
                    <g key={c.pt.label}>
                      <circle
                        cx={c.x}
                        cy={c.y}
                        r="4"
                        className="fill-card stroke-accent"
                        strokeWidth="2.5"
                      />
                      <text
                        x={c.x}
                        y={baselineY + 13}
                        textAnchor="middle"
                        fontSize="9"
                        className="fill-navy"
                      >
                        {c.pt.label}
                      </text>
                    </g>
                  ))}
                </>
              );
            })()}
          </svg>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-page px-3 py-2 text-xs">
            {points.map((pt) => (
              <span key={pt.label} className="text-navy">
                {pt.label}:{" "}
                <strong className="font-mono text-midnight">
                  {pt.formattedValue ?? pt.value.toLocaleString()}
                </strong>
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
