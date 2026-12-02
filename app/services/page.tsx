import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CarFront,
  CheckCircle2,
  FileSearch,
  PhoneCall,
  Shield,
  Sparkles,
  Truck,
  Wrench,
} from "lucide-react";
import { PublicLayout } from "@/app/components/layout/PublicLayout";

const SERVICES_DETAIL = [
  {
    id: "comprehensive",
    title: "Comprehensive & Collision Assurance",
    subtitle: "Complete protection for private and electric vehicles",
    badge: "Most Popular",
    badgeClass: "bg-primary/12 text-primary",
    icon: CarFront,
    description:
      "End-to-end financial and operational coverage for collisions, weather events, vandalism, and uninsured motorist incidents—backed by transparent deductible terms.",
    features: [
      "Full OEM parts replacement option for newer vehicles",
      "High-voltage EV battery & sensor coverage included",
      "Zero-paperwork digital policy verification",
      "Courtesy mobility credit during extended repairs",
    ],
  },
  {
    id: "ai-triage",
    title: "AI Evidence & Damage Triage",
    subtitle: "Instant photo & estimate scoring in under 4 minutes",
    badge: "AI Powered",
    badgeClass: "bg-accent/15 text-navy",
    icon: Sparkles,
    description:
      "Our computer-vision triage engine evaluates uploaded accident photos, cross-checks police reports, and validates repair shop line items before an adjuster even opens the case.",
    features: [
      "Automated multi-angle impact severity scoring",
      "Invoice & regional labor rate anomaly detection",
      "Instant missing-document alerts before submission",
      "Confidence audit trail visible to policyholders",
    ],
  },
  {
    id: "garage-network",
    title: "Certified Garage Repair Network",
    subtitle: "1,200+ OEM-aligned collision & calibration centers",
    badge: "Direct Repair",
    badgeClass: "bg-success/12 text-success",
    icon: Wrench,
    description:
      "Skip the guesswork of finding a trusted body shop. AcciSure routes approved vehicles directly to certified garages equipped for modern ADAS and structural diagnostics.",
    features: [
      "Live repair milestone tracking inside your portal",
      "Direct digital insurer-to-garage settlement",
      "Guaranteed ADAS camera & radar recalibration",
      "Lifetime workmanship warranty across partner bays",
    ],
  },
  {
    id: "roadside",
    title: "24/7 Emergency Roadside & Recovery",
    subtitle: "Rapid dispatch with live GPS recovery tracking",
    badge: "Always On",
    badgeClass: "bg-warning/20 text-navy",
    icon: Truck,
    description:
      "Stranded after an incident or mechanical breakdown? Dispatch certified recovery trucks directly through AcciSure with real-time arrival updates.",
    features: [
      "Flatbed towing to the nearest certified garage",
      "Scene safety guidance & digital incident checklist",
      "Battery boost, tire change, and lockout support",
      "Direct sync with your active claim packet",
    ],
  },
  {
    id: "express-payout",
    title: "Express Direct Settlement",
    subtitle: "Fast digital payouts for eligible minor claims",
    badge: "Fast Track",
    badgeClass: "bg-success/12 text-success",
    icon: BadgeCheck,
    description:
      "Eligible low-severity incidents with verified documentation bypass multi-week manual queues and settle directly to your verified bank account.",
    features: [
      "Same-day ACH disbursement upon final approval",
      "Transparent breakdown of approved repair allowances",
      "Instant digital settlement receipts for tax & fleet logs",
      "Zero physical check delays",
    ],
  },
  {
    id: "fleet-audit",
    title: "Commercial & Fleet Protection",
    subtitle: "Centralized incident tracking for business vehicles",
    badge: "Enterprise",
    badgeClass: "bg-navy/10 text-navy",
    icon: FileSearch,
    description:
      "Keep commercial vans and company fleets moving with unified incident reporting, priority repair bay allocation, and SLA governance.",
    features: [
      "Multi-vehicle policy administration",
      "Priority garage turnaround for commercial downtime",
      "Role-based access for fleet & garage managers",
      "Exportable claims & compliance audit summaries",
    ],
  },
] as const;

export default function ServicesPage() {
  return (
    <PublicLayout>
      {/* Header */}
      <section className="border-b border-navy/10 bg-card">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-3xl space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
                <Shield className="h-3.5 w-3.5" />
                Services &amp; Protection
              </span>
              <h1 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl lg:text-5xl">
                Comprehensive motor insurance services designed for real-world
                recovery.
              </h1>
              <p className="text-base leading-relaxed text-navy/75">
                From instant roadside dispatch to AI-assisted claims triage and
                certified repair management, AcciSure delivers every layer of
                modern vehicle protection.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/how-it-works"
                className="rounded-xl border border-navy/15 bg-page px-4 py-3 text-sm font-semibold text-navy transition hover:border-primary/40"
              >
                How Claims Work
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-card shadow-xs transition hover:bg-primary/90"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Services Grid */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {SERVICES_DETAIL.map((service) => {
            const Icon = service.icon;
            return (
              <article
                key={service.id}
                className="flex flex-col justify-between rounded-2xl border border-navy/10 bg-card p-6 shadow-2xs transition hover:border-primary/35 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${service.badgeClass}`}
                    >
                      {service.badge}
                    </span>
                  </div>
                  <h2 className="mt-4 text-lg font-bold text-navy">
                    {service.title}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-primary">
                    {service.subtitle}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-navy/70">
                    {service.description}
                  </p>
                </div>

                <ul className="mt-5 space-y-2 border-t border-navy/8 pt-4 text-xs text-navy/80">
                  {service.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>

        {/* Bottom Support Banner */}
        <div className="mt-12 flex flex-col items-start justify-between gap-6 rounded-3xl bg-navy p-8 text-card sm:flex-row sm:items-center">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-primary">
              <PhoneCall className="h-4 w-4" />
              Need tailored fleet or custom vehicle coverage?
            </div>
            <h3 className="text-xl font-bold">
              Speak directly with an AcciSure protection specialist.
            </h3>
          </div>
          <Link
            href="/contact"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-card transition hover:bg-primary/90"
          >
            Contact Specialists
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </PublicLayout>
  );
}
