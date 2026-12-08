import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PublicLayout } from "@/app/components/layout/PublicLayout";
import garageInspectionImg from "@/public/images/garage-inspection.jpg";
import heroVehicleImg from "@/public/images/hero-vehicle.jpg";

const CORE_VALUES = [
  {
    title: "Radical clarity",
    description:
      "Every policy term, triage score, and payout milestone is presented in plain language without hidden conditions.",
  },
  {
    title: "Speed with precision",
    description:
      "Assisted evidence checks accelerate routine approvals while preserving rigorous fraud and safety verification.",
  },
  {
    title: "Driver-first accountability",
    description:
      "When an accident happens, our role is to restore mobility quickly and coordinate certified repairs without friction.",
  },
  {
    title: "Verified quality standards",
    description:
      "Partner workshops undergo recurring OEM tooling and ADAS calibration audits to protect vehicle safety.",
  },
] as const;

const STAKEHOLDERS = [
  {
    role: "Vehicle owners",
    text: "Submit incidents in minutes and follow every status milestone live.",
  },
  {
    role: "Insurance staff",
    text: "Review verified damage packets with full SLA visibility.",
  },
  {
    role: "Partner garages",
    text: "Receive digital authorizations and streamline parts and calibration scheduling.",
  },
] as const;

export default function AboutPage() {
  return (
    <PublicLayout>
      {/* Intro */}
      <section className="mx-auto max-w-7xl px-4 pb-14 pt-16 sm:px-6 lg:px-8 lg:pt-24">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            About AcciSure
          </p>
          <h1 className="mt-4 font-display text-4xl tracking-tight text-navy sm:text-5xl lg:text-6xl">
            Motor accident assurance, rebuilt around trust and speed.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-navy/75">
            AcciSure was founded by automotive engineers, claims specialists,
            and software architects who saw how broken post-accident recovery
            had become. We bring vehicle owners, insurance adjusters, and
            certified repair garages together on a single, transparent
            platform.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative h-[280px] overflow-hidden rounded-lg sm:h-[380px] lg:h-[460px]">
          <Image
            src={heroVehicleImg}
            alt="Vehicle on the road after an incident, awaiting assistance"
            fill
            sizes="(min-width: 1280px) 1216px, 100vw"
            className="object-cover"
            priority
          />
        </div>
      </section>

      {/* Ecosystem */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
              One platform
            </p>
            <h2 className="mt-4 font-display text-4xl tracking-tight text-navy sm:text-5xl">
              Everyone on the road, working from the same page.
            </h2>
            <p className="mt-5 text-base leading-relaxed text-navy/75">
              Traditional insurance workflows rely on fragmented phone calls,
              delayed paper estimates, and opaque approval queues. AcciSure
              replaces that friction with structured digital intake, evidence
              triage, and real-time repair bay visibility.
            </p>

            <dl className="mt-8 divide-y divide-navy/10 border-y border-navy/10">
              {STAKEHOLDERS.map((s) => (
                <div
                  key={s.role}
                  className="grid gap-1 py-4 sm:grid-cols-[10rem_1fr] sm:gap-6"
                >
                  <dt className="text-sm font-semibold text-navy">{s.role}</dt>
                  <dd className="text-sm leading-relaxed text-navy/75">
                    {s.text}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative h-[360px] overflow-hidden rounded-lg lg:col-span-6 lg:h-[480px]">
            <Image
              src={garageInspectionImg}
              alt="AcciSure certified repair and inspection studio"
              fill
              sizes="(min-width: 1024px) 600px, 100vw"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="bg-navy py-20 text-card">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 sm:px-6 md:grid-cols-2 lg:px-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
              Our mission
            </p>
            <p className="mt-4 font-display text-3xl leading-snug tracking-tight sm:text-4xl">
              Remove the uncertainty that follows an accident.
            </p>
            <p className="mt-5 text-sm leading-relaxed text-card/75">
              We deliver immediate digital claims intake, verifiable damage
              assessment, and dependable repair coordination for every driver.
            </p>
          </div>

          <div className="md:border-l md:border-card/15 md:pl-12">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
              Our vision
            </p>
            <p className="mt-4 font-display text-3xl leading-snug tracking-tight sm:text-4xl">
              Motor insurance that feels effortless.
            </p>
            <p className="mt-5 text-sm leading-relaxed text-card/75">
              A mobility landscape where claims settle in hours instead of
              weeks, and safety standards are transparently verified at every
              repair bay.
            </p>
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
              Core principles
            </p>
            <h2 className="mt-4 font-display text-4xl tracking-tight text-navy sm:text-5xl">
              Values that guide every claim decision.
            </h2>
          </div>

          <ol className="divide-y divide-navy/10 border-y border-navy/10 lg:col-span-8">
            {CORE_VALUES.map((val, i) => (
              <li
                key={val.title}
                className="grid gap-2 py-6 sm:grid-cols-[3rem_14rem_1fr] sm:gap-6"
              >
                <span className="font-mono text-xs text-navy/50">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="text-base font-semibold text-navy">
                  {val.title}
                </h3>
                <p className="text-sm leading-relaxed text-navy/70">
                  {val.description}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Closing CTA */}
      <section className="border-t border-navy/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-xl">
            <h2 className="font-display text-3xl tracking-tight text-navy sm:text-4xl">
              Ready for a calmer claims experience?
            </h2>
            <p className="mt-2 text-sm text-navy/70">
              Explore our services or create your customer account today.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/services"
              className="rounded-lg border border-navy/20 px-5 py-2.5 text-sm font-semibold text-navy transition hover:border-primary hover:text-primary"
            >
              Explore services
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-card transition hover:bg-primary/90"
            >
              Sign in to portal
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
