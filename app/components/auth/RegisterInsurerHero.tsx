"use client";

import React, { useState } from "react";
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  FileCheck2,
  MailCheck,
  ShieldCheck,
  Users,
  Wrench,
} from "lucide-react";
import { panel } from "@/app/components/ui/styles";

const STEPS = [
  { id: "register", label: "Register", icon: Building2 },
  { id: "verify", label: "Verify", icon: MailCheck },
  { id: "apply", label: "Apply", icon: FileCheck2 },
  { id: "activate", label: "Activate", icon: ShieldCheck },
] as const;

const CAPABILITIES = [
  {
    id: "workspace",
    title: "Company workspace",
    description: "Your own secure space for customers and policies.",
    icon: Building2,
  },
  {
    id: "staff",
    title: "Staff & roles",
    description: "Invite officers, surveyors, and managers with clear access.",
    icon: Users,
  },
  {
    id: "claims",
    title: "Claims & repairs",
    description: "Run claims through assessment, repair, and settlement.",
    icon: Wrench,
  },
] as const;

/** Left column for company registration — mirrors company login professional tone. */
export function RegisterInsurerHero() {
  const [activeStep, setActiveStep] = useState(0);
  const [activeCapability, setActiveCapability] =
    useState<(typeof CAPABILITIES)[number]["id"]>("workspace");

  return (
    <div className="flex h-full flex-col justify-center space-y-5">
      <div className="space-y-3">
        <p className="font-display text-5xl leading-[0.92] tracking-tight text-navy sm:text-6xl">
          AcciSure
        </p>
        <h2 className="max-w-xl text-2xl font-semibold leading-snug text-navy sm:text-3xl">
          Register your insurance company
        </h2>
        <p className="max-w-lg text-base leading-relaxed text-navy/70">
          Start company onboarding for a dedicated workspace. After email
          verification you submit licence documents for review—then activate
          when approved.
        </p>
      </div>

      <section aria-label="Onboarding path" className={`px-3 py-3 ${panel}`}>
        <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-navy/50">
          Company onboarding
        </p>
        <ol className="flex flex-wrap items-center gap-x-1 gap-y-2">
          {STEPS.map((step, index) => {
            const Icon = step.icon;
            const selected = index === activeStep;
            return (
              <li key={step.id} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveStep(index)}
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
                  <span className="text-[10px] font-semibold text-navy">
                    {step.label}
                  </span>
                </button>
                {index < STEPS.length - 1 ? (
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

      <section
        aria-label="What your company gets"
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
              <span className="block text-sm font-semibold text-navy">
                {item.title}
              </span>
              <span className="mt-0.5 block text-[11px] leading-snug text-navy/65">
                {item.description}
              </span>
            </button>
          );
        })}
      </section>

      <p className="flex items-center gap-2 text-xs text-navy/55">
        <ClipboardCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
        For licensed insurance companies only—not for vehicle owners.
      </p>
    </div>
  );
}
