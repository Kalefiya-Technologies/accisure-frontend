"use client";

import React, { useState, type ComponentType } from "react";
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  FileText,
  GitBranch,
  Layers3,
  ShieldCheck,
  Users,
  Wrench,
  type LucideProps,
} from "lucide-react";
import { panel } from "@/app/components/ui/styles";

const CAPABILITIES = [
  {
    id: "policy",
    title: "Policy Administration",
    summary: "Products, issuance, renewals and portfolio control",
    description:
      "Configure motor and related insurance products, issue and renew policies, manage endorsements, and keep customer and vehicle records aligned across branches.",
    points: [
      "Product and premium-rule configuration",
      "Policy issuance, activation and renewal",
      "Customer and vehicle portfolio visibility",
    ],
    icon: ShieldCheck,
  },
  {
    id: "claims",
    title: "Claims Management",
    summary: "Intake, investigation, approval and settlement",
    description:
      "Capture accidents and claims, assign investigation work, review assessments, approve settlements and keep a complete audit trail for compliance teams.",
    points: [
      "Claim intake and case assignment",
      "Fraud and investigation workflows",
      "Settlement approval with audit history",
    ],
    icon: ClipboardCheck,
  },
  {
    id: "repair",
    title: "Repair Coordination",
    summary: "Surveyors, garages, tenders and repair progress",
    description:
      "Coordinate damage assessment with surveyors, invite partner garages into repair work, track tender responses and monitor repair completion through to settlement readiness.",
    points: [
      "Surveyor assessment hand-off",
      "Garage tendering and selection",
      "Repair progress and completion tracking",
    ],
    icon: Wrench,
  },
] as const;

const WORKFLOW = [
  {
    label: "Product",
    detail: "Define coverages, rules and authorized classes for the company.",
    icon: FileText,
  },
  {
    label: "Policy",
    detail: "Issue and activate policies for customers and vehicles.",
    icon: ShieldCheck,
  },
  {
    label: "Accident",
    detail: "Capture incident reports and open related claim cases.",
    icon: ClipboardCheck,
  },
  {
    label: "Assessment",
    detail: "Surveyors review damage and return structured findings.",
    icon: ClipboardCheck,
  },
  {
    label: "Repair",
    detail: "Garages receive work, quote and complete approved repairs.",
    icon: Wrench,
  },
  {
    label: "Settlement",
    detail: "Approvers finalize payments and close the operational cycle.",
    icon: Building2,
  },
] as const;

const PARTICIPANTS = [
  {
    id: "insurers",
    label: "Insurance Companies",
    role: "Tenant workspace owners",
    blurb:
      "Each approved insurer operates in an isolated AcciSure workspace with its own staff, branches, products, claims and settlement controls.",
    points: [
      "Dedicated company workspace and branding boundary",
      "Staff invitations with role-based permissions",
      "Branch, product and operational module control",
    ],
    icon: Building2,
  },
  {
    id: "surveyors",
    label: "Surveyors",
    role: "Independent assessment partners",
    blurb:
      "Surveyors receive assessment assignments, document findings and feed evidence back into the insurer claim lifecycle without entering another company's private data.",
    points: [
      "Assignment-based access to claim assessment work",
      "Structured damage and evidence capture",
      "Handoff into insurer approval decisions",
    ],
    icon: ClipboardCheck,
  },
  {
    id: "garages",
    label: "Garages",
    role: "Repair and tender partners",
    blurb:
      "Partner garages participate in repair tenders, accept approved jobs and update repair progress so insurers can settle with confidence.",
    points: [
      "Tender participation and quotation",
      "Approved repair job execution",
      "Progress updates visible to insurer staff",
    ],
    icon: Wrench,
  },
  {
    id: "customers",
    label: "Customers",
    role: "Policyholders and claimants",
    blurb:
      "Customers interact through policy and claim journeys while insurers retain operational ownership of underwriting, investigation and settlement decisions.",
    points: [
      "Policy and vehicle relationship context",
      "Accident and claim initiation paths",
      "Status visibility without admin-level access",
    ],
    icon: Users,
  },
] as const;

const PLATFORM_PILLARS = [
  {
    title: "Multi-company tenancy",
    description:
      "AcciSure is the platform. Insurance companies are customers of the platform, each with a separated operational workspace.",
    icon: Layers3,
  },
  {
    title: "Role-governed operations",
    description:
      "Company administrators assign staff roles across underwriting, claims, finance, repair and management without sharing platform-admin powers.",
    icon: Users,
  },
  {
    title: "Branch-aware control",
    description:
      "Support head-office and branch operations so work can be organized by location while remaining inside one company workspace.",
    icon: GitBranch,
  },
] as const;

export function LoginEcosystemHero() {
  const [activeParticipant, setActiveParticipant] =
    useState<(typeof PARTICIPANTS)[number]["id"]>("insurers");
  const [activeCapability, setActiveCapability] =
    useState<(typeof CAPABILITIES)[number]["id"]>("policy");
  const [activeWorkflow, setActiveWorkflow] = useState(0);

  const participant =
    PARTICIPANTS.find((item) => item.id === activeParticipant) ?? PARTICIPANTS[0];
  const capability =
    CAPABILITIES.find((item) => item.id === activeCapability) ?? CAPABILITIES[0];
  const workflowStep = WORKFLOW[activeWorkflow] ?? WORKFLOW[0];

  return (
    <div className="space-y-7 animate-fade-up">
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">
          AcciSure Platform
        </p>
        <h2 className="font-display text-3xl leading-tight tracking-tight text-navy sm:text-[2.35rem]">
          Multi-Insurance Digital Platform
        </h2>
        <p className="max-w-xl text-sm leading-relaxed text-navy/75 sm:text-[15px]">
          AcciSure connects insurance companies, customers, surveyors and repair
          centers through one secure ecosystem. Each insurer receives a dedicated
          workspace for policy administration, claims processing, garage
          coordination, settlement management, branch operations and reporting —
          without mixing data across companies.
        </p>
        <p className="max-w-xl text-sm leading-relaxed text-navy/65">
          Sign in when your company already has an approved workspace. If your
          company is still joining AcciSure, start registration and complete
          onboarding review first.
        </p>
      </div>

      <section aria-label="Platform architecture" className="grid gap-3 sm:grid-cols-3">
        {PLATFORM_PILLARS.map(({ title, description, icon: Icon }) => (
          <article key={title} className={`px-4 py-4 ${panel}`}>
            <span className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md bg-navy text-gold">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <h3 className="text-sm font-semibold text-navy">{title}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-navy/65">{description}</p>
          </article>
        ))}
      </section>

      <section
        aria-label="AcciSure ecosystem"
        className={`relative overflow-hidden p-5 sm:p-6 ${panel}`}
      >
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(86,200,232,0.16),transparent_52%),linear-gradient(165deg,rgba(250,251,253,0.98),rgba(232,238,244,0.55))]"
          aria-hidden="true"
        />
        <div className="relative space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
                Interactive ecosystem
              </p>
              <p className="mt-1 font-display text-xl text-navy">
                One platform. Many connected participants.
              </p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-navy/60">
                Select a network role to understand how insurers, surveyors,
                garages and customers collaborate through AcciSure.
              </p>
            </div>
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-navy text-gold shadow-sm ring-1 ring-cyan/30">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>

          <EcosystemMap
            activeId={activeParticipant}
            onSelect={setActiveParticipant}
          />

          <div className="rounded-md border border-navy/10 bg-white/95 px-4 py-4 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/50">
              {participant.role}
            </p>
            <p className="mt-1 text-sm font-semibold text-navy">{participant.label}</p>
            <p className="mt-1.5 text-sm leading-relaxed text-navy/70">{participant.blurb}</p>
            <ul className="mt-3 space-y-1.5">
              {participant.points.map((point) => (
                <li key={point} className="flex gap-2 text-xs leading-relaxed text-navy/70">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section aria-label="Platform capabilities" className="space-y-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
            Operational capabilities
          </p>
          <p className="mt-1 text-sm text-navy/65">
            Explore what an insurer workspace can run after approval.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {CAPABILITIES.map((item) => {
            const Icon = item.icon;
            const selected = item.id === activeCapability;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveCapability(item.id)}
                aria-pressed={selected}
                className={`px-4 py-4 text-left transition ${panel} ${
                  selected
                    ? "border-cyan/45 ring-1 ring-cyan/30 shadow-sm"
                    : "hover:border-navy/25"
                }`}
              >
                <span
                  className={`mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md ${
                    selected ? "bg-navy text-gold" : "bg-mist text-navy"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <h3 className="text-sm font-semibold text-navy">{item.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-navy/60">{item.summary}</p>
              </button>
            );
          })}
        </div>
        <div className={`px-4 py-4 ${panel}`}>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/50">
            Capability deep dive
          </p>
          <p className="mt-1 text-sm font-semibold text-navy">{capability.title}</p>
          <p className="mt-1.5 text-sm leading-relaxed text-navy/70">{capability.description}</p>
          <ul className="mt-3 grid gap-1.5 sm:grid-cols-3">
            {capability.points.map((point) => (
              <li
                key={point}
                className="rounded-md border border-navy/10 bg-page px-3 py-2 text-xs font-medium leading-relaxed text-navy/75"
              >
                {point}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-label="Insurance workflow" className={`p-5 sm:p-6 ${panel}`}>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
          End-to-end insurance workflow
        </p>
        <p className="mt-1 text-sm text-navy/65">
          Click each stage to see how work moves from product setup through
          settlement inside an insurer workspace.
        </p>
        <ol className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-3 sm:flex-nowrap sm:justify-between">
          {WORKFLOW.map((step, index) => {
            const Icon = step.icon;
            const selected = index === activeWorkflow;
            return (
              <li key={step.label} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setActiveWorkflow(index)}
                  aria-pressed={selected}
                  className="inline-flex min-w-[4.5rem] flex-col items-center gap-1.5 text-center"
                >
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-md border transition ${
                      selected
                        ? "border-cyan/50 bg-navy text-gold"
                        : "border-navy/10 bg-page text-navy hover:border-cyan/40 hover:bg-white"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-semibold leading-tight text-navy">
                    {step.label}
                  </span>
                </button>
                {index < WORKFLOW.length - 1 ? (
                  <ArrowRight
                    className="mx-0.5 hidden h-3.5 w-3.5 shrink-0 text-navy/35 sm:block"
                    aria-hidden="true"
                  />
                ) : null}
              </li>
            );
          })}
        </ol>
        <div className="mt-4 rounded-md border border-navy/10 bg-page px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-navy/50">
            Stage detail
          </p>
          <p className="mt-1 text-sm font-semibold text-navy">{workflowStep.label}</p>
          <p className="mt-1 text-sm leading-relaxed text-navy/70">{workflowStep.detail}</p>
        </div>
      </section>
    </div>
  );
}

function EcosystemMap({
  activeId,
  onSelect,
}: {
  activeId: (typeof PARTICIPANTS)[number]["id"];
  onSelect: (id: (typeof PARTICIPANTS)[number]["id"]) => void;
}) {
  return (
    <div className="relative mx-auto max-w-lg px-1 py-2">
      <svg
        viewBox="0 0 360 220"
        className="h-auto w-full"
        role="img"
        aria-label="AcciSure connecting insurance companies, surveyors, garages and customers"
      >
        <defs>
          <linearGradient id="accisure-hub" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#00385c" />
            <stop offset="100%" stopColor="#041322" />
          </linearGradient>
        </defs>
        <line x1="180" y1="108" x2="70" y2="48" stroke="#00385c" strokeOpacity="0.22" strokeWidth="1.5" />
        <line x1="180" y1="108" x2="290" y2="48" stroke="#00385c" strokeOpacity="0.22" strokeWidth="1.5" />
        <line x1="180" y1="108" x2="70" y2="176" stroke="#00385c" strokeOpacity="0.22" strokeWidth="1.5" />
        <line x1="180" y1="108" x2="290" y2="176" stroke="#00385c" strokeOpacity="0.22" strokeWidth="1.5" />
        <circle cx="180" cy="108" r="34" fill="url(#accisure-hub)" />
        <circle cx="180" cy="108" r="34" fill="none" stroke="#56c8e8" strokeOpacity="0.45" strokeWidth="2" />
        <text x="180" y="104" textAnchor="middle" fill="#e8b954" fontSize="11" fontWeight="700">
          AcciSure
        </text>
        <text x="180" y="118" textAnchor="middle" fill="#ffffff" fontSize="9" opacity="0.85">
          Platform
        </text>
      </svg>

      <NodeButton
        className="absolute left-0 top-2 w-[38%] sm:w-[34%]"
        active={activeId === "insurers"}
        onClick={() => onSelect("insurers")}
        icon={Building2}
        label="Insurance Companies"
      />
      <NodeButton
        className="absolute right-0 top-2 w-[38%] sm:w-[34%]"
        active={activeId === "surveyors"}
        onClick={() => onSelect("surveyors")}
        icon={ClipboardCheck}
        label="Surveyors"
      />
      <NodeButton
        className="absolute bottom-2 left-0 w-[38%] sm:w-[34%]"
        active={activeId === "garages"}
        onClick={() => onSelect("garages")}
        icon={Wrench}
        label="Garages"
      />
      <NodeButton
        className="absolute bottom-2 right-0 w-[38%] sm:w-[34%]"
        active={activeId === "customers"}
        onClick={() => onSelect("customers")}
        icon={Users}
        label="Customers"
      />
    </div>
  );
}

function NodeButton({
  className,
  active,
  onClick,
  icon: Icon,
  label,
}: {
  className?: string;
  active: boolean;
  onClick: () => void;
  icon: ComponentType<LucideProps>;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`${className} rounded-md border px-2.5 py-2.5 text-left shadow-sm transition ${
        active
          ? "border-cyan/50 bg-white ring-1 ring-cyan/30"
          : "border-navy/10 bg-white/90 hover:border-navy/25 hover:bg-white"
      }`}
    >
      <span className="flex items-center gap-2">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
            active ? "bg-navy text-gold" : "bg-mist text-navy"
          }`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="text-[11px] font-semibold leading-snug text-navy sm:text-xs">
          {label}
        </span>
      </span>
    </button>
  );
}