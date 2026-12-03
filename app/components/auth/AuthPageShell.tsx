import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";
import { BrandLogo } from "@/app/components/layout/BrandLogo";
import authHeroHudImg from "@/public/images/auth-hero-hud.jpg";

export interface AuthPageShellProps {
  children: React.ReactNode;
  maxWidth?: "sm" | "md";
}

/** Split authentication layout with atmospheric photography and a calm form panel. */
export function AuthPageShell({ children }: AuthPageShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-page text-navy">
      <header className="border-b border-navy/8 bg-card/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <BrandLogo href="/" />
          <Link
            href="/"
            aria-label="Back to website"
            title="Back to website"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-navy/12 text-navy/70 transition hover:border-navy/25 hover:bg-page hover:text-navy"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-6 lg:py-12">
        <div className="grid w-full gap-10 lg:grid-cols-12 lg:items-center">
          <aside className="relative overflow-hidden rounded-2xl lg:col-span-6">
            <div className="relative min-h-[280px] overflow-hidden bg-navy sm:min-h-[360px]">
              <Image
                src={authHeroHudImg}
                alt="Protected vehicle on an open road"
                priority
                className="animate-hero-media absolute inset-0 h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-navy/85 via-navy/35 to-navy/10" />
              <div className="absolute inset-x-0 bottom-0 space-y-3 p-6 sm:p-8">
                <p className="font-display text-3xl leading-tight text-card sm:text-4xl">
                  AcciSure
                </p>
                <p className="max-w-sm text-sm leading-relaxed text-card/75">
                  Report an incident, follow every repair milestone, and settle
                  with clear documentation — without chasing updates.
                </p>
              </div>
            </div>
          </aside>

          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-navy/10 bg-card p-6 shadow-sm sm:p-8">
              {children}
            </div>

            <div className="mt-4 flex items-center justify-center gap-4 text-[11px] text-navy/50">
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3 text-accent" />
                Protected by AcciSure
              </span>
              <span>&middot;</span>
              <Link href="/privacy-policy" className="hover:text-navy">
                Privacy Policy
              </Link>
              <span>&middot;</span>
              <Link href="/terms" className="hover:text-navy">
                Terms
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
