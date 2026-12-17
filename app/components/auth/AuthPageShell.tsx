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
  /** Destination for the header back control. */
  backHref?: string;
  /** Visible label for the header back control. */
  backLabel?: string;
}

/** Shared layout for authentication and access states. */
export function AuthPageShell({
  children,
  maxWidth = "md",
  hero,
  headerLabel,
  showBrandMark = true,
  backHref = "/",
  backLabel = "Back to Home",
}: AuthPageShellProps) {
  const footerLink = `rounded-sm underline-offset-4 hover:underline ${focusRing}`;
  const widthClass =
    maxWidth === "sm" ? "max-w-md" : maxWidth === "lg" ? "max-w-2xl" : "max-w-xl";
  const formPanel = `w-full min-w-0 p-5 shadow-sm sm:p-6 ${widthClass} ${panel}`;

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
              href={backHref}
              aria-label={backLabel}
              title={backLabel}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 ${focusRing}`}
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
              <span>{backLabel}</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center px-4 py-5 sm:px-6 sm:py-6 lg:py-8">
        {hero ? (
          <div className="mx-auto grid w-full max-w-7xl gap-6 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] md:items-center md:gap-8 lg:gap-10">
            <div className="min-w-0">{hero}</div>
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

      <footer className="flex flex-wrap justify-center gap-x-4 gap-y-2 px-4 pb-4 text-xs text-slate-600">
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