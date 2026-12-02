import React from "react";
import Link from "next/link";
import { ArrowLeft, Lock } from "lucide-react";
import { BrandLogo } from "@/app/components/layout/BrandLogo";

export interface AuthPageShellProps {
  children: React.ReactNode;
  maxWidth?: "sm" | "md";
}

/** Clean, distraction-free authentication layout for AcciSure member access and recovery screens. */
export function AuthPageShell({
  children,
  maxWidth = "sm",
}: AuthPageShellProps) {
  const widthClass = maxWidth === "md" ? "max-w-xl" : "max-w-md";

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

      <main className="mx-auto flex w-full flex-1 flex-col items-center justify-center px-4 py-10 sm:px-6">
        <div className={`w-full ${widthClass}`}>
          <div className="rounded-3xl border border-navy/10 bg-card p-6 shadow-sm sm:p-8">
            {children}
          </div>

          <div className="mt-5 flex items-center justify-center gap-4 text-[11px] text-navy/55">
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
      </main>
    </div>
  );
}
