"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  FileText,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import { panel } from "@/app/components/ui/styles";

const CAPABILITIES = [
  {
    id: "policy",
    title: "Policies",
    description: "Create and manage cover for your customers.",
    icon: ShieldCheck,
  },
  {
    id: "claims",
    title: "Claims",
    description: "Review claims and decide next steps.",
    icon: ClipboardCheck,
  },
  {
    id: "repair",
    title: "Repairs",
    description: "Coordinate garages through settlement.",
    icon: Wrench,
  },
] as const;

const WORKFLOW = [
  { label: "Product", icon: FileText },
  { label: "Policy", icon: ShieldCheck },
  { label: "Accident", icon: ClipboardCheck },
  { label: "Assess", icon: ClipboardCheck },
  { label: "Repair", icon: Wrench },
  { label: "Settle", icon: Building2 },
] as const;

const PARTICIPANTS = [
  { id: "insurers", label: "Insurers", icon: Building2 },
  { id: "surveyors", label: "Surveyors", icon: ClipboardCheck },
  { id: "garages", label: "Garages", icon: Wrench },
  { id: "customers", label: "Customers", icon: Users },
] as const;

/** Left column for company login — strong message, tight spacing. */
export function LoginEcosystemHero() {
  const [activeCapability, setActiveCapability] =
    useState<(typeof CAPABILITIES)[number]["id"]>("policy");
  const [activeWorkflow, setActiveWorkflow] = useState(0);

  return (
    <div className="flex h-full flex-col justify-center space-y-5">
      <div className="space-y-3">
        <p className="font-display text-5xl leading-[0.92] tracking-tight text-navy sm:text-6xl">
          AcciSure
        </p>
        <h2 className="max-w-xl text-2xl font-semibold leading-snug text-navy sm:text-3xl">
          Motor insurance tools built for insurance companies
        </h2>
        <p className="max-w-lg text-base leading-relaxed text-navy/70">
          Your company gets its own secure space to look after customers,
          policies, claims, repairs, and payments—without seeing another
          company&apos;s business.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" aria-label="Who uses AcciSure">
        {PARTICIPANTS.map((item) => {
          const Icon = item.icon;
          return (
            <span
              key={item.id}
              className="inline-flex items-center gap-1.5 rounded-md border border-navy/10 bg-white px-2.5 py-1.5 text-xs font-semibold text-navy shadow-sm"
            >
              <Icon className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              {item.label}
            </span>
          );
        })}
      </div>

      <section
        aria-label="What your company can do"
        className="grid gap-2.5 sm:grid-cols-3"
      >
        {CAPABILITIES.map((item) => {
          const Icon = item.icon;
          const selected = item.id === activeCapability;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveCapability(item.id)}
              aria-pressed={selected}
              className={`px-3.5 py-3 text-left transition ${panel} ${
                selected ? "border-cyan/45 ring-1 ring-cyan/30" : "hover:border-navy/25"
              }`}
            >
              <span
                className={`mb-2 inline-flex h-8 w-8 items-center justify-center rounded-md ${
                  selected ? "bg-navy text-gold" : "bg-mist text-navy"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="block text-sm font-semibold text-navy">{item.title}</span>
              <span className="mt-0.5 block text-[11px] leading-snug text-navy/65">
                {item.description}
              </span>
            </button>
          );
        })}
      </section>

      <section aria-label="Claim path overview" className={`px-3 py-3 ${panel}`}>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-navy/50">
          From policy to settlement
        </p>
        <ol className="flex flex-wrap items-center gap-x-1 gap-y-2">
          {WORKFLOW.map((step, index) => {
            const Icon = step.icon;
            const selected = index === activeWorkflow;
            return (
              <li key={step.label} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveWorkflow(index)}
                  aria-pressed={selected}
                  className="inline-flex items-center gap-1.5 rounded-md px-1.5 py-1"
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-md border transition ${
                      selected
                        ? "border-cyan/50 bg-navy text-gold"
                        : "border-navy/10 bg-page text-navy hover:bg-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <span className="text-[10px] font-semibold text-navy">{step.label}</span>
                </button>
                {index < WORKFLOW.length - 1 ? (
                  <ArrowRight
                    className="h-3 w-3 text-navy/30"
                    aria-hidden="true"
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
