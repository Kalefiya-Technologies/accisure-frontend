import Link from "next/link";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  ShieldCheck,
  Sparkles,
  Wrench,
} from "lucide-react";
import { PublicLayout } from "@/app/components/layout/PublicLayout";

const TIMELINE_STAGES = [
  {
    phase: "Stage 01",
    duration: "0 – 3 Minutes",
    actor: "Vehicle Owner",
    title: "Guided Digital Accident Intake",
    description:
      "After ensuring roadside safety, open AcciSure to submit your incident timestamp, location, vehicle details, damage photos, and optional police report PDF.",
    deliverables: [
      "Instant Claim ID generated (e.g. CLM-9483)",
      "Evidence checklist confirms nothing is missing",
      "Optional flatbed towing dispatch triggered immediately",
    ],
    icon: Camera,
    accentClass: "bg-primary text-card",
    badgeClass: "bg-primary/12 text-primary",
  },
  {
    phase: "Stage 02",
    duration: "3 – 6 Minutes",
    actor: "AcciSure AI Triage Engine",
    title: "Automated Evidence & Policy Scoring",
    description:
      "AcciSure cross-references your policy coverage tier, scores visual impact severity, and validates uploaded repair quotes against regional labor benchmarks.",
    deliverables: [
      "Real-time AI confidence score attached to claim",
      "Missing signature or blurry photo alerts flagged upfront",
      "Clean low-severity claims fast-tracked for instant approval",
    ],
    icon: Sparkles,
    accentClass: "bg-accent text-card",
    badgeClass: "bg-accent/15 text-navy",
  },
  {
    phase: "Stage 03",
    duration: "1 – 4 Hours SLA",
    actor: "Insurance Staff",
    title: "Specialist Verification & Authorization",
    description:
      "When human review is required—such as multi-vehicle liability or ADAS sensor replacement—an authorized Insurance Staff adjuster reviews the pre-scored packet.",
    deliverables: [
      "Adjuster inspects unified evidence timeline",
      "Clear status updates: In Review, Approved, or Action Required",
      "Direct digital authorization issued to repair partner",
    ],
    icon: ClipboardCheck,
    accentClass: "bg-warning text-navy",
    badgeClass: "bg-warning/20 text-navy",
  },
  {
    phase: "Stage 04",
    duration: "Same Day – Repair Window",
    actor: "Certified Garage Manager",
    title: "Precision Repair Bay Scheduling",
    description:
      "Partner garage managers confirm parts availability, reserve an inspection bay, and update repair milestones directly inside the AcciSure portal.",
    deliverables: [
      "Live milestones: Scheduled, In Progress, Calibrated, Completed",
      "OEM alignment and safety sensor verification",
      "Direct insurer-to-garage invoice settlement",
    ],
    icon: Wrench,
    accentClass: "bg-navy text-card",
    badgeClass: "bg-navy/10 text-navy",
  },
  {
    phase: "Stage 05",
    duration: "Upon Sign-Off",
    actor: "Vehicle Owner & AcciSure",
    title: "Verified Settlement & Vehicle Handover",
    description:
      "Receive instant direct payout or collect your restored vehicle with digital warranty certification and a permanent audit-ready claim record.",
    deliverables: [
      "Same-day ACH payout or verified repair completion",
      "Downloadable digital settlement summary",
      "Lifetime partner workmanship assurance",
    ],
    icon: FileCheck2,
    accentClass: "bg-success text-card",
    badgeClass: "bg-success/12 text-success",
  },
] as const;

export default function HowItWorksPage() {
  return (
    <PublicLayout>
      {/* Header */}
      <section className="border-b border-navy/10 bg-card">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <Clock className="h-3.5 w-3.5" />
              Visual Claim-Process Timeline
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl lg:text-5xl">
              How AcciSure turns complex claims into a transparent timeline.
            </h1>
            <p className="text-base leading-relaxed text-navy/75">
              Every step is tracked in real time across drivers, AI triage,
              insurance specialists, and certified repair partners—so you always
              know what is happening and what comes next.
            </p>
          </div>
        </div>
      </section>

      {/* Vertical Visual Timeline */}
      <section className="mx-auto max-w-5xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="relative space-y-8 before:absolute before:left-6 before:top-4 before:hidden before:h-[calc(100%-2rem)] before:w-0.5 before:bg-navy/12 md:before:block">
          {TIMELINE_STAGES.map((stage) => {
            const Icon = stage.icon;
            return (
              <article
                key={stage.phase}
                className="relative flex flex-col gap-5 md:flex-row md:items-start"
              >
                {/* Timeline Node */}
                <div
                  className={`relative z-10 inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm ${stage.accentClass}`}
                >
                  <Icon className="h-5 w-5" />
                </div>

                {/* Stage Card */}
                <div className="flex-1 rounded-2xl border border-navy/10 bg-card p-6 shadow-2xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">
                        {stage.phase}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${stage.badgeClass}`}
                      >
                        {stage.actor}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-page px-3 py-1 font-mono text-xs font-medium text-navy/75">
                      <Clock className="h-3 w-3 text-primary" />
                      {stage.duration}
                    </span>
                  </div>

                  <h2 className="mt-3 text-lg font-bold text-navy">
                    {stage.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-navy/75">
                    {stage.description}
                  </p>

                  <ul className="mt-4 grid gap-2 border-t border-navy/8 pt-4 sm:grid-cols-3">
                    {stage.deliverables.map((item) => (
                      <li
                        key={item}
                        className="flex items-start gap-2 rounded-xl bg-page p-2.5 text-xs text-navy/80"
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

        {/* Bottom CTA */}
        <div className="mt-12 flex flex-col items-start justify-between gap-4 rounded-3xl bg-navy p-8 text-card sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-success">
              <ShieldCheck className="h-4 w-4" />
              Experience the live AcciSure portal
            </div>
            <h3 className="text-xl font-bold">
              Ready to register or test the claims workflow?
            </h3>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/login"
              className="rounded-xl border border-card/25 bg-card/10 px-4 py-2.5 text-sm font-semibold text-card transition hover:bg-card/20"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-card transition hover:bg-primary/90"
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
