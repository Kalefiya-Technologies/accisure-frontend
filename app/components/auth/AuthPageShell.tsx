import React, { type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/app/components/layout/BrandLogo";
import { focusRing, panel } from "@/app/components/ui/styles";

export interface AuthPageShellProps {
  children: ReactNode;
  maxWidth?: "sm" | "md";
  /** Optional left-column marketing / ecosystem content for split auth layouts. */
  hero?: ReactNode;
  headerLabel?: string;
}

/** Shared layout for authentication and access states. */
export function AuthPageShell({
  children,
  maxWidth = "md",
  hero,
  headerLabel,
}: AuthPageShellProps) {
  const footerLink = `rounded-sm underline-offset-4 hover:underline ${focusRing}`;
  const formPanel = `w-full min-w-0 p-5 shadow-sm sm:p-8 ${maxWidth === "sm" ? "max-w-md" : "max-w-xl"} ${panel}`;

  return (
    <div className="flex min-h-dvh flex-col bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <BrandLogo href="/" />
          <div className="flex items-center gap-3">
            {headerLabel ? (
              <span className="hidden text-sm font-semibold text-slate-600 sm:inline">
                {headerLabel}
              </span>
            ) : null}
            <Link
              href="/"
              aria-label="Back to website"
              title="Back to website"
              className={`inline-flex size-10 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100 ${focusRing}`}
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:py-12">
        {hero ? (
          <div className="mx-auto grid w-full max-w-6xl gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:items-start lg:gap-10">
            <div className="min-w-0 lg:sticky lg:top-10 lg:pt-2">{hero}</div>
            <div className="flex min-w-0 justify-center lg:justify-end">
              <div className={formPanel}>{children}</div>
            </div>
          </div>
        ) : (
          <div className="mx-auto flex w-full flex-1 items-center justify-center">
            <div className={formPanel}>{children}</div>
          </div>
        )}
      </main>

      <footer className="flex flex-wrap justify-center gap-x-4 gap-y-2 px-4 pb-6 text-xs text-slate-600">
        <Link href="/privacy-policy" className={footerLink}>
          Privacy policy
        </Link>
        <Link href="/terms" className={footerLink}>
          Terms &amp; conditions
        </Link>
      </footer>
    </div>
  );
}