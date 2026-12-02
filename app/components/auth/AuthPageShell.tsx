import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Lock } from "lucide-react";
import { BrandLogo } from "@/app/components/layout/BrandLogo";
import authHeroHudImg from "@/public/images/auth-hero-hud.jpg";

export interface AuthPageShellProps {
  children: React.ReactNode;
  maxWidth?: "sm" | "md";
}

const PLATFORM_HIGHLIGHTS = [
  "Policy Management",
  "Accident Claims",
  "Repair Tracking",
  "Secure Settlements",
] as const;

/** Two-column split authentication layout featuring realistic motor insurance HUD imagery and clean form card. */
export function AuthPageShell({ children }: AuthPageShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-page text-navy">
      {/* Minimal Top Bar */}
      <header className="border-b border-navy/10 bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <BrandLogo href="/" />
          <Link
            href="/"
            aria-label="Back to website"
            title="Back to website"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-navy/12 text-navy/75 transition hover:border-primary/40 hover:bg-page hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-6 lg:py-10">
        <div className="grid w-full gap-8 lg:grid-cols-12 lg:items-center">
          {/* LEFT SIDE: Insurance Hero Image + Platform Highlights */}
          <aside className="space-y-5 lg:col-span-6">
            <div className="overflow-hidden rounded-3xl border border-navy/10 bg-navy shadow-lg">
              <Image
                src={authHeroHudImg}
                alt="Modern vehicle with AcciSure digital insurance protection HUD and claim tracking overlay"
                priority
                className="aspect-[16/10] w-full object-cover"
              />
            </div>

            <div className="space-y-3.5 px-1">
              <h2 className="text-lg font-bold leading-snug tracking-tight text-navy sm:text-xl">
                Smart Motor Insurance &amp;
                <br />
                Claims Management Platform
              </h2>

              <ul className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs font-medium text-navy/85 sm:text-sm">
                {PLATFORM_HIGHLIGHTS.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>

          {/* RIGHT SIDE: Auth Form Card */}
          <div className="lg:col-span-6">
            <div className="rounded-3xl border border-navy/10 bg-card p-6 shadow-sm sm:p-8">
              {children}
            </div>

            <div className="mt-4 flex items-center justify-center gap-4 text-[11px] text-navy/55">
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3 text-primary" />
                Protected by AcciSure
              </span>
              <span>&middot;</span>
              <Link href="/privacy-policy" className="hover:text-primary">
                Privacy Policy
              </Link>
              <span>&middot;</span>
              <Link href="/terms" className="hover:text-primary">
                Terms
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
