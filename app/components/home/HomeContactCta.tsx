"use client";

import Link from "next/link";
import { ArrowRight, Mail, MessageSquare } from "lucide-react";
import { Reveal } from "./Reveal";

export function HomeContactCta() {
  return (
    <section aria-labelledby="home-contact-heading">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <Reveal>
          <div className="grid gap-10 border-t border-navy/10 pt-14 lg:grid-cols-12 lg:items-end">
            <div className="max-w-xl space-y-3 lg:col-span-6">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                Get started
              </p>
              <h2
                id="home-contact-heading"
                className="font-display text-3xl tracking-tight text-navy sm:text-4xl"
              >
                Ready for your company to sign in?
              </h2>
              <p className="text-sm leading-relaxed text-navy/65 sm:text-base">
                Sign in to manage your customers, policies, claims, and repairs.
                Need help joining? Message our team.
              </p>
              <div className="flex flex-wrap gap-3 pt-2">
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3.5 text-sm font-semibold text-card transition hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Sign in
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 rounded-lg border border-navy/15 px-6 py-3.5 text-sm font-semibold text-navy transition hover:bg-mist focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Contact us
                </Link>
              </div>
            </div>

            <ul className="space-y-4 text-sm text-navy/70 lg:col-span-5 lg:col-start-8">
              <li className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <a
                  href="mailto:platform@accisure.com"
                  className="transition hover:text-navy hover:underline"
                >
                  platform@accisure.com
                </a>
              </li>
              <li className="flex items-start gap-3">
                <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <Link
                  href="/contact"
                  className="transition hover:text-navy hover:underline"
                >
                  Send us a message
                </Link>
              </li>
            </ul>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
