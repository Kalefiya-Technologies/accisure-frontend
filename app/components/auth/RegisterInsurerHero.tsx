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
    outcome: "Company account created",
    detail:
      "An authorized representative creates the insurance company account using the official company email, telephone and legal name. This account becomes the starting point for company onboarding — not a personal vehicle-owner profile.",
    checklist: [
      "Company legal name and official contacts",
      "Authorized representative identity and position",
      "Secure password for the company account",
    ],
    icon: Building2,
  },
  {
    id: "verify",
    title: "Verify company email",
    outcome: "Trusted company contact confirmed",
    detail:
      "AcciSure verifies the official company email before the onboarding application can continue. This protects the platform from unauthorized company registrations and keeps compliance communication channel-ready.",
    checklist: [
      "One-time verification through the company mailbox",
      "Confirmed contact for review notifications",
      "Secure continuation into application submission",
    ],
    icon: MailCheck,
  },
  {
    id: "apply",
    title: "Submit onboarding application",
    outcome: "Documents enter platform review",
    detail:
      "The company submits licensing, registration and compliance documents for AcciSure platform review. Reviewers evaluate whether the insurer can be approved for a dedicated workspace on the multi-company platform.",
    checklist: [
      "Company registration and licensing evidence",
      "Authorized insurance classes and authority details",
      "Additional documents if reviewers request follow-up",
    ],
    icon: FileCheck2,
  },
  {
    id: "activate",
    title: "Activate workspace",
    outcome: "Operational insurer workspace opened",
    detail:
      "After approval, the company receives an isolated AcciSure workspace. Company administrators can invite staff, configure branches, manage products and operate claims, surveyor coordination, garage repairs and settlements.",
    checklist: [
      "Isolated company workspace activation",
      "Staff invitations and role assignment",
      "Day-one access to insurer operational modules",
    ],
    icon: ShieldCheck,
  },
] as const;

const WORKSPACE_CAPABILITIES = [
  {
    title: "Company workspace",
    description:
      "A dedicated insurer environment with separated data, staff access and operational modules from every other company on AcciSure.",
    icon: Building2,
  },
  {
    title: "Staff & role control",
    description:
      "Invite company administrators, officers, underwriters, assessors, finance roles and managers with permission-based access.",
    icon: Users,
  },
  {
    title: "Claims & repair cycle",
    description:
      "Operate claim intake, assessment, garage coordination, settlement approval and audit visibility inside one company process.",
    icon: ClipboardList,
  },
] as const;

const WHY_REGISTER = [
  "AcciSure onboards insurance companies as platform customers, not as shared single-tenant users.",
  "Each approved company manages its own policies, claims, branches and staff under one digital workspace.",
  "Registration starts identity and compliance review before operational modules are unlocked.",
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
          AcciSure is a multi-insurance digital platform. Insurance companies
          register, complete compliance review and receive a secure company
          workspace to manage policies, claims, surveyors, garages, branches,
          settlements and reporting — separately from every other insurer on the
          platform.
        </p>
        <p className="max-w-xl text-sm leading-relaxed text-navy/65">
          Use this page only for insurance company registration. Vehicle owners
          and personal accounts have a different registration path.
        </p>
      </div>

      <section aria-label="Why companies register" className={`p-5 sm:p-6 ${panel}`}>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
          Why this registration matters
        </p>
        <ul className="mt-3 space-y-2.5">
          {WHY_REGISTER.map((item) => (
            <li key={item} className="flex gap-2 text-sm leading-relaxed text-navy/75">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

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
                Interactive onboarding journey
              </p>
              <p className="mt-1 font-display text-xl text-navy">
                From registration to workspace activation
              </p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-navy/60">
                Click each step to understand what your company prepares, what
                AcciSure reviews, and what becomes available after approval.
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

          <div className="rounded-md border border-navy/10 bg-white px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/50">
              Step outcome · {active.outcome}
            </p>
            <p className="mt-1 text-sm font-semibold text-navy">{active.title}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-navy/70">{active.detail}</p>
            <ul className="mt-3 space-y-1.5">
              {active.checklist.map((item) => (
                <li key={item} className="flex gap-2 text-xs leading-relaxed text-navy/70">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section aria-label="What your company receives" className="space-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
            After approval
          </p>
          <p className="mt-1 text-sm text-navy/65">
            These are the core capabilities unlocked once your company workspace
            is activated.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {WORKSPACE_CAPABILITIES.map(({ title, description, icon: Icon }) => (
            <article key={title} className={`px-4 py-4 ${panel}`}>
              <span className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md bg-navy text-gold">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="text-sm font-semibold text-navy">{title}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-navy/65">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className={`space-y-3 p-5 sm:p-6 ${panel}`}>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
          Already started onboarding?
        </p>
        <p className="text-sm leading-relaxed text-navy/70">
          If your company already submitted an application, use your Application
          ID and official contact email to check review status, upload requested
          documents, or continue after approval by signing into the company
          workspace.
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
            Sign in to workspace
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}