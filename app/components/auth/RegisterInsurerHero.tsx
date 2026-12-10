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
  Wrench,
} from "lucide-react";
import { panel } from "@/app/components/ui/styles";

const JOURNEY = [
  { id: "register", title: "Register", icon: Building2 },
  { id: "verify", title: "Verify", icon: MailCheck },
  { id: "apply", title: "Apply", icon: FileCheck2 },
  { id: "activate", title: "Activate", icon: ShieldCheck },
] as const;

const WORKSPACE = [
  { title: "Workspace", icon: Building2 },
  { title: "Staff & roles", icon: Users },
  { title: "Claims & repairs", icon: Wrench },
] as const;

export function RegisterInsurerHero() {
  const [activeStep, setActiveStep] = useState<(typeof JOURNEY)[number]["id"]>("register");

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">
          Company onboarding
        </p>
        <h2 className="font-display text-3xl leading-tight tracking-tight text-navy sm:text-[2.35rem]">
          Join AcciSure
        </h2>
      </div>

      <section
        aria-label="Onboarding steps"
        className={`relative overflow-hidden p-5 sm:p-6 ${panel}`}
      >
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(86,200,232,0.16),transparent_55%),linear-gradient(180deg,rgba(250,251,253,0.95),rgba(232,238,244,0.4))]"
          aria-hidden="true"
        />
        <div className="relative space-y-5">
          <div className="flex items-center justify-between">
            <p className="font-display text-xl text-navy">4 simple steps</p>
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-md bg-navy text-gold">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {JOURNEY.map((step, index) => {
              const Icon = step.icon;
              const selected = step.id === activeStep;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveStep(step.id)}
                  aria-pressed={selected}
                  className={`flex flex-col items-center gap-2 rounded-md border px-2 py-4 transition ${
                    selected
                      ? "border-cyan/50 bg-white ring-1 ring-cyan/30"
                      : "border-navy/10 bg-white/85 hover:bg-white"
                  }`}
                >
                  <span
                    className={`flex h-10 w-10 items-center justify-center rounded-md text-sm font-bold ${
                      selected ? "bg-navy text-gold" : "bg-mist text-navy"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <Icon
                    className={`h-5 w-5 ${selected ? "text-navy" : "text-navy/60"}`}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold text-navy">{step.title}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-2 text-navy/35" aria-hidden="true">
            <span className="h-px w-10 bg-navy/15" />
            <ArrowRight className="h-4 w-4" />
            <span className="h-px w-10 bg-navy/15" />
          </div>
        </div>
      </section>

      <section aria-label="After approval" className="grid grid-cols-3 gap-3">
        {WORKSPACE.map(({ title, icon: Icon }) => (
          <article
            key={title}
            className={`flex flex-col items-center gap-2 px-3 py-4 text-center ${panel}`}
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-md bg-navy text-gold">
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <h3 className="text-xs font-semibold text-navy">{title}</h3>
          </article>
        ))}
      </section>

      <section className={`flex flex-wrap items-center gap-2 p-4 ${panel}`}>
        <Link
          href="/insurer-apply?tab=status"
          className="inline-flex items-center gap-2 rounded-md border border-navy/15 bg-white px-3 py-2 text-xs font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
        >
          <ClipboardList className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Check status
        </Link>
        <Link
          href="/login"
          className="inline-flex items-center gap-2 rounded-md border border-navy/15 bg-page px-3 py-2 text-xs font-semibold text-navy transition hover:border-primary/40 hover:text-primary"
        >
          Sign in
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}