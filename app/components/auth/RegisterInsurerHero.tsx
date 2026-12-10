"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  MailCheck,
  ShieldCheck,
  Users,
} from "lucide-react";
import { panel } from "@/app/components/ui/styles";

const JOURNEY = [
  {
    id: "register",
    title: "Register the company",
    detail:
      "Create the insurance company account with official contact details and an authorized representative.",
    icon: Building2,
  },
  {
    id: "verify",
    title: "Verify company email",
    detail:
      "Confirm the official company email so AcciSure can securely continue the onboarding process.",
    icon: MailCheck,
  },
  {
    id: "apply",
    title: "Submit onboarding application",
    detail:
      "Provide licensing, compliance documents and company profile for platform review.",
    icon: FileCheck2,
  },
  {
    id: "activate",
    title: "Activate workspace",
    detail:
      "After approval, the company receives its own workspace for policies, claims, staff and branches.",
    icon: ShieldCheck,
  },
] as const;

const WORKSPACE_CAPABILITIES = [
  {
    title: "Company workspace",
    description: "A dedicated insurer environment, separate from other companies.",
    icon: Building2,
  },
  {
    title: "Staff & roles",
    description: "Invite officers, underwriters, assessors and managers with controlled access.",
    icon: Users,
  },
  {
    title: "Claims & repairs",
    description: "Run claims, surveyor review, garage coordination and settlement in one place.",
    icon: ClipboardList,
  },
] as const;

export function RegisterInsurerHero() {
  const [activeStep, setActiveStep] = useState<(typeof JOURNEY)[number]["id"]>("register");
  const active = JOURNEY.find((step) => step.id === activeStep) ?? JOURNEY[0];

  return (
    <div className="space-y-7 animate-fade-up">
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">
          Company onboarding
        </p>
        <h2 className="font-display text-3xl leading-tight tracking-tight text-navy sm:text-[2.35rem]">
          Bring your insurance company onto AcciSure
        </h2>
        <p className="max-w-xl text-sm leading-relaxed text-navy/75 sm:text-[15px]">
          AcciSure is a multi-insurance digital platform. Each approved company
          receives its own secure workspace to manage policies, claims,
          surveyors, garages, branches, settlements and reporting.
        </p>
      </div>

      <section
        aria-label="Company onboarding journey"
        className={`relative overflow-hidden p-5 sm:p-6 ${panel}`}
      >
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(86,200,232,0.14),transparent_55%),linear-gradient(180deg,rgba(250,251,253,0.95),rgba(232,238,244,0.4))]"
          aria-hidden="true"
        />
        <div className="relative space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
                Interactive journey
              </p>
              <p className="mt-1 font-display text-xl text-navy">
                How company registration works
              </p>
            </div>
            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-navy text-gold shadow-sm ring-1 ring-cyan/30">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            {JOURNEY.map((step, index) => {
              const Icon = step.icon;
              const selected = step.id === activeStep;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveStep(step.id)}
                  className={`rounded-md border px-3 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan ${
                    selected
                      ? "border-cyan/50 bg-white shadow-sm ring-1 ring-cyan/30"
                      : "border-navy/10 bg-white/80 hover:border-navy/20 hover:bg-white"
                  }`}
                  aria-pressed={selected}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-md text-xs font-bold ${
                        selected ? "bg-navy text-gold" : "bg-mist text-navy"
                      }`}
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="flex items-center gap-1.5 text-sm font-semibold text-navy">
                        <Icon className="h-3.5 w-3.5 shrink-0 text-navy/70" aria-hidden="true" />
                        {step.title}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rounded-md border border-navy/10 bg-white px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/50">
              Step detail
            </p>
            <p className="mt-1 text-sm font-semibold text-navy">{active.title}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-navy/70">{active.detail}</p>
          </div>
        </div>
      </section>

      <section aria-label="What your company receives" className="grid gap-3 sm:grid-cols-3">
        {WORKSPACE_CAPABILITIES.map(({ title, description, icon: Icon }) => (
          <article key={title} className={`px-4 py-4 ${panel}`}>
            <span className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md bg-navy text-gold">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="text-sm font-semibold text-navy">{title}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-navy/65">{description}</p>
          </article>
        ))}
      </section>

      <section className={`space-y-3 p-5 sm:p-6 ${panel}`}>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
          Already started?
        </p>
        <p className="text-sm leading-relaxed text-navy/70">
          If your company already submitted an onboarding application, track
          review progress with your Application ID and contact email.
        </p>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/insurer-apply?tab=status"
            className="inline-flex items-center gap-2 rounded-md border border-navy/15 bg-white px-3 py-2 text-xs font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
          >
            <ClipboardList className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Check application status
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center gap-2 rounded-md border border-navy/15 bg-page px-3 py-2 text-xs font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
          >
            Sign in
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}