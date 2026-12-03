import Link from "next/link";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  FileSearch,
  Wrench,
} from "lucide-react";
import { PublicLayout } from "@/app/components/layout/PublicLayout";

const TIMELINE_STAGES = [
  {
    phase: "01",
    duration: "0 – 3 min",
    actor: "Vehicle owner",
    title: "Guided digital intake",
    description:
      "After roadside safety, submit time, location, vehicle details, damage photos, and optional police documentation.",
    deliverables: [
      "Claim ID created immediately",
      "Evidence checklist confirms completeness",
      "Optional towing dispatch if needed",
    ],
    icon: Camera,
  },
  {
    phase: "02",
    duration: "Minutes",
    actor: "Coverage review",
    title: "Evidence & policy checks",
    description:
      "Coverage tiers, document completeness, and estimate reasonableness are checked so issues surface early.",
    deliverables: [
      "Clear readiness indicators on the claim",
      "Missing photo or signature alerts",
      "Low-severity paths moved forward faster",
    ],
    icon: FileSearch,
  },
  {
    phase: "03",
    duration: "1 – 4 hr SLA",
    actor: "Insurance staff",
    title: "Specialist verification",
    description:
      "When human review is required — multi-vehicle liability or complex repairs — an adjuster works from a complete packet.",
    deliverables: [
      "Unified evidence timeline",
      "Statuses: In Review, Approved, or Action Required",
      "Digital authorization to repair partners",
    ],
    icon: ClipboardCheck,
  },
  {
    phase: "04",
    duration: "Repair window",
    actor: "Certified garage",
    title: "Bay scheduling & progress",
    description:
      "Partner garages confirm parts, reserve a bay, and update milestones directly in the portal.",
    deliverables: [
      "Scheduled → In Progress → Completed",
      "Calibration and safety verification",
      "Direct insurer-to-garage settlement",
    ],
    icon: Wrench,
  },
  {
    phase: "05",
    duration: "Sign-off",
    actor: "Owner & AcciSure",
    title: "Settlement & handover",
    description:
      "Receive payout or collect your vehicle with digital documentation and a durable claim record.",
    deliverables: [
      "ACH payout or verified repair completion",
      "Downloadable settlement summary",
      "Partner workmanship assurance",
    ],
    icon: FileCheck2,
  },
] as const;

export default function HowItWorksPage() {
  return (
    <PublicLayout>
      <section className="border-b border-navy/8 bg-card/70">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
              How it works
            </p>
            <h1 className="font-display text-4xl tracking-tight text-navy sm:text-5xl">
              A transparent timeline from accident to resolution
            </h1>
            <p className="text-base leading-relaxed text-navy/65">
              Every step stays visible across drivers, specialists, and certified
              repair partners — so you always know what happens next.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="relative space-y-0 before:absolute before:left-5 before:top-3 before:hidden before:h-[calc(100%-1.5rem)] before:w-px before:bg-navy/12 md:before:block">
          {TIMELINE_STAGES.map((stage) => {
            const Icon = stage.icon;
            return (
              <article
                key={stage.phase}
                className="relative grid gap-5 border-b border-navy/8 py-10 md:grid-cols-[auto_1fr] md:gap-8"
              >
                <div className="relative z-10 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-navy text-card">
                  <Icon className="h-4 w-4" />
                </div>
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <span className="font-mono font-medium tracking-wider text-navy/45">
                      {stage.phase}
                    </span>
                    <span className="text-navy/55">{stage.actor}</span>
                    <span className="font-mono text-navy/45">{stage.duration}</span>
                  </div>
                  <h2 className="text-xl font-semibold text-navy">{stage.title}</h2>
                  <p className="text-sm leading-relaxed text-navy/65">
                    {stage.description}
                  </p>
                  <ul className="grid gap-2 sm:grid-cols-3">
                    {stage.deliverables.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 text-xs leading-relaxed text-navy/75"
                      >
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-14 flex flex-col items-start justify-between gap-6 border-t border-navy/10 pt-10 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <h3 className="font-display text-2xl text-navy">
              Ready to register or open the portal?
            </h3>
            <p className="text-sm text-navy/65">
              Create an account or sign in to manage claims and repairs.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/login"
              className="rounded-lg border border-navy/15 bg-card px-4 py-2.5 text-sm font-semibold text-navy transition hover:border-navy/30"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-card transition hover:bg-primary/90"
            >
              Get Started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
