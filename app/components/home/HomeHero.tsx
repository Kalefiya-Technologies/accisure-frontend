"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import heroVehicleImg from "@/public/images/hero-vehicle.jpg";
import { HeroModulesPreview } from "./HeroModulesPreview";

export function HomeHero() {
  return (
    <section className="relative isolate min-h-[88vh] overflow-hidden bg-navy text-card">
      <Image
        src={heroVehicleImg}
        alt="Vehicle on the AcciSure platform"
        priority
        className="absolute inset-0 h-full w-full object-cover object-[58%_center]"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-navy/95 via-navy/70 to-navy/25" />
      <div className="absolute inset-0 bg-gradient-to-t from-navy/55 via-transparent to-navy/25" />

      <div className="relative mx-auto grid min-h-[88vh] max-w-7xl items-center gap-8 px-4 pb-10 pt-20 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-14">
        <div className="max-w-2xl space-y-6 lg:col-span-6">
          <p className="font-display text-5xl leading-[0.95] tracking-tight text-card [text-shadow:0_1px_0_rgba(4,19,34,0.45),0_8px_24px_rgba(4,19,34,0.35)] sm:text-6xl lg:text-7xl">
            AcciSure
          </p>
          <h1 className="max-w-xl text-2xl font-semibold leading-snug text-card sm:text-3xl">
            Motor insurance tools built for insurance companies
          </h1>
          <p className="max-w-lg text-base leading-relaxed text-card/80">
            Your company gets its own secure space to look after customers,
            policies, claims, repairs, and payments—without seeing another
            company&apos;s business.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href="/login"
              className="group inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3.5 text-sm font-semibold text-card transition hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan"
            >
              Sign in
              <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/register/insurer"
              className="inline-flex items-center gap-2 rounded-lg border border-card/30 px-6 py-3.5 text-sm font-semibold text-card transition hover:bg-card/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan"
            >
              Register your company
            </Link>
          </div>
        </div>

        <div className="relative lg:col-span-6 lg:justify-self-end">
          <HeroModulesPreview />
        </div>
      </div>
    </section>
  );
}
