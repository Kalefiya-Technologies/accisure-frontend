import React, { type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/app/components/layout/BrandLogo";
import { focusRing, panel } from "@/app/components/ui/styles";

export interface AuthPageShellProps {
  children: ReactNode;
  maxWidth?: "sm" | "md" | "lg";
  /** Optional left-column marketing / ecosystem content for split auth layouts. */
  hero?: ReactNode;
  headerLabel?: string;
  /** When false, hide the brand mark icon in the top header. */
  showBrandMark?: boolean;
}

/** Shared layout for authentication and access states. */
export function AuthPageShell({
  children,
  maxWidth = "md",
  hero,
  headerLabel,
  showBrandMark = true,
}: AuthPageShellProps) {
  const footerLink = `rounded-sm underline-offset-4 hover:underline ${focusRing}`;
  const widthClass =
    maxWidth === "sm" ? "max-w-md" : maxWidth === "lg" ? "max-w-2xl" : "max-w-xl";
  const formPanel = `w-full min-w-0 p-5 shadow-sm sm:p-8 ${widthClass} ${panel}`;

  return (
    <div className="flex min-h-dvh flex-col bg-[linear-gradient(165deg,#f4f7fa_0%,#eef3f8_42%,#fafbfd_100%)] text-slate-900">
      <header className="border-b border-slate-200/80 bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {showBrandMark ? <BrandLogo href="/" /> : <span className="sr-only">AcciSure</span>}
          <div className="flex items-center gap-3">
            {headerLabel ? (
              <span className="text-sm font-semibold text-slate-600">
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
          <div className="mx-auto grid w-full max-w-6xl gap-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] md:items-start md:gap-10">
            <div className="min-w-0 md:sticky md:top-8 md:pt-1">{hero}</div>
            <div className="flex min-w-0 justify-center md:justify-end">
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