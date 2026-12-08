import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CarFront,
  CheckCircle2,
  FileSearch,
  Truck,
  Wrench,
} from "lucide-react";
import { PublicLayout } from "@/app/components/layout/PublicLayout";

const SERVICES_DETAIL = [
  {
    id: "comprehensive",
    title: "Comprehensive & collision assurance",
    subtitle: "Private and electric vehicles",
    description:
      "Coverage for collisions, weather, vandalism, and uninsured motorist incidents — with clear deductible terms and digital policy cards.",
    features: [
      "OEM parts option for newer vehicles",
      "EV battery and sensor coverage",
      "Digital policy verification",
      "Mobility credit during extended repairs",
    ],
    icon: CarFront,
  },
  {
    id: "evidence-review",
    title: "Evidence-led claim review",
    subtitle: "Faster intake, fewer missing pieces",
    description:
      "Upload scene photos and reports once. Severity and estimate checks help adjusters focus on decisions instead of chasing paperwork.",
    features: [
      "Multi-angle impact review",
      "Estimate and labor-rate checks",
      "Missing-document alerts before submit",
      "Audit trail visible to policyholders",
    ],
    icon: FileSearch,
  },
  {
    id: "garage-network",
    title: "Certified garage network",
    subtitle: "OEM-aligned collision centers",
    description:
      "Approved vehicles route to certified shops equipped for modern ADAS and structural work, with live milestones in your portal.",
    features: [
      "Live repair milestone tracking",
      "Direct insurer-to-garage settlement",
      "Camera and radar recalibration",
      "Partner workmanship warranty",
    ],
    icon: Wrench,
  },
  {
    id: "roadside",
    title: "24/7 roadside & recovery",
    subtitle: "Dispatch with arrival updates",
    description:
      "After an incident or breakdown, request certified recovery with clear arrival updates and a direct sync to your claim packet.",
    features: [
      "Flatbed towing to certified garages",
      "Scene safety checklist",
      "Boost, tire, and lockout support",
      "Linked to your active claim",
    ],
    icon: Truck,
  },
  {
    id: "express-payout",
    title: "Express settlement",
    subtitle: "Eligible minor claims",
    description:
      "Verified low-severity claims can settle directly to your bank account without weeks of manual back-office delay.",
    features: [
      "Same-day ACH when approved",
      "Clear allowance breakdown",
      "Digital settlement receipts",
      "No physical check delays",
    ],
    icon: BadgeCheck,
  },
  {
    id: "fleet-audit",
    title: "Commercial & fleet protection",
    subtitle: "Business vehicles, one portal",
    description:
      "Unified incident reporting, priority bay allocation, and exportable compliance summaries for fleet managers.",
    features: [
      "Multi-vehicle policy admin",
      "Priority turnaround for downtime",
      "Role-based fleet access",
      "Claims and compliance exports",
    ],
    icon: FileSearch,
  },
] as const;

export default function ServicesPage() {
  return (
    <PublicLayout>
      <section className="border-b border-navy/8 bg-card/70">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-end">
            <div className="max-w-3xl space-y-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                Services
              </p>
              <h1 className="font-display text-4xl tracking-tight text-navy sm:text-5xl">
                Motor protection designed for real-world recovery
              </h1>
              <p className="text-base leading-relaxed text-navy/65">
                From roadside recovery to certified repair and settlement —
                every layer stays visible in one place.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/how-it-works"
                className="rounded-lg border border-navy/15 bg-card px-4 py-3 text-sm font-semibold text-navy transition hover:border-navy/30"
              >
                How claims work
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-card transition hover:bg-primary/90"
              >
                Sign in to portal
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="divide-y divide-navy/10 border-y border-navy/10">
          {SERVICES_DETAIL.map((service) => {
            const Icon = service.icon;
            return (
              <article
                key={service.id}
                className="grid gap-6 py-10 lg:grid-cols-12 lg:items-start"
              >
                <div className="flex items-start gap-4 lg:col-span-4">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-navy text-card">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="text-xl font-semibold text-navy">
                      {service.title}
                    </h2>
                    <p className="mt-1 text-sm text-accent">{service.subtitle}</p>
                  </div>
                </div>
                <div className="space-y-5 lg:col-span-8">
                  <p className="text-sm leading-relaxed text-navy/65">
                    {service.description}
                  </p>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {service.features.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2 text-sm text-navy/80"
                      >
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            );
          })}
        </div>

        <div className="mt-16 flex flex-col items-start justify-between gap-6 border-t border-navy/10 pt-10 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <h3 className="font-display text-2xl text-navy">
              Need fleet or custom coverage?
            </h3>
            <p className="text-sm text-navy/65">
              Speak with an AcciSure protection specialist.
            </p>
          </div>
          <Link
            href="/contact"
            className="inline-flex items-center gap-2 rounded-lg bg-navy px-5 py-3 text-sm font-semibold text-card transition hover:bg-navy/90"
          >
            Contact specialists
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
