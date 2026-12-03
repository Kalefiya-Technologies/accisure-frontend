"use client";

import React from "react";
import { BarChart3 } from "lucide-react";
import type { DashboardChartConfig, StatusTone } from "@/app/lib/dashboard-types";

const TONE_HEX: Record<StatusTone, string> = {
  success: "#22B58A",
  warning: "#F2B94B",
  error: "#E76B78",
  info: "#347FDF",
  accent: "#2F7F8A",
  neutral: "#142344",
};

const TONE_BG_CLASS: Record<StatusTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  error: "bg-error",
  info: "bg-primary",
  accent: "bg-accent",
  neutral: "bg-navy/70",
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
    <article className="flex flex-col justify-between rounded-2xl border border-navy/10 bg-card p-5 shadow-2xs">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-navy">{chart.title}</h3>
          <p className="text-xs text-navy/60">{chart.subtitle}</p>
        </div>
        <span className="shrink-0 rounded-full bg-page px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-navy/65">
          {CHART_TYPE_LABELS[chart.type]}
        </span>
      </div>

      {!hasData ? (
        <div className="flex min-h-[180px] flex-col items-center justify-center rounded-xl border border-dashed border-navy/15 bg-page/55 px-4 py-6 text-center">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-card text-primary shadow-2xs">
            <BarChart3 className="h-4.5 w-4.5" />
          </span>
          <p className="mt-2.5 text-xs font-semibold text-navy">
            No data available
          </p>
          <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-navy/60">
            {emptyMessage}
          </p>
        </div>
      ) : chart.type === "bar" ? (
        <div className="space-y-2">
          <div className="flex h-44 items-end gap-3 border-b border-l border-navy/12 px-3 pb-2 pt-4">
            {points.map((pt) => {
              const heightPct = Math.max(6, Math.round((pt.value / maxVal) * 100));
              return (
                <div
                  key={pt.label}
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                >
                  <span className="font-mono text-[10px] font-bold text-navy">
                    {pt.formattedValue ?? pt.value.toLocaleString()}
                  </span>
                  <div
                    className={`w-full max-w-10 rounded-t-lg transition-all duration-300 ${TONE_BG_CLASS[pt.tone]}`}
                    style={{ height: `${heightPct}%` }}
                    title={`${pt.label}: ${pt.formattedValue ?? pt.value}`}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-2 px-2 pt-1 text-[11px] font-medium text-navy/70">
            {points.map((pt) => (
              <span key={pt.label} className="flex-1 truncate text-center">
                {pt.label}
              </span>
            ))}
          </div>
          {chart.xAxisLabel && (
            <p className="text-center text-[10px] font-semibold uppercase tracking-wider text-navy/45">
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
            <defs>
              <linearGradient
                id={`area-grad-${chart.id}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop offset="0%" stopColor="#347FDF" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#347FDF" stopOpacity="0.02" />
              </linearGradient>
            </defs>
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
                          stroke="#142344"
                          strokeOpacity="0.1"
                          strokeDasharray={ratio === 0 ? undefined : "3 3"}
                        />
                        <text
                          x={padLeft - 6}
                          y={y + 3}
                          textAnchor="end"
                          fontSize="9"
                          fill="#142344"
                          fillOpacity="0.55"
                        >
                          {tickVal}
                        </text>
                      </g>
                    );
                  })}

                  {chart.type === "area" && areaPath && (
                    <path
                      d={areaPath}
                      fill={`url(#area-grad-${chart.id})`}
                    />
                  )}

                  <path
                    d={linePath}
                    fill="none"
                    stroke="#347FDF"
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
                        fill="#FFFFFF"
                        stroke="#347FDF"
                        strokeWidth="2.5"
                      />
                      <text
                        x={c.x}
                        y={baselineY + 13}
                        textAnchor="middle"
                        fontSize="9"
                        fill="#142344"
                        fillOpacity="0.7"
                      >
                        {c.pt.label}
                      </text>
                    </g>
                  ))}
                </>
              );
            })()}
          </svg>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-page px-3 py-2 text-[11px]">
            {points.map((pt) => (
              <span key={pt.label} className="text-navy/70">
                {pt.label}:{" "}
                <strong className="font-mono text-navy">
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
              <span className="text-lg font-bold text-navy">
                {total.toLocaleString()}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-navy/55">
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
                  className="flex items-center justify-between rounded-xl bg-page px-3 py-1.5"
                >
                  <span className="flex items-center gap-2 font-medium text-navy/80">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${TONE_BG_CLASS[pt.tone]}`}
                    />
                    {pt.label}
                  </span>
                  <span className="font-mono font-bold text-navy">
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
