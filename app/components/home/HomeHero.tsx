"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Building2, FileWarning } from "lucide-react";
import heroVehicleImg from "@/public/images/hero-vehicle.jpg";

export function HomeHero() {
  return (
    <section className="relative isolate overflow-hidden bg-navy text-card">
      <Image
        src={heroVehicleImg}
        alt="Car on the AcciSure platform"
        fill
        priority
        sizes="100vw"
        className="object-cover object-[58%_center]"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/80 to-navy/40" />
      <div className="absolute inset-0 bg-gradient-to-t from-navy/75 via-transparent to-navy/30" />

      <div className="relative mx-auto max-w-7xl px-4 pb-16 pt-20 sm:px-6 lg:px-8 lg:py-24">
        <div className="max-w-3xl space-y-5">
          <p className="font-display text-5xl leading-[0.95] tracking-tight text-card [text-shadow:0_1px_0_rgba(4,19,34,0.45),0_8px_24px_rgba(4,19,34,0.35)] sm:text-6xl lg:text-7xl">
            AcciSure
          </p>
          <h1 className="text-3xl font-semibold leading-tight text-card sm:text-4xl lg:text-5xl">
            One Platform for Car Accident Management
          </h1>
          <p className="max-w-2xl text-base leading-relaxed text-card/85 sm:text-lg">
            Manage accident reporting, police investigations, insurance claims,
            vehicle repairs and settlements.
          </p>
        </div>

        <div className="mt-10 grid max-w-4xl gap-4 sm:grid-cols-2">
          <Link
            href="/guest-report"
            className="group flex flex-col justify-between rounded-xl border border-card/20 bg-primary/95 p-6 text-card shadow-[0_18px_40px_rgba(4,19,34,0.35)] transition hover:bg-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-card/80">
                  Public service
                </span>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-card/15 text-card">
                  <FileWarning className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <h2 className="text-xl font-semibold text-card">
                Report an Accident
              </h2>
              <p className="text-sm leading-relaxed text-card/85">
                Submit an accident report and follow its reference.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-card">
              Start report
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </span>
          </Link>

          <Link
            href="#organizations"
            className="group flex flex-col justify-between rounded-xl border border-card/25 bg-midnight/85 p-6 text-card shadow-[0_18px_40px_rgba(4,19,34,0.35)] backdrop-blur-md transition hover:border-cyan/50 hover:bg-midnight/95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan">
                  Organizations
                </span>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-card/10 text-cyan">
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
              <h2 className="text-xl font-semibold text-card">
                Access Your Workspace
              </h2>
              <p className="text-sm leading-relaxed text-card/80">
                Sign in to your authorized organization.
              </p>
            </div>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-cyan">
              Choose your portal
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </span>
          </Link>
        </div>

        <p className="mt-6 text-sm text-card/75">
          New insurance company?{" "}
          <Link
            href="/register/insurer"
            className="font-semibold text-card underline decoration-card/40 underline-offset-4 hover:decoration-card"
          >
            Register your company
          </Link>
        </p>
      </div>
    </section>
  );
}
