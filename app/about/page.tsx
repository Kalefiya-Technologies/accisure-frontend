import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Eye,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { PublicLayout } from "@/app/components/layout/PublicLayout";
import garageInspectionImg from "@/public/images/garage-inspection.jpg";

const CORE_VALUES = [
  {
    title: "Radical Clarity",
    description:
      "Every policy term, triage score, and payout milestone is presented in plain language without hidden conditions.",
    icon: Eye,
    badge: "Transparency",
  },
  {
    title: "Speed With Precision",
    description:
      "AI-assisted evidence checks accelerate routine approvals while preserving rigorous fraud and safety verification.",
    icon: Sparkles,
    badge: "Innovation",
  },
  {
    title: "Driver-First Accountability",
    description:
      "When an accident happens, our role is to restore mobility quickly and coordinate certified repairs without friction.",
    icon: HeartHandshake,
    badge: "Empathy",
  },
  {
    title: "Verified Quality Standards",
    description:
      "Partner workshops undergo recurring OEM tooling and ADAS calibration audits to protect vehicle safety.",
    icon: Award,
    badge: "Excellence",
  },
] as const;

export default function AboutPage() {
  return (
    <PublicLayout>
      {/* Hero Banner */}
      <section className="border-b border-navy/10 bg-card">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <ShieldCheck className="h-3.5 w-3.5" />
              About AcciSure
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-navy sm:text-4xl lg:text-5xl">
              Rebuilding motor accident assurance around trust and speed.
            </h1>
            <p className="text-base leading-relaxed text-navy/75">
              AcciSure was founded by automotive engineers, claims specialists,
              and software architects who saw how broken post-accident recovery
              had become. We unite vehicle owners, insurance adjusters, and
              certified repair garages inside a single transparent platform.
            </p>
          </div>
        </div>
      </section>

      {/* Company Introduction + Visual */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-5 lg:col-span-6">
            <h2 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
              One connected ecosystem for every stakeholder on the road
            </h2>
            <p className="text-sm leading-relaxed text-navy/75">
              Traditional insurance workflows rely on fragmented phone calls,
              delayed paper estimates, and opaque approval queues. AcciSure
              replaces friction with structured digital intake, automated
              evidence triage, and real-time repair bay visibility.
            </p>
            <ul className="space-y-3 text-sm text-navy/85">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <span>
                  <strong>Vehicle Owners</strong> submit incidents in minutes
                  and follow every status milestone live.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <span>
                  <strong>Insurance Staff</strong> inspect AI-verified damage
                  packets with full SLA visibility.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                <span>
                  <strong>Partner Garages</strong> receive digital authorizations
                  and streamline parts &amp; calibration scheduling.
                </span>
              </li>
            </ul>
          </div>

          <div className="overflow-hidden rounded-3xl border border-navy/10 bg-card shadow-md lg:col-span-6">
            <Image
              src={garageInspectionImg}
              alt="AcciSure certified repair and inspection studio"
              className="h-[340px] w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="bg-navy py-14 text-card">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 sm:px-6 md:grid-cols-2 lg:px-8">
          <div className="rounded-3xl border border-card/12 bg-card/6 p-8">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary/20 text-primary">
              <Compass className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-xl font-bold">Our Mission</h2>
            <p className="mt-2.5 text-sm leading-relaxed text-card/75">
              To eliminate post-accident uncertainty by delivering instant
              digital claims intake, verifiable AI damage assessment, and
              guaranteed repair coordination for every driver.
            </p>
          </div>

          <div className="rounded-3xl border border-card/12 bg-card/6 p-8">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-accent/20 text-accent">
              <Eye className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-xl font-bold">Our Vision</h2>
            <p className="mt-2.5 text-sm leading-relaxed text-card/75">
              A mobility landscape where motor insurance feels effortless,
              claims settle in hours instead of weeks, and safety standards are
              transparently verified at every repair bay.
            </p>
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-primary">
            Core Principles
          </span>
          <h2 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
            Values that guide every claim decision
          </h2>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {CORE_VALUES.map((val) => {
            const Icon = val.icon;
            return (
              <article
                key={val.title}
                className="rounded-2xl border border-navy/10 bg-card p-6 shadow-2xs"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="rounded-full bg-page px-2.5 py-0.5 text-[11px] font-semibold text-navy/70">
                    {val.badge}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold text-navy">
                  {val.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-navy/70">
                  {val.description}
                </p>
              </article>
            );
          })}
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-navy/10 bg-card p-6">
          <div>
            <h3 className="text-base font-bold text-navy">
              Ready to experience modern motor assurance?
            </h3>
            <p className="text-xs text-navy/70">
              Explore our services or create your customer account today.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/services"
              className="rounded-xl border border-navy/15 bg-page px-4 py-2.5 text-xs font-semibold text-navy transition hover:border-primary/40"
            >
              Explore Services
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-card transition hover:bg-primary/90"
            >
              Get Started
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
