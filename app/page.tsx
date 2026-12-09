import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Camera, FileCheck2, Lock, ShieldCheck, Timer, Wrench } from "lucide-react";
import { PublicLayout } from "@/app/components/layout/PublicLayout";
import heroVehicleImg from "@/public/images/hero-vehicle.jpg";
import garageInspectionImg from "@/public/images/garage-inspection.jpg";

const CLAIM_STEPS = [
  {
    step: "01",
    title: "Report the incident",
    description:
      "The policyholder reports the incident to their insurance company on the platform.",
    icon: Camera,
  },
  {
    step: "02",
    title: "Coverage review",
    description:
      "The insurance company checks its own policy and documents in its workspace.",
    icon: FileCheck2,
  },
  {
    step: "03",
    title: "Repair coordination",
    description:
      "The company coordinates repair with the garages it uses.",
    icon: Wrench,
  },
  {
    step: "04",
    title: "Settlement & handover",
    description:
      "The company settles the claim for its own customer.",
    icon: ShieldCheck,
  },
] as const;

const SERVICE_BANDS = [
  {
    title: "Company policies",
    description:
      "Each insurance company manages its own policies in its workspace.",
    href: "/services",
  },
  {
    title: "Company claims",
    description:
      "Claim review, evidence, and decisions stay inside that company's workspace.",
    href: "/services",
  },
  {
    title: "Company repairs",
    description:
      "The company coordinates its own repairs and settlements. AcciSure does not decide the claim.",
    href: "/services",
  },
] as const;

const BENEFITS = [
  {
    title: "Status you can trust",
    description:
      "Inside a company workspace, each claim shows its stage and the person responsible.",
    icon: Timer,
  },
  {
    title: "Role-verified access",
    description:
      "A company sees its own records. It does not see another company's business.",
    icon: Lock,
  },
  {
    title: "Repair quality standards",
    description:
      "Partner workshops follow manufacturer calibration and multi-point safety sign-off.",
    icon: ShieldCheck,
  },
] as const;

export default function HomePage() {
  return (
    <PublicLayout>
      {/* Hero — one composition, full-bleed */}
      <section className="relative isolate min-h-[88vh] overflow-hidden bg-navy text-card">
        <Image
          src={heroVehicleImg}
          alt="Vehicle on the AcciSure platform"
          priority
          className="animate-hero-media absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-navy/92 via-navy/75 to-navy/35" />
        <div className="absolute inset-0 bg-gradient-to-t from-navy/70 via-transparent to-navy/30" />

        <div className="relative mx-auto flex min-h-[88vh] max-w-7xl flex-col justify-end px-4 pb-16 pt-28 sm:px-6 lg:justify-center lg:px-8 lg:pb-24 lg:pt-20">
          <div className="animate-fade-up max-w-2xl space-y-6">
            <p className="font-display text-5xl leading-[0.95] tracking-tight text-card sm:text-6xl lg:text-7xl">
              AcciSure
            </p>
            <h1 className="max-w-xl text-2xl font-semibold leading-snug text-card/95 sm:text-3xl">
              AcciSure manages insurance companies.
            </h1>
            <p className="max-w-lg text-base leading-relaxed text-card/70">
              Insurance companies are AcciSure&apos;s customers. Each company
              manages its own policyholders, claims, repairs, and payments in a
              separate workspace.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3.5 text-sm font-semibold text-card transition hover:bg-primary/90"
              >
                Insurance company sign in
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/register/insurer"
                className="inline-flex items-center gap-2 rounded-lg border border-card/30 px-6 py-3.5 text-sm font-semibold text-card transition hover:bg-card/10"
              >
                Register an insurance company
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Claim journey timeline */}
      <section className="reveal-on-scroll border-b border-navy/8 bg-card/60">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
              The claim journey
            </p>
            <h2 className="font-display text-3xl tracking-tight text-navy sm:text-4xl">
              Four clear steps from scene to resolution
            </h2>
            <p className="text-sm leading-relaxed text-navy/65 sm:text-base">
              Inside its workspace, an insurance company takes a claim from the
              first report through repair and settlement.
            </p>
          </div>

          <ol className="mt-14 grid gap-10 md:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {CLAIM_STEPS.map((item, index) => {
              const Icon = item.icon;
              return (
                <li key={item.step} className="relative space-y-4">
                  {index < CLAIM_STEPS.length - 1 && (
                    <span className="pointer-events-none absolute left-[3.25rem] top-5 hidden h-px w-[calc(100%-1rem)] bg-navy/10 lg:block" />
                  )}
                  <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-navy text-card">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="font-mono text-xs font-medium tracking-wider text-navy/45">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-navy">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-navy/65">
                    {item.description}
                  </p>
                </li>
              );
            })}
          </ol>

          <div className="mt-10">
            <Link
              href="/how-it-works"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary transition hover:underline"
            >
              Full timeline
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Services as bands */}
      <section className="reveal-on-scroll mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
            On the platform
          </p>
          <h2 className="font-display text-3xl tracking-tight text-navy sm:text-4xl">
            What an insurance company runs in its workspace
          </h2>
        </div>

        <div className="mt-12 divide-y divide-navy/10 border-y border-navy/10">
          {SERVICE_BANDS.map((band) => (
            <article
              key={band.title}
              className="grid gap-4 py-8 md:grid-cols-12 md:items-center md:gap-8"
            >
              <h3 className="text-xl font-semibold text-navy md:col-span-4">
                {band.title}
              </h3>
              <p className="text-sm leading-relaxed text-navy/65 md:col-span-6">
                {band.description}
              </p>
              <div className="md:col-span-2 md:text-right">
                <Link
                  href={band.href}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                >
                  Details
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Human proof */}
      <section className="reveal-on-scroll bg-navy text-card">
        <div className="mx-auto grid max-w-7xl gap-0 lg:grid-cols-2">
          <div className="relative min-h-[320px] lg:min-h-[480px]">
            <Image
              src={garageInspectionImg}
              alt="Certified partner inspection and calibration bay"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
          <div className="flex flex-col justify-center space-y-8 px-4 py-16 sm:px-8 lg:px-12">
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                Separate workspaces
              </p>
              <h2 className="font-display text-3xl tracking-tight sm:text-4xl">
                Each company keeps its own records
              </h2>
              <p className="max-w-md text-sm leading-relaxed text-card/65">
                AcciSure does not act as one insurance company. A company sees
                its own policyholders and claims, and not another company's.
              </p>
            </div>
            <ul className="space-y-6">
              {BENEFITS.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <li key={benefit.title} className="flex gap-4">
                    <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-card/10 text-primary">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <h3 className="text-base font-semibold text-card">
                        {benefit.title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-card/65">
                        {benefit.description}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </section>

      {/* Quiet CTA */}
      <section className="reveal-on-scroll mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-8 border-t border-navy/10 pt-14 lg:flex-row lg:items-end">
          <div className="max-w-xl space-y-3">
            <h2 className="font-display text-3xl tracking-tight text-navy sm:text-4xl">
              Join the AcciSure platform
            </h2>
            <p className="text-sm leading-relaxed text-navy/65 sm:text-base">
              An insurance company signs in to its own workspace and manages its
              own insurance business there.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3.5 text-sm font-semibold text-card transition hover:bg-primary/90"
            >
              Insurance company sign in
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
