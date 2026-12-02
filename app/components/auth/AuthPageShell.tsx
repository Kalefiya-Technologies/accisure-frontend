import React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/app/components/layout/BrandLogo";

export interface AuthPageShellProps {
  badge: string;
  title: string;
  subtitle: string;
  highlights?: string[];
  children: React.ReactNode;
}

const DEFAULT_HIGHLIGHTS = [
  "Role-verified access for Vehicle Owners, Staff, Garages, and Admins",
  "Encrypted session controls & instant suspension safeguards",
  "Seamless access to live claims triage and certified repair tracking",
];

/** Premium split layout shared across all Module 2 authentication and recovery screens. */
export function AuthPageShell({
  badge,
  title,
  subtitle,
  highlights = DEFAULT_HIGHLIGHTS,
  children,
}: AuthPageShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-page text-navy">
      {/* Minimal Top Bar */}
      <header className="border-b border-navy/10 bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <BrandLogo href="/" />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-navy/75 transition hover:bg-page hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Website
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-10 sm:px-6">
        <div className="grid w-full gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Brand Assurance Panel */}
          <aside className="hidden rounded-3xl bg-navy p-8 text-card shadow-lg lg:col-span-5 lg:block">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/20 px-3 py-1 text-xs font-semibold text-primary">
              <ShieldCheck className="h-3.5 w-3.5" />
              {badge}
            </span>
            <h1 className="mt-5 text-2xl font-bold tracking-tight">{title}</h1>
            <p className="mt-2.5 text-sm leading-relaxed text-card/75">
              {subtitle}
            </p>

            <ul className="mt-8 space-y-3.5 border-t border-card/12 pt-6 text-xs text-card/85">
              {highlights.map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 rounded-2xl border border-card/12 bg-card/6 p-4 text-xs text-card/70">
              Need assistance accessing your policy or staff credentials?{" "}
              <Link
                href="/contact"
                className="font-semibold text-primary hover:underline"
              >
                Contact Support
              </Link>
            </div>
          </aside>

          {/* Right Form Container */}
          <div className="lg:col-span-7">
            <div className="rounded-3xl border border-navy/10 bg-card p-6 shadow-sm sm:p-8">
              {children}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
