import React, { type ComponentType } from "react";
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  FileText,
  ShieldCheck,
  Users,
  Wrench,
  type LucideProps,
} from "lucide-react";
import { panel } from "@/app/components/ui/styles";

const CAPABILITIES = [
  {
    title: "Policy Administration",
    description: "Manage product creation, policy issuance and renewals.",
    icon: ShieldCheck,
  },
  {
    title: "Claims Management",
    description: "Review, assess, approve and settle claims.",
    icon: ClipboardCheck,
  },
  {
    title: "Repair Coordination",
    description: "Connect surveyors, garages and insurers.",
    icon: Wrench,
  },
] as const;

const WORKFLOW = [
  { label: "Product", icon: FileText },
  { label: "Policy", icon: ShieldCheck },
  { label: "Accident", icon: ClipboardCheck },
  { label: "Assessment", icon: ClipboardCheck },
  { label: "Repair", icon: Wrench },
  { label: "Settlement", icon: Building2 },
] as const;

const PARTICIPANTS = [
  { label: "Insurance Companies", icon: Building2 },
  { label: "Surveyors", icon: ClipboardCheck },
  { label: "Garages", icon: Wrench },
  { label: "Customers & Policyholders", icon: Users },
] as const;

export function LoginEcosystemHero() {
  return (
    <div className="space-y-7">
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-cyan">
          AcciSure Platform
        </p>
        <h2 className="font-display text-3xl leading-tight tracking-tight text-navy sm:text-[2.35rem]">
          Multi-Insurance Digital Platform
        </h2>
        <p className="max-w-xl text-sm leading-relaxed text-navy/75 sm:text-[15px]">
          AcciSure enables insurance companies to manage policies, claims,
          surveyors, garages, branches, settlements and reporting from a single
          digital workspace.
        </p>
      </div>

      <section
        aria-label="AcciSure ecosystem"
        className={`relative overflow-hidden p-5 sm:p-6 ${panel}`}
      >
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(86,200,232,0.12),transparent_55%),linear-gradient(180deg,rgba(250,251,253,0.9),rgba(232,238,244,0.35))]"
          aria-hidden="true"
        />
        <div className="relative space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
                Platform core
              </p>
              <p className="mt-1 font-display text-xl text-navy">AcciSure Platform</p>
            </div>
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-md bg-navy text-gold shadow-sm ring-1 ring-cyan/30">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>

          <ul className="grid gap-2 sm:grid-cols-3">
            {["Policy Administration", "Claims Processing", "Settlement Management"].map(
              (item) => (
                <li
                  key={item}
                  className="rounded-md border border-navy/10 bg-white/90 px-3 py-2.5 text-center text-xs font-semibold text-navy shadow-sm"
                >
                  {item}
                </li>
              )
            )}
          </ul>

          <div className="relative pt-1">
            <div
              className="absolute left-[12%] right-[12%] top-5 hidden h-px bg-navy/15 sm:block"
              aria-hidden="true"
            />
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {PARTICIPANTS.map(({ label, icon: Icon }) => (
                <li
                  key={label}
                  className="relative rounded-md border border-navy/10 bg-white px-3 py-3 text-center shadow-sm"
                >
                  <span className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-md bg-mist text-navy">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="block text-[11px] font-semibold leading-snug text-navy sm:text-xs">
                    {label}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section aria-label="Platform capabilities" className="grid gap-3 sm:grid-cols-3">
        {CAPABILITIES.map((capability) => (
          <CapabilityCard key={capability.title} {...capability} />
        ))}
      </section>

      <section aria-label="Insurance workflow" className={`p-5 sm:p-6 ${panel}`}>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-navy/55">
          End-to-end workflow
        </p>
        <ol className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-3 sm:flex-nowrap sm:justify-between">
          {WORKFLOW.map((step, index) => {
            const Icon = step.icon;
            return (
              <li key={step.label} className="flex items-center gap-1">
                <span className="inline-flex min-w-[4.5rem] flex-col items-center gap-1.5 text-center">
                  <span className="flex h-9 w-9 items-center justify-center rounded-md border border-navy/10 bg-page text-navy">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] font-semibold leading-tight text-navy">
                    {step.label}
                  </span>
                </span>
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
      </section>
    </div>
  );
}

function CapabilityCard({
  title,
  description,
  icon: Icon,
}: {
  title: string;
  description: string;
  icon: ComponentType<LucideProps>;
}) {
  return (
    <article className={`px-4 py-4 ${panel}`}>
      <span className="mb-3 inline-flex h-9 w-9 items-center justify-center rounded-md bg-navy text-gold">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <h3 className="text-sm font-semibold text-navy">{title}</h3>
      <p className="mt-1.5 text-xs leading-relaxed text-navy/65">{description}</p>
    </article>
  );
}
