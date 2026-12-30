"use client";

import Link from "next/link";
import {
  ArrowRight,
  Building2,
  ClipboardCheck,
  Landmark,
  ShieldAlert,
  Wrench,
  type LucideIcon,
} from "lucide-react";

const ORGANIZATIONS: ReadonlyArray<{
  id: string;
  title: string;
  description: string;
  href: string;
  cta: string;
  icon: LucideIcon;
}> = [
  {
    id: "police",
    title: "Police",
    description: "Traffic and accident investigation",
    href: "/police/login",
    cta: "Police sign in",
    icon: ShieldAlert,
  },
  {
    id: "insurers",
    title: "Insurance Companies",
    description: "Policies, claims and settlements",
    href: "/login",
    cta: "Company sign in",
    icon: Building2,
  },
  {
    id: "garages",
    title: "Garages",
    description: "Vehicle repairs and quotations",
    href: "/garage/login",
    cta: "Garage sign in",
    icon: Wrench,
  },
  {
    id: "assessors",
    title: "Licensed Professionals",
    description: "Loss assessment and adjustment",
    href: "/assessor/login",
    cta: "Assessor sign in",
    icon: ClipboardCheck,
  },
  {
    id: "rsifs",
    title: "RSIFS",
    description: "Road safety fund and compensation",
    href: "/rsifs/login",
    cta: "RSIFS sign in",
    icon: Landmark,
  },
];

export function HomeOrganizations() {
  return (
    <section
      id="organizations"
      aria-labelledby="organizations-heading"
      className="border-b border-navy/10 bg-page py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Authorized Portals
          </p>
          <h2
            id="organizations-heading"
            className="font-display text-3xl text-navy sm:text-4xl"
          >
            Organizations using AcciSure
          </h2>
          <p className="text-sm text-navy/70 sm:text-base">
            Each organization works inside its own secure workspace with strict
            role and data boundaries.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {ORGANIZATIONS.map((org) => {
            const Icon = org.icon;
            return (
              <Link
                key={org.id}
                href={org.href}
                className="group flex flex-col justify-between rounded-xl border border-navy/12 bg-card p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <div className="space-y-3">
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-lg bg-navy/5 text-primary transition group-hover:bg-primary group-hover:text-card">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-lg font-semibold text-navy">
                    {org.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-navy/70">
                    {org.description}
                  </p>
                </div>
                <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                  {org.cta}
                  <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
