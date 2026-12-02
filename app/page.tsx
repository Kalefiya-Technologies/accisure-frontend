import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Camera,
  CarFront,
  CheckCircle2,
  Clock,
  FileCheck2,
  Lock,
  PhoneCall,
  Shield,
  ShieldCheck,
  Sparkles,
  Timer,
  Wrench,
} from "lucide-react";
import { PublicLayout } from "@/app/components/layout/PublicLayout";
import heroVehicleImg from "@/public/images/hero-vehicle.jpg";
import garageInspectionImg from "@/public/images/garage-inspection.jpg";

const TRUST_HIGHLIGHTS = [
  {
    value: "3.4 min",
    label: "Average AI evidence pre-assessment",
    icon: Sparkles,
    tone: "text-accent bg-accent/12",
  },
  {
    value: "94.2%",
    label: "Claims cleared within target SLA",
    icon: CheckCircle2,
    tone: "text-success bg-success/12",
  },
  {
    value: "1,200+",
    label: "Certified partner repair garages",
    icon: Wrench,
    tone: "text-primary bg-primary/12",
  },
  {
    value: "24/7",
    label: "Live roadside & incident support",
    icon: PhoneCall,
    tone: "text-navy bg-navy/8",
  },
] as const;

const INSURANCE_SERVICES = [
  {
    title: "Comprehensive Motor Protection",
    category: "Core Coverage",
    badgeClass: "bg-primary/12 text-primary",
    description:
      "Full-spectrum protection covering collision impact, weather damage, theft, and third-party liability with zero hidden deductibles.",
    bullets: [
      "Zero-paperwork digital policy cards",
      "Instant roadside assistance dispatch",
    ],
    icon: CarFront,
  },
  {
    title: "AI-Assisted Damage Triage",
    category: "Smart Intelligence",
    badgeClass: "bg-accent/15 text-navy",
    description:
      "Upload scene photos and police reports once. Our vision triage scores impact severity and verifies repair quotes in minutes.",
    bullets: [
      "Automated invoice & estimate matching",
      "Transparent confidence scoring",
    ],
    icon: Sparkles,
  },
  {
    title: "Certified Garage Network",
    category: "Direct Repair",
    badgeClass: "bg-success/12 text-success",
    description:
      "Direct scheduling with vetted OEM-certified body shops and ADAS calibration centers with guaranteed workmanship.",
    bullets: [
      "Live bay progress & milestone tracking",
      "Direct insurer-to-garage settlement",
    ],
    icon: Wrench,
  },
  {
    title: "Rapid Direct Payouts",
    category: "Instant Settlement",
    badgeClass: "bg-warning/18 text-navy",
    description:
      "Approved claims move immediately to disbursement without waiting weeks for manual back-office mail checks.",
    bullets: [
      "Same-day ACH settlement option",
      "Real-time payout audit trail",
    ],
    icon: BadgeCheck,
  },
] as const;

const CLAIM_STEPS = [
  {
    step: "01",
    title: "Report in Under 3 Minutes",
    description:
      "Log in securely, enter incident details, and upload photos or police documentation from any device.",
    icon: Camera,
  },
  {
    step: "02",
    title: "Automated AI & Policy Triage",
    description:
      "AcciSure validates coverage tiers, checks document completeness, and calculates an initial repair estimate.",
    icon: Sparkles,
  },
  {
    step: "03",
    title: "Adjuster & Garage Coordination",
    description:
      "Insurance specialists confirm approval while partner garages reserve parts and schedule your repair bay.",
    icon: Wrench,
  },
  {
    step: "04",
    title: "Verified Settlement & Handover",
    description:
      "Receive instant payout or drive out with certified repair assurance and full digital documentation.",
    icon: FileCheck2,
  },
] as const;

const CUSTOMER_BENEFITS = [
  {
    title: "Complete Status Transparency",
    description:
      "No black-box waiting. Every claim displays exact review stages, SLA timers, and assigned actions.",
    icon: Timer,
  },
  {
    title: "Role-Verified Security",
    description:
      "Strict access controls ensure vehicle owners, claims adjusters, and garages only see authorized records.",
    icon: Lock,
  },
  {
    title: "Guaranteed Repair Quality",
    description:
      "Every partner workshop adheres to manufacturer calibration standards and multi-point safety sign-off.",
    icon: ShieldCheck,
  },
] as const;

export default function HomePage() {
  return (
    <PublicLayout>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-navy/10 bg-card">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-20">
          {/* Left Hero Copy */}
          <div className="space-y-6 lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/8 px-3.5 py-1.5 text-xs font-semibold text-primary">
              <Shield className="h-3.5 w-3.5" />
              <span>Next-Generation Motor Accident Assurance</span>
            </div>

            <h1 className="text-4xl font-bold tracking-tight text-navy sm:text-5xl lg:text-[3.25rem] lg:leading-[1.08]">
              Modern motor protection built for{" "}
              <span className="text-primary">instant clarity</span> after an
              accident.
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-navy/75 sm:text-lg">
              AcciSure combines intelligent damage triage, certified repair
              garages, and real-time claims tracking so drivers move from
              roadside incident to verified resolution without friction.
            </p>

            {/* Primary Actions: Get Started, Explore Services, Sign In */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-semibold text-card shadow-sm transition hover:bg-primary/90"
              >
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/services"
                className="inline-flex items-center gap-2 rounded-xl border border-navy/15 bg-card px-5 py-3.5 text-sm font-semibold text-navy transition hover:border-primary/45 hover:bg-page"
              >
                Explore Services
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl px-4 py-3.5 text-sm font-semibold text-primary transition hover:bg-primary/8"
              >
                Sign In
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-navy/65">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-success" />
                No hidden policy fees
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-success" />
                Instant digital claims intake
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-success" />
                OEM-certified repair network
              </span>
            </div>
          </div>

          {/* Right Hero Vehicle Imagery */}
          <div className="relative lg:col-span-6">
            <div className="relative overflow-hidden rounded-3xl border border-navy/10 bg-navy shadow-xl">
              <Image
                src={heroVehicleImg}
                alt="Modern electric crossover protected by AcciSure motor insurance technology"
                priority
                className="h-[340px] w-full object-cover sm:h-[430px] lg:h-[460px]"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy/85 via-navy/15 to-transparent" />

              {/* Floating Real-Time Assurance Card */}
              <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-card/20 bg-navy/88 p-4 text-card backdrop-blur-md sm:inset-x-6 sm:bottom-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-success/20 text-success">
                      <ShieldCheck className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-xs font-medium text-card/70">
                        Active Protection Telemetry
                      </p>
                      <p className="text-sm font-semibold text-card">
                        Instant AI Triage &amp; Direct Garage Dispatch
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-success/20 px-3 py-1 text-xs font-semibold text-success">
                    <span className="h-2 w-2 rounded-full bg-success" />
                    99.4% SLA Met
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust & Service Highlights */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST_HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="flex items-start gap-4 rounded-2xl border border-navy/10 bg-card p-5 shadow-2xs"
              >
                <span
                  className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${item.tone}`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-2xl font-bold tracking-tight text-navy">
                    {item.value}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-navy/65">
                    {item.label}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Insurance Services in Modern Cards */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">
              Motor Protection Suite
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
              Insurance services built for modern drivers
            </h2>
            <p className="max-w-2xl text-sm text-navy/70">
              Every service is designed to eliminate uncertainty—combining
              transparent coverage rules with rapid digital execution.
            </p>
          </div>
          <Link
            href="/services"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition hover:underline"
          >
            View all services
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {INSURANCE_SERVICES.map((service) => {
            const Icon = service.icon;
            return (
              <article
                key={service.title}
                className="group flex flex-col justify-between rounded-2xl border border-navy/10 bg-card p-6 shadow-2xs transition hover:border-primary/35 hover:shadow-md"
              >
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <span
                      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${service.badgeClass}`}
                    >
                      {service.category}
                    </span>
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-page text-primary transition group-hover:bg-primary group-hover:text-card">
                      <Icon className="h-5 w-5" />
                    </span>
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-navy">
                    {service.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-navy/70">
                    {service.description}
                  </p>
                </div>

                <ul className="mt-5 space-y-2 border-t border-navy/8 pt-4 text-xs font-medium text-navy/80">
                  {service.bullets.map((bullet) => (
                    <li key={bullet} className="flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      {/* Step-by-Step Claim Process */}
      <section className="my-10 bg-navy py-16 text-card">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Claim Workflow
              </span>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                From accident scene to resolution in four clear steps
              </h2>
              <p className="max-w-2xl text-sm text-card/70">
                Policyholders, adjusters, and certified garages stay synchronized
                at every milestone.
              </p>
            </div>
            <Link
              href="/how-it-works"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              See full timeline
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {CLAIM_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-card/12 bg-card/6 p-5 backdrop-blur-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-primary">
                      STEP {item.step}
                    </span>
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary/20 text-primary">
                      <Icon className="h-4 w-4" />
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-card">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-card/70">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Customer Benefits + Precision Garage Showcase */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="relative overflow-hidden rounded-3xl border border-navy/10 bg-card shadow-md lg:col-span-6">
            <Image
              src={garageInspectionImg}
              alt="Certified AcciSure partner inspection studio"
              className="h-[320px] w-full object-cover sm:h-[390px]"
            />
            <div className="border-t border-navy/10 bg-card px-5 py-4">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-navy">
                  Certified Partner Diagnostics &amp; ADAS Calibration
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-success">
                  <Clock className="h-3.5 w-3.5" />
                  Same-Day Bay Booking
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-6 lg:col-span-6">
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Why Drivers Choose AcciSure
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
                Built on accountability, precision, and human-first care
              </h2>
              <p className="text-sm leading-relaxed text-navy/70">
                Traditional claims force drivers to chase updates across phone
                trees. AcciSure gives you verified visibility and fast outcomes.
              </p>
            </div>

            <div className="space-y-4">
              {CUSTOMER_BENEFITS.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <div
                    key={benefit.title}
                    className="flex items-start gap-4 rounded-2xl border border-navy/10 bg-card p-4 shadow-2xs"
                  >
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <div>
                      <h3 className="text-sm font-bold text-navy">
                        {benefit.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-navy/70">
                        {benefit.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Final Call-To-Action */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-navy px-6 py-12 text-card shadow-lg sm:px-12 sm:py-14">
          <div className="relative z-10 flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/20 px-3 py-1 text-xs font-semibold text-primary">
                <ShieldCheck className="h-3.5 w-3.5" />
                Ready in Minutes
              </span>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Protect every journey with AcciSure Motor Assurance.
              </h2>
              <p className="text-sm leading-relaxed text-card/75">
                Create your verified customer account in under two minutes or
                sign in to manage policies, file claims, and monitor repairs.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-semibold text-card shadow-sm transition hover:bg-primary/90"
              >
                Create Customer Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-xl border border-card/25 bg-card/10 px-5 py-3.5 text-sm font-semibold text-card transition hover:bg-card/20"
              >
                Talk to Specialists
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
