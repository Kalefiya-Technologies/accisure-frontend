import React from "react";
import { panel } from "@/app/components/ui/styles";

const PREVIEW_STATS = [
  { label: "Active Policies", value: "12,540" },
  { label: "Open Claims", value: "842" },
  { label: "Partner Garages", value: "104" },
] as const;

const WORKFLOW = [
  "Insurance Product",
  "Policy Issued",
  "Accident Reported",
  "Claim Assessment",
  "Garage Repair",
  "Settlement",
] as const;

export function LoginEcosystemHero() {
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">
          AcciSure Platform
        </p>
        <h2 className="font-display text-3xl leading-tight tracking-tight text-navy sm:text-4xl">
          Multi-Insurance Digital Platform
        </h2>
        <p className="max-w-xl text-sm leading-relaxed text-navy/70 sm:text-[15px]">
          Connect insurance companies, customers, surveyors, and repair centers
          through one secure ecosystem for policy administration, claims
          management, repair coordination, and settlement processing.
        </p>
      </div>

      <section
        aria-label="AcciSure ecosystem"
        className={`relative overflow-hidden p-5 sm:p-6 ${panel}`}
      >
        <EcosystemDiagram />
      </section>

      <section aria-label="Platform preview" className="grid gap-3 sm:grid-cols-3">
        {PREVIEW_STATS.map((stat) => (
          <PreviewStatCard key={stat.label} stat={stat} />
        ))}
      </section>

      <section aria-label="Insurance workflow" className={`p-5 sm:p-6 ${panel}`}>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
          End-to-end workflow
        </p>
        <ol className="mt-4 space-y-0">
          {WORKFLOW.map((step, index) => (
            <li key={step} className="flex flex-col items-center text-center">
              <span className="rounded-md border border-navy/10 bg-page px-3 py-1.5 text-xs font-semibold text-navy sm:text-sm">
                {step}
              </span>
              {index < WORKFLOW.length - 1 ? (
                <span className="my-1 text-navy/35" aria-hidden="true">
                  ↓
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

function PreviewStatCard({
  stat,
}: {
  stat: (typeof PREVIEW_STATS)[number];
}) {
  return (
    <div className={`px-4 py-3 ${panel}`}>
      <p className="text-xs font-medium text-navy/60">{stat.label}</p>
      <p className="mt-1 font-display text-2xl tracking-tight text-navy">
        {stat.value}
      </p>
      <p className="mt-1 text-[10px] uppercase tracking-wide text-navy/45">
        Illustrative preview
      </p>
    </div>
  );
}

function EcosystemDiagram() {
  return (
    <div className="relative mx-auto flex max-w-md flex-col items-center gap-3 py-1">
      <p className="font-display text-lg text-navy">AcciSure</p>
      <div
        className="flex h-11 w-11 items-center justify-center rounded-full bg-navy text-gold shadow-sm ring-4 ring-cyan/15"
        aria-hidden="true"
      >
        <span className="text-base font-bold leading-none">●</span>
      </div>
      <div className="grid w-full grid-cols-3 gap-2 text-center text-[11px] font-semibold text-navy sm:text-xs">
        <span className="col-span-3 rounded-md border border-navy/10 bg-page px-2 py-2">
          Insurance Companies
        </span>
        <span className="rounded-md border border-navy/10 bg-page px-2 py-2">
          Surveyors
        </span>
        <span className="rounded-md border border-navy/10 bg-page px-2 py-2 opacity-0" aria-hidden="true">
          —
        </span>
        <span className="rounded-md border border-navy/10 bg-page px-2 py-2">
          Garages
        </span>
        <span className="col-span-3 rounded-md border border-navy/10 bg-page px-2 py-2">
          Customers
        </span>
      </div>
    </div>
  );
}